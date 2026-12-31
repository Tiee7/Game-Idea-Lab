import { test } from "node:test";
import assert from "node:assert/strict";
import {
  connect,
  create,
  chooseUpgrade,
  dodge,
  load,
  move,
  parry,
  place,
  poweredSockets,
  serialize,
  start,
  strike,
  tick,
  togglePause,
} from "./furnace-ward/game.js";

function inPlay() { return start(create(122)); }

test("furnace-ward: movement wraps the circular track and refuses the outer boundary", () => {
  let s = inPlay();
  s = { ...s, player: { ...s.player, sector: 0 } };
  s = move(s, 0, -1);
  assert.equal(s.player.sector, 7);
  const edge = { ...s, player: { ...s.player, lane: 0 } };
  assert.equal(move(edge, -1, 0), edge);
});

test("furnace-ward: inner forge powers a connected ward, disconnected nodes stay dark", () => {
  let s = inPlay();
  s = place(s, 0, 0, "forge");
  s = place(s, 1, 0, "ward");
  assert.equal(poweredSockets(s).has(0), true);
  assert.equal(poweredSockets(s).has(8), false);
  s = connect(s, 0, 8);
  assert.equal(poweredSockets(s).has(8), true);
  assert.equal(s.energy, 0);
  assert.equal(connect(s, 0, 8), s, "duplicate connection is rejected");
});

test("furnace-ward: device placement needs a free socket, valid type and local reach", () => {
  let s = inPlay();
  assert.equal(place(s, 2, 5, "forge"), s, "out of reach");
  assert.equal(place(s, 1, 0, "beacon"), s, "unknown device");
  s = place(s, 1, 0, "forge");
  assert.equal(place(s, 1, 0, "ward"), s, "occupied socket");
});

test("furnace-ward: a powered ward grounds a lit fissure but an unpowered ward does not", () => {
  let s = inPlay();
  s = place(s, 0, 0, "ward");
  s = { ...s, hazard: { mode: "active", timer: 1, index: 0, lane: 0, sector: 0 } };
  s = move(s, -1, 0);
  assert.equal(s.phase, "play");
  assert.equal(s.player.lane, 0);

  let exposed = inPlay();
  exposed = place(exposed, 1, 1, "ward");
  exposed = { ...exposed, hazard: { mode: "active", timer: 1, index: 0, lane: 1, sector: 1 } };
  exposed = move(exposed, 0, 1);
  assert.equal(exposed.phase, "lost");
  assert.match(exposed.message, /裂隙/);
});

test("furnace-ward: a connected forge produces one ember on a full loop", () => {
  let s = inPlay();
  s = place(s, 0, 0, "forge");
  for (let i = 0; i < 20; i++) s = tick(s, 0.25);
  assert.equal(s.energy, 4);
  assert.equal(s.phase, "play");
});

test("furnace-ward: a parry inside the boss tell window interrupts and returns ember", () => {
  let s = inPlay();
  s = {
    ...s,
    time: 1,
    boss: { ...s.boss, lane: 1, sector: 0, hp: 2, mode: "tell", timer: 0.2 },
  };
  s = parry(s);
  s = tick(s, 0.25);
  assert.equal(s.boss.hp, 1);
  assert.equal(s.boss.mode, "recover");
  assert.equal(s.energy, 6);
  assert.match(s.message, /精准弹反/);
});

test("furnace-ward: the enemy damages an exposed core from the inner ring, powered wards stop it", () => {
  let s = inPlay();
  s = { ...s, boss: { ...s.boss, lane: 0, sector: 4, mode: "tell", timer: 0.2 } };
  s = tick(s, 0.25);
  assert.equal(s.core, 4);

  let guarded = inPlay();
  guarded = { ...guarded, player: { ...guarded.player, sector: 4 } };
  guarded = place(guarded, 0, 4, "ward");
  guarded = { ...guarded, boss: { ...guarded.boss, lane: 0, sector: 4, mode: "tell", timer: 0.2 } };
  guarded = tick(guarded, 0.25);
  assert.equal(guarded.core, 5);
  assert.match(guarded.message, /护轨/);
});

test("furnace-ward: missing the parry loses health, while a clear heavy hit breaks two armor", () => {
  let s = inPlay();
  s = {
    ...s,
    boss: { ...s.boss, lane: 1, sector: 0, mode: "tell", timer: 0.2 },
  };
  s = tick(s, 0.25);
  assert.equal(s.player.hp, 3);
  assert.equal(s.core, 5);

  let heavy = inPlay();
  heavy = { ...heavy, boss: { ...heavy.boss, lane: 1, sector: 1, mode: "recover", hp: 3 } };
  heavy = strike(heavy);
  assert.equal(heavy.boss.hp, 1);

  let opening = inPlay();
  opening = { ...opening, boss: { ...opening.boss, lane: 1, sector: 0, hp: 3 } };
  opening = strike(opening);
  assert.equal(opening.boss.mode, "recover");
  assert.equal(opening.boss.hp, 2);
  assert.equal(opening.boss.timer, 1.8);
  assert.equal(strike(opening), opening, "a second strike during weapon recovery is ignored");
  opening = tick(tick(opening, 0.25), 0.2);
  opening = strike(opening);
  assert.equal(opening.boss.hp, 0);
  assert.equal(opening.phase, "between");
});

test("furnace-ward: a sidestep avoids the telegraphed strike without crossing a closed lane", () => {
  let s = inPlay();
  s = { ...s, boss: { ...s.boss, lane: 1, sector: 0, mode: "tell", timer: 0.2 } };
  s = dodge(s, 0, -1);
  assert.equal(s.player.sector, 7);
  s = tick(s, 0.25);
  assert.equal(s.player.hp, 4);
  const base = inPlay();
  const edge = { ...base, player: { ...base.player, lane: 0 } };
  assert.equal(dodge(edge, -1, 0), edge);
});

test("furnace-ward: defeating three distinct wave bosses requires and applies intermission upgrades", () => {
  let s = inPlay();
  for (let wave = 0; wave < 3; wave++) {
    s = { ...s, boss: { ...s.boss, lane: s.player.lane, sector: s.player.sector, hp: 1, mode: "recover" } };
    s = strike(s);
    if (wave < 2) {
      assert.equal(s.phase, "between");
      s = chooseUpgrade(s, wave === 0 ? "repair" : "forge");
      assert.equal(s.phase, "play");
      assert.equal(s.wave, wave + 1);
      s = tick(tick(s, 0.25), 0.25);
    } else assert.equal(s.phase, "won");
  }
  assert.equal(chooseUpgrade(s, "repair"), s, "terminal input is ignored");
});

test("furnace-ward: pause freezes world time and save validation rejects corrupt graphs", () => {
  let s = inPlay();
  const legacy = create(122);
  delete legacy.player.attackReadyAt;
  assert.equal(load(legacy).player.attackReadyAt, legacy.time, "older local saves migrate to a ready weapon");
  const before = s.time;
  s = togglePause(s);
  assert.equal(tick(s, 2), s);
  s = togglePause(s);
  assert.equal(s.phase, "play");
  assert.equal(s.time, before);
  assert.equal(load(serialize(s)).phase, "play");
  const corrupt = JSON.parse(serialize(s));
  corrupt.links.push([0, 23]);
  assert.equal(load(corrupt), null);
  const missingCapacity = JSON.parse(serialize(s));
  delete missingCapacity.energyMax;
  assert.equal(load(missingCapacity), null);
  assert.equal(load("not json"), null);
});
