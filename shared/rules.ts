import { pathOf, positionOf, type Path } from './flight.ts';

export type Kind = 'cloud' | 'sun' | 'storm';
export type Grade = 'perfect' | 'good' | 'close';
/** `window` is how far from the ring, in ms, a tap still counts for this icon. */
export type Note = { time: number; kind: Kind; travel: number; window: number };
export type Wave = {
  from: number; to: number; label: string;
  gap: [start: number, end: number];
  travel: number; close: number; decoys: Kind[]; decoyChance: number;
};

export const RUN_MS = 90_000;
export const LIVES = 3;
export const PERFECT_MS = 55;
export const HIT_MS = 120;
/** With a moving crosshair, distance decides instead of time. These are world pixels, and 27 is the ring's edge. */
export const AIM_PX: Record<Grade, number> = { perfect: 9, good: 18, close: 27 };
const DECOY_PX = 16;
/** How long after its mark a target can still be chased, as a share of its travel time. */
const CHASE = 0.5;

/** One tap: when, and where the crosshair was. */
export type Tap = [t: number, x: number, y: number];

export const POINTS: Record<Grade, number> = { perfect: 150, good: 100, close: 50 };

/**
 * Tune difficulty here. `travel` is how long an icon needs to cross the lane to the ring.
 * `close` is the forgiving edge: past HIT_MS and up to `close`, a cloud still gives half points.
 */
export const WAVES: Wave[] = [
  { from: 0, to: 10_000, label: 'TAP THE CLOUDS', gap: [900, 800], travel: 2000, close: 220, decoys: [], decoyChance: 0 },
  { from: 10_000, to: 20_000, label: 'SUN: HOLD FIRE', gap: [800, 700], travel: 1800, close: 200, decoys: ['sun'], decoyChance: 0.35 },
  { from: 20_000, to: 35_000, label: 'HEAVY', gap: [560, 440], travel: 1400, close: 160, decoys: ['sun'], decoyChance: 0.4 },
  { from: 35_000, to: 40_000, label: 'BREATHE', gap: [950, 950], travel: 2000, close: 200, decoys: [], decoyChance: 0 },
  { from: 40_000, to: 55_000, label: 'STORM: HOLD FIRE', gap: [620, 480], travel: 1500, close: 160, decoys: ['storm', 'sun', 'storm'], decoyChance: 0.42 },
  { from: 55_000, to: 60_000, label: 'BREATHE', gap: [950, 950], travel: 2000, close: 200, decoys: [], decoyChance: 0 },
  { from: 60_000, to: RUN_MS, label: 'ALL IN', gap: [460, 300], travel: 1150, close: 120, decoys: ['storm', 'sun'], decoyChance: 0.45 },
];

export const waveAt = (t: number) => Math.max(0, WAVES.findIndex(w => t < w.to));

function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The same seed always gives the same notes, so the server can replay a run. */
export function makeNotes(seed: number): Note[] {
  const next = random(seed);
  const notes: Note[] = [];
  for (const wave of WAVES) {
    let t = wave.from + 1200;
    let first = true;
    while (t < wave.to - 200) {
      const progress = (t - wave.from) / (wave.to - wave.from);
      const gap = wave.gap[0] + (wave.gap[1] - wave.gap[0]) * progress;
      // A wave with decoys opens on its new decoy, so the player meets it right after reading the label.
      const decoy = wave.decoys.length > 0 && (first || next() < wave.decoyChance);
      const kind = decoy ? wave.decoys[first ? 0 : Math.floor(next() * wave.decoys.length)] : 'cloud';
      notes.push({ time: Math.round(t), kind, travel: wave.travel, window: kind === 'cloud' ? wave.close : HIT_MS });
      first = false;
      t += next() < 0.15 ? gap * 1.5 : gap;
    }
  }
  return notes;
}

export type RunEvent =
  | { type: 'hit'; grade: Grade; points: number; note: number }
  | { type: 'dodge'; points: number; note: number }
  | { type: 'baited'; kind: Kind; note: number }
  | { type: 'missed'; note: number }
  | { type: 'empty' }
  | { type: 'over' };

export type Stats = {
  score: number; perfect: number; good: number; close: number; dodged: number;
  baited: number; missed: number; bestCombo: number; time: number;
};

