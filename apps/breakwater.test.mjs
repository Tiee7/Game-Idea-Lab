import assert from "node:assert/strict";
import test from "node:test";
import { wirePrecision } from "./breakwater/link.js";
import {
  canLink,
  cargo,
  clearSight,
  create,
  distance,
  dt,
  ports,
  pulseRadius,
  rocks,
  target,
  tick,
  toggle,
} from "./breakwater/game.js";

function launch(hard = false, duo = false) {
  const state = create(hard, duo);
  toggle(state);
  return state;
}

function run(state, seconds, ...inputs) {
  for (let i = 0; i < Math.ceil(seconds / dt); i++) tick(state, inputs);
}

for (const hard of [false, true]) {
  test(`breakwater: ${hard ? "assault" : "standard"} escort clears every port in order`, () => {
    const s = launch(hard);
    const budget = Math.ceil(s.left / dt);
    const expected = ports.map(() => 0);
    for (let i = 0; i < budget && s.status === "live"; i++) {
      const boat = s.boats[0],
        pair = cargo(s),
        zone = s.zone;
      const near = distance(boat, pair) < 3.8;
      const push = near && !s.drones.some((d) => d.hp && !d.stun);
      tick(s, [
        {
          x: near ? 0 : pair.x - boat.x,
          z: near ? 0 : pair.z - boat.z,
          push,
          fire: !push,
        },
      ]);
      if (s.zone !== zone || s.status === "won") {
        assert.ok(push);
        expected[zone] = ports[zone].quota;
        if (s.status !== "won") {
          assert.equal(s.zone, zone + 1);
          assert.ok(ports[s.zone].edge > ports[zone].edge);
          assert.equal(s.progress, 0);
          assert.equal(s.movers, -1);
        }
      }
      assert.deepEqual(s.stock, expected);
    }
    assert.equal(s.status, "won");
    assert.deepEqual(
      s.stock,
      ports.map((port) => port.quota),
    );
    assert.ok(s.hp > 0 && s.kills > 0);
  });
}

test("breakwater: two tugs share one drive, can hand off, and only the escort can shoot", () => {
  const duo = launch(false, true),
    solo = launch();
  const both = { push: true, fire: true };
  assert.ok(duo.boats.every((b) => canLink(duo, b)));
  tick(duo, [both, both]);
  tick(solo, [both]);
  assert.ok(duo.progress > 0);
  assert.equal(duo.progress, solo.progress);
  assert.equal(duo.movers, 0);
  assert.deepEqual(
    duo.boats.map((b) => b.drive),
    [true, false],
  );
  assert.equal(duo.boats[0].beam, null);
  assert.ok(duo.boats[1].beam?.hit);
  tick(duo, [{ fire: true }, both]);
  tick(solo, [both]);
  assert.equal(duo.movers, 1);
  assert.ok(duo.boats[0].beam?.hit);
  assert.equal(duo.progress, solo.progress);
  tick(duo, [both, both]);
  assert.equal(duo.movers, 1);
  const stopped = duo.progress;
  tick(duo);
  assert.equal(duo.movers, -1);
  assert.equal(duo.progress, stopped);
});

test("breakwater: rock cover blocks fire and navigation, the frontier stops a distant tow", () => {
  const s = launch(),
    b = s.boats[0],
    rock = rocks[0];
  Object.assign(b, { x: rock.x, z: rock.z - rock.r - 1.5 });
  const beyond = { x: rock.x, z: rock.z + rock.r + 1.5 };
  assert.equal(clearSight(b, beyond), false);
  assert.equal(clearSight(beyond, b), false);
  assert.equal(target({ drones: [{ ...beyond, hp: 1 }] }, b, beyond), null);
  for (let i = 0; i < 60; i++) {
    tick(s, [{ z: 1 }]);
    assert.ok(b.z < rock.z - rock.r);
  }
  const t = launch();
  run(t, 2, { x: 1 });
  assert.equal(t.boats[0].x, ports[0].edge);
  assert.equal(canLink(t, t.boats[0]), false);
  tick(t, [{ push: true }]);
  assert.equal(t.progress, 0);
  assert.equal(t.movers, -1);
});

test("breakwater: auto fire interrupts a lock, manual bearing can pick another target or miss", () => {
  const s = launch(),
    [near, far] = s.drones,
    b = s.boats[0];
  far.lock = { x: b.x, z: b.z, to: 0 };
  far.clock = dt;
  far.hp = 1;
  assert.equal(target(s, b), far);
  assert.equal(target(s, b, near), near);
  const miss = structuredClone(s);
  tick(miss, [{ fire: true, aim: { x: b.x, z: b.z + 2 } }]);
  assert.equal(miss.boats[0].beam.hit, false);
  assert.equal(miss.hp, miss.max - 1);
  tick(s, [{ fire: true }]);
  assert.equal(far.hp, 0);
  assert.equal(far.lock, null);
  assert.equal(s.kills, 1);
  assert.equal(s.hp, s.max);
});

