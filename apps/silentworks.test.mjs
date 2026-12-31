import test from "node:test";
import assert from "node:assert/strict";
import {
  ACTIONS_PER_SHIFT, ALERT_LIMIT, STAGES, assemble, chooseUpgrade, create,
  distract, endShift, hide, load, move, pause, save, sees, slide, start, upgrades,
} from "./silentworks/game.js";

const directions = {R:[1,0],L:[-1,0],D:[0,1],U:[0,-1]};
const fresh = () => { const s = create(); start(s); return s; };

test("silentworks: four workshops expand, and every public patrol route is cardinal and walkable", () => {
  assert.deepEqual(STAGES.map((s) => [s.width,s.height]), [[9,7],[10,8],[11,8],[12,9]]);
  assert.deepEqual(STAGES.map((s) => s.guards?.length ?? s.patrols.length), [1,2,2,2]);
  for (const stage of STAGES) {
    const blocked = new Set(stage.walls.map(([x,y]) => `${x},${y}`));
    for (const patrol of stage.patrols) {
      for (let i = 0; i < patrol.route.length; i++) {
        const here = patrol.route[i], next = patrol.route[(i + 1) % patrol.route.length];
        assert.equal(Math.abs(here[0]-next[0]) + Math.abs(here[1]-next[1]), 1, `${stage.name} guard route jumps`);
        assert.ok(!blocked.has(`${here[0]},${here[1]}`), `${stage.name} guard begins inside a wall`);
      }
    }
    assert.equal(stage.parts.length, 3);
    for (const p of [...stage.parts, {x:stage.bench[0],y:stage.bench[1]}, {x:stage.exit[0],y:stage.exit[1]}])
      assert.ok(!blocked.has(`${p.x},${p.y}`), `${stage.name} objective inside a wall`);
  }
});

test("silentworks: commands move one grid cell, collect the numbered recipe in order, and reject walls", () => {
  const s = fresh();
  assert.equal(ACTIONS_PER_SHIFT, 3);
  assert.equal(move(s, 2, 0), false);
  assert.equal(move(s, 0, -1), true);
  assert.equal(move(s, 1, 0), true);
  assert.equal(move(s, 0, -1), true);
  assert.equal(s.stage.partsFound, 1);
  assert.equal(s.actions, 0, "third command ends the work shift");
  assert.equal(s.stage.guards[0].step, 1);

  s.stage.player = [5,1];
  s.stage.partsFound = 0;
  assert.equal(move(s, 1, 0), true);
  assert.equal(s.stage.partsFound, 0, "02 cannot be recorded before 01");
  assert.match(s.message, /图样顺序/);
  s.stage.player = [2,1];
  assert.equal(move(s, 1, 0), false, "fixed steel wall blocks movement");
});

test("silentworks: a sliding overhead baffle changes sight without blocking the floor", () => {
  const s = fresh();
  const guard = s.stage.guards[0];
  guard.route = [[2,3],[3,3],[4,3],[5,3]];
  guard.position = [2,3];
  guard.step = 0;
  s.stage.player = [6,3];
  assert.equal(sees(s, guard), false, "panel A occludes the scan lane");
  assert.equal(slide(s, "A", -1), true);
  assert.equal(slide(s, "A", -1), true);
  assert.deepEqual(s.stage.panelPositions.A, [2,3]);
  assert.equal(sees(s, guard), true, "moving the panel past the guard opens the sight lane");
  s.stage.player = [8,3];
  assert.equal(move(s, 1, 0), false, "map boundary is enforced even under an overhead baffle");
  assert.equal(slide(s, "A", -1), false, "panel cannot pass its rail stop");
});

test("silentworks: hiding cools alert, while a sound beacon suppresses one guard scan", () => {
  const s = fresh();
  s.alert = 2;
  s.stage.player = [1,5];
  assert.equal(hide(s), true);
  assert.equal(endShift(s), true);
  assert.equal(s.alert, 1);
  assert.equal(s.hidden, false);

  s.stage.player = [7,3];
  assert.equal(sees(s, s.stage.guards[0]), true);
  assert.equal(distract(s, [7,1]), true);
  assert.equal(s.beacons, 1);
  assert.equal(endShift(s), true);
  assert.equal(s.alert, 1, "the lured guard skips its scan for this handoff");
  assert.equal(s.decoy, null);
  assert.equal(distract(s, [5,3]), true, "the second beacon is still available");
  assert.equal(distract(s, [5,3]), false, "charges cannot be overspent");
});