/** One run. Holds every rule and knows nothing about the screen or the network. */
export class Run {
  readonly notes: Note[];
  readonly done = new Set<number>();
  score = 0; combo = 0; bestCombo = 0; lives = LIVES;
  perfect = 0; good = 0; close = 0; dodged = 0; baited = 0; missed = 0;
  now = 0; over = false;
  private head = 0;
  private readonly paths: Path[];

  constructor(seed: number, readonly gyro = false) {
    this.notes = makeNotes(seed);
    this.paths = this.notes.map((n, i) => pathOf(seed, i, n.time, n.travel, gyro));
  }

  get multiplier() { return Math.min(4, 1 + Math.floor(this.combo / 8)); }

  /** Where a target is at a moment, measured from the middle of the sky. */
  positionAt(index: number, t: number) {
    const note = this.notes[index];
    return positionOf(this.paths[index], (note.time - t) / note.travel);
  }

  private closesAt(note: Note) { return note.time + (this.gyro ? note.travel * CHASE : note.window); }

  /** How far off a tap is: pixels with a moving crosshair, milliseconds with a fixed one. Infinity means out of range. */
  private missBy(index: number, t: number, x: number, y: number) {
    const note = this.notes[index];
    if (!this.gyro) {
      const off = Math.abs(note.time - t);
      return off <= note.window ? off : Infinity;
    }
    const at = this.positionAt(index, t);
    const off = Math.hypot(at.x - x, at.y - y);
    return off <= (note.kind === 'cloud' ? AIM_PX.close : DECOY_PX) ? off : Infinity;
  }

  advance(t: number): RunEvent[] {
    const out: RunEvent[] = [];
    if (this.over || t < this.now) return out;
    while (!this.over && this.head < this.notes.length) {
      const note = this.notes[this.head];
      const closes = this.closesAt(note);
      if (closes >= t) break;
      const index = this.head++;
      if (this.done.has(index)) continue;
      this.now = closes;
      this.done.add(index);
      if (note.kind === 'cloud') {
        this.missed++;
        out.push({ type: 'missed', note: index });
        this.loseLife(out);
      } else {
        const points = 20 * this.multiplier;
        this.dodged++;
        this.score += points;
        out.push({ type: 'dodge', points, note: index });
      }
    }
    if (this.over) return out;
    this.now = Math.min(t, RUN_MS);
    if (t >= RUN_MS) this.end(out);
    return out;
  }

  tap(t: number, x = 0, y = 0): RunEvent[] {
    const out = this.advance(t);
    if (this.over) return out;
    let index = -1;
    let best = Infinity;
    for (let i = this.head; i < this.notes.length && this.notes[i].time - t <= (this.gyro ? this.notes[i].travel : this.notes[i].window); i++) {
      if (this.done.has(i)) continue;
      const off = this.missBy(i, t, x, y);
      if (off < best) { best = off; index = i; }
    }
    if (index < 0) {
      this.combo = 0;
      out.push({ type: 'empty' });
      return out;
    }
    const note = this.notes[index];
    this.done.add(index);
    if (note.kind !== 'cloud') {
      this.baited++;
      out.push({ type: 'baited', kind: note.kind, note: index });
      this.loseLife(out);
      return out;
    }
    const grade: Grade = best <= (this.gyro ? AIM_PX.perfect : PERFECT_MS) ? 'perfect' : best <= (this.gyro ? AIM_PX.good : HIT_MS) ? 'good' : 'close';
    this[grade]++;
    // A close shot keeps the combo but does not build it.
    if (grade !== 'close') this.bestCombo = Math.max(this.bestCombo, ++this.combo);
    const points = POINTS[grade] * this.multiplier;
    this.score += points;
    out.push({ type: 'hit', grade, points, note: index });
    return out;
  }

  stats(): Stats {
    const { score, perfect, good, close, dodged, baited, missed, bestCombo, now } = this;
    return { score, perfect, good, close, dodged, baited, missed, bestCombo, time: now };
  }

  private loseLife(out: RunEvent[]) {
    this.combo = 0;
    this.lives--;
    if (this.lives <= 0) this.end(out);
  }

  private end(out: RunEvent[]) {
    this.over = true;
    out.push({ type: 'over' });
  }
}

/** Rebuilds a run from its taps. The server trusts this result, not the score a phone reports. */
export function replay(seed: number, taps: Tap[], gyro = false): Stats {
  const run = new Run(seed, gyro);
  for (const tap of taps) run.tap(...tap);
  run.advance(RUN_MS);
  return run.stats();
}
