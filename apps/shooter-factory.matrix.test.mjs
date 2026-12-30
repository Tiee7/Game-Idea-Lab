import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createGame, act, tick } from './shooter-factory/engine.js';

const matrix = JSON.parse(readFileSync(new URL('./shooter-factory/matrix.json', import.meta.url), 'utf8'));

function killOne(state, enemy) {
  const drift = state.config.mechanic === 'wind' ? state.wind * .08 : 0;
  enemy.x = .5;
  for (const other of state.enemies) {
    if (other.alive && other !== enemy) other.x = other.id % 2 ? .12 : .88;
  }
  state.player.x = .5 - drift;
  while (enemy.alive) {
    if (state.player.ammo <= 0) act(state, 'reload');
    const hp = enemy.hp;
    act(state, 'fire');
    assert.ok(!enemy.alive || enemy.hp < hp,
      `${state.config.slug}: shot did not damage isolated enemy ${enemy.id}`);
  }
}

function clearEnemies(state) {
  for (const enemy of state.enemies) if (enemy.alive) killOne(state, enemy);
}

function winRow(row) {
  const state = createGame(row);
  const config = state.config;
  if (config.objective === 'clear') {
    for (let wave = 0; wave < config.waves; wave++) {
      clearEnemies(state);
      tick(state, .01);
    }
  } else if (config.objective === 'protect' || config.objective === 'survive') {
    clearEnemies(state);
    tick(state, config.duration);
  } else if (config.objective === 'collect') {
    for (const item of state.pickups) {
      state.player.x = item.x;
      state.player.z = item.z;
      tick(state, .01);
    }
  } else {
    clearEnemies(state);
    tick(state, config.duration * .72);
    state.player.x = .9;
    tick(state, .01);
  }
  assert.ok(state.ended && state.won, `${config.slug}: deterministic strategy did not win (${state.reason})`);
}

test('all 300 matrix games have a reachable win in both perspectives and all objectives', () => {
  assert.equal(matrix.length, 300);
  const perspectives = new Map([['fps', 0], ['tps', 0]]);
  const objectives = new Map(['clear', 'survive', 'protect', 'collect', 'extract'].map(key => [key, 0]));
  for (const row of matrix) {
    winRow(row);
    perspectives.set(row.perspective, perspectives.get(row.perspective) + 1);
    objectives.set(row.objective, objectives.get(row.objective) + 1);
  }
  assert.deepEqual([...perspectives.values()], [150, 150]);
  assert.deepEqual([...objectives.values()], [60, 60, 60, 60, 60]);
});
