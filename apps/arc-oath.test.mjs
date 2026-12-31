import test from "node:test";
import assert from "node:assert/strict";
import {
  DIRECTIONS,
  MAX_ROUNDS,
  PILOTS,
  UPGRADES,
  WAVES,
  act,
  advanceWave,
  chooseUpgrade,
  createRun,
  currentSeal,
  orbitCell,
  previewShot,
  previewSlide,
  retryWave,
  startCampaign,
  togglePause,
  validateRun,
} from "./arc-oath/game.js";

const TEAM = PILOTS.map((pilot) => pilot.id);
const clone = (value) => JSON.parse(JSON.stringify(value));

function start() {
  return startCampaign(createRun());
}

function passRound(state, commands) {
  let next = state;
  for (const [pilotId, command] of commands) next = act(next, pilotId, command);
  return next;
}

function openWaveWin() {
  let run = start();
  for (let index = 0; index < 3 && run.phase === "live"; index += 1) {
    const shooters = run.pilots.flatMap((pilot) => Object.keys(DIRECTIONS).flatMap((direction) => {
      const shot = previewShot(run, pilot.id, direction);
      return shot.hit ? [{ pilot, direction }] : [];
    }));
    assert.ok(shooters.length, `no clear shot for seal ${currentSeal(run)}`);
    const { pilot, direction } = shooters[0];
    run = act(run, pilot.id, { type: "fire", direction });
    if (run.phase !== "live") break;
    const unused = run.pilots.filter((item) => !run.acted.includes(item.id));
    run = act(run, unused[0].id, { type: "guard" });
    if (run.phase === "live") {
      const remaining = run.pilots.find((item) => !run.acted.includes(item.id));
      run = act(run, remaining.id, { type: "insight" });
    }
  }
  return run;
}

function clearDuel(initial) {
  let run = initial;
  for (let round = 0; round < MAX_ROUNDS && run.phase === "live"; round += 1) {
    const hit = run.pilots.flatMap((pilot) => Object.keys(DIRECTIONS).flatMap((direction) => {
      const shot = previewShot(run, pilot.id, direction);
      return shot.hit ? [{ pilot, direction }] : [];
    }))[0];
    assert.ok(hit, `no clear shot for duel ${run.wave + 1}, seal ${currentSeal(run)}`);
    run = act(run, hit.pilot.id, { type: "fire", direction: hit.direction });
    if (run.phase !== "live") break;
    const defender = run.pilots.find((pilot) => !run.acted.includes(pilot.id));
    assert.ok(defender, "a defender must remain after the shot");
    run = act(run, defender.id, { type: "guard" });
    if (run.phase === "live") {
      const observer = run.pilots.find((pilot) => !run.acted.includes(pilot.id));
      assert.ok(observer, "one crew member remains for the third order");
      run = act(run, observer.id, { type: "insight" });
    }
  }
  return run;
}

test("all four pilots are distinct and each round has only three command slots", () => {
  const run = start();
  assert.equal(run.pilots.length, 4);
  assert.equal(new Set(run.pilots.map((pilot) => pilot.ability)).size, 4);
  assert.deepEqual(run.team, TEAM);
  assert.deepEqual(startCampaign(createRun(), ["rail", "prism", "ward", "ward"]).team, []);
});

test("slide previews the whole rail, stops at an obstruction, and rail pilot can brake once per duel", () => {
  const run = start();
  const eastward = previewSlide(run, "prism", "W");
  assert.equal(eastward.valid, true);
  assert.deepEqual(eastward.path, [{ x: 5, y: 3 }, { x: 4, y: 3 }]);
  const brake = previewSlide(run, "rail", "W", 2);
  assert.equal(brake.x, 1);
  assert.equal(brake.brake, true);
  let next = act(run, "rail", { type: "glide", direction: "W", stopAfter: 2 });
  next = act(next, "prism", { type: "guard" });
  next = act(next, "ward", { type: "insight" });
  assert.equal(next.round, 2);
  assert.equal(previewSlide(next, "rail", "E", 1).reason, "brake-unavailable");
});

test("invalid movement does not consume a pilot order", () => {
  const run = start();
  const blocked = act(run, "rail", { type: "glide", direction: "S" });
  assert.deepEqual(blocked.acted, []);
  assert.equal(blocked.pilots.find((pilot) => pilot.id === "rail").y, 0);
  assert.match(blocked.message, /未消耗/);
});

test("the numbered seal only accepts a clear shot from its open side", () => {
  const run = start();
  const first = previewShot(run, "rail", "S");
  assert.equal(first.hit, true);
  assert.equal(first.expected, "N");
  const hit = act(run, "rail", { type: "fire", direction: "S" });
  assert.equal(hit.sealIndex, 1);
  assert.equal(hit.shotUsed, true);
  assert.equal(previewShot(hit, "rail", "S").reason, "closed");

  const wrongOrder = { ...run, sealIndex: 1 };
  const deflected = act(wrongOrder, "rail", { type: "fire", direction: "S" });
  assert.equal(deflected.sealIndex, 1);
  assert.equal(deflected.shotUsed, true);
  assert.match(deflected.message, /只开放东侧/);
});

