import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
const routes = JSON.parse(readFileSync(new URL("./routes.json", import.meta.url)));
export const idle = { x: 0, y: 0, turn: 0, ax: 0.5, ay: 0.46, aiming: false, fire: false, skill: false };
export function run({ step }, s, n, input = {}) {
  for (let j = 0; j < n; j++) step(s, { ...idle, ...input }, 1 / 60);
}
export function check(game, slug) {
  test(slug + " · win from the start using just controls", () => {
    const s = game.create();
    for (const [n, keys, ax, ay] of routes[slug]) {
      assert.equal(s.state, "play");
      const hit = (k) => +keys.includes(k);
      run(game, s, n, {
        x: hit("d") - hit("a"),
        y: hit("s") - hit("w"),
        fire: !!hit(" "),
        skill: !!hit("e"),
        ax,
        ay,
        aiming: true,
      });
    }
    assert.equal(s.state, "won");
    assert.ok(s.hp > 0 && s.score > 0 && s.reason);
    const result = structuredClone(s);
    run(game, s, 120);
    assert.deepEqual(s, result);
  });
  test(slug + " · idle and stationary fire lose, invalid step ignored, retry clean", () => {
    const original = game.create();
    for (const input of [idle, { skill: true, fire: true }]) {
      const s = game.create();
      game.step(s, idle, 0);
      assert.deepEqual(s, original);
      run(game, s, 6000, input);
      assert.equal(s.state, "lost");
      assert.ok(s.reason);
      const result = structuredClone(s);
      run(game, s, 30, { fire: true, x: -1 });
      assert.deepEqual(s, result);
    }
    assert.deepEqual(game.create(), original);
  });
}
