// Three paint nozzles rotate around each rig. The live one faces the convoy.
export const rigs = [
  ["钢犀", 1, 2, [0, 1, 2]],
  ["灯塔", 1, 1, [1, 2, 0]],
  ["织网", 2, 4, [2, 0, 1]],
  ["雨燕", 2, 3, [0, 2, 1]],
  ["铁脊", 1, 3, [2, 1, 0]],
  ["雪鸮", 0, 1, [1, 0, 2]],
  ["石拳", 3, 6, [0, 1, 2]],
  ["游隼", 2, 4, [1, 0, 2]],
  ["北辰", 1, 3, [2, 0, 1]],
  ["熔核", 0, 2, [0, 2, 1]],
  ["云鲸", 2, 5, [1, 2, 0]],
  ["堡垒", 3, 7, [2, 1, 0]],
];
export const names = rigs.slice(4).map((r) => r[0] + " 线");
export const hues = ["朱", "青", "金"];
export function start(i = 0, owned = [0, 1, 2, 3]) {
  const deck = Array.from(new Set([0, 1, 2, 3, ...owned.filter((id) => Number.isInteger(id) && rigs[id])]));
  const orders = Array.from({ length: 6 + (i % 3) }, (_, n) => ({
    color: (i + n + Math.floor(n / 3)) % 3,
    power: 1 + ((n * 5 + i) % 3) + (i > 4 && n % 2 ? 1 : 0),
    lane: (n * 2 + Math.floor(n / 2) + i) % 3,
  }));
  return {
    i,
    state: "draft",
    owned: deck,
    team: [0, 1, 2],
    target: 0,
    pick: 0,
    angle: [0, 0, 0],
    last: -1,
    index: 0,
    orders,
    hp: 5,
    energy: 4,
    points: 0,
    rate: 1,
    phase: 0,
    log: "选中下方一张牌，再从收藏替换。保留原队也可出战。",
  };
}
export function lineup(s, card) {
  if (s.state !== "draft" || !s.owned.includes(card) || s.team.includes(card)) return false;
  s.team[s.pick] = card;
  s.pick = (s.pick + 1) % 3;
  return true;
}
export function select(s, n) {
  if (!Number.isInteger(n) || n < 0 || n >= 3 || n === s.last || !["draft", "turn"].includes(s.state)) return;
  s.pick = n;
}
export function rotate(s) {
  if (!["draft", "turn"].includes(s.state)) return;
  s.angle[s.pick] = (s.angle[s.pick] + 1) % 3;
}
export const color = (s, n) => rigs[s.team[n]][3][s.angle[n]];
export const peak = (s) => Math.abs(s.phase - 0.5) <= 0.105;
export const cost = (s, n) => rigs[s.team[n]][1];
export function begin(s) {
  if (s.state !== "draft") return false;
  s.state = "turn";
  s.log = "选择机组，对准敌方色标再拦截。";
  return true;
}
export function battle(s) {
  const n = s.pick;
  if (s.state !== "turn" || s.last === n || s.energy < cost(s, n)) return false;
  const enemy = s.orders[s.index],
    match = enemy.color === color(s, n),
    hit = peak(s);
  const attack = rigs[s.team[n]][2] + (match ? 2 : 0) + (hit ? 1 : 0) + (enemy.lane === n ? 1 : 0);
  s.energy -= cost(s, n);
  if (attack >= enemy.power && match) {
    const gain = attack * 2 + (hit ? 3 : 0);
    s.points += gain;
    s.log = "截获 " + hues[enemy.color] + " 路　+" + gain + (hit ? " · 准拍" : "");
  } else {
    const loss = match ? 1 : 2;
    s.hp = Math.max(0, s.hp - loss);
    s.log = "敌军突围 · 货损 −" + loss;
  }
  s.index++;
  s.last = n;
  if (s.index % 3 === 0) s.rate++;
  s.energy = Math.min(7, s.energy + s.rate + Number(hit));
  if (s.hp <= 0) s.state = "lost";
  else if (s.index === s.orders.length) s.state = "won";
  else {
    s.pick = s.team.findIndex((_, i) => i !== n && cost(s, i) <= s.energy);
    if (s.pick === -1) {
      s.pick = 0;
      s.state = "lost";
    }
  }
  return true;
}