test("breakwater: sustained fire jams, a hot gun cannot fire until it cools", () => {
  const s = launch(),
    b = s.boats[0],
    d = s.drones[0];
  // Isolate heat from retargeting and ordinary low-health kills.
  s.drones = [d];
  d.hp = d.max = 100;
  d.clock = 30;
  for (let i = 0; i < 5 / dt && !b.jam; i++) tick(s, [{ fire: true }]);
  assert.ok(b.jam > b.cooldown && b.heat > 0.9);
  const hp = d.hp;
  assert.ok(hp < d.max);
  run(s, b.cooldown + dt, { fire: true });
  assert.equal(d.hp, hp);
  run(s, b.jam + dt);
  assert.equal(b.jam, 0);
  assert.ok(b.heat < 0.5);
  tick(s, [{ fire: true }]);
  assert.equal(d.hp, hp - 1);
});

test("breakwater: one shared pulse interrupts nearby locks only and consumes one charge", () => {
  const s = launch(false, true),
    [near, far] = s.drones;
  const b = s.boats[0],
    charges = s.pulses;
  assert.ok(distance(b, near) < pulseRadius && distance(b, far) > pulseRadius);
  near.lock = { ...cargo(s), to: -1 };
  near.clock = dt;
  far.lock = { x: b.x, z: b.z, to: 0 };
  far.clock = 0.5;
  const pulse = { pulse: true };
  tick(s, [pulse, pulse]);
  assert.equal(s.hp, s.max);
  assert.equal(s.pulses, charges - 1);
  assert.ok(near.stun > 0 && near.lock === null);
  assert.ok(!far.stun && far.lock);
  tick(s, [pulse, pulse]);
  assert.equal(s.pulses, charges - 1);
  s.pulses = 0;
  s.pulse = null;
  tick(s, [pulse, pulse]);
  assert.equal(s.pulse, null);
  assert.equal(s.pulses, 0);
});

test("breakwater: an incoming lock can be dodged, the final hit ends play", () => {
  const s = launch(),
    b = s.boats[0],
    d = s.drones[0];
  s.hp = 1;
  d.lock = { x: b.x, z: b.z, to: 0 };
  d.clock = 0.5;
  const dodge = structuredClone(s);
  run(dodge, 0.6, { x: 1 });
  assert.equal(dodge.hp, 1);
  assert.equal(dodge.drones[0].lock, null);
  run(s, 0.6);
  assert.equal(s.hp, 0);
  assert.equal(s.status, "lost");
  const ended = structuredClone(s);
  toggle(s);
  tick(s, [{ fire: true, pulse: true }]);
  assert.deepEqual(s, ended);
});

test("breakwater: delivery wins on the last tick even under fire, partial quotas time out", () => {
  const s = launch();
  s.zone = ports.length - 1;
  s.stock = ports.map((p, i) => (i < s.zone ? p.quota : 0));
  s.progress = 1 - 1e-6;
  s.left = dt;
  s.hp = 1;
  const pair = cargo(s);
  Object.assign(s.boats[0], { x: pair.x, z: pair.z + 2 });
  Object.assign(s.drones[0], { clock: dt, lock: { ...pair, to: -1 } });
  const late = structuredClone(s);
  late.drones = [];
  tick(late);
  assert.equal(late.left, 0);
  assert.equal(late.hp, 1);
  assert.equal(late.status, "lost");
  tick(s, [{ push: true }]);
  assert.equal(s.status, "won");
  assert.equal(s.left, 0);
  assert.equal(s.hp, 1);
  assert.deepEqual(
    s.stock,
    ports.map((p) => p.quota),
  );
  const won = structuredClone(s);
  tick(s, [{ push: true }]);
  assert.deepEqual(s, won);
});

test("breakwater: ready and paused states are inert, restarting clears both boats", () => {
  const s = create(true, true),
    initial = structuredClone(s);
  const inputs = [
    { pulse: true, push: true },
    { x: 1, fire: true },
  ];
  tick(s, inputs);
  assert.deepEqual(s, initial);
  toggle(s);
  tick(s, inputs);
  assert.ok(s.progress && s.pulse && s.boats[1].heat);
  toggle(s);
  assert.equal(s.status, "paused");
  const paused = structuredClone(s);
  run(s, 5, ...inputs);
  assert.deepEqual(s, paused);
  toggle(s);
  tick(s);
  assert.ok(s.left < paused.left);
  assert.deepEqual(create(s.hard, s.boats.length === 2), initial);
});

test("breakwater: both clocks agree on the exact second after 60 simulation steps", () => {
  const s = launch(false, true);
  run(s, 1);
  toggle(s);
  const guest = wirePrecision(s.left);
  assert.equal(guest, 89);
  assert.equal(wirePrecision(guest), guest);
  assert.equal(Math.ceil(wirePrecision(s.left + dt)), 90);
});
