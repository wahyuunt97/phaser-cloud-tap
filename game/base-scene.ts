import Phaser from 'phaser';
import { Run, RUN_MS, waveAt, WAVES, type Grade, type Kind, type RunEvent, type Tap } from '../shared/rules.ts';
import { makeTextures } from './art.ts';

export const WIDTH = 216;
export const START_DELAY = 3000;
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

export type Hooks = {
  count?(text: string): void;
  wave?(label: string): void;
  events?(run: Run, events: RunEvent[]): void;
  over?(taps: Tap[]): void;
};
/** Taps made somewhere else: on a phone, or by the demo player. */
export type Feed = { taps: Tap[]; aims: Tap[]; clock: () => number };
export type Aim = { x: number; y: number };

const AIM_SAMPLE_MS = 50;

/** Runs one game and reports what happens. The subclasses only draw it. */
export abstract class BaseScene extends Phaser.Scene {
  run: Run | null = null;
  protected worldHeight = 0;
  /** Where the crosshair is, measured from the middle. The phone's sensor replaces this. */
  aimSource: () => Aim = () => ({ x: 0, y: 0 });
  protected aim: Aim = { x: 0, y: 0 };
  private aims: Tap[] = [];
  private taps: Tap[] = [];
  private feed: Feed | null = null;
  private applied = 0;
  private startAt = 0;
  private wave = -1;
  private count = 0;
  private hooks: Hooks = {};

  constructor(key: string, private readonly fixedHeight?: number) { super(key); }

  protected abstract build(): void;
  protected abstract clear(): void;
  protected abstract place(run: Run, t: number): void;
  protected abstract shoot(note: number, grade: Grade): void;
  protected abstract hurt(kind: Kind, note: number): void;
  protected dodged(_note: number) {}

  create() {
    makeTextures(this);
    this.worldHeight = this.fixedHeight ?? this.scale.height;
    this.build();
  }

  begin(seed: number, gyro: boolean, hooks: Hooks, feed: Feed | null = null) {
    this.clear();
    this.run = new Run(seed, gyro);
    this.taps = [];
    this.aims = [];
    this.aim = { x: 0, y: 0 };
    this.feed = feed;
    this.applied = 0;
    this.wave = -1;
    this.count = 0;
    this.hooks = hooks;
    this.startAt = performance.now() + START_DELAY;
  }

  /** What the phone has done so far, for the big screen. */
  progress() {
    const aims = this.aims;
    this.aims = [];
    return { t: this.run?.now ?? 0, taps: this.taps, aims };
  }

  /** `at` is the time of the input event itself, so a slow frame does not count against the player. */
  tap(at: number) {
    if (!this.run || this.run.over || this.feed || at < this.startAt) return;
    const t = Math.max(this.run.now, Math.round(at - this.startAt));
    this.readAim(t);
    const tap: Tap = [t, this.aim.x, this.aim.y];
    this.taps.push(tap);
    this.handle(this.run.tap(...tap));
  }

  update() {
    const run = this.run;
    if (!run || run.over) return;
    const t = Math.floor(this.feed ? this.feed.clock() : performance.now() - this.startAt);
    this.readAim(t);
    if (t < 0) {
      const count = Math.ceil(-t / 1000);
      if (count !== this.count) this.hooks.count?.(String(this.count = count));
    } else {
      const wave = waveAt(Math.min(t, RUN_MS - 1));
      if (wave !== this.wave) {
        if (this.wave < 0) this.hooks.count?.('');
        this.wave = wave;
        this.hooks.wave?.(WAVES[wave].label);
      }
      // A camera that opens late catches up without replaying every old effect.
      const quiet = t - run.now > 1500;
      while (this.feed && !run.over && this.applied < this.feed.taps.length && this.feed.taps[this.applied][0] <= t) {
        this.handle(run.tap(...this.feed.taps[this.applied++]), quiet);
      }
      this.handle(run.advance(t), quiet);
    }
    if (!run.over) this.place(run, t);
  }

  /** Whole pixels only, so the phone and the server work with the same numbers. */
  private readAim(t: number) {
    if (!this.run?.gyro) return;
    if (!this.feed) {
      const { x, y } = this.aimSource();
      this.aim = { x: Math.round(x), y: Math.round(y) };
      const last = this.aims[this.aims.length - 1];
      if (t >= 0 && (!last || t - last[0] >= AIM_SAMPLE_MS)) this.aims.push([t, this.aim.x, this.aim.y]);
      return;
    }
    const aims = this.feed.aims;
    const next = aims.findIndex(a => a[0] > t);
    const b = next < 0 ? aims[aims.length - 1] : aims[next];
    if (!b) return;
    const a = next > 0 ? aims[next - 1] : b;
    const part = b[0] > a[0] ? (t - a[0]) / (b[0] - a[0]) : 1;
    this.aim = { x: a[1] + (b[1] - a[1]) * Math.min(1, part), y: a[2] + (b[2] - a[2]) * Math.min(1, part) };
  }

  private handle(events: RunEvent[], quiet = false) {
    if (!events.length || !this.run) return;
    if (!quiet) {
      for (const e of events) {
        if (e.type === 'hit') this.shoot(e.note, e.grade);
        if (e.type === 'baited') this.hurt(e.kind, e.note);
        if (e.type === 'missed') this.hurt('cloud', e.note);
        if (e.type === 'dodge') this.dodged(e.note);
      }
    }
    this.hooks.events?.(this.run, events);
    if (this.run.over) this.hooks.over?.(this.taps);
  }
}
