import { AIM_LIMIT } from '../shared/flight.ts';
import type { Motion } from '../shared/protocol.ts';
import type { Aim } from './base-scene.ts';

type Angles = { alpha: number; beta: number; gamma: number };

const PIXELS_PER_DEGREE = 3.6;
const SMOOTHING = 0.4;
const FIRST_READING_MS = 2000;

/** The device's axes in world space, as the columns of a rotation matrix (Z-X'-Y'' order, as the browser defines it). */
function axes({ alpha, beta, gamma }: Angles) {
  const rad = Math.PI / 180;
  const [ca, sa, cb, sb, cg, sg] = [Math.cos(alpha * rad), Math.sin(alpha * rad), Math.cos(beta * rad), Math.sin(beta * rad), Math.cos(gamma * rad), Math.sin(gamma * rad)];
  return {
    right: [ca * cg - sa * sb * sg, sa * cg + ca * sb * sg, -cb * sg],
    up: [-sa * cb, ca * cb, sb],
    back: [ca * sg + sa * sb * cg, sa * sg - ca * sb * cg, cb * cg],
  };
}

const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const degrees = (sine: number) => Math.asin(Math.max(-1, Math.min(1, sine))) * 180 / Math.PI;
const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v));

/**
 * Where the phone points now, compared with where it pointed at the start.
 * Comparing directions instead of raw angles keeps it steady however the player holds the phone.
 */
export function aimFrom(start: Angles, now: Angles): Aim {
  const from = axes(start);
  const forward = axes(now).back.map(v => -v);
  return {
    x: clamp(degrees(dot(forward, from.right)) * PIXELS_PER_DEGREE, -AIM_LIMIT.x, AIM_LIMIT.x),
    y: clamp(-degrees(dot(forward, from.up)) * PIXELS_PER_DEGREE, -AIM_LIMIT.up, AIM_LIMIT.down),
  };
}

let latest: Angles | null = null;
let start: Angles | null = null;
let aim: Aim = { x: 0, y: 0 };
let listening = false;

function read(e: DeviceOrientationEvent) {
  if (e.alpha === null || e.beta === null || e.gamma === null) return;
  latest = { alpha: e.alpha, beta: e.beta, gamma: e.gamma };
  if (!start) return;
  const goal = aimFrom(start, latest);
  aim = { x: aim.x + (goal.x - aim.x) * SMOOTHING, y: aim.y + (goal.y - aim.y) * SMOOTHING };
}

type Sensor = { requestPermission?: () => Promise<string> };

/** Must run straight from a tap, because phones only ask the player for permission then. */
export async function enableGyro(): Promise<Motion> {
  if (latest) return 'on';
  if (!window.isSecureContext) return 'insecure';
  if (typeof DeviceOrientationEvent === 'undefined') return 'unsupported';
  const sensor = DeviceOrientationEvent as unknown as Sensor;
  try {
    if (sensor.requestPermission && await sensor.requestPermission() !== 'granted') return 'denied';
  } catch { return 'denied'; }
  if (!listening) {
    listening = true;
    addEventListener('deviceorientation', read);
  }
  // Some devices have the event but no sensor, so only a real reading counts.
  const deadline = performance.now() + FIRST_READING_MS;
  while (!latest && performance.now() < deadline) await new Promise(r => setTimeout(r, 30));
  return latest ? 'on' : 'silent';
}

/** Makes the current pose the middle of the screen. */
export function center() {
  start = latest;
  aim = { x: 0, y: 0 };
}

export const currentAim = () => aim;
