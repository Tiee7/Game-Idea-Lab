import test from "node:test";
import assert from "node:assert/strict";
import {
  COURSE_DISTANCE,
  LANES,
  MOLDS,
  STAGE_DISTANCE,
  create,
  currentMold,
  launch,
  pause,
  reset,
  resume,
  reveal,
  rotate,
  snapshot,
  step,
  validateSnapshot,
} from "./forge-ring/game.js";

test("fixed seed defines three distinct molds and deterministic route hazards", () => {
  const a = create(114);
  const b = create(114);
  assert.deepEqual(MOLDS.map((m) => m.id), ["copper", "ceramic", "titanium"]);
  assert.deepEqual(a.events, b.events);
  assert.equal(STAGE_DISTANCE * 3, COURSE_DISTANCE);
  assert.equal(new Set(MOLDS.map((m) => m.id)).size, 3);
});

test("turntable rotates once before the gate and gate locks the chosen branch", () => {
  const s = create();
  assert.equal(rotate(s), true, "route can be chosen from the foundry bay");
  assert.equal(s.rotation, 1);
  launch(s);
  assert.equal(rotate(s), true);
  assert.equal(s.rotation, 0);
  s.stageDistance = 44.95;
  s.speed = 12.2;
  s.x = LANES.outer;
  step(s, {}, 0.16);
  assert.equal(s.gatePassed, true);
  assert.equal(s.route, "outer");
  assert.equal(rotate(s), false, "the bridge cannot rotate after the car enters");
});

test("a mismatched car and turntable stop at the checkpoint with a readable reason", () => {
  const s = create();
  launch(s);
  s.stageDistance = 44.95;
  s.speed = 12.2;
  s.x = LANES.inner;
  step(s, {}, 0.16);
  assert.equal(s.phase, "failed");
  assert.match(s.failReason, /没有对准/);
  assert.equal(s.cleared.length, 0);
  assert.equal(launch(s), true, "one action retries from the latest foundry bay");
  assert.equal(s.phase, "running");
});

test("the turntable captures a small alignment miss but rejects a car on the wrong side", () => {
  const s = create();
  rotate(s);
  launch(s);
  s.stageDistance = 44.95;
  s.speed = 12.2;
  s.x = LANES.inner - 1.1;
  step(s, {}, 1 / 30);
  assert.equal(s.phase, "running");
  assert.equal(s.route, "inner");
  assert.ok(s.alignTime > 0);
  for (let i = 0; i < 12; i++) step(s, {}, 1 / 30);
  assert.equal(s.alignTime, 0);
  assert.equal(s.x, LANES.inner);

  const tooFar = create();
  rotate(tooFar);
  launch(tooFar);
  tooFar.stageDistance = 44.95;
  tooFar.speed = 12.2;
  tooFar.x = 0;
  step(tooFar, {}, 1 / 30);
  assert.equal(tooFar.phase, "failed");

  const drifting = create();
  launch(drifting);
  drifting.stageDistance = 44.95;
  drifting.speed = 12.2;
  drifting.x = LANES.outer + 0.8;
  drifting.xVelocity = 2.8;
  step(drifting, {}, 1 / 30);
  assert.equal(drifting.phase, "running");
  assert.ok(drifting.alignTime > 0, "the bridge anticipates outward drift at the gate");
});

test("a short steering correction settles into the chosen rail before the turntable", () => {
  const s = create();
  launch(s);
  for (let frame = 0; frame < 54; frame++) step(s, { steer: -1 }, 1 / 60);
  for (let frame = 0; frame < 360 && s.stageDistance < 60 && s.phase === "running"; frame++) step(s, {}, 1 / 60);
  assert.equal(s.route, "outer");
  assert.equal(s.phase, "running");
  assert.ok(Math.abs(s.x - LANES.outer) <= 1.0);
});

test("pulse spends one charge and reveals the hidden shortcut gap", () => {
  const s = create();
  s.stage = 1;
  rotate(s);
  launch(s);
  s.events[0].resolved = true;
  s.stageDistance = 70;
  s.speed = 12.2;
  assert.equal(reveal(s), true);
  assert.equal(s.charges, 0);
  assert.ok(s.revealTime > 3.7);
  assert.equal(reveal(s), false);
  step(s, {}, 0.16);
  assert.equal(s.warning?.id, s.events[1].id);
});

