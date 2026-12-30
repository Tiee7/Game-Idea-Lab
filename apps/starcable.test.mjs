import { test } from "node:test";
import assert from "node:assert/strict";
import { NODE_LAYOUT, act, chooseUpgrade, createRun, distance, start } from "./starcable/game.js";

const begun = (seed = 7) => start(createRun(seed));

test("starcable: seeded star maps are connected and contain three recoverable cores", () => {
  for (let seed = 1; seed <= 80; seed++) {
    const run = createRun(seed);
    assert.deepEqual(run, createRun(seed));
    assert.equal(Object.keys(run.nodes).length, 10);
    assert.equal(Object.values(run.nodes).filter((node) => node.content === "fragment").length, 3);
    assert.equal(Object.values(run.nodes).filter((node) => node.content === "rift").length, 1);
    for (const node of Object.values(run.nodes).filter((item) => item.content === "fragment")) {
      const blocked = new Set([Object.values(run.nodes).find((item) => item.content === "rift").id]);
      assert.notEqual(distance("core", node.id, blocked), Infinity, `seed ${seed}: ${node.id} is reachable`);
    }
  }
});

test("starcable: every crew role may act once in any chosen order", () => {
  let run = begun();
  const hidden = Object.values(run.nodes).find((node) => !node.known && distance(run.ship, node.id) <= 2);
  run = act(run, "warden", "brace");
  run = act(run, "scout", "scan", hidden.id);
  run = act(run, "pilot", "move", "a");
  assert.deepEqual(run.actions, []);
  assert.equal(run.round, 2);
  assert.equal(run.ship, "a");
  assert.equal(run.nodes[hidden.id].known, true);
  assert.equal(run.shield, 1);
});

test("starcable: invalid moves and repeat actions do not consume a role", () => {
  let run = begun();
  const tooFar = act(run, "pilot", "move", "g");
  assert.equal(tooFar, run);
  run = act(run, "warden", "brace");
  assert.equal(act(run, "warden", "brace"), run);
  assert.deepEqual(run.actions, ["warden"]);
});

test("starcable: scanning reveals one reachable secret and spends one charge", () => {
  const run = begun(44);
  const target = Object.values(run.nodes).find((node) => !node.known && distance(run.ship, node.id) <= 2);
  const next = act(run, "scout", "scan", target.id);
  assert.equal(next.nodes[target.id].known, true);
  assert.equal(next.charge, run.charge - 1);
  assert.match(next.message, /已揭示/);
  assert.equal(act(next, "scout", "scan", target.id), next);
});

test("starcable: docking collects a fragment once and reveals ordinary nodes", () => {
  const run = begun(11);
  run.enemies = [];
  const target = Object.values(run.nodes).find((node) => node.content === "fragment" && distance("core", node.id) === 1);
  if (!target) {
    const reachable = Object.values(run.nodes).find((node) => node.content === "fragment" && distance("core", node.id) <= 2);
    run.upgrades.push("overdrive");
    const next = act(run, "pilot", "move", reachable.id);
    assert.equal(next.fragments, 1);
    assert.equal(next.nodes[reachable.id].collected, true);
    return;
  }
  let next = act(run, "pilot", "move", target.id);
  assert.equal(next.fragments, 1);
  assert.equal(next.nodes[target.id].collected, true);
  next.actions = [];
  next.ship = "core";
  next.phase = "play";
  next.round = 2;
  next.enemies = [];
  next.nodes[target.id].known = true;
  const again = act(next, "pilot", "move", target.id);
  assert.equal(again.fragments, 1);
});

test("starcable: the public red rift ends a run when the skiff enters it", () => {
  const run = begun(9);
  const rift = Object.values(run.nodes).find((node) => node.content === "rift");
  const next = act(run, "pilot", "move", rift.id);
  assert.equal(next.phase, "lost");
  assert.match(next.message, /裂隙/);
});

