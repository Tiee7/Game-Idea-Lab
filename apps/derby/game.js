export const names = ["船厂杯", "矿区杯", "铁路杯", "烟港杯", "北门杯", "轮机杯", "机务杯", "雨夜决赛"];
const patterns = [
  [2, 0, 1, 0, 2, 1],
  [0, 2, 1, 0, 1, 2],
  [1, 0, 2, 1, 0, 2],
  [1, 2, 0, 2, 1, 0],
  [2, 1, 0, 2, 0, 1],
  [0, 1, 2, 1, 2, 0],
  [2, 1, 0, 0, 1, 2],
  [1, 2, 2, 0, 1, 0],
];
export const labels = ["左", "中", "右"];
export function start(i = 0) {
  const s = {
    i,
    state: "plan",
    phase: 0,
    route: [1],
    stamina: 1,
    feint: 1,
    lives: 3,
    attempt: 0,
    defense: patterns[i].slice(),
    note: "选择传球路线，避开下一道黑色拦截线",
  };
  return s;
}
export const lane = (s) => s.route.at(-1);
export const used = (s) => s.route.slice(s.phase < 3 ? 1 : 4);
export function possible(s, n) {
  if (!Number.isInteger(n) || n < 0 || n > 2 || s.state !== "plan") return false;
  return !used(s).includes(n) && (Math.abs(lane(s) - n) < 2 || s.stamina > 0);
}
export function feint(s) {
  if (!s.feint || s.state !== "plan") return false;
  s.defense[s.phase] = (s.defense[s.phase] + 1) % 3;
  s.feint--;
  s.note = "假跑生效，黑衣球员向右换位";
  return true;
}
function lose(s, msg) {
  s.lives--;
  s.attempt++;
  s.note = msg;
  if (!s.lives) {
    s.state = "lost";
    return;
  }
  s.phase = 0;
  s.route = [1];
  s.stamina = 1;
  s.feint = 1;
  s.defense = patterns[s.i].slice();
}
export function send(s, n) {
  if (!possible(s, n)) return false;
  if (Math.abs(lane(s) - n) === 2) s.stamina--;
  if (s.defense[s.phase] === n) {
    lose(s, s.phase === 5 ? "门将扑救 · 重新开球" : "传球被断 · 重新开球");
    return true;
  }
  s.route.push(n);
  s.phase++;
  s.note = "传递成功 · 换一条进攻路线";
  if (s.phase === 3) {
    s.stamina++;
    s.note = "三线连通 · 工场扩建补充一次长传";
  }
  if (s.phase === 5) s.note = "单刀！选空门角度射门";
  if (s.phase === 6) s.state = "won";
  else if (![0, 1, 2].some((j) => possible(s, j))) lose(s, "长传耗尽 · 重新开球");
  return true;
}