test("an unrevealed hidden arm still has a real collision window", () => {
  const s = create();
  s.stage = 1;
  rotate(s);
  launch(s);
  s.route = "inner";
  s.gatePassed = true;
  s.stageDistance = 74.9;
  s.speed = 12.2;
  s.x = LANES.inner;
  assert.equal(s.events[0].hidden, true);
  assert.equal(s.warning, null, "the arm is not telegraphed without a pulse");
  step(s, {}, 0.16);
  assert.equal(s.phase, "failed");
  assert.match(s.failReason, /机械臂/);
});

test("landing on each different route stamp expands production only once", () => {
  const s = create();
  launch(s);
  s.route = "outer";
  s.gatePassed = true;
  s.x = LANES.outer;
  s.stageDistance = 125.9;
  s.speed = 12.2;
  step(s, {}, 0.16);
  assert.deepEqual(s.molds, ["copper"]);
  assert.deepEqual(s.produced, ["copper"]);
  assert.equal(currentMold(s).id, "copper");
  s.stageDistance = 125.9;
  step(s, {}, 0.16);
  assert.deepEqual(s.produced, ["copper"]);
});

test("presses and gaps end the active stage unless the car is airborne", () => {
  const missed = create();
  launch(missed);
  missed.route = "outer";
  missed.gatePassed = true;
  missed.events = [{ id: "press", at: 91, lane: LANES.outer, type: "press", resolved: false }];
  missed.stageDistance = 90.9;
  missed.x = LANES.outer;
  missed.speed = 12.2;
  step(missed, {}, 0.16);
  assert.equal(missed.phase, "failed");
  assert.match(missed.failReason, /冲床/);

  const clean = create();
  launch(clean);
  clean.route = "outer";
  clean.gatePassed = true;
  clean.events = [{ id: "gap", at: 191, lane: LANES.outer, type: "gap", resolved: false }];
  clean.stageDistance = 190.9;
  clean.x = LANES.outer;
  clean.speed = 12.2;
  step(clean, { jump: true }, 0.16);
  assert.equal(clean.phase, "running");
  assert.equal(clean.events[0].resolved, true);
  assert.match(clean.notice, /落台成功/);
});

test("copper production widens later landing tolerance without hiding other hazards", () => {
  const narrow = create();
  launch(narrow);
  narrow.route = "outer";
  narrow.gatePassed = true;
  narrow.events = [{ id: "gap", at: 191, lane: LANES.outer, type: "gap", resolved: false }];
  narrow.stageDistance = 190.9;
  narrow.x = LANES.outer + 1.0;
  narrow.speed = 12.2;
  step(narrow, { jump: true }, 0.16);
  assert.equal(narrow.phase, "failed");

  const wide = create();
  launch(wide);
  wide.route = "outer";
  wide.gatePassed = true;
  wide.produced.push("copper");
  wide.events = [{ id: "gap", at: 191, lane: LANES.outer, type: "gap", resolved: false }];
  wide.stageDistance = 190.9;
  wide.x = LANES.outer + 1.0;
  wide.speed = 12.2;
  step(wide, { jump: true }, 0.16);
  assert.equal(wide.phase, "running");
});

test("stage retry keeps delivered molds, speeds up each ring, and full clearance wins", () => {
  const s = create();
  for (let stage = 0; stage < 3; stage++) {
    assert.equal(s.stage, stage);
    assert.equal(launch(s), true);
    s.molds.push(currentMold(s).id);
    s.produced.push(currentMold(s).id);
    s.stageDistance = STAGE_DISTANCE - 0.1;
    s.speed = 12.2;
    s.events = [];
    step(s, {}, 0.16);
    if (stage < 2) assert.equal(s.phase, "bay");
  }
  assert.equal(s.phase, "won");
  assert.equal(s.cleared.length, 3);
  assert.equal(new Set(s.molds).size, 3);
  assert.equal(s.bestTime, s.elapsed);
});

test("pause freezes the run, reset preserves only the supplied local record", () => {
  const s = create(114, 42.5);
  launch(s);
  step(s, { throttle: 1 }, 0.1);
  const distance = s.stageDistance;
  assert.equal(pause(s), true);
  step(s, { throttle: 1 }, 0.1);
  assert.equal(s.stageDistance, distance);
  assert.equal(resume(s), true);
  assert.ok(step(s, { throttle: 1 }, 0.1).stageDistance > distance);
  assert.equal(reset(114, s.bestTime).bestTime, 42.5);
});

test("network snapshots validate bounded positions and distinct production records", () => {
  const s = create();
  launch(s);
  const frozen = snapshot(s);
  assert.equal(validateSnapshot(frozen), true);
  assert.equal(validateSnapshot({ ...frozen, x: 99 }), false);
  assert.equal(validateSnapshot({ ...frozen, molds: ["copper", "copper"] }), false);
});
