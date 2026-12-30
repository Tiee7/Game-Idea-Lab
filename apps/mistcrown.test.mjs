import { test } from "node:test";
import assert from "node:assert/strict";
import {
  AIM_LIMIT,
  STAGE_QUOTA,
  brace,
  chooseUpgrade,
  createRun,
  establishRelay,
  finishRound,
  fireAt,
  previewShot,
  rotateIsland,
  selectIsland,
  selectTarget,
  setAim,
  start,
  statusFor,
  validateRun,
} from "./mistcrown/game.js";

function directShot(state, targetId) {
  for (const island of state.islands) {
    let candidate = selectTarget(selectIsland(state, island.id), targetId);
    let preview = previewShot(candidate);
    if (preview?.inArc && !preview.blocked) return { candidate, preview, rotation: null };
    if (!candidate.crew.navigator.spent) {
      for (const direction of [-1, 1]) {
        const rotated = rotateIsland(candidate, island.id, direction);
        preview = previewShot(rotated);
        if (preview?.inArc && !preview.blocked) return { candidate: rotated, preview, rotation: direction };
      }
    }
  }
  return null;
}

function winningCampaign(seed = 105) {
  let state = start(createRun(seed));
  while (state.phase !== "won" && state.phase !== "lost") {
    if (state.phase === "upgrade") {
      state = chooseUpgrade(state, "ammo");
      continue;
    }
    const target = state.enemies.filter((enemy) => enemy.alive && !enemy.shield).sort((a, b) => a.eta - b.eta || a.hp - b.hp)[0];
    const shot = target && directShot(state, target.id);
    if (shot) {
      state = setAim(shot.candidate, Math.round(shot.preview.relative));
      state = fireAt(state, target.id);
    }
    if (!state.crew.navigator.spent) {
      const island = state.islands.find((item) => item.id !== state.selectedIsland);
      state = rotateIsland(state, island.id, 1);
    }
    if (!state.crew.warden.spent) state = brace(state);
    state = finishRound(state);
  }
  return state;
}

test("mistcrown: fixed seeds build expanding 3D battlefields with stable enemy manifests", () => {
  const a = createRun(105);
  const b = createRun(105);
  const c = createRun(106);
  assert.deepEqual(a.islands, b.islands);
  assert.deepEqual(a.enemies, b.enemies);
  assert.notDeepEqual(a.enemies, c.enemies);
  assert.equal(a.islands.length, 4);
  assert.equal(a.enemies.length, 3);
  assert.equal(validateRun(a), true);
  assert.equal(statusFor(a), "远征待命");
  assert.equal(STAGE_QUOTA, 2);
});

test("mistcrown: one navigator command turns a local island by 45 degrees", () => {
  let state = start(createRun(105));
  const original = state.islands.find((island) => island.id === "east").rotation;
  state = selectIsland(state, "east");
  state = rotateIsland(state, "east", 1);
  assert.equal(state.islands.find((island) => island.id === "east").rotation, (original + 1) % 8);
  assert.equal(state.crew.navigator.spent, true);
  assert.equal(state.orders, 1);
  assert.equal(rotateIsland(state, "east", -1), state);
});

test("mistcrown: narrow firing arc makes island rotation a meaningful order", () => {
  let state = start(createRun(105));
  state = selectIsland(state, "east");
  state = selectTarget(state, "s1-enemy-0");
  const before = previewShot(state);
  assert.equal(before.inArc, false);
  state = rotateIsland(state, "east", 1);
  const after = previewShot(state);
  assert.equal(after.inArc, true);
  assert.equal(after.error, 0);
});

test("mistcrown: continuous aim clamps to the firing arc and reports its live shot preview", () => {
  let state = start(createRun(105));
  state = selectTarget(state, "s1-enemy-0");
  assert.equal(setAim(state, 100).aimOffset, AIM_LIMIT);
  state = selectIsland(state, "east");
  state = rotateIsland(state, "east", 1);
  state = selectTarget(state, "s1-enemy-0");
  state = setAim(state, 0);
  assert.equal(previewShot(state).accurate, true);
});

test("mistcrown: one temporary relay bypasses the specific island that blocks a shot", () => {
  let state = start(createRun(105));
  state = {
    ...state,
    selectedIsland: "west",
    islands: state.islands.map((island) => island.id === "west" ? { ...island, rotation: 0 } : island),
  };
  state = selectTarget(state, "s1-enemy-0");
  assert.equal(previewShot(state).blocker, "east");
  state = establishRelay(state, "east");
  assert.equal(previewShot(state).relayed, true);
  state = setAim(state, 0);
  state = fireAt(state);
  assert.equal(state.enemies.find((enemy) => enemy.id === "s1-enemy-0").alive, false);
  assert.equal(state.relay, null);
  assert.equal(state.relayCharges, 0);
});

