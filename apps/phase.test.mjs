import test from "node:test";
import assert from "node:assert/strict";
import { create, toggle, phaseShift, shoot, step } from "./phase/game.js";

function face(s, enemy) {
  s.player.angle = Math.atan2(enemy.x - s.player.x, enemy.z - s.player.z);
}
function fire(s) {
  if (s.cooldown > 0) step(s, {}, s.cooldown + 0.005);
  shoot(s);
}

test("phase shift changes the only damaging color and broadcasts a committed shot", () => {
  const s = create();
  toggle(s);
  const target = s.drones[0];
  s.drones = [target];
  target.phase = "amber";
  face(s, target);

  assert.equal(shoot(s), undefined);
  assert.equal(target.hp, 2);
  assert.equal(s.phaseMisses, 1);
  assert.equal(s.ammo, 7);
  step(s, {}, 0.2);

  assert.equal(phaseShift(s), true);
  assert.equal(s.phase, "amber");
  assert.equal(target.lock.x, s.player.x);
  assert.ok(target.charge > 0);
  assert.equal(phaseShift(s), false);
  fire(s);
  assert.equal(target.hp, 1);
  fire(s);
  assert.equal(s.drones.includes(target), false);
  assert.equal(s.kills, 1);
});

test("enemy phase changes make waiting viable, while a lock shot can be dodged", () => {
  const s = create();
  toggle(s);
  const target = s.drones[0];
  s.drones = [target];
  target.phase = "cyan";
  target.phaseTimer = 0.01;
  step(s, {}, 0.03);
  assert.equal(target.phase, "amber");

  assert.equal(phaseShift(s), true);
  const saved = { ...target.lock };
  s.player.x += 3;
  for (let i = 0; i < 80; i++) step(s, {}, 1 / 60);
  assert.deepEqual(target.lock, null);
  assert.equal(s.hp, 100);
  assert.notDeepEqual({ x: s.player.x, z: s.player.z }, saved);
});

test("paused phase and movement states freeze; clearing each wave advances the campaign", () => {
  const s = create();
  toggle(s);
  s.ammo = 40;
  s.player.x = 0;
  s.player.z = 0;
  s.status = "paused";
  const frozen = structuredClone(s);
  step(s, { forward: 1 }, 1);
  assert.deepEqual(s, frozen);
  s.status = "running";
  for (let wave = 1; wave <= 3; wave++) {
    for (const target of [...s.drones]) {
      target.lock = null;
      target.x = 0;
      target.z = 5;
      target.cooldown = 100;
      target.phase = s.phase;
      target.phaseTimer = 100;
      face(s, target);
      for (const [i, other] of s.drones.filter((d) => d !== target).entries()) {
        other.x = i ? 6 : -6;
        other.z = 5;
        other.lock = null;
        other.cooldown = 100;
      }
      fire(s);
      fire(s);
    }
    if (wave < 3) {
      step(s, {}, 2.1);
      assert.equal(s.wave, wave + 1);
      assert.equal(s.drones.length, 3);
    }
  }
  assert.equal(s.status, "won");
  assert.equal(s.kills, 9);
});
