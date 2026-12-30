import { test } from "node:test";
import assert from "node:assert/strict";
import { courses, create, contact, fire, start, step, pause, sight, output } from "./kinetic/game.js";
test("kinetic: each cup has a clear winning line using the same drag controller", () => {
  courses.forEach((c, i) => {
    const s = create(i);
    start(s);
    for (let round = 0; round < c.targets.length; round++) {
      for (let f = 0; f < 360; f++) {
        if (sight(s).reason === "score") break;
        step(s, 1 / 60, [4.11 * Math.sin((0.87 * f) / 60), 3.92]);
      }
      assert.equal(sight(s).reason, "score", c.name);
      const power = output(s);
      assert(fire(s));
      assert(!fire(s));
      step(s, 1);
      assert.equal(output(s), power + 1);
    }
    assert.equal(s.status, "won");
  });
});
test("kinetic: high speed motion cannot tunnel through a trap", () => {
  const s = create();
  start(s);
  step(s, 3, [-5.2, 1.78]);
  assert.equal(s.status, "lost");
  assert(contact([0, 3], [0, 0], [2, 1], 0.4) === null);
  assert(contact([0, 0], [0, 0], [0, 0], 0.5) === 0);
});
test("kinetic: the goalkeeper can deny every shot, pause preserves flight", () => {
  const s = create();
  start(s);
  step(s, Math.PI / (2 * courses[0].keeper));
  assert.equal(sight(s).reason, "keeper");
  while (s.shots) {
    assert(fire(s));
    pause(s);
    step(s, 4);
    assert.equal(s.ball.progress, 0);
    pause(s);
    step(s, 1);
  }
  assert.equal(s.status, "lost");
  assert.equal(s.points, 0);
});
