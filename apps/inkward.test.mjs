import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ISLANDS, MAX_CORE, UPGRADES, act, chooseUpgrade, createRun, legalDirections, previewSlide,
  nextWave, snapshot, start, tilePhase, validateRun,
} from "./inkward/game.js";

const playing = () => start(createRun(118));

test("inkward: fixed seed opens a readable seven-tile island and ordered first wave", () => {
  const run = playing();
  assert.equal(run.phase, "play");
  assert.equal(run.size, 7);
  assert.equal(run.budget, 10);
  assert.equal(run.enemies.length, 1);
  assert.equal(run.enemies[0].name, "突袭者");
  assert.equal(run.core, MAX_CORE);
  assert.deepEqual(legalDirections(run), ["N", "E", "S", "W"]);
});

test("inkward: slide runs into the central beacon and does not occupy its cell", () => {
  let run = playing();
  assert.deepEqual(previewSlide(run, "E"), {
    x: 2, y: 3, impact: null, steps: 1, collision: false, blocked: false, pushBlocked: false,
  });
  const moved = act(run, { type: "slide", dir: "E" });
  assert.notStrictEqual(moved, run);
  assert.deepEqual(moved.player, { x: 2, y: 3, hearts: 3 });
  assert.equal(moved.budget, 9);
  assert.notDeepEqual(moved.enemies[0], run.enemies[0], "enemy takes its announced turn");
});

test("inkward: glide preview shows enemy impact and a blocked push before the move resolves", () => {
  let run = playing();
  run.player = { x: 4, y: 3, hearts: 3 };
  const enemy = run.enemies[0];
  enemy.x = 5;
  enemy.y = 3;
  const open = previewSlide(run, "E");
  assert.deepEqual(open, {
    x: 5, y: 3, impact: { x: 5, y: 3 }, steps: 1, collision: true, blocked: false, pushBlocked: false,
  });

  enemy.x = 6;
  const blocked = previewSlide(run, "E");
  assert.deepEqual(blocked, {
    x: 5, y: 3, impact: { x: 6, y: 3 }, steps: 2, collision: true, blocked: false, pushBlocked: true,
  });
});

test("inkward: opposite-phase impact breaks armor and makes the enemy lose its next order", () => {
  const run = playing();
  run.player = { x: 4, y: 3, hearts: 3 };
  const enemy = run.enemies[0];
  enemy.x = 5;
  enemy.y = 3;
  enemy.shield = tilePhase(5, 3, run.chapter);
  enemy.armored = true;
  const pushed = act(run, { type: "slide", dir: "E" });
  assert.equal(pushed.enemies[0].x, 6);
  assert.equal(pushed.enemies[0].armored, false);
  assert.equal(pushed.player.x, 5);
  assert.match(pushed.message, /护甲崩开/);
});

test("inkward: same-phase push displaces an armored enemy without stripping its shield", () => {
  const run = playing();
  run.player = { x: 5, y: 1, hearts: 3 };
  const enemy = run.enemies[0];
  enemy.x = 5;
  enemy.y = 2;
  enemy.shield = tilePhase(5, 2, run.chapter);
  enemy.armored = true;
  enemy.stunned = true;
  const pushed = act(run, { type: "slide", dir: "S" });
  assert.equal(pushed.enemies[0].y, 3);
  assert.equal(pushed.enemies[0].armored, true);
  assert.match(pushed.message, /同色护甲仍在/);
});

test("inkward: collision with a blocked landing damages an unarmored enemy", () => {
  const run = playing();
  run.player = { x: 4, y: 3, hearts: 3 };
  const enemy = run.enemies[0];
  enemy.x = 6;
  enemy.y = 3;
  enemy.armored = false;
  enemy.hp = 2;
  const result = act(run, { type: "slide", dir: "E" });
  assert.equal(result.enemies[0].hp, 1);
  assert.match(result.message, /护甲受损/);
});

test("inkward: blocked directions are invalid and do not spend the step budget", () => {
  const run = playing();
  run.player = { x: 1, y: 1, hearts: 3 };
  run.rocks = [{ x: 2, y: 1 }];
  const before = snapshot(run);
  assert.equal(legalDirections(run).includes("E"), false);
  assert.equal(act(run, { type: "slide", dir: "E" }), run);
  assert.deepEqual(run, before);
});

