import test from "node:test";
import assert from "node:assert/strict";
import {
  generate,
  begin,
  player,
  routes,
  scan,
  dive,
  canEquip,
  equip,
  restore,
  set,
} from "./shoals/game.js";

test("Nacre Below • alternate operators and allow only one scan per diver per depth", () => {
  const s = begin();
  assert.equal(routes(s)[0].reward, null);
  assert.ok(scan(s, 0));
  assert.ok(routes(s)[0].reward);
  assert.equal(scan(s, 1), false);
  assert.ok(dive(s, 0));
  assert.equal(player(s), 1);
  assert.equal(routes(s)[2].conflict, true);
  assert.equal(dive(s, 2), false);
  assert.ok(scan(s, 5));
  assert.ok(dive(s, 5));
  assert.equal(player(s), 0);
  assert.equal(scan(s, 4), false);
  assert.equal(routes(s)[1].valid, false);
  assert.ok(dive(s, 4));
  assert.deepEqual(set(s), []);
  assert.ok(routes(s)[1].valid);
});
test("Nacre Below • 72 varied charts can complete all 30 descents without inspecting hidden loot", () => {
  for (let seed = 1; seed <= 72; seed++) {
    const s = begin(seed);
    for (let step = 0; step < 30; step++) {
      if (s.phase === "draft") {
        const gear = canEquip(s, 0) ? 0 : s.air < 6 ? 1 : 2;
        assert.ok(equip(s, gear));
      }
      const [entry] = routes(s)
        .filter((r) => r.valid)
        .sort((a, b) => a.cost - b.cost);
      assert.ok(entry, seed);
      assert.ok(dive(s, entry.i));
      assert.ok(s.air > 0 && s.air <= 14);
    }
    assert.equal(s.phase, "won");
    assert.ok(s.score > 4000);
  }
});
test("Nacre Below • costly detours can leave no valid, affordable destination", () => {
  const s = begin();
  for (const step of "241305x304152x23") {
    if (step === "x") assert.ok(equip(s, 2));
    else assert.ok(dive(s, +step));
  }
  assert.equal(s.phase, "lost");
  assert.ok(routes(s).every((q) => q.done || q.conflict || q.cost > s.air));
  assert.equal(dive(s, 0), false);
});
test("Nacre Below • plans survive reloads independently of score records", () => {
  const s = begin();
  for (const i of [0, 5, 4, 3, 1, 2]) assert.ok(dive(s, i));
  assert.equal(s.phase, "draft");
  const next = restore(s);
  assert.ok(equip(next, 0));
  assert.equal(next.gear[0], 1);
  assert.deepEqual(s.gear, [0, 0, 0]);
  assert.equal(next.air, s.air - 5);
  assert.equal(restore({ ...s, claimed: [0, 2, 1, 3, 4, 5], position: 5 }), null);
  assert.notDeepEqual(generate(1, 0), generate(2, 0));
});
