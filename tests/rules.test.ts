import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AIM_LIMIT } from '../shared/flight.ts';
import { HIT_MS, LIVES, PERFECT_MS, POINTS, makeNotes, replay, Run, RUN_MS, type Tap } from '../shared/rules.ts';

const clouds = (seed: number) => makeNotes(seed).filter(n => n.kind === 'cloud').map(n => n.time);
const middle = (times: number[]): Tap[] => times.map(t => [t, 0, 0]);

test('the same seed gives the same notes', () => {
  assert.deepEqual(makeNotes(7), makeNotes(7));
  assert.notDeepEqual(makeNotes(7), makeNotes(8));
});

test('two notes are never tappable at the same moment', () => {
  for (let seed = 0; seed < 200; seed++) {
    const notes = makeNotes(seed);
    for (let i = 1; i < notes.length; i++) assert.ok(notes[i].time - notes[i - 1].time > notes[i].window + notes[i - 1].window);
  }
});

test('the first wave has clouds only', () => {
  for (let seed = 0; seed < 50; seed++) assert.ok(makeNotes(seed).every(n => n.time >= 10_000 || n.kind === 'cloud'));
});

test('a flawless run lasts to the end and keeps every life', () => {
  const stats = replay(3, middle(clouds(3)));
  assert.equal(stats.time, RUN_MS);
  assert.equal(stats.baited + stats.missed, 0);
  assert.equal(stats.perfect, clouds(3).length);
});

test('a tap is graded by how far it is from the ring', () => {
  const gradeAt = (off: number) => {
    const run = new Run(3);
    const event = run.tap(run.notes[0].time + off)[0];
    return { event, run };
  };
  for (const [off, grade] of [[0, 'perfect'], [PERFECT_MS, 'perfect'], [-HIT_MS, 'good'], [HIT_MS + 1, 'close'], [-220, 'close']] as const) {
    const { event, run } = gradeAt(off);
    assert.deepEqual(event, { type: 'hit', grade, points: POINTS[grade], note: 0 });
    assert.equal(run.lives, LIVES);
  }
  assert.equal(gradeAt(-221).event.type, 'empty');
});

test('a close shot keeps the combo without building it', () => {
  const run = new Run(3);
  run.tap(run.notes[0].time);
  run.tap(run.notes[1].time - 200);
  assert.equal(run.combo, 1);
});

test('the forgiving edge never makes a decoy easier to shoot', () => {
  for (const n of makeNotes(3)) if (n.kind !== 'cloud') assert.equal(n.window, HIT_MS);
});

test('doing nothing ends the run after three missed clouds', () => {
  const stats = replay(3, []);
  assert.equal(stats.missed, LIVES);
  assert.equal(stats.score, 0);
});

test('tapping a decoy costs a life and the combo', () => {
  const run = new Run(3);
  const decoy = run.notes.findIndex(n => n.kind !== 'cloud');
  for (const n of run.notes.slice(0, decoy)) run.tap(n.time);
  assert.ok(run.combo > 0);
  run.tap(run.notes[decoy].time);
  assert.equal(run.lives, LIVES - 1);
  assert.equal(run.combo, 0);
});

test('tapping nonstop does not survive the decoys', () => {
  const spam = Array.from({ length: 900 }, (_, i) => i * 100);
  assert.ok(replay(3, middle(spam)).time < 40_000);
});

test('playing frame by frame gives the same result as the replay', () => {
  const taps = clouds(11).map((t, i) => t + ((i * 37) % 90) - 45);
  const run = new Run(11);
  let next = 0;
  for (let t = 0; t <= RUN_MS; t += 16) {
    while (next < taps.length && taps[next] <= t) run.tap(taps[next++]);
    run.advance(t);
  }
  run.advance(RUN_MS);
  assert.deepEqual(run.stats(), replay(11, middle(taps)));
});

/** Taps that follow every cloud, `early` ms before its mark. */
const follow = (seed: number, early = 0): Tap[] => {
  const run = new Run(seed, true);
  return run.notes.flatMap((n, i): Tap[] => {
    const at = run.positionAt(i, n.time - early);
    return n.kind === 'cloud' ? [[n.time - early, Math.round(at.x), Math.round(at.y)]] : [];
  });
};

test('with a moving crosshair, aiming at every cloud wins the run', () => {
  for (const early of [0, 250]) {
    const stats = replay(4, follow(4, early), true);
    assert.equal(stats.missed, 0);
    assert.equal(stats.baited, 0);
    assert.equal(stats.time, RUN_MS);
  }
});

test('with a moving crosshair, the right moment in the wrong place misses', () => {
  const run = new Run(4, true);
  const at = run.positionAt(0, run.notes[0].time);
  assert.equal(run.tap(run.notes[0].time, Math.round(at.x) + 40, Math.round(at.y))[0].type, 'empty');
});

test('every cloud can be reached with the crosshair', () => {
  for (let seed = 0; seed < 50; seed++) {
    for (const [, x, y] of follow(seed)) assert.ok(Math.abs(x) <= AIM_LIMIT.x && y >= -AIM_LIMIT.up && y <= AIM_LIMIT.down);
  }
});
