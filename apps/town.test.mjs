import test from "node:test";
import assert from "node:assert/strict";
import {
  begin,
  snapshot,
  restore,
  duration,
  windowRange,
  cue,
  choose,
  turn,
  trace,
  upgrade,
  advance,
  hit,
  depart,
  dawn,
  ending,
} from "./town/game.js";
const paths = ["122445", "113346", "3466", "1335", "134466", "466", "122445"];
function connect(s) {
  for (const i of s.fog) turn(s, i);
  for (const i of paths[s.day]) assert.ok(turn(s, Number(i)));
  assert.equal(trace(s).valid, true);
  assert.ok(depart(s));
}
function play(visit, invest, expected) {
  let s = begin(),
    days = [];
  for (let i = 0; i < 7; i++) {
    assert.ok(choose(s, visit));
    if (invest) upgrade(s);
    connect(s);
    for (let j = 0; j < 3; j++) {
      advance(s, windowRange(s)[0] * duration(s) + 0.17);
      assert.equal(cue(s), "hit");
      assert.ok(hit(s));
      days[i] = snapshot(s);
      const t = restore({ days, time: s.time, rest: s.rest });
      assert.equal(t.delivered, s.delivered);
      assert.equal(t.cash, s.cash);
      assert.equal(t.phase, s.phase);
      assert.deepEqual(t.journal, s.journal);
      s = t;
      if (j < 2) advance(s, 0.75);
    }
    if (i < 6) assert.ok(dawn(s));
  }
  assert.equal(ending(s), expected);
  assert.equal(s.marks, 21);
}
test("Completed routes, all 21 stamps and the journal survive restore", () => {
  play(true, true, "七户人家的钥匙");
  play(false, true, "缆车公司的合伙人");
  play(true, false, "迟到的委任状");
});
test("Hidden station orientation is not changed by its reveal", () => {
  const s = begin();
  choose(s, false);
  const i = s.fog[0],
    p = s.pointer[i];
  assert.ok(turn(s, i));
  assert.equal(s.pointer[i], p);
  assert.ok(!s.fog.includes(i));
  assert.equal(turn(s, 0), false);
  assert.equal(depart(s), false);
  for (let j = 0; j < 3; j++) turn(s, i);
  assert.equal(s.pointer[i], p);
});
test("The fox claims missed, early and late stamps", () => {
  const s = begin();
  choose(s, true);
  connect(s);
  hit(s);
  assert.equal(hit(s), false);
  advance(s, 0.76 + duration(s) * 0.96);
  hit(s);
  advance(s, 4);
  assert.deepEqual(s.grades, ["early", "late", "late"]);
  assert.equal(s.fox, 3);
  assert.equal(s.phase, "dusk");
});
test("Invalid snapshots cannot mint an extra upgrade", () => {
  const s = begin();
  choose(s, true);
  assert.throws(() => restore({ days: [{ ...snapshot(s), capacity: 4 }] }));
});
