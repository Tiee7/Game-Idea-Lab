import test from "node:test";
import assert from "node:assert/strict";
import {
  arena,
  canFlip,
  canRepair,
  chooseUpgrade,
  create,
  enemyPath,
  hasAnyAction,
  legalMoves,
  order,
  safeLoad,
  start,
  validState,
} from "./twinward/game.js";

test("twinward: every authored wave has a readable route to the protected core", () => {
  const s = create();
  start(s);
  for (const e of s.enemies) assert.ok(enemyPath(s, e.id).length > 1);
  assert.equal(s.coreHp, 6);
  assert.equal(s.phase, "live");
});

test("twinward: two pilots alternate before each enemy phase advances", () => {
  const s = create();
  start(s);
  const before = s.enemies.map((e) => e.pos);
  assert.equal(order(s, legalMoves(s, 0)[0]), true);
  assert.equal(s.turn, 1);
  assert.equal(s.actions, 1);
  assert.deepEqual(s.enemies.map((e) => e.pos), before);
  assert.equal(order(s, legalMoves(s, 1)[0]), true);
  assert.equal(s.turn, 0);
  assert.equal(s.actions, 0);
  assert.equal(s.round, 1);
  assert.ok(s.enemies.some((e, i) => e.pos !== before[i]));
});

test("twinward: a move cannot teleport through a closed linked gate", () => {
  const s = create();
  start(s);
  s.pilots[0].pos = 9;
  s.charge = 2;
  assert.ok(legalMoves(s, 0).some((m) => m.via === 10 && m.to === 38));
  assert.equal(order(s, { type: "flip", pilot: 0 }), true);
  assert.equal(s.gate, "moon");
  assert.equal(s.charge, 1);
  assert.equal(legalMoves(s, 1).some((m) => m.via === 10), false);
  assert.equal(arena(s).walls.includes(16), true);
});

test("twinward: a drag order can strike a heavy shade without moving into its tile", () => {
  const s = create();
  start(s);
  s.pilots[0].pos = 2;
  s.pilots[1].pos = 45;
  s.enemies = [{ id: "heavy", type: "warden", pos: 3, hp: 2, max: 2 }];
  const attack = legalMoves(s, 0).find((m) => m.type === "strike");
  assert.ok(attack);
  assert.equal(order(s, attack), true);
  assert.equal(s.enemies[0].hp, 1);
  assert.equal(s.pilots[0].pos, 2);
  assert.equal(s.score, 15);
});

test("twinward: a perfect beat rewards command economy without punishing late input", () => {
  const s = create();
  start(s);
  const move = legalMoves(s, 0)[0];
  assert.equal(order(s, move, true), true);
  assert.equal(s.charge, 3);
  assert.equal(s.score, 20);
  assert.match(s.lastOrder, /节拍命中/);
  assert.equal(order(s, legalMoves(s, 1)[0], false), true);
  assert.equal(s.lastOrder, "命令已执行");
});

test("twinward: forge positions produce capped charge after both alternating orders", () => {
  const s = create();
  start(s);
  s.charge = 0;
  s.pilots[0].pos = 7;
  s.pilots[1].pos = 13;
  assert.equal(order(s, legalMoves(s, 0).find((m) => m.to === 8)), true);
  assert.equal(order(s, legalMoves(s, 1).find((m) => m.to === 12)), true);
  assert.equal(s.charge, 2);
  s.charge = 5;
  s.round = 1;
  s.actions = 0;
  s.turn = 0;
  assert.equal(order(s, legalMoves(s, 0)[0]), true);
  assert.equal(order(s, { type: "flip", pilot: 1 }), true);
  assert.equal(s.charge, 5);
});

test("twinward: repair spends two charge and restores only one core segment", () => {
  const s = create();
  start(s);
  s.coreHp = 3;
  s.charge = 4;
  assert.equal(order(s, { type: "repair", pilot: 0 }), true);
  assert.equal(s.coreHp, 4);
  assert.equal(s.charge, 2);
  assert.equal(order(s, { type: "repair", pilot: 1 }), true);
  assert.equal(s.coreHp, 5);
});

test("twinward: an enemy at the core can end the campaign", () => {
  const s = create();
  start(s);
  s.coreHp = 1;
  s.enemies = [{ id: "breach", type: "wisp", pos: 25, hp: 1, max: 1 }];
  s.turn = 0;
  s.actions = 1;
  const move = legalMoves(s, 0)[0];
  assert.equal(order(s, move), true);
  assert.equal(s.phase, "lost");
  assert.equal(s.reason, "core");
  assert.equal(s.coreHp, 0);
  assert.equal(s.enemies.length, 0);
});

