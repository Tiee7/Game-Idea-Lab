import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ANCHORS,
  WAVES,
  connect,
  create,
  chooseRoute,
  dodge,
  load,
  move,
  pulse,
  retry,
  selectAnchor,
  serialize,
  setGuard,
  segmentsIntersect,
  start,
  strike,
  tick,
} from "./frostweave/game.js";

test("frostweave: fixed campaign starts with readable guardian and bounded resources", () => {
  const s = create();
  assert.equal(WAVES, 5);
  assert.equal(ANCHORS.length, 6);
  assert.equal(start(s), true);
  assert.equal(s.phase, "play");
  assert.equal(s.boss.mode, "tell");
  assert.ok(s.boss.timer >= 0.8);
  assert.equal(s.core, 3);
});

test("frostweave: anchored weave spends a charge, rejects duplicate and crossing links", () => {
  const s = create();
  assert.equal(connect(s, 0, 3), true);
  assert.equal(s.energy, 2);
  assert.equal(connect(s, 0, 3), false);
  assert.equal(connect(s, 1, 4), false);
  assert.equal(s.links.length, 1);
  assert.equal(connect(s, 0, 0), false);
  assert.equal(connect(s, 6, 1), false);
});

test("frostweave: interactive anchor selection creates the same valid link", () => {
  const s = create();
  assert.equal(selectAnchor(s, 0), true);
  assert.equal(s.selectedAnchor, 0);
  assert.equal(selectAnchor(s, 3), true);
  assert.deepEqual(s.links, [{ a: 0, b: 3 }]);
  assert.equal(s.selectedAnchor, null);
});

test("frostweave: non-crossing check distinguishes a shared endpoint from a crossing", () => {
  assert.equal(segmentsIntersect(ANCHORS[0], ANCHORS[3], ANCHORS[1], ANCHORS[4]), true);
  assert.equal(segmentsIntersect(ANCHORS[0], ANCHORS[2], ANCHORS[0], ANCHORS[4]), true);
  const s = create();
  assert.equal(connect(s, 0, 2), true);
  assert.equal(connect(s, 0, 4), true);
});

test("frostweave: active weave produces capped light over time", () => {
  const s = create();
  connect(s, 0, 3);
  start(s);
  s.boss.mode = "recover";
  s.boss.timer = 100;
  const before = s.energy;
  tick(s, 5.2);
  assert.equal(s.energy, Math.min(s.energyMax, before + 1));
  tick(s, 20);
  assert.equal(s.energy, s.energyMax);
});

test("frostweave: an aimed line can be dodged during its invulnerability window", () => {
  const s = create();
  start(s);
  s.boss.timer = 0.34;
  const hp = s.player.hp;
  assert.equal(dodge(s, 1, 0), true);
  tick(s, 0.4);
  assert.equal(s.player.hp, hp);
  assert.equal(s.boss.mode, "recover");
});

test("frostweave: guard absorbs a telegraphed hit at the cost of stamina", () => {
  const s = create();
  start(s);
  s.boss.timer = 0.08;
  const hp = s.player.hp;
  const stamina = s.player.stamina;
  assert.equal(setGuard(s, true), true);
  tick(s, 0.11);
  assert.equal(s.player.hp, hp);
  assert.ok(s.player.stamina < stamina);
  assert.equal(s.boss.mode, "recover");
});

test("frostweave: bell line consumes the crossed weave before damaging the core", () => {
  const s = create();
  connect(s, 0, 3);
  start(s);
  s.boss.mode = "tell";
  s.boss.attack = { type: "bell", target: "core" };
  s.boss.timer = 0.03;
  const core = s.core;
  tick(s, 0.07);
  assert.equal(s.core, core);
  assert.equal(s.links.length, 0);
  assert.equal(s.boss.mode, "recover");
});

test("frostweave: light pulse cancels a tell and opens one punish window", () => {
  const s = create();
  start(s);
  s.boss.timer = 0.5;
  const hp = s.boss.hp;
  assert.equal(pulse(s), true);
  assert.equal(s.energy, 1);
  assert.equal(s.boss.mode, "recover");
  s.player.x = s.boss.x.x + 1;
  s.player.z = s.boss.x.z;
  assert.equal(strike(s), true);
  assert.equal(s.boss.hp, hp - 1);
  assert.equal(strike(s), false);
});

test("frostweave: attacks outside recovery and strikes out of reach are rejected", () => {
  const s = create();
  start(s);
  assert.equal(strike(s), false);
  s.boss.mode = "recover";
  s.boss.timer = 1;
  assert.equal(strike(s), false);
  s.player.x = s.boss.x.x + 1;
  s.player.z = s.boss.x.z;
  assert.equal(strike(s), true);
  assert.equal(s.boss.punished, true);
});

test("frostweave: stamina and arena limits constrain movement and dodge", () => {
  const s = create();
  start(s);
  s.player.x = 4.9;
  s.player.z = 0;
  move(s, 1, 0, 2);
  assert.ok(Math.hypot(s.player.x, s.player.z) <= 5.051);
  const stamina = s.player.stamina;
  assert.equal(dodge(s, 1, 0), true);
  assert.equal(s.player.stamina, stamina - 32);
  assert.equal(dodge(s, 1, 0), false);
});

test("frostweave: route command gives exactly its advertised support effect", () => {
  const s = create();
  start(s);
  s.phase = "between";
  s.core = 2;
  assert.equal(chooseRoute(s, "keeper"), true);
  assert.equal(s.core, 3);
  assert.equal(s.wardReady, true);
  assert.equal(s.wave, 1);
  assert.equal(s.phase, "play");
  s.phase = "between";
  const max = s.energyMax;
  assert.equal(chooseRoute(s, "weaver"), true);
  assert.equal(s.energyMax, max + 1);
});

test("frostweave: defeated core ends the wave, while retry consumes one oath flame", () => {
  const s = create();
  start(s);
  s.core = 1;
  s.boss.mode = "tell";
  s.boss.attack = { type: "bell", target: "core" };
  s.boss.timer = 0.01;
  s.wardReady = false;
  tick(s, 0.06);
  assert.equal(s.phase, "retry");
  assert.equal(retry(s), true);
  assert.equal(s.lives, 2);
  assert.equal(s.wave, 0);
  assert.equal(s.core, 3);
  assert.equal(retry(s), false);
});

test("frostweave: all five waves can be cleared, with the last producing a win", () => {
  const s = create();
  start(s);
  for (let wave = 0; wave < WAVES; wave++) {
    if (wave > 0) assert.equal(chooseRoute(s, wave % 2 ? "weaver" : "keeper"), true);
    s.player.x = s.boss.x.x + 1;
    s.player.z = s.boss.x.z;
    s.boss.mode = "recover";
    s.boss.punished = false;
    s.boss.hp = 1;
    assert.equal(strike(s), true);
    assert.equal(s.phase, wave === WAVES - 1 ? "won" : "between");
  }
  assert.equal(s.wave, WAVES - 1);
  assert.ok(s.score > 0);
});

test("frostweave: save pauses, resumes and rejects crossed or malformed networks", () => {
  const s = create();
  connect(s, 0, 3);
  start(s);
  const saved = load(serialize(s));
  assert.equal(saved.phase, "paused");
  assert.equal(saved.player.guard, false);
  assert.equal(saved.links.length, 1);
  const broken = structuredClone(saved);
  broken.links.push({ a: 1, b: 4 });
  assert.equal(load(broken), null);
  assert.equal(load("{"), null);
});

