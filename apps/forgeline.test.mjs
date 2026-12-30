import test from "node:test";
import assert from "node:assert/strict";
import { act, advance, create, safeLoad, start, togglePause, validState } from "./forgeline/game.js";

const live = () => { const s = create(); assert.equal(start(s), true); return s; };

test("forgeline: the two heroes alternate and a full pair of actions advances warned enemies", () => {
  const s = live();
  s.enemies = [{ id: 9, kind: "raider", x: 2, y: 1, hp: 2, maxHp: 2, windup: false }];
  assert.equal(act(s, { type: "fire", id: 9 }), true);
  assert.equal(s.active, 1);
  assert.equal(s.enemies[0].hp, 1);
  assert.equal(s.budget, 4);
  assert.equal(act(s, { type: "brace" }), true);
  assert.equal(s.active, 0);
  assert.equal(s.budget, 3);
  assert.equal(s.guard, 1);
  assert.equal(s.enemies[0].windup, true);
  assert.equal(s.core, 4);
});

test("forgeline: marking lets the second hero finish an armored target", () => {
  const s = live();
  s.enemies = [{ id: 17, kind: "bulwark", x: 1, y: 3, hp: 2, maxHp: 2, windup: false }];
  assert.equal(act(s, { type: "mark", id: 17 }), true);
  assert.equal(s.markedId, 17);
  assert.equal(s.active, 1);
  assert.equal(act(s, { type: "fire", id: 17 }), true);
  assert.equal(s.enemies.length, 0);
  assert.equal(s.markedId, null);
  assert.equal(s.phase, "clear");
});

test("forgeline: wall hero leaps over a unit, damages it, and occupies the far rail node", () => {
  const s = live();
  s.active = 1;
  s.enemies = [{ id: 22, kind: "bulwark", x: 1, y: 2, hp: 2, maxHp: 2, windup: false }];
  assert.equal(act(s, { type: "leap", x: 2, y: 2 }), true);
  assert.deepEqual([s.heroes[1].x, s.heroes[1].y], [2, 2]);
  assert.equal(s.enemies.length, 0);
  assert.equal(s.kills, 1);
  assert.equal(s.phase, "clear");
});

test("forgeline: the visible molten rail is a fatal landing, while an invalid ordinary step costs nothing", () => {
  const s = live();
  assert.equal(act(s, { type: "move", x: 2, y: 1 }), false);
  assert.equal(s.actions, 0);
  s.active = 1;
  assert.equal(act(s, { type: "move", x: 1, y: 2 }), false);
  assert.equal(s.phase, "lost");
  assert.equal(s.actions, 0);
});

test("forgeline: an exhausted round budget ends the front if enemies remain", () => {
  const s = live();
  s.budget = 1;
  s.enemies = [{ id: 23, kind: "raider", x: 3, y: 3, hp: 1, maxHp: 1, windup: false }];
  assert.equal(act(s, { type: "move", x: 0, y: 0 }), true);
  assert.equal(act(s, { type: "brace" }), true);
  assert.equal(s.budget, 0);
  assert.equal(s.phase, "lost");
});

test("forgeline: a final enemy impact defeats the team even as that unit leaves the board", () => {
  const s = live();
  s.core = 1;
  s.active = 1;
  s.heroes[1].x = 1;
  s.heroes[1].y = 0;
  s.enemies = [{ id: 29, kind: "raider", x: 2, y: 1, hp: 2, maxHp: 2, windup: true }];
  assert.equal(act(s, { type: "fire", id: 29 }), true);
  assert.equal(s.core, 0);
  assert.equal(s.enemies.length, 0);
  assert.equal(s.phase, "lost");
});

test("forgeline: clearing expands the rail network and offers repair or a stored pulse", () => {
  const s = live();
  s.enemies = [{ id: 31, kind: "drone", x: s.heroes[0].x, y: s.heroes[0].y, hp: 1, maxHp: 1, windup: false }];
  assert.equal(act(s, { type: "fire", id: 31 }), true);
  assert.equal(s.phase, "clear");
  assert.equal(advance(s, "capacitor"), true);
  assert.equal(s.sector, 1);
  assert.equal(s.width, 5);
  assert.equal(s.burst, 1);
  s.enemies = [{ id: 41, kind: "drone", x: s.heroes[0].x, y: s.heroes[0].y, hp: 1, maxHp: 1, windup: false }];
  assert.equal(act(s, { type: "fire", id: 41 }), true);
  assert.equal(s.phase, "clear");
  s.core = 2;
  assert.equal(advance(s, "repair"), true);
  assert.equal(s.core, 3);
  assert.equal(s.sector, 2);
  assert.equal(s.width, 6);
});

test("forgeline: the third cleared front wins and pause/retry restore valid states", () => {
  const s = live();
  for (let sector = 0; sector < 3; sector++) {
    s.active = 0;
    s.enemies = [{ id: 50 + sector, kind: "drone", x: s.heroes[0].x, y: s.heroes[0].y, hp: 1, maxHp: 1, windup: false }];
    assert.equal(act(s, { type: "fire", id: 50 + sector }), true);
    if (sector < 2) assert.equal(advance(s, "capacitor"), true);
  }
  assert.equal(s.phase, "won");
  assert.equal(s.sector, 2);
  assert.equal(togglePause(s), false);
  assert.equal(validState(s), true);
  assert.equal(safeLoad(JSON.stringify(s))?.phase, "won");
  assert.equal(safeLoad("not-json"), null);
  s.width = 88;
  assert.equal(validState(s), false);
});

test("forgeline: a reproducible three-front route wins with one core point remaining", () => {
  const s = live();
  const route = [
    { type: "fire", id: 1 }, { type: "brace" },
    { type: "fire", id: 2 }, { type: "fire", id: 2 }, { type: "fire", id: 3 },
    { type: "advance", choice: "capacitor" },
    { type: "move", x: 1, y: 2 }, { type: "brace" },
    { type: "fire", id: 101 }, { type: "fire", id: 104 }, { type: "fire", id: 103 },
    { type: "advance", choice: "capacitor" },
    { type: "move", x: 1, y: 2 }, { type: "move", x: 1, y: 3 },
    { type: "fire", id: 202 }, { type: "move", x: 1, y: 4 },
    { type: "fire", id: 201 }, { type: "fire", id: 203 },
  ];
  for (const command of route) {
    if (command.type === "advance") assert.equal(advance(s, command.choice), true, command.choice);
    else assert.equal(act(s, command), true, JSON.stringify(command));
  }
  assert.equal(s.phase, "won");
  assert.equal(s.kills, 12);
  assert.equal(s.core, 2);
});

test("forgeline: pause freezes commands until resumed", () => {
  const s = live();
  assert.equal(togglePause(s), true);
  assert.equal(act(s, { type: "move", x: 0, y: 0 }), false);
  assert.equal(s.actions, 0);
  assert.equal(togglePause(s), true);
  assert.equal(s.phase, "live");
});
