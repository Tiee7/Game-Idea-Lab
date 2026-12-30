import test from "node:test";
import assert from "node:assert/strict";
import { act, canShoot, create, neighbors, relics, retry, safeLoad, scan, start, togglePause, upgrade, validState } from "./skyshard/game.js";

test("the paired gates block one branch and preserve a return route", () => {
  const s = create();
  assert.equal(s.phase, "ready");
  assert.equal(start(s), true);
  s.player = { x: 2, y: 2 };
  assert.deepEqual(neighbors(s).map(({ x, y }) => [x, y]), [[1, 2], [2, 1]]);
  assert.equal(act(s, { type: "toggle" }), true);
  assert.deepEqual(neighbors(s).map(({ x, y }) => [x, y]), [[1, 2], [2, 3]]);
  assert.equal(validState(s), true);
});

test("the one free scan reveals the map without advancing a threat or budget", () => {
  const s = create(); start(s);
  const before = [s.budget, s.turns, s.enemies.map((e) => [e.id, e.x, e.y])];
  assert.equal(scan(s), true);
  assert.equal(s.visible.length, 7);
  assert.deepEqual([s.budget, s.turns, s.enemies.map((e) => [e.id, e.x, e.y])], before);
  assert.equal(scan(s), false);
});

test("shot range, ammunition, telegraph interruption and invalid movement are enforced", () => {
  const s = create(); start(s);
  assert.equal(canShoot(s, 1), true);
  assert.equal(canShoot(s, 2), false);
  assert.equal(act(s, { type: "move", x: 1, y: 2 }), false);
  assert.equal(s.budget, 18);
  assert.equal(act(s, { type: "fire", id: 1 }), true);
  assert.equal(s.ammo, 5);
  assert.equal(s.kills, 1);
  assert.equal(s.budget, 17);
  assert.equal(validState(s), true);
  const blocked = create();
  blocked.enemies = [
    { id: 8, kind: "sentinel", x: 1, y: 2, hp: 1, maxHp: 1, windup: false, distracted: 0 },
    { id: 9, kind: "wraith", x: 2, y: 2, hp: 1, maxHp: 1, windup: false, distracted: 0 },
  ];
  assert.equal(canShoot(blocked, 9), false);
});

test("a hit can drop cargo, consume an anchor and restart the current level", () => {
  const s = create(); start(s);
  s.player = { x: 2, y: 2 };
  s.phaseKey = "moon";
  s.ward = 1;
  s.cargo = [{ kind: "echo", name: "回声籽" }];
  s.enemies = [{ id: 3, kind: "wraith", x: 2, y: 3, hp: 2, maxHp: 2, windup: true, distracted: 0 }];
  assert.equal(act(s, { type: "fire", id: 3 }), true);
  assert.equal(s.phase, "retry");
  assert.equal(s.anchors, 2);
  assert.equal(s.cargo.length, 0);
  assert.equal(retry(s), true);
  assert.equal(s.phase, "live");
  assert.deepEqual(s.player, { x: 0, y: 2 });
  assert.equal(s.enemies.length, 3);
  assert.equal(s.anchors, 2);
  assert.equal(validState(s), true);
});

test("between-level upgrades affect the next map and pause freezes actions", () => {
  const s = create();
  assert.equal(togglePause(s), false);
  start(s);
  assert.equal(togglePause(s), true);
  assert.equal(act(s, { type: "move", x: 1, y: 2 }), false);
  assert.equal(togglePause(s), true);
  s.phase = "upgrade";
  s.parts = 1;
  assert.equal(upgrade(s, "ammo"), true);
  assert.equal(s.sector, 1);
  assert.equal(s.ammo, 8);
  assert.equal(s.budget, 26);
  assert.equal(upgrade(s, "ward"), false);
  assert.equal(validState(s), true);
});

test("safe loading rejects corrupt map, cargo and enemy occupancy", () => {
  const s = create();
  assert.ok(safeLoad(JSON.stringify(s)));
  const badMap = structuredClone(s); badMap.width = 999;
  const badCargo = structuredClone(s); badCargo.cargo = [{ kind: "ember" }, { kind: "ember" }];
  const badEnemy = structuredClone(s); badEnemy.enemies[0].x = 0; badEnemy.enemies[0].y = 2;
  const badWard = structuredClone(s); badWard.maxWard = 99;
  assert.equal(safeLoad(JSON.stringify(badMap)), null);
  assert.equal(safeLoad(JSON.stringify(badCargo)), null);
  assert.equal(safeLoad(JSON.stringify(badEnemy)), null);
  assert.equal(safeLoad(JSON.stringify(badWard)), null);
  assert.equal(safeLoad("{"), null);
});

function play(s, route) {
  for (const [type, a, b] of route) {
    const command = type === "move" ? { type, x: a, y: b } : ["fire", "command"].includes(type) ? { type, id: a } : { type };
    assert.equal(act(s, command), true, `failed action ${JSON.stringify(command)} at sector ${s.sector + 1}, turn ${s.turns}`);
    assert.equal(validState(s), true);
  }
}

test("a fixed three-sector route secures nine unique relics and wins", () => {
  const s = create(); start(s);
  play(s, [
    ["fire", 1], ["move", 1, 2], ["fire", 2], ["move", 2, 2],
    ["move", 2, 1], ["move", 3, 1], ["move", 2, 1], ["move", 2, 2], ["toggle"],
    ["fire", 3], ["move", 2, 3], ["move", 3, 3], ["move", 2, 3], ["move", 2, 2], ["move", 1, 2], ["move", 0, 2],
  ]);
  assert.equal(s.phase, "upgrade");
  assert.equal(s.secured, 3);
  assert.equal(upgrade(s, "ammo"), true);
  play(s, [
    ["fire", 101], ["fire", 101], ["fire", 102], ["fire", 104],
    ["move", 1, 2], ["move", 2, 2], ["move", 2, 1], ["move", 3, 1], ["move", 4, 1], ["move", 3, 1], ["move", 2, 1], ["move", 2, 2],
    ["toggle"], ["command", 103], ["fire", 103], ["fire", 103],
    ["move", 2, 3], ["move", 3, 3], ["move", 4, 3], ["move", 3, 3], ["move", 2, 3], ["move", 2, 2], ["move", 1, 2], ["move", 0, 2],
  ]);
  assert.equal(s.phase, "upgrade");
  assert.equal(s.secured, 6);
  assert.equal(upgrade(s, "ammo"), true);
  play(s, [
    ["fire", 201], ["fire", 201], ["fire", 202], ["fire", 204],
    ["move", 1, 2], ["move", 2, 2], ["move", 2, 1], ["move", 3, 1], ["move", 4, 1], ["move", 5, 1], ["move", 4, 1], ["move", 3, 1], ["move", 2, 1], ["move", 2, 2],
    ["toggle"], ["command", 203], ["fire", 203], ["fire", 203], ["fire", 205],
    ["move", 2, 3], ["move", 3, 3], ["move", 4, 3], ["move", 5, 3], ["move", 4, 3], ["move", 3, 3], ["move", 2, 3], ["move", 2, 2], ["move", 1, 2], ["move", 0, 2],
  ]);
  assert.equal(s.phase, "won");
  assert.equal(s.secured, 9);
  assert.equal(s.kills, 12);
  assert.equal(s.anchors, 3);
  assert.equal(s.cargo.length, 0);
  assert.equal(relics.length, 3);
});
