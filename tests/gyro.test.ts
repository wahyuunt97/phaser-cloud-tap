import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aimFrom } from '../game/gyro.ts';

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1.5, `${a} is not near ${b}`);

test('holding still keeps the ring in the middle', () => {
  const aim = aimFrom({ alpha: 200, beta: 50, gamma: 3 }, { alpha: 200, beta: 50, gamma: 3 });
  near(aim.x, 0);
  near(aim.y, 0);
});

test('turning right moves the ring right, and tilting up moves it up', () => {
  // Compass angles grow counterclockwise, so turning right lowers alpha.
  for (const beta of [60, 89, 91, 100]) {
    const start = { alpha: 5, beta, gamma: 0 };
    assert.ok(aimFrom(start, { ...start, alpha: 355 }).x > 20);
    assert.ok(aimFrom(start, { ...start, alpha: 15 }).x < -20);
    near(aimFrom(start, { ...start, beta: beta + 10 }).y, -36);
    near(aimFrom(start, { ...start, beta: beta - 10 }).y, 36);
  }
});

test('the ring stays on screen however far the phone turns', () => {
  const aim = aimFrom({ alpha: 0, beta: 80, gamma: 0 }, { alpha: 270, beta: 80, gamma: 0 });
  assert.equal(aim.x, 90);
});
