import test from "node:test";
import assert from "node:assert/strict";
import {
  apply,
  beaconOwners,
  controlCount,
  cpuAction,
  create,
  legalActions,
  maxCore,
  ringDistance,
  safeLoad,
  start,
  validState,
} from "./bipolar/game.js";

test("bipolar: the opening is a closed ring with three readable beacon phases", () => {
  const s = create();
  assert.equal(s.nodes, 8);
  assert.deepEqual(s.beacons.map((beacon) => beacon.pos), [1, 3, 5]);
  assert.deepEqual(beaconOwners(s), [0, null, 1]);
  assert.equal(controlCount(s, 0), 1);
  assert.equal(controlCount(s, 1), 1);
  assert.equal(ringDistance(0, 7, 8), 1);
});

test("bipolar: each legal action belongs to the current team and never passes a unit", () => {
  const s = create();
  start(s);
  assert.deepEqual(legalActions(s, 1), []);
  assert.ok(legalActions(s, 0).some((a) => a.kind === "move" && a.unit === "A1" && a.to === 7));
  assert.equal(legalActions(s, 0).some((a) => a.kind === "dash" && a.unit === "A1" && a.to === 2), false);
  assert.equal(apply(s, { kind: "move", unit: "A1", to: 2 }), false);
  assert.equal(s.revision, 0);
});

test("bipolar: a dash spends one stamina and a strike displaces an adjacent unguarded rival", () => {
  const s = create();
  start(s);
  s.units.find((u) => u.id === "B1").pos = 5;
  s.units.find((u) => u.id === "B2").pos = 6;
  s.units.find((u) => u.id === "B3").pos = 7;
  const dash = legalActions(s, 0).find((a) => a.kind === "dash" && a.unit === "A3" && a.to === 4);
  assert.ok(dash);
  assert.equal(apply(s, dash), true);
  assert.equal(s.units.find((u) => u.id === "A3").stamina, 2);
  const foe = s.units.find((u) => u.id === "B1");
  foe.pos = 3;
  const attacker = s.units.find((u) => u.id === "A3");
  attacker.pos = 4;
  s.turn = 0;
  const strike = legalActions(s, 0).find((a) => a.kind === "strike" && a.unit === "A3");
  assert.ok(strike);
  assert.equal(apply(s, strike), true);
  assert.equal(foe.pos, 2);
  assert.equal(attacker.stamina, 1);
});

test("bipolar: a guard absorbs one strike without yielding its beacon position", () => {
  const s = create();
  start(s);
  s.units.find((u) => u.id === "B1").pos = 3;
  s.units.find((u) => u.id === "A2").pos = 2;
  s.units.find((u) => u.id === "A3").pos = 7;
  s.turn = 1;
  const guard = legalActions(s, 1).find((a) => a.kind === "guard" && a.unit === "B1");
  assert.ok(guard);
  apply(s, guard);
  const strike = legalActions(s, 0).find((a) => a.kind === "strike" && a.target === "B1");
  assert.ok(strike);
  assert.equal(apply(s, strike), true);
  assert.equal(s.units.find((u) => u.id === "B1").pos, 3);
  assert.equal(s.units.find((u) => u.id === "B1").guard, 0);
});

test("bipolar: tuning flips only an adjacent beacon and changes control without moving the unit", () => {
  const s = create();
  start(s);
  s.units.find((u) => u.id === "A3").pos = 2;
  const tune = legalActions(s, 0).find((a) => a.kind === "tune" && a.unit === "A3" && a.beacon === "K2");
  assert.ok(tune);
  assert.equal(apply(s, tune), true);
  assert.equal(s.beacons[1].phase, 1);
  assert.equal(s.units.find((u) => u.id === "A3").pos, 2);
  assert.equal(s.units.find((u) => u.id === "A3").stamina, 2);
});

test("bipolar: the runner gets one free dash per round while the tuner reaches two nodes", () => {
  const runner = create();
  start(runner);
  runner.units.find((u) => u.id === "A2").pos = 4;
  runner.units.find((u) => u.id === "A3").pos = 3;
  runner.units.find((u) => u.id === "B1").pos = 5;
  runner.units.find((u) => u.id === "B2").pos = 6;
  runner.units.find((u) => u.id === "B3").pos = 7;
  runner.units.find((u) => u.id === "A1").stamina = 0;
  const freeDash = legalActions(runner, 0, "A1").find((a) => a.kind === "dash" && a.to === 2);
  assert.ok(freeDash);
  assert.equal(apply(runner, freeDash), true);
  assert.equal(runner.units.find((u) => u.id === "A1").stamina, 0);
  assert.equal(runner.units.find((u) => u.id === "A1").dashReady, false);
  apply(runner, legalActions(runner, 1).find((a) => a.kind === "guard"));
  assert.equal(runner.units.find((u) => u.id === "A1").dashReady, true);

  const tuner = create();
  start(tuner);
  tuner.units.find((u) => u.id === "A1").pos = 6;
  tuner.units.find((u) => u.id === "A2").pos = 7;
  tuner.units.find((u) => u.id === "B1").pos = 3;
  tuner.units.find((u) => u.id === "B2").pos = 4;
  tuner.units.find((u) => u.id === "B3").pos = 5;
  assert.ok(legalActions(tuner, 0, "A2").some((a) => a.kind === "tune" && a.beacon === "K1"));
  assert.equal(legalActions(tuner, 0, "A1").some((a) => a.kind === "tune" && a.beacon === "K1"), false);
});

