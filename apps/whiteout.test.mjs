import test from "node:test";
import assert from "node:assert/strict";
import { act, canFire, canSee, create, maxRounds, neighbors, safeLoad, scan, start, togglePause, validState } from "./whiteout/game.js";

test("the four shutter gates divide the furnace and only the lit seam is traversable", () => {
  const s = create(); start(s, true);
  assert.equal(s.gate, 0);
  assert.deepEqual(neighbors(s, { x: 2, y: 3 }).filter((p) => p.x === 3 && p.y === 3), [{ x: 3, y: 3 }]);
  assert.equal(neighbors(s, { x: 6, y: 3 }).some((p) => p.x === 5 && p.y === 3), false);
  assert.equal(neighbors(s, { x: 4, y: 4 }).length, 4);
  assert.equal(neighbors(s, { x: 3, y: 2 }).some((p) => p.x === 4), false);
  s.gate = 3;
  assert.equal(neighbors(s, { x: 2, y: 5 }).some((p) => p.x === 3 && p.y === 5), true);
  assert.equal(validState(s), true);
});

test("a free scan exposes the other sectors without advancing the active order", () => {
  const s = create(); start(s, true);
  assert.equal(canSee(s, 0, 1), false);
  assert.equal(scan(s, 0), true);
  assert.equal(canSee(s, 0, 1), true);
  assert.equal(scan(s, 0), false);
  assert.equal(s.active, 0);
  assert.equal(s.round, 1);
  assert.equal(s.crews[0].scanUsed, true);
});

test("shots require ammunition, a straight three-cell lane and cannot cross sector walls", () => {
  const s = create(); start(s, true);
  Object.assign(s.crews[0], { x: 2, y: 2 });
  Object.assign(s.crews[1], { x: 2, y: 4 });
  assert.equal(canFire(s, 0, 1), false);
  s.gate = 3;
  assert.equal(canFire(s, 0, 1), false); // Ramps are diagonal; a pulse cannot pass through the closed sector wall.
  s.gate = 0;
  s.crews[0].x = 2; s.crews[0].y = 3;
  s.crews[1].x = 3; s.crews[1].y = 3;
  assert.equal(canFire(s, 0, 1), true);
  s.crews[1].x = 5; s.crews[1].y = 3;
  assert.equal(canFire(s, 0, 1), false);
  assert.equal(scan(s, 0), true);
  assert.equal(canFire(s, 0, 1), true);
  s.crews[1].x = 3; s.crews[1].y = 3;
  assert.equal(act(s, 0, { type: "fire", id: 1 }), true);
  assert.equal(s.crews[1].hp, 2);
  assert.equal(s.crews[0].ammo, 5);
});

test("a closed gate blocks shots and intervening crews block the firing lane", () => {
  const s = create(); start(s, true);
  Object.assign(s.crews[0], { x: 2, y: 3 });
  Object.assign(s.crews[1], { x: 3, y: 3 });
  s.gate = 3;
  assert.equal(canFire(s, 0, 1), false);
  s.gate = 0;
  assert.equal(canFire(s, 0, 1), true);
  Object.assign(s.crews[0], { x: 1, y: 1 });
  Object.assign(s.crews[1], { x: 1, y: 3 });
  Object.assign(s.crews[2], { x: 1, y: 2 });
  assert.equal(canFire(s, 0, 1), false);
  s.crews[2].alive = false;
  assert.equal(canFire(s, 0, 1), true);
});

test("moving onto a cache automatically restores ammunition or adds one shield", () => {
  const s = create(); start(s, true);
  Object.assign(s.crews[0], { x: 1, y: 2, ammo: 1 });
  assert.equal(act(s, 0, { type: "move", x: 2, y: 2 }), true);
  assert.equal(s.crews[0].ammo, 4);
  assert.equal(s.supplies[0].taken, true);
  const armor = create(); start(armor, true); armor.gate = 1;
  Object.assign(armor.crews[0], { x: 5, y: 2, shield: 0 });
  assert.equal(act(armor, 0, { type: "move", x: 6, y: 2 }), true);
  assert.equal(armor.crews[0].shield, 1);
  assert.equal(armor.supplies[1].taken, true);
  assert.equal(validState(s), true);
  assert.equal(validState(armor), true);
});

