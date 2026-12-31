import test from "node:test";
import assert from "node:assert/strict";
import { advance, chooseUpgrade, createRun, pause, restart, selectOperator, start, validateRun } from "./ringblade/game.js";

function live(seed = 119) {
  return start(createRun(seed));
}

test("ringblade: opens one clear three-wave defense with a fixed seed", () => {
  const run = live(119);
  assert.equal(run.phase, "play");
  assert.equal(run.wave, 0);
  assert.equal(run.total, 5);
  const first = advance(run, 0.05, {});
  assert.equal(first.spawned, 1);
  assert.equal(first.enemies[0].phase, "white");
  assert.equal(first.enemies[0].kind, "breaker");
});

test("ringblade: movement stays between the ring wall and the guarded core", () => {
  let run = live();
  run.player = { x: 360, y: 360, health: 3, invulnerable: 0 };
  run = advance(run, 0.05, { x: 0, y: -1 });
  assert.ok(Math.hypot(run.player.x - 360, run.player.y - 360) >= 87.9);
  run = advance(run, 0.05, { x: 1, y: 0 });
  run.player.x = 710;
  run.player.y = 360;
  run = advance(run, 0.05, { x: 1, y: 0 });
  assert.ok(Math.hypot(run.player.x - 360, run.player.y - 360) <= 306.1);
});

test("ringblade: matching phase clears armor in one aimed blade strike", () => {
  let run = live();
  run.enemies = [{ id: "test", kind: "breaker", phase: "white", x: 360, y: 570, hp: 2, radius: 18, speed: 0, stun: 1, lane: 0 }];
  run.spawned = run.total;
  run = advance(run, 0.01, { angle: Math.PI / 2, attack: true });
  assert.equal(run.enemies.length, 0);
  assert.equal(run.kills, 1);
  assert.equal(run.salvage, 1);
});

test("ringblade: an opposite phase cracks armor and the next matched attack clears it", () => {
  let run = live();
  run.enemies = [{ id: "test", kind: "breaker", phase: "black", x: 360, y: 570, hp: 2, radius: 18, speed: 0, stun: 1, lane: 0 }];
  run.spawned = run.total;
  run = advance(run, 0.01, { angle: Math.PI / 2, attack: true });
  assert.equal(run.enemies[0].hp, 1);
  assert.equal(run.kills, 0);
  for (let i = 0; i < 9; i++) run = advance(run, 0.05, { angle: Math.PI / 2 });
  run = advance(run, 0.01, { angle: Math.PI / 2, polarity: true, attack: true });
  assert.equal(run.polarity, "black");
  assert.equal(run.enemies.length, 0);
});

test("ringblade: operator swap and phase switch are explicit and cooldown guarded", () => {
  let run = live();
  run = advance(run, 0.05, { switch: true, polarity: true });
  assert.equal(run.operator, 1);
  assert.equal(run.polarity, "black");
  assert.equal(selectOperator(run, 2).operator, 2);
  const held = advance(run, 0.01, { switch: true, polarity: true });
  assert.equal(held.operator, 1);
  assert.equal(held.polarity, "black");
});

test("ringblade: lance pierces a line while the pulse shield pushes close threats", () => {
  let run = live();
  run.operator = 1;
  run.enemies = [0, 1].map((i) => ({ id: `line-${i}`, kind: "breaker", phase: "white", x: 360, y: 570 - i * 62, hp: 2, radius: 18, speed: 0, stun: 1, lane: 0 }));
  run.spawned = run.total;
  run = advance(run, 0.01, { angle: Math.PI / 2, attack: true });
  assert.equal(run.enemies.length, 0);
  let pulse = live();
  pulse.operator = 2;
  pulse.enemies = [{ id: "pulse", kind: "stalker", phase: "black", x: 360, y: 570, hp: 2, radius: 15, speed: 0, stun: 1, lane: 0 }];
  pulse.spawned = pulse.total;
  pulse = advance(pulse, 0.01, { angle: Math.PI / 2, attack: true });
  assert.ok(pulse.enemies[0].y > 570);
  assert.ok(pulse.enemies[0].stun > 0.6);
});

test("ringblade: breaker pressure damages the core and stalker contact costs squad health", () => {
  let run = live();
  run.enemies = [{ id: "core", kind: "breaker", phase: "white", x: 360, y: 408, hp: 2, radius: 18, speed: 0, stun: 0, lane: 0 }];
  run.spawned = run.total;
  run = advance(run, 0.05, {});
  assert.equal(run.core, 2);
  let hunter = live();
  hunter.enemies = [{ id: "hunter", kind: "stalker", phase: "black", x: 360, y: 497, hp: 2, radius: 15, speed: 0, stun: 0, lane: 0 }];
  hunter.spawned = hunter.total;
  hunter = advance(hunter, 0.05, {});
  assert.equal(hunter.player.health, 2);
});

