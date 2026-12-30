import test from "node:test";
import assert from "node:assert/strict";
import {
  beatLength,
  choose,
  create,
  partnerStepReady,
  pause,
  pulse,
  safeLoad,
  start,
  step,
  stepPartner,
  tetherActive,
} from "./starward/game.js";

test("starward: deterministic campaign, fixed-point movement and exact pause/resume", () => {
  const a = create(41);
  const b = create(41);
  assert.deepEqual(a, b);
  assert.equal(start(a), true);
  step(a, { x: 1, y: 0 });
  assert.ok(a.player.x > 460);
  assert.equal(pause(a), true);
  const frozen = structuredClone(a);
  step(a, { x: 0, y: -1 });
  assert.deepEqual(a, frozen);
  assert.equal(pause(a), true);
  step(a, { x: 0, y: -1 });
  assert.ok(a.player.y < frozen.player.y);
});

test("starward: one pulse per beat distinguishes perfect, steady, early and repeated input", () => {
  const s = create(1);
  start(s);
  assert.equal(pulse(s).quality, "perfect");
  assert.equal(pulse(s).quality, "repeat");
  s.elapsed = beatLength + 0.18;
  assert.equal(pulse(s).quality, "good");
  s.elapsed = beatLength * 2 + 0.3;
  assert.equal(pulse(s).quality, "early");
  assert.equal(s.discord, 1);
  s.elapsed = beatLength * 3 + 0.3;
  assert.equal(pulse(s).quality, "early");
  assert.equal(s.discord, 2);
  s.elapsed = beatLength * 4 + 0.3;
  assert.equal(pulse(s).quality, "early");
  assert.equal(s.embers, 2);
  assert.equal(s.discord, 0);
});

test("starward: linked line hits several units, while a broken thread cannot hit at range", () => {
  const s = create(2);
  start(s);
  s.enemies = [
    { type: "shard", x: 460, y: 312, hp: 1, max: 1, radius: 10, speed: 20, shell: 0, flash: 0, angle: 0 },
    { type: "veil", x: 460, y: 275, hp: 2, max: 2, radius: 13, speed: 20, shell: 0, flash: 0, angle: 0 },
  ];
  s.spawned = 2;
  assert.equal(tetherActive(s), true);
  const hit = pulse(s);
  assert.equal(hit.quality, "perfect");
  assert.equal(hit.hits, 2);
  assert.equal(s.kills, 2);
  assert.equal(s.enemies[1].hp, 0);

  const broken = create(3);
  start(broken);
  broken.player.x = 760;
  broken.player.y = 310;
  broken.enemies = [{ type: "shard", x: 560, y: 225, hp: 1, max: 1, radius: 10, speed: 20, shell: 0, flash: 0, angle: 0 }];
  assert.equal(tetherActive(broken), false);
  assert.equal(pulse(broken).hits, 0);
  assert.equal(broken.enemies[0].hp, 1);
});

test("starward: partner shifts one connected node per beat; Tandem drafts a second step", () => {
  const s = create(4);
  start(s);
  assert.equal(partnerStepReady(s), true);
  assert.equal(stepPartner(s, 1), true);
  assert.equal(s.partner.node, 1);
  assert.equal(partnerStepReady(s), false);
  assert.equal(stepPartner(s, -1), false);
  s.build.push("tandem");
  s.elapsed = beatLength;
  assert.equal(stepPartner(s, -1), true);
  assert.equal(stepPartner(s, -1), true);
  assert.equal(stepPartner(s, -1), false);
  assert.equal(s.partner.node, 7);
});

test("starward: clearing chapters offers three distinct runes and advances the campaign", () => {
  const s = create(5);
  start(s);
  for (const size of [4, 5, 5]) {
    s.spawned = size;
    s.enemies = [];
    step(s, {}, 1 / 60);
    assert.equal(s.phase, "draft");
    assert.equal(s.offers.length, 3);
    assert.equal(new Set(s.offers).size, 3);
    assert.equal(choose(s, "not-offered"), false);
    assert.equal(choose(s, s.offers[0]), true);
  }
  assert.equal(s.wave, 4);
  assert.equal(s.chapter, 2);
  assert.equal(s.phase, "live");
  assert.equal(s.build.length, 3);
});

