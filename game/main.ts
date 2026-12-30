import '@fontsource/press-start-2p/latin.css';
import './style.css';
import Phaser from 'phaser';
import { NAME_PATTERN, type FromPhone, type ToPhone, type Motion } from '../shared/protocol.ts';
import { LIVES, type Grade, type Run, type RunEvent } from '../shared/rules.ts';
import { WIDTH } from './base-scene.ts';
import { center, currentAim, enableGyro } from './gyro.ts';
import { SkyScene } from './sky-scene.ts';
import { sound, toggle, unlock } from './sound.ts';

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const stage = el('stage');
const panels = ['join', 'queue', 'result'];
const booth = new URLSearchParams(location.search).has('booth');
const FEED_MS = 150;
const BOOTH_RESET_MS = 15_000;

const scene = new SkyScene();
scene.aimSource = currentAim;
new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'canvas',
  width: WIDTH,
  height: Math.round(WIDTH * stage.clientHeight / stage.clientWidth),
  pixelArt: true,
  banner: false,
  audio: { noAudio: true },
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene,
});

function show(panel: string | null) {
  for (const p of panels) el(p).hidden = p !== panel;
  stage.classList.toggle('playing', panel === null);
  el('hud').hidden = panel !== null;
}

// Connection. The id survives a reload, so a dropped phone gets its own slot back.
const id = sessionStorage.id ??= Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
let socket: WebSocket;
let name = '';
let playing = false;
let motion: Motion = 'insecure';
/** The player saw why aiming is off, so the next tap on Play starts without it. */
let warned = false;
const touch = matchMedia('(pointer: coarse)').matches;
// Browsers hide the motion sensor on pages without HTTPS.
const canAim = window.isSecureContext && touch;
let unsent: FromPhone | null = null;
let resetTimer = 0;
let feedTimer = 0;
let sent = 0;

function send(message: FromPhone) {
  if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
}

