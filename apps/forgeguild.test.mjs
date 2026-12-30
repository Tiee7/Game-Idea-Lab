import { test } from "node:test";
import assert from "node:assert/strict";
import { act, chooseUpgrade, createRun, isHazard, openStep, route, setOrder, start } from "./forgeguild/game.js";

const begun = (seed = 103) => start(createRun(seed));

test("forgeguild: 20 seeded partition maps connect the four corners to the core", () => {
  for (let seed = 1; seed <= 20; seed++) {
    const run = createRun(seed);
    const corners = [
      { x: 0, y: 0 }, { x: run.size - 1, y: 0 },
      { x: 0, y: run.size - 1 }, { x: run.size - 1, y: run.size - 1 },
    ];
    for (const corner of corners) assert.ok(route(run, corner, run.core), `seed ${seed}: ${corner.x},${corner.y}`);
    assert.deepEqual(run, createRun(seed));
  }
});

test("forgeguild: order can be dragged into a permutation and dictates the active role", () => {
  let run = begun();
  const order = ["warden", "driver", "striker"];
  run = setOrder(run, order);
  assert.deepEqual(run.order, order);
  assert.equal(act(run, "driver", "drive", { x: 2, y: 3 }), run);
  run = act(run, "warden", "guard", "core", true);
  assert.equal(run.core.shield, 2);
  assert.equal(act(run, "warden", "guard", "core"), run);
});

test("forgeguild: invalid order changes, blocked paths and diagonal drives consume nothing", () => {
  let run = begun();
  run.gates.verticalY = [1, run.size - 2];
  run.units.driver = { x: run.center, y: run.center };
  assert.equal(setOrder(run, ["driver", "driver", "warden"]), run);
  assert.equal(act(run, "driver", "drive", { x: 2, y: 2 }), run);
  assert.equal(act(run, "driver", "drive", { x: run.center + 1, y: run.center }), run);
  assert.equal(run.charge, 2);
});

test("forgeguild: driver ram removes a two-armor raider on the golden beat", () => {
  let run = begun();
  run.enemies = [{ id: "dummy", x: 2, y: 3, hp: 2, maxHp: 2 }];
  run = act(run, "driver", "drive", { x: 2, y: 3 }, true);
  assert.equal(run.units.driver.x, 2);
  assert.deepEqual(run.enemies, []);
  assert.deepEqual(run.acted, ["driver"]);
});

test("forgeguild: a surviving driver collision stops before the enemy cell", () => {
  let run = begun();
  run.enemies = [{ id: "dummy", x: 2, y: 3, hp: 2, maxHp: 2 }];
  run = act(run, "driver", "drive", { x: 3, y: 3 });
  assert.deepEqual(run.units.driver, { x: 1, y: 3 });
  assert.deepEqual(run.enemies[0], { id: "dummy", x: 2, y: 3, hp: 1, maxHp: 2 });
});

test("forgeguild: team members cannot occupy the core or overlap the boss", () => {
  const run = begun();
  assert.equal(act(run, "driver", "drive", { ...run.core }), run);
  let strikerPositioned = structuredClone(run);
  strikerPositioned.units.striker = { x: strikerPositioned.core.x - 1, y: strikerPositioned.core.y };
  strikerPositioned = setOrder(strikerPositioned, ["striker", "driver", "warden"]);
  assert.equal(act(strikerPositioned, "striker", "move", { ...strikerPositioned.core }), strikerPositioned);
  strikerPositioned.units.striker = { x: strikerPositioned.boss.x - 1, y: strikerPositioned.boss.y };
  assert.equal(act(strikerPositioned, "striker", "move", { ...strikerPositioned.boss }), strikerPositioned);

  let wardenPositioned = structuredClone(run);
  wardenPositioned.units.warden = { x: wardenPositioned.core.x - 1, y: wardenPositioned.core.y };
  wardenPositioned = setOrder(wardenPositioned, ["warden", "driver", "striker"]);
  assert.equal(act(wardenPositioned, "warden", "move", { ...wardenPositioned.core }), wardenPositioned);
});

test("forgeguild: entering a fully warned vent immediately ends the raid", () => {
  let run = begun();
  run.hazard = { x: 2, y: 3, warning: false };
  run = act(run, "driver", "drive", { x: 2, y: 3 });
  assert.equal(run.phase, "lost");
  assert.match(run.message, /熔口/);
});

