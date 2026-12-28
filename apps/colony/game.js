// Each row is a separate circular loading track. A fault is checked on
// every crossed berth, before a crane can service its next container.
export const ports = [
  {
    name: "浅湾",
    tracks: [
      [3, 6, [1, 4]],
      [4, 1, [3, 6]],
      [2, 5, [0, 7]],
    ],
    width: 0.33,
  },
  {
    name: "盐礁",
    tracks: [
      [5, 3, [0, 2, 6]],
      [2, 4, [0, 1, 6]],
      [4, 7, [2, 5]],
    ],
    width: 0.27,
  },
  {
    name: "鲸落港",
    tracks: [
      [2, 1, [0, 3, 6]],
      [5, 6, [0, 2, 4]],
      [3, 7, [0, 1, 4, 6]],
    ],
    width: 0.21,
  },
];
export const techs = [
  { name: "潮汐磨坊", benefit: "炊事班每班多产 1 份口粮" },
  { name: "精炼炉", benefit: "每箱多提炼 1 份钢材" },
  { name: "双速绞盘", benefit: "可一次推移两格，逐格卸货" },
];
export function begin(port = 0) {
  return {
    port,
    slots: ports[port].tracks.map((row) => row[2].slice()),
    tech: [],
    food: 5,
    metal: 1,
    day: 1,
    shield: false,
    phase: "idle",
    log: "金色吊架自动卸货。点轨道两端的箭头安排推移。",
    failure: "",
  };
}
export function load(s) {
  return s.slots.flat().length;
}
export function shortage(s) {
  return s.day % 4 === 0;
}
export function produce(s) {
  return s.tech.includes(1) ? 3 : 2;
}
export function cook(s) {
  return s.tech.includes(0) ? 2 : 1;
}
export function duration(s) {
  return 1.8 - s.port * 0.1;
}
export function signal(s) {
  const start = 0.41 + ((s.day * 3 + s.port) % 5) * 0.047;
  return [start, start + ports[s.port].width];
}
export function chooseCrew(s, shield) {
  if (s.phase !== "idle" || shortage(s) || (shield && !s.metal)) return false;
  s.shield = !!shield;
  return true;
}
export function order(s, row, direction, distance = 1) {
  if (
    s.phase !== "idle" ||
    !s.slots[row]?.length ||
    ![-1, 1].includes(direction) ||
    (distance !== 1 && (distance !== 2 || !s.tech.includes(2)))
  )
    return false;
  s.move = { row, direction, distance };
  s.phase = "signal";
  s.log = "指针进入金色区间时按下「接合」。";
  return true;
}
export function cancel(s) {
  if (s.phase !== "signal") return false;
  s.phase = "idle";
  delete s.move;
  s.log = "已暂停吊运，重新选择推移方向。";
  return true;
}
export function upgrade(s, id) {
  if (s.phase !== "idle" || s.metal < 4 || s.tech.includes(id) || !Number.isInteger(id) || !techs[id])
    return false;
  s.metal -= 4;
  s.tech.push(id);
  s.log = techs[id].name + "投产。" + techs[id].benefit + "。";
  return true;
}
export function trace(s, row, direction, distance = 1) {
  const [dock, leak] = ports[s.port].tracks[row];
  const stops = [s.slots[row]];
  let fault = false,
    unloaded = 0;
  for (let j = 0; j < distance; j++) {
    const next = stops.at(-1).map((k) => (k + direction + 8) % 8);
    if (next.includes(leak) && !s.shield) {
      stops.push(next);
      fault = true;
      break;
    }
    if (next.includes(dock)) unloaded++;
    stops.push(next.filter((k) => k !== dock));
    if (!stops.at(-1).length) break;
  }
  return { stops, fault, unloaded };
}
function fail(s, msg) {
  s.failure = msg;
  s.phase = "lost";
  s.log = msg;
}
export function engage(s, time) {
  if (s.phase !== "signal" || !Number.isFinite(time) || time < 0) return null;
  const [start, end] = signal(s),
    { row, direction, distance } = s.move;
  delete s.move;
  s.phase = "idle";
  if (time < start || time > end) {
    const label = time < start ? "偏早" : "偏晚";
    s.food--;
    s.log = label + "，轨道未启动。检修消耗 1 份口粮。";
    if (s.food === 0) fail(s, "检修耗尽了口粮。");
    return { label };
  }
  const { stops, unloaded, fault } = trace(s, row, direction, distance);
  s.slots[row] = stops.at(-1);
  if (s.shield) s.metal--;
  if (fault) {
    fail(s, "货箱滑入红色裂口，吊运中断。派检修班封住裂口再通过。");
    return { label: "触险", stops, direction, row };
  }
  const gain = unloaded * produce(s);
  s.metal = Math.min(12, s.metal + gain);
  s.food = Math.min(8, s.food - 1 + (shortage(s) || s.shield ? 0 : cook(s)));
  s.day++;
  s.shield = false;
  s.log = unloaded
    ? "已卸 " + unloaded + " 箱，提炼 " + gain + " 钢。"
    : "接合成功，已推移 " + (stops.length - 1) + " 格。";
  if (!load(s)) {
    s.phase = "clear";
    s.log = "港区清空，全部货箱已回收。";
  } else if (!s.food) fail(s, "殖民地口粮耗尽。");
  else if (shortage(s)) s.log += "本班需支援医务站，不能做饭或封堵。";
  else if (s.metal >= 4 && s.tech.length < 3) s.log += "可投资 4 钢扩产。";
  return { label: unloaded ? "卸货" : "接合", stops, direction, row };
}
export function snapshot(s) {
  const state = structuredClone(s);
  cancel(state);
  return state;
}
export function restore(raw) {
  if (!raw || !Number.isInteger(raw.port) || !ports[raw.port]) return null;
  if (
    !["clear", "lost", "idle"].includes(raw.phase) ||
    !Array.isArray(raw.slots) ||
    raw.slots.length !== 3 ||
    raw.slots.some(
      (row) =>
        !Array.isArray(row) ||
        row.some((k) => !Number.isInteger(k) || k < 0 || k >= 8) ||
        new Set(row).size !== row.length,
    )
  )
    return null;
  if (
    !Array.isArray(raw.tech) ||
    new Set(raw.tech).size !== raw.tech.length ||
    raw.tech.some((k) => !Number.isInteger(k) || !techs[k])
  )
    return null;
  if (
    !Number.isInteger(raw.day) ||
    raw.day < 1 ||
    !Number.isInteger(raw.food) ||
    raw.food < 0 ||
    raw.food > 8 ||
    !Number.isInteger(raw.metal) ||
    raw.metal < 0 ||
    raw.metal > 12
  )
    return null;
  const s = Object.assign(begin(raw.port), raw);
  if (s.shield && (!s.metal || shortage(s))) s.shield = false;
  if (s.phase === "idle" && (!s.food || !load(s))) return null;
  return s;
}
