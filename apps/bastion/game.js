export const names = ["南锚", "铜礁", "三岬", "风眼", "鹿湾", "潮塔", "油矶", "东海堤"];
export function start(i = 0) {
  const s = {
    i,
    state: "watch",
    ships: [],
    battery: 1,
    turn: 1,
    cleared: 0,
    log: "观察员 · 选择一艘敌舰，在它下方布雷",
  };
  const rows = [
    [1, 3, 5],
    [2, 4],
    [3, 6],
    [4, 5],
  ];
  for (let k = 0; k < 4; k++) {
    const lane = (k + i) % 4;
    const line = rows[k].slice();
    if (i >= 2 && k === 1) line.push(6);
    if (i >= 4 && k === 2) line.splice(1, 0, 5);
    if (i >= 6 && k === 3) line.push(6);
    for (const [j, at] of line.entries()) {
      const armor = (k + j * 3 + i) % 5 < (i < 3 ? 1 : i < 6 ? 2 : 3) ? 2 : 1;
      s.ships.push({ lane, at: at + (i >= 6 ? 2 : i === 5 ? 1 : 0), hp: armor, id: s.ships.length });
    }
  }
  s.total = s.ships.length;
  return s;
}
export function head(s, lane) {
  return s.ships.find((a) => a.lane === lane);
}
function remove(s, b) {
  s.ships = s.ships.filter((a) => a !== b);
  if (++s.cleared % 3 === 0) s.battery = Math.min(3, s.battery + 1);
}
export function mine(s, id) {
  if (s.state !== "watch") return false;
  const b = s.ships.find((a) => a.id === id);
  if (!b) return false;
  s.last = { ...b };
  s.state = "handoff";
  return true;
}
export function change(s) {
  if (s.state !== "handoff") return false;
  const b = s.ships.find((a) => a.id === s.last.id);
  if (--b.hp < 1) remove(s, b);
  s.state = s.ships.length ? "drive" : "won";
  s.log = b.hp ? "水雷破甲 · 选择突击航道" : "水雷击沉一艘 · 选择航道突击";
  return true;
}
export function drive(s, lane, strong = false) {
  const target = head(s, lane);
  if (s.state !== "drive" || !target || (strong && !s.battery)) return false;
  if (strong) s.battery--;
  target.hp -= strong ? 2 : 1;
  if (target.hp <= 0) remove(s, target);
  s.log = target.hp > 0 ? "突击未能击穿，继续布雷" : "跃击完成 · 观察员重新布雷";
  s.turn++;
  s.state = s.ships.length ? "watch" : "won";
  for (const a of s.ships) if (--a.at <= 0) s.state = "lost";
  return true;
}
