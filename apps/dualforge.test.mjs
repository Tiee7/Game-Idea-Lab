import { test } from "node:test";
import assert from "node:assert/strict";
import {
  STAGES,
  canEscape,
  chooseUpgrade,
  createRun,
  guard,
  move,
  previewMove,
  rescue,
  restart,
  rotatePlate,
  rotatePoint,
  safeLoad,
  serializable,
  start,
  strike,
  switchUnit,
  togglePause,
} from "./dualforge/game.js";

const playing = () => {
  const run = createRun();
  start(run);
  return run;
};

test("the black and white operators carry distinct polarities; switching is free", () => {
  const run = playing();
  assert.notEqual(run.units[0].polarity, run.units[1].polarity);
  const turn = run.turn;
  switchUnit(run);
  assert.equal(run.active, 1);
  assert.equal(run.turn, turn);
  switchUnit(run);
  assert.equal(run.active, 0);
  assert.equal(run.turn, turn);
});

test("matching color breaks armor twice as fast; a wrong-color strike still chips it", () => {
  const run = playing();
  run.worker.x = 0; run.worker.y = 0;
  run.units[0].x = 2; run.units[0].y = 3; run.units[0].facing = "right";
  run.units[1].x = 1; run.units[1].y = 5;
  run.enemies = [{ id: "white-guard", x: 3, y: 3, polarity: "white", hp: 3, maxHp: 3, intent: null, name: "白甲守卫" }];
  assert.equal(strike(run), true);
  assert.equal(run.enemies[0].hp, 2);
  assert.match(run.event, /外甲还剩 2/);

  run.active = 1;
  run.units[1].x = 3; run.units[1].y = 4; run.units[1].facing = "up";
  run.enemies[0].x = 3; run.enemies[0].y = 3; run.enemies[0].hp = 2;
  assert.equal(strike(run), true);
  assert.equal(run.enemies.length, 0);
});

test("blocked steps are free; a marked hot vent ends the outing immediately", () => {
  const run = playing();
  assert.equal(move(run, "left"), false);
  assert.equal(run.turn, 0);
  run.vents = [{ x: 1, y: 3 }];
  assert.deepEqual(previewMove(run, "right"), { x: 1, y: 3, valid: false, blocked: false, hazard: true });
  assert.equal(move(run, "right"), true);
  assert.equal(run.status, "lost");
  assert.match(run.event, /热口/);
  assert.equal(run.turn, 0);
});

test("a guard blocks the announced strike on the adjacent worker", () => {
  const run = playing();
  run.units[0].x = 1; run.units[0].y = 3;
  run.worker.x = 2; run.worker.y = 3;
  run.enemies = [
    { id: "attacker", x: 3, y: 3, polarity: "black", hp: 2, maxHp: 2, intent: { type: "worker", id: "worker", x: 2, y: 3 }, name: "黑甲袭击者" },
    { id: "hook", x: 2, y: 4, polarity: "white", hp: 2, maxHp: 2, intent: { type: "worker", id: "worker", x: 2, y: 3 }, name: "白甲巡炉员" },
  ];
  assert.equal(guard(run), true);
  assert.equal(run.worker.hp, 3);
  assert.equal(run.guard, null);
  assert.match(run.event, /撞上护架/);
  assert.equal(run.enemies[0].intent, null);
  assert.equal(run.enemies[1].intent, null);
  assert.equal(run.enemies[0].cooldown, 1);
  assert.equal(run.enemies[1].cooldown, 1);
});

test("rescue makes the worker follow its carrier and a nearby guard covers that carrier", () => {
  const run = playing();
  run.units[0].x = 2; run.units[0].y = 3;
  run.worker.x = 3; run.worker.y = 3;
  run.enemies = [];
  assert.equal(rescue(run), true);
  assert.equal(run.worker.carrierId, "black");
  assert.deepEqual({ x: run.worker.x, y: run.worker.y }, { x: 2, y: 3 });
  assert.equal(guard(run), true);
  assert.deepEqual(run.guard, { type: "worker", id: "worker" });
  run.enemies = [{ id: "runner", x: 3, y: 3, polarity: "white", hp: 2, maxHp: 2, intent: { type: "unit", id: "black", x: 1, y: 3 }, name: "白甲追兵" }];
  move(run, "left");
  assert.equal(run.units[0].hp, 3);
  assert.equal(run.guard, null);
});

