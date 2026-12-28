import { test } from "node:test";
import assert from "node:assert/strict";
import {
  rooms,
  advance,
  enter,
  select,
  exchange,
  cast,
  parry,
  timing,
  lit,
  recovery,
  restore,
  snapshot,
  onward,
} from "./vault/game.js";
const route = ["12123", "123213", "123231", "2123113", "12312331", "123231231"];
function deflect(s, n) {
  assert.equal(select(s, +n - 1), true);
  assert.ok(cast(s));
  const t = timing(s);
  advance(s, t.open + 0.02);
  assert.ok(lit(s));
  assert.ok(parry(s));
  advance(s, recovery);
}
test("Sunless Vault • every chamber has an ordered quota solution without sand", () => {
  for (const [i, choices] of route.entries()) {
    const s = enter(i, 3, 0);
    for (const n of choices) deflect(s, n);
    assert.equal(s.phase, "clear");
    assert.deepEqual(
      s.stacks.map((t) => t.length),
      rooms[i].quota,
    );
    assert.ok(s.stacks.every((t) => t.every((n, j) => !j || n > t[j - 1])));
    if (i < 5) {
      assert.equal(onward(s, "swap").swaps, 1);
      assert.equal(onward(s, "shield").hp, 4);
    } else assert.equal(onward(s, "swap"), null);
  }
});
test("Sunless Vault • early, first possible tick and timeout are distinct", () => {
  const s = enter();
  assert.equal(cast(s), false);
  select(s, 0);
  cast(s);
  assert.equal(exchange(s), false);
  advance(s, timing(s).open - 0.001);
  parry(s);
  assert.equal(s.hp, 2);
  assert.equal(s.verdict, "early");
  assert.equal(s.queue[0], 3);
  advance(s, recovery);
  select(s, 0);
  cast(s);
  advance(s, timing(s).open);
  parry(s);
  advance(s, recovery);
  assert.deepEqual(s.stacks[0], [3]);
  assert.equal(select(s, 0), false);
  for (let i = 0; i < 2; i++) {
    select(s, 1);
    cast(s);
    advance(s, timing(s).duration);
    assert.equal(s.verdict, "late");
    assert.equal(parry(s), false);
    advance(s, recovery);
  }
  assert.equal(s.phase, "lost");
  assert.equal(enter(s.index).hp, 3);
});
test("Sunless Vault • frozen planning, exchange and safe save at the attack boundary", () => {
  const s = enter(1);
  const before = snapshot(s);
  advance(s, 60);
  assert.deepEqual(s, before);
  assert.equal(exchange(s), true);
  assert.equal(exchange(s), false);
  assert.deepEqual(s.queue.slice(0, 2), [2, 4]);
  select(s, 1);
  cast(s);
  advance(s, 0.85);
  const resumed = restore(snapshot(s));
  assert.equal(resumed.phase, "plan");
  assert.equal(resumed.hp, 3);
  assert.deepEqual(resumed.queue, s.queue);
  assert.equal(resumed.pick, 1);
  assert.equal(restore({ ...resumed, stacks: [[4], [], []] }), null);
});
test("Sunless Vault • trapped behind larger runes, no legal move remains", () => {
  const s = enter(0, 3, 0);
  for (const n of "132") deflect(s, n);
  assert.equal(s.phase, "stuck");
  const t = enter(0);
  for (const n of "132") deflect(t, n);
  assert.equal(t.phase, "plan");
  assert.ok(exchange(t));
  assert.equal(t.queue[0], 5);
});
