import { test } from "node:test";
import assert from "node:assert/strict";
import {
  HOME,
  activeBounds,
  advance,
  assignTarget,
  buyUpgrade,
  canLink,
  connectedNodes,
  create,
  gateFor,
  linkNodes,
  lineOfSight,
  newRun,
  placeWard,
  scan,
  start,
  togglePause,
} from "./glowrail/game.js";

function line(state, cells) {
  for (let index = 1; index < cells.length; index++) state = linkNodes(state, cells[index - 1], cells[index]);
  return state;
}

function safeGatePath(state) {
  const paths = [
    [HOME, "4,5", "3,5", "2,5", "2,4"],
    [HOME, "4,5", "3,5", "2,5", "1,5", "1,4"],
    [HOME, "4,5", "3,5", "2,5", "1,5", "0,5", "0,4"],
  ];
  return line(state, paths[state.stage]);
}

function finishStage(state) {
  state = safeGatePath(state);
  state = assignTarget(state, "seer", gateFor(state));
  state = start(state);
  const targetStage = state.stage + 1;
  for (let count = 0; state.stage < targetStage && state.phase === "running" && count < 30; count++) state = advance(state);
  return state;
}

test("glowrail: the seeded chart begins with a compact border and two different courier roles", () => {
  const state = create(107);
  assert.deepEqual(activeBounds(state.stage), { min: 2, max: 6 });
  assert.equal(state.lumen, 6);
  assert.deepEqual(state.units.map((unit) => [unit.id, unit.speed]), [["seer", 2], ["keeper", 1]]);
  assert.equal(state.wells.find((well) => well.id === "north-well").yield, create(107).wells.find((well) => well.id === "north-well").yield);
  assert.ok(state.wells.find((well) => well.id === "north-well").yield >= 2);
});

test("glowrail: links grow only from the lit network, respect boundaries, fog walls, and cost one lumen", () => {
  let state = create();
  assert.equal(canLink(state, HOME, "4,5").ok, true);
  assert.equal(canLink(state, HOME, "3,4").ok, false);
  assert.equal(canLink(state, HOME, "2,4").ok, false);
  assert.equal(canLink(state, "2,5", "1,5").ok, false);
  state = linkNodes(state, HOME, "4,5");
  assert.equal(state.lumen, 5);
  assert.ok(connectedNodes(state).has("4,5"));
  assert.equal(canLink(state, HOME, "4,5").ok, false);
});

test("glowrail: direct observation reveals only a station in clear cardinal sight", () => {
  let state = create(107);
  assert.equal(lineOfSight(state, HOME, "4,2"), true);
  assert.equal(lineOfSight(state, HOME, "2,4"), false);
  const before = state.lumen;
  state = scan(state, "4,3");
  assert.equal(state.wells.find((well) => well.id === "north-well").known, true);
  assert.equal(state.lumen, before - 1);
  assert.match(state.message, /点辉光/);
});

test("glowrail: each connected star well adds passive income on a pulse", () => {
  let state = line(create(107), [HOME, "4,5"]);
  const income = state.wells.find((well) => well.id === "south-well").yield;
  state = advance(start(state));
  assert.equal(state.lumen, 5 + income);
  assert.equal(state.totalPulses, 1);
});

test("glowrail: two couriers cannot duplicate a destination and an unconnected target is rejected", () => {
  let state = line(create(), [HOME, "4,5"]);
  state = assignTarget(state, "seer", "4,5");
  const rejected = assignTarget(state, "keeper", "4,5");
  assert.match(rejected.message, /不能重复/);
  assert.equal(rejected.units[1].target, null);
  const unknown = assignTarget(rejected, "keeper", "5,4");
  assert.match(unknown.message, /星井或本层星门/);
});

test("glowrail: courier step speed differs and both routes deliver to the beacon", () => {
  let state = line(create(), [HOME, "4,5"]);
  state = line(state, [HOME, "5,4", "6,4"]);
  state = assignTarget(state, "seer", "6,4");
  state = assignTarget(state, "keeper", "4,5");
  state = start(state);
  state = advance(state);
  assert.equal(state.units[0].route[state.units[0].cursor], "6,4");
  assert.equal(state.units[1].route[state.units[1].cursor], "4,5");
  for (let count = 0; count < 3; count++) state = advance(state);
  assert.equal(state.units[0].cursor, 0);
  assert.equal(state.units[0].deliveries, 2);
  assert.equal(state.units[1].deliveries, 2);
});

test("glowrail: the northern high-output shortcut can collide with the moving rift and ends the run", () => {
  let state = line(create(107), [HOME, "4,3", "3,3", "2,3", "2,4"]);
  state = assignTarget(state, "seer", "2,4");
  state = start(state);
  state = advance(advance(advance(state)));
  assert.equal(state.phase, "lost");
  assert.match(state.message, /裂隙/);
  assert.equal(advance(state), state);
});

test("glowrail: a placed ward absorbs one collision without freezing the campaign", () => {
  let state = line(create(107), [HOME, "4,3", "3,3", "2,3", "2,4"]);
  state = assignTarget(state, "seer", "2,4");
  state = placeWard(state, "2,3");
  state = start(state);
  state = advance(advance(advance(state)));
  assert.equal(state.phase, "running");
  assert.equal(state.wards.includes("2,3"), false);
  assert.match(state.message, /结界挡住裂隙/);
});

test("glowrail: the return from a linked star gate expands the active border and banks memory", () => {
  const state = finishStage(create(107));
  assert.equal(state.phase, "running");
  assert.equal(state.stage, 1);
  assert.equal(activeBounds(state.stage).min, 1);
  assert.equal(state.meta.memory, 1);
  assert.equal(state.units.every((unit) => unit.target === null && unit.cursor === 0), true);
});

test("glowrail: three safe deliveries win, and saved memory buys one persistent atlas upgrade", () => {
  let state = create(107);
  state = finishStage(state);
  state = finishStage(state);
  assert.equal(state.meta.memory, 2);
  state = buyUpgrade(state, "ward");
  assert.equal(state.meta.wardBonus, 1);
  assert.equal(state.meta.memory, 0);
  state = newRun(state, 108);
  assert.equal(state.wardCharges, 2);
  state = finishStage(state);
  state = finishStage(state);
  state = finishStage(state);
  assert.equal(state.phase, "won");
  assert.equal(state.meta.memory, 3);
});

test("glowrail: pausing freezes the simulation while construction remains possible", () => {
  let state = start(create());
  state = togglePause(state);
  const paused = advance(state);
  assert.equal(paused, state);
  state = linkNodes(state, HOME, "4,5");
  assert.equal(state.phase, "paused");
  state = togglePause(state);
  assert.equal(state.phase, "running");
});

test("glowrail: a rift that reaches the central beacon ends an unattended run", () => {
  let state = start(create());
  for (let count = 0; count < 12; count++) state = advance(state);
  assert.equal(state.phase, "lost");
  assert.match(state.message, /中央灯塔/);
});
