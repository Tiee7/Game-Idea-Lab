import test from "node:test";
import assert from "node:assert/strict";
import { buildPlan, drawSlot, renderReport } from "./production300.mjs";

test("production plan gives all 76 genres a stable quota totaling 300 with 64 accepted", () => {
  const plan = buildPlan();
  assert.equal(plan.quota.size, 76);
  assert.equal([...plan.quota.values()].reduce((a, b) => a + b, 0), 300);
  assert.ok([...plan.quota.values()].every((n) => n === 3 || n === 4));
  assert.equal(plan.completed.size, 64);
  assert.deepEqual([...plan.inProgress], []);
  assert.equal(plan.schedule.get(63), "gene.metroid");
  assert.equal(drawSlot(63, plan).game_id, "gdd.iron-loop");
  assert.equal(plan.schedule.get(64), "gene.souls");
  assert.equal(drawSlot(64, plan).genre_id, "gene.souls");
  assert.equal(drawSlot(64, plan).game_id, "gdd.kiln-oath");
  assert.equal(renderReport(plan).endsWith("\n"), false);
});

test("reserved games hold their slots and the next queued genre fills a gap", () => {
  const plan = buildPlan();
  assert.equal(plan.schedule.get(51), "gene.tactical");
  assert.equal(plan.schedule.get(52), "gene.tactical");
  assert.equal(plan.schedule.get(53), "gene.strategy");
  assert.equal(plan.schedule.get(54), "gene.simulation");
  assert.equal(plan.schedule.get(55), "gene.tps");
  assert.equal(plan.schedule.get(56), "gene.hero");
  assert.equal(plan.schedule.get(57), "gene.extraction");
  assert.equal(plan.schedule.get(58), "gene.br");
  assert.equal(plan.schedule.get(59), "gene.topdown");
  assert.equal(plan.schedule.get(60), "gene.action");
  assert.equal(plan.schedule.get(61), "gene.adventure");
  assert.equal(drawSlot(51, plan).game_id, "gdd.breakwater");
  assert.equal(drawSlot(52, plan).game_id, "gdd.ironwake");
  assert.equal(drawSlot(54, plan).game_id, "gdd.leapyard");
  assert.equal(drawSlot(55, plan).game_id, "gdd.windanchor");
  assert.equal(drawSlot(56, plan).game_id, "gdd.forgeline");
  assert.equal(drawSlot(57, plan).game_id, "gdd.skyshard");
  assert.equal(drawSlot(58, plan).game_id, "gdd.whiteout");
  assert.equal(drawSlot(59, plan).game_id, "gdd.busline");
  assert.equal(drawSlot(60, plan).game_id, "gdd.starward");
  assert.equal(drawSlot(61, plan).game_id, "gdd.lonecoil");
  assert.equal(plan.schedule.get(62), "gene.platform");
  assert.equal(drawSlot(62, plan).game_id, "gdd.spanward");
});

test("fixed slot seed reproduces a complete, compatible, distinct 16-gene draw", () => {
  const plan = buildPlan();
  const first = drawSlot(58, plan);
  const again = drawSlot(58, plan);
  assert.deepEqual(again, first);
  assert.equal(first.genre_id, "gene.br");
  assert.equal(first.genes.length, 16);
  assert.equal(new Set(first.genes).size, 16);
  assert.equal(first.genes[0], "gene.br");
});
