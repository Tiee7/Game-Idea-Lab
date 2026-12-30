import test from "node:test";
import assert from "node:assert/strict";
import {
  beatWindow,
  chooseUpgrade,
  command,
  create,
  restart,
  safeLoad,
  start,
  step,
  takeLoot,
  togglePause,
  validState,
  waveCounts,
} from "./windanchor/game.js";

function live(seed = 55) {
  const s = create(seed);
  assert.equal(start(s), true);
  return s;
}

test("windanchor: one command changes both wings and the beat window adds a synchronized volley", () => {
  const s = live();
  s.spawned = waveCounts[0];
  s.time = (beatWindow[0] + beatWindow[1]) / 2;
  s.enemies = [{ id: 77, kind: "scout", x: 0, z: 5, hp: 2, maxHp: 2, speed: 0, windup: 0, attackCD: 0, flash: 0, knock: 0, vx: 0, vz: 0 }];
  assert.equal(command(s, "focus", 77), true);
  assert.equal(s.mode, "focus");
  assert.equal(s.targetId, 77);
  assert.equal(s.perfects, 1);
  step(s, {}, 0.01);
  assert.equal(s.kills, 1);
  assert.equal(s.drops.length, 1);
});

test("windanchor: a command outside the beat still works without a bonus", () => {
  const s = live();
  s.spawned = waveCounts[0];
  s.time = 0.5;
  s.enemies = [{ id: 8, kind: "scout", x: 0, z: 5, hp: 3, maxHp: 3, speed: 0, windup: 0, attackCD: 0, flash: 0, knock: 0, vx: 0, vz: 0 }];
  assert.equal(command(s, "focus", 8), true);
  assert.equal(s.perfects, 0);
  step(s, {}, 0.01);
  assert.equal(s.enemies[0].hp, 1);
});

test("windanchor: rifle shots respect the visible aim ray and overheat until cooled", () => {
  const s = live();
  s.spawned = waveCounts[0];
  s.wings.forEach((w) => { w.cooldown = 100; });
  s.enemies = [
    { id: 1, kind: "scout", x: 0, z: 5, hp: 3, maxHp: 3, speed: 0, windup: 0, attackCD: 0, flash: 0, knock: 0, vx: 0, vz: 0 },
    { id: 2, kind: "scout", x: 0, z: 15, hp: 3, maxHp: 3, speed: 0, windup: 0, attackCD: 0, flash: 0, knock: 0, vx: 0, vz: 0 },
  ];
  step(s, { fire: true, aimX: 0, aimZ: 0 }, 0.01);
  assert.equal(s.enemies[0].hp, 2);
  assert.equal(s.enemies[1].hp, 3);
  assert.ok(s.actor.heat > 0);
});

test("windanchor: full salvage capacity requires deliberately replacing one carried item", () => {
  const s = live();
  s.bag = ["alloy", "alloy", "glass"];
  s.drops = [{ id: 90, kind: "glass", x: 1, z: 1 }];
  assert.equal(takeLoot(s, 90), false);
  assert.equal(s.bag.length, 3);
  assert.equal(takeLoot(s, 90, 1), true);
  assert.deepEqual(s.bag, ["alloy", "glass", "glass"]);
  assert.equal(s.drops.length, 0);
});

test("windanchor: production spends the chosen recipe, then opens the next island", () => {
  const s = live();
  s.spawned = waveCounts[0];
  step(s, {}, 0.01);
  assert.equal(s.phase, "intermission");
  s.bag = ["alloy", "alloy", "glass"];
  assert.equal(chooseUpgrade(s, "wing"), true);
  assert.equal(s.wingLevel, 1);
  assert.equal(s.wings.length, 3);
  assert.deepEqual(s.bag, ["glass"]);
  assert.equal(start(s), true);
  assert.equal(s.wave, 1);
  assert.equal(s.phase, "live");
  assert.equal(s.spawned, 0);
});

test("windanchor: every wave transitions in order and the ninth wave wins", () => {
  const s = live();
  for (let wave = 0; wave < waveCounts.length; wave++) {
    assert.equal(s.wave, wave);
    s.spawned = waveCounts[wave];
    s.enemies = [];
    step(s, {}, 0.01);
    if (wave < waveCounts.length - 1) {
      assert.equal(s.phase, "intermission");
      assert.equal(chooseUpgrade(s, "continue"), true);
      assert.equal(start(s), true);
    } else assert.equal(s.phase, "won");
  }
});

test("windanchor: the telegraphed wind lane pushes a player out after its warning", () => {
  const s = live();
  s.spawned = waveCounts[0] - 1;
  s.waveTime = 5.0;
  s.hazard.stage = "warning";
  s.actor.x = s.hazard.offset;
  s.enemies = [{ id: 98, kind: "scout", x: 10, z: 10, hp: 3, maxHp: 3, speed: 0, windup: 0, attackCD: 0, flash: 0, knock: 0, vx: 0, vz: 0 }];
  const before = s.actor.x;
  step(s, {}, 0.06);
  assert.equal(s.hazard.stage, "active");
  assert.notEqual(s.actor.vx, 0);
  step(s, {}, 0.06);
  assert.notEqual(s.actor.x, before);
});

test("windanchor: the first marked approach lane spawns on the visible island face", () => {
  const s = live();
  s.spawnCD = 0.001;
  step(s, {}, 0.01);
  assert.equal(s.enemies.length, 1);
  assert.ok([-3.6, 0, 3.6].some((lane) => Math.abs(s.enemies[0].x - lane) <= 0.25));
  assert.ok(s.enemies[0].z >= 6.7 && s.enemies[0].z <= 7.5);
});

test("windanchor: an enemy shows its windup before a single beacon hit", () => {
  const s = live();
  s.spawned = waveCounts[0];
  const enemy = { id: 99, kind: "scout", x: 0, z: 2, hp: 3, maxHp: 3, speed: 0, windup: 0, attackCD: 0, flash: 0, knock: 0, vx: 0, vz: 0 };
  s.enemies = [enemy];
  const hp = s.hp;
  step(s, {}, 1 / 60);
  assert.ok(enemy.windup > 0);
  assert.equal(s.hp, hp);
  for (let i = 0; i < 64; i++) step(s, {}, 1 / 60);
  assert.equal(s.hp, hp - 1);
  assert.ok(enemy.attackCD > 0);
});

test("windanchor: pause freezes the simulation, retry resets the campaign and saves are bounded", () => {
  const s = live();
  step(s, { moveX: -1 }, 0.05);
  const time = s.time;
  assert.equal(togglePause(s), true);
  step(s, { moveX: 1 }, 0.1);
  assert.equal(s.time, time);
  assert.equal(start(s), true);
  assert.equal(s.phase, "live");
  s.wave = 7;
  s.hp = 0;
  assert.equal(validState(s), true);
  assert.equal(safeLoad(JSON.stringify(s))?.wave, 7);
  assert.equal(safeLoad("{invalid"), null);
  s.wave = 99;
  assert.equal(validState(s), false);
  restart(s, 12);
  assert.equal(s.seed, 12);
  assert.equal(s.wave, 0);
  assert.equal(s.phase, "ready");
});
