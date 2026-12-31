import test from "node:test";
import assert from "node:assert/strict";
import {
  CHAPTERS,
  advanceWave,
  castWard,
  chooseUpgrade,
  createRun,
  endTurn,
  fire,
  hasWardLoop,
  insight,
  legalMoves,
  makeNodes,
  movePilot,
  previewShot,
  startCampaign,
  toggleNode,
  validateRun,
} from "./paper-moon/game.js";

const clone = (value) => JSON.parse(JSON.stringify(value));
const start = () => startCampaign(createRun());

test("paper moon: deterministic chapters expand the same relay map from 5 to 11", () => {
  assert.deepEqual(CHAPTERS.map((chapter) => chapter.size), [5, 7, 9, 11]);
  for (let chapter = 0; chapter < CHAPTERS.length; chapter += 1) {
    for (let wave = 0; wave < 3; wave += 1) {
      assert.deepEqual(makeNodes(chapter, wave), makeNodes(chapter, wave));
      assert.equal(makeNodes(chapter, wave).length, CHAPTERS[chapter].size ** 2);
    }
  }
});

test("paper moon: moving only follows same-phase neighboring stations", () => {
  const run = start();
  assert.equal(legalMoves(run).some((point) => point.x === 1 && point.y === 0), true);
  const blocked = clone(run);
  blocked.nodes[1] = 1;
  assert.equal(legalMoves(blocked).some((point) => point.x === 1 && point.y === 0), false);
  assert.equal(movePilot(blocked, 1, 0), blocked);
  assert.equal(blocked.ordersLeft, 2);
});

test("paper moon: a five-station cross changes phase and spends a seal", () => {
  const run = start();
  const index = 2 * run.size + 1;
  const before = clone(run.nodes);
  const next = toggleNode(run, 1, 2);
  for (const [x, y] of [[1, 2], [0, 2], [2, 2], [1, 1], [1, 3]]) {
    assert.equal(next.nodes[y * run.size + x], before[y * run.size + x] ^ 1);
  }
  assert.equal(next.seals, run.seals - 1);
  assert.equal(next.ordersLeft, 1);
  assert.equal(toggleNode(run, -1, 0), run);
  assert.equal(index >= 0, true);
});

test("paper moon: restoring the damaged junction closes a ward loop and grants one ward", () => {
  const run = start();
  const c = Math.floor(run.size / 2);
  assert.equal(hasWardLoop(run), false);
  const next = toggleNode(run, c - 1, c);
  assert.equal(hasWardLoop(next), true);
  assert.equal(next.ward, 1);
  assert.match(next.message, /闭环/);
});

test("paper moon: insight exposes hidden enemies and invalid actions do not spend orders", () => {
  const run = start();
  assert.equal(run.enemies.every((enemy) => !enemy.revealed), true);
  assert.equal(previewShot(run, "E").reason, "unseen");
  assert.equal(fire(run, "E"), run);
  const next = insight(run);
  assert.equal(next.enemies.every((enemy) => enemy.revealed), true);
  assert.equal(next.insightUsed, true);
  assert.equal(next.ordersLeft, 1);
  assert.equal(insight(next), next);
});

test("paper moon: aimed shots follow open links and remove a one-hit shadow", () => {
  let run = start();
  run = clone(run);
  run.pilot = { x: 0, y: 0 };
  run.enemies = [{ id: "target", kind: "paper wraith", name: "剪影", x: run.size - 1, y: 0, hp: 1, maxHp: 1, revealed: true }];
  run.spark = 2;
  assert.equal(previewShot(run, "E").valid, true);
  const next = fire(run, "E");
  assert.equal(next.enemies.length, 0);
  assert.equal(next.spark, 1);
  assert.equal(next.phase, "camp");
});