test("three distinct commands resolve the telegraphed pulse and leave the fourth pilot idle", () => {
  const run = start();
  const hit = act(run, "rail", { type: "fire", direction: "S" });
  const guarded = act(hit, "prism", { type: "guard" });
  const next = act(guarded, "seer", { type: "insight" });
  assert.equal(next.round, 2);
  assert.equal(next.core, 5);
  assert.equal(next.boss.side, "E");
  assert.deepEqual(next.acted, []);
  assert.equal(next.pilots.length, 4);
  assert.equal(next.pilots.every((pilot) => !pilot.acted), true);
});

test("an unguarded pulse damages the relay; ward can restore one point once in a wave", () => {
  let run = start();
  run = passRound(run, [
    ["rail", { type: "insight" }],
    ["prism", { type: "insight" }],
    ["seer", { type: "insight" }],
  ]);
  assert.equal(run.core, 4);
  run = passRound(run, [
    ["rail", { type: "insight" }],
    ["prism", { type: "insight" }],
    ["ward", { type: "guard" }],
  ]);
  assert.equal(run.core, 5);
  assert.equal(run.pilots.find((pilot) => pilot.id === "ward").wardUsed, true);
});

test("insight reveals a bounded future path and the observer extends it", () => {
  const run = start();
  const regular = act(run, "rail", { type: "insight" });
  assert.deepEqual(regular.forecast, ["E", "S"]);
  const extended = act(run, "seer", { type: "insight" });
  assert.deepEqual(extended.forecast, ["E", "S", "W"]);
});

test("prism can carry one aimed shot through a glass node", () => {
  const run = start();
  run.sealIndex = 1;
  run.boss = { ...run.boss, x: 4, y: 3, side: "E" };
  run.pilots = run.pilots.map((pilot) => pilot.id === "prism" ? { ...pilot, x: 6, y: 3 } : pilot);
  run.obstacles = [{ x: 5, y: 3, kind: "glass" }];
  const shot = previewShot(run, "prism", "W");
  assert.equal(shot.hit, true);
  assert.equal(shot.pierced, true);
  const next = act(run, "prism", { type: "fire", direction: "W" });
  assert.equal(next.pilots.find((pilot) => pilot.id === "prism").prismUsed, true);
});

test("the six-wave campaign expands and offers a persistent intermission upgrade", () => {
  let run = openWaveWin();
  assert.equal(run.phase, "between");
  run = advanceWave(run);
  assert.equal(run.size, 7);
  assert.equal(run.wave, 1);
  run = { ...run, phase: "upgrade" };
  run = chooseUpgrade(run, "read");
  assert.equal(run.size, 9);
  assert.equal(run.wave, 2);
  assert.deepEqual(run.mods, ["read"]);
  assert.equal(UPGRADES.length, 3);
  assert.equal(WAVES.length, 6);
  assert.equal(MAX_ROUNDS, 5);
});

test("all six duels have a clear three-seal route across the 7x7, 9x9 and 11x11 charts", () => {
  let run = start();
  const sizes = [7, 7, 9, 9, 11, 11];
  for (let wave = 0; wave < WAVES.length; wave += 1) {
    assert.equal(run.wave, wave);
    assert.equal(run.size, sizes[wave]);
    assert.deepEqual(WAVES[wave].path.slice(0, 3), WAVES[wave].seals);
    run = clearDuel(run);
    if (wave === WAVES.length - 1) {
      assert.equal(run.phase, "won");
      break;
    }
    if (wave === 1 || wave === 3) run = chooseUpgrade(run, wave === 1 ? "prism" : "read");
    else run = advanceWave(run);
  }
});

test("folded rivals place a glass gate on the east firing line for the prism pilot", () => {
  const wave2 = advanceWave({ ...start(), phase: "between" });
  assert.equal(wave2.boss.x, 4);
  assert.ok(wave2.obstacles.some((item) => item.x === 5 && item.y === 3 && item.kind === "glass"));
  const prism = previewShot(wave2, "prism", "W");
  assert.equal(prism.hit, true);
  assert.equal(prism.pierced, true);
  assert.deepEqual(WAVES[1].path.slice(0, 3), WAVES[1].seals);
});

test("a lost duel can spend a bounded resonance retry without changing the wave", () => {
  let run = start();
  run = { ...run, phase: "lost", core: 0 };
  const retried = retryWave(run);
  assert.equal(retried.phase, "live");
  assert.equal(retried.wave, 0);
  assert.equal(retried.core, 2);
  assert.equal(retried.retries, 1);
});

test("pause freezes commands, and saved campaign data rejects impossible states", () => {
  const run = start();
  const paused = togglePause(run, true);
  const ignored = act(paused, "rail", { type: "fire", direction: "S" });
  assert.deepEqual(ignored.acted, []);
  assert.equal(validateRun(run), true);
  assert.equal(validateRun({ ...run, acted: ["rail", "rail"] }), false);
  assert.equal(validateRun({ ...run, size: 99 }), false);
  assert.equal(validateRun({ ...run, team: ["rail", "prism"] }), false);
  assert.equal(orbitCell(7, "N").y, 1);
  assert.equal(clone(run).size, 7);
});
