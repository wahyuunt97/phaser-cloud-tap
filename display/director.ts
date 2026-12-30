import { RUN_MS } from '../shared/rules.ts';

export type Cam = { id: number; name: string; score: number; multiplier: number; lives: number; over: boolean; t: number };
export type Shot = { cam: number | null; caption: string; tight: boolean; since: number };
export type Rect = { x: number; y: number; w: number; h: number };

const GRID_MS = 6000;
const FEATURE_MS = 7000;
const SETTLE_MS = 2500;
const URGENT = 80;
const format = (n: number) => n.toLocaleString('en-US');

type Story = { cam: Cam; weight: number; caption: string; tight: boolean };

/** The most interesting true thing to say about one player right now. */
function storyOf(cam: Cam, record: number): Story {
  const at = (weight: number, caption: string, tight = false) => ({ cam, weight, caption, tight });
  if (cam.over) return at(cam.t >= RUN_MS ? 100 : 60, cam.t >= RUN_MS ? `${cam.name} survives with ${format(cam.score)}` : `${cam.name} is out at ${format(cam.score)}`, true);
  if (record > 0 && cam.score > record) return at(95, `${cam.name} is past the best score today`);
  if (cam.lives === 1) return at(80 + cam.t / RUN_MS, `${cam.name} has one life left`, true);
  if (cam.multiplier === 4) return at(50, `${cam.name} is on a 4x combo`);
  return at(20 + cam.score / 10_000, `${cam.name} at ${format(cam.score)}`);
}

/** Decides what the big screen shows: all cameras, or one of them up close. */
export function direct(cams: Cam[], record: number, shot: Shot, now: number): Shot {
  const cut = (story: Story | null): Shot => ({ cam: story?.cam.id ?? null, caption: story?.caption ?? '', tight: story?.tight ?? false, since: now });
  if (!cams.length) return shot.cam === null ? shot : cut(null);
  const stories = cams.map(c => storyOf(c, record)).sort((a, b) => b.weight - a.weight);
  const current = stories.find(s => s.cam.id === shot.cam);
  // The caption follows the player, but the camera stays put.
  const hold = (): Shot => current ? { ...shot, caption: current.caption, tight: current.tight } : shot;
  if (cams.length === 1) return current ? hold() : cut(stories[0]);

  const age = now - shot.since;
  if (shot.cam !== null && !current) return cut(null);
  if (age < SETTLE_MS) return hold();
  const next = stories.find(s => s.cam.id !== shot.cam)!;
  if (shot.cam === null) return next.weight >= URGENT || age >= GRID_MS ? cut(next) : shot;
  if (next.weight >= URGENT && next.weight > current!.weight + 10) return cut(next);
  return age >= FEATURE_MS ? cut(null) : hold();
}

/** One rectangle per camera. A featured camera takes the top, and the others line up below it. */
export function arrange(ids: number[], featured: number | null, w: number, h: number): Map<number, Rect> {
  const out = new Map<number, Rect>();
  if (featured !== null && ids.includes(featured)) {
    const rest = ids.filter(id => id !== featured);
    const top = rest.length ? Math.round(h * 0.72) : h;
    out.set(featured, { x: 0, y: 0, w, h: top });
    rest.forEach((id, i) => out.set(id, { x: (i * w) / rest.length, y: top, w: w / rest.length, h: h - top }));
    return out;
  }
  let columns = 1;
  let best = 0;
  for (let c = 1; c <= ids.length; c++) {
    const size = Math.min(w / c, h / Math.ceil(ids.length / c));
    if (size > best) { best = size; columns = c; }
  }
  const rows = Math.ceil(ids.length / columns);
  ids.forEach((id, i) => {
    const row = Math.floor(i / columns);
    // The last row stretches, so no part of the screen stays empty.
    const inRow = row === rows - 1 ? ids.length - row * columns : columns;
    out.set(id, { x: ((i % columns) * w) / inRow, y: (row * h) / rows, w: w / inRow, h: h / rows });
  });
  return out;
}