test("paper moon: a broken open path can be closed by a phase flip before impact", () => {
  let run = clone(start());
  run.enemies = [{ id: "runner", kind: "ink rider", name: "墨骑", x: 2, y: 0, hp: 1, maxHp: 1, revealed: true }];
  run.nodes[1] = 1;
  assert.equal(previewShot(run, "E").valid, false);
  const next = toggleNode(run, 1, 0);
  assert.equal(next.spark, run.spark);
  assert.equal(next.phase, "playing");
});

test("paper moon: ward absorbs a core strike and enemies move one linked node per round", () => {
  let run = clone(start());
  const c = Math.floor(run.size / 2);
  run.nodes = Array(run.size * run.size).fill(0);
  run.nodes[c * run.size + c] = 0;
  run.enemies = [{ id: "near", kind: "paper wraith", name: "近影", x: c - 1, y: c, hp: 1, maxHp: 1, revealed: true }];
  run.ward = 1;
  const next = endTurn(run);
  assert.equal(next.enemies.length, 0);
  assert.equal(next.ward, 0);
  assert.equal(next.integrity, run.integrity);
});

test("paper moon: landing on a moon well restores both route and weapon resources once", () => {
  let run = clone(start());
  run.pilot = { x: 3, y: 0 };
  run.spark = 1;
  run.seals = 1;
  const next = movePilot(run, 4, 0);
  assert.equal(next.spark, 2);
  assert.equal(next.seals, 2);
  assert.equal(next.wellsCollected.length, 1);
  assert.equal(movePilot(next, 3, 0).wellsCollected.length, 1);
});

test("paper moon: chapter clear offers one persistent upgrade and expands the next chart", () => {
  let run = clone(start());
  run.phase = "upgrade";
  const next = chooseUpgrade(run, "heart");
  assert.equal(next.phase, "playing");
  assert.equal(next.chapter, 1);
  assert.equal(next.size, 7);
  assert.equal(next.maxIntegrity, 6);
  assert.equal(next.integrity, Math.min(run.integrity + 2, 6));
  assert.deepEqual(next.upgrades, ["heart"]);
  assert.equal(chooseUpgrade(run, "missing"), run);
});

test("paper moon: a cleared wave advances but the final encounter ends the four-volume voyage", () => {
  let run = clone(start());
  run.phase = "camp";
  run.wave = 0;
  const next = advanceWave(run);
  assert.equal(next.wave, 1);
  assert.equal(next.phase, "playing");
  run = clone(start());
  run.chapter = 3;
  run.wave = 2;
  run.size = 11;
  run.nodes = Array(121).fill(0);
  run.pilot = { x: 0, y: 0 };
  run.enemies = [{ id: "final", kind: "boss", name: "无灯天君", x: 10, y: 0, hp: 1, maxHp: 1, revealed: true }];
  run.spark = 2;
  run = fire(run, "E");
  assert.equal(run.phase, "won");
  assert.match(run.message, /12 场/);
});

test("paper moon: two empty rounds without a route or seal give one visible rescue round then strand", () => {
  let run = clone(start());
  run.nodes = Array(run.size * run.size).fill(0);
  run.nodes[1] = 1;
  run.nodes[run.size] = 1;
  run.seals = 0;
  run.insightUsed = true;
  run.enemies = [{ id: "sealed", kind: "paper wraith", name: "断信影", x: 4, y: 4, hp: 1, maxHp: 1, revealed: true }];
  run.nodes[4 * run.size + 4] = 1;
  run.phase = "playing";
  run = endTurn(run);
  assert.equal(run.phase, "playing");
  assert.equal(run.stuckRounds, 1);
  run = endTurn(run);
  assert.equal(run.phase, "lost");
  assert.match(run.message, /连续两轮/);
});

test("paper moon: saved routes validate and reject out-of-board data", () => {
  const run = start();
  assert.equal(validateRun(run), true);
  const invalid = clone(run);
  invalid.pilot.x = 99;
  assert.equal(validateRun(invalid), false);
  assert.equal(validateRun({ ...run, nodes: [] }), false);
});
