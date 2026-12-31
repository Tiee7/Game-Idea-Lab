import { test } from "node:test";
import assert from "node:assert/strict";
import { createRun, nextStorm, nextWave, rivalNext, start, step } from "./tidal-harbor/game.js";

test("tidal-harbor: fixed seed creates the same expanding three-wave harbor", () => {
  const a = createRun(111);
  const b = createRun(111);
  assert.deepEqual(a.nodes, b.nodes);
  assert.equal(a.size, 8);
  assert.equal(a.goal, 2);
  assert.equal(a.nodes.filter((node) => node.kind === "cargo").length, 4);
  assert.notEqual(a.rivalIndex, 0);
  const second = nextWave({ ...a, phase: "break" }, "repair");
  assert.equal(second.size, 10);
  assert.equal(second.goal, 3);
});

test("tidal-harbor: scan spends one work ticket and reveals selected cargo", () => {
  let run = start(createRun());
  const target = run.nodes.find((node) => node.kind === "cargo" && node.index !== run.rivalIndex).index;
  const before = run.tickets;
  run = step(run, "scan", target);
  assert.equal(run.nodes[target].revealed, true);
  assert.equal(run.tickets, before - 1);
  assert.equal(run.round, 1);
});

test("tidal-harbor: dispatch consumes shortest ring distance and recovers cargo", () => {
  let run = start(createRun());
  const target = run.nodes.find((node) => node.kind === "cargo" && node.index !== run.rivalIndex).index;
  const cw = target;
  const cost = Math.min(cw, run.size - cw);
  const before = run.tickets;
  run = step(run, "dispatch", target);
  assert.equal(run.dock, target);
  assert.equal(run.haul, 1);
  assert.equal(run.nodes[target].kind, "collected");
  assert.equal(run.tickets, before - cost);
});

test("tidal-harbor: rotating the ring shifts cargo and rival while keeping exit and tug fixed", () => {
  const run = start(createRun());
  const cargoBefore = run.nodes.findIndex((node) => node.kind === "cargo");
  const oldRival = run.rivalIndex;
  const rotated = step(run, "rotate-right");
  assert.equal(rotated.dock, 0);
  assert.equal(rotated.exit, 0);
  assert.equal(rotated.rivalIndex, (oldRival + 1) % run.size);
  assert.equal(rotated.nodes[(cargoBefore + 1) % run.size].kind, "cargo");
  assert.equal(rotated.tickets, run.tickets - 1);
});

test("tidal-harbor: forecast advances predictably and rival movement is telegraphed", () => {
  let run = start(createRun());
  const storm = nextStorm(run);
  const rival = rivalNext(run);
  run = step(run, "guard");
  assert.equal(run.round, 1);
  assert.notEqual(nextStorm(run), storm);
  assert.equal(rivalNext(run), rival);
});

test("tidal-harbor: challenge can recover a stolen cargo at the occupied rival berth", () => {
  let run = start(createRun());
  const target = run.nodes.find((node) => node.kind === "cargo").index;
  run = structuredClone(run);
  run.rivalIndex = (target - 1 + run.size) % run.size;
  run.rivalDirection = 1;
  run.round = 2;
  run.dock = 0;
  run.shield = 1;
  run = step(run, "guard");
  assert.equal(run.rivalIndex, target);
  assert.equal(run.nodes[target].kind, "stolen");
  run = step(run, "challenge", target);
  assert.equal(run.haul, 1);
  assert.equal(run.nodes[target].kind, "collected");
  assert.equal(run.shield, 0);
  assert.equal(run.tickets, 6);
});

test("tidal-harbor: evacuation succeeds on the final ticket before exhaustion", () => {
  let run = start(createRun());
  run = { ...run, dock: 0, haul: run.goal, tickets: 1 };
  run = step(run, "evacuate", 0);
  assert.equal(run.phase, "break");
  assert.equal(run.tickets, 0);
  assert.equal(run.secured, run.goal);
});

test("tidal-harbor: intermission upgrades carry across waves and terminal input freezes", () => {
  const first = { ...start(createRun()), phase: "break", hull: 2, shield: 0, haul: 2 };
  const repaired = nextWave(first, "repair");
  assert.equal(repaired.hull, 3);
  assert.equal(repaired.size, 10);
  const worked = nextWave(first, "work");
  assert.equal(worked.tickets, 12);
  const shielded = nextWave(first, "shield");
  assert.equal(shielded.shield, 1);
  const terminal = { ...repaired, phase: "won" };
  assert.equal(step(terminal, "guard"), terminal);
});

test("tidal-harbor: the fixed-seed campaign has a complete three-wave route", () => {
  let run = start(createRun(111));
  for (let guard = 0; guard < 60 && run.phase !== "won" && run.phase !== "lost"; guard++) {
    if (run.phase === "break") {
      run = start(nextWave(run, "work"));
      continue;
    }
    if (run.haul >= run.goal) {
      run = step(run, run.dock === run.exit ? "evacuate" : "dispatch", run.exit);
      continue;
    }
    if (run.nodes[run.rivalIndex]?.kind === "stolen") {
      run = step(run, "challenge", run.rivalIndex);
      continue;
    }
    const choices = run.nodes
      .filter((node) => node.kind === "cargo" && node.index !== run.rivalIndex)
      .map((node) => ({ node, distance: Math.min((node.index - run.dock + run.size) % run.size, (run.dock - node.index + run.size) % run.size) }))
      .sort((a, b) => a.distance - b.distance || a.node.index - b.node.index);
    assert.ok(choices.length, `wave ${run.wave} should retain a cargo route`);
    run = step(run, "dispatch", choices[0].node.index);
  }
  assert.equal(run.phase, "won");
  assert.equal(run.secured, 9);
  assert.equal(run.wave, 3);
});

