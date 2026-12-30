import test from 'node:test';
import assert from 'node:assert/strict';
import { create, start, togglePause, shoot, tick, status } from './decoy-lattice/game.js';

function advance(s, seconds) {
  let left = seconds;
  while (left > 0) { const step = Math.min(left, 0.08); tick(s, step); left -= step; }
}

test('shooting the hardlight marker deploys it, recalls it, and prevents a committed volley from hitting the reactor', () => {
  const s = create(); start(s);
  assert.equal(shoot(s, 'marker').type, 'deployed');
  const e = s.enemies[0];
  advance(s, e.nextVolley + 1.6);
  assert.equal(s.reactor.hp, 100);
  assert.equal(shoot(s, 'marker').type, 'recalled');
  assert.equal(s.decoy.active, false);
});

test('leaving the decoy active beyond its safe window drains reactor charge', () => {
  const s = create(); start(s); shoot(s, 'marker');
  advance(s, 6.1);
  assert.ok(s.reactor.hp < 100);
});

test('sentries can only be damaged during their committed volley window', () => {
  const s = create(); start(s); const e = s.enemies[0];
  assert.equal(shoot(s, e.id).type, 'armored');
  advance(s, e.nextVolley + 0.02);
  assert.equal(e.state, 'volley');
  assert.equal(shoot(s, e.id).type, 'hit');
  assert.equal(e.hp, 1);
});

test('disabling each sentry during its volley wins the reactor defense', () => {
  const s = create(); start(s);
  for (const e of s.enemies) {
    e.state = 'volley'; e.exposedUntil = s.time + 2;
    assert.equal(shoot(s, e.id).type, 'hit');
    assert.equal(shoot(s, e.id).type, 'kill');
  }
  assert.equal(status(s).status, 'won');
  assert.equal(s.kills, 5);
});

test('uncovered reactor damage can end the run; pause freezes all timers', () => {
  const s = create(); start(s);
  s.reactor.hp = 1; const e = s.enemies[0]; e.state = 'volley'; e.shotAt = 0;
  tick(s, 0.02);
  assert.equal(s.status, 'lost');
  const paused = create(); start(paused); togglePause(paused); const before = paused.time;
  tick(paused, 1); assert.equal(paused.time, before);
  togglePause(paused); tick(paused, 0.05); assert.ok(paused.time > before);
});