test("silentworks: a guard landing on the carrier damages the protected core sample", () => {
  const s = fresh();
  const guard = s.stage.guards[0];
  s.stage.player = [7,3];
  guard.step = 1;
  guard.position = [...guard.route[guard.step]];
  s.actions = 1;
  assert.equal(endShift(s), true);
  assert.equal(s.cargo, 2);
  assert.equal(s.alert, 1);
  assert.equal(guard.position[0], 7);
  assert.equal(guard.position[1], 2, "patrol does not overlap the player");
});

test("silentworks: assembly requires the complete ordered recipe at the workbench", () => {
  const s = fresh();
  s.stage.player = [...s.stage.bench];
  assert.equal(assemble(s), false);
  s.stage.partsFound = 3;
  assert.equal(assemble(s), true);
  assert.equal(s.stage.assembled, true);
  assert.equal(s.phase, "live");
  assert.equal(move(s, 1, 0), true);
  assert.equal(s.phase, "upgrade");
  assert.equal(s.stageIndex, 0);
});

test("silentworks: upgrades persist, cool heat, repair cargo, add beacons and improve the baffle ratchet", () => {
  const s = fresh();
  s.phase = "upgrade";
  s.alert = 4;
  s.cargo = 2;
  assert.equal(chooseUpgrade(s, "shell"), true);
  assert.equal(s.cargoMax, 4);
  assert.equal(s.cargo, 3);
  assert.equal(s.alert, 2);
  assert.equal(s.stageIndex, 1);
  assert.equal(s.stage.width, 10);
  assert.equal(s.phase, "live");
  assert.equal(chooseUpgrade(s, "shell"), false);

  s.phase = "upgrade";
  assert.equal(chooseUpgrade(s, "beacon"), true);
  assert.equal(s.beacons, 3);
  s.phase = "upgrade";
  assert.equal(chooseUpgrade(s, "ratchet"), true);
  assert.ok(upgrades.some((item) => item.id === "ratchet"));
  assert.equal(s.stage.width, 12);
  const before = s.stage.panelPositions.F[0];
  assert.equal(slide(s, "F", 1), true);
  assert.equal(s.stage.panelPositions.F[0], before + 2, "ratchet moves the panel two cells per command");
});

test("silentworks: a fixed four-layer route can collect, assemble and extract with public choices", () => {
  const routes = [
    ["R","U","U","U","R","R","R","R","D","D","D","D","D","U","U","R","ASSEMBLE","R"],
    ["R","U","U","U","U","R","U","U","R","R","R","R","D","D","D","D","R","D","D","U","U","ASSEMBLE","R"],
    ["R","U","U","U","U","R","R","R","R","R","R","D","R","D","D","D","D","D","L","R","U","U","ASSEMBLE","R"],
    ["R","U","U","U","U","U","R","D","D","R","R","R","R","R","U","R","U","L","D","D","D","R","D","D","R","U","U","ASSEMBLE","R"],
  ];
  const choices = ["shell","beacon","ratchet"];
  const s = fresh();
  for (let i = 0; i < routes.length; i++) {
    for (const op of routes[i]) {
      const ok = op === "ASSEMBLE" ? assemble(s) : move(s, ...directions[op]);
      assert.equal(ok, true, `layer ${i + 1} rejects ${op} at ${s.stage.player}`);
    }
    assert.equal(s.phase, i === routes.length - 1 ? "won" : "upgrade");
    assert.equal(s.stage.partsFound, 3);
    assert.equal(s.stage.assembled, true);
    if (s.phase === "upgrade") assert.equal(chooseUpgrade(s, choices[i]), true);
  }
  assert.equal(s.stageIndex, 3);
  assert.equal(s.alert, 2);
  assert.equal(s.cargo, 2);
  assert.equal(s.phase, "won");
});

test("silentworks: pause freezes commands and stored runs reject malformed state", () => {
  const s = fresh();
  const before = s.stage.player.slice();
  assert.equal(pause(s), true);
  assert.equal(move(s, 1, 0), false);
  assert.deepEqual(s.stage.player, before);
  assert.equal(pause(s), true);
  assert.equal(move(s, 1, 0), true);
  assert.deepEqual(load(save(s)), s);
  assert.equal(load("{bad save").phase, "ready");
  const corrupt = structuredClone(s);
  corrupt.stage.player = [999,999];
  assert.equal(load(corrupt).phase, "ready");
  assert.equal(ALERT_LIMIT, 5);
});
