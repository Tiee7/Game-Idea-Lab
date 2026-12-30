import test from 'node:test';
import assert from 'node:assert/strict';
import { create, start, togglePause, aimAt, shoot, step, getExposure } from './shard-circuit/game.js';

test('cutting an energy tether opens a temporary core window', () => {
  const s = create(17); start(s);
  aimAt(s, { x: -2.6, z: 9 });
  assert.equal(shoot(s).type, 'tether');
  assert.equal(s.anchors[0].active, false);
  assert.ok(getExposure(s) > 3.7);
  aimAt(s, s.core);
  assert.equal(shoot(s).type, 'blocked', 'weapon cadence prevents firing twice immediately');
  for (let i = 0; i < 5; i++) step(s, {}, .06);
  assert.equal(shoot(s).type, 'core');
  assert.equal(s.core.hp, 3);
});

test('reconnects restore the link and add return pulse charge', () => {
  const s = create(); start(s);
  aimAt(s, { x: 2.6, z: 9 }); shoot(s);
  s.time = s.anchors[1].regrowAt - .01;
  const before = s.burst;
  step(s, {}, .03);
  assert.equal(s.anchors[1].active, true);
  assert.equal(s.burst, before + 12);
});

test('misses charge a counterburst and the counterburst damages armor', () => {
  const s = create(); start(s);
  for (let i = 0; i < 5; i++) { s.cooldown = 0; s.player.angle = Math.PI / 2; shoot(s); }
  assert.equal(s.counterbursts, 1);
  assert.equal(s.player.hp, 78);
  assert.equal(s.burst, 26);
});

test('pause freezes movement and anchor fire, then resume restores the run', () => {
  const s = create(); start(s);
  const z = s.player.z, fireAt = s.anchors[0].fireAt;
  togglePause(s); step(s, { forward: 1 }, 1);
  assert.equal(s.player.z, z);
  assert.equal(s.anchors[0].fireAt, fireAt);
  togglePause(s); step(s, { forward: 1 }, .05);
  assert.ok(s.player.z > z);
});

test('four core hits during exposure finish the encounter', () => {
  const s = create(); start(s);
  aimAt(s, { x: -2.6, z: 9 }); shoot(s);
  aimAt(s, s.core);
  for (let i = 0; i < 4; i++) { for (let n = 0; n < 5; n++) step(s, {}, .06); shoot(s); }
  assert.equal(s.status, 'won');
});
