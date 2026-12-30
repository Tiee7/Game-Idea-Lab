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

test("sky-anvil: holding attack repeats swings at the operator's cooldown", () => {
  let state = crew(["mira", "tor", "nemea"]);
  const target = state.enemies.find((enemy) => enemy.kind === "drifter");
  state.enemies = [target]; target.x = 3; target.y = 2;
  const unit = state.crew[0]; unit.x = 2; unit.y = 2; unit.facingX = 1; unit.facingY = 0;
  state.crew[1].x = 0.3; state.crew[1].y = 6.5;
  state.crew[2].x = 6.5; state.crew[2].y = 6.5;
  for (let i = 0; i < 12; i++) state = tick(state, { attack: true }, 0.08);
  assert.equal(state.enemies[0].hp, target.maxHp - 2);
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

test("sky-anvil: a deterministic three-island route survives, upgrades, and extracts the core", () => {
  let state = crew(["yara", "nemea", "tor"]);
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const cellKey = (p) => `${Math.round(p.x * 10) / 10},${Math.round(p.y * 10) / 10}`;
  const clearRay = (a, b) => {
    const rocks = ISLANDS[state.island].rocks; const steps = Math.ceil(distance(a, b) * 6);
    for (let i = 1; i < steps; i++) {
      const t = i / steps; const x = a.x + (b.x - a.x) * t; const y = a.y + (b.y - a.y) * t;
      if (rocks.some((rock) => Math.hypot(x - rock.x, y - rock.y) < 0.42)) return false;
    }
    return true;
  };
  const routeInput = (unit, goal) => {
    const rocks = ISLANDS[state.island].rocks;
    const cells = [];
    for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) {
      const cell = { x: x + 0.5, y: y + 0.5 };
      if (!rocks.some((rock) => distance(cell, rock) < 0.62)) cells.push(cell);
    }
    const startCell = cells.toSorted((a, b) => distance(a, unit) - distance(b, unit))[0];
    const queue = [startCell]; const parent = new Map([[cellKey(startCell), null]]); let destination = null;
    while (queue.length) {
      const cell = queue.shift();
      if (goal(cell)) { destination = cell; break; }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const neighbor = { x: cell.x + dx, y: cell.y + dy }; const id = cellKey(neighbor);
        if (!cells.some((item) => cellKey(item) === id) || parent.has(id)) continue;
        parent.set(id, cell); queue.push(neighbor);
      }
    }
    if (!destination) return { dx: 0, dy: 0 };
    while (parent.get(cellKey(destination)) && cellKey(parent.get(cellKey(destination))) !== cellKey(startCell))
      destination = parent.get(cellKey(destination));
    const dx = destination.x - unit.x; const dy = destination.y - unit.y; const length = Math.hypot(dx, dy) || 1;
    return { dx: dx / length, dy: dy / length };
  };

  for (let frame = 0; frame < 1400 && state.phase !== "won" && state.phase !== "lost"; frame++) {
    if (state.phase === "upgrade") {
      state = chooseUpgrade(state, state.island === 0 ? "plating" : "foundry");
      continue;
    }
    let unit = state.crew.find((hero) => hero.id === state.activeId && hero.hp > 0);
    if (!unit) { state = tick(state, {}, 0.05); continue; }
    const medic = state.crew.find((hero) => hero.id === "nemea" && hero.hp > 0);
    const patient = state.crew.find((hero) => hero.hp > 0 && hero.hp < hero.maxHp && medic && distance(medic, hero) <= 2.5);
    if (unit.id !== "nemea" && patient && medic.healCd <= 0) { state = setActive(state, "nemea"); unit = state.crew.find((hero) => hero.id === "nemea"); }
    let input = { dx: 0, dy: 0, mine: false, attack: false }; let action = null;
    const warning = state.warnings.find((item) => item.unitId === unit.id);
    if (warning) {
      let dx = unit.x - warning.cell.x; let dy = unit.y - warning.cell.y; let length = Math.hypot(dx, dy);
      if (length < 0.01) { dx = 1; dy = 0; length = 1; }
      input.dx = dx / length; input.dy = dy / length;
      if (unit.dashCd <= 0 && distance(unit, warning.cell) < 1.15) action = "dash";
    } else if (unit.id === "nemea" && patient && unit.healCd <= 0) action = "heal";
    else if (state.enemies.length) {
      const enemy = state.enemies.toSorted((a, b) => distance(unit, a) - distance(unit, b))[0];
      if (distance(unit, enemy) <= unit.range && clearRay(unit, enemy)) {
        const length = distance(unit, enemy) || 1; unit.facingX = (enemy.x - unit.x) / length; unit.facingY = (enemy.y - unit.y) / length; input.attack = true;
      } else Object.assign(input, routeInput(unit, (cell) => distance(cell, enemy) <= Math.max(0.4, unit.range - 0.25) && clearRay(cell, enemy)));
    } else {
      const node = ISLANDS[state.island].nodes.find((item) => !state.mined.some((entry) => entry.id === cellKey(item)));
      if (node) {
        if (distance(unit, node) <= 0.8) input.mine = true;
        else Object.assign(input, routeInput(unit, (cell) => distance(cell, node) <= 0.8));
      } else {
        const exit = ISLANDS[state.island].exit;
        if (distance(unit, exit) <= 0.82) action = "extract";
        else Object.assign(input, routeInput(unit, (cell) => distance(cell, exit) <= 0.75));
      }
    }
    if (action) { const next = act(state, action); if (next !== state) state = next; }
    state = tick(state, input, 0.05);
  }
  assert.equal(state.phase, "won");
  assert.equal(state.island, 2);
  assert.ok(state.kills >= 12);
  assert.ok(state.score > 5000);
  assert.equal(validate(state), true);
});
