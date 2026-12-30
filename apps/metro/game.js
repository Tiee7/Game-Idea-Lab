// Each district is a three-slot island. Only the two islands by the transit
// terminal are open initially. Two different uses unlock both adjacent piers.
export const districts = ["云门", "北庭", "曙港", "南辰", "星津", "暮原"];
export const kinds = [
  { name: "住区", detail: "每波安置 90 人" },
  { name: "电厂", detail: "每次弹反多得 35 分" },
  { name: "中继塔", detail: "每侧延长 0.03 秒" },
];
export const waves = [
  [
    [0, 1.54],
    [1, 3.14],
    [0, 4.76],
  ],
  [
    [1, 1.47],
    [1, 2.77],
    [0, 4.07],
  ],
  [
    [0, 1.42],
    [1, 2.59],
    [1, 3.79],
    [0, 5.02],
  ],
  [
    [1, 1.36],
    [0, 2.41],
    [1, 3.42],
    [0, 4.52],
  ],
  [
    [0, 1.31],
    [0, 2.2],
    [1, 3.02],
    [1, 3.88],
    [0, 4.81],
  ],
  [
    [1, 1.27],
    [0, 2.03],
    [1, 2.76],
    [0, 3.47],
    [0, 4.28],
  ],
];
export function begin() {
  return {
    phase: "build",
    wave: 0,
    city: districts.map(() => []),
    permits: 2,
    hull: 3,
    score: 0,
    population: 0,
    jobs: [],
    elapsed: 0,
    hits: 0,
    perfect: 0,
    streak: 0,
    report: "点亮的岛屿可以施工，本波可建两座设施。",
  };
}
export function open(s, id) {
  return id === 3 || id === 4 || s.city[(id + 1) % 6].length >= 2 || s.city[(id + 5) % 6].length >= 2;
}
export function count(s, t) {
  return s.city.filter((q) => q.includes(t)).length;
}
export function canBuild(s, id, t) {
  return (
    s.phase === "build" &&
    Number.isInteger(id) &&
    Number.isInteger(t) &&
    !!s.city[id] &&
    !!kinds[t] &&
    !!s.permits &&
    open(s, id) &&
    !s.city[id].includes(t)
  );
}
export function place(s, id, t) {
  if (!canBuild(s, id, t)) return false;
  s.city[id].push(t);
  s.permits--;
  s.jobs.push(id);
  s.report =
    districts[id] +
    " · " +
    kinds[t].name +
    "落成。" +
    (s.city[id].length === 2 ? "已向相邻岛屿开放建设。" : "") +
    (s.permits ? "还可建设一处。" : "准备好后交给护盾组。");
  return true;
}
export function undo(s) {
  if (s.phase !== "build" || !s.jobs.length) return false;
  const id = s.jobs.pop();
  s.city[id].pop();
  s.permits++;
  s.report = "已撤回上一处设施。";
  return true;
}
export function windowSize(s) {
  return 0.245 - s.wave * 0.021 + 0.03 * count(s, 2);
}
export function start(s) {
  if (s.phase !== "build" || s.permits) return false;
  s.phase = "defend";
  s.elapsed = 0;
  s.jobs = [];
  s.events = waves[s.wave].map(([lane, time]) => ({ lane, time, status: "fall" }));
  s.report = "光核进入金区后，按对应侧的护盾弹反。";
  return true;
}
export function active(s, lane) {
  return s.phase === "defend" ? s.events.find((e) => e.lane === lane && e.status === "fall") : undefined;
}
export function ready(s, lane) {
  const next = active(s, lane);
  return !!next && Math.abs(next.time - s.elapsed) <= windowSize(s);
}
function resolve(s, e, status) {
  e.status = status;
  e.at = s.elapsed;
  if (status === "good" || status === "perfect") {
    const bonus = status === "perfect" ? 65 : 0;
    s.perfect += Number(bonus > 0);
    s.streak++;
    s.hits++;
    const gain = 100 + bonus + 35 * count(s, 1) + Math.min(10, s.streak) * 10;
    s.score += gain;
    s.report = (bonus ? "精准弹反" : "弹反") + " +" + gain + " · " + s.streak + " 连击";
  } else {
    s.hull--;
    s.streak = 0;
    s.report = status === "early" ? "过早，等待光核接触金区。" : "过晚，护盾损失一格。";
    if (!s.hull) s.phase = "lost";
  }
}
export function deflect(s, lane) {
  const e = active(s, lane);
  if (!e || e.time - s.elapsed > 1.24) return false;
  resolve(s, e, Math.abs(s.elapsed - e.time) <= 0.075 ? "perfect" : ready(s, lane) ? "good" : "early");
  return true;
}
function settle(s) {
  const arrivals = 90 * count(s, 0);
  s.population += arrivals;
  const linked = s.city.filter((q) => q.length === 3).length;
  s.score += arrivals + linked * 60;
  s.report = "本波安置 " + arrivals + " 人，完整城区奖励 " + linked * 60 + " 分。";
  if (s.wave === waves.length - 1) {
    s.phase = "won";
    s.score += s.hull * 200 + s.city.filter((q) => q.length).length * 180;
  } else {
    s.wave++;
    s.permits = 2;
    s.phase = "build";
  }
}
export function tick(s, dt) {
  if (s.phase !== "defend" || !Number.isFinite(dt) || dt < 0) return;
  s.elapsed += dt;
  for (const e of s.events) {
    if (e.status === "fall" && s.elapsed > e.time + windowSize(s)) {
      resolve(s, e, "late");
      if (s.phase === "lost") return;
    }
  }
  if (s.events.every((e) => e.status !== "fall" && s.elapsed - e.at >= 0.49)) settle(s);
}
