import '@fontsource/press-start-2p/latin.css';
import './style.css';
import Phaser from 'phaser';
import { calm, START_DELAY, WIDTH, type Feed } from '../game/base-scene.ts';
import { SkyScene } from '../game/sky-scene.ts';
import type { Camera, Snapshot } from '../shared/protocol.ts';
import { LIVES, makeNotes, POINTS, RUN_MS, type RunEvent, type Tap } from '../shared/rules.ts';
import { arrange, direct, type Cam, type Rect, type Shot } from './director.ts';

const el = (id: string) => document.getElementById(id)!;
const FRESH_MS = 6000;
// Showing play slightly late gives every tap time to arrive before its moment comes on screen.
const DELAY_MS = 900;
const WORLD_HEIGHT = 400;
const DEMO_ID = -1;
const DEMO_PAUSE_MS = 4000;
const format = (n: number) => n.toLocaleString('en-US');

class View {
  readonly scene: SkyScene;
  readonly node = document.createElement('div');
  readonly feed: Feed;
  rect: Rect | null = null;
  overAt = 0;
  limit = 0;
  private zoom = 1;
  private readonly startedAt: number;
  private readonly name = text('span', '');
  private readonly score = text('span', '0');
  private readonly lives = document.createElement('span');
  private readonly call = text('p', '');

  constructor(readonly id: number, readonly label: string, seed: number, elapsed: number, private readonly gyro: boolean, taps: Tap[]) {
    this.startedAt = performance.now() - elapsed + START_DELAY + DELAY_MS;
    this.feed = { taps, aims: [], clock: () => Math.min(performance.now() - this.startedAt, this.limit) };
    this.node.className = 'cam';
    this.name.textContent = label;
    this.lives.className = 'lives';
    this.lives.setAttribute('role', 'img');
    this.call.className = 'call';
    const bar = document.createElement('div');
    bar.className = 'bar';
    bar.append(this.name, this.lives, this.score);
    this.node.append(bar, this.call);
    el('tags').append(this.node);
    this.drawLives(LIVES);

    this.scene = new SkyScene(`cam${id}-${seed}`, WORLD_HEIGHT);
    game.scene.add(`cam${id}-${seed}`, this.scene, true);
    this.scene.events.once('create', () => this.begin(seed));
    if (this.scene.sys.isActive()) this.begin(seed);
  }

  private begin(seed: number) {
    if (this.scene.run) return;
    this.scene.begin(seed, this.gyro, {
      count: value => { this.call.textContent = value; },
      events: (run, events) => {
        const last = events[events.length - 1] as RunEvent;
        if (last.type === 'hit') this.call.textContent = `${last.points >= POINTS.perfect * run.multiplier ? 'HEADSHOT' : 'HIT'} +${last.points}`;
        if (last.type === 'baited') this.call.textContent = 'FELL FOR IT';
        if (last.type === 'missed') this.call.textContent = 'MISSED';
        this.score.textContent = format(run.score);
        this.drawLives(run.lives);
      },
      over: () => {
        this.overAt = performance.now();
        this.call.textContent = `FINAL ${this.score.textContent}`;
        this.node.classList.add('out');
      },
    }, this.feed);
  }

  private drawLives(left: number) {
    this.lives.setAttribute('aria-label', `${left} lives left`);
    this.lives.replaceChildren(...Array.from({ length: LIVES }, (_, i) => {
      const box = document.createElement('i');
      box.classList.toggle('lost', i >= left);
      return box;
    }));
  }

  get facts(): Cam {
    const run = this.scene.run;
    return { id: this.id, name: this.label, score: run?.score ?? 0, multiplier: run?.multiplier ?? 1, lives: run?.lives ?? LIVES, over: run?.over ?? false, t: run?.now ?? 0 };
  }

