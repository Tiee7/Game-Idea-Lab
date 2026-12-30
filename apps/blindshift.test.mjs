import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ALERT_LIMIT, LEVELS, createRun, currentScan, deployDecoy, legalMoves, move,
  nextWave, protectedCells, reset, rotateShutter, start, validate,
} from "./blindshift/game.js";

test("blindshift: the three shifts expand the map and add one relay each", () => {
  assert.deepEqual(LEVELS.map(({ width, height, relays }) => [width, height, relays.length]), [
    [5, 5, 2], [6, 5, 3], [7, 6, 4],
  ]);
});

test("blindshift: illegal and crossing moves do not advance the patrol", () => {
  const run = createRun();
  start(run);
  assert.equal(move(run, "2,2"), false);
  assert.equal(move(run, "2,1"), false);
  assert.equal(run.turn, 0);
  assert.equal(move(run, "0,1"), true);
  assert.equal(run.turn, 1);
  assert.equal(move(run, "0,2"), false);
  assert.deepEqual(run.route, ["0,2", "0,1"]);
});

test("blindshift: extraction stays locked until every black box is collected", () => {
  const run = createRun();
  start(run);
  assert.equal(legalMoves(run).includes("4,2"), false);
  assert.equal(move(run, "4,2"), false);
  assert.equal(run.status, "playing");
});

test("blindshift: extraction advances the sweep and a final exposed hit can catch the operator", () => {
  const run = createRun();
  start(run);
  run.position = "3,2";
  run.route = ["0,2", "0,1", "1,1", "1,2", "2,2", "3,2"];
  run.found = [...LEVELS[0].relays];
  run.alert = 2;
  run.shutters[0].orientation = 1;
  run.scanIndex = LEVELS[0].scans.indexOf(LEVELS[0].exit);
  const turn = run.turn;
  assert.equal(move(run, LEVELS[0].exit), true);
  assert.equal(run.turn, turn + 1);
  assert.equal(run.lastScan, LEVELS[0].exit);
  assert.equal(run.status, "caught");
  assert.equal(run.alert, ALERT_LIMIT);
});

test("blindshift: a shadow tile clears alert even when the scan lands there", () => {
  const run = createRun();
  start(run);
  run.route = ["0,2"];
  run.alert = 2;
  run.scanIndex = LEVELS[0].scans.indexOf("0,1");
  assert.equal(currentScan(run), "0,1");
  assert.equal(move(run, "0,1"), true);
  assert.equal(run.status, "playing");
  assert.equal(run.alert, 1);
  assert.equal(protectedCells(run).has("0,1"), true);
});

test("blindshift: a rotating louver protects its selected lane and costs one action", () => {
  const run = createRun();
  start(run);
  move(run, "0,1");
  move(run, "0,0");
  move(run, "1,0");
  move(run, "1,1");
  move(run, "1,2");
  const before = run.turn;
  assert.equal(rotateShutter(run, "西侧百叶"), true);
  assert.equal(run.turn, before + 1);
  assert.equal(protectedCells(run).has("3,2"), true);
  assert.equal(move(run, "2,2"), true);
  assert.equal(move(run, "3,2"), true);
  assert.equal(run.alert, 0);
});

test("blindshift: remote rotation and a spent decoy are rejected without spending turns", () => {
  const run = createRun();
  start(run);
  assert.equal(rotateShutter(run, "西侧百叶"), false);
  assert.equal(deployDecoy(run, "4,4"), false);
  assert.equal(run.turn, 0);
  assert.equal(run.decoys, 1);
  assert.equal(deployDecoy(run, "0,1"), true);
  assert.equal(run.decoys, 0);
  assert.equal(run.lastDecoy, "0,1");
  const turn = run.turn;
  assert.equal(deployDecoy(run, "0,0"), false);
  assert.equal(run.turn, turn);
});

test("blindshift: three detections catch the operator and freeze the shift", () => {
  const run = createRun();
  start(run);
  move(run, "0,1");
  move(run, "0,0");
  run.position = "1,1";
  run.route = ["0,2", "0,1", "0,0", "1,1"];
  run.alert = ALERT_LIMIT - 1;
  run.scanIndex = LEVELS[0].scans.indexOf("1,0");
  assert.equal(move(run, "1,0"), true);
  assert.equal(run.status, "caught");
  assert.equal(run.alert, ALERT_LIMIT);
  assert.equal(move(run, "2,0"), false);
});

test("blindshift: a route with no legal continuation fails even if the sweep misses", () => {
  const run = createRun();
  start(run);
  // Build a deliberately trapped endpoint at 2,2: every open neighbor is
  // already on the path, and the other two neighbors are blocked by machinery.
  run.position = "3,2";
  run.route = ["0,2", "0,1", "1,1", "1,2", "1,3", "0,3", "0,4", "1,4", "2,4", "3,4", "3,3", "3,2"];
  run.scanIndex = LEVELS[0].scans.indexOf("0,0");
  assert.equal(move(run, "2,2"), true);
  assert.equal(run.status, "stuck");
  assert.match(run.message, /撤离口也不可达/);
});

test("blindshift: a deterministic route clears every shift without crossing its own trail", () => {
  const routes = [
    ["0,1", "0,0", "1,0", "1,1", "1,2", "@rotate", "2,2", "3,2", "3,3", "3,4", "4,4", "4,3", "4,2"],
    ["0,1", "0,0", "1,0", "2,0", "3,0", "4,0", "4,1", "4,2", "@rotate", "3,2", "3,3", "3,4", "4,4", "5,4"],
    ["0,2", "0,1", "0,0", "1,0", "2,0", "3,0", "4,0", "5,0", "6,0", "6,1", "6,2", "@rotate", "6,3", "6,4", "@decoy:6,2", "6,5", "5,5", "4,5", "3,5", "2,5", "1,5", "0,5"],
  ];
  let run = createRun(0);
  for (let wave = 0; wave < routes.length; wave++) {
    start(run);
    for (const cell of routes[wave]) {
      const ok = cell === "@rotate"
        ? rotateShutter(run, LEVELS[wave].shutters[0].id)
        : cell.startsWith("@decoy:")
          ? deployDecoy(run, cell.slice(7))
          : move(run, cell);
      assert.equal(ok, true, `wave ${wave + 1} action ${cell}: ${run.message}`);
      assert.notEqual(run.status, "caught", `wave ${wave + 1}: ${run.message}`);
      assert.notEqual(run.status, "stuck", `wave ${wave + 1}: ${run.message}`);
    }
    assert.equal(run.status, wave === routes.length - 1 ? "won" : "cleared");
    if (wave < routes.length - 1) run = nextWave(run);
  }
  assert.equal(run.status, "won");
});

test("blindshift: reset returns to the same shift and invalid saves cannot resume", () => {
  const run = createRun(1);
  start(run);
  move(run, "0,1");
  const fresh = reset(run);
  assert.equal(fresh.wave, 1);
  assert.equal(fresh.position, LEVELS[1].start);
  assert.equal(fresh.turn, 0);
  assert.equal(validate(fresh), true);
  assert.equal(validate({ ...fresh, position: "99,99" }), false);
  assert.equal(validate({ ...fresh, route: ["0,2", "0,1", "0,2"] }), false);
  assert.equal(nextWave(fresh), null);
});