function connect() {
  socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?id=${id}`);
  socket.onopen = () => {
    el('offline').hidden = true;
    sent = 0;
    if (unsent) send(unsent);
    else if (!el('queue').hidden) send({ type: 'join', id, name, motion });
  };
  socket.onmessage = e => receive(JSON.parse(e.data));
  socket.onclose = () => {
    el('offline').hidden = false;
    setTimeout(connect, 1000);
  };
}

function receive(message: ToPhone) {
  if (message.type === 'queued') {
    show('queue');
    el('queue-title').textContent = `Number ${message.position} in line`;
    el('queue-text').textContent = `Your turn comes in ${message.waitSeconds} seconds or less. Keep this page open.`;
    el('ready').hidden = true;
  } else if (message.type === 'called') {
    show('queue');
    el('queue-title').textContent = 'Your turn';
    el('queue-text').textContent = `Tap the button within ${message.seconds} seconds to keep your place.`;
    el('ready').hidden = false;
    el('ready').focus();
    navigator.vibrate?.(200);
    sound.count();
  } else if (message.type === 'expired') {
    show('join');
    el('join-error').textContent = 'Your place went to the next player. Tap Play to line up again.';
  } else if (message.type === 'rejected') {
    show('join');
    el('join-error').textContent = message.reason;
  } else if (message.type === 'start') {
    if (!playing) start(message.runId, message.seed, message.gyro);
  } else if (message.type === 'result') {
    unsent = null;
    el('final').textContent = message.stats.score.toLocaleString('en-US');
    el('rank').textContent = `Number ${message.rank} of ${message.runsToday} today`;
  }
}

function start(runId: string, seed: number, aiming: boolean) {
  playing = true;
  unsent = null;
  clearTimeout(resetTimer);
  show(null);
  (document.activeElement as HTMLElement | null)?.blur();
  el('score').textContent = '0';
  el('combo').textContent = '';
  el('wave').textContent = aiming ? 'MOVE YOUR PHONE TO AIM' : 'TAP ANYWHERE';
  center();
  drawLives(LIVES);
  scene.begin(seed, aiming, {
    // The pose at the end of the countdown becomes the middle.
    count: text => { call(text); if (text) sound.count(); else center(); },
    wave: label => { el('wave').textContent = label; },
    events: (run, events) => {
      events.forEach(react);
      el('score').textContent = run.score.toLocaleString('en-US');
      el('combo').textContent = run.multiplier > 1 ? `X${run.multiplier}` : '';
      drawLives(run.lives);
      if (run.over) finish(run);
    },
    over: taps => {
      clearInterval(feedTimer);
      unsent = { type: 'finish', runId, taps };
      send(unsent);
    },
  });
  sent = 0;
  clearInterval(feedTimer);
  feedTimer = window.setInterval(() => {
    if (socket.readyState !== WebSocket.OPEN) return;
    const { t, taps, aims } = scene.progress();
    send({ type: 'feed', t, from: sent, taps: taps.slice(sent), aims });
    sent = taps.length;
  }, FEED_MS);
}

const CALLS: Record<Grade, string> = { perfect: 'HEADSHOT', good: 'HIT', close: 'CLOSE' };

function react(e: RunEvent) {
  if (e.type === 'hit') { call(`${CALLS[e.grade]} +${e.points}`); e.grade === 'perfect' ? sound.perfect() : sound.good(); }
  if (e.type === 'dodge') call('HELD');
  if (e.type === 'baited') { call(e.kind === 'sun' ? 'BLINDED' : 'ZAPPED', true); sound.mistake(); navigator.vibrate?.(120); }
  if (e.type === 'missed') { call('MISSED', true); sound.mistake(); navigator.vibrate?.(120); }
  if (e.type === 'empty') sound.empty();
}

function call(text: string, bad = false) {
  const node = el('call');
  node.textContent = text;
  node.className = '';
  void node.offsetWidth;
  node.className = `${text ? 'pop' : ''} ${bad ? 'bad' : ''}`;
}

function drawLives(lives: number) {
  const node = el('lives');
  node.setAttribute('aria-label', `${lives} lives left`);
  node.replaceChildren(...Array.from({ length: LIVES }, (_, i) => {
    const heart = document.createElement('i');
    heart.classList.toggle('lost', i >= lives);
    return heart;
  }));
}

function finish(run: Run) {
  const s = run.stats();
  const aimed = s.perfect + s.good + s.close;
  el('final').textContent = s.score.toLocaleString('en-US');
  el('rank').textContent = 'Saving your score';
  const rows: [string, string][] = [
    ['Headshots', `${s.perfect} of ${aimed}`],
    ['Close shots', String(s.close)],
    ['Best combo', String(s.bestCombo)],
    ['Decoys ignored', String(s.dodged)],
    ['Decoys shot', String(s.baited)],
    ['Clouds missed', String(s.missed)],
    ['Time', `${Math.floor(s.time / 1000)} s`],
  ];
  el('stats').replaceChildren(...rows.flatMap(([label, value]) => {
    const dt = document.createElement('dt');
    const dd = document.createElement('dd');
    dt.textContent = label;
    dd.textContent = value;
    return [dt, dd];
  }));
  // A short pause keeps the last frantic taps from pressing "Play again".
  setTimeout(() => {
    playing = false;
    show('result');
    if (booth) resetTimer = window.setTimeout(() => { location.href = '/display'; }, BOOTH_RESET_MS);
  }, 1100);
}

const MOTION_HELP: Record<Exclude<Motion, 'on'>, string> = {
  insecure: 'This address cannot use the motion sensor.',
  unsupported: 'This browser has no motion sensor access. Open the page in Safari or Chrome.',
  denied: 'Motion access was not allowed. Close this tab, open the game again and choose Allow.',
  silent: 'The motion sensor sent nothing. Check that motion sensors are allowed in the browser settings.',
};
el('join-form').addEventListener('submit', async e => {
  e.preventDefault();
  name = el<HTMLInputElement>('name').value.trim().replace(/\s+/g, ' ').toUpperCase();
  if (!NAME_PATTERN.test(name)) {
    el('join-error').textContent = 'Use 1 to 12 letters, numbers or spaces.';
    return;
  }
  el('join-error').textContent = '';
  unlock();
  motion = await enableGyro();
  if (canAim && motion !== 'on' && !warned) {
    warned = true;
    el('join-error').textContent = `${MOTION_HELP[motion]} Tap Play again to play without aiming.`;
    send({ type: 'motion', motion });
    return;
  }
  if (socket.readyState !== WebSocket.OPEN) {
    el('join-error').textContent = 'No connection to the game yet. Try again in a moment.';
    return;
  }
  send({ type: 'join', id, name, motion });
});
el('ready').addEventListener('click', () => { unlock(); send({ type: 'ready' }); });
el('leave').addEventListener('click', () => { send({ type: 'leave' }); show('join'); });
el('again').addEventListener('click', () => {
  clearTimeout(resetTimer);
  if (booth) { el<HTMLInputElement>('name').value = ''; show('join'); el('name').focus(); }
  else send({ type: 'join', id, name, motion });
});
el('sound').addEventListener('click', () => {
  const on = toggle();
  el('sound').textContent = on ? 'Sound on' : 'Sound off';
  el('sound').setAttribute('aria-pressed', String(on));
});
stage.addEventListener('pointerdown', e => {
  if (!playing) return;
  e.preventDefault();
  scene.tap(e.timeStamp);
});
addEventListener('keydown', e => {
  if (!playing || e.code !== 'Space') return;
  e.preventDefault();
  if (!e.repeat) scene.tap(e.timeStamp);
});

if (!window.isSecureContext && touch) {
  fetch('/join.json').then(r => r.json()).then(({ aimUrl }: { aimUrl: string | null }) => {
    if (!aimUrl) return;
    el<HTMLAnchorElement>('aim-link').href = aimUrl;
    el('aim-offer').hidden = false;
  }).catch(() => { /* The game still works without aiming. */ });
}
el('with-gyro').hidden = !canAim;
el('no-gyro').hidden = canAim;
show('join');
connect();
