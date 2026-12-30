import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CAMPAIGN,
  canSlash,
  canMove,
  checkEnd,
  createRun,
  move,
  nextChapter,
  progress,
  reachableGaps,
  rotateSwitch,
  saveCampaign,
  shoot,
  slash,
  startRun,
  targetInRange,
} from "./foldrail/game.js";

const start = (chapter = 0) => {
  const run = createRun(chapter);
  startRun(run);
  return run;
};

test("foldrail chapters expand the route and keep the full game rules in state", () => {
  const first = createRun(0);
  const third = createRun(2);
  assert.equal(first.stations, 12);
  assert.equal(first.quota, 4);
  assert.equal(third.stations, 16);
  assert.equal(third.quota, 8);
  assert.deepEqual(progress(third), {
    switchesClosed: 0,
    switchesTotal: 4,
    circuit: "open",
    kills: 0,
    quota: 8,
    lapVisited: 0,
    stations: 16,
  });
});

test("an open switch blocks its track edge; an invalid drive does not spend a turn", () => {
  const run = start();
  run.player.pos = 1;
  assert.equal(canMove(run, 1), false);
  assert.equal(move(run, 1), false);
  assert.equal(run.turn, 0);
  assert.equal(run.player.pos, 1);
});

test("rotating an adjacent switch reconnects the track and starts the lap after the last repair", () => {
  const run = start();
  run.player.pos = 1;
  run.enemies = [];
  run.spawnIndex = CAMPAIGN[0].spawns.length;
  assert.equal(rotateSwitch(run, 1), true);
  assert.deepEqual(run.gaps, [7]);
  assert.equal(canMove(run, 1), true);
  assert.equal(run.lapStart, null);
  run.player.pos = 7;
  assert.equal(rotateSwitch(run, 7), true);
  assert.equal(run.lapStart, 7);
  assert.equal(run.lapVisited.length, 1);
  assert.equal(progress(run).circuit, "closed");
});

test("closing a switch diverts an incoming machine onto the loop instead of damaging the core", () => {
  const run = start();
  run.player.pos = 1;
  run.enemies = [{ id: "late", phase: "incoming", name: "闯线机", type: "runner", hp: 1, maxHp: 1, gate: 1, eta: 1, dir: 1, stun: 0 }];
  run.spawnIndex = CAMPAIGN[0].spawns.length;
  const before = run.core;
  rotateSwitch(run, 1);
  assert.equal(run.core, before);
  assert.equal(run.enemies[0].phase, "loop");
  assert.equal(run.enemies[0].pos, 1);
});

test("an enemy reaching an unrepaired inward route damages the freight core", () => {
  const run = start();
  run.enemies = [{ id: "late", phase: "incoming", name: "闯线机", type: "runner", hp: 1, maxHp: 1, gate: 1, eta: 1, dir: 1, stun: 0 }];
  run.spawnIndex = CAMPAIGN[0].spawns.length;
  const before = run.core;
  assert.equal(move(run, 1), true);
  assert.equal(run.core, before - 1);
  assert.equal(run.enemies.some((enemy) => enemy.id === "late"), false);
});

test("a sweep cuts every foe in its forward arc and a multi-hit refunds one shot", () => {
  const run = start();
  run.gaps = [];
  run.player.pos = 0;
  run.player.facing = 1;
  run.enemies = [
    { id: "one", phase: "loop", name: "白面机", type: "runner", hp: 1, maxHp: 1, pos: 1, dir: 1, stun: 0 },
    { id: "two", phase: "loop", name: "白面机", type: "runner", hp: 1, maxHp: 1, pos: 2, dir: 1, stun: 0 },
    { id: "behind", phase: "loop", name: "白面机", type: "runner", hp: 1, maxHp: 1, pos: 11, dir: -1, stun: 0 },
  ];
  run.spawnIndex = CAMPAIGN[0].spawns.length;
  assert.equal(slash(run), true);
  assert.equal(run.kills, 2);
  assert.deepEqual(run.enemies.map((enemy) => enemy.id), ["behind"]);
  assert.equal(run.ammo, CAMPAIGN[0].ammo);
});

