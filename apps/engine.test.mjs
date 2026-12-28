import { test } from "node:test";
import assert from "node:assert/strict";
import { generate, signature } from "./engine.js";
test("seed, locks and bounded unique batch", () => {
  const args = {
    values: { a: "a", b: "c" },
    locks: ["b"],
    pools: { a: ["a", "b"], b: ["c", "d"] },
    seed: "one",
    count: 20,
  };
  const result = generate(args);
  assert.deepEqual(result, generate(args));
  assert.equal(result.length, 2);
  assert.ok(result.every((x) => x.b === "c"));
  assert.equal(signature(result[0]), signature({ b: "c", a: result[0].a }));
  assert.deepEqual(generate({ ...args, accept: () => false }), []);
});
