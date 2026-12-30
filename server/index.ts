import { createReadStream, existsSync } from 'node:fs';
import { createServer, type IncomingMessage, type RequestListener } from 'node:http';
import { createServer as createSecureServer } from 'node:https';
import { isIPv4 } from 'node:net';
import { networkInterfaces } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { createGzip } from 'node:zlib';
import { randomInt, randomUUID } from 'node:crypto';
import QRCode from 'qrcode';
import { WebSocketServer, type WebSocket } from 'ws';
import { MOTIONS, NAME_PATTERN, type FromPhone, type Snapshot, type ToPhone } from '../shared/protocol.ts';
import { AIM_LIMIT } from '../shared/flight.ts';
import { replay, RUN_MS, type Tap } from '../shared/rules.ts';
import { certificate } from './certificate.ts';
import { Lobby, type LobbyEvent } from './lobby.ts';
import { Scores } from './scores.ts';
import { openTunnel } from './tunnel.ts';

const env = process.env;
const PORT = Number(env.PORT ?? 5080);
const lan = Object.values(networkInterfaces()).flat().find(a => a && a.family === 'IPv4' && !a.internal)?.address ?? 'localhost';
const SECURE_PORT = Number(env.SECURE_PORT ?? PORT + 363);
const local = isIPv4(lan) ? certificate(lan) : null;
const AIM_URL = local && `https://${lan}:${SECURE_PORT}/`;
const LOCAL_URL = env.JOIN_URL ?? AIM_URL ?? `http://${lan}:${PORT}/`;
let joinUrl = LOCAL_URL;
// Set both only after a pro has really played. The board shows nothing otherwise.
const pro = env.PRO_NAME && env.PRO_SCORE ? { name: env.PRO_NAME, score: Number(env.PRO_SCORE) } : null;

const lobby = new Lobby(Number(env.SLOTS ?? 10));
const scores = new Scores(env.SCORES ?? 'data/scores.jsonl');
const phones = new Map<string, WebSocket>();
const displays = new Set<WebSocket>();
type OpenRun = { camera: number; player: string; name: string; seed: number; startedAt: number; t: number; gyro: boolean; taps: Tap[]; aims: Tap[] };
const runs = new Map<string, OpenRun>();
// Finished runs stay on air for a moment, because the big screen shows play slightly late.
const ending = new Set<OpenRun>();
const ENDING_MS = 5000;
// The big screen runs about a second behind, so it only needs the latest crosshair movement.
const AIMS_KEPT = 80;
const MAX_TAPS = 3000;
let cameras = 0;

const validTaps = (taps: unknown): taps is Tap[] =>
  Array.isArray(taps) && taps.length < MAX_TAPS && taps.every((tap, i) =>
    Array.isArray(tap) && tap.length === 3 && tap.every(Number.isInteger)
    && tap[0] >= 0 && tap[0] <= RUN_MS + 1000 && (i === 0 || tap[0] >= taps[i - 1][0])
    && Math.abs(tap[1]) <= AIM_LIMIT.x && tap[2] >= -AIM_LIMIT.up && tap[2] <= AIM_LIMIT.down);
const wantsGyro = new Map<string, boolean>();

const UNKNOWN = 'Unknown device';
const systems = new Map<string, string>();
const systemOf = (req: IncomingMessage) => /iPhone|iPad|Android|Macintosh|Windows/.exec(String(req.headers['user-agent']))?.[0] ?? UNKNOWN;
const schemeOf = (req: IncomingMessage) => 'encrypted' in req.socket || req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
const logPhone = (id: string, what: string) => console.log(`${new Date().toLocaleTimeString('en-GB')} ${systems.get(id)} ${what}`);

const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff' };

