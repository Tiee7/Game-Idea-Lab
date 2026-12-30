import assert from "node:assert/strict";
import { test } from "node:test";

// Only player inputs, sampled at five adjustments a second. Keeping the
// successful path here allows browser tests to replay it through the UI.
function controls(p = {}, keys = " ") {
  const ax = +Math.max(0.05, Math.min(0.95, (p.x ?? 500) / 1000)).toFixed(3);
  const ay = +Math.max(0.06, Math.min(0.94, (p.y ?? 300) / 650)).toFixed(3);
  const held = (k) => Number(keys.includes(k));
  return { ax, ay, x: held("d") - held("a"), y: held("s") - held("w"), fire: !!held(" "), skill: !!held("e") };
}

export function run(game, s, frames, i = {}) {
  for (let n = 0; n < frames; n++) game.step(s, i, 1 / 60);
  return s;
}

export function testFlight(game, pilot) {
  const { title } = game.meta;
  test(title + " • playable win, score and final-frame freeze", () => {
    const s = game.create();
    for (let n = 0; n < 250 && s.state === "play"; n++) {
      run(game, s, 12, controls(...pilot(s)));
      assert.ok(s.hp >= 0 && s.hp <= s.maxHp && s.ready >= 0 && s.ready <= 1);
    }
    assert.equal(s.state, "won");
    assert.ok(s.score > 0 && s.reason);
    assert.deepEqual(run(game, structuredClone(s), 12, controls({}, " e")), s);
  });
  test(title + " • idle and holding center fire + special both fail, clean retry", () => {
    for (const key of ["", " e"]) {
      const original = game.create();
      const s = run(game, game.create(), 2400, controls({}, key));
      assert.equal(s.state, "lost", key);
      assert.equal(s.hp, 0);
      assert.ok(s.reason);
      assert.deepEqual(run(game, structuredClone(s), 12, controls()), s);
      assert.deepEqual(game.create(), original);
    }
  });
}
