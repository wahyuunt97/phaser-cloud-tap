export type Path = { dx: number; dy: number; bend: number; x: number; y: number };

/** World pixels from the edge of a phone screen to the middle. */
export const REACH = 134;
/** How far the crosshair may move from the middle, in world pixels. */
export const AIM_LIMIT = { x: 90, up: 95, down: 80 };

const LEVEL_UNTIL = 20_000;
const mix = (seed: number, i: number) => {
  let x = Math.imul(seed ^ (i * 0x9e3779b1), 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
};

/** Where a target comes from. It depends on the seed only, so the phone and the big screen draw the same flight. */
export function pathOf(seed: number, index: number, time: number, travel: number, gyro: boolean): Path {
  const side = mix(seed, index * 3) < 0.5 ? -1 : 1;
  // With a moving crosshair the targets pass beside the middle. Fast targets stay closer to it, so they can be reached.
  const spread = gyro ? 55 * (travel / 2000) * Math.min(1, time / 15_000) : 0;
  const x = (mix(seed, index * 3 + 7001) * 2 - 1) * spread;
  const y = (mix(seed, index * 3 + 7002) * 2 - 1) * spread;
  // The first 20 seconds stay level, so the player learns the timing before the directions.
  if (time < LEVEL_UNTIL) return { dx: side, dy: 0, bend: 0, x, y };
  const angle = mix(seed, index * 3 + 1) * Math.PI * 2;
  return { dx: Math.cos(angle), dy: Math.sin(angle), bend: (mix(seed, index * 3 + 2) - 0.5) * 90, x, y };
}

/** Distance from the middle. `p` counts down from 1 at the edge to 0 on the path's mark, then below 0 on the way out. */
export function positionOf(path: Path, p: number) {
  const curve = path.bend * p * p;
  return { x: path.x + path.dx * p * REACH - path.dy * curve, y: path.y + path.dy * p * REACH + Math.abs(path.dx) * curve };
}
