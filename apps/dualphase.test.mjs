import assert from "node:assert/strict";
import { test } from "node:test";
import {
  SECTOR_COUNT, canCommand, counter, createRun, distance, dodge, edgeOpen, forge, guard,
  haul, jump, move, restart, retry, scan, selectSector, start, switchPolarity,
  validateRun,
} from "./dualphase/game.js";

function playing() { return start(createRun(115)); }

function counterAtGate(run, damage = 2) {
  let next = { ...run, phase: "play", acted: [], actions: 0, units: { ...run.units, captain: "gate" }, boss: { ...run.boss, windup: 1 } };
  while (next.boss.hp > 0) {
    next = counter(next, "captain");
    if (next.boss.hp > 0) next = { ...next, phase: "play", acted: [], actions: 0, units: { ...next.units, captain: "gate" }, boss: { ...next.boss, windup: 1 } };
  }
  return next;
}

test("dualphase: fixed seed creates four expanding networks and three command roles", () => {
  const first = createRun(115);
  const second = createRun(115);
  assert.deepEqual(first.network, second.network);
  assert.equal(first.seed, 115);
  assert.equal(first.phase, "ready");
  assert.equal(first.network.expansion, 10);
  assert.equal(SECTOR_COUNT, 4);
  assert.deepEqual(first.units, { captain: "hub", hauler: "hub", warden: "hub" });
});

test("dualphase: white and black routes cannot both be used before a phase switch", () => {
  const run = { ...playing(), sentry: { ...playing().sentry, hp: 0 } };
  const west = run.network.edges.find((edge) => edge.a === "hub" && edge.b === "west");
  const east = run.network.edges.find((edge) => edge.a === "hub" && edge.b === "east");
  assert.equal(edgeOpen(run, west), true);
  assert.equal(edgeOpen(run, east), false);
  assert.equal(move(run, "captain", "east"), run);
  const moved = move(run, "captain", "west");
  assert.equal(moved.units.captain, "west");
  assert.equal(canCommand(moved, "captain", "move"), false);
  const black = { ...run, polarity: "black" };
  assert.equal(distance(black, "hub", "gate"), 3);
  assert.equal(distance(run, "hub", "gate"), 4);
});

test("dualphase: a captain jumps over and removes the blocking watcher", () => {
  const next = jump(playing(), "forge");
  assert.equal(next.units.captain, "forge");
  assert.equal(next.sentry.hp, 0);
  assert.match(next.message, /越过.*拆除/);
  assert.equal(jump(next, "fork"), next);
});

test("dualphase: each unit acts at most once in the two-command phase", () => {
  const run = playing();
  const first = guard(run);
  assert.equal(first.actions, 1);
  assert.equal(first.acted.includes("warden"), true);
  assert.equal(guard(first), first);
  const second = jump(first, "forge");
  assert.equal(second.actions, 0);
  assert.equal(second.acted.length, 0);
  assert.equal(second.round, 2);
});

test("dualphase: a guarding unit absorbs the next telegraphed core strike", () => {
  const defended = jump(guard(playing()), "forge");
  assert.equal(defended.core, 4);
  assert.equal(defended.shield, 0);
  assert.match(defended.message, /护幕/);
  assert.equal(defended.boss.windup, 2);
  const full = { ...playing(), shield: 2 };
  const held = guard(full);
  assert.equal(held.shield, 2);
  assert.equal(held.actions, 1);
  assert.match(held.message, /稳住满载护幕/);
});

test("dualphase: a named unit can dodge the last warning beat into an adjacent empty station", () => {
  const threatened = {
    ...playing(),
    units: { captain: "relay", hauler: "cache", warden: "hub" },
    boss: { ...playing().boss, target: "relay", windup: 1 },
  };
  assert.equal(canCommand(threatened, "captain", "dodge"), true);
  assert.equal(canCommand({ ...threatened, boss: { ...threatened.boss, windup: 2 } }, "captain", "dodge"), false);
  const evaded = dodge(threatened, "captain", "fork");
  assert.equal(evaded.units.captain, "fork");
  assert.equal(evaded.core, threatened.core);
  assert.match(evaded.message, /闪离.*落空/);
  assert.equal(dodge(threatened, "captain", "boss"), threatened);
});