  /** Glides to its place on screen and keeps the crosshair in the middle. */
  frame(goal: Rect, main: boolean, tight: boolean, ms: number) {
    const ease = calm || !this.rect ? 1 : 1 - Math.exp(-ms / 90);
    const from = this.rect ?? goal;
    const mix = (a: number, b: number) => Math.abs(b - a) < 0.5 ? b : a + (b - a) * ease;
    const r = this.rect = { x: mix(from.x, goal.x), y: mix(from.y, goal.y), w: mix(from.w, goal.w), h: mix(from.h, goal.h) };
    const wide = Math.min(r.w / WIDTH, r.h / 250);
    const target = tight && main ? wide * 1.3 : wide;
    this.zoom = Math.abs(target - this.zoom) < 0.01 ? target : this.zoom + (target - this.zoom) * ease;
    const camera = this.scene.cameras?.main;
    if (camera) {
      camera.setViewport(Math.round(r.x), Math.round(r.y), Math.ceil(r.w), Math.ceil(r.h)).setZoom(this.zoom);
      camera.centerOn(WIDTH / 2, this.scene.aimY + (tight && main ? 14 : 34));
    }
    if (main) this.scene.scene.bringToTop();
    this.node.className = `cam${main ? ' main' : ''}${!main && r.w < 190 ? ' slim' : ''}${this.scene.run?.over ? ' out' : ''}`;
    Object.assign(this.node.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px`, zIndex: main ? '2' : '1' });
  }

  close() {
    this.node.remove();
    game.scene.remove(this.scene.sys.settings.key);
  }
}

const views = new Map<number, View>();
let snapshot: Snapshot | null = null;
let shot: Shot = { cam: null, caption: '', tight: false, since: 0 };
let last = performance.now();

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'film',
  pixelArt: true,
  banner: false,
  audio: { noAudio: true },
  transparent: true,
  scale: { mode: Phaser.Scale.RESIZE },
  input: { mouse: false, touch: false, keyboard: false },
});

/** With nobody playing, a clearly labelled demo shows passers-by what the game is. */
function openDemo() {
  const seed = Math.floor(Math.random() * 2 ** 31);
  const taps = makeNotes(seed)
    .filter(n => Math.random() < (n.kind === 'cloud' ? 0.96 : 0.06))
    .map((n): Tap => [Math.max(0, Math.round(n.time + (Math.random() - 0.5) * 150)), 0, 0]);
  const view = new View(DEMO_ID, 'DEMO', seed, 0, false, taps);
  view.limit = RUN_MS;
  views.set(DEMO_ID, view);
}

function sync(cameras: Camera[]) {
  const live = new Set(cameras.map(c => c.id));
  for (const [id, view] of views) {
    if (id === DEMO_ID ? live.size > 0 : !live.has(id)) { view.close(); views.delete(id); }
  }
  for (const c of cameras) {
    let view = views.get(c.id);
    if (!view) views.set(c.id, view = new View(c.id, c.name, c.seed, c.elapsed, c.gyro, []));
    view.feed.taps = c.taps;
    view.feed.aims = c.aims;
    view.limit = Math.max(view.limit, c.t);
  }
}

function tick(now: number) {
  requestAnimationFrame(tick);
  const ms = now - last;
  last = now;
  if (!snapshot || !game.isBooted) return;
  const demo = views.get(DEMO_ID);
  if (demo?.overAt && now - demo.overAt > DEMO_PAUSE_MS) { demo.close(); views.delete(DEMO_ID); }
  if (!views.size) openDemo();

  const cams = [...views.values()].map(v => v.facts);
  const record = Math.max(snapshot.top[0]?.score ?? 0, snapshot.pro?.score ?? 0);
  shot = direct(cams, record, shot, now);
  el('caption').textContent = views.has(DEMO_ID) ? 'Demo. Scan the code to play.' : shot.caption || `${snapshot.playing} players live`;

  const air = el('air');
  const places = arrange(cams.map(c => c.id), shot.cam, air.clientWidth, air.clientHeight);
  for (const [id, view] of views) view.frame(places.get(id)!, id === shot.cam, shot.tight, ms);
}

function text(tag: string, value: string) {
  const node = document.createElement(tag);
  node.textContent = value;
  return node;
}

function render(s: Snapshot) {
  snapshot = s;
  if (game.isBooted) sync(s.cameras);
  el('now').textContent = `${s.playing} of ${s.slots} playing${s.waiting ? `, ${s.waiting} in line` : ''}`;
  el('pro').hidden = !s.pro;
  if (s.pro) el('pro').textContent = `Beat ${s.pro.name}: ${format(s.pro.score)}`;
  el('empty').hidden = s.top.length > 0;
  el('top').replaceChildren(...s.top.map((score, i) => {
    const row = document.createElement('li');
    row.classList.toggle('fresh', Date.now() - score.at < FRESH_MS);
    row.append(text('span', String(i + 1)), text('span', score.name), text('span', format(score.score)));
    return row;
  }));
}

function connect() {
  const socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?display`);
  socket.onmessage = e => render(JSON.parse(e.data));
  socket.onclose = () => {
    el('now').textContent = 'Lost the game server. Trying again.';
    setTimeout(connect, 1000);
  };
}

let shownUrl = '';
/** Asks again now and then, because a public address changes when its tunnel restarts. */
async function showCode() {
  try {
    const { url, qr }: { url: string; qr: string } = await (await fetch('/join.json')).json();
    if (url === shownUrl) return;
    shownUrl = url;
    el('qr').innerHTML = qr;
    el('url').textContent = url.replace(/^https?:\/\//, '').replace(/\/$/, '');
  } catch {
    if (!shownUrl) el('url').textContent = 'The QR code did not load. Trying again.';
  }
}
showCode();
setInterval(showCode, 4000);

connect();
requestAnimationFrame(tick);
