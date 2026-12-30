export const names = ["浮港", "星纱", "银轴", "风岬", "断桥", "光井", "云炉", "天穹"];
const levels = [
  [
    [1, 2],
    [1, 2],
  ],
  [
    [1, 3, 4],
    [2, 4],
  ],
  [
    [2, 4, 6],
    [1, 3, 4],
  ],
  [
    [1, 2, 7],
    [1, 3, 5],
  ],
  [
    [2, 4, 5, 7],
    [1, 3, 5, 6],
  ],
  [
    [1, 4, 5, 6],
    [1, 2, 3, 7],
  ],
  [
    [1, 3, 4, 6, 7],
    [2, 3, 5, 6, 7],
  ],
  [
    [2, 3, 4, 6, 7],
    [1, 3, 4, 5, 7],
  ],
];
const budgets = [11, 13, 13, 11, 13, 13, 13, 12];
export const pilots = ["青翼", "绛翼"];
export function start(i = 0) {
  const rings = levels[i].map((a) => a.slice());
  return {
    i,
    rings,
    at: [0, 0],
    turn: i % 2,
    fuel: 1,
    done: 0,
    sites: rings.flat().length + 2,
    state: "plan",
    track: 8,
    left: budgets[i],
    log: "点击轨道指令 · 两座云港合计收集三枚晶核后外扩",
  };
}
export function destinations(s, key) {
  const d = [0, 0];
  d[s.turn] = [1, 2, -1][key];
  if (key === 2) d[1 - s.turn] = 1;
  return s.at.map((p, i) => (p + d[i] + s.track) % s.track);
}
export function act(s, key) {
  if (!Number.isInteger(key) || key < 0 || key > 2 || s.state !== "plan" || (key === 1 && !s.fuel))
    return false;
  const old = s.done;
  if (key === 1) s.fuel--;
  s.at = destinations(s, key);
  for (let k = 0; k < 2; k++) {
    const j = s.rings[k].indexOf(s.at[k]);
    if (j !== -1) {
      s.rings[k].splice(j, 1);
      s.done++;
      if (s.done % 2 === 0) s.fuel++;
    }
  }
  s.log = pilots[s.turn] + [" 前进", " 跃迁", " 启动联轴"][key] + " · 回收 " + (s.done - old) + " 枚晶核";
  if (s.track === 8 && s.done >= 3) {
    s.track = 10;
    s.rings[0].push(8 + (s.i % 2));
    s.rings[1].push(9 - (s.i % 2));
    s.log = "外轨建成 · 两侧各新增一枚晶核";
  }
  s.turn = 1 - s.turn;
  s.left--;
  if (s.done === s.sites) s.state = "won";
  else if (!s.left) s.state = "lost";
  return true;
}
