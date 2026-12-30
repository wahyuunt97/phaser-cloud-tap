import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arrange, direct, type Cam, type Shot } from '../display/director.ts';

const cam = (id: number, more: Partial<Cam> = {}): Cam => ({ id, name: `P${id}`, score: 100, multiplier: 1, lives: 3, over: false, t: 5000, ...more });
const grid: Shot = { cam: null, caption: '', tight: false, since: 0 };

test('one player gets the whole screen', () => {
  const shot = direct([cam(1)], 0, grid, 0);
  assert.equal(shot.cam, 1);
  assert.deepEqual(arrange([1], 1, 1000, 600).get(1), { x: 0, y: 0, w: 1000, h: 600 });
});

test('several players start on the grid, then one gets a close-up, then the grid returns', () => {
  const cams = [cam(1), cam(2), cam(3)];
  assert.equal(direct(cams, 0, grid, 3000).cam, null);
  const close = direct(cams, 0, grid, 6000);
  assert.notEqual(close.cam, null);
  assert.equal(direct(cams, 0, close, 13_000).cam, null);
});

test('a last life interrupts the grid', () => {
  const shot = direct([cam(1), cam(2, { lives: 1 })], 0, grid, 2600);
  assert.equal(shot.cam, 2);
  assert.equal(shot.caption, 'P2 has one life left');
  assert.ok(shot.tight);
});

test('cameras do not cut faster than a viewer can follow', () => {
  const cams = [cam(1), cam(2, { lives: 1 })];
  assert.equal(direct(cams, 0, grid, 2000).cam, null);
});

test('a featured player who leaves hands the screen back to the grid', () => {
  assert.equal(direct([cam(1), cam(2)], 0, { cam: 9, caption: '', tight: false, since: 0 }, 100).cam, null);
});

test('camera layouts fill the screen without overlap', () => {
  for (let n = 1; n <= 10; n++) {
    const ids = Array.from({ length: n }, (_, i) => i);
    for (const featured of [null, 0]) {
      const rects = [...arrange(ids, featured, 1000, 700).values()];
      assert.equal(rects.length, n);
      assert.ok(Math.abs(rects.reduce((sum, r) => sum + r.w * r.h, 0) - 700_000) < 1);
      for (const r of rects) assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.w <= 1000.01 && r.y + r.h <= 700.01);
    }
  }
});
