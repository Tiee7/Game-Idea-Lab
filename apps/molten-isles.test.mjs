import test from "node:test";
import assert from "node:assert/strict";
import {
  COURSE_LENGTH,
  STAGE_LENGTH,
  activateShield,
  create,
  hazardsFor,
  install,
  launch,
  pathX,
  pause,
  requestBoost,
  resume,
  routesAreNonCrossing,
  selectModule,
  selectMount,
  selectRoute,
  step,
} from "./molten-isles/game.js";

test("fixed seed repeats route hazards and both separated paths remain apart", () => {
  assert.deepEqual(hazardsFor(113, 1, "inner"), hazardsFor(113, 1, "inner"));
  assert.notDeepEqual(hazardsFor(113, 1, "outer"), hazardsFor(113, 1, "inner"));
  assert.equal(routesAreNonCrossing(), true);
  for (let p = 1; p < STAGE_LENGTH; p += 9) assert.ok(pathX("outer", p) < pathX("inner", p));
});

test("dock choices install one module at a selected hardpoint", () => {
  const s = create();
  assert.equal(selectRoute(s, "inner"), true);
  assert.equal(selectModule(s, "ward"), true);
  assert.equal(selectMount(s, "port"), true);
  assert.equal(install(s), true);
  assert.equal(s.module, "ward");
  assert.equal(s.mount, "port");
  assert.equal(s.maxHull, 4);
  assert.equal(s.hull, 4);
  assert.equal(launch(s), true);
  assert.equal(s.shieldCharges, 1);
  assert.equal(selectRoute(s, "outer"), false);
  assert.equal(selectModule(s, "coil"), false);
});

test("boost is spent once and phase shield absorbs a telegraphed impact", () => {
  const s = create();
  selectModule(s, "ward");
  selectMount(s, "port");
  install(s);
  selectRoute(s, "inner");
  launch(s);
  assert.equal(requestBoost(s), true);
  assert.equal(s.energy, 0);
  assert.ok(s.boostTimer > 1.5);
  assert.equal(requestBoost(s), false);
  const hazard = s.hazards[0];
  s.stageProgress = hazard.at - 1;
  s.laneOffset = hazard.center;
  assert.equal(activateShield(s), true);
  step(s, {}, 0.16);
  assert.equal(hazard.hit, true);
  assert.equal(s.hull, 4);
  assert.equal(s.shieldCharges, 0);
  assert.equal(s.phase, "flight");
});

test("unshielded collision costs hull and a final hull loss ends the run", () => {
  const s = create();
  selectRoute(s, "inner"); launch(s);
  const hazard = s.hazards[0];
  s.hull = 1;
  s.speed = 15;
  s.stageProgress = hazard.at - 0.5;
  s.laneOffset = hazard.center;
  step(s, {}, 0.16);
  assert.equal(hazard.hit, true);
  assert.equal(s.hull, 0);
  assert.equal(s.phase, "lost");
  assert.match(s.result, /升力/);
});

test("outer salvage charges the bank and the tow module reaches wider pickups", () => {
  const s = create();
  selectModule(s, "tow");
  install(s, "tow", "stern");
  launch(s);
  assert.equal(s.energy, 3, "one launch reserve plus tow hardpoint reserve");
  const pickup = s.pickups[0];
  s.stageProgress = pickup.at - 0.5;
  s.laneOffset = pickup.offset + 2.25;
  s.speed = 14;
  step(s, {}, 0.16);
  assert.equal(pickup.taken, true);
  assert.equal(s.energy, 5);
  assert.equal(s.cores, 1);
});

test("pause and resume preserve the flight state", () => {
  const s = create(); launch(s);
  step(s, { throttle: 1, steer: -1 }, 0.1);
  const p = s.stageProgress;
  assert.equal(pause(s), true);
  step(s, { throttle: 1 }, 0.1);
  assert.equal(s.stageProgress, p);
  assert.equal(resume(s), true);
  step(s, { throttle: 1 }, 0.1);
  assert.ok(s.stageProgress > p);
});

test("fast inner route and clean steering can protect all three islands and win", () => {
  const s = create(113);
  selectRoute(s, "inner");
  selectModule(s, "coil");
  selectMount(s, "prow");
  install(s);
  let launches = 0;
  let frames = 0;
  while (s.phase !== "won" && s.phase !== "lost" && frames++ < 12000) {
    if (s.phase === "dock") {
      selectRoute(s, "inner");
      if (launches) install(s, "coil", "prow");
      launch(s);
      launches++;
    }
    if (s.phase === "flight") {
      s.laneOffset = 3.1;
      step(s, { throttle: 1 }, 0.1);
    }
  }
  assert.equal(launches, 3);
  assert.equal(s.phase, "won");
  assert.equal(s.coreIntegrity, 3);
  assert.equal(s.totalProgress >= COURSE_LENGTH, true);
  assert.equal(s.splits.length, 3);
  assert.ok(s.bestTime > 0);
});

test("bad selections and terminal input do not change a finished run", () => {
  const s = create();
  assert.equal(selectRoute(s, "crossing"), false);
  assert.equal(selectModule(s, "unknown"), false);
  assert.equal(selectMount(s, "unknown"), false);
  s.phase = "won";
  const time = s.time;
  step(s, { throttle: 1 }, 0.1);
  assert.equal(s.time, time);
  assert.equal(launch(s), false);
});