test("a clockwise furnace rotation permutes local walls, vents, and rails one-to-one", () => {
  const run = playing();
  run.units[0].x = 0; run.units[0].y = 0;
  run.units[1].x = 0; run.units[1].y = 1;
  run.worker.x = 0; run.worker.y = 2;
  run.enemies = [];
  const oldWalls = run.walls.map((cell) => ({ ...cell }));
  const oldVents = run.vents.map((cell) => ({ ...cell }));
  assert.equal(rotatePlate(run, "clockwise"), true);
  assert.equal(run.rotor, 1);
  assert.deepEqual(run.walls[0], rotatePoint(oldWalls[0], run.plate, "clockwise"));
  assert.deepEqual(run.vents[0], rotatePoint(oldVents[0], run.plate, "clockwise"));
  assert.equal(run.rails.length, 2);
  assert.equal(run.turn, 1);
});

test("a rotation that would put a hot vent under an operator is rejected without cost", () => {
  const run = playing();
  run.units[0].x = 4; run.units[0].y = 3;
  run.units[1].x = 0; run.units[1].y = 1;
  run.worker.x = 0; run.worker.y = 2;
  run.enemies = [];
  const rotor = run.rotor;
  assert.equal(rotatePlate(run, "clockwise"), false);
  assert.equal(run.rotor, rotor);
  assert.equal(run.turn, 0);
});

test("all three expanded floorplans have a safe route from both spawns to extraction", () => {
  for (const [index, layout] of STAGES.entries()) {
    for (const startCell of layout.spawns) {
      const queue = [startCell];
      const seen = new Set([`${startCell.x},${startCell.y}`]);
      while (queue.length) {
        const cell = queue.shift();
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const x = cell.x + dx, y = cell.y + dy, key = `${x},${y}`;
          if (x < 0 || x >= layout.cols || y < 0 || y >= layout.rows || seen.has(key) ||
              layout.walls.some((wall) => wall.x === x && wall.y === y) ||
              layout.vents.some((vent) => vent.x === x && vent.y === y)) continue;
          seen.add(key); queue.push({ x, y });
        }
      }
      assert.equal([...seen].some((key) => {
        const [x, y] = key.split(",").map(Number);
        return x >= layout.exit.x && y >= layout.exit.y && y < layout.exit.y + layout.exit.height;
      }), true, `stage ${index + 1}, spawn ${point(startCell)}`);
    }
  }
});

test("upgrades carry into the next larger outing and armor repair restores damage", () => {
  const run = playing();
  run.status = "intermission";
  run.units[0].hp = 1; run.units[1].hp = 2;
  assert.equal(chooseUpgrade(run, "rotor"), true);
  assert.deepEqual([run.cols, run.rows, run.stage, run.rotor], [9, 7, 1, 3]);
  run.status = "intermission";
  assert.equal(chooseUpgrade(run, "armor"), true);
  assert.deepEqual([run.cols, run.rows, run.stage, run.units[0].hp, run.units[1].hp], [9, 9, 2, 2, 3]);
});

test("the campaign only wins after rescue, a clear floor, and both operators reaching the exit", () => {
  const run = playing();
  for (let stage = 0; stage < STAGES.length; stage += 1) {
    run.enemies = [];
    run.worker.rescued = true;
    run.worker.carrierId = run.units[0].id;
    run.units[0].x = run.exit.x; run.units[0].y = run.exit.y;
    run.units[1].x = run.exit.x; run.units[1].y = run.exit.y + 1;
    guard(run);
    if (stage < STAGES.length - 1) {
      assert.equal(run.status, "intermission");
      chooseUpgrade(run, "rotor");
    }
  }
  assert.equal(canEscape(run), true);
  assert.equal(run.status, "won");
});

test("pause freezes commands, saves validate, and restart restores the first outing", () => {
  const run = playing();
  assert.equal(togglePause(run), true);
  assert.equal(move(run, "right"), false);
  const encoded = serializable(run);
  assert.equal(safeLoad(encoded).status, "paused");
  assert.equal(safeLoad("{"), null);
  const bad = JSON.parse(encoded); bad.units[0].hp = 99;
  assert.equal(safeLoad(JSON.stringify(bad)), null);
  restart(run);
  assert.equal(run.status, "ready");
  assert.equal(run.stage, 0);
});

function point(value) { return `${value.x},${value.y}`; }
