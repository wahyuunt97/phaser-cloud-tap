import type { Stats, Tap } from './rules.ts';

/** A player's name: 1 to 12 capital letters, digits or inner spaces, no leading or trailing space. The phone and the server both check it. */
export const NAME_PATTERN = /^[A-Z0-9](?:[A-Z0-9 ]{0,10}[A-Z0-9])?$/;

export type FromPhone =
  | { type: 'join'; id: string; name: string; motion: Motion }
  | { type: 'ready' }
  | { type: 'leave' }
  /** The sensor did not start, so whoever runs the booth can see why. */
  | { type: 'motion'; motion: Motion }
  /** The run so far: the phone's clock, the taps made since number `from`, and where the crosshair moved. */
  | { type: 'feed'; t: number; from: number; taps: Tap[]; aims: Tap[] }
  | { type: 'finish'; runId: string; taps: Tap[] };

export type ToPhone =
  | { type: 'queued'; position: number; waitSeconds: number }
  | { type: 'called'; seconds: number }
  | { type: 'expired' }
  | { type: 'start'; runId: string; seed: number; gyro: boolean }
  | { type: 'result'; runId: string; stats: Stats; rank: number; runsToday: number }
  | { type: 'rejected'; reason: string };

export type Score = { name: string; score: number; at: number };
/** Whether the phone's motion sensor works, or what stopped it. */
export const MOTIONS = ['on', 'insecure', 'unsupported', 'denied', 'silent'] as const;
export type Motion = typeof MOTIONS[number];

/** Everything the big screen needs to replay one player's run. */
export type Camera = { id: number; name: string; seed: number; elapsed: number; t: number; gyro: boolean; taps: Tap[]; aims: Tap[] };
export type Snapshot = {
  slots: number;
  waiting: number;
  playing: number;
  cameras: Camera[];
  top: Score[];
  pro: { name: string; score: number } | null;
};
