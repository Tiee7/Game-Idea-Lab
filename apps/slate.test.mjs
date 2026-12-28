import test from "node:test";
import assert from "node:assert/strict";
import {
  start,
  duration,
  advance,
  select,
  launch,
  parry,
  shift,
  windowState,
  rotated,
  options,
  levels,
} from "./slate/game.js";

test("The train can escape every station, including spending coal to shunt a whole column", () => {
  const routes = [
    " 2 1 0 0 0",
    " 1u2 2u1 0 0",
    " 0 1 0 1 2 1 1",
    " 2d1 2 2 2 1 0",
    " 0 0 0 1 1u1 0 0 1",
  ];
  for (const [i, path] of routes.entries()) {
    const s = start(i);
    assert.ok(launch(s));
    for (let j = 0; j < path.length; j += 2) {
      if (path[j] !== " ") {
        assert.ok(shift(s, path[j] === "u" ? -1 : 1));
        assert.equal(shift(s, 1), false);
      }
      assert.ok(select(s, Number(path[j + 1])));
      advance(s, duration(s) * 0.8);
      assert.equal(windowState(s), "live");
      assert.ok(parry(s));
      advance(s, 0.84);
    }
    assert.equal(s.phase, "won");
    assert.ok(s.fuel >= levels[i].need);
  }
});
test("An early tap, a hit and a late tap have distinct consequences", () => {
  for (const [time, outcome, hp] of [
    [0.32, "early", 2],
    [0.72, "block", 3],
    [0.96, "late", 2],
    [1.02, "late", 2],
  ]) {
    const s = start();
    launch(s);
    advance(s, duration(s) * time);
    parry(s);
    assert.equal(s.result, outcome);
    assert.equal(s.hp, hp);
    assert.equal(parry(s), false);
  }
});
test("No legal gate move ends the journey despite intact armor", () => {
  const s = start();
  s.columns = ["1##", "GGG"];
  launch(s);
  select(s, 0);
  advance(s, 2);
  parry(s);
  assert.equal(s.hp, 3);
  assert.deepEqual(options(s), []);
  assert.equal(s.phase, "lost");
});
test("A legal shunt survives a blocked junction", () => {
  const s = start();
  s.columns = ["2##", "##1", "GGG"];
  launch(s);
  select(s, 0);
  advance(s, 2);
  parry(s);
  assert.equal(s.phase, "rest");
  assert.equal(s.row, -1);
  assert.ok(shift(s, 1));
  assert.equal(s.row, 0);
  assert.equal(s.columns[1], rotated("##1", 1));
  assert.equal(s.fuel, 1);
});
