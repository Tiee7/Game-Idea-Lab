import { test } from "node:test";
import assert from "node:assert/strict";
import { actionLabel, createRun, guard, interact, objective, parry, startRun, tick } from "./iron-loop/game.js";

test("iron-loop: the upgrade route requires foundry, return trip, and three reactor relays", () => {
  const run = createRun();
  startRun(run);
  assert.equal(actionLabel(run), "安装继电器");
  interact(run);
  assert.deepEqual(run.relays.harbor, [0, 2, 4]);
  assert.equal(run.charge, 5);

  run.position = 3;
  interact(run);
  assert.equal(run.zone, "foundry");
  assert.equal(run.charge, 10);
  run.position = 2; interact(run);
  run.position = 6; interact(run);
  assert.equal(run.coupler, true);
  assert.equal(run.phase, "playing");

  run.position = 0; interact(run);
  run.position = 6; interact(run);
  assert.ok(run.relays.harbor.includes(6));
  run.position = 7; interact(run);
  assert.equal(run.zone, "reactor");
  for (const station of [1, 3, 5]) { run.position = station; interact(run); }
  assert.equal(run.phase, "won");
  assert.match(objective(run), /回路已闭合/);
});

test("iron-loop: successful parry refunds one charge and cancels the pulse", () => {
  const run = createRun();
  startRun(run);
  run.charge = 3;
  run.position = 2;
  run.pulse = { target: 2, remaining: 0.4, guarded: false };
  parry(run);
  assert.equal(run.charge, 4);
  assert.equal(run.pulse, null);
  assert.equal(run.core, 6);
});

test("iron-loop: wrong timing and distance cannot parry", () => {
  const run = createRun();
  startRun(run);
  run.position = 1;
  run.pulse = { target: 4, remaining: 0.4, guarded: false };
  parry(run);
  assert.ok(run.pulse);
  run.position = 4;
  run.pulse.remaining = 1.2;
  parry(run);
  assert.ok(run.pulse);
  assert.equal(run.charge, 7);
});

test("iron-loop: queued guard consumes one squad charge instead of core health", () => {
  const run = createRun();
  startRun(run);
  run.pulse = { target: 2, remaining: 0.05, guarded: false };
  guard(run);
  tick(run, {}, 0.1);
  assert.equal(run.guards, 1);
  assert.equal(run.core, 6);
  assert.equal(run.pulse, null);
});

test("iron-loop: an unguarded hit warns before damage and loss freezes the run", () => {
  const run = createRun();
  startRun(run);
  run.core = 1;
  run.pulse = { target: 2, remaining: 0.05, guarded: false };
  tick(run, {}, 0.1);
  assert.equal(run.phase, "lost");
  const position = run.position;
  tick(run, { move: 1 }, 0.1);
  assert.equal(run.position, position);
});

test("iron-loop: movement wraps around the eight-station rail and actions have a proximity gate", () => {
  const run = createRun();
  startRun(run);
  run.position = 7.95;
  tick(run, { move: 1 }, 0.1);
  assert.ok(run.position > 0 && run.position < 0.3);
  run.position = 4.5;
  assert.equal(actionLabel(run), "靠近接口");
  interact(run);
  assert.equal(run.relays.harbor.length, 2);
});
