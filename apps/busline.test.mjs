import test from "node:test";
import assert from "node:assert/strict";
import { act, canFire, canPush, chooseUpgrade, core, create, directions, groupCells, legalMoves, map, restart, setAim, start, togglePause, valid } from "./busline/game.js";

const same = (a, b) => a.x === b.x && a.y === b.y;
function routeTo(s, playerId, goal) {
  const start = s.players[playerId];
  const queue = [[start, []]];
  const seen = new Set([`${start.x},${start.y}`]);
  while (queue.length) {
    const [pos, path] = queue.shift();
    if (same(pos, goal)) return path;
    for (const [dir, d] of Object.entries(directions)) {
      const next = { x: pos.x + d.x, y: pos.y + d.y };
      const key = `${next.x},${next.y}`;
      const blocked = next.x < 0 || next.x >= 9 || next.y < 0 || next.y >= 7 ||
        map(s).walls.some(([x, y]) => x === next.x && y === next.y) ||
        s.groups.some((g) => !g.powered && groupCells(g).some((cell) => same(cell, next))) ||
        s.enemies.some((e) => same(e, next)) ||
        s.players.some((p) => p.id !== playerId && p.hp > 0 && same(p, next));
      if (blocked || seen.has(key)) continue;
      seen.add(key);
      queue.push([next, [...path, dir]]);
    }
  }
  return null;
}

function pusherCell(group, dir) {
  if (group.axis === "x") return { x: group.start + (dir === "right" ? -1 : 2), y: group.lane };
  return { x: group.lane, y: group.start + (dir === "down" ? -1 : 2) };
}

function travelDir(group) {
  const sign = Math.sign(group.target - group.start);
  return group.axis === "x" ? (sign > 0 ? "right" : "left") : (sign > 0 ? "down" : "up");
}

function winRoute(s) {
  start(s);
  for (let commandCount = 0; commandCount < 300 && !["won", "lost"].includes(s.phase); commandCount++) {
    if (s.phase === "intermission") {
      const upgrade = s.scrap >= 3 ? "sight" : s.scrap >= 2 ? "plating" : "skip";
      assert.equal(chooseUpgrade(s, upgrade), true);
      continue;
    }
    const p = s.players[s.active];
    const shot = Object.keys(directions).find((dir) => canFire(s, p.id, dir));
    if (shot) { assert.equal(act(s, { type: "fire", dir: shot }), true); continue; }
    if (s.groups.filter((g) => g.powered).length < map(s).quota) {
      const candidates = s.groups.filter((g) => !g.powered).map((group) => {
        const dir = travelDir(group);
        const path = routeTo(s, p.id, pusherCell(group, dir));
        return { group, dir, path };
      }).filter((item) => item.path !== null).sort((a, b) => a.path.length - b.path.length);
      const goal = candidates[0];
      if (goal && canPush(s, p.id, goal.dir)) { assert.equal(act(s, { type: "push", dir: goal.dir }), true); continue; }
      if (goal?.path.length) { assert.equal(act(s, { type: "move", dir: goal.path[0] }), true); continue; }
    }
    if (s.ammo < 2) { assert.equal(act(s, { type: "reload" }), true); continue; }
    const firingLanes = [];
    for (const enemy of s.enemies) for (const [dir, d] of Object.entries(directions)) {
      for (let range = 1; range <= 4; range++) {
        const goal = { x: enemy.x - d.x * range, y: enemy.y - d.y * range };
        if (goal.x < 0 || goal.x >= 9 || goal.y < 0 || goal.y >= 7) continue;
        const path = routeTo(s, p.id, goal);
        if (path !== null) firingLanes.push({ dir, path, score: path.length + Math.abs(enemy.x - core.x) + Math.abs(enemy.y - core.y) });
      }
    }
    const lane = firingLanes.sort((a, b) => a.score - b.score)[0];
    if (lane?.path.length) { assert.equal(act(s, { type: "move", dir: lane.path[0] }), true); continue; }
    if (lane && canFire(s, p.id, lane.dir)) { assert.equal(act(s, { type: "fire", dir: lane.dir }), true); continue; }
    if (s.ammo < s.ammoMax) { assert.equal(act(s, { type: "reload" }), true); continue; }
    const move = legalMoves(s, p.id)[0];
    if (move) { assert.equal(act(s, { type: "move", dir: move }), true); continue; }
    assert.fail(`no route command at wave ${s.wave + 1}, round ${s.round}`);
  }
  return s;
}

test("the three network fronts increase the powered station quota and unit count", () => {
  const s = create();
  assert.equal(map(s).quota, 1);
  assert.equal(s.groups.length, 2);
  assert.equal(s.enemies.length, 3);
  s.wave = 1;
  assert.equal(map(s).quota, 2);
  s.wave = 2;
  assert.equal(map(s).quota, 3);
});

test("aim changes without spending an order; firing spends one shell and hits the first target only", () => {
  const s = create(); start(s);
  s.players[0].x = 1; s.players[0].y = 3;
  s.groups = [];
  s.enemies = [
    { id: "near", x: 3, y: 3, hp: 1, kind: "skitter" },
    { id: "far", x: 5, y: 3, hp: 1, kind: "skitter" },
  ];
  const before = s.actionsInBeat;
  assert.equal(setAim(s, 0, "right"), true);
  assert.equal(s.actionsInBeat, before);
  assert.equal(canFire(s, 0, "right"), true);
  assert.equal(act(s, { type: "fire", dir: "right" }), true);
  assert.equal(s.ammo, 3);
  assert.deepEqual(s.enemies.map((e) => e.id), ["far"]);
  assert.equal(s.active, 1);
});

