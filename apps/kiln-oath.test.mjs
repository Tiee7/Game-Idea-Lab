import test from "node:test";
import assert from "node:assert/strict";
import {
  ARMOR_PER_WAVE,
  CORE,
  coverBlocks,
  coverSectors,
  createRun,
  dodge,
  forecast,
  intentThreatens,
  laneCount,
  move,
  pause,
  rotateCover,
  startRun,
  strike,
  vent,
} from "./kiln-oath/game.js";

test("kiln oath: the visible lance can be evaded and countered for one armor pip", () => {
  const run = createRun();
  assert.equal(run.status, "ready");
  startRun(run);
  assert.equal(run.intent.type, "lance");
  assert.equal(intentThreatens(run), true);
  move(run, -1, 0);
  assert.equal(run.core, CORE);
  assert.equal(run.exposed, true);
  assert.equal(run.openTurns, 2);
  strike(run);
  assert.equal(run.boss, ARMOR_PER_WAVE - 1);
  assert.equal(run.hits, 1);
  assert.ok(run.score > 0);
  assert.equal(run.exposed, false);
  assert.ok(run.intent);
});

test("kiln oath: a one-step move stays in the warned fan; a charged dash clears it", () => {
  const run = createRun();
  startRun(run);
  run.intent = { type: "fan", sector: 2, beat: 0 };
  run.player.sector = 2;
  assert.equal(intentThreatens(run, run.intent, 3, run.player.lane), true);
  move(run, 1, 0);
  assert.equal(run.core, CORE - 1);

  const second = createRun();
  startRun(second);
  second.intent = { type: "fan", sector: 2, beat: 0 };
  second.player.sector = 2;
  dodge(second);
  assert.equal(second.dashes, 1);
  assert.equal(second.core, CORE);
  assert.equal(second.exposed, true);
  assert.equal(intentThreatens(second, second.intent, second.player.sector, second.player.lane), false);
});

test("kiln oath: rotating a steel screen blocks a lance and leaves a counter window", () => {
  const run = createRun();
  startRun(run);
  assert.deepEqual(coverSectors(run), [1, 5]);
  rotateCover(run, -1);
  assert.equal(run.core, CORE);
  assert.equal(coverBlocks(run, 0, 2, { type: "lance", sector: 0, beat: 0 }), true);
  assert.equal(run.exposed, true);
  move(run, -1, 0);
  strike(run);
  assert.equal(run.boss, 2);
});

test("kiln oath: the inner crush is escaped by driving out one ring", () => {
  const run = createRun();
  startRun(run);
  run.intent = { type: "crush", sector: 0, beat: 0 };
  run.player.lane = 1;
  move(run, 0, 1);
  assert.equal(run.player.lane, 2);
  assert.equal(run.core, CORE);
  assert.equal(run.exposed, true);
  assert.equal(laneCount(run), 2);
});

test("kiln oath: the outer ring is outside lance range and one reposition preserves the opening", () => {
  const run = createRun();
  startRun(run);
  run.wave = 2;
  run.player.lane = 4;
  run.boss = ARMOR_PER_WAVE;
  run.exposed = true;
  run.openTurns = 2;
  run.intent = null;
  strike(run);
  assert.equal(run.boss, ARMOR_PER_WAVE);
  assert.match(run.event, /射程之外/);
  move(run, 0, -1);
  assert.equal(run.player.lane, 3);
  assert.equal(run.exposed, true);
  strike(run);
  assert.equal(run.boss, ARMOR_PER_WAVE - 1);
});

test("kiln oath: a vent is usable once per expanded furnace and refills a dash", () => {
  const run = createRun();
  startRun(run);
  run.player.sector = 6;
  run.player.lane = laneCount(run);
  run.dashes = 0;
  vent(run);
  assert.equal(run.dashes, 1);
  assert.equal(run.ventsUsed[0], true);
  vent(run);
  assert.equal(run.dashes, 1);
  assert.match(run.event, /已用过/);
});

test("kiln oath: forecast is read-only and pause freezes all combat actions", () => {
  const run = createRun();
  startRun(run);
  const before = structuredClone(run);
  const next = forecast(run, 3);
  assert.equal(next.length, 3);
  assert.deepEqual(run, before);
  pause(run);
  const frozen = structuredClone(run);
  move(run, 1, 0);
  dodge(run);
  strike(run);
  assert.deepEqual(run, frozen);
  pause(run);
  assert.equal(run.status, "playing");
});

test("kiln oath: the growing three-wave arena can be cleared with public actions", () => {
  let run = createRun();
  startRun(run);
  const choices = [
    (s) => move(s, -1, 0),
    (s) => move(s, 1, 0),
    (s) => move(s, 0, -1),
    (s) => move(s, 0, 1),
    (s) => rotateCover(s, -1),
    (s) => rotateCover(s, 1),
    dodge,
  ];
  let guard = 0;
  while (run.status === "playing" && guard++ < 90) {
    if (run.exposed) {
      const covered = coverSectors(run).includes(run.player.sector) && run.player.lane > 1;
      if (run.player.lane > 3) move(run, 0, -1);
      else if (covered) move(run, -1, 0);
      else strike(run);
      continue;
    }
    let chosen = null;
    for (const act of choices) {
      const copy = structuredClone(run);
      act(copy);
      if (copy.core === run.core && copy.exposed) { chosen = copy; break; }
    }
    if (!chosen) {
      const copy = structuredClone(run);
      choices.at(-1)(copy);
      chosen = copy;
    }
    run = chosen;
  }
  assert.equal(run.status, "won");
  assert.equal(run.wave, 3);
  assert.equal(run.hits, 9);
  assert.ok(run.core > 0);
});

test("kiln oath: the final core hit ends the run and terminal state ignores inputs", () => {
  const run = createRun();
  startRun(run);
  run.core = 1;
  run.intent = { type: "lance", sector: run.player.sector, beat: 0 };
  move(run, 0, -1);
  assert.equal(run.status, "lost");
  const dead = structuredClone(run);
  strike(run);
  rotateCover(run, 1);
  assert.deepEqual(run, dead);
});