test("mistcrown: a relay names the visible blocker without spending the order on a wrong island", () => {
  let state = start(createRun(105));
  state = {
    ...state,
    selectedIsland: "west",
    islands: state.islands.map((island) => island.id === "west" ? { ...island, rotation: 0 } : island),
  };
  state = selectTarget(state, "s1-enemy-0");
  const result = establishRelay(state, "north");
  assert.equal(result.crew.navigator.spent, false);
  assert.equal(result.relayCharges, 1);
  assert.equal(result.message, "火线被东砧岛遮住；星链需要连到这座岛。");
});

test("mistcrown: a relay cannot replace the island turn needed to enter the firing arc", () => {
  let state = start(createRun(105));
  state = selectTarget(state, "s1-enemy-0");
  const result = establishRelay(state, "east");
  assert.equal(result.crew.navigator.spent, false);
  assert.equal(result.relayCharges, 1);
  assert.equal(result.message, "目标还在炮口射界外；先转岛把火线对准，再搭星链。");
});

test("mistcrown: a misaligned shot spends a bolt and command but does not damage the target", () => {
  let state = start(createRun(105));
  state = selectIsland(state, "north");
  state = selectTarget(state, "s1-enemy-0");
  state = setAim(state, 0);
  const before = state.ammo;
  state = fireAt(state);
  assert.equal(state.ammo, before - 1);
  assert.equal(state.crew.gunner.spent, true);
  assert.equal(state.enemies.find((enemy) => enemy.id === "s1-enemy-0").alive, true);
  assert.match(state.message, /射界外/);
});

test("mistcrown: shielded ships need a separate hit before their hull can be broken", () => {
  let state = start(createRun(105));
  state = { ...state, round: state.roundLimit, stageKills: state.quota, kills: state.quota };
  state = brace(state);
  state = finishRound(state);
  state = chooseUpgrade(state, "ammo");
  const target = state.enemies.find((enemy) => enemy.shield);
  const direct = directShot(state, target.id);
  const result = direct && { probe: direct.candidate, shot: direct.preview };
  assert.ok(result);
  state = setAim(result.probe, Math.round(result.shot.relative));
  state = fireAt(state, target.id);
  assert.equal(state.enemies.find((enemy) => enemy.id === target.id).shield, false);
  assert.equal(state.enemies.find((enemy) => enemy.id === target.id).alive, true);
  assert.equal(state.stageKills, 0);
});

test("mistcrown: ward blocks the first incoming strike; the next one damages the core", () => {
  let state = start(createRun(105));
  state = {
    ...state,
    enemies: state.enemies.map((enemy, index) => ({ ...enemy, eta: index < 2 ? 1 : 3 })),
  };
  state = brace(state);
  assert.equal(state.wards, 1);
  state = finishRound(state);
  assert.equal(state.core, 4);
  assert.equal(state.round, 2);
});

test("mistcrown: stage quotas gate island expansion and upgrades refill the expanded magazine", () => {
  let state = start(createRun(105));
  state = { ...state, stageKills: STAGE_QUOTA, round: 3, kills: STAGE_QUOTA };
  state = brace(state);
  state = finishRound(state);
  assert.equal(state.phase, "upgrade");
  state = chooseUpgrade(state, "ammo");
  assert.equal(state.phase, "command");
  assert.equal(state.stage, 2);
  assert.equal(state.islands.length, 6);
  assert.equal(state.ammo, 5);
  assert.equal(state.round, 1);
});

test("mistcrown: a deterministic command policy clears all three expanded chapters", () => {
  const state = winningCampaign(105);
  assert.equal(state.phase, "won");
  assert.equal(state.stage, 3);
  assert.equal(state.islands.length, 8);
  assert.ok(state.kills >= 6);
  assert.ok(state.core > 0);
});

test("mistcrown: empty or terminal rounds reject invalid orders and preserve state", () => {
  const state = createRun(105);
  assert.equal(finishRound(state), state);
  assert.equal(rotateIsland(state, "missing", 1), state);
  assert.equal(setAim(state, Number.NaN), state);
  assert.equal(chooseUpgrade(state, "missing"), state);
  const terminal = winningCampaign(105);
  assert.equal(fireAt(terminal, terminal.enemies[0]?.id), terminal);
});