test("ringblade: core and squad exhaustion both end the campaign", () => {
  let core = live();
  core.core = 1;
  core.enemies = [{ id: "breach", kind: "breaker", phase: "white", x: 360, y: 408, hp: 2, radius: 18, speed: 0, stun: 0, lane: 0 }];
  core.spawned = core.total;
  core = advance(core, 0.01, {});
  assert.equal(core.core, 0);
  assert.equal(core.phase, "lost");

  let squad = live();
  squad.player.health = 1;
  squad.enemies = [{ id: "contact", kind: "stalker", phase: "black", x: 360, y: 497, hp: 2, radius: 15, speed: 0, stun: 0, lane: 0 }];
  squad.spawned = squad.total;
  squad = advance(squad, 0.01, {});
  assert.equal(squad.player.health, 0);
  assert.equal(squad.phase, "lost");
});

test("ringblade: empty charge never blocks movement and passively recovers", () => {
  let run = live();
  run.energy = 0;
  const before = run.player.x;
  run = advance(run, 0.05, { x: 1 });
  assert.ok(run.player.x > before);
  for (let i = 0; i < 20; i++) run = advance(run, 0.05, {});
  assert.ok(run.energy > 0);
});

test("ringblade: each clear wave pauses for one paid upgrade before the next", () => {
  let run = live();
  run.wave = 0;
  run.spawned = run.total;
  run.enemies = [];
  run.salvage = 3;
  run = advance(run, 0.05, {});
  assert.equal(run.phase, "upgrade");
  run = chooseUpgrade(run, "cell");
  assert.equal(run.phase, "play");
  assert.equal(run.wave, 1);
  assert.equal(run.maxEnergy, 8);
  assert.equal(run.energy, 8);
  assert.equal(run.salvage, 1);
});

test("ringblade: forge repair cannot be purchased when the core is already full", () => {
  let run = live();
  run.phase = "upgrade";
  run.salvage = 4;
  assert.equal(chooseUpgrade(run, "core"), run);
  run.core = 2;
  const repaired = chooseUpgrade(run, "core");
  assert.equal(repaired.core, 3);
  assert.equal(repaired.salvage, 1);
});

test("ringblade: pause preserves the wave and restart resets the run", () => {
  const run = live();
  const stopped = pause(run);
  assert.equal(stopped.paused, true);
  assert.equal(advance(stopped, 5, { x: 1, attack: true }), stopped);
  assert.equal(pause(stopped).paused, false);
  assert.equal(restart().phase, "ready");
});

test("ringblade: three consecutive clears complete the campaign", () => {
  let run = live();
  for (let wave = 0; wave < 3; wave++) {
    run.wave = wave;
    run.total = [5, 7, 9][wave];
    run.spawned = run.total;
    run.enemies = [];
    run.phase = "play";
    run = advance(run, 0.05, {});
    if (wave < 2) {
      assert.equal(run.phase, "upgrade");
      run.salvage += 3;
      run = chooseUpgrade(run, "edge");
    }
  }
  assert.equal(run.phase, "won");
});

test("ringblade: a deterministic lance route reads phase and clears all three live waves", () => {
  let run = selectOperator(live(), 1);
  for (let frame = 0; frame < 1800 && !["won", "lost"].includes(run.phase); frame++) {
    if (run.phase === "upgrade") {
      const pick = run.core < run.maxCore ? "core" : "cell";
      run = chooseUpgrade(run, pick);
      continue;
    }
    const target = run.enemies
      .map((enemy) => ({ enemy, distance: Math.hypot(enemy.x - run.player.x, enemy.y - run.player.y) }))
      .filter((item) => item.distance <= 304)
      .sort((a, b) => a.distance - b.distance)[0]?.enemy;
    const input = { angle: target ? Math.atan2(target.y - run.player.y, target.x - run.player.x) : -Math.PI / 2 };
    if (target && run.polarity !== target.phase && run.phaseCooldown <= 0) input.polarity = true;
    if (target && run.attackCooldown <= 0.05 && run.energy >= 1) input.attack = true;
    run = advance(run, 0.05, input);
  }
  assert.equal(run.phase, "won");
  assert.equal(run.kills, 21);
  assert.equal(run.core, 3);
  assert.equal(run.upgrades.length, 2);
});

test("ringblade: invalid save and invalid upgrades are rejected", () => {
  assert.equal(validateRun(null), false);
  assert.equal(validateRun({ phase: "play" }), false);
  const run = live();
  assert.equal(chooseUpgrade(run, "not-an-upgrade"), run);
});
