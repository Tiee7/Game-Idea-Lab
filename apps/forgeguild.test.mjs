import { test } from "node:test";
import assert from "node:assert/strict";
import { act, chooseUpgrade, createRun, openStep, route, setOrder, start } from "./forgeguild/game.js";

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