test("forgeguild: striker damage respects attack range and beat bonus", () => {
  let run = begun();
  run = setOrder(run, ["striker", "driver", "warden"]);
  run.enemies = [{ id: "dummy", x: 5, y: 3, hp: 3, maxHp: 3 }];
  const tooFar = act(run, "striker", "strike", "far-away");
  assert.equal(tooFar, run);
  run = act(run, "striker", "strike", "dummy", true);
  assert.equal(run.enemies[0].hp, 1);
});

test("forgeguild: guard stacks two layers, repairs and has a no-op round action", () => {
  let run = setOrder(begun(), ["warden", "driver", "striker"]);
  run = act(run, "warden", "guard", "core", true);
  assert.equal(run.core.shield, 2);

  run = setOrder(begun(), ["warden", "driver", "striker"]);
  run.core.shield = 2;
  run.core.hp--;
  run = act(run, "warden", "guard", "core");
  assert.equal(run.core.hp, run.core.maxHp);

  run = setOrder(begun(), ["warden", "driver", "striker"]);
  run.core.shield = 2;
  run.charge = run.maxCharge;
  run = act(run, "warden", "guard", "core");
  assert.equal(run.acted[0], "warden");
});

test("forgeguild: a raider at the core threatens it immediately, then disappears", () => {
  let run = begun();
  run.enemies = [{ id: "at-gate", x: run.center - 1, y: run.center, hp: 1, maxHp: 1 }];
  run = act(run, "driver", "drive", { x: 1, y: 2 });
  run = act(run, "striker", "move", { x: 5, y: 3 });
  run = act(run, "warden", "move", { x: run.center, y: 6 });
  assert.equal(run.core.hp, run.core.maxHp - 1);
  assert.deepEqual(run.enemies, []);
});

test("forgeguild: round-four expansion preserves positions and opens a permanent draft", () => {
  let run = begun();
  run.round = 4;
  run.enemies = [];
  run.acted = [];
  run = act(run, "driver", "drive", { x: 2, y: 3 });
  run = act(run, "striker", "move", { x: 5, y: 3 });
  run = act(run, "warden", "guard", "core");
  assert.equal(run.phase, "draft");
  assert.equal(run.stage, 2);
  assert.equal(run.size, 9);
  assert.deepEqual(run.units.driver, { x: 3, y: 4 });
  const picked = chooseUpgrade(run, run.offers[0]);
  assert.equal(picked.phase, "play");
  assert.equal(picked.round, 5);
  assert.equal(picked.upgrades.length, 1);
});

test("forgeguild: the two expansion drafts lead into distinct 9x9 and 11x11 stages", () => {
  let run = begun();
  run.round = 4;
  run.enemies = [];
  run = act(run, "driver", "drive", { x: 1, y: 2 });
  run = act(run, "striker", "move", { x: 5, y: 3 });
  run = act(run, "warden", "move", { x: run.center, y: 6 });
  assert.equal(run.phase, "draft");
  run = chooseUpgrade(run, run.offers[0]);
  assert.equal(run.round, 5);
  assert.equal(run.size, 9);

  run.round = 8;
  run.enemies = [];
  run.units = { driver: { x: 1, y: 1 }, striker: { x: 2, y: 1 }, warden: { x: 1, y: 2 } };
  run = act(run, "driver", "drive", { x: 1, y: 0 });
  run = act(run, "striker", "move", { x: 2, y: 2 });
  run = act(run, "warden", "move", { x: 1, y: 3 });
  assert.equal(run.phase, "draft");
  run = chooseUpgrade(run, run.offers[0]);
  assert.equal(run.round, 9);
  assert.equal(run.stage, 3);
  assert.equal(run.size, 11);
  for (const corner of [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 10 }, { x: 10, y: 10 }]) {
    assert.ok(route(run, corner, run.core));
  }
});

