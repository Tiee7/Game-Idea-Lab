import { test } from "node:test";
import assert from "node:assert/strict";
import { chapters, links, act, create, resume, storm } from "./ward/game.js";
test("ward: all five trips are winnable using real defenses and flight paths", () => {
  const paths = [
    [1, 1, 3, 3, 6, 6, 8, 8],
    [2, 2, 4, 0, 1, 2, "charge", 4, 7, 7, 8, 8],
    [2, "dodge", 1, 2, 5, "dodge", "charge", 5, 4, 4, 3, 3, 6, 6, "charge", "dodge", 8, 8],
    [1, "dodge", "charge", 1, 4, 0, 2, 1, "charge", "dodge", "charge", 4, 7, 7, 8, 8],
    [2, "dodge", 1, 2, 5, 5, "charge", 2, 4, 4, 1, 1, "charge", 4, 3, 3, 6, 6, "charge", "dodge", 8, 8],
  ];
  chapters.forEach((_, i) => {
    const s = create(i);
    for (const step of paths[i]) assert(act(s, step));
    assert.equal(s.status, "won");
    assert.deepEqual(resume(i, s.history), s);
    assert.equal(s.here, 8);
  });
});
test("ward: lightning hits a moving boat, ducking preserves the completed bridge", () => {
  const s = create();
  assert(storm(s).includes(2));
  assert(act(s, 2));
  assert(!act(s, "charge"));
  const saved = resume(0, s.history);
  act(s, 2);
  assert.equal(s.status, "lost");
  assert.equal(s.event, "storm");
  act(saved, "dodge");
  assert(!storm(saved).includes(2));
  act(saved, "charge");
  act(saved, 2);
  assert.equal(saved.here, 2);
  assert.equal(saved.bridges.length, 1);
});
test("ward: forge costs and finite rounds", () => {
  const s = create();
  assert(!act(s, 4));
  assert(act(s, "forge"));
  assert.equal(s.mana, 5);
  assert.equal(links(s)[1].cost, 1);
  act(s, "dodge");
  assert(!act(s, "forge"));
  while (s.status === "build") {
    act(s, "charge");
    act(s, "dodge");
  }
  assert.equal(s.status, "lost");
  assert.equal(s.round, 6);
  assert(!resume(1, [3, 2]));
  assert(!resume(0, [{}]));
});
