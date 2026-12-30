import { test } from "node:test";
import assert from "node:assert/strict";
import {
  STAGES,
  canGuard,
  chooseUpgrade,
  createRun,
  guard,
  move,
  previewAttack,
  previewLink,
  previewMove,
  placeLink,
  restart,
  safeLoad,
  serializable,
  start,
  strike,
  switchPolarity,
  togglePause,
} from "./windchain/game.js";

const playing = () => {
  const run = createRun();
  start(run);
  return run;
};

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function installStage(index) {
  const run = createRun();
  const layout = STAGES[index];
  run.status = "playing";
  run.stage = index;
  run.cols = layout.cols;
  run.rows = layout.rows;
  run.budget = layout.budget;
  run.linkSupply = layout.linkSupply;
  run.linkBonus = 0;
  run.pilot = { ...layout.start, polarity: "black", facing: "right" };
  run.beacon = { ...layout.beacon, hp: 4, maxHp: 4, ward: 0 };
  run.islands = layout.islands.map(([x, y]) => ({ x, y }));
  run.links = [];
  run.enemies = layout.enemies.map((enemy) => ({
    ...enemy,
    maxHp: enemy.hp,
    route: enemy.route.map(([x, y]) => ({ x, y })),
    routeIndex: 0,
    x: enemy.route[0][0],
    y: enemy.route[0][1],
  }));
  run.turn = 0;
  return run;
}

function keyFor(run) {
  return JSON.stringify({
    stage: run.stage,
    budget: run.budget,
    pilot: [run.pilot.x, run.pilot.y, run.pilot.polarity, run.pilot.facing],
    beacon: [run.beacon.hp, run.beacon.ward],
    links: [...run.links].sort(),
    enemies: run.enemies.map((enemy) => [enemy.id, enemy.routeIndex, enemy.hp]).sort(),
  });
}

function findWaveWin(startRun, limit = 180000) {
  const queue = [{ run: startRun, path: [] }];
  const seen = new Set([keyFor(startRun)]);
  const dirs = ["up", "down", "left", "right"];
  for (let cursor = 0; cursor < queue.length && cursor < limit; cursor += 1) {
    const { run, path } = queue[cursor];
    if (run.status === "intermission" || run.status === "won") return { path, explored: cursor + 1 };
    if (run.status !== "playing") continue;
    const choices = [];
    for (const direction of dirs) {
      if (previewMove(run, direction).valid) choices.push(["move " + direction, (state) => move(state, direction)]);
      if (previewLink(run, direction)) choices.push(["link " + direction, (state) => placeLink(state, direction)]);
    }
    if (previewAttack(run)) choices.push(["strike", strike]);
    if (canGuard(run)) choices.push(["guard", guard]);
    choices.push(["switch", switchPolarity]);
    for (const [label, action] of choices) {
      const next = clone(run);
      if (!action(next)) continue;
      const key = keyFor(next);
      if (seen.has(key)) continue;
      seen.add(key);
      queue.push({ run: next, path: path.concat(label) });
    }
  }
  return { path: null, explored: Math.min(queue.length, limit) };
}

test("glide follows connected islands for at most two hops and a link opens the broken gap", () => {
  const run = playing();
  assert.equal(move(run, "down"), false);
  assert.equal(run.turn, 0);
  assert.deepEqual(previewLink(run), { from: { x: 3, y: 3 }, to: { x: 5, y: 3 }, water: { x: 4, y: 3 } });
  assert.equal(placeLink(run), true);
  assert.equal(run.linkSupply, 1);
  assert.deepEqual(previewMove(run, "right"), { valid: true, blocked: false, x: 6, y: 3, hops: 2 });
  assert.equal(move(run, "right"), true);
  assert.deepEqual({ x: run.pilot.x, y: run.pilot.y }, { x: 6, y: 3 });
});

