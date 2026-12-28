export const names = ["雾门", "西哨", "折角", "冰崖", "短波", "风暴眼", "裂谷", "北辰"];
// Landing coordinates of the original reconnaissance flights. The decoys
// broadcast just like hostile drones until scanned by the observation team.
const routes = [
  [0, 2, 12, 10, 20],
  [4, 14, 12, 2, 0, 10],
  [20, 10, 12, 14, 4, 2, 12],
  [24, 22, 12, 2, 0, 10, 15, 17],
  [0, 10, 20, 22, 12, 14, 9, 7, 5],
  [2, 4, 14, 24, 22, 20, 10, 11, 13, 3],
  [22, 12, 14, 4, 2, 0, 10, 20, 21, 23, 13],
  [12, 2, 0, 10, 20, 22, 24, 14, 4, 3, 13, 11],
];
export const around = (i, j) => Math.abs((i % 5) - (j % 5)) + Math.abs(Math.floor(i / 5) - Math.floor(j / 5));
function line(a, b) {
  return around(a, b) === 2 && (a % 5 === b % 5 || Math.floor(a / 5) === Math.floor(b / 5));
}
export function start(i = 0) {
  const route = routes[i],
    units = [];
  route.forEach((k, n) => {
    if (n && line(k, route[n - 1])) units.push((k + route[n - 1]) / 2);
  });
  const extras = Array.from({ length: 25 }, (_, j) => (j * 7 + i * 4 + 6) % 25).filter(
    (j) => !route.includes(j) && !units.includes(j),
  );
  const beacons = extras.slice(0, 3 + (i >= 4 ? 1 : 0));
  return {
    i,
    units,
    beacons,
    total: units.length,
    seen: [],
    pos: route[0],
    state: "plan",
    mode: "fire",
    hp: 2,
    rounds: route.length + 1,
    scan: true,
    arcs: [],
    message: "选择准星落点，越过信号开火",
  };
}
export function option(s, j, mode = s.mode) {
  if (!Number.isInteger(j) || j < 0 || j >= 25 || s.state !== "plan") return false;
  const echo = (x) => s.units.includes(x) || s.beacons.includes(x);
  if (mode === "scan") return s.scan;
  if (echo(j)) return false;
  if (mode === "tow") return around(s.pos, j) === 1;
  return mode === "fire" && line(s.pos, j) && echo((s.pos + j) / 2);
}
export function act(s, j) {
  if (!option(s, j)) return false;
  const was = s.pos;
  if (s.mode === "scan") {
    for (let i = 0; i < 25; i++) if (around(i, j) <= 1 && !s.seen.includes(i)) s.seen.push(i);
    s.scan = false;
    s.mode = "fire";
    s.message = "红色为敌机，白色为诱饵";
    return true;
  }
  if (s.mode === "fire") {
    const n = (s.pos + j) / 2;
    if (s.units.includes(n)) {
      s.units = s.units.filter((k) => k !== n);
      s.message = "命中 · 回收一枚核心";
    } else {
      s.hp--;
      s.beacons = s.beacons.filter((k) => k !== n);
      s.message = "诱饵引爆 · 装甲受损";
    }
  } else s.message = "侦察组牵引完成";
  s.rounds--;
  s.arcs.push([was, j]);
  s.pos = j;
  s.mode = "fire";
  s.scan = true;
  if (!s.units.length) s.state = "won";
  else if (
    !s.hp ||
    !s.rounds ||
    !Array.from({ length: 25 }, (_, i) => option(s, i) || option(s, i, "tow")).some(Boolean)
  )
    s.state = "lost";
  return true;
}
