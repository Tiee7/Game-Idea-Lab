import test from "node:test";
import assert from "node:assert/strict";
import {
  begin,
  clear,
  advance,
  plan,
  ports,
  sees,
  beam,
  cue,
  decoy,
  travel,
  restore,
  salvage,
  buy,
  next,
  slots,
  capacity,
  choices,
} from "./horizon/game.js";

test("Every pair of landmarks has a navigable route, checked segment by segment", () => {
  for (const a of ports)
    for (const b of ports) {
      let p = a.dock;
      for (const target of plan(p, b.dock).route) {
        assert.ok(clear(p, target, 10));
        p = target;
      }
      assert.deepEqual(p, b.dock);
    }
  assert.equal(plan(ports[0].dock, [485, 367]), null);
});
test("Both reef shadows and facing direction prevent detection", () => {
  for (const [x, y] of [
    [485, 367],
    [825, 429],
  ]) {
    const rival = { x: x - 120, y, angle: 0, reach: 400 };
    assert.ok(!sees(rival, [x + 100, y]));
    assert.ok(sees(rival, [x - 90, y]));
    assert.ok(!sees(rival, [x - 145, y]));
    assert.ok(beam(rival, 0)[0] < x);
  }
});
test("Two different routes, the remaining waves and port checkpoints", () => {
  const route = [
    [1, 6, 0],
    [1, 3, 0],
    [4, 5, 0],
    [1, 3, 2, 0],
    [6, 5, 4, 0],
  ];
  let s = begin();
  for (const [wave, order] of route.entries()) {
    assert.equal(s.wave, wave);
    for (const id of order) {
      assert.ok(travel(s, id));
      let count = 0;
      while (s.phase === "sail" && count++ < 200) {
        advance(s, 0.1);
        if (cue(s) === "hit") decoy(s);
      }
      if (id) {
        assert.ok(salvage(s, 0));
        assert.equal(s.phase, "chart");
        const t = restore(s);
        assert.deepEqual(t.cargo, s.cargo);
        assert.equal(t.hp, s.hp);
        s = t;
      }
    }
    assert.equal(s.phase, wave === 4 ? "won" : "dock");
    assert.ok(slots(s) <= capacity(s));
    for (const id of [1, 0, 2]) buy(s, id);
    if (wave < 4) assert.ok(next(s));
  }
  assert.throws(() => restore({ ...s, wave: 0 }));
});
test("Landing after an interception preserves the patrol cooldown across reloads", () => {
  const s = begin();
  for (const id of [1, 6]) {
    assert.ok(travel(s, id));
    for (let i = 0; i < 100 && s.phase === "sail"; i++) {
      advance(s, 0.1);
      if (cue(s) === "hit") decoy(s);
    }
    assert.ok(salvage(s, 1));
  }
  assert.ok(s.cool > 0);
  assert.equal(restore({ ...s, cool: undefined }).cool, 0);
  assert.throws(() => restore({ ...s, cool: 999 }));
  const loaded = restore(s);
  assert.equal(loaded.cool, s.cool);
  for (const state of [s, loaded]) {
    assert.ok(travel(state, 0));
    assert.equal(cue(state), "idle");
    advance(state, 2);
    assert.equal(state.phase, "dock");
    assert.equal(state.hp, 4);
  }
});
test("Early, well-timed and missed countermeasures have different results", () => {
  for (const [delay, result] of [
    [0.12, "early"],
    [1.1, "hit"],
    [1.7, "late"],
  ]) {
    const s = begin();
    travel(s, 3);
    s.shot = 0.001;
    advance(s, delay);
    decoy(s);
    assert.equal(s.result, result);
    assert.equal(s.hp, result === "hit" ? 4 : 3);
  }
});
test("A landing can exhaust every viable return; large cargo cannot overflow", () => {
  const s = begin();
  s.fuel = 224;
  travel(s, 1);
  advance(s, 3);
  assert.ok(salvage(s, 1));
  assert.equal(s.phase, "lost");
  const t = begin();
  t.goal = 3;
  t.phase = "loot";
  t.cargo = [{ count: 3 }];
  assert.equal(choices(t).length, 1);
  assert.equal(choices(t)[0].count, 1);
});