const serve: RequestListener = async (req, res) => {
  const path = new URL(req.url ?? '/', 'http://x').pathname;
  if (path === '/join.json') {
    const qr = await QRCode.toString(joinUrl, { type: 'svg', margin: 2, color: { dark: '#14294b', light: '#ffffff' } });
    res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ url: joinUrl, qr, aimUrl: AIM_URL }));
    return;
  }
  const name = path === '/' ? 'index.html' : path === '/display' ? 'display.html' : normalize(path).replace(/^[/\\]+/, '');
  if (path === '/' && systemOf(req) !== UNKNOWN) console.log(`${new Date().toLocaleTimeString('en-GB')} ${systemOf(req)} opened the game over ${schemeOf(req)}`);
  const file = join('dist', name);
  if (name.includes('..') || !TYPES[extname(file)] || !existsSync(file)) {
    res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
    return;
  }
  const headers = { 'content-type': TYPES[extname(file)], 'cache-control': 'no-cache' };
  if (!extname(file).startsWith('.woff') && /\bgzip\b/.test(String(req.headers['accept-encoding']))) {
    res.writeHead(200, { ...headers, 'content-encoding': 'gzip' });
    createReadStream(file).pipe(createGzip()).pipe(res);
  } else {
    res.writeHead(200, headers);
    createReadStream(file).pipe(res);
  }
};

const http = createServer(serve);
const secure = local && createSecureServer(local, serve);
const wss = new WebSocketServer({ noServer: true, path: '/ws', maxPayload: 64 * 1024 });
for (const server of [http, secure]) {
  server?.on('upgrade', (req, socket, head) => {
    if (!wss.shouldHandle(req)) return socket.destroy();
    wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws, req));
  });
}

wss.on('connection', (socket, req) => {
  const query = new URL(req.url ?? '', 'http://x').searchParams;
  if (query.has('display')) {
    displays.add(socket);
    socket.on('close', () => displays.delete(socket));
    socket.send(JSON.stringify(snapshot()));
    return;
  }
  const id = query.get('id') ?? '';
  if (!/^[a-f0-9]{24}$/.test(id)) return socket.close();
  phones.get(id)?.close();
  phones.set(id, socket);
  systems.set(id, systemOf(req));
  logPhone(id, `connected over ${schemeOf(req)}`);
  lobby.setConnected(id, true, Date.now());
  socket.on('error', () => socket.close());
  socket.on('close', () => {
    if (phones.get(id) !== socket) return;
    phones.delete(id);
    systems.delete(id);
    lobby.setConnected(id, false, Date.now());
  });
  socket.on('message', data => {
    try { receive(id, JSON.parse(String(data))); } catch (error) { console.warn('Ignored a bad message:', (error as Error).message); }
  });
});

function send(id: string, message: ToPhone) {
  const socket = phones.get(id);
  if (socket?.readyState === socket?.OPEN) socket?.send(JSON.stringify(message));
}

function receive(id: string, message: FromPhone) {
  const now = Date.now();
  if (message.type === 'join') {
    if (!NAME_PATTERN.test(message.name)) return send(id, { type: 'rejected', reason: 'Use 1 to 12 letters, numbers or spaces.' });
    wantsGyro.set(id, message.motion === 'on');
    logPhone(id, `plays, motion ${MOTIONS.find(m => m === message.motion) ?? 'unknown'}`);
    apply(lobby.join(id, message.name, now));
    tellQueue();
  } else if (message.type === 'ready') {
    apply(lobby.ready(id, now));
  } else if (message.type === 'leave') {
    apply(lobby.leave(id, now));
    tellQueue();
  } else if (message.type === 'motion') {
    logPhone(id, `cannot aim, motion ${MOTIONS.find(m => m === message.motion) ?? 'unknown'}`);
  } else if (message.type === 'feed') {
    const run = [...runs.values()].find(r => r.player === id);
    // After a reconnect the phone starts again from tap 0, which replaces what is stored here.
    if (!run || !validTaps(message.taps) || !validTaps(message.aims) || !Number.isInteger(message.t) || !Number.isInteger(message.from)) return;
    if (message.from < 0 || message.from > run.taps.length || message.from + message.taps.length > MAX_TAPS) return;
    run.taps.length = message.from;
    run.taps.push(...message.taps);
    run.aims = [...run.aims, ...message.aims].slice(-AIMS_KEPT);
    run.t = Math.max(run.t, message.t);
  } else if (message.type === 'finish') {
    finish(id, message.runId, message.taps, now);
  }
}

