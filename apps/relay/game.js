// Metres, seconds. Each sector has a supply gate and a matching power terminal.
export const rows = [
  "BAC",
  "ACB", // A points left. B asks for an early lane change.
  "CBA",
  "BAC",
  "ABC",
  "BCA",
  "CAB",
  "ABC",
  "BCA",
  "CAB",
  "ACB",
  "CBA",
];
export const firstGate = 29,
  span = 73,
  width = 3.85;
export const goal = firstGate + span * (rows.length - 1);
export const gateAt = (n) => firstGate + n * span;
export const colorName = { A: "青色菱形", B: "橙色双线", C: "红色路障" };
export const phase = (s) => (s.index % 2 === 0 ? "架桥" : "通电");
export const carLane = (s) => Math.round(s.x / width) + 1;

export function create(team = false) {
  return {
    team,
    status: "ready",
    index: 0,
    target: 1,
    x: 0,
    lateral: 0,
    speed: 0,
    distance: 0,
    remaining: 12,
    charge: 60,
    boosting: false,
    braking: false,
    paired: null,
    time: 0,
    flash: 0,
    event: "",
    shake: 0,
    gate: 0,
    message: "",
  };
}
export function run(s) {
  if (!["ready", "pause", "handoff"].includes(s.status)) return false;
  s.status = "drive";
  s.message = "";
  return true;
}
export function pause(s) {
  if (s.status !== "drive") return;
  s.status = "pause";
  s.boosting = s.braking = false;
}
export function steer(s, dir) {
  if (s.status !== "drive" || !s.remaining || !Number.isFinite(dir) || dir === 0) return false;
  const next = s.target + Math.sign(dir);
  if (next < 0 || next > 2) return false;
  s.target = next;
  s.remaining--;
  return true;
}

function fail(s, message) {
  s.status = "lost";
  s.message = message;
  s.event = "crash";
  s.boosting = s.braking = false;
  s.shake = 0.8;
}

function pass(s) {
  const lane = carLane(s),
    symbol = rows[s.index][lane];
  // The whole car must clear the pylons. Failure depends on its actual
  // continuous position, never on an unexecuted lane command.
  if (Math.abs(s.x - (lane - 1) * width) > 1.13)
    return fail(s, "撞上门柱。提早变道，过门时尽量保持车身居中。");
  if (symbol === "C") return fail(s, "撞上红色路障。先减速，再选一座有电的门。");
  if (s.paired && s.paired !== symbol)
    return fail(s, "配对断开。通电车必须走" + colorName[s.paired] + "门。");
  s.index++;
  s.flash = 0.82;
  if (s.paired) {
    s.paired = null;
    s.charge = Math.min(100, s.charge + 28);
    s.event = "extend";
  } else {
    s.paired = symbol;
    s.event = "bind";
  }
  if (s.index === rows.length) {
    s.status = "won";
    s.message = "六段跨海桥全部通电，车队安全抵达。";
    s.event = "win";
  } else if (s.team) {
    s.status = "handoff";
    s.message = s.paired
      ? "交给 B 车手，驶过" + colorName[s.paired] + "门。"
      : "交给 A 车手，选择下一段线路。";
  }
  if (s.status !== "drive") s.boosting = s.braking = false;
}

export function step(s, input, dt) {
  if (s.status !== "drive" || !Number.isFinite(dt) || dt <= 0) return;
  s.event = "";
  // Use short slices even on slower GPUs so runner collision can't tunnel.
  while (dt > 1e-8 && s.status === "drive") {
    const h = Math.min(1 / 120, dt);
    dt -= h;
    s.braking = !!input.brake;
    s.boosting = !!input.boost && !s.braking && s.charge > 0;
    const vmax = s.braking ? 12 : s.boosting ? 48 : 26;
    s.speed += Math.max(-h * (s.braking ? 39 : 15), Math.min(h * 19, vmax - s.speed));
    if (s.boosting) s.charge = Math.max(0, s.charge - 12 * h);
    // Critically damped lateral response; high speed needs more lead time.
    const k = 12.3 - s.speed * 0.065;
    s.lateral += h * (k * k * ((s.target - 1) * width - s.x) - 2 * k * s.lateral);
    s.x += s.lateral * h;
    s.distance += h * s.speed;
    s.time += h;
    s.flash = Math.max(0, s.flash - h);
    if (s.distance >= gateAt(s.index)) {
      const overshoot = s.distance - gateAt(s.index);
      pass(s);
      if (s.status !== "drive") {
        s.distance -= overshoot;
        s.time -= overshoot / Math.max(1, s.speed);
      }
    }
  }
}