test("dualphase: switching at a relay consumes one charge and changes active route", () => {
  let run = playing();
  run = { ...run, units: { ...run.units, captain: "relay" }, acted: [], actions: 0 };
  const before = run.charge;
  const switched = switchPolarity(run);
  assert.equal(switched.polarity, "black");
  assert.equal(switched.charge, before - 1);
  assert.equal(edgeOpen(switched, switched.network.edges.find((edge) => edge.a === "hub" && edge.b === "east")), true);
  const atHub = { ...switched, units: { ...switched.units, captain: "hub" }, acted: [], actions: 0 };
  assert.equal(switchPolarity(atHub), atHub);
});

test("dualphase: the hauler returns a cache core and the foundry turns charge into protection", () => {
  let run = playing();
  run = { ...run, units: { ...run.units, hauler: "cache" }, acted: [], actions: 0 };
  const recovered = haul(run);
  assert.equal(recovered.network.nodes.cache.collected, true);
  assert.equal(run.network.nodes.cache.collected, false);
  assert.equal(recovered.charge, run.charge + 1);
  const atForge = { ...recovered, phase: "play", units: { ...recovered.units, hauler: "forge" }, acted: [], actions: 0, boss: { ...recovered.boss, target: "relay", windup: 2 } };
  const made = forge(atForge);
  assert.equal(made.shield, 1);
  assert.equal(made.charge, atForge.charge - 1);
});

test("dualphase: scanning an opened archive records one insight and one return charge", () => {
  const run = { ...playing(), keys: 1, units: { ...playing().units, captain: "archive" }, acted: [], actions: 0 };
  const found = scan(run);
  assert.deepEqual(found.archiveReads, [0]);
  assert.equal(found.charge, run.charge + 1);
  const replay = scan({ ...found, phase: "play", acted: [], actions: 0 });
  assert.equal(replay.charge, found.charge);
  assert.deepEqual(replay.archiveReads, [0]);
});

test("dualphase: counter is stronger on the last warning beat", () => {
  const early = { ...playing(), units: { ...playing().units, warden: "gate" }, boss: { ...playing().boss, windup: 2 } };
  const late = { ...early, boss: { ...early.boss, windup: 1 }, acted: [], actions: 0 };
  const earlyHit = counter(early, "warden");
  const lateHit = counter(late, "warden");
  assert.equal(earlyHit.boss.hp, early.boss.hp - 1);
  assert.equal(lateHit.boss.hp, late.boss.hp - 2);
});

test("dualphase: cleared sectors grant keys, unlock old archives, and can be revisited", () => {
  const cleared = counterAtGate(playing());
  assert.equal(cleared.phase, "between");
  assert.deepEqual(cleared.cleared, [0]);
  assert.equal(cleared.keys, 1);
  const next = selectSector(cleared, 1);
  assert.equal(next.sector, 1);
  assert.equal(next.network.expansion, 11);
  const revisit = selectSector({ ...next, phase: "between" }, 0);
  assert.equal(revisit.sector, 0);
  assert.equal(revisit.network.keys, 1);
  assert.equal(edgeOpen(revisit, revisit.network.edges.find((edge) => edge.a === "forge" && edge.b === "archive")), true);
});

test("dualphase: a failed checkpoint retry preserves keys, cleared areas and score", () => {
  const lost = { ...playing(), phase: "lost", core: 0, sector: 2, cleared: [0, 1], keys: 2, score: 340, charge: 1 };
  const next = retry(lost);
  assert.equal(next.phase, "ready");
  assert.equal(next.sector, 2);
  assert.deepEqual(next.cleared, [0, 1]);
  assert.equal(next.keys, 2);
  assert.equal(next.score, 340);
  assert.equal(next.core, 4);
  assert.equal(next.charge, 3);
});

test("dualphase: four sector bosses complete the campaign and update a stable score", () => {
  let run = playing();
  for (let sector = 0; sector < SECTOR_COUNT; sector++) {
    if (sector > 0) run = selectSector(run, sector);
    run = counterAtGate(run);
    if (sector < SECTOR_COUNT - 1) assert.equal(run.phase, "between");
  }
  assert.equal(run.phase, "won");
  assert.deepEqual(run.cleared, [0, 1, 2, 3]);
  assert.ok(run.score > 0);
  assert.equal(restart(run).phase, "ready");
});

test("dualphase: save validation rejects invalid phase, units, counters and sector data", () => {
  const run = playing();
  assert.equal(validateRun(run), true);
  assert.equal(validateRun({ ...run, phase: "cheat" }), false);
  assert.equal(validateRun({ ...run, sector: 9 }), false);
  assert.equal(validateRun({ ...run, units: { ...run.units, captain: "missing" } }), false);
  assert.equal(validateRun({ ...run, shield: 3 }), false);
});
