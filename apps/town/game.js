export const names = ["邮", "桥", "塔", "灯", "厂", "园", "港"];
export const diary = [
  ["桥头的钟刚敲了七下，邮袋里只有一封寄给你的信。", "新来的局长，想吃面包就来桥头，别忘了带空袋子。"],
  [
    "修钟的老谈开窗敲了敲玻璃。窗框上挂着他打磨了一夜的新钟摆。",
    "每天轮到我守钟，就有一只白狐狸坐在钟上。别跟它抢早班。",
  ],
  ["灯塔已经三天没点亮，灯芯厂的人一路跑来。", "昨天丢的那箱灯油找着了，在塔顶。今夜你可以晚点收班。"],
  ["铸字厂的阿柳邀请你看她烧出的第一炉铅字。", "以后你收到的每封信上，都会有一个我刻的镇名。"],
  ["花园的路牌一夜间全换了方向，没一块是给人看的。", "送去园子的信，记得留给最靠右的树洞。"],
  ["码头的缆车结了霜，渡船师傅递给你一杯烫手的茶。", "明天最后一班船开过，就把缆绳收回来吧。"],
  ["镇上的人都挤在邮局门外。没人催你开门。", "我们想留下一辆没有固定终点的车。你愿意来开吗？"],
];
export const quota = 32;
const stops = names.map((_, i) => i);
const routes = ["0123456", "0246135", "0315264", "0541623", "0413562", "0624153", "0263514"];
export function begin() {
  return dayStart({
    day: 0,
    trust: 0,
    cash: 2,
    capacity: 1,
    delivered: 0,
    marks: 0,
    fox: 0,
    journal: [],
  });
}
function dayStart(s) {
  const route = Array.from(routes[s.day], Number);
  const links = stops.map((i) => {
    const dest = route[(route.indexOf(i) + 1) % 7];
    const others = stops.filter((k) => k !== i && k !== dest);
    const start = (s.day + i * 3) % 5;
    return [dest, others[start], others[(start + 2) % 5]].sort((a, b) => a - b);
  });
  const fog = stops.filter((i) => i !== 0 && (i * 2 + s.day) % 3 === 0);
  const pointer = stops.map((i) => {
    const correct = links[i].indexOf(route[(route.indexOf(i) + 1) % 7]);
    return (correct + Number(i !== 0 && (i + s.day) % 3 !== 0) * (1 + ((i + s.day) % 2))) % 3;
  });
  return Object.assign(s, {
    links,
    pointer,
    fog,
    phase: "morning",
    choice: null,
    turns: 0,
    run: [],
    grades: [],
    time: 0,
    rest: 0,
  });
}
export const station = (s, i) => s.links[i][s.pointer[i]];
export function trace(s) {
  const path = [0];
  while (path.length <= 7) {
    const i = path.at(-1);
    if (s.fog.includes(i)) return { path, valid: false };
    const j = station(s, i);
    if (path.includes(j)) return { path, valid: path.length === 7 && j === 0 };
    path.push(j);
  }
  return { path, valid: false };
}
export function choose(s, visit) {
  if (s.phase !== "morning" || typeof visit !== "boolean") return false;
  s.choice = visit;
  if (visit) {
    s.trust++;
    s.fog.shift();
  } else s.cash += 2;
  s.phase = "map";
  return true;
}
export function upgrade(s) {
  if (s.phase !== "map" || s.capacity === 4 || s.cash < 4) return false;
  s.cash -= 4;
  s.capacity++;
  return true;
}
export function turn(s, i) {
  if (s.phase !== "map" || !stops.includes(i) || i === 0) return false;
  if (s.fog.includes(i)) s.fog = s.fog.filter((k) => k !== i);
  else {
    s.pointer[i] = (s.pointer[i] + 1) % 3;
    s.turns++;
  }
  return true;
}
export function depart(s) {
  if (s.phase !== "map") return false;
  const { path, valid } = trace(s);
  if (!valid) return false;
  s.run = path;
  s.phase = "ride";
  return true;
}
export const duration = (s) => 2.6 - s.day * 0.07;
export function windowRange(s) {
  const left = [0.35, 0.52, 0.29, 0.49, 0.44][(s.day + s.grades.length * 2) % 5];
  return [left, left + 0.21 + Math.min(4, s.trust) * 0.021];
}
export function cue(s) {
  if (s.phase !== "ride") return "idle";
  if (s.rest > 0) return "rest";
  const f = s.time / duration(s),
    [a, b] = windowRange(s);
  return f < a ? "early" : f <= b ? "hit" : "late";
}
export function hit(s) {
  const result = cue(s);
  if (["idle", "rest"].includes(result)) return false;
  if (result === "hit") {
    s.marks++;
    s.delivered += s.capacity;
    s.cash++;
  } else s.fox++;
  s.grades.push(result);
  s.time = 0;
  if (s.grades.length === 3) {
    const count = s.grades.filter((g) => g === "hit").length;
    s.journal.push({
      visit: s.choice,
      route: s.run.map((i) => names[i]).join(" → "),
      turns: s.turns,
      sent: count * s.capacity,
    });
    s.phase = s.day !== 6 ? "dusk" : s.delivered >= quota && s.marks > s.fox ? "won" : "lost";
  } else s.rest = 0.74;
  return true;
}
export function advance(s, dt) {
  if (!Number.isFinite(dt) || dt <= 0 || s.phase !== "ride") return;
  // Fixed substeps keep the station clock independent from display refresh.
  s.fraction = (s.fraction ?? 0) + dt;
  while (s.fraction >= 1 / 120 && s.phase === "ride") {
    s.fraction -= 1 / 120;
    if (s.rest > 0) s.rest = Math.max(0, s.rest - 1 / 120);
    else {
      s.time += 1 / 120;
      if (s.time >= duration(s)) hit(s);
    }
  }
}
export function dawn(s) {
  if (s.phase !== "dusk") return false;
  s.day++;
  dayStart(s);
  return true;
}
export function ending(s) {
  if (s.phase === "lost") return s.fox > s.marks ? "狐狸接管了邮路" : "迟到的委任状";
  if (s.trust >= 5) return "七户人家的钥匙";
  if (s.delivered >= 50) return "缆车公司的合伙人";
  return "云镇的常住客";
}
// Rebuild all economic and graph state, then restore only the current beat.
export function restore(data) {
  if (!Array.isArray(data?.days) || data.days.length < 1 || data.days.length > 7)
    throw Error("Invalid week");
  const s = begin();
  for (const entry of data.days) {
    if (s.day !== 0 || s.phase !== "morning") if (!dawn(s)) throw Error("Invalid dawn");
    if (entry.choice === null) continue;
    if (!choose(s, entry.choice)) throw Error("Invalid visit");
    while (s.capacity < entry.capacity) if (!upgrade(s)) throw Error("Invalid capacity");
    for (const i of stops.slice(1)) {
      if (s.fog.includes(i) && !entry.fog.includes(i)) turn(s, i);
      if (![0, 1, 2].includes(entry.pointer[i])) throw Error("Invalid stop");
      for (let k = 0; k < 2 && s.pointer[i] !== entry.pointer[i]; k++) turn(s, i);
    }
    if (Number.isSafeInteger(entry.turns) && entry.turns >= 0) s.turns = entry.turns;
    if (entry.departed) {
      if (!depart(s)) throw Error("Invalid rail");
      for (const grade of entry.grades) {
        s.rest = 0;
        s.time = { early: 0, hit: windowRange(s)[0] + 0.08, late: 0.97 }[grade] * duration(s);
        if (!Number.isFinite(s.time) || !hit(s)) throw Error("Invalid beat");
      }
    }
  }
  if (s.phase === "ride") {
    s.time = Number.isFinite(data.time) ? Math.max(0, Math.min(data.time, duration(s))) : 0;
    s.rest = Number.isFinite(data.rest) ? Math.max(0, Math.min(data.rest, 0.74)) : 0;
  }
  return s;
}
export const snapshot = (s) => ({
  choice: s.choice,
  capacity: s.capacity,
  fog: s.fog.slice(),
  pointer: s.pointer.slice(),
  turns: s.turns,
  departed: s.run.length > 0,
  grades: s.grades.slice(),
});
