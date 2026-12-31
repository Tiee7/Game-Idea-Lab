import test from "node:test";
import assert from "node:assert/strict";
import {
  canAim,
  createRun,
  currentWeakness,
  fire,
  guard,
  move,
  pairSigils,
  pause,
  resume,
  start,
  stateValid,
  warningCells,
} from "./sigil-hunt/game.js";

test("fixed seed reproduces the grid, pair placements and opening warning", () => {
  assert.deepEqual(createRun(112), createRun(112));
  assert.notDeepEqual(createRun(112).pairs, createRun(113).pairs);
  assert.equal(createRun(112).warning.type, "row");
  assert.equal(warningCells(createRun(112).warning).length, 7);
});

test("a pair produces one matching round and spends exactly one action", () => {
  let run = start(createRun());
  run = pairSigils(run, "jade");
  assert.equal(run.ammo.jade, 1);
  assert.equal(run.pairedCount, 1);
  assert.equal(run.actionsLeft, 1);
  assert.equal(run.pairs.find((pair) => pair.id === "jade").linked, true);
  assert.equal(pairSigils(run, "jade"), run);
});

test("moving off the announced row dodges the beam; invalid movement costs nothing", () => {
  let run = start(createRun());
  const before = run;
  assert.equal(move(run, 0, 1), before);
  run = pairSigils(run, "jade");
  run = move(run, 0, -1);
  assert.equal(run.player.hull, 3);
  assert.equal(run.round, 2);
  assert.deepEqual(run.player, { x: 3, y: 5, hull: 3 });
});

test("guard absorbs the exposed lane attack once", () => {
  let run = start(createRun());
  run = guard(run);
  run = pairSigils(run, "amber");
  assert.equal(run.player.hull, 3);
  assert.equal(run.shield, false);
  assert.ok(run.log.some((line) => line.includes("护盾")));
});

test("unmatched ammunition and a misaligned aim do not spend turns or ammo", () => {
  let run = start(createRun());
  run = pairSigils(run, "amber");
  assert.notEqual(currentWeakness(run), "amber");
  const before = run;
  assert.equal(fire(run), before);
  assert.equal(fire(run, { x: 2, y: 5 }), before);
  assert.equal(run.ammo.amber, 1);
  assert.equal(run.actionsLeft, 1);
});

test("matching color shot consumes one charge, breaks armor and stuns one sweep", () => {
  let run = start(createRun());
  run = pairSigils(run, "jade");
  run = fire(run);
  assert.equal(run.ammo.jade, 0);
  assert.equal(run.rival.armor, 2);
  assert.equal(currentWeakness(run), "amber");
  assert.equal(run.player.hull, 3);
  assert.equal(run.round, 2);
});

test("each matching plate can be broken and the third hit wins", () => {
  let run = start(createRun());
  for (const id of ["jade", "amber", "rose"]) {
    run = pairSigils(run, id);
    run = fire(run);
  }
  assert.equal(run.phase, "won");
  assert.equal(run.rival.armor, 0);
  assert.equal(run.pairedCount, 3);
  assert.equal(run.winner, "player");
});

test("an unblocked announced lane can exhaust hull and pause state can resume", () => {
  const started = start(createRun());
  const doomed = {
    ...started,
    player: { ...started.player, hull: 1 },
    actionsLeft: 1,
    warning: { type: "row", value: started.player.y },
  };
  const lost = pairSigils(doomed, "jade");
  assert.equal(lost.phase, "lost");
  assert.equal(lost.player.hull, 0);
  const paused = pause(start(createRun()));
  assert.equal(paused.phase, "paused");
  assert.equal(resume(paused).phase, "active");
  assert.ok(stateValid(resume(paused)));
});

test("aim ray must face the rival and pass clear of the four obelisks", () => {
  const run = createRun();
  assert.equal(canAim(run), true);
  assert.equal(canAim(run, { x: 2, y: 5 }), false);
  const blocked = { ...run, player: { x: 1, y: 1, hull: 3 }, rival: { ...run.rival, x: 5, y: 5 } };
  assert.equal(canAim(blocked), false);
});

