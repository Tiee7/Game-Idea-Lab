import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ACTIONS_PER_WAVE,
  WAVES,
  canBuildBelt,
  connectedBelts,
  createMatch,
  hasRoute,
  orderLabel,
  startMatch,
  step,
} from "./switchyardparty/game.js";

function copperAction(state, action) {
  const next = step(state, action);
  if (next.message.startsWith("这回合属于另一队")) throw new Error(next.message);
  if (next.current === "teal" && next.phase === "active") return step(next, { type: "pass" });
  return next;
}

test("switchyardparty: fixed seed controls private alternating orders and three wave setup", () => {
  const first = startMatch(createMatch(109));
  const again = startMatch(createMatch(109));
  assert.deepEqual(first, again);
  assert.equal(first.wave, 1);
  assert.equal(first.teams.copper.orderY, 1);
  assert.equal(first.teams.teal.orderY, 3);
  assert.equal(orderLabel(first, "copper"), "北侧收货符门");
  assert.equal(first.freight.filter((cargo) => cargo.status === "ground").length, 2);
  assert.equal(first.current, "copper");
});

test("switchyardparty: belts extend only from a powered neighbor and route reaches the private port", () => {
  let state = startMatch(createMatch(109));
  assert.equal(canBuildBelt(state, "copper", { x: 0, y: 1 }), true);
  assert.equal(canBuildBelt(state, "copper", { x: 3, y: 0 }), false);
  state = step(state, { type: "belt", x: 0, y: 1 });
  assert.equal(hasRoute(state, "copper"), true);
  assert.equal(connectedBelts(state, "copper").has("0,1"), true);
  assert.equal(state.teams.copper.bolts, 3, "a connected belt produces one bolt after the action");
  assert.equal(state.current, "teal");
});

test("switchyardparty: delivery needs the correct team, carried freight, and a live route", () => {
  let state = startMatch(createMatch(109));
  state.teams.copper.x = 1;
  state.teams.copper.y = 1;
  state.teams.copper.cargoId = "w1-north";
  state.freight[0].status = "carried";
  state.freight[0].owner = "copper";
  state = step(state, { type: "move", x: 0, y: 1 });
  assert.equal(state.teams.copper.cargoId, "w1-north", "unpowered delivery port keeps the freight aboard");
  assert.equal(state.teams.copper.score, 0);

  state = startMatch(createMatch(109));
  state = copperAction(state, { type: "belt", x: 0, y: 1 });
  state = copperAction(state, { type: "move", x: 2, y: 2 });
  state = copperAction(state, { type: "move", x: 2, y: 1 });
  assert.equal(state.teams.copper.cargoId, "w1-north");
  state = copperAction(state, { type: "move", x: 1, y: 1 });
  state = copperAction(state, { type: "move", x: 0, y: 1 });
  assert.equal(state.teams.copper.score, 1);
  assert.equal(state.teams.copper.cargoId, null);
  assert.equal(state.freight.find((item) => item.id === "w1-north").status, "delivered");
});

test("switchyardparty: a jump consumes a bolt, clears the crossed crate and moves two cells", () => {
  let state = startMatch(createMatch(111));
  assert.ok(state.obstacles.some((item) => item.x === 1 && item.y === 1));
  const before = state.teams.copper.bolts;
  state = step(state, { type: "jump", x: 1, y: 0 });
  assert.deepEqual({ x: state.teams.copper.x, y: state.teams.copper.y }, { x: 1, y: 0 });
  assert.equal(state.obstacles.some((item) => item.x === 1 && item.y === 1), false);
  assert.equal(state.teams.copper.bolts, before - 1);
  assert.equal(state.actions.copper, 1);
});

test("switchyardparty: wrong turns and illegal actions do not consume a team action", () => {
  let state = startMatch(createMatch(109));
  const wrong = step(state, { team: "teal", type: "pass" });
  assert.equal(wrong.actions.copper, 0);
  assert.match(wrong.message, /另一队/);
  const blocked = step(state, { type: "move", x: 3, y: 2 });
  assert.equal(blocked.actions.copper, 0);
  assert.match(blocked.message, /相邻/);
  const illegalBelt = step(state, { type: "belt", x: 3, y: 0 });
  assert.equal(illegalBelt.actions.copper, 0);
});

test("switchyardparty: dismantling returns a bolt and power-station recharge is capped", () => {
  let state = startMatch(createMatch(109));
  state = step(state, { type: "belt", x: 0, y: 1 });
  state = step(state, { type: "pass" });
  state = step(state, { type: "dismantle", x: 0, y: 1 });
  assert.equal(state.belts.copper.length, 0);
  assert.equal(state.teams.copper.bolts, 4);
  state = step(state, { type: "pass" });
  state = step(state, { type: "move", x: 0, y: 2 });
  state = step(state, { type: "pass" });
  state = step(state, { type: "charge" });
  assert.equal(state.teams.copper.bolts, 5);
  state = step(state, { type: "pass" });
  const capped = step(state, { type: "charge" });
  assert.match(capped.message, /已满/);
  assert.equal(capped.actions.copper, state.actions.copper);
});

test("switchyardparty: reaching six actions each rotates the wave, preserves routes and changes orders", () => {
  let state = startMatch(createMatch(109));
  state = step(state, { type: "belt", x: 0, y: 1 });
  while (state.wave === 1) state = step(state, { type: "pass" });
  assert.equal(state.wave, 2);
  assert.equal(state.phase, "active");
  assert.equal(state.current, "copper");
  assert.equal(state.actions.copper, 0);
  assert.equal(state.belts.copper.length, 1);
  assert.equal(state.teams.copper.orderY, 3);
  assert.equal(hasRoute(state, "copper"), false);
});

test("switchyardparty: after three waves the score winner is fixed and later input is ignored", () => {
  let state = startMatch(createMatch(109));
  while (state.phase !== "finished") state = step(state, { type: "pass" });
  assert.equal(state.wave, WAVES);
  assert.equal(state.actions.copper, ACTIONS_PER_WAVE);
  assert.equal(state.actions.teal, ACTIONS_PER_WAVE);
  assert.equal(state.winner, "draw");
  assert.equal(state.message, "三波结束，0 : 0 平局。");
  assert.equal(step(state, { type: "move", x: 2, y: 2 }), state);
});
