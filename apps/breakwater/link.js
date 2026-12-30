// The helm runs the simulation. A guest only sends bounded controls, never game state.
import { createPeer } from "../partner.js";
import { clamp } from "./game.js";
// Host and guest must display the same timer at whole-second boundaries.
export const wirePrecision = (value) => Math.round(value * 1000) / 1000;
const finite = (n) => Number.isFinite(n) && Math.abs(n) <= 1000;
const fields = (o, names) => o && typeof o === "object" && names.split(" ").every((k) => finite(o[k]));
const position = (o) => fields(o, "x z") && Math.abs(o.x) <= 25 && Math.abs(o.z) <= 24;
const validInput = (u) =>
  u &&
  fields(u, "x z") &&
  Math.hypot(u.x, u.z) <= 1.5 &&
  (!u.aim || position(u)) &&
  ["pulse", "fire", "push"].every((key) => typeof u[key] === "boolean");
export function validState(s) {
  return (
    s &&
    ["ready", "live", "won", "lost", "paused"].includes(s.status) &&
    fields(s, "zone progress kills damage pulses left max hp time ttl") &&
    [0, 1, 2].includes(s.zone) &&
    [-1, 0, 1].includes(s.movers) &&
    typeof s.hard === "boolean" &&
    [4, 6].includes(s.max) &&
    s.hp >= 0 &&
    s.hp <= s.max &&
    s.progress >= 0 &&
    s.progress <= 1 &&
    typeof s.notice === "string" &&
    s.notice.length < 40 &&
    (!s.pulse || (position(s.pulse) && finite(s.pulse.age))) &&
    Array.isArray(s.stock) &&
    s.stock.length === 3 &&
    s.stock.every((n) => n === 0 || n === 2) &&
    Array.isArray(s.boats) &&
    s.boats.length === 2 &&
    s.boats.every(
      (b) =>
        position(b) && fields(b, "vx vz a yaw heat jam burst cooldown") && (!b.beam || position(b.beam)),
    ) &&
    Array.isArray(s.drones) &&
    s.drones.length === s.zone + 2 &&
    s.drones.every(
      (d) =>
        position(d) &&
        fields(d, "flash stun clock respawn hp max") &&
        d.max > 0 &&
        (!d.lock || position(d.lock)),
    )
  );
}
export function radio({ sync, join, leave, pause }) {
  let remote = {},
    last = 0,
    sent = 0,
    lastMessage = 0;
  const peer = createPeer({
    id: "breakwater",
    tip: "房主驾驶黄艇，同伴驾驶青艇。连接后开始新任务，共享护盾与两次干扰。断开后可单人继续。",
    open(host) {
      remote = {};
      sent = 0;
      lastMessage = 0;
      join(host);
    },
    close() {
      remote = {};
      leave();
    },
    receive(m) {
      if (peer.host) {
        if (m.pause === true) {
          pause();
          return;
        }
        if (!validInput(m.u)) return;
        remote = { ...m.u, pulse: !!remote.pulse || m.u.pulse };
        last = performance.now();
      } else if (validState(m.s) && Number.isSafeInteger(m.n) && m.n > lastMessage) {
        lastMessage = m.n;
        sync(m.s);
      }
    },
  });
  return {
    get host() {
      return !peer.connected || peer.host;
    },
    get connected() {
      return peer.connected;
    },
    stop() {
      if (peer.connected && !peer.host) peer.send({ pause: true });
    },
    second() {
      if (performance.now() - last > 850) return {};
      const u = remote;
      remote = { ...remote, pulse: false };
      return u;
    },
    send(s, u) {
      if (!peer.connected) return;
      if (peer.host) {
        const packed = JSON.parse(
          JSON.stringify(s, (_, v) => (typeof v === "number" ? wirePrecision(v) : v)),
        );
        peer.send({ n: ++sent, s: packed });
      } else {
        peer.send({ u: { ...u, x: clamp(u.x, -1, 1), z: clamp(u.z, -1, 1) } });
      }
    },
  };
}