test("starcable: the warden can strike an adjacent enemy and remove it", () => {
  const run = begun();
  run.enemies = [{ id: "test", node: "a", hp: 1, maxHp: 1, speed: 1, stalled: 0, kind: "wraith" }];
  const next = act(run, "warden", "strike", "test");
  assert.deepEqual(next.enemies, []);
  assert.deepEqual(next.actions, ["warden"]);
});

test("starcable: a shield absorbs a core hit, while an unshielded hit reduces integrity", () => {
  const shielded = begun();
  shielded.actions = ["pilot", "scout"];
  shielded.enemies = [{ id: "test", node: "a", hp: 1, maxHp: 1, speed: 1, stalled: 0, kind: "wraith" }];
  const safe = act(shielded, "warden", "brace");
  assert.equal(safe.core, 5);
  assert.equal(safe.shield, 0);
  assert.deepEqual(safe.enemies, []);

  const exposed = begun();
  exposed.actions = ["pilot", "scout"];
  exposed.enemies = [{ id: "heavy", node: "a", hp: 2, maxHp: 2, speed: 1, stalled: 0, kind: "brute" }];
  const hit = act(exposed, "warden", "strike", "heavy");
  assert.equal(hit.core, 4);
  assert.equal(hit.shield, 0);
  assert.deepEqual(hit.enemies, []);
});

test("starcable: parking at the forge produces charge after a complete crew round", () => {
  const run = begun(26);
  const forge = Object.values(run.nodes).find((node) => node.content === "forge");
  run.ship = forge.id;
  run.charge = 1;
  run.actions = ["pilot", "scout"];
  run.enemies = [];
  const next = act(run, "warden", "brace");
  assert.equal(next.charge, 2);
  assert.equal(next.round, 2);
});

test("starcable: choosing a draft upgrade starts the next wave and applies its effect", () => {
  const run = begun();
  run.phase = "draft";
  run.wave = 1;
  run.offers = ["hull", "lance"];
  run.core = 3;
  run.enemies = [];
  const next = chooseUpgrade(run, "hull");
  assert.equal(next.phase, "play");
  assert.equal(next.wave, 2);
  assert.equal(next.round, 4);
  assert.equal(next.maxCore, 6);
  assert.equal(next.core, 4);
  assert.equal(next.enemies.length, 1);
});

test("starcable: the last wave closes only after the full crew acts and all cores are collected", () => {
  let run = begun(73);
  run.wave = 3;
  run.round = 9;
  run.fragments = 3;
  run.enemies = [];
  run.ship = "core";
  run.charge = 4;
  run.nodes.core.known = true;
  run = act(run, "warden", "brace");
  const hidden = Object.values(run.nodes).find((node) => !node.known && distance(run.ship, node.id) <= 2);
  run = act(run, "scout", "scan", hidden.id);
  const safeNeighbor = Object.values(run.nodes).find((node) => node.id !== "core" && node.content !== "rift"
    && node.content !== "fragment" && distance("core", node.id) === 1);
  run = act(run, "pilot", "move", safeNeighbor.id);
  assert.equal(run.phase, "won");
  assert.equal(run.fragments, 3);
});

test("starcable: draft offers are reproducible and never repeat a chosen module", () => {
  const one = begun(81);
  const two = begun(81);
  one.wave = two.wave = 1;
  one.round = two.round = 3;
  one.phase = two.phase = "play";
  one.enemies = two.enemies = [];
  const a = act({ ...one, actions: ["pilot", "scout"] }, "warden", "brace");
  const b = act({ ...two, actions: ["pilot", "scout"] }, "warden", "brace");
  assert.deepEqual(a.offers, b.offers);
  const chosen = chooseUpgrade(a, a.offers[0]);
  assert.equal(chosen.upgrades.includes(a.offers[0]), true);
  assert.equal(chosen.offers.includes(a.offers[0]), false);
});