test("the shield patrol needs a rear cut; a front cut only chips its armor", () => {
  const run = start();
  run.gaps = [];
  run.player.pos = 0;
  run.player.facing = -1;
  const shield = { id: "shield", phase: "loop", name: "盾牌巡检机", type: "shield", hp: 2, maxHp: 2, pos: 11, dir: 1, stun: 0 };
  run.enemies = [shield];
  run.spawnIndex = CAMPAIGN[0].spawns.length;
  slash(run);
  assert.equal(run.kills, 0);
  assert.equal(shield.hp, 1);
});

test("an aimed nail shot can stop an incoming target and spends exactly one round", () => {
  const run = start();
  run.enemies = [{ id: "aimed", phase: "incoming", name: "闯线机", type: "runner", hp: 1, maxHp: 1, gate: 1, eta: 1, dir: 1, stun: 0 }];
  run.spawnIndex = CAMPAIGN[0].spawns.length;
  const before = run.ammo;
  assert.equal(shoot(run, "aimed"), true);
  assert.equal(run.ammo, before - 1);
  assert.equal(run.core, run.maxCore);
  assert.equal(run.kills, 1);
});

test("a closed route, a complete lap and the kill quota are all required to clear a chapter", () => {
  const run = start();
  run.gaps = [];
  run.lapStart = 0;
  run.lapVisited = [0];
  run.kills = run.quota;
  run.enemies = [];
  run.spawnIndex = CAMPAIGN[0].spawns.length;
  for (let i = 0; i < run.stations; i++) assert.equal(move(run, 1), true);
  assert.equal(run.lapComplete, true);
  assert.equal(run.status, "chapter-clear");
  assert.equal(nextChapter(run).chapter, 1);
  const saved = saveCampaign(run);
  assert.equal(saved.unlocked, 1);
  assert.equal(saved.run.status, "chapter-clear");
});

test("core or railcar failure ends the campaign immediately", () => {
  const core = start();
  core.core = 1;
  core.enemies = [{ id: "late", phase: "incoming", name: "闯线机", type: "runner", hp: 1, maxHp: 1, gate: 1, eta: 1, dir: 1, stun: 0 }];
  core.spawnIndex = CAMPAIGN[0].spawns.length;
  move(core, 1);
  assert.equal(core.status, "lost");

  const car = start();
  car.player.hull = 0;
  assert.equal(checkEnd(car), "lost");
});

test("a deterministic dispatch policy can complete all three authored chapters", () => {
  function routeToGap(run) {
    const queue = [[run.player.pos, []]];
    const visited = new Set([run.player.pos]);
    while (queue.length) {
      const [position, path] = queue.shift();
      if (run.gaps.some((edge) => position === edge || position === (edge + 1) % run.stations)) return path[0] ?? 0;
      for (const direction of [-1, 1]) {
        const edge = direction > 0 ? position : (position - 1 + run.stations) % run.stations;
        if (run.gaps.includes(edge)) continue;
        const next = (position + direction + run.stations) % run.stations;
        if (!visited.has(next)) {
          visited.add(next);
          queue.push([next, [...path, direction]]);
        }
      }
    }
    return 0;
  }

  let run = start(0);
  for (let chapter = 0; chapter < CAMPAIGN.length; chapter++) {
    let actions = 0;
    while (run.status === "playing" && actions < 70) {
      const urgent = run.enemies
        .filter((enemy) => enemy.phase === "incoming" && enemy.eta <= 3 && targetInRange(run, enemy))
        .sort((a, b) => a.eta - b.eta)[0];
      if (urgent && run.ammo > 0) shoot(run, urgent.id);
      else if (run.gaps.length && reachableGaps(run).length) rotateSwitch(run, reachableGaps(run)[0]);
      else if (run.gaps.length) move(run, routeToGap(run));
      else if (canSlash(run)) slash(run);
      else {
        const target = run.enemies.find((enemy) => enemy.phase === "loop" && targetInRange(run, enemy));
        if (target && run.ammo > 0) shoot(run, target.id);
        else if (!move(run, 1)) move(run, -1);
      }
      actions += 1;
    }
    assert.equal(run.status, chapter + 1 === CAMPAIGN.length ? "won" : "chapter-clear", `chapter ${chapter + 1}`);
    if (chapter + 1 < CAMPAIGN.length) {
      run = nextChapter(run);
      startRun(run);
    }
  }
});
