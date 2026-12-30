import { test } from "node:test";
import assert from "node:assert/strict";
import { ACTION_ORDER, CHAPTERS, UPGRADES, act, chooseUpgrade, createRun, start } from "./blackrail/game.js";

const begun = () => start(createRun());
const enemy = (id, x, lane = 0, speed = 1, kind = "raider") => ({ id, x, lane, speed, kind });

test("blackrail: starts a four chapter run with a fixed crew order and parallel tracks", () => {
  const run = begun();
  assert.equal(run.phase, "playing");
  assert.equal(run.chapter, 0);
  assert.deepEqual(ACTION_ORDER, ["vanguard", "guardian", "driver"]);
  assert.deepEqual(run.engine, { x: 0, lane: 0 });
  assert.equal(run.fuel, CHAPTERS[0].fuel);
  assert.equal(run.enemies.length, 3);
});

test("blackrail: an invalid move and wrong role do not consume the command", () => {
  const run = begun();
  const blocked = act(run, "step", { dx: 0, laneDelta: 1 });
  assert.equal(blocked.actionIndex, 0);
  assert.match(blocked.message, /固定岔口|相邻亮点/);
  const wrongRole = act(run, "guard");
  assert.equal(wrongRole.actionIndex, 0);
});

test("blackrail: a one node step cannot cross except at a marked switch", () => {
  let run = begun();
  run.crew.vanguard = { x: 2, lane: 0 };
  run.enemies = [];
  run = act(run, "step", { dx: 0, laneDelta: 1 });
  assert.deepEqual(run.crew.vanguard, { x: 2, lane: 1 });
  assert.equal(run.actionIndex, 1);
});

test("blackrail: a leap removes exactly one adjacent enemy and lands two nodes away", () => {
  let run = begun();
  run.crew.vanguard = { x: 2, lane: 0 };
  run.engine = { x: 0, lane: 1 };
  run.enemies = [enemy("target", 3, 0), enemy("unrelated", 6, 0)];
  run = act(run, "jump", { direction: 1 });
  assert.deepEqual(run.crew.vanguard, { x: 4, lane: 0 });
  assert.deepEqual(run.enemies.map((item) => item.id), ["unrelated"]);
  assert.equal(run.scrap, 1);
});

test("blackrail: a blocked landing makes a leap invalid", () => {
  let run = begun();
  run.crew.vanguard = { x: 2, lane: 0 };
  run.crew.guardian = { x: 4, lane: 0 };
  run.enemies = [enemy("target", 3, 0)];
  run = act(run, "jump", { direction: 1 });
  assert.equal(run.actionIndex, 0);
  assert.equal(run.enemies.length, 1);
});

test("blackrail: a guardian shield blocks the next collision without spending core", () => {
  let run = begun();
  run.actionIndex = 1;
  run.enemies = [enemy("target", 1, 0)];
  run = act(run, "guard");
  assert.equal(run.shield, 1);
  run = act(run, "drive", { lane: 0 });
  assert.equal(run.core, 6);
  assert.equal(run.shield, 0);
  assert.equal(run.enemies.length, 0);
});

test("blackrail: collision spends one core and one extra steam", () => {
  let run = begun();
  run.actionIndex = 2;
  run.enemies = [enemy("target", 1, 0)];
  run = act(run, "drive", { lane: 0 });
  assert.equal(run.core, 5);
  assert.equal(run.fuel, CHAPTERS[0].fuel - 2);
  assert.equal(run.enemies.length, 0);
});

test("blackrail: the faster enemy does not pass through a party member", () => {
  let run = begun();
  run.engine = { x: 0, lane: 0 };
  run.crew.vanguard = { x: 4, lane: 1 };
  run.crew.guardian = { x: 1, lane: 0 };
  run.enemies = [enemy("runner", 6, 1, 2, "runner")];
  run = act(run, "hold");
  run = act(run, "hold");
  run = act(run, "drive", { lane: 0 });
  assert.equal(run.enemies[0].x, 5);
});

test("blackrail: spare pressure only works at a departure plate or fixed switch", () => {
  let run = begun();
  run.actionIndex = 1;
  run.engine = { x: 1, lane: 0 };
  const invalid = act(run, "stoke");
  assert.equal(invalid.actionIndex, 1);
  run.engine = { x: 2, lane: 0 };
  run.fuel = 1;
  run = act(run, "stoke");
  assert.equal(run.fuel, 4);
  assert.equal(run.stokeUsed, true);
});

test("blackrail: the train selects a different lane only through the current switch", () => {
  let run = begun();
  run.actionIndex = 2;
  run.engine = { x: 1, lane: 0 };
  const invalid = act(run, "drive", { lane: 1 });
  assert.equal(invalid.actionIndex, 2);
  assert.deepEqual(invalid.engine, { x: 1, lane: 0 });
  run.engine = { x: 2, lane: 0 };
  run.fuel = 4;
  run = act(run, "drive", { lane: 1 });
  assert.deepEqual(run.engine, { x: 3, lane: 1 });
});