test("starward: perfect timing opens the Nullstar shell; steady timing cannot", () => {
  const s = create(6);
  start(s);
  s.wave = 6;
  s.chapter = 3;
  s.spawned = 6;
  s.enemies = [{ type: "nullstar", x: 460, y: 292, hp: 15, max: 15, radius: 25, speed: 13, shell: 3, flash: 0, angle: 0 }];
  s.elapsed = beatLength + 0.18;
  assert.equal(pulse(s).quality, "good");
  assert.equal(s.enemies[0].shell, 3);
  s.elapsed = beatLength * 2;
  assert.equal(pulse(s).quality, "perfect");
  assert.equal(s.enemies[0].shell, 2);
  assert.equal(s.enemies[0].hp, 15);
});

test("starward: breached core uses its shield first; close contact and three misses exhaust embers", () => {
  const s = create(7);
  start(s);
  s.spawned = 1;
  s.enemies = [{ type: "brute", x: 460, y: 330, hp: 3, max: 3, radius: 17, speed: 18, shell: 0, flash: 0, angle: 0 }];
  step(s, {}, 1 / 60);
  assert.equal(s.core.shield, 0);
  assert.equal(s.core.hp, 8);

  const contact = create(8);
  start(contact);
  contact.spawned = 1;
  contact.enemies = [{ type: "shard", x: contact.player.x, y: contact.player.y, hp: 1, max: 1, radius: 10, speed: 10, shell: 0, flash: 0, angle: 0 }];
  step(contact, {}, 1 / 60);
  assert.equal(contact.embers, 2);
  assert.ok(contact.player.invulnerable > 0);

  const miss = create(9);
  start(miss);
  for (let i = 0; i < 3; i++) {
    miss.elapsed = beatLength * i + 0.3;
    pulse(miss);
  }
  assert.equal(miss.embers, 2);
  assert.equal(miss.discord, 0);
  assert.equal(miss.phase, "live");
});

test("starward: save validation preserves a resumable wave and rejects corrupt states", () => {
  const s = create(10);
  start(s);
  s.wave = 4;
  s.chapter = 2;
  s.player.x += 18;
  const restored = safeLoad(JSON.stringify(s));
  assert.deepEqual(restored, s);
  assert.equal(safeLoad("not json"), null);
  assert.equal(safeLoad({ ...s, wave: 99 }), null);
  assert.equal(safeLoad({ ...s, partner: { node: 9 } }), null);
});

test("starward: a deterministic six-wave route can defeat the final boss and keep the core lit", () => {
  const s = create(123);
  start(s);
  const priority = ["reach", "bloom", "cadence", "aegis", "mend", "tandem"];
  for (let frame = 0; frame < 60 * 120 && !["won", "lost"].includes(s.phase); frame++) {
    if (s.phase === "draft") {
      const choice = priority.find((id) => s.offers.includes(id));
      assert.ok(choice);
      assert.equal(choose(s, choice), true);
      continue;
    }
    const target = [...s.enemies].sort((a, b) =>
      Math.hypot(a.x - s.player.x, a.y - s.player.y) - Math.hypot(b.x - s.player.x, b.y - s.player.y),
    )[0];
    let x = 0, y = 0;
    if (target) {
      const distance = Math.hypot(target.x - s.player.x, target.y - s.player.y) || 1;
      if (distance > 54) {
        x = (target.x - s.player.x) / distance;
        y = (target.y - s.player.y) / distance;
      }
    }
    step(s, { x, y });
    const beat = Math.floor(s.elapsed / beatLength);
    if (s.phase === "live" && s.pulseBeat !== beat && s.elapsed % beatLength < 0.025) pulse(s);
  }
  assert.equal(s.phase, "won");
  assert.equal(s.wave, 6);
  assert.equal(s.core.hp > 0, true);
  assert.equal(s.embers > 0, true);
  assert.equal(s.enemies.length, 0);
  assert.equal(s.build.length, 5);
});