test("twinward: each enemy breach damages the core only once", () => {
  const s = create();
  start(s);
  s.chapter = 2;
  s.wave = 1;
  s.coreHp = 2;
  s.enemies = [{ id: "breach", type: "wisp", pos: 25, hp: 1, max: 1 }];
  s.actions = 1;
  const move = legalMoves(s, 0)[0];
  assert.equal(order(s, move), true);
  assert.equal(s.coreHp, 1);
  assert.deepEqual(s.enemies, []);
  assert.equal(s.phase, "won");
});

test("twinward: exhausted pilots with no charge have no legal order", () => {
  const s = create();
  start(s);
  s.charge = 0;
  s.coreHp = s.coreMax;
  s.pilots[0].pos = 0;
  s.pilots[1].pos = 6;
  const terrain = arena(s);
  const originalWalls = terrain.walls.slice();
  try {
    terrain.walls.push(...Array.from({ length: 49 }, (_, i) => i).filter((i) => ![0, 6, 24].includes(i)));
    assert.deepEqual(legalMoves(s, 0), []);
    assert.deepEqual(legalMoves(s, 1), []);
    assert.equal(hasAnyAction(s), false);
  } finally {
    terrain.walls.splice(0, terrain.walls.length, ...originalWalls);
  }
});

test("twinward: chapter interludes persist an upgrade and the final wave wins", () => {
  const s = create();
  start(s);
  s.phase = "interlude";
  assert.equal(chooseUpgrade(s, "fortify"), true);
  assert.equal(s.chapter, 1);
  assert.equal(s.coreMax, 7);
  assert.equal(s.phase, "live");
  s.chapter = 2;
  s.wave = 1;
  s.enemies = [];
  s.actions = 0;
  s.turn = 0;
  s.charge = 3;
  assert.equal(order(s, { type: "flip", pilot: 0 }), true);
  assert.equal(order(s, { type: "flip", pilot: 1 }), true);
  assert.equal(s.phase, "won");
  assert.ok(s.score >= s.coreHp * 35);
});

test("twinward: a focused defense can clear the full six-wave campaign", () => {
  const distance = (a, b) => Math.abs(a % 7 - b % 7) + Math.abs(Math.floor(a / 7) - Math.floor(b / 7));
  for (const seed of [1, 53, 300]) {
    const s = create(seed);
    start(s);
    let actions = 0;
    while (s.phase === "live" || s.phase === "interlude") {
      assert.ok(actions++ < 120, `campaign stalled at chapter ${s.chapter}, round ${s.round}`);
      if (s.phase === "interlude") {
        assert.equal(chooseUpgrade(s, "edge"), true);
        continue;
      }
      const moves = legalMoves(s, s.turn);
      let command = moves.filter((move) => move.type === "strike").sort((a, b) =>
        distance(s.enemies.find((enemy) => enemy.id === a.enemy).pos, 24) -
        distance(s.enemies.find((enemy) => enemy.id === b.enemy).pos, 24))[0];
      if (!command && moves.length) {
        const target = s.enemies.slice().sort((a, b) => distance(a.pos, 24) - distance(b.pos, 24))[0]?.pos ?? 24;
        const cost = (move) => Math.min(...s.enemies.map((enemy) => distance(move.to, enemy.pos))) +
          distance(move.to, target) * 0.2 - (arena(s).forge.includes(move.to) ? 0.15 : 0);
        command = moves.sort((a, b) => cost(a) - cost(b))[0];
      }
      if (!command && canRepair(s) && s.coreHp <= 3) command = { type: "repair", pilot: s.turn };
      if (!command && canFlip(s)) command = { type: "flip", pilot: s.turn };
      if (!command && canRepair(s)) command = { type: "repair", pilot: s.turn };
      assert.ok(command, `no defense action at chapter ${s.chapter}, round ${s.round}`);
      assert.equal(order(s, command, true), true);
    }
    assert.equal(s.phase, "won", `seed ${seed} ended ${s.phase}: ${s.message}`);
    assert.ok(s.coreHp > 0);
  }
});

test("twinward: save validation rejects invalid remote or stored state", () => {
  const s = create();
  assert.equal(validState(s), true);
  assert.equal(safeLoad(JSON.stringify(s)).phase, "ready");
  assert.equal(safeLoad("{bad"), null);
  assert.equal(safeLoad(JSON.stringify({ ...s, turn: 8 })), null);
});
