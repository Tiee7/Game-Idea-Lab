// Stations form a widening network. No connection becomes active until its
// vehicle has arrived and both operators have acknowledged the transmission.
export const squads = ["01 · 侦察队", "02 · 医疗车", "03 · 后卫车"];
export const stations = [
  { name: "指挥所", x: 12, y: 77, next: [1, 2] },
  { name: "杏站", x: 31, y: 44, next: [3, 4] },
  { name: "北塔", x: 36, y: 83, next: [3, 4] },
  { name: "旧桥", x: 58, y: 26, next: [5, 6] },
  { name: "河湾", x: 61, y: 62, next: [5, 6] },
  { name: "东岸", x: 88, y: 42, next: [] },
  { name: "港口", x: 85, y: 81, next: [] },
];
export function begin() {
  return {
    phase: "dispatch",
    path: [0],
    stock: 7,
    trust: 0,
    misses: 0,
    angle: 0,
    elapsed: 0,
    log: "接通一座前线站后，下一组线路才会开放。",
  };
}
export function transmission(s) {
  const [_, first, second] = s.path;
  if (!first)
    return [
      "林栖 · 侦察队",
      "“杏站还有十六个人。我们能架一条便桥接他们，或者先修好北塔。炮声已经到山脊了。”",
    ];
  if (!second)
    return [
      "阿宁 · 军医",
      first === 1
        ? "“十六个人都上车了。旧桥要加固才能过重车。河湾有条索道，只能带走担架。”"
        : "“收到了北塔的信号。旧桥下有辆药品车。修桥把它带上，还是先送伤员过河？”",
    ];
  return [
    "林栖 · 后卫车",
    second === 3
      ? "“我看见桥那边的车灯了。东岸的固定线能带所有人撤走。走港口就得留下后卫守渡口。”"
      : first === 1
        ? "“留在索道边的人还在喊我的名字。东岸的救援车能绕回去。走港口更快，但得让他们再等一夜。”"
        : "“指挥所，北塔还在发出杏站的呼救。架好东岸回线，我能回去接人。走港口，我们只能先送走伤员。”",
  ];
}
export function routes(s) {
  const last = s.path.at(-1);
  return stations[last].next.map((id, i) => {
    const spec = {
      1: ["搭便桥接人", 2, false, 1],
      2: ["修复北塔", 3, true, 3],
      3: ["加固旧桥", s.path[1] === 1 ? 3 : 2, true, 2],
      4: ["搭临时索道", 1, false, 1],
      5: ["架东岸回线", 3, true, 3],
      6: ["搭浮渡桥", 2, false, 1],
    }[id];
    const [name, cost, fixed, turns] = spec;
    return { id, name, cost, fixed, turns, available: s.phase === "dispatch" && s.stock >= cost };
  });
}
export function order(s, id) {
  const route = routes(s).find((q) => q.id === id);
  if (!route?.available) return false;
  s.phase = "tune";
  s.target = (s.angle + route.turns * 90) % 360;
  s.route = route;
  s.elapsed = 0;
  s.log = "调度员转盘对准金色弧段。指挥员等待金区，按下发报。";
  return true;
}
export function window(s) {
  const relay = (s.path.includes(2) ? 0.47 : 0) + (s.path.includes(3) ? 0.35 : 0),
    wave = s.path.length - 1;
  const from = 2.72 - 0.23 * wave;
  return { from, to: from + 1.05 - 0.13 * wave + relay };
}
export function offset(s) {
  return ((s.target - s.angle + 540) % 360) - 180;
}
export function tuned(s) {
  return s.phase === "tune" && Math.abs(offset(s)) <= 19;
}
export function onBeat(s) {
  return s.phase === "tune" && s.elapsed >= window(s).from && s.elapsed <= window(s).to;
}
function resolve(s, verdict) {
  if (verdict === "ok") {
    const { id, cost } = s.route;
    s.path.push(id);
    s.stock -= cost;
    s.angle = s.target;
    s.trust += [1, 3, 5].includes(id) ? 1 : -1;
    s.log = stations[id].name + "信号确认，车队平安抵达。";
  } else {
    s.stock--;
    s.misses++;
    s.trust--;
    s.angle = (s.target - s.route.turns * 90 + 360) % 360;
    s.log = { early: "发报偏早", late: "发报偏晚", miss: "转盘未对准" }[verdict] + "，抢修消耗 1 份钢材。";
  }
  delete s.route;
  delete s.target;
  s.elapsed = 0;
  s.phase = s.path.length === 4 ? "ending" : "dispatch";
  if (s.phase === "dispatch" && !routes(s).some((q) => q.available)) s.phase = "lost";
}
export function send(s) {
  if (s.phase !== "tune") return false;
  resolve(s, !onBeat(s) ? "early" : !tuned(s) ? "miss" : "ok");
  return true;
}
export function tick(s, seconds, input) {
  if (s.phase !== "tune" || !Number.isFinite(seconds) || seconds < 0 || ![-1, 0, 1].includes(input)) return;
  // A constant angular velocity allows the operator to approach from either side.
  s.angle = (s.angle + input * seconds * 112 + 360) % 360;
  s.elapsed += seconds;
  if (s.elapsed > window(s).to) resolve(s, "late");
}
export function ending(s) {
  if (s.phase === "lost") return ["静默频道", s.log + " 剩余钢材不足，无法搭建任何通路。"];
  if (s.phase !== "ending") return null;
  const [_, a, b, c] = s.path;
  if (c === 5 && s.trust > 0)
    return ["黎明的回声", "林栖在东岸点名，十六名平民一个不少。阿宁放下电台，留出一只手，攥住了你的手。"];
  if (c === 5)
    return [
      "第二趟车",
      "林栖终于折回杏站。广播里传来孩子的笑声，随后是一句冷淡的“收到”。你还得等他回来，解释那道命令。",
    ];
  if (a === 1 && b === 3)
    return ["留灯人", "伤员与平民抵达港口。后卫车停在渡桥尽头，林栖把车灯留给最后一班船。"];
  return [
    "无名渡口",
    a === 1
      ? "担架已被抬上船。阿宁坚持把空船送回索道，去找那些没能跟上的人。"
      : "港口收到了伤员。杏站的十六个名字仍写在电报背面，林栖独自开走了后卫车。",
  ];
}