test("bipolar: the warden can protect an adjacent ally from a strike", () => {
  const s = create();
  start(s);
  s.units.find((u) => u.id === "A2").pos = 2;
  s.units.find((u) => u.id === "A3").pos = 1;
  s.units.find((u) => u.id === "B1").pos = 3;
  s.units.find((u) => u.id === "B2").pos = 5;
  s.units.find((u) => u.id === "B3").pos = 6;
  const cover = legalActions(s, 0, "A3").find((a) => a.kind === "guard" && a.target === "A2");
  assert.ok(cover);
  assert.equal(apply(s, cover), true);
  assert.equal(s.units.find((u) => u.id === "A2").guard, 1);
  assert.equal(apply(s, legalActions(s, 1, "B2").find((a) => a.kind === "guard")), true);
  assert.equal(apply(s, legalActions(s, 0, "A1").find((a) => a.kind === "guard")), true);
  const strike = legalActions(s, 1, "B1").find((a) => a.kind === "strike" && a.target === "A2");
  assert.ok(strike);
  assert.equal(apply(s, strike), true);
  assert.equal(s.units.find((u) => u.id === "A2").pos, 2);
  assert.equal(s.units.find((u) => u.id === "A2").guard, 0);
});

test("bipolar: rest restores stamina and one full pair resolves a majority pressure pulse", () => {
  const s = create();
  start(s);
  s.units.find((u) => u.id === "A3").pos = 3;
  s.beacons[1].phase = 0;
  s.units.find((u) => u.id === "A1").stamina = 0;
  const rest = legalActions(s, 0).find((a) => a.kind === "rest" && a.unit === "A1");
  assert.ok(rest);
  assert.equal(apply(s, rest), true);
  assert.equal(s.turn, 1);
  assert.equal(apply(s, legalActions(s, 1).find((a) => a.kind === "guard")), true);
  assert.equal(s.round, 1);
  assert.equal(s.cores[1], maxCore - 1);
  assert.equal(s.pressure[0], 1);
});

test("bipolar: the ring expands at rounds three and six with all six units kept on board", () => {
  const s = create();
  start(s);
  for (let round = 1; round <= 6; round++) {
    const first = legalActions(s, 0).find((a) => a.kind === "guard") || legalActions(s, 0)[0];
    assert.equal(apply(s, first), true);
    const second = legalActions(s, 1).find((a) => a.kind === "guard") || legalActions(s, 1)[0];
    assert.equal(apply(s, second), true);
    assert.equal(s.round, round);
    assert.equal(validState(s), true);
    if (round === 3) assert.equal(s.nodes, 10);
    if (round === 6) assert.equal(s.nodes, 12);
  }
  assert.equal(s.chapter, 2);
  assert.equal(new Set(s.units.map((u) => u.pos)).size, 6);
});

test("bipolar: a seven-point pressure win ends immediately and a tied campaign enters sudden death", () => {
  const s = create();
  start(s);
  s.units.find((u) => u.id === "A3").pos = 3;
  s.beacons[1].phase = 0;
  s.cores[1] = 1;
  assert.equal(apply(s, legalActions(s, 0).find((a) => a.kind === "guard")), true);
  assert.equal(apply(s, legalActions(s, 1).find((a) => a.kind === "guard")), true);
  assert.equal(s.phase, "won");
  assert.equal(s.winner, 0);

  const tie = create();
  start(tie);
  tie.round = 8;
  tie.chapter = 2;
  tie.nodes = 12;
  tie.units.forEach((u) => { u.pos = (u.pos * 5) % 12; });
  // Ensure a valid unique 12-node setup for the final pair.
  tie.units.forEach((u, i) => { u.pos = [0, 1, 2, 6, 7, 8][i]; });
  tie.beacons = [{ id: "K1", pos: 1, phase: 0 }, { id: "K2", pos: 5, phase: 1 }, { id: "K3", pos: 9, phase: 0 }];
  assert.equal(apply(tie, legalActions(tie, 0)[0]), true);
  assert.equal(apply(tie, legalActions(tie, 1)[0]), true);
  assert.equal(tie.phase, "live");
  assert.equal(tie.sudden, true);
});

test("bipolar: the practice opponent chooses a legal deterministic response", () => {
  const s = create();
  start(s);
  apply(s, legalActions(s, 0)[0]);
  const response = cpuAction(s);
  assert.ok(response);
  assert.ok(legalActions(s, 1).some((a) => JSON.stringify(a) === JSON.stringify(response)));
});

test("bipolar: stored and network state validation rejects malformed positions and phases", () => {
  const s = create("online");
  assert.equal(validState(s), true);
  assert.equal(safeLoad(JSON.stringify(s)).mode, "online");
  assert.equal(safeLoad("{bad"), null);
  assert.equal(validState({ ...s, nodes: 4 }), false);
  const collision = structuredClone(s);
  collision.units[1].pos = collision.units[0].pos;
  assert.equal(validState(collision), false);
});
