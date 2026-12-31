import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BEAT_MS,
  WAVES,
  advance,
  canBuild,
  connectedBarriers,
  coverage,
  create,
  isWindowOpen,
  restore,
  start,
  stateValid,
  step,
} from "./prismwarden/game.js";

test("prismwarden: the fixed seed opens the same white-phase north approach", () => {
  const first = start(create(110), 1000);
  const second = start(create(110), 1000);
  assert.deepEqual(first, second);
  assert.equal(first.phase, "active");
  assert.equal(first.light, "white");
  assert.deepEqual(first.rival, { x: 3, y: 0, health: 3, stunned: false });
});

test("prismwarden: gliding runs to the first blocker and a zero-distance move is rejected", () => {
  let state = start(create(110), 0);
  state = step(state, { type: "glide", direction: "east" }, 0);
  assert.deepEqual({ x: state.player.x, y: state.player.y }, { x: 2, y: 3 });
  const stopped = step(state, { type: "glide", direction: "east" }, 0);
  assert.deepEqual({ x: stopped.player.x, y: stopped.player.y }, { x: 2, y: 3 });
  assert.match(stopped.message, /无可滑行/);
});

test("prismwarden: barriers grow only from the core network and matching sockets count as cover", () => {
  let state = start(create(110), 0);
  assert.equal(canBuild(state, { x: 3, y: 2 }), true);
  assert.equal(canBuild(state, { x: 0, y: 0 }), false);
  state = step(state, { type: "build", x: 3, y: 2 }, 0);
  assert.equal(state.spark, 2);
  assert.equal(connectedBarriers(state).has("3,2"), true);
  assert.deepEqual(coverage(state), { powered: 1, protected: 1, sides: ["north"] });
});

test("prismwarden: two connected barriers generate one spark every second beat", () => {
  let state = start(create(110), 0);
  state = step(state, { type: "build", x: 3, y: 2 }, 0);
  state = step(state, { type: "build", x: 4, y: 2 }, 0);
  assert.equal(state.spark, 1);
  state = advance(state, BEAT_MS * 2);
  assert.equal(state.spark, 2);
  assert.equal(state.beat, 2);
});

test("prismwarden: the beat warning opens a guard window and a timed guard deflects a hit", () => {
  let state = start(create(110), 0);
  state = advance(state, BEAT_MS * 3);
  assert.equal(state.warningSide, "north");
  assert.equal(isWindowOpen(state, BEAT_MS * 3 + 500), true);
  state = step(state, { type: "guard" }, BEAT_MS * 3 + 500);
  state = advance(state, BEAT_MS * 4);
  assert.equal(state.core, 3);
  assert.equal(state.rival.health, 2);
  assert.equal(state.wave, 2);
  assert.equal(state.light, "black");
});

test("prismwarden: a guard counters through a matching barrier and one window cannot repeat strikes", () => {
  let state = start(create(110), 0);
  state = step(state, { type: "build", x: 3, y: 2 }, 0);
  state = advance(state, BEAT_MS * 3);
  state = step(state, { type: "guard" }, BEAT_MS * 3 + 500);
  state = advance(state, BEAT_MS * 4);
  assert.equal(state.core, 3);
  assert.equal(state.rival.health, 2);
  assert.equal(state.wave, 2);

  state = start(create(110), 0);
  state = advance(state, BEAT_MS * 3);
  state.player = { ...state.player, x: state.rival.x + 1, y: state.rival.y };
  state = step(state, { type: "strike" }, BEAT_MS * 3 + 10);
  assert.equal(state.rival.health, 2);
  const repeat = step(state, { type: "strike" }, BEAT_MS * 3 + 20);
  assert.equal(repeat.rival.health, 2);
  assert.match(repeat.message, /不能重复反击/);
});

test("prismwarden: an aligned connected barrier blocks a strike and a tuned barrier changes polarity", () => {
  let state = start(create(110), 0);
  state = step(state, { type: "build", x: 3, y: 2 }, 0);
  state = advance(state, BEAT_MS * 4);
  assert.equal(state.core, 3);
  assert.equal(state.wave, 2);
  state = step(state, { type: "tune", x: 3, y: 2 }, BEAT_MS * 4);
  assert.equal(state.barriers[0].phase, "black");
  assert.equal(state.spark, 2);
});

test("prismwarden: three unblocked impacts break the core and freeze the arena", () => {
  let state = start(create(110), 0);
  state = advance(state, BEAT_MS * 12);
  assert.equal(state.phase, "lost");
  assert.equal(state.core, 0);
  assert.equal(state.wave, 3);
  assert.equal(advance(state, BEAT_MS * 20), state);
});

test("prismwarden: three timed counters win the five-impact defense without losing core", () => {
  let state = start(create(110), 0);
  for (let counter = 0; counter < 3; counter += 1) {
    const windowAt = state.lastBeatAt + BEAT_MS * 3;
    state = advance(state, windowAt);
    assert.equal(isWindowOpen(state, windowAt), true);
    state = step(state, { type: "guard" }, windowAt + 1);
    state = advance(state, windowAt + BEAT_MS);
  }
  assert.equal(state.phase, "won");
  assert.equal(state.rival.health, 0);
  assert.equal(state.core, 3);
});

test("prismwarden: invalid build, early guard and malformed state leave the campaign unchanged", () => {
  let state = start(create(110), 0);
  const invalidBuild = step(state, { type: "build", x: 0, y: 0 }, 0);
  assert.equal(invalidBuild.spark, state.spark);
  assert.equal(invalidBuild.wave, state.wave);
  const earlyGuard = step(state, { type: "guard" }, 0);
  assert.equal(earlyGuard.guarded, false);
  assert.equal(stateValid(state), true);
  assert.equal(stateValid({ ...state, spark: 88 }), false);
});

test("prismwarden: local snapshots resume the same network and refresh an open window safely", () => {
  let state = start(create(110), 0);
  state = step(state, { type: "build", x: 3, y: 2 }, 0);
  state = advance(state, BEAT_MS * 3);
  const saved = JSON.parse(JSON.stringify(state));
  assert.equal(stateValid(saved), true);
  const resumed = restore(saved, 12000);
  assert.equal(resumed.phase, "active");
  assert.equal(resumed.lastBeatAt, 12000);
  assert.equal(resumed.windowAt, 12000);
  assert.deepEqual(resumed.barriers, state.barriers);
  assert.equal(isWindowOpen(resumed, 12001), true);
  assert.equal(restore({ ...saved, spark: 99 }, 12000).phase, "ready");
});

test("prismwarden: the charged phase surge crosses one barrier once per wave", () => {
  let state = start(create(110), 0);
  state.player = { ...state.player, x: 1, y: 2 };
  state.barriers = [{ x: 2, y: 2, phase: "white" }];
  state.spark = 3;
  state = step(state, { type: "surge", direction: "east" }, 0);
  assert.deepEqual({ x: state.player.x, y: state.player.y }, { x: 3, y: 2 });
  assert.equal(state.barriers.length, 0);
  assert.equal(state.spark, 1);
  assert.equal(state.surgeUsed, true);
  const blocked = step(state, { type: "surge", direction: "west" }, 0);
  assert.equal(blocked.player.x, 3);
  assert.match(blocked.message, /每波一次/);
});
