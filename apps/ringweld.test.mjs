import { test } from "node:test";
import assert from "node:assert/strict";
import {
  beginLoop,
  chooseCaptain,
  closeLoop,
  createRun,
  pathReadyToClose,
  scanPair,
  selectPair,
  start,
  stepPath,
  undoPath,
} from "./ringweld/game.js";

function move(run, direction, count = 1) {
  for (let step = 0; step < count; step++) run = stepPath(run, direction);
  return run;
}

function boxAround(run, pairId) {
  const pair = run.pairs.find((item) => item.id === pairId);
  const minX = Math.min(...pair.cells.map((cell) => cell.x));
  const minY = Math.min(...pair.cells.map((cell) => cell.y));
  const width = Math.max(...pair.cells.map((cell) => cell.x)) - minX + 1;
  const height = Math.max(...pair.cells.map((cell) => cell.y)) - minY + 1;
  run = selectPair(run, pairId);
  run = beginLoop(run);
  run = move(run, "right", width);
  run = move(run, "down", height);
  run = move(run, "left", width);
  run = move(run, "up", height - 1);
  assert.ok(pathReadyToClose(run), `box can close for ${pairId}`);
  return closeLoop(run);
}

function winningRoute(seed, pairOrder = [0, 2]) {
  let run = start(createRun(seed));
  for (let wave = 1; wave <= 3; wave++) {
    for (const index of pairOrder) run = boxAround(run, `w${wave}-p${index}`);
    if (wave < 3) {
      assert.equal(run.phase, "choose-captain");
      const captain = run.collected.find((pair) => pair.wave === wave && pair.speciesId === run.pairs[pairOrder[1]].speciesId);
      run = chooseCaptain(run, captain.pairId);
      assert.equal(run.wave, wave + 1);
    }
  }
  return run;
}

test("ringweld: three deterministic waves expand from 7×7 to 11×11", () => {
  const run = start(createRun(104));
  assert.equal(run.phase, "build");
  assert.deepEqual([run.size, run.pairs.length, run.creatures.length], [7, 3, 6]);
  const waveTwo = boxAround(run, "w1-p0");
  const withSecond = boxAround(waveTwo, "w1-p2");
  assert.equal(withSecond.phase, "choose-captain");
  const ward = withSecond.collected.find((pair) => pair.speciesId === "ward-ram");
  const expanded = chooseCaptain(withSecond, ward.pairId);
  assert.deepEqual([expanded.wave, expanded.size, expanded.guardAvailable], [2, 9, true]);
  assert.equal(expanded.wire, Math.min(expanded.maxWire, withSecond.wire + 8));
});

test("ringweld: 24 fixed seeds admit a safe non-crossing capture in each stage", () => {
  for (let seed = 1; seed <= 24; seed++) {
    for (let wave = 1; wave <= 3; wave++) {
      const stageSeed = start(createRun(seed));
      let run = stageSeed;
      for (let next = 1; next < wave; next++) {
        for (const index of [0, 2]) run = boxAround(run, `w${next}-p${index}`);
        const captain = run.collected.at(-1);
        run = chooseCaptain(run, captain.pairId);
      }
      for (const index of [0, 1, 2]) {
        const fresh = wave === 1 ? stageSeed : (() => {
          let current = stageSeed;
          for (let next = 1; next < wave; next++) {
            for (const picked of [0, 2]) current = boxAround(current, `w${next}-p${picked}`);
            current = chooseCaptain(current, current.collected.at(-1).pairId);
          }
          return current;
        })();
        const result = boxAround(fresh, `w${wave}-p${index}`);
        assert.equal(result.collected.length, fresh.collected.length + 1, `seed ${seed}, wave ${wave}, pair ${index}`);
        assert.ok(result.wire >= 0 && result.wire <= result.maxWire);
      }
    }
  }
});

test("ringweld: the planned line is a single loop and backs up without spending wire", () => {
  let run = start(createRun(1));
  run = selectPair(run, "w1-p0");
  run = beginLoop(run);
  const originalWire = run.wire;
  run = move(run, "right");
  run = move(run, "left");
  assert.equal(run.path.length, 1);
  assert.equal(run.wire, originalWire);
  run = move(run, "right", 2);
  run = move(run, "down");
  run = move(run, "left", 2);
  assert.ok(pathReadyToClose(run));
  const noCross = stepPath(run, "up");
  assert.equal(noCross.path.length, run.path.length);
  run = undoPath(move(run, "down"));
  assert.ok(pathReadyToClose(run));
  run = closeLoop(run);
  assert.equal(run.collected.length, 1);
  assert.equal(run.wire, originalWire);
});