test("forgeguild: 20 fixed seeds remain connected in all three expanded arena sizes", () => {
  const corners = (run) => [
    { x: 0, y: 0 }, { x: run.size - 1, y: 0 },
    { x: 0, y: run.size - 1 }, { x: run.size - 1, y: run.size - 1 },
  ];
  for (let seed = 1; seed <= 20; seed++) {
    let run = start(createRun(seed));
    for (const [size, round] of [[7, 4], [9, 8]]) {
      run.round = round;
      run.enemies = [];
      run.hazard = { x: size - 1, y: size - 1, warning: false };
      run.units = { driver: { x: 0, y: 0 }, striker: { x: 2, y: 0 }, warden: { x: 0, y: 2 } };
      for (const point of corners(run)) assert.ok(route(run, point, run.core), `seed ${seed}, ${size}×${size}, ${point.x},${point.y}`);
      run = act(run, "driver", "drive", { x: 1, y: 0 });
      run = act(run, "striker", "move", { x: 2, y: 1 });
      run = act(run, "warden", "move", { x: 0, y: 3 });
      assert.equal(run.phase, "draft", `seed ${seed}, expansion after round ${round}`);
      run = chooseUpgrade(run, run.offers[0]);
    }
    assert.equal(run.size, 11);
    for (const point of corners(run)) assert.ok(route(run, point, run.core), `seed ${seed}, 11×11, ${point.x},${point.y}`);
  }
});

test("forgeguild: fixed seed 103 has a complete campaign route through both drafts", () => {
  const same = (a, b) => a.x === b.x && a.y === b.y;
  const distance = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  function driverTarget(run) {
    const origin = run.units.driver;
    const candidates = [];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      let point = { ...origin };
      for (let step = 1; step <= 2; step++) {
        const next = { x: point.x + dx, y: point.y + dy };
        if (!openStep(run, point, next) || isHazard(run, next) || same(run.core, next)
          || Object.entries(run.units).some(([id, unit]) => id !== "driver" && same(unit, next))) break;
        candidates.push(next);
        point = next;
        if (run.enemies.some((enemy) => same(enemy, next)) || same(run.boss, next)) break;
      }
    }
    const blocked = new Set([`${run.core.x},${run.core.y}`]);
    return candidates.sort((a, b) => (route(run, a, run.boss, blocked)?.length ?? 99) - (route(run, b, run.boss, blocked)?.length ?? 99)
      || distance(origin, a) - distance(origin, b))[0] ?? null;
  }
  function strikerAction(run) {
    const striker = run.units.striker;
    for (const target of [...run.enemies, run.boss]) {
      if (distance(striker, target) <= 2 && route(run, striker, target)) {
        return ["strike", target === run.boss ? "boss" : target.id];
      }
    }
    const blocked = new Set([
      ...Object.entries(run.units).filter(([id]) => id !== "striker").map(([, unit]) => `${unit.x},${unit.y}`),
      `${run.core.x},${run.core.y}`,
    ]);
    const path = route(run, striker, run.boss, blocked);
    if (path?.length > 1 && !run.enemies.some((enemy) => same(enemy, path[1])) && !same(run.boss, path[1])) return ["move", path[1]];
    const candidates = [];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const next = { x: striker.x + dx, y: striker.y + dy };
      if (next.x < 0 || next.y < 0 || next.x >= run.size || next.y >= run.size || !openStep(run, striker, next)
        || isHazard(run, next) || same(run.boss, next) || same(run.core, next) || run.enemies.some((enemy) => same(enemy, next))
        || Object.entries(run.units).some(([id, unit]) => id !== "striker" && same(unit, next))) continue;
      candidates.push(next);
    }
    candidates.sort((a, b) => (route(run, a, run.boss)?.length ?? 99) - (route(run, b, run.boss)?.length ?? 99));
    return candidates.length ? ["move", candidates[0]] : ["strike", "boss"];
  }

  let run = start(createRun(103));
  for (let safety = 0; safety < 40 && (run.phase === "play" || run.phase === "draft"); safety++) {
    if (run.phase === "draft") {
      const upgrade = run.offers.includes("blade") ? "blade" : run.offers.includes("ram") ? "ram" : run.offers[0];
      run = chooseUpgrade(run, upgrade);
      continue;
    }
    run = setOrder(run, ["driver", "striker", "warden"]);
    const drive = driverTarget(run);
    assert.ok(drive, `round ${run.round}: driver has a safe target`);
    let next = act(run, "driver", "drive", drive);
    assert.notEqual(next, run, `round ${run.round}: driver action is legal`);
    run = next;
    const [action, target] = strikerAction(run);
    next = act(run, "striker", action, target);
    assert.notEqual(next, run, `round ${run.round}: striker action is legal`);
    run = next;
    next = act(run, "warden", "guard", "core");
    assert.notEqual(next, run, `round ${run.round}: warden action is legal`);
    run = next;
  }
  assert.equal(run.phase, "won");
  assert.equal(run.core.hp, 6);
  assert.equal(run.round, 9);
});

