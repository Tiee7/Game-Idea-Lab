import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const routes = JSON.parse(readFileSync(new URL("../salvo/routes.json", import.meta.url), "utf8"));

// Same timed keyboard holds as the UI. No editing of simulation state to win.
export function replay({ create, step, meta }, slug) {
  test(meta.title + " · complete run, fatal idle, terminal state and restart", () => {
    const s = create();
    const pristine = create();
    step(s, { fire: true }, 0);
    assert.deepEqual(s, pristine);
    for (const [ticks, keys] of routes[slug]) {
      const held = (k) => Number(keys.includes(k));
      const input = {
        x: held("d") - held("a"),
        y: held("s") - held("w"),
        fire: !!held(" "),
        skill: !!held("e"),
        turn: (held(">") - held("<")) * (1 / 60) * 0.45,
      };
      for (let j = 0; j < ticks; j++) {
        assert.equal(s.state, "play");
        step(s, input, 1 / 60);
      }
    }
    assert.equal(s.state, "won");
    assert.ok(s.score > 0 && s.reason && s.hp > 0);
    const idle = create();
    for (let j = 0; j < 2700 && idle.state === "play"; j++) step(idle, {}, 1 / 60);
    assert.equal(idle.state, "lost");
    assert.ok(idle.reason);
    for (const terminal of [s, idle]) {
      const result = structuredClone(terminal);
      step(terminal, { fire: true, skill: true, y: -1 }, 1 / 60);
      assert.deepEqual(terminal, result);
    }
    assert.deepEqual(create(), pristine);
  });
}
