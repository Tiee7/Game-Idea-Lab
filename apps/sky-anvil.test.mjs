import { test } from "node:test";
import assert from "node:assert/strict";
import { HEROES, ISLANDS, act, chooseUpgrade, create, selectHero, setActive, start, tick, validate } from "./sky-anvil/game.js";

function crew(ids = ["mira", "tor", "yara"]) {
  let state = create();
  for (const id of ids) state = selectHero(state, id);
  return start(state);
}

function key(node) { return `${Math.round(node.x * 10) / 10},${Math.round(node.y * 10) / 10}`; }

test("sky-anvil: drafts three unique operators and starts the real-time expedition", () => {
  let state = create();
  assert.equal(state.phase, "draft");
  state = selectHero(state, "mira");
  assert.equal(selectHero(state, "mira"), state);
  state = selectHero(state, "tor");
  state = selectHero(state, "yara");
  assert.equal(selectHero(state, "nemea"), state);
  state = start(state);
  assert.equal(state.phase, "live");
  assert.equal(state.crew.length, 3);
  assert.equal(state.enemies.length, ISLANDS[0].enemies.length);
  assert.equal(validate(state), true);
  assert.throws(() => selectHero(create(), "unknown"), /Unknown operator/);
});

test("sky-anvil: movement is continuous, sets attack facing, and respects island edges", () => {
  let state = crew();
  const before = state.crew[0].y;
  state = tick(state, { dx: 0, dy: -1 }, 0.08);
  assert.ok(state.crew[0].y < before);
  assert.equal(state.crew[0].facingY, -1);
  const unit = state.crew[0]; unit.x = 6.79; unit.y = 3;
  state = tick(state, { dx: 1, dy: 0 }, 0.08);
  assert.ok(state.crew[0].x <= 6.8);
});

test("sky-anvil: a warned attack can be dodged by leaving its marked landing point", () => {
  let state = crew(["mira", "tor", "nemea"]);
  const unit = state.crew[0]; const enemy = state.enemies[0];
  enemy.windup = 0.48; enemy.targetId = unit.id; enemy.aimX = unit.x; enemy.aimY = unit.y;
  state.warnings = [{ enemyId: enemy.id, unitId: unit.id, cell: { x: unit.x, y: unit.y }, damage: enemy.damage }];
  for (let i = 0; i < 8; i++) state = tick(state, { dx: 1, dy: 0 }, 0.06);
  assert.equal(state.crew[0].hp, state.crew[0].maxHp);
  assert.equal(state.enemies[0].windup, 0);
});

test("sky-anvil: attacks respect direction and cooldown, then deal damage", () => {
  let state = crew(["mira", "tor", "nemea"]);
  const unit = state.crew[0]; const enemy = state.enemies.find((e) => e.kind === "drifter");
  unit.x = enemy.x; unit.y = enemy.y + 0.75; unit.facingX = 0; unit.facingY = -1;
  const before = enemy.hp;
  state = act(state, "attack");
  assert.equal(state.enemies.find((e) => e.id === enemy.id).hp, before - unit.damage);
  assert.equal(act(state, "attack").enemies.find((e) => e.id === enemy.id).hp, before - unit.damage);
  state = tick(state, {}, 0.08);
  assert.equal(validate(state), true);
});

test("sky-anvil: Orin mines faster and returns an extra alloy", () => {
  let orin = crew(["orin", "tor", "mira"]);
  const node = ISLANDS[0].nodes[0]; const unit = orin.crew[0]; unit.x = node.x; unit.y = node.y;
  for (let i = 0; i < 9; i++) orin = tick(orin, { mine: true }, 0.08);
  assert.equal(orin.mined.length, 1);
  assert.equal(orin.alloy, 2);
  let other = crew(["mira", "tor", "yara"]);
  other.crew[0].x = node.x; other.crew[0].y = node.y;
  for (let i = 0; i < 9; i++) other = tick(other, { mine: true }, 0.08);
  assert.equal(other.mined.length, 0);
  for (let i = 9; i < 16; i++) other = tick(other, { mine: true }, 0.08);
  assert.equal(other.mined.length, 1);
  assert.equal(other.alloy, 1);
});

test("sky-anvil: Tor blocks a warned strike and Nemea restores nearby crew", () => {
  let state = crew(["tor", "mira", "nemea"]);
  const tor = state.crew[0]; const enemy = state.enemies[0];
  enemy.windup = 0.04; enemy.targetId = tor.id; enemy.aimX = tor.x; enemy.aimY = tor.y;
  state = act(state, "guard");
  state = tick(state, {}, 0.06);
  assert.equal(state.crew[0].hp, state.crew[0].maxHp);
  state = setActive(state, "nemea");
  const patient = state.crew.find((u) => u.id === "mira"); patient.hp = 1;
  state = act(state, "heal");
  assert.equal(state.crew.find((u) => u.id === "mira").hp, 3);
});

test("sky-anvil: extraction requires both crystals and a cleared island, then upgrades unlock the next island", () => {
  let state = crew();
  state.enemies = [];
  state.crew[0].x = ISLANDS[0].exit.x; state.crew[0].y = ISLANDS[0].exit.y;
  const blocked = act(state, "extract");
  assert.equal(blocked.phase, "live");
  assert.match(blocked.message, /先采完两处晶脉/);
  state.mined = ISLANDS[0].nodes.map((node) => ({ id: key(node) }));
  state = act(state, "extract");
  assert.equal(state.phase, "upgrade");
  const maxHp = state.crew[0].maxHp;
  state = chooseUpgrade(state, "plating");
  assert.equal(state.phase, "live");
  assert.equal(state.island, 1);
  assert.equal(state.crew[0].maxHp, maxHp + 1);
  assert.equal(state.enemies.length, ISLANDS[1].enemies.length);
  assert.equal(chooseUpgrade(state, "foundry"), state);
});

test("sky-anvil: the final island can be extracted after collecting and clearing", () => {
  let state = crew();
  state.island = 2; state.enemies = []; state.mined = ISLANDS[2].nodes.map((node) => ({ id: key(node) }));
  state.crew[0].x = ISLANDS[2].exit.x; state.crew[0].y = ISLANDS[2].exit.y;
  state = act(state, "extract");
  assert.equal(state.phase, "won");
  assert.match(state.message, /三座浮岛撤离成功/);
  assert.equal(validate(state), true);
});