test("invalid placement and blocked glide cost no supply, budget, or enemy step", () => {
  const run = playing();
  const before = run.enemies[0].routeIndex;
  assert.equal(previewLink(run, "down"), null);
  assert.equal(placeLink(run, "down"), false);
  assert.equal(move(run, "down"), false);
  assert.equal(run.budget, STAGES[0].budget);
  assert.equal(run.linkSupply, 2);
  assert.equal(run.enemies[0].routeIndex, before);
});

test("matching polarity breaks armor faster; switching sail is free", () => {
  const run = playing();
  run.enemies = [{
    id: "white-guard", name: "白帆掠影", polarity: "white", hp: 2, maxHp: 2,
    x: 3, y: 3, route: [{ x: 3, y: 3 }, { x: 2, y: 3 }, { x: 1, y: 3 }], routeIndex: 0,
  }];
  assert.equal(previewAttack(run).damage, 1);
  assert.equal(strike(run), true);
  assert.equal(run.enemies[0].hp, 1);
  const turn = run.turn, budget = run.budget;
  assert.equal(switchPolarity(run), true);
  assert.equal(run.turn, turn);
  assert.equal(run.budget, budget);
  assert.equal(run.pilot.polarity, "white");
  assert.equal(strike(run), true);
  assert.equal(run.enemies.length, 0);
  assert.equal(run.status, "intermission");
});

test("an imminent lighthouse impact can be warded; one ward absorbs one raider", () => {
  const run = playing();
  run.enemies = [
    { id: "first", name: "第一艘", polarity: "black", hp: 1, maxHp: 1, x: 2, y: 3, route: [{ x: 2, y: 3 }, { x: 1, y: 3 }], routeIndex: 0 },
    { id: "second", name: "第二艘", polarity: "white", hp: 1, maxHp: 1, x: 2, y: 3, route: [{ x: 2, y: 3 }, { x: 1, y: 3 }], routeIndex: 0 },
  ];
  assert.equal(canGuard(run), true);
  assert.equal(guard(run), true);
  assert.equal(run.beacon.ward, 0);
  assert.equal(run.beacon.hp, 3);
  assert.equal(run.enemies.length, 0);
  assert.equal(run.status, "intermission");
});

test("wave upgrades carry one extra chain or repair the beacon before the larger map", () => {
  const run = playing();
  run.enemies = [];
  run.status = "intermission";
  run.beacon.hp = 2;
  assert.equal(chooseUpgrade(run, "chain"), true);
  assert.deepEqual([run.stage, run.cols, run.rows, run.linkSupply, run.linkBonus], [1, 9, 7, 3, 1]);
  run.status = "intermission";
  run.beacon.hp = 2;
  assert.equal(chooseUpgrade(run, "repair"), true);
  assert.deepEqual([run.stage, run.cols, run.rows, run.beacon.hp], [2, 9, 9, 3]);
});

test("each fixed wave has a budget-feasible winning route", () => {
  for (let stage = 0; stage < STAGES.length; stage += 1) {
    const result = findWaveWin(installStage(stage));
    assert.ok(result.path, "wave " + (stage + 1) + " has no route within the solver limit; explored " + result.explored);
    assert.ok(result.path.filter((action) => action !== "switch").length <= STAGES[stage].budget);
    if (stage === 0) assert.ok(result.path.some((action) => action.startsWith("link ")), "wave one should require its bridge to intercept the black raider");
  }
});

test("pause, save validation, resume and restart preserve the intended state", () => {
  const run = playing();
  assert.equal(togglePause(run), true);
  assert.equal(move(run, "right"), false);
  const encoded = serializable(run);
  assert.equal(safeLoad(encoded).status, "paused");
  assert.equal(safeLoad("{"), null);
  const malformed = JSON.parse(encoded);
  malformed.pilot.x = 999;
  assert.equal(safeLoad(JSON.stringify(malformed)), null);
  restart(run);
  assert.equal(run.status, "ready");
  assert.equal(run.stage, 0);
  assert.equal(run.budget, STAGES[0].budget);
});
