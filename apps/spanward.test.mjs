import test from "node:test";
import assert from "node:assert/strict";
import {
  brace, buildPair, chooseUpgrade, create, edgeCrossesRival, edgeKeyFor, grid,
  jump, levels, nodeAt, nodePoint, pause, retryChapter, safeLoad, secureCore, start,
} from "./spanward/game.js";

function playRoute(s, nodes) {
  assert.equal(start(s), true);
  for (let i = 0; i < nodes.length - 1; i += 2)
    assert.equal(buildPair(s, nodes[i + 1], nodes[i + 2]), true, s.message);
  for (let i = 1; i < nodes.length; i++) assert.equal(jump(s, nodes[i]), true, s.message);
  assert.equal(s.player, s.core);
  assert.equal(secureCore(s), true);
}

test("spanward: chapter maps retain side-view grid, rival route and even paired bridge lengths", () => {
  assert.deepEqual(grid, { width: 9, height: 7 });
  for (const level of levels) {
    assert.equal(level.recommended[0], level.start);
    assert.equal(level.recommended.at(-1), level.core);
    assert.equal(level.recommended.length % 2, 1);
    assert.ok(level.rival.length - 1 > level.recommended.length - 1);
    for (const path of [level.recommended, level.rival])
      for (let i = 1; i < path.length; i++) {
        const [ax, ay] = nodePoint(path[i - 1]), [bx, by] = nodePoint(path[i]);
        assert.equal(Math.abs(ax - bx) + Math.abs(ay - by), 1);
      }
  }
});

test("spanward: one build order lays two connected bridge pieces; only the linked route can be jumped", () => {
  const s = create(); start(s);
  const [startNode, via, to] = levels[0].recommended;
  const budget = s.budget;
  assert.equal(buildPair(s, to, via), false);
  assert.equal(s.actions, 0);
  assert.equal(buildPair(s, via, to), true);
  assert.equal(s.actions, 1);
  assert.equal(s.playerEdges.length, 2);
  assert.deepEqual(s.playerNodes, [startNode, via, to]);
  assert.equal(jump(s, nodeAt(3, 3)), false);
  assert.equal(jump(s, via), true);
  assert.equal(s.player, via);
  assert.equal(s.budget, budget);
});

test("spanward: planar crossover rejects the bridge while a shared core endpoint remains legal", () => {
  const s = create();
  assert.equal(edgeCrossesRival(s, nodeAt(4, 4), nodeAt(5, 4)), true);
  assert.equal(edgeCrossesRival(s, nodeAt(3, 3), nodeAt(4, 3)), false);
  start(s);
  assert.equal(buildPair(s, nodeAt(1, 3), nodeAt(2, 3)), true);
  assert.equal(buildPair(s, nodeAt(3, 3), nodeAt(4, 3)), true);
  assert.equal(s.frontier, s.core);
  assert.equal(buildPair(s, nodeAt(4, 2), nodeAt(5, 2)), false);
});

test("spanward: the rival visibly builds and advances one platform per deliberate action", () => {
  const s = create(); start(s);
  assert.equal(s.rival.progress, 0);
  assert.equal(buildPair(s, nodeAt(1, 3), nodeAt(2, 3)), true);
  assert.equal(s.rival.progress, 1);
  assert.equal(s.rival.builtEdges, 2);
  assert.equal(buildPair(s, nodeAt(3, 3), nodeAt(4, 3)), true);
  assert.equal(s.rival.progress, 2);
  assert.equal(s.rival.builtEdges, 2);
});

test("spanward: a counterweight delays the rival once; paused plans remain inert", () => {
  const s = create(); start(s);
  assert.equal(brace(s), true);
  assert.equal(s.actions, 1);
  assert.equal(s.rival.progress, 0);
  assert.equal(s.wardCharges, 0);
  assert.equal(pause(s), true);
  const frozen = structuredClone(s);
  assert.equal(buildPair(s, nodeAt(1, 3), nodeAt(2, 3)), false);
  assert.deepEqual(s, frozen);
  assert.equal(pause(s), true);
});

test("spanward: action exhaustion and the rival reaching the core end a chapter", () => {
  const budget = create(); start(budget); budget.budget = 1;
  assert.equal(buildPair(budget, nodeAt(1, 3), nodeAt(2, 3)), true);
  assert.equal(budget.phase, "lost");
  assert.equal(budget.failure, "budget");

  const rival = create(); start(rival);
  assert.equal(buildPair(rival, nodeAt(1, 3), nodeAt(2, 3)), true);
  rival.rival.progress = rival.rival.route.length - 2;
  rival.rival.builtEdges = rival.rival.route.length - 2;
  assert.equal(buildPair(rival, nodeAt(3, 3), nodeAt(4, 3)), true);
  assert.equal(rival.phase, "lost");
  assert.equal(rival.failure, "rival");
});

test("spanward: all three route plans win, upgrades persist, and core protection is required", () => {
  const s = create();
  playRoute(s, levels[0].recommended);
  assert.equal(s.phase, "interlude");
  assert.equal(s.coreProtected, true);
  assert.equal(chooseUpgrade(s, "deck"), true);
  assert.equal(s.budget, levels[1].budget + 2);
  playRoute(s, levels[1].recommended);
  assert.equal(s.phase, "interlude");
  assert.equal(chooseUpgrade(s, "counterweight"), true);
  assert.equal(s.wardCharges, 2);
  playRoute(s, levels[2].recommended);
  assert.equal(s.phase, "won");
  assert.deepEqual(s.chaptersCleared, [0, 1, 2]);
});

test("spanward: saved campaign resumes; malformed edges and rival crossings are refused", () => {
  const s = create(2024); start(s); buildPair(s, nodeAt(1, 3), nodeAt(2, 3)); jump(s, nodeAt(1, 3));
  const restored = safeLoad(JSON.stringify(s));
  assert.deepEqual(restored, s);
  assert.equal(safeLoad("not json"), null);
  assert.equal(safeLoad({ ...s, player: 100 }), null);
  assert.equal(safeLoad({ ...s, rival: { ...s.rival, route: [s.start] } }), null);
  assert.equal(safeLoad({ ...s, playerEdges: [edgeKeyFor(nodeAt(4, 4), nodeAt(5, 4))] }), null);
  const crossedNodes = [nodeAt(0, 3), nodeAt(0, 4), nodeAt(1, 4), nodeAt(2, 4), nodeAt(3, 4), nodeAt(4, 4), nodeAt(5, 4)];
  const crossed = { ...s, player: crossedNodes[0], frontier: crossedNodes.at(-1), playerNodes: crossedNodes,
    playerEdges: crossedNodes.slice(1).map((n, i) => edgeKeyFor(crossedNodes[i], n)) };
  assert.equal(safeLoad(crossed), null);
});

test("spanward: retry clears only the current chapter and returns to briefing", () => {
  const s = create();
  assert.equal(retryChapter(s), true);
  start(s);
  assert.equal(buildPair(s, nodeAt(1, 3), nodeAt(2, 3)), true);
  // Stop without relying on an ending; retry resets the current route and budget.
  assert.equal(retryChapter(s), true);
  assert.equal(s.phase, "ready");
  assert.equal(s.actions, 0);
  assert.deepEqual(s.playerNodes, [levels[0].start]);
});