test("inkward: insight forecasts the ordered targets without spending a move or advancing enemies", () => {
  const run = playing();
  run.enemies.push({ id: "helper", name: "巡刃者", role: "duelist", x: 5, y: 2, hp: 2, armored: true, shield: "white", stunned: false, order: 2 });
  const before = snapshot(run);
  const revealed = act(run, { type: "scan" });
  assert.equal(revealed.focus, 0);
  assert.equal(revealed.budget, before.budget);
  assert.deepEqual(revealed.enemies, before.enemies);
  assert.deepEqual(revealed.forecast, ["1. 突袭者：压向信标", "2. 巡刃者：追逼守岛者"]);
});

test("inkward: enemy orders lower beacon integrity and budget exhaustion loses the wave", () => {
  const run = playing();
  run.player = { x: 1, y: 1, hearts: 3 };
  run.budget = 1;
  const raider = run.enemies[0];
  raider.x = run.coreAt.x + 1;
  raider.y = run.coreAt.y;
  raider.stunned = false;
  const result = act(run, { type: "slide", dir: "N" });
  assert.equal(result.core, 2);
  assert.equal(result.phase, "lost");
  assert.match(result.result, /行动步数耗尽/);
});

test("inkward: waves advance in order and island upgrades affect the next chart", () => {
  let run = playing();
  run.phase = "wave-clear";
  run.enemies = [];
  run = nextWave(run);
  assert.equal(run.wave, 1);
  assert.equal(run.phase, "play");
  run.phase = "wave-clear";
  run.enemies = [];
  run = nextWave(run);
  assert.equal(run.wave, 2);
  run.phase = "wave-clear";
  run.enemies = [];
  run = nextWave(run);
  assert.equal(run.phase, "upgrade");
  run = chooseUpgrade(run, "sail");
  assert.equal(run.chapter, 1);
  assert.equal(run.wave, 0);
  assert.equal(run.glide, 4);
  assert.equal(run.upgrades[0], "sail");
  assert.equal(UPGRADES.mend, "修复信标");
});

test("inkward: the last wave of the sixth island ends the long campaign", () => {
  const run = playing();
  run.chapter = ISLANDS - 1;
  run.wave = 2;
  run.phase = "wave-clear";
  run.enemies = [];
  const result = nextWave(run);
  assert.equal(result.phase, "won");
  assert.match(result.result, /六岛信标全部守住/);
});

test("inkward: valid movement choices can complete all eighteen waves with an island upgrade", () => {
  let run = playing();
  const routes = [
    "NESEEE", "SENNSSSEE", "NESEEEE",
    "NESSS", "NESSEWEE", "NESSSS",
    "SENSSS", "SENSSSEE", "SENSSSS",
    "NESEEE", "NESEENNSS", "NESEEEE",
    "NEESSS", "NEESSWEWW", "NEESSSS",
    "NEESWW", "SENENNSS", "NEESWWW",
  ];
  for (let wave = 0; wave < routes.length; wave++) {
    for (const dir of routes[wave]) {
      const next = act(run, { type: "slide", dir });
      assert.notStrictEqual(next, run, `route action ${wave + 1}/${dir} is legal`);
      run = next;
    }
    assert.equal(run.phase, "wave-clear", `wave ${wave + 1} is cleared`);
    if (wave % 3 < 2) {
      run = nextWave(run);
    } else if (wave < routes.length - 1) {
      run = nextWave(run);
      assert.equal(run.phase, "upgrade");
      run = chooseUpgrade(run, "sail");
      assert.equal(run.phase, "play");
    }
  }
  run = nextWave(run);
  assert.equal(run.phase, "won");
});

test("inkward: malformed saves and unrelated actions are rejected", () => {
  const run = playing();
  assert.equal(validateRun(snapshot(run)), true);
  assert.equal(act(run, { type: "slide", dir: "Q" }), run);
  const bad = snapshot(run);
  bad.chapter = 9;
  assert.equal(validateRun(bad), false);
  const noBudget = snapshot(run);
  noBudget.budget = -1;
  assert.equal(validateRun(noBudget), false);
  const excessiveBudget = snapshot(run);
  excessiveBudget.budget = 11;
  assert.equal(validateRun(excessiveBudget), false);
});