test("linked relay cores shift together and docking begins a production line", () => {
  const s = create(); start(s);
  s.players[0].x = 1; s.players[0].y = 1;
  assert.equal(canPush(s, 0, "right"), true);
  assert.equal(act(s, { type: "push", dir: "right" }), true);
  assert.deepEqual(groupCells(s.groups[0]), [{ x: 3, y: 1 }, { x: 4, y: 1 }]);
  s.players[0].x = 2; s.players[0].y = 1;
  s.active = 0;
  assert.equal(canPush(s, 0, "right"), true);
  assert.equal(act(s, { type: "push", dir: "right" }), true);
  assert.equal(s.groups[0].powered, true);
  assert.equal(s.ammo, 6);
  assert.equal(valid(s), true);
});

test("invalid moves and blocked pushes are free; valid orders alternate before the enemy beat", () => {
  const s = create(); start(s);
  const turn = s.active;
  assert.equal(act(s, { type: "move", dir: "diagonal" }), false);
  assert.equal(s.active, turn);
  assert.equal(s.actionsInBeat, 0);
  assert.equal(act(s, { type: "move", dir: "right" }), false); // Blue is facing the linked cores.
  assert.equal(s.actionsInBeat, 0);
  assert.equal(act(s, { type: "move", dir: "down" }), true);
  assert.equal(s.active, 1);
  assert.equal(s.round, 0);
  assert.equal(act(s, { type: "move", dir: "up" }), true);
  assert.equal(s.round, 1);
  assert.equal(s.actionsInBeat, 0);
});

test("the gun relay auto-fires after enemy movement and the shield relay absorbs a breach", () => {
  const s = create(); start(s);
  s.groups[0].powered = true;
  s.groups[0].kind = "arc";
  s.enemies = [{ id: "near-core", x: 4, y: 1, hp: 1, kind: "skitter" }];
  s.players[0].x = 0; s.players[0].y = 0;
  s.players[1].x = 8; s.players[1].y = 6;
  assert.equal(act(s, { type: "move", dir: "down" }), true);
  assert.equal(act(s, { type: "move", dir: "up" }), true);
  assert.equal(s.enemies.length, 0);

  const shield = create(); start(shield);
  shield.groups[1].powered = true;
  shield.groups[1].kind = "shield";
  shield.coreShield = 1;
  shield.enemies = [{ id: "breaker", x: 4, y: 2, hp: 1, kind: "skitter" }];
  shield.players[0].x = 0; shield.players[0].y = 0;
  shield.players[1].x = 8; shield.players[1].y = 6;
  assert.equal(act(shield, { type: "move", dir: "down" }), true);
  assert.equal(act(shield, { type: "move", dir: "up" }), true);
  assert.equal(shield.coreHp, 5);
  assert.equal(shield.coreShield, 0);
});

test("wave interludes let scrap build an ammunition press and increase later production", () => {
  const s = create(); start(s);
  s.phase = "intermission";
  s.wave = 0;
  s.scrap = 3;
  assert.equal(act(s, { type: "reload" }), false);
  assert.equal(s.press, 0);
  assert.equal(chooseUpgrade(s, "press"), true);
  assert.equal(s.wave, 1);
  assert.equal(s.press, 1);
  const ammo = s.ammo;
  s.groups[0].powered = true;
  s.groups[0].kind = "ammo";
  s.phase = "live";
  s.players[0].x = 0; s.players[0].y = 0;
  s.players[1].x = 8; s.players[1].y = 6;
  assert.equal(act(s, { type: "move", dir: "down" }), true);
  assert.equal(act(s, { type: "move", dir: "up" }), true);
  assert.equal(s.ammo, Math.min(s.ammoMax, ammo + 2));
});

test("pause freezes orders and restart restores the first factory state", () => {
  const s = create(); start(s);
  assert.equal(togglePause(s), true);
  assert.equal(act(s, { type: "move", dir: "down" }), false);
  assert.equal(togglePause(s), true);
  s.wave = 2;
  s.coreHp = 1;
  restart(s);
  assert.equal(s.phase, "ready");
  assert.equal(s.wave, 0);
  assert.equal(s.coreHp, 5);
  assert.equal(valid(s), true);
});

test("if the quota is incomplete and no operator has a legal command the network ends as stuck", () => {
  const s = create(); start(s);
  s.players[0].x = 0; s.players[0].y = 0;
  s.players[1].x = 8; s.players[1].y = 6;
  s.groups = [
    { id: "a", axis: "x", lane: 0, start: 1, low: 1, high: 1, target: 1, kind: "ammo", name: "A", powered: false },
    { id: "b", axis: "y", lane: 0, start: 1, low: 1, high: 1, target: 1, kind: "arc", name: "B", powered: false },
    { id: "c", axis: "x", lane: 6, start: 6, low: 6, high: 6, target: 6, kind: "shield", name: "C", powered: false },
    { id: "d", axis: "y", lane: 8, start: 4, low: 4, high: 4, target: 4, kind: "arc", name: "D", powered: false },
  ];
  s.enemies = [];
  s.ammo = 5;
  assert.equal(act(s, { type: "reload" }), true);
  assert.equal(s.phase, "lost");
  assert.equal(s.lostReason, "stuck");
});

test("a deterministic operator route clears all three fronts with a live furnace", () => {
  const s = winRoute(create());
  assert.equal(s.phase, "won");
  assert.equal(s.wave, 2);
  assert.ok(s.coreHp > 0);
  assert.equal(s.enemies.length, 0);
  assert.ok(valid(s));
});
