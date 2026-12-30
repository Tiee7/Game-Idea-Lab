import test from 'node:test';
import assert from 'node:assert/strict';
import { create, start, selectRelay, chargeRelay, fire, step, reset } from './game.js';

test('charging a chosen relay spends a cell and makes one armor-piercing shot', () => {
  const s = create(); start(s); assert.equal(selectRelay(s, 1), true); assert.equal(chargeRelay(s), true);
  assert.equal(s.cells, 2); assert.equal(fire(s, 0), true); assert.equal(s.enemies[0].hp, 1); assert.equal(s.relays[1].charge, 0);
  step(s, {}, .31); assert.equal(fire(s, 0), 'armored'); assert.equal(s.enemies[0].hp, 1);
});

test('ordinary fire only damages a target during its readable attack opening', () => {
  const s = create(); start(s); assert.equal(fire(s, 0), 'armored');
  step(s, {}, 2.7); assert.ok(s.enemies[0].vulnerable > 0); assert.equal(fire(s, 0), true); assert.equal(s.enemies[0].hp, 2);
});

test('movement can leave the telegraphed lane before attack resolution', () => {
  const s = create(); start(s); const hp = s.hp; step(s, { x: 1 }, 1); step(s, { x: 1 }, 1); step(s, { x: 1 }, .8); assert.equal(s.hp, hp);
});

test('charge is limited by cells; killing every guard wins and reset restores the run', () => {
  const s = create(); start(s); assert.equal(chargeRelay(s), true); assert.equal(chargeRelay(s), false);
  for (const e of s.enemies) e.hp = 2;
  for (let id = 0; id < 3; id++) { selectRelay(s, id); chargeRelay(s); step(s, {}, .31); fire(s, id); }
  assert.equal(s.status, 'won'); reset(s); assert.equal(s.status, 'ready'); assert.equal(s.cells, 3); assert.equal(s.score, 0);
});

test('pause freezes combat state', () => {
  const s = create(); start(s); step(s, {}, .5); const time = s.time; s.status = 'paused'; step(s, { x: 1 }, 5); assert.equal(s.time, time);
});
