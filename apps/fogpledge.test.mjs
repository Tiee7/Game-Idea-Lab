import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BUILDS, HEROES, WAVES, canPlace, chooseBuild, create, deploy, placeBuild,
  removeHero, selectHero, start, step, validate,
} from "./fogpledge/game.js";

const liveRun = (heroes = ["rune", "lysa"]) => {
  let state = create();
  for (const id of heroes) state = selectHero(state, id);
  return start(state);
};

test("fogpledge: campaign starts with a two-companion draft and requires a complete party", () => {
  const state = create();
  assert.equal(state.phase, "draft");
  assert.equal(start(state), state);
  assert.equal(state.core, 10);
  assert.equal(HEROES.length, 5);
  assert.equal(WAVES.length, 3);
});

test("fogpledge: companions are unique and a player can reconsider the draft", () => {
  let state = selectHero(create(), "rune");
  assert.equal(selectHero(state, "rune").party.length, 1);
  state = selectHero(state, "lysa");
  state = selectHero(state, "kael");
  assert.equal(state.party.length, 2);
  state = removeHero(state, "rune");
  assert.deepEqual(state.party.map((hero) => hero.id), ["lysa"]);
  assert.throws(() => selectHero(state, "unknown"), /Unknown companion/);
});

test("fogpledge: deploying launches the opening wave with two distinct defenders", () => {
  const state = start(liveRun());
  assert.equal(state.phase, "live");
  assert.deepEqual(state.party.map((hero) => hero.id), ["rune", "lysa"]);
  assert.equal(state.wave, 0);
});

test("fogpledge: player attack faces the last commanded direction and hits along three tiles", () => {
  const state = liveRun();
  state.party.forEach((hero, index) => { hero.x = index ? 8 : 0; hero.y = index ? 8 : 0; });
  state.player.x = 4; state.player.y = 3; state.player.facing = "up";
  state.enemies = [{ id: "test", kind: "raider", x: 4, y: 2, hp: 3, maxHp: 3, speed: 8, damage: 1, score: 100, moveCd: 99, windup: 0 }];
  const next = step(state, { attack: true });
  assert.equal(next.enemies[0].hp, 1);
  assert.equal(next.player.attackCd, 7);
});

test("fogpledge: enemy attack is telegraphed before it harms the core", () => {
  const state = liveRun(["lysa", "kael"]);
  state.party.forEach((hero, index) => { hero.x = index ? 8 : 0; hero.y = index ? 8 : 0; });
  state.enemies = [{ id: "test", kind: "raider", x: 4, y: 3, hp: 1, maxHp: 1, speed: 8, damage: 1, score: 100, moveCd: 8, windup: 0 }];
  let next = step(state);
  assert.equal(next.enemies[0].windup, 6);
  assert.equal(next.core, 10);
  for (let i = 0; i < 5; i++) next = step(next);
  assert.equal(next.core, 10);
  next = step(next);
  assert.equal(next.core, 9);
});

test("fogpledge: Rune Guard reduces one core impact per wave", () => {
  const state = liveRun(["rune", "kael"]);
  state.party.forEach((hero, index) => { hero.x = index ? 8 : 0; hero.y = index ? 8 : 0; });
  state.enemies = [{ id: "test", kind: "sapper", x: 4, y: 3, hp: 2, maxHp: 2, speed: 8, damage: 2, score: 160, moveCd: 8, windup: 1 }];
  const next = step(state);
  assert.equal(next.core, 9);
  assert.equal(next.sentinelUsed, true);
});

test("fogpledge: Lysa punishes a charging enemy with her unique extra damage", () => {
  const state = liveRun(["lysa", "morrow"]);
  state.party[1].x = 0; state.party[1].y = 8;
  state.enemies = [{ id: "test", kind: "raider", x: 4, y: 3, hp: 3, maxHp: 3, speed: 8, damage: 1, score: 100, moveCd: 8, windup: 4 }];
  const next = step(state);
  assert.equal(next.enemies[0].hp, 1);
});

test("fogpledge: Morrow repairs the core on his 24-second cadence", () => {
  const state = liveRun(["morrow", "lysa"]);
  state.core = 9; state.party[0].healTimer = 239;
  const next = step(state);
  assert.equal(next.core, 10);
  assert.equal(next.party[0].healTimer, 0);
});

test("fogpledge: a clear wave opens a three-choice construction phase", () => {
  const state = liveRun();
  state.spawnIndex = WAVES[0].count;
  const next = step(state);
  assert.equal(next.phase, "buildPick");
  assert.deepEqual(next.options, BUILDS.map((item) => item.id));
});