test("blackrail: pickup is claimed only by driving onto its exact lane and node", () => {
  let run = begun();
  run.actionIndex = 2;
  run.engine = { x: 2, lane: 0 };
  run.fuel = 4;
  run.pickups = [{ id: "coal", kind: "coal", lane: 1, x: 3, value: 2 }];
  run = act(run, "drive", { lane: 1 });
  assert.equal(run.fuel, 5);
  assert.equal(run.pickups.length, 0);
});

test("blackrail: reaching the chapter gate opens camp and an upgrade resumes the next chapter", () => {
  let run = begun();
  run.chapter = 0;
  run.engine = { x: CHAPTERS[0].length - 1, lane: 0 };
  run.actionIndex = 2;
  run.fuel = 2;
  run.enemies = [];
  run = act(run, "drive", { lane: 0 });
  assert.equal(run.phase, "camp");
  run = chooseUpgrade(run, "boiler");
  assert.equal(run.phase, "playing");
  assert.equal(run.chapter, 1);
  assert.equal(run.fuel, CHAPTERS[1].fuel + 2);
});

test("blackrail: exhausted steam and the used reserve stop the train before the gate", () => {
  let run = begun();
  run.engine = { x: 2, lane: 0 };
  run.actionIndex = 2;
  run.fuel = 1;
  run.stokeUsed = true;
  run.enemies = [];
  run.pickups = [];
  run = act(run, "drive", { lane: 0 });
  assert.equal(run.fuel, 0);
  assert.equal(run.phase, "lost");
  assert.match(run.message, /蒸汽和补压机会都已耗尽/);
});

function canStep(run, dx, laneDelta = 0) {
  const unit = run.crew.vanguard;
  const data = CHAPTERS[run.chapter];
  if (laneDelta) return dx === 0 && data.switches.includes(unit.x)
    && !Object.entries(run.crew).some(([id, other]) => id !== "vanguard" && other.x === unit.x && other.lane !== unit.lane)
    && !(run.engine.x === unit.x && run.engine.lane !== unit.lane);
  const x = unit.x + dx;
  return x >= 0 && x <= data.length
    && !run.enemies.some((item) => item.x === x && item.lane === unit.lane)
    && !Object.entries(run.crew).some(([id, other]) => id !== "vanguard" && other.x === x && other.lane === unit.lane)
    && !(run.engine.x === x && run.engine.lane === unit.lane);
}

test("blackrail: deterministic crew policy can protect the engine through all four chapters", () => {
  let run = begun();
  for (let commands = 0; commands < 500 && !["won", "lost"].includes(run.phase); commands++) {
    const active = ACTION_ORDER[run.actionIndex];
    if (active === "vanguard") {
      const unit = run.crew.vanguard;
      const target = run.enemies.find((item) => item.lane === unit.lane && Math.abs(item.x - unit.x) === 1
        && !run.enemies.some((other) => other.lane === unit.lane && other.x === unit.x + Math.sign(item.x - unit.x) * 2)
        && !Object.entries(run.crew).some(([id, other]) => id !== "vanguard" && other.lane === unit.lane && other.x === unit.x + Math.sign(item.x - unit.x) * 2)
        && !(run.engine.lane === unit.lane && run.engine.x === unit.x + Math.sign(item.x - unit.x) * 2));
      if (target) run = act(run, "jump", { direction: Math.sign(target.x - unit.x) });
      else if (canStep(run, 1)) run = act(run, "step", { dx: 1 });
      else if (canStep(run, 0, 1)) run = act(run, "step", { dx: 0, laneDelta: 1 });
      else if (canStep(run, -1)) run = act(run, "step", { dx: -1 });
      else run = act(run, "hold");
    } else if (active === "guardian") {
      const unit = run.crew.guardian;
      const distance = Math.abs(unit.x - run.engine.x) + (unit.lane === run.engine.lane ? 0 : 1);
      if (distance <= 2 && run.enemies.some((item) => item.lane === run.engine.lane && item.x <= run.engine.x + 4)) run = act(run, "guard");
      else if (!run.stokeUsed && run.fuel <= 2 && (CHAPTERS[run.chapter].switches.includes(run.engine.x) || run.engine.x === 0)) run = act(run, "stoke");
      else run = act(run, "hold");
    } else {
      const current = run.engine.lane;
      const score = (lane) => run.enemies.filter((item) => item.lane === lane && item.x > run.engine.x && item.x <= run.engine.x + 3).length;
      const lane = CHAPTERS[run.chapter].switches.includes(run.engine.x) && score(1 - current) < score(current) ? 1 - current : current;
      run = act(run, "drive", { lane });
    }
    if (run.phase === "camp") run = chooseUpgrade(run, UPGRADES[run.chapter % UPGRADES.length].id);
  }
  assert.equal(run.phase, "won", run.message);
  assert.equal(run.chapter, 3);
  assert.ok(run.core > 0);
});
