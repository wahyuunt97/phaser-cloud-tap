import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pathOf, positionOf } from '../shared/flight.ts';

test('with a fixed crosshair every target crosses the middle exactly on time', () => {
  for (let i = 0; i < 300; i++) {
    const at = positionOf(pathOf(5, i, 30_000, 1400, false), 0);
    assert.ok(Math.abs(at.x) + Math.abs(at.y) < 1e-9);
  }
});

test('targets start level and later come from many directions', () => {
  for (let i = 0; i < 50; i++) assert.equal(pathOf(5, i, 5000, 2000, false).dy, 0);
  assert.ok(new Set(Array.from({ length: 50 }, (_, i) => pathOf(5, i, 30_000, 1400, false).dy.toFixed(1))).size > 5);
});

test('later targets come from above and below, not only from the sides', () => {
  const paths = Array.from({ length: 300 }, (_, i) => pathOf(9, i, 30_000, 1400, false));
  assert.ok(paths.some(p => p.dy > 0.7), 'from below');
  assert.ok(paths.some(p => p.dy < -0.7), 'from above');
  assert.ok(paths.some(p => Math.abs(p.dx) < 0.3), 'straight up or down');
});
