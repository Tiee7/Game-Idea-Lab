export const cells = Array.from({ length: 25 }, (_, i) => i);
export const chapter = [
  ["应门", "她敲了三次门。头两声来自屋里。", "第三声从我的喉咙里传出来。"],
  ["试衣", "我在走廊尽头找到一件刚洗净的制服。", "水是热的。名牌上只有一个字，乙。"],
  ["来信", "请把门推开一条缝。我想投一封信。", "信是我写的。可我没见过那行落款。"],
  ["值夜", "昨晚是两个人轮班。为什么只剩下一把椅子？", "那是轮椅。我们推着她走了很远。"],
  ["复写", "不要把镜子擦干净。水汽留下的是地图。", "有一个箭头指向墙里。又多了一个。"],
  ["倒带", "这是第六份口供了。每份都说我是昨晚的新兵。", "你回头时，玻璃里的我们没有动。"],
  ["回廊", "镜后的人已经出来了。请保持原样，别惊动她。", "别惊动谁？这里从来都只有我一个人。"],
  ["交接", "你还记得门的另一面是什么吗？", "第三声敲门。轮到我们应门了。"],
];
const terminals = [10, 14];
export const coord = (i) => "ABCDE"[i % 5] + (1 + Math.floor(i / 5));
const distances = (i, j) => [Math.abs((i % 5) - (j % 5)), Math.abs(((i / 5) | 0) - ((j / 5) | 0))];
const near = cells.map((i) =>
  cells.filter((j) => {
    const [x, y] = distances(i, j);
    return x + y === 1;
  }),
);
export function affected(i, observer) {
  return cells.filter((j) => {
    if (terminals.includes(j)) return false;
    const [x, y] = distances(i, j);
    return !observer ? x + y <= 1 : x === y && x <= 1;
  });
}
export function path(mask) {
  const route = [10],
    parent = { 10: -1 };
  for (const i of route)
    for (const j of near[i])
      if (mask & (1 << j) && parent[j] === undefined) {
        parent[j] = i;
        route.push(j);
      }
  const links = [];
  if (parent[14] !== undefined) for (let i = 14; i !== -1; i = parent[i]) links.unshift(i);
  return { route, links };
}
export const flip = (mask, group) => group.reduce((m, j) => m ^ (1 << j), mask);
export const visible = (s, i) => terminals.includes(i) || s.owner[i] === s.observer;
export function options(s) {
  if (s.shots <= 0) return [];
  return s.targets.filter(
    (i) => !s.spent.includes(i) && !affected(i, s.owner[i]).some((j) => s.seals.includes(j)),
  );
}
export function approach(index) {
  const { mask, owner, targets, seals, shots } = boards[index];
  return {
    index,
    mask,
    owner,
    targets,
    seals,
    shots,
    observer: 0,
    phase: "study",
    aim: -1,
    spent: [],
    time: 0,
    grade: "",
  };
}
export function watch(s, id) {
  if (s.phase !== "study" || ![0, 1].includes(id)) return false;
  s.observer = id;
  s.aim = -1;
  return true;
}
export function aim(s, i) {
  if (s.phase !== "study" || !visible(s, i) || !options(s).includes(i)) return false;
  s.aim = i;
  return true;
}
export function focus(s) {
  if (s.phase !== "study" || s.aim === -1) return false;
  s.phase = "focus";
  s.time = 0;
  s.grade = "";
  return true;
}
export const span = (s) => 2.45 - s.index * 0.092;
export function range(s) {
  const from = 0.37 + ((s.index * 3 + s.aim) % 4) * 0.076;
  return [from, from + (s.observer ? 0.262 : 0.244)];
}
export function signal(s) {
  if (s.phase !== "focus") return "idle";
  const [a, b] = range(s),
    f = s.time / span(s);
  return f < a ? "early" : f <= b ? "hit" : "late";
}
export function fire(s) {
  if (s.phase !== "focus") return false;
  s.grade = signal(s);
  s.time = 0;
  s.shots--;
  if (s.grade === "hit") {
    s.mask = flip(s.mask, affected(s.aim, s.observer));
    s.spent.push(s.aim);
  }
  s.aim = -1;
  if (path(s.mask).links.length) s.phase = s.index === chapter.length - 1 ? "won" : "clear";
  else s.phase = options(s).length ? "study" : "lost";
  return true;
}
export function advance(s, dt) {
  if (s.phase === "focus" && Number.isFinite(dt) && dt > 0) {
    s.time += dt;
    if (s.time >= span(s)) return fire(s);
  }
  return false;
}
export function restore(log) {
  if (!Array.isArray(log) || log.length > 128) throw Error("Invalid journal");
  let s = approach(0);
  for (const item of log) {
    if (item === "next") {
      if (s.phase !== "clear") throw Error("Invalid chapter");
      s = approach(s.index + 1);
    } else {
      const [eye, i, result] = item;
      if (!watch(s, eye) || !aim(s, i) || !focus(s)) throw Error("Invalid target");
      const t =
        result === "early" ? 0 : result === "late" ? 0.97 : result === "hit" ? range(s)[0] + 0.06 : null;
      if (t === null) throw Error("Invalid shot");
      s.time = t * span(s);
      fire(s);
    }
  }
  return s;
}
export const boards = [
  {
    owner: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    targets: [3, 24, 12, 5, 15, 18],
    seals: [],
    mask: 9585732,
    shots: 2,
  },
  {
    owner: [0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1, 1],
    targets: [18, 24, 6, 4, 17, 19, 16, 23],
    seals: [],
    mask: 26627088,
    shots: 3,
  },
  {
    owner: [1, 1, 0, 1, 0, 1, 0, 0, 0, 0, 1, 1, 1, 1, 1, 0, 1, 0, 1, 1, 1, 1, 1, 0, 0],
    targets: [21, 18, 19, 6, 15, 0, 2, 3, 5, 1, 24, 22],
    seals: [16],
    mask: 12641464,
    shots: 3,
  },
  {
    owner: [1, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1],
    targets: [24, 2, 18, 21, 7, 4, 3, 22, 11, 17],
    seals: [12],
    mask: 27280777,
    shots: 4,
  },
  {
    owner: [0, 0, 0, 1, 0, 0, 1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 0, 1, 0, 1, 0, 1, 0, 1, 1],
    targets: [22, 17, 24, 19, 7, 23, 13, 15, 12, 16, 2],
    seals: [13],
    mask: 19464,
    shots: 4,
  },
  {
    owner: [0, 0, 0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1, 1, 0, 0],
    targets: [23, 12, 9, 6, 18, 4, 0, 16, 11, 21],
    seals: [6],
    mask: 6506006,
    shots: 4,
  },
  {
    owner: [0, 1, 0, 0, 1, 0, 0, 0, 1, 1, 0, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 1, 1, 1],
    targets: [20, 9, 0, 17, 19, 4, 16, 11, 23, 5, 8, 12],
    seals: [11],
    mask: 28329232,
    shots: 5,
  },
  {
    owner: [0, 1, 0, 1, 1, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 1, 0, 1, 1],
    targets: [7, 21, 12, 1, 8, 9, 20, 24, 2, 15],
    seals: [11],
    mask: 19252544,
    shots: 5,
  },
];