function finish(id: string, runId: string, taps: Tap[], now: number) {
  const run = runs.get(runId);
  if (!run || run.player !== id) return send(id, { type: 'rejected', reason: 'This run was already saved or has expired. Play again to set a new score.' });
  const stats = validTaps(taps) ? replay(run.seed, taps, run.gyro) : null;
  runs.delete(runId);
  // A run cannot end sooner than its own clock says. One second covers network delay and rounding.
  if (!stats || now - run.startedAt < stats.time - 1000) {
    send(id, { type: 'rejected', reason: 'That run could not be checked, so it was not saved. Play again.' });
  } else {
    const entry = { name: run.name, score: stats.score, at: now };
    scores.add(entry);
    run.taps = taps;
    run.t = RUN_MS;
    ending.add(run);
    setTimeout(() => ending.delete(run), ENDING_MS);
    const today = scores.today(now);
    send(id, { type: 'result', runId, stats, rank: today.indexOf(entry) + 1, runsToday: today.length });
  }
  apply(lobby.leave(id, now));
  tellQueue();
}

function apply(events: LobbyEvent[]) {
  for (const e of events) {
    if (e.type === 'called') send(e.id, { type: 'called', seconds: lobby.readyMs / 1000 });
    if (e.type === 'expired') send(e.id, { type: 'expired' });
    if (e.type === 'play') {
      const runId = randomUUID();
      const seed = randomInt(2 ** 31);
      for (const [key, run] of runs) if (run.player === e.id) runs.delete(key);
      const gyro = wantsGyro.get(e.id) ?? false;
      runs.set(runId, { camera: ++cameras, player: e.id, name: lobby.find(e.id)!.name, seed, startedAt: Date.now(), t: 0, gyro, taps: [], aims: [] });
      send(e.id, { type: 'start', runId, seed, gyro });
    }
  }
}

function tellQueue() {
  const now = Date.now();
  lobby.queue.forEach((p, i) => send(p.id, { type: 'queued', position: i + 1, waitSeconds: lobby.waitSeconds(i + 1, now) }));
}

function snapshot(): Snapshot {
  const now = Date.now();
  const onAir = [...[...runs.values()].filter(r => lobby.find(r.player)?.state === 'playing'), ...ending];
  return {
    slots: lobby.slots,
    waiting: lobby.queue.length,
    playing: lobby.playing.length,
    // The player's id stays out of this, because it is what lets a phone reclaim its slot.
    cameras: onAir.map(r => ({ id: r.camera, name: r.name, seed: r.seed, elapsed: now - r.startedAt, t: r.t, gyro: r.gyro, taps: r.taps, aims: r.aims })),
    top: scores.today().slice(0, 10),
    pro,
  };
}

setInterval(() => {
  const now = Date.now();
  apply(lobby.tick(now));
  // Results sent after a lost connection still count for ten minutes.
  for (const id of wantsGyro.keys()) if (!lobby.find(id)) wantsGyro.delete(id);
  for (const [key, run] of runs) if (now - run.startedAt > 600_000) runs.delete(key);
}, 500);
setInterval(tellQueue, 2000);
setInterval(() => {
  if (!displays.size) return;
  const message = JSON.stringify(snapshot());
  for (const d of displays) d.send(message);
}, 200);

secure?.on('tlsClientError', error => {
  if (error.message.includes('certificate')) console.log(`${new Date().toLocaleTimeString('en-GB')} A browser has not accepted the certificate yet`);
});
secure?.listen(SECURE_PORT);
http.listen(PORT, () => console.log(`Phone:   ${joinUrl}\nDisplay: http://localhost:${PORT}/display`));
if (process.argv.includes('--public')) {
  openTunnel(PORT, url => {
    joinUrl = url ?? LOCAL_URL;
    if (url) console.log(`Public:  ${url}`);
  });
}
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.on(signal, () => process.exit());
