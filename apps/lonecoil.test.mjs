import test from "node:test";
import assert from "node:assert/strict";
import { advanceSector, brace, create, levels, loopClosed, move, pause, reset, rotateGroup, rotateTile, safeLoad, scan, start } from "./lonecoil/game.js";

const coordsFor = (sector, group) => levels[sector].groups[group].map((index) => levels[sector].path[index]);

test("lonecoil: fixed seed builds three expanding, repeatable factory layouts", () => {
  const a = create(61061), b = create(61061);
  assert.deepEqual(a, b);
  assert.deepEqual(levels.map((level) => [level.size, level.turns]), [[5, 16], [7, 21], [9, 26]]);
  assert.deepEqual(a.tiles.filter((tile) => tile.required).length, 8);
  assert.equal(a.tiles[a.team.y * a.size + a.team.x].seen, true);
});

test("lonecoil: operator order gates scan, fitting and guard actions", () => {
  const s = create(1);
  assert.equal(start(s), true);
  assert.equal(rotateTile(s, 1, 2, -1), false);
  assert.equal(brace(s), false);
  assert.equal(scan(s, 2, 2), true);
  assert.equal(s.active, 1);
  assert.equal(scan(s, 2, 2), false);
  assert.equal(rotateGroup(s, coordsFor(0, 0), -1), true);
  assert.equal(s.active, 2);
  assert.equal(brace(s), true);
  assert.equal(s.cycle, 1);
  assert.equal(s.core.hp, 4);
  assert.equal(s.core.shield, 0);
  assert.match(s.lastAction, /护壳吸收/);
});

test("lonecoil: one crane action rotates a connected group, malformed groups cost nothing", () => {
  const s = create(2);
  start(s); scan(s, 2, 2);
  const before = s.remaining;
  assert.equal(rotateGroup(s, [[1, 2], [2, 2]], -1), false);
  assert.equal(rotateGroup(s, [[1, 2], [1, 1], [2, 1], [3, 1]], -1), true);
  assert.equal(s.remaining, before - 1);
  assert.equal(rotateGroup(s, [[1, 2], null], 1), false);
});

test("lonecoil: clue markers warn beside hidden vents and a revealed vent ends immediately", () => {
  const s = create(3);
  assert.equal(s.tiles[1].seen, false);
  assert.equal(s.tiles[1].clue, 1);
  start(s);
  s.team = { x: 1, y: 0 };
  assert.equal(move(s, 0, 0), true);
  assert.equal(s.phase, "lost");
  assert.match(s.failure, /隐藏泄压孔/);
});

test("lonecoil: closed loop requires every required segment and each degree to equal two", () => {
  const s = create(61061);
  start(s);
  for (const tile of s.tiles) if (tile.required) { tile.seen = true; tile.rotation = tile.solution; }
  assert.equal(loopClosed(s), true);
  const corner = s.tiles.find((tile) => tile.required && tile.shape === "elbow");
  corner.rotation = (corner.rotation + 1) % 4;
  assert.equal(loopClosed(s), false);
});

test("lonecoil: full campaign can close all three loops within the action budgets", () => {
  const s = create(61061);
  const run = (ok) => assert.equal(ok, true, s.lastAction);
  run(start(s));
  run(scan(s, 2, 2));
  run(rotateGroup(s, coordsFor(0, 0), -1));
  run(brace(s));
  run(move(s, 1, 2));
  run(rotateGroup(s, coordsFor(0, 1), 1));
  assert.equal(s.phase, "sector-clear");

  run(advanceSector(s));
  run(scan(s, 3, 3));
  run(rotateGroup(s, coordsFor(1, 0), -1));
  run(brace(s));
  run(move(s, 1, 3));
  run(rotateGroup(s, coordsFor(1, 2), -1));
  run(brace(s));
  run(move(s, 2, 3));
  run(rotateGroup(s, coordsFor(1, 1), 1));
  assert.equal(s.phase, "sector-clear");

  run(advanceSector(s));
  run(scan(s, 3, 3));
  run(rotateGroup(s, coordsFor(2, 0), -1));
  run(brace(s));
  run(move(s, 1, 4));
  run(rotateGroup(s, coordsFor(2, 3), 1));
  run(brace(s));
  run(move(s, 2, 4));
  run(move(s, 3, 4));
  run(brace(s));
  run(scan(s, 6, 3));
  run(move(s, 4, 4));
  run(brace(s));
  run(move(s, 5, 4));
  run(rotateGroup(s, coordsFor(2, 1), 1));
  run(brace(s));
  run(move(s, 5, 5));
  run(rotateGroup(s, coordsFor(2, 2), -1));
  assert.equal(s.phase, "won");
  assert.equal(s.completed, 3);
  assert.equal(s.core.hp, 4);
  assert.ok(s.remaining >= 0);
});

test("lonecoil: pause freezes tools, budget exhaustion fails, and safe save checks reject corrupt state", () => {
  const s = create(9);
  start(s); assert.equal(pause(s), true);
  const frozen = structuredClone(s);
  assert.equal(scan(s, 2, 2), false);
  assert.deepEqual(s, frozen);
  assert.equal(pause(s), true);
  s.remaining = 1;
  assert.equal(scan(s, 2, 2), true);
  assert.equal(s.phase, "lost");
  const fresh = reset(10); start(fresh);
  assert.deepEqual(safeLoad(JSON.stringify(fresh)), fresh);
  assert.equal(safeLoad("broken"), null);
  assert.equal(safeLoad({ ...fresh, team: { x: 99, y: 0 } }), null);
  assert.equal(safeLoad({ ...fresh, core: { ...fresh.core, shield: 3 } }), null);
  assert.equal(safeLoad({ ...fresh, tiles: [{ ...fresh.tiles[0], x: 4 }, ...fresh.tiles.slice(1)] }), null);
});
