import test from "node:test";
import assert from "node:assert/strict";
import { choose, dash, dt, newRun, step } from "./ember/game.js";

function start(seed) {
  const run = newRun(seed);
  run.state = "play";
  return run;
}

test("ember: dash strikes once, shields against orbs and cannot chain on cooldown", () => {
  const run = start(1);
  const { player, enemies } = run;
  const guard = enemies[0];
  guard.x = player.x + 25;
  guard.y = player.y;
  run.orbs.push({ x: player.x + 8, y: player.y, speed: 0, dir: 0 });
  dash(run, 1, 0);
  step(run);
  assert.equal(guard.hp, 0);
  assert.equal(player.hp, player.max);
  assert.equal(run.orbs.length, 0);
  for (let i = 0; i < 12; i++) step(run);
  assert.ok(player.cooldown > 0 && player.dash <= 0);
  const x = player.x;
  dash(run, -1, 0);
  step(run);
  assert.equal(player.x, x);
});

test("ember: seeded encounters, paused simulation, three unique offers and a single choice", () => {
  for (let seed = 0; seed < 32; seed++) {
    const run = start(seed);
    assert.deepEqual(run.enemies, start(seed).enemies);
    assert.notDeepEqual(run.enemies, start(seed + 1).enemies);
    run.state = "paused";
    const initial = structuredClone(run);
    dash(run, 1, 0);
    step(run, 1, 0);
    assert.deepEqual(run, initial);
    run.state = "play";
    for (let i = 0; i < 360; i++) step(run);
    assert.equal(run.state, "choose");
    assert.equal(new Set(run.offers).size, 3);
    choose(run, "unavailable");
    assert.equal(run.room, 1);
    const [choice, other] = run.offers;
    choose(run, choice);
    choose(run, other);
    assert.deepEqual(run.build, [choice]);
    assert.equal(run.room, 2);
  }
});

test("ember: a complete route can beat the final volley; death and victory end the run", () => {
  for (const seed of [0, 6]) {
    const run = start(seed);
    for (let room = 1; room <= 3; room++) {
      assert.equal(run.room, room);
      for (let i = 0; i < 3600 && run.state === "play"; i++) {
        const t = i * dt * 1.75;
        step(run, Math.cos(t), Math.sin(t));
      }
      if (run.state !== "choose") break;
      assert.ok(run.offers.every((id) => !run.build.includes(id)));
      choose(run, run.offers[0]);
    }
    assert.equal(run.state, seed === 0 ? "lost" : "won");
    if (run.state === "won") {
      assert.equal(run.enemies.length, 0);
      assert.equal(run.build.length, 2);
    } else assert.equal(run.player.hp, 0);
    const end = structuredClone(run);
    step(run, 1, 0);
    dash(run, 1, 0);
    assert.deepEqual(run, end);
    assert.equal(newRun(seed + 1).build.length, 0);
  }
});