test("fogpledge: construction must be placed at a valid unoccupied grid cell", () => {
  const state = liveRun(); state.phase = "buildPick"; state.options = BUILDS.map((b) => b.id);
  const picked = chooseBuild(state, "spire");
  assert.equal(picked.phase, "place");
  assert.equal(canPlace(picked, 4, 5), false);
  assert.equal(placeBuild(picked, 4, 5), picked);
  const built = placeBuild(picked, 4, 6);
  assert.equal(built.phase, "brief");
  assert.equal(built.wave, 1);
  assert.equal(built.builds[0].id, "spire");
  assert.equal(canPlace(built, 4, 7), false);
});

test("fogpledge: star spire auto-attacks a target inside its coverage radius", () => {
  const state = liveRun();
  state.party.forEach((hero, index) => { hero.x = index ? 8 : 0; hero.y = index ? 8 : 0; });
  state.builds = [{ id: "spire", x: 4, y: 6, cooldown: 0 }];
  state.enemies = [{ id: "test", kind: "warden", x: 4, y: 3, hp: 2, maxHp: 2, speed: 8, damage: 1, score: 170, moveCd: 99, windup: 0 }];
  const next = step(state);
  assert.equal(next.enemies[0].hp, 1);
  assert.equal(next.builds[0].cooldown, 12);
});

test("fogpledge: next wave preserves buildings, restores one operator health, and resets the guard", () => {
  let state = liveRun(); state.phase = "buildPick"; state.options = BUILDS.map((b) => b.id);
  state = placeBuild(chooseBuild(state, "root"), 4, 6);
  state.player.hp = 2; state.sentinelUsed = true;
  const next = deploy(state);
  assert.equal(next.phase, "live");
  assert.equal(next.wave, 1);
  assert.equal(next.player.hp, 3);
  assert.equal(next.sentinelUsed, false);
  assert.equal(next.builds.length, 1);
});

test("fogpledge: zero core health ends the campaign and frozen phases reject ticks", () => {
  const state = liveRun(["lysa", "kael"]);
  state.party.forEach((hero, index) => { hero.x = index ? 8 : 0; hero.y = index ? 8 : 0; });
  state.core = 1;
  state.enemies = [{ id: "test", kind: "raider", x: 4, y: 3, hp: 1, maxHp: 1, speed: 8, damage: 1, score: 100, moveCd: 8, windup: 1 }];
  const next = step(state);
  assert.equal(next.phase, "lost");
  assert.equal(step(next), next);
});

test("fogpledge: active guard clears all three waves with a reproducible route", () => {
  let state = start(selectHero(selectHero(create(), "rune"), "lysa"));
  const face = (dx, dy) => dx > 0 ? "right" : dx < 0 ? "left" : dy > 0 ? "down" : "up";
  let ticks = 0;
  while (ticks++ < 900 && !["won", "lost"].includes(state.phase)) {
    if (state.phase === "live") {
      const target = [...state.enemies].sort((a, b) =>
        Math.abs(a.x - state.player.x) + Math.abs(a.y - state.player.y) - Math.abs(b.x - state.player.x) - Math.abs(b.y - state.player.y))[0];
      let move = null;
      let attack = false;
      if (target) {
        const dx = target.x - state.player.x;
        const dy = target.y - state.player.y;
        const dist = Math.abs(dx) + Math.abs(dy);
        const line = dx === 0 || dy === 0;
        if (line && dist <= 3 && state.player.facing === face(dx, dy)) attack = true;
        else if (line && dist === 1) move = Math.abs(dx) ? { x: 0, y: 1 } : { x: 1, y: 0 };
        else if (Math.abs(dx) >= Math.abs(dy) && dx) move = { x: Math.sign(dx), y: 0 };
        else if (dy) move = { x: 0, y: Math.sign(dy) };
      }
      state = step(state, { move, attack });
    } else if (state.phase === "buildPick") state = chooseBuild(state, "spire");
    else if (state.phase === "place") state = placeBuild(state, 4 - state.builds.length, 6);
    else if (state.phase === "brief") state = deploy(state);
  }
  assert.equal(state.phase, "won");
  assert.equal(state.wave, 2);
  assert.equal(state.kills, 20);
  assert.ok(state.core > 0);
});

test("fogpledge: passive defense cannot replace the commander's movement and strikes", () => {
  let state = start(selectHero(selectHero(create(), "rune"), "lysa"));
  let ticks = 0;
  while (ticks++ < 600 && !["won", "lost"].includes(state.phase)) {
    if (state.phase === "live") state = step(state);
    else if (state.phase === "buildPick") state = chooseBuild(state, "spire");
    else if (state.phase === "place") state = placeBuild(state, 4 - state.builds.length, 6);
    else if (state.phase === "brief") state = deploy(state);
  }
  assert.equal(state.phase, "lost");
  assert.equal(state.core, 0);
});

test("fogpledge: state validation accepts the starting run and rejects malformed phase", () => {
  assert.equal(validate(create()), true);
  assert.equal(validate({ ...create(), phase: "teleport" }), false);
});
