import test from "node:test";
import assert from "node:assert/strict";
import {
  chooseUpgrade,
  create,
  legalMoves,
  order,
  repair,
  retryChapter,
  safeLoad,
  start,
  survey,
  togglePause,
  validState,
} from "./leapyard/game.js";

test("leapyard: only an occupied freight can be jumped into an empty in-board station", () => {
  const s = create();
  start(s);
  assert.deepEqual(legalMoves(s), [{ type: "jump", from: 22, middle: 23, to: 24 }]);
  const before = JSON.stringify(s);
  assert.equal(order(s, { type: "jump", from: 22, middle: 19, to: 16 }), false);
  assert.equal(JSON.stringify(s), before);
});

test("leapyard: crossing a hidden fault fails immediately unless the site was repaired", () => {
  const s = create();
  start(s);
  assert.equal(order(s, legalMoves(s)[0]), true);
  assert.equal(s.phase, "lost");
  assert.equal(s.reason, "hazard");
  assert.equal(s.train, 24);
  assert.equal(s.shifts, 1);
});

test("leapyard: scanning either candidate exposes the fault, repair costs a shift, and turns alternate", () => {
  const s = create();
  start(s);
  assert.equal(s.turn, 0);
  assert.equal(s.revealed.length, 0);
  assert.equal(survey(s, s.suspects[1]), true);
  assert.deepEqual(s.revealed, s.suspects);
  assert.equal(s.turn, 1);
  assert.equal(s.shifts, 1);
  assert.equal(repair(s), true);
  assert.equal(s.turn, 0);
  assert.equal(s.shifts, 2);
  assert.equal(s.repaired, true);
  assert.equal(repair(s), false);
});

test("leapyard: every authored chapter has a safe clearing route within its shift budget", () => {
  const routes = [
    [[22, 23, 24], [24, 19, 14], [14, 13, 12]],
    [[14, 13, 12], [12, 11, 10], [10, 15, 20], [20, 21, 22], [22, 23, 24]],
    [[22, 23, 24], [24, 19, 14], [14, 13, 12], [12, 11, 10], [10, 15, 20], [20, 21, 22], [22, 17, 12]],
    [[14, 13, 12], [12, 17, 22], [22, 23, 24], [24, 19, 14], [14, 9, 4], [4, 3, 2], [2, 7, 12], [12, 11, 10], [10, 15, 20]],
  ];
  const s = create(54);
  start(s);
  for (let chapter = 0; chapter < routes.length; chapter++) {
    const route = routes[chapter];
    assert.equal(s.chapter, chapter);
    assert.equal(s.shiftLimit, s.cargo.length + 2 + s.extraShifts);
    assert.equal(survey(s, s.suspects[1]), true);
    assert.equal(repair(s), true);
    for (const [from, middle, to] of route) {
      const move = legalMoves(s).find((candidate) => candidate.from === from && candidate.middle === middle && candidate.to === to);
      assert.ok(move, `chapter ${chapter + 1}: expected ${from}-${middle}-${to}`);
      assert.equal(order(s, move), true);
    }
    assert.equal(s.cargo.length, 0);
    assert.equal(s.train, s.exit);
    assert.equal(s.phase, chapter === routes.length - 1 ? "won" : "interlude");
    if (chapter < routes.length - 1)
      assert.equal(chooseUpgrade(s, chapter % 2 ? "scanner" : "capacity"), true);
  }
  assert.equal(s.phase, "won");
});

test("leapyard: pausing and retrying only resets the current chapter board", () => {
  const s = create();
  start(s);
  assert.equal(survey(s, s.suspects[0]), true);
  assert.equal(repair(s), true);
  assert.equal(order(s, legalMoves(s)[0]), true);
  assert.equal(togglePause(s), true);
  assert.equal(s.phase, "paused");
  assert.equal(togglePause(s), true);
  assert.equal(s.phase, "live");
  s.shifts = s.shiftLimit;
  assert.equal(survey(s, s.suspects[0]), false);
  s.phase = "lost";
  s.reason = "test";
  assert.equal(retryChapter(s), true);
  assert.equal(s.chapter, 0);
  assert.equal(s.cargo.length, 3);
  assert.equal(s.shifts, 0);
});

test("leapyard: chapter expansion and free survey upgrades persist to later shifts", () => {
  const s = create();
  start(s);
  assert.equal(survey(s, s.suspects[0]), true);
  assert.equal(repair(s), true);
  for (const [from, middle, to] of [[22, 23, 24], [24, 19, 14], [14, 13, 12]]) {
    const move = legalMoves(s).find((item) => item.from === from && item.middle === middle && item.to === to);
    assert.equal(order(s, move), true);
  }
  assert.equal(chooseUpgrade(s, "capacity"), true);
  assert.equal(s.extraShifts, 1);
  assert.equal(s.shiftLimit, 8);
  assert.equal(survey(s, s.suspects[1]), true);
  assert.equal(repair(s), true);
  for (const [from, middle, to] of [[14, 13, 12], [12, 11, 10], [10, 15, 20], [20, 21, 22], [22, 23, 24]]) {
    const move = legalMoves(s).find((item) => item.from === from && item.middle === middle && item.to === to);
    assert.equal(order(s, move), true);
  }
  assert.equal(s.phase, "interlude");
  assert.equal(chooseUpgrade(s, "scanner"), true);
  assert.equal(s.chapter, 2);
  assert.equal(s.freeSurvey, true);
  assert.equal(survey(s, s.suspects[0]), true);
  assert.equal(s.shifts, 0);
  assert.equal(s.usedFreeSurvey, true);
});

test("leapyard: corrupted saves and unknown upgrade choices are rejected", () => {
  const s = create();
  assert.equal(validState(s), true);
  assert.equal(safeLoad(JSON.stringify(s)).phase, "ready");
  assert.equal(safeLoad("{bad"), null);
  assert.equal(safeLoad(JSON.stringify({ ...s, turn: 7 })), null);
  start(s);
  assert.equal(chooseUpgrade(s, "capacity"), false);
  assert.equal(survey(s, 0), false);
});