test("the boundary is announced for a full round before shrinking, and the gate rotates", () => {
  const s = create(); start(s, true);
  s.crews[0].x = 0; s.crews[0].y = 0;
  s.crews[0].ammo = 0;
  s.crews[2].alive = false; s.crews[3].alive = false;
  assert.equal(act(s, 0, { type: "reload" }), true);
  assert.equal(s.active, 1);
  assert.equal(act(s, 1, { type: "brace" }), true);
  assert.equal(s.round, 2);
  assert.equal(s.radius, 4);
  assert.equal(s.warningRadius, 3);
  assert.equal(s.gate, 1); // The next sector door is active for the newly opened round.
  assert.equal(act(s, 1, { type: "brace" }), true);
  assert.equal(s.active, 0);
  assert.equal(act(s, 0, { type: "reload" }), true);
  assert.equal(s.round, 3);
  assert.equal(s.radius, 3);
  assert.equal(s.warningRadius, null);
  assert.equal(s.gate, 2);
  assert.equal(s.crews[0].hp, 2); // Still at the outer edge when the warning resolves.
  assert.equal(validState(s), true);
});

test("the late white-noise pulse keeps the hearth three-by-three and damages only the outer grid", () => {
  const s = create(); start(s, true);
  s.round = 7; s.radius = 1; s.wave = 3;
  s.crews[0].x = 2; s.crews[0].y = 3;
  s.crews[1].x = 4; s.crews[1].y = 4;
  s.crews[2].alive = false; s.crews[3].alive = false;
  assert.equal(act(s, 0, { type: "hold" }), true);
  assert.equal(act(s, 1, { type: "hold" }), true);
  assert.equal(s.radius, 1);
  assert.equal(s.crews[0].hp, 2);
  assert.equal(s.crews[1].hp, 3);
  assert.equal(s.round, 8);
  assert.equal(validState(s), true);
});

test("turns rotate, remote input is split between players, and pause freezes actions", () => {
  const s = create(); start(s, true);
  assert.equal(togglePause(s), true);
  assert.equal(act(s, 0, { type: "brace" }), false);
  assert.equal(togglePause(s), true);
  assert.equal(act(s, 0, { type: "brace" }), true);
  assert.equal(s.active, 1);
  assert.equal(s.crews[1].bot, false);
  assert.equal(act(s, 1, { type: "brace" }), true);
  assert.equal(s.active, 1); // The second round starts with the next squad in the rotated order.
  assert.equal(s.round, 2);
  assert.equal(validState(s), true);
});

test("the last survivor wins immediately and an exhausted round uses the published tiebreak", () => {
  const s = create(); start(s, true);
  s.crews[0].x = 1; s.crews[0].y = 1;
  s.crews[1].x = 1; s.crews[1].y = 2; s.crews[1].hp = 1;
  s.crews[2].alive = false; s.crews[3].alive = false;
  assert.equal(act(s, 0, { type: "fire", id: 1 }), true);
  assert.equal(s.phase, "won");
  assert.equal(s.winnerId, 0);
  assert.equal(validState(s), true);

  const tie = create(); start(tie, true); tie.round = maxRounds;
  assert.equal(act(tie, 0, { type: "brace" }), true);
  assert.equal(act(tie, 1, { type: "brace" }), true);
  assert.equal(tie.phase, "won");
  assert.equal(tie.winnerId, 0);
  assert.equal(tie.round, maxRounds);
  assert.equal(validState(tie), true);
});

test("a fixed 14-round survival route wins by bracing, using the inner chamber and holding the final ring", () => {
  const s = create(); start(s);
  const route = [
    { type: "move", x: 3, y: 3 }, { type: "brace" }, { type: "move", x: 4, y: 3 }, { type: "move", x: 4, y: 4 },
    { type: "brace" }, { type: "brace" }, { type: "brace" }, { type: "move", x: 3, y: 4 },
    { type: "hold" }, { type: "hold" }, { type: "hold" }, { type: "move", x: 4, y: 4 },
    { type: "hold" }, { type: "hold" },
  ];
  for (const command of route) {
    assert.equal(s.phase, "live");
    assert.equal(s.active, 0);
    assert.equal(scan(s, 0), true);
    assert.equal(act(s, 0, command), true, JSON.stringify(command));
    assert.equal(validState(s), true);
  }
  assert.equal(s.phase, "won");
  assert.equal(s.winnerId, 0);
  assert.equal(s.round, 14);
});

test("reload spends a turn, invalid moves do not, and corrupt saves are rejected", () => {
  const s = create(); start(s, true);
  assert.equal(act(s, 0, { type: "move", x: 2, y: 0 }), false);
  assert.equal(s.round, 1);
  s.crews[0].ammo = 2;
  assert.equal(act(s, 0, { type: "reload" }), true);
  assert.equal(s.crews[0].ammo, 5);
  assert.equal(s.active, 1);
  assert.ok(safeLoad(JSON.stringify(s)));
  const invalid = structuredClone(s); invalid.crews[0].ammo = 8;
  assert.equal(safeLoad(JSON.stringify(invalid)), null);
  assert.equal(safeLoad("{"), null);
});
