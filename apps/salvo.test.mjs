import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { perspectives, salvo } from "./salvo/collection.js";

const json = (name) => JSON.parse(readFileSync(new URL(name, import.meta.url), "utf8"));
const routes = json("salvo/routes.json");
const registry = new Map(json("../ideas/designs.json").map((game) => [game.id, game]));

test("the action collection has 15 playable games per perspective and no puzzle tags", () => {
  assert.equal(salvo.size, 30);
  for (const [view, slugs] of Object.entries(perspectives)) {
    assert.equal(slugs.length, 15);
    for (const slug of slugs) {
      const id = "gdd." + slug;
      const game = registry.get(id);
      assert.equal(salvo.get(id), view, slug);
      assert.equal(game.prototype, slug + "/index.html");
      assert.ok(game.arcade.mode.includes(view.toUpperCase()), slug);
      assert.ok(game.arcade.categories.includes("射击"), slug);
      assert.ok(game.arcade.categories.includes("动作"), slug);
      assert.ok(!game.arcade.categories.includes("解谜"), slug);
    }
  }
});

test("each browser replay uses valid controls and reaches victory from a fresh game", async () => {
  assert.deepEqual(new Set(Object.keys(routes).map((slug) => "gdd." + slug)), new Set(salvo.keys()));
  for (const [slug, segments] of Object.entries(routes)) {
    const { meta, create, step } = await import("./" + slug + "/game.js");
    assert.equal(meta.title, registry.get("gdd." + slug).title);
    const s = create();
    for (const [ticks, keys, ax, ay] of segments) {
      assert.ok(Number.isInteger(ticks) && ticks > 0 && ticks <= 6000, slug);
      assert.match(keys, /^[wasde <>]*$/, slug);
      const held = (k) => Number(keys.includes(k));
      const aiming = ax !== undefined;
      if (aiming) assert.ok(ax >= 0 && ax <= 1 && ay >= 0 && ay <= 1, slug);
      const input = {
        x: held("d") - held("a"),
        y: held("s") - held("w"),
        fire: keys.includes(" "),
        skill: keys.includes("e"),
        turn: ((held(">") - held("<")) * 0.45) / 60,
        aiming,
        ax: ax ?? 0.5,
        ay: ay ?? 0.46,
      };
      for (let frame = 0; frame < ticks && s.state === "play"; frame++) step(s, input, 1 / 60);
    }
    assert.equal(s.state, "won", slug);
    assert.ok(s.score > 0 && s.hp > 0, slug);
  }
});
