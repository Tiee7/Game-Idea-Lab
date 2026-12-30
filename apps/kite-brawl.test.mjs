import { test } from "node:test";
import assert from "node:assert/strict";
import {
  chargedStrike,
  chooseRoute,
  continueRun,
  coveredLanes,
  createRun,
  forge,
  guardLane,
  holdPosition,
  lineCrosses,
  movePilot,
  observe,
  pauseRun,
  previewPath,
  quickStrike,
  startRun,
  toggleBrake,
  weave,
} from "./kite-brawl/game.js";

function playing() {
  const run = createRun();
  startRun(run);
  return run;
}

test("glide preview ends before the rival and brake limits travel to one tile", () => {
  const run = playing();
  assert.deepEqual(previewPath(run, 1, 0).map((cell) => cell.x), [2, 3, 4]);
  toggleBrake(run);
  assert.deepEqual(previewPath(run, 1, 0).map((cell) => cell.x), [2]);
  movePilot(run, 1, 0);
  assert.deepEqual(run.pilot, { x: 2, lane: 1, hp: 3 });
  assert.equal(run.pilotUsed, true);
});

test("every safe and storm route leaves a walkable way to reach striking distance", () => {
  for (const route of ["safe", "storm"]) {
    for (let duel = 0; duel < 5; duel++) {
      const run = playing();
      if (duel > 0) {
        run.status = "intermission";
        run.routePicked = false;
        run.duel = duel - 1;
        run.scrap = 2;
        chooseRoute(run, route);
        continueRun(run);
      }
      const queue = [[run.pilot.x, run.pilot.lane]];
      const visited = new Set([queue[0].join(",")]);
      while (queue.length) {
        const [x, lane] = queue.shift();
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, nextLane = lane + dy, key = `${nx},${nextLane}`;
          if (nx < 0 || nx >= 7 || nextLane < 0 || nextLane >= 3 || visited.has(key)) continue;
          if (run.walls.some((cell) => cell.x === nx && cell.lane === nextLane)) continue;
          if (run.hazards.some((cell) => cell.x === nx && cell.lane === nextLane)) continue;
          if (nx === run.enemy.x && nextLane === run.enemy.lane) continue;
          visited.add(key); queue.push([nx, nextLane]);
        }
      }
      assert.equal(visited.has("4,1"), true, `${route} route, duel ${duel + 1}`);
    }
  }
});

test("hazard preview marks the fatal tile and moving into it ends the duel", () => {
  const run = playing();
  run.pilot = { x: 3, lane: 0, hp: 3 };
  run.walls = [];
  const path = previewPath(run, 1, 0);
  assert.deepEqual(path, [{ x: 4, lane: 0, hazard: true }]);
  movePilot(run, 1, 0);
  assert.equal(run.status, "lost");
});

test("an invalid quick strike spends no turn; moving into range enables a safe punch", () => {
  const run = playing();
  quickStrike(run);
  assert.equal(run.pilotUsed, false);
  movePilot(run, 1, 0);
  guardLane(run, 0);
  assert.equal(run.round, 1);
  quickStrike(run);
  assert.equal(run.enemy.hp, 2);
  assert.equal(run.pilotUsed, true);
  guardLane(run, 1);
  assert.equal(run.round, 2);
  assert.equal(run.core, 3);
});

test("charged strike has distinct reach, damage, cost, and interruption", () => {
  const run = playing();
  toggleBrake(run);
  movePilot(run, 1, 0);
  guardLane(run, 0);
  assert.equal(run.round, 1);
  chargedStrike(run);
  assert.equal(run.enemy.hp, 1);
  assert.equal(run.charge, 2);
  assert.equal(run.enemy.staggered, true);
  guardLane(run, 1);
  assert.equal(run.core, 3);
});

test("barrier rejects internal crossings while allowing a shared anchor", () => {
  const run = playing();
  run.links = [{ from: 0, to: 2, integrity: 1 }];
  assert.equal(lineCrosses(run, 2, 0), true);
  assert.equal(lineCrosses(run, 0, 1), false);
  weave(run, 2, 0);
  assert.equal(run.links.length, 1);
  assert.equal(run.charge, 3);
  weave(run, 0, 1);
  assert.deepEqual(coveredLanes(run), [1, 2]);
});

test("the warden can absorb the announced core strike or miss it and lose integrity", () => {
  const guarded = playing();
  guarded.intent = { type: "core", lane: 1, x: 3, name: "坠星冲门" };
  guarded.pilotUsed = true;
  guardLane(guarded, 1);
  assert.equal(guarded.core, 3);

  const exposed = playing();
  exposed.intent = { type: "core", lane: 1, x: 3, name: "坠星冲门" };
  exposed.pilotUsed = true;
  guardLane(exposed, 0);
  assert.equal(exposed.core, 2);
});

test("accepting an announced hit is a free action and resolves the visible consequence", () => {
  const run = playing();
  run.intent = { type: "core", lane: 1, x: 3, name: "坠星冲门" };
  run.pilotUsed = true;
  observe(run);
  assert.equal(run.guardCharges, 2);
  assert.equal(run.charge, 3);
  assert.equal(run.core, 2);
  assert.equal(run.round, 1);
});

test("route and forge choice persist into the next arena", () => {
  const run = playing();
  run.status = "intermission";
  run.scrap = 2;
  chooseRoute(run, "safe");
  assert.equal(run.scrap, 3);
  forge(run, "battery");
  assert.equal(run.maxCharge, 4);
  assert.equal(run.scrap, 1);
  continueRun(run);
  assert.equal(run.duel, 1);
  assert.equal(run.status, "playing");
  assert.equal(run.enemy.maxHp, 3);
  assert.equal(run.arenaName, "断桥风口");
  assert.equal(run.maxCharge, 4);
});

test("the final duel enters a clear sealing phase, then wins only with all three links", () => {
  const run = playing();
  run.duel = 4;
  run.enemy = { x: 5, lane: 1, hp: 1, maxHp: 5, name: "裂界武尊", staggered: false };
  run.pilot = { x: 4, lane: 1, hp: 3 };
  run.intent = { type: "jab", lane: 0, x: 3, name: "逐风突刺" };
  quickStrike(run);
  weave(run, 0, 0);
  assert.equal(run.status, "sealing");
  assert.deepEqual(coveredLanes(run), [0]);

  holdPosition(run);
  weave(run, 1, 1);
  assert.equal(run.status, "sealing");
  assert.deepEqual(coveredLanes(run), [0, 1]);

  holdPosition(run);
  weave(run, 2, 2);
  assert.equal(run.status, "won");
  assert.deepEqual(coveredLanes(run), [0, 1, 2]);
});

test("pause freezes the turn and resumes without changing the announced move", () => {
  const run = playing();
  const announced = run.intent;
  pauseRun(run);
  assert.equal(run.status, "paused");
  movePilot(run, 1, 0);
  assert.deepEqual(run.intent, announced);
  pauseRun(run);
  assert.equal(run.status, "playing");
});
