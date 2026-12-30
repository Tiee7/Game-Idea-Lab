import assert from "node:assert/strict";
import test from "node:test";
import { aimed, bearing, create, pad, reload, shoot, step, toggle, visible } from "./beacon/game.js";

function run(s, seconds, input = {}) {
  for (let t = 0; t < Math.round(seconds * 100); t++) step(s, input, 0.01);
}

test("prism port: two hits, rate limit, reload and pause", () => {
  const s = create();
  shoot(s);
  assert.equal(s.ammo, 8);
  toggle(s);
  shoot(s);
  shoot(s);
  assert.equal(s.ammo, 7);
  assert.equal(aimed(s).hp, 1);
  run(s, 0.2);
  shoot(s);
  assert.equal(s.kills, 1);
  reload(s);
  run(s, 0.5, { fire: true });
  assert.equal(s.ammo, 6);
  toggle(s);
  const snapshot = structuredClone(s);
  run(s, 10, { forward: 1, turn: 1, fire: true });
  assert.deepEqual(s, snapshot);
  toggle(s);
  run(s, 0.81);
  assert.equal(s.ammo, 8);
});

test("prism port: cover stops movement and shots in both directions", () => {
  const s = create();
  toggle(s);
  s.player = { x: 5, z: -6, angle: 0 };
  const d = { ...s.drones[0], x: 5, z: 1, lock: { x: 5, z: -6 }, charge: 0.05 };
  s.drones = [d];
  assert.equal(visible(s.player, d), false);
  assert.equal(visible(d, s.player), false);
  run(s, 0.5, { forward: 1, fire: true });
  assert.ok(s.player.z < -5);
  assert.equal(d.hp, 2);
  assert.equal(s.hp, 100);
});

test("prism port: avoid a telegraphed strike by leaving its locked position", () => {
  const stationary = create();
  toggle(stationary);
  run(stationary, 1.7);
  assert.ok(stationary.drones[0].lock);
  const moving = structuredClone(stationary);
  run(stationary, 1.2);
  run(moving, 1.2, { side: 1 });
  assert.equal(stationary.hp, 84);
  assert.equal(moving.hp, 100);
  run(stationary, 30);
  assert.equal(stationary.status, "lost");
  assert.equal(stationary.hp, 0);
});

test("prism port: one repair per wave and an empty magazine auto-reloads", () => {
  const s = create();
  toggle(s);
  Object.assign(s.player, pad);
  run(s, 0.01);
  assert.equal(s.repair, true);
  s.hp = 30;
  s.ammo = 1;
  shoot(s);
  run(s, 0.1);
  assert.equal(s.hp, 65);
  assert.equal(s.repair, false);
  assert.equal(s.ammo, 0);
  run(s, 1.25);
  assert.equal(s.hp, 65);
  assert.equal(s.ammo, 8);
});

test("prism port: drones round cover and all three waves can be cleared from either entrance", () => {
  for (const east of [false, true]) {
    const s = create(east);
    toggle(s);
    for (let i = 0; i < 2000 && s.status === "running"; i++) {
      const target = s.drones.find((d) => visible(s.player, d));
      if (target) s.player.angle = bearing(s.player, target);
      step(s, { fire: !!target }, 0.025);
    }
    assert.equal(s.status, "won");
    assert.equal(s.kills, 9);
    assert.equal(s.wave, 3);
  }
});

test("prism port: free aim respects elevation and centers the sight", () => {
  const s = create();
  toggle(s);
  assert.equal(aimed(s), s.drones[0]);
  run(s, 0.42, { tilt: 1 });
  assert.equal(aimed(s), undefined);
  shoot(s);
  assert.equal(s.ammo, 7);
  assert.equal(s.drones[0].hp, 2);
  run(s, 0.42, { tilt: -1 });
  shoot(s);
  assert.equal(s.drones[0].hp, 1);
  run(s, 2, { tilt: -1 });
  assert.equal(s.player.pitch, -0.76);
});
