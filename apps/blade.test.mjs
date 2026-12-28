import { test } from "node:test";
import assert from "node:assert/strict";
import { begin, tick, action, guards, step, danger, arena, dist } from "./blade/game.js";

function until(s, condition, input = () => {}) {
  for (let i = 0; i < 45 / step; i++) {
    if (condition()) return;
    input();
    tick(s);
  }
  assert.fail("duel did not reach expected state");
}

test("wind court: timed counters break guards and let the player clear three duels", () => {
  const s = begin();
  assert.ok(action(s, "slash"));
  until(s, () => !s.action);
  assert.equal(s.foe.hp, guards[0].hp);
  until(s, () => s.foe.phase === "windup" && s.foe.timer <= danger);
  assert.ok(action(s, "parry"));
  until(s, () => s.foe.phase === "stunned");
  assert.ok(action(s, "slash"));
  until(s, () => !s.action);
  assert.equal(s.foe.hp, guards[0].hp - 3);
  until(s, () => s.status !== "playing", () => {
    if (s.foe.phase === "windup" && s.foe.timer <= danger) action(s, "parry");
    if (s.foe.phase === "stunned") action(s, "slash");
  });
  assert.equal(s.status, "won");
  assert.equal(s.round, guards.length - 1);
  assert.equal(s.hero.hp, 5);
  assert.ok(s.deflects >= 3);
  assert.equal(action(s, "slash"), false);
});

test("wind court: premature parry has a recovery cost and slashing alone is unsafe", () => {
  const s = begin();
  until(s, () => s.foe.phase === "windup" && s.foe.timer <= 0.4);
  assert.ok(action(s, "parry"));
  assert.equal(action(s, "dodge"), false);
  until(s, () => s.foe.phase === "rest");
  assert.equal(s.hero.hp, 4);
  const spam = begin();
  until(spam, () => spam.status !== "playing", () => action(spam, "slash"));
  assert.equal(spam.status, "lost");
  assert.equal(spam.hero.hp, 0);
});

test("wind court: dodging evades the blow, respects arena edges and pause freezes movement", () => {
  const s = begin();
  until(s, () => s.foe.phase === "windup" && s.foe.timer <= 0.21);
  assert.ok(action(s, "dodge"));
  until(s, () => s.foe.phase === "rest");
  assert.equal(s.hero.hp, 5);
  assert.ok(s.hero.x > 1);
  s.status = "paused";
  const frozen = structuredClone(s);
  tick(s, 1, 0);
  assert.deepEqual(s, frozen);
  s.status = "playing";
  for (let i = 0; i < 1200; i++) {
    tick(s, 0, -1);
    assert.ok(Math.hypot(s.hero.x, s.hero.z) <= arena + 1e-8);
    assert.ok(dist(s.hero, s.foe) >= 1.349);
  }
});
