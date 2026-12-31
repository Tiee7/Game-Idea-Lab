import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BOARD_SIZES, MAX_FOCUS, createRun, nextBout, queueAction, resolveBeat, snapshot, start, validateRun,
} from "./beatcourt/game.js";

const playing = () => start(createRun(117));
const beat = (run, action) => resolveBeat(queueAction(run, action));

test("beatcourt: a sidestep avoids the public jab and opens the counter window", () => {
  const opened = playing();
  assert.equal(opened.intent.type, "jab");
  assert.deepEqual(opened.intent.cells, [{ x: opened.player.x, y: opened.player.y }]);
  const queued = queueAction(opened, { type: "move", dir: "E" });
  assert.notEqual(queued, opened);
  assert.equal(queueAction(queued, { type: "strike" }), queued, "only one action can be queued per beat");
  const result = resolveBeat(queued);
  assert.equal(result.player.x, 2);
  assert.equal(result.player.hearts, 3);
  assert.equal(result.rival.exposed, true);
  assert.equal(result.turn, 1);
});

test("beatcourt: correct guard blocks and exposes; wrong facing costs one heart", () => {
  const blocked = beat(playing(), { type: "guard", dir: "E" });
  assert.equal(blocked.player.hearts, 3);
  assert.equal(blocked.rival.exposed, true);
  assert.match(blocked.message, /成功格挡/);

  const hit = beat(playing(), { type: "guard", dir: "N" });
  assert.equal(hit.player.hearts, 2);
  assert.equal(hit.rival.exposed, false);
  assert.match(hit.message, /方向错开/);
});

test("beatcourt: strike needs adjacency and an exposed rival", () => {
  const result = beat(playing(), { type: "strike" });
  assert.equal(result.rival.hearts, 3);
  assert.match(result.message, /距离还差一格/);

  const adjacent = snapshot(playing());
  adjacent.player.x = adjacent.rival.x - 1;
  adjacent.rival.exposed = true;
  adjacent.intent = { type: "jab", cells: [{ x: adjacent.player.x, y: adjacent.player.y }], facing: "E", serial: 0, mirrored: false };
  const landed = beat(adjacent, { type: "strike" });
  assert.equal(landed.rival.hearts, 2);
  assert.equal(landed.player.hearts, 3, "a hit interrupts the incoming move");
});

test("beatcourt: mirror flips a complete row and column, redirects the telegraph and reveals two moves", () => {
  const opened = playing();
  const mirror = opened.cells.find((cell) => cell.mirror);
  assert.ok(mirror);
  const oldDanger = opened.cells.find((cell) => cell.x === mirror.x && cell.y === 0).danger;
  const result = beat(opened, { type: "flip", x: mirror.x, y: mirror.y });
  assert.equal(result.focus, MAX_FOCUS - 1);
  assert.notEqual(result.cells.find((cell) => cell.x === mirror.x && cell.y === 0).danger, oldDanger);
  assert.equal(result.forecast.length, 2);
  assert.deepEqual(result.lastReflected.cells, [{ x: result.size - 1 - opened.player.x, y: result.size - 1 - opened.player.y }]);
  assert.match(result.message, /红色预告已反射/);
});

test("beatcourt: insight spends a focus point and leaves a two-beat forecast", () => {
  const result = beat(playing(), { type: "insight" });
  assert.equal(result.focus, 1);
  assert.equal(result.forecast.length, 2);
  assert.deepEqual(result.forecast, ["cross", "rake"]);
  assert.equal(result.player.hearts, 2, "insight does not protect against the current attack");
});

test("beatcourt: standing through three telegraphed hits loses the bout", () => {
  let run = playing();
  run = resolveBeat(run);
  run = resolveBeat(run);
  run = resolveBeat(run);
  assert.equal(run.phase, "between");
  assert.equal(run.losses, 1);
  assert.match(run.message, /耐久耗尽/);
});

test("beatcourt: winning a bout expands the board and best of three ends at two wins", () => {
  let run = playing();
  run = beat(run, { type: "move", dir: "E" });
  run = beat(run, { type: "strike" });
  run = beat(run, { type: "guard", dir: "E" });
  run = beat(run, { type: "strike" });
  run = beat(run, { type: "guard", dir: "E" });
  run = beat(run, { type: "strike" });
  assert.equal(run.phase, "between");
  assert.equal(run.wins, 1);
  run = nextBout(run);
  assert.equal(run.round, 1);
  assert.equal(run.size, BOARD_SIZES[1]);
  assert.equal(run.player.hearts, 3);
  assert.equal(run.focus, MAX_FOCUS);

  run.player.x = run.rival.x - 1;
  run.rival.exposed = true;
  run.intent = { type: "jab", cells: [{ x: run.player.x, y: run.player.y }], facing: "E", serial: 0, mirrored: false };
  run = beat(run, { type: "strike" });
  run = beat(run, { type: "guard", dir: "E" });
  run = beat(run, { type: "strike" });
  run = beat(run, { type: "guard", dir: "E" });
  run = beat(run, { type: "strike" });
  assert.equal(run.phase, "won");
  assert.equal(run.wins, 2);
  assert.ok(run.score >= 200);
});

test("beatcourt: a split score advances to the 9×9 third arena", () => {
  let run = playing();
  run = beat(run, { type: "move", dir: "E" });
  run = beat(run, { type: "strike" });
  run = beat(run, { type: "guard", dir: "E" });
  run = beat(run, { type: "strike" });
  run = beat(run, { type: "guard", dir: "E" });
  run = beat(run, { type: "strike" });
  run = nextBout(run);
  run = snapshot(run);
  run.player.hearts = 1;
  run.rival.exposed = false;
  run = beat(run, { type: "wait" });
  assert.equal(run.losses, 1);
  run = nextBout(run);
  assert.equal(run.round, 2);
  assert.equal(run.size, BOARD_SIZES[2]);
  assert.equal(run.phase, "play");
});

test("beatcourt: edge movement and malformed saved state are rejected", () => {
  const run = playing();
  run.player.x = 0;
  assert.equal(queueAction(run, { type: "move", dir: "W" }), run);
  assert.equal(queueAction(playing(), { type: "nonsense" }).phase, "play");
  assert.equal(validateRun(snapshot(playing())), true);
  const corrupt = snapshot(playing());
  corrupt.player.x = 40;
  assert.equal(validateRun(corrupt), false);
});
