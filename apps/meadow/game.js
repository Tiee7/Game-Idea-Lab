// Sight uses directed (cell, heading) states, not just a visited-cell set:
// the same mirror may be reached from different sides before a ray escapes.
export const tools = ["岩障", "左棱镜", "右棱镜", "擦除"];
export const names = ["蕨径", "月池", "霜枝"];
export const headings = ["北", "东", "南", "西"];
export const glyphs = ["芽", "月", "星"];
export const fields = [
  {
    n: 7,
    foe: [3, 0],
    marks: [
      [2, 5],
      [2, 4],
      [3, 4],
    ],
    objects: [
      [1, 2, 1],
      [5, 2, 2],
      [1, 4, 0],
      [5, 4, 0],
    ],
  },
  {
    n: 9,
    foe: [2, 0],
    marks: [
      [5, 7],
      [5, 5],
      [3, 5],
    ],
    objects: [
      [1, 4, 0],
      [3, 3, 1],
      [6, 4, 2],
      [7, 6, 0],
      [2, 6, 1],
      [5, 2, 2],
    ],
  },
  {
    n: 11,
    foe: [8, 0],
    marks: [
      [4, 8],
      [6, 7],
      [7, 6],
    ],
    objects: [
      [2, 6, 1],
      [3, 7, 0],
      [7, 4, 2],
      [3, 3, 2],
      [8, 8, 0],
      [6, 5, 1],
      [1, 2, 0],
      [5, 2, 2],
      [9, 7, 2],
      [9, 4, 1],
    ],
  },
];
export function begin(wave = 0) {
  const f = fields[wave],
    n = f.n,
    center = Math.floor(n / 2);
  const idx = ([x, y]) => y * n + x;
  return {
    wave,
    n,
    core: idx([center, n - 1]),
    start: idx([center, n - 2]),
    unit: idx([center, n - 2]),
    foe: idx(f.foe),
    marks: f.marks.map(idx),
    tiles: Object.fromEntries(f.objects.map((o) => [idx(o), o[2]])),
    phase: "edit",
    heading: 0,
    steps: 0,
    charge: 0,
    message: "点下方工具再点空地，也可直接采用预置场地。",
  };
}
export function editable(s, i) {
  return (
    s.phase === "edit" &&
    Number.isInteger(i) &&
    i >= 0 &&
    i < s.n * s.n &&
    ![s.unit, s.foe, s.core, ...s.marks].includes(i)
  );
}
export function place(s, i, t) {
  if (!editable(s, i) || !Number.isInteger(t) || !tools[t]) return false;
  if (t === 3) {
    if (!(i in s.tiles)) return false;
    delete s.tiles[i];
    s.message = "已移除机关。";
    return true;
  }
  const row = Math.floor(i / s.n);
  if (Object.entries(s.tiles).some(([k, v]) => +k !== i && v === t && Math.floor(+k / s.n) === row)) {
    s.message = "同一行不能重复放置同类机关。";
    return false;
  }
  s.tiles[i] = t;
  s.message = tools[t] + "已安放。";
  return true;
}
export function adjacent(s, i, h) {
  if (!Number.isInteger(h) || h < 0 || h > 3) return null;
  const n = s.n,
    x = (i % n) + [0, 1, 0, -1][h],
    y = Math.floor(i / n) + [-1, 0, 1, 0][h];
  return x >= 0 && y >= 0 && x < n && y < n ? y * n + x : null;
}
const dirs = [2, 3, 1, 0];
export function beam(s, h = s.heading) {
  const seen = new Set(),
    cells = [s.unit];
  let now = s.unit;
  while (!seen.has(now * 4 + h)) {
    seen.add(now * 4 + h);
    now = adjacent(s, now, h);
    if (now === null) return { cells, hit: false };
    cells.push(now);
    if (now === s.foe) return { cells, hit: true };
    if (now === s.core || s.tiles[now] === 0) return { cells, hit: false };
    if (s.tiles[now] === 1) h = [3, 2, 1, 0][h];
    else if (s.tiles[now] === 2) h = [1, 0, 3, 2][h];
  }
  return { cells, hit: false };
}
function shortest(s, from, to, blocked) {
  const queue = [from],
    parent = new Map([[from, null]]);
  for (let i = 0; i < queue.length; i++) {
    const u = queue[i];
    if (u === to) {
      const path = [];
      for (let j = u; j !== null; j = parent.get(j)) path.push(j);
      return path.reverse();
    }
    for (const d of dirs) {
      const v = adjacent(s, u, d);
      if (v === null || v in s.tiles || v === blocked || parent.has(v)) continue;
      parent.set(v, u);
      queue.push(v);
    }
  }
  return [];
}
export function pursuit(s) {
  if (dirs.some((h) => adjacent(s, s.foe, h) === s.unit)) return [s.foe, s.unit];
  const attack = shortest(s, s.foe, s.core, null);
  return attack.length ? attack : shortest(s, s.foe, s.unit, null);
}
export function moves(s) {
  if (s.phase !== "hunt") return [];
  return dirs
    .map((d) => adjacent(s, s.unit, d))
    .filter(
      (i) => i !== null && !(i in s.tiles) && i !== s.core && i !== s.foe && s.marks.indexOf(i) <= s.charge,
    );
}
function lose(s, message) {
  s.phase = "lost";
  s.message = message;
}
function check(s) {
  if (s.foe === s.core) {
    lose(s, "星鹿撞碎了守护树。");
    return;
  }
  if (s.unit === s.foe) {
    lose(s, "战车被星鹿截住。");
    return;
  }
  if (!moves(s).length && !(s.charge === 3 && dirs.some((d) => beam(s, d).hit))) {
    lose(s, "战车无路可走。调整机关给车轮留出空间。");
  } else if (s.charge < 3 && !shortest(s, s.unit, s.marks[s.charge], s.core).length) {
    lose(s, "机关隔断了下一枚印记，无法继续。");
  }
}
export function launch(s) {
  if (s.phase !== "edit") return false;
  s.phase = "hunt";
  s.message = "按芽、月、星的顺序取印。每行驶两格，星鹿追击一格。";
  check(s);
  return true;
}
export function face(s, h) {
  if (s.phase !== "hunt" || !Number.isInteger(h) || h < 0 || h > 3) return false;
  s.heading = h;
  return true;
}
export function step(s, i) {
  if (!moves(s).includes(i)) return false;
  s.heading = dirs.find((h) => adjacent(s, s.unit, h) === i);
  s.unit = i;
  s.steps++;
  if (s.marks[s.charge] === i) {
    s.charge++;
    s.message =
      s.charge === 3
        ? "三印齐备，转向瞄准星鹿。"
        : "已点亮" + glyphs[s.charge - 1] + "印，继续前往" + glyphs[s.charge] + "印。";
  } else s.message = "朝" + headings[s.heading] + "行驶一格。";
  if (s.steps % 2 === 0) s.foe = pursuit(s)[1] ?? s.foe;
  check(s);
  return true;
}
export function shoot(s) {
  if (s.phase !== "hunt" || s.charge !== 3 || !beam(s).hit) return false;
  s.phase = "won";
  const bounced = beam(s).cells.filter((i) => i in s.tiles).length;
  s.message =
    bounced >= 2
      ? "多重折射！星鹿退入林中。"
      : bounced
        ? "镜面折射命中，守护树安然无恙。"
        : "星鹿退入林中，守护树安然无恙。";
  return true;
}
export function edit(s) {
  return { ...begin(s.wave), tiles: { ...s.tiles } };
}