test("ringweld: an over-wide ring is rejected when it encloses another species", () => {
  let run = start(createRun(1));
  run = selectPair(run, "w1-p0");
  run = beginLoop(run);
  run.path = [{ x: 0, y: 0 }];
  run = move(run, "right", 6);
  run = move(run, "down", 2);
  run = move(run, "left", 6);
  run = move(run, "up");
  assert.ok(pathReadyToClose(run));
  const before = run.wire;
  run = closeLoop(run);
  assert.equal(run.phase, "build");
  assert.equal(run.collected.length, 0);
  assert.equal(run.wire, before - 2);
  assert.match(run.message, /恰好围住所选/);
});

test("ringweld: crossing, out-of-bounds and invalid direction inputs do not alter the loop", () => {
  let run = start(createRun(1));
  run = selectPair(run, "w1-p0");
  run = beginLoop(run);
  run = move(run, "right");
  run = move(run, "down", 2);
  run = move(run, "left");
  run = move(run, "up");
  const before = run.path.map((point) => ({ ...point }));
  assert.equal(stepPath(run, "right"), run);
  assert.equal(stepPath(run, "sideways"), run);
  assert.equal(stepPath({ ...run, path: [{ x: 0, y: 0 }] }, "up").path[0].y, 0);
  assert.deepEqual(run.path, before);
});

test("ringweld: closing around a marked vent ends the expedition unless the ward answers", () => {
  let run = start(createRun());
  run.vent = { ...run.pairs[0].cells[0], warning: true };
  run = boxAround(run, "w1-p0");
  assert.equal(run.phase, "lost");
  assert.equal(run.reason, "vent");

  run = start(createRun());
  run = boxAround(run, "w1-p0");
  run = boxAround(run, "w1-p2");
  const ward = run.collected.find((pair) => pair.speciesId === "ward-ram");
  run = chooseCaptain(run, ward.pairId);
  run.vent = { ...run.pairs[0].cells[0], warning: true };
  const before = run.wire;
  run = boxAround(run, "w2-p0");
  assert.equal(run.phase, "build");
  assert.equal(run.guardAvailable, false);
  assert.equal(run.wire, Math.max(0, before - 6));
});

test("ringweld: insight reveals the veiled pair once, while seer captain reveals it for free", () => {
  let run = start(createRun(104));
  const hidden = run.pairs.find((pair) => !pair.revealed);
  run = selectPair(run, hidden.id);
  run = scanPair(run);
  assert.equal(run.scansLeft, 0);
  assert.equal(run.pairs.find((pair) => pair.id === hidden.id).revealed, true);
  assert.equal(scanPair(run, hidden.id), run);

  run = start(createRun(104));
  run = boxAround(run, "w1-p0");
  run = boxAround(run, "w1-p2");
  const seer = run.collected.find((pair) => pair.speciesId === "lumen-moth");
  run = chooseCaptain(run, seer.pairId);
  assert.equal(run.scansLeft, 0);
  assert.equal(run.pairs.every((pair) => pair.revealed), true);
});

test("ringweld: forge and captain refunds stay within the spool limit", () => {
  let run = start(createRun(104));
  const before = run.wire;
  run = boxAround(run, "w1-p2");
  assert.equal(run.collected.length, 1);
  assert.ok(run.wire > before - 6);
  run = boxAround(run, "w1-p0");
  assert.ok(run.wire <= run.maxWire);
  run = start(createRun(1));
  run = boxAround(run, "w1-p0");
  run = boxAround(run, "w1-p1");
  const forgeCaptain = run.collected.find((pair) => pair.speciesId === "kiln-otter");
  const wireBeforeDraft = run.wire;
  run = chooseCaptain(run, forgeCaptain.pairId);
  assert.equal(run.wire, Math.min(run.maxWire, wireBeforeDraft + 8 + 4));
});

test("ringweld: fixed #104 campaign collects six pairs and wins with a stored captain route", () => {
  const run = winningRoute(104, [0, 2]);
  assert.equal(run.phase, "won");
  assert.equal(run.wave, 3);
  assert.equal(run.size, 11);
  assert.equal(run.collected.length, 6);
  assert.equal(run.capturedThisWave, 2);
  assert.ok(run.score > 0);
});

test("ringweld: one species pair can be captured only once and finished states are inert", () => {
  let run = start(createRun());
  run = boxAround(run, "w1-p0");
  assert.equal(selectPair(run, "w1-p0"), run);
  const stopped = { ...run, phase: "lost" };
  assert.equal(closeLoop(stopped), stopped);
  assert.equal(chooseCaptain(stopped, "w1-p0"), stopped);
});
