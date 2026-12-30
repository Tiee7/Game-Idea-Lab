import { strict as assert } from "node:assert";
import { test } from "node:test";

// Replay only the physical keys, sampling the situation every 150 ms.
// No direct assignment to game state or privileged access to hit tests.
export function steer(s, x, v = 0.1, dead = 45) {
  return Math.abs(x - s.x - s.v * v) < dead ? "" : x > s.x + s.v * v ? "d" : "a";
}
export function hold(step, s, keys, count = 1, aim) {
  const i = {
    x: +keys.includes("d") - keys.includes("a"),
    y: +keys.includes("s") - keys.includes("w"),
    fire: keys.includes(" "),
    skill: keys.includes("e"),
    aiming: !!aim,
    ax: aim?.[0],
    ay: aim?.[1],
  };
  for (let n = 0; n < count; n++) step(s, i, 1 / 60);
}
export function prove(game, plan) {
  const { create, step, meta } = game;
  function replay(strategy) {
    const s = create();
    let keys = "";
    for (let n = 0; n < 4200 && s.state === "play"; n++) {
      if (n % 9 === 0) keys = strategy(s);
      hold(step, s, keys);
      assert.ok(s.hp >= 0 && s.hp <= s.maxHp && s.ready >= 0 && s.ready <= 1);
      assert.ok(Number.isInteger(s.score) && s.score >= 0);
    }
    assert.ok(s.reason);
    const terminal = structuredClone(s);
    hold(step, s, " ead", 5);
    assert.deepEqual(s, terminal);
    return s;
  }
  test(meta.title + " 走位与时机可通关，重试可复现", () => {
    const s = replay(plan);
    assert.equal(s.state, "won");
    assert.ok(s.hp && s.score);
    assert.deepEqual(replay(plan), s);
  });
  test(meta.title + " 放置和站桩连按都不能通关", () => {
    for (const keys of ["", " e"]) assert.equal(replay(() => keys).state, "lost");
  });
}
