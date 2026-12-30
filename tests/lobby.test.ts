import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Lobby } from '../server/lobby.ts';

function full() {
  const lobby = new Lobby(10);
  for (let i = 0; i < 10; i++) lobby.join(`p${i}`, 'AAA', 0);
  return lobby;
}

test('ten players start at once and the eleventh waits', () => {
  const lobby = full();
  assert.equal(lobby.playing.length, 10);
  assert.deepEqual(lobby.join('late', 'BBB', 0), []);
  assert.equal(lobby.queue.length, 1);
});

test('a finished run calls the next player in order', () => {
  const lobby = full();
  lobby.join('a', 'BBB', 0);
  lobby.join('b', 'CCC', 0);
  assert.deepEqual(lobby.leave('p3', 5), [{ type: 'called', id: 'a' }]);
  assert.deepEqual(lobby.ready('a', 6), [{ type: 'play', id: 'a' }]);
  assert.equal(lobby.playing.length, 10);
});

test('a player who does not answer loses the place to the next one', () => {
  const lobby = full();
  lobby.join('a', 'BBB', 0);
  lobby.join('b', 'CCC', 0);
  lobby.leave('p0', 0);
  assert.deepEqual(lobby.tick(10_000), [{ type: 'expired', id: 'a' }, { type: 'called', id: 'b' }]);
});

test('a newcomer cannot jump the line', () => {
  const lobby = full();
  lobby.join('a', 'BBB', 0);
  lobby.leave('p0', 0);
  assert.deepEqual(lobby.join('new', 'DDD', 1), []);
});

test('a lost phone keeps its slot for ten seconds', () => {
  const lobby = full();
  lobby.setConnected('p0', false, 0);
  lobby.tick(9_999);
  assert.ok(lobby.find('p0'));
  lobby.tick(10_000);
  assert.equal(lobby.find('p0'), undefined);
});

test('a slot is freed when no result ever arrives', () => {
  const lobby = full();
  lobby.tick(100_000);
  assert.equal(lobby.playing.length, 0);
});
