// Health, base attack, and the effect when connected as a support beast.
export const beasts = [
  ["角羊", 23, 6, "破甲"],
  ["风鸦", 17, 8, "疾攻"],
  ["玄龟", 34, 4, "减伤"],
  ["金狮", 21, 7, "强袭"],
  ["天马", 25, 7, "修复"],
  ["霜狼", 24, 8, "追猎"],
  ["盘蛇", 22, 8, "腐蚀"],
  ["烛龙", 30, 8, "灼烧"],
];
export const names = ["黄昏集市", "云端货栈", "星砂矿井", "夜幕王庭"];
const lineups = [
  [4, 5, 6, 7],
  [5, 6, 4, 7],
  [6, 5, 4, 7],
  [6, 4, 5, 7],
];
export function enemy(s) {
  const id = lineups[s.i][s.round];
  return {
    id,
    name: beasts[id][0],
    hp: 23 + 5 * s.round + 2 * s.i,
    attack: 5 + s.round + Math.floor(s.i / 2),
    armor: id === 5 ? 3 : id === 7 ? 2 : 1,
  };
}
export function start(i = 0) {
  const s = {
    i,
    round: 0,
    owned: [0, 1, 2, 3],
    team: [0, 1],
    state: "plan",
    score: 0,
    age: 0,
    beat: 0,
    fire: 0,
    charge: 2,
    log: "依次连接前锋和后援 · 收集四枚商印",
  };
  prepare(s);
  return s;
}
function prepare(s) {
  s.foe = enemy(s);
  s.health = beasts[s.team[0]][1] + s.round * 2;
  s.target = s.foe.hp;
  s.charge = 2;
  s.age = 0;
  s.beat = 0;
  s.fire = 0;
  s.pulse = 0;
  s.hit = null;
}
export function choose(s, id) {
  if (s.state !== "plan" || !s.owned.includes(id)) return false;
  if (s.team.includes(id)) s.team = s.team.filter((i) => i !== id);
  else if (s.team.length < 2) s.team.push(id);
  else s.team = [id, s.team[0]];
  if (s.team.length) prepare(s);
  s.log = s.team.length === 2 ? "后援生效 · " + support(s.team[1]) : "选两枚不同棋子，先前锋后援护";
  return true;
}
export const support = (id) =>
  [
    "无视装甲，额外一击伤害",
    "每两击追加五点",
    "每次反击减伤三点",
    "每击增加两点",
    "每回合恢复三点",
    "半血以下追加五点",
    "每轮削弱一点装甲",
    "每击增加三点",
  ][id];
export function launch(s) {
  if (s.state === "cleared") {
    s.state = "plan";
    s.round++;
    s.rest = s.team[0];
    s.team = [s.foe.id, s.rest];
    prepare(s);
    s.log = "开辟新商道，可把刚刚收服的灵兽编进阵容";
    return true;
  }
  if (s.state !== "plan" || s.team.length !== 2 || s.rest === s.team[0]) return false;
  prepare(s);
  s.state = "duel";
  s.log = "灵兽自动交锋 · 切换供能线路";
  return true;
}
export function divert(s, power) {
  if (s.state !== "duel" || !s.charge || s.fire || ![1, 2].includes(power)) return false;
  s.charge--;
  s.fire = power;
  s.log = power === 1 ? "熔炉供能 · 下一击 +5" : "堡垒供能 · 下一次免伤";
  return true;
}
export function step(s, dt) {
  if (s.state !== "duel" || !Number.isFinite(dt) || dt <= 0) return;
  s.age += dt;
  while (s.age >= 1.05 && s.state === "duel") {
    s.age -= 1.05;
    s.beat++;
    const [a, b] = s.team,
      foe = s.foe;
    let guard = b === 0 ? 0 : foe.armor;
    if (b === 6) guard = Math.max(0, guard - s.beat);
    if (foe.id === 4 && s.beat % 2 === 0) s.target = Math.min(foe.hp, s.target + 2);
    const bonus = [1, s.beat % 2 === 0 ? 5 : 0, 0, 2, 0, s.target <= foe.hp / 2 ? 5 : 0, 0, 3][b];
    const hit = Math.max(1, beasts[a][2] + Math.floor(s.round / 2) + bonus + (s.fire === 1 ? 5 : 0) - guard);
    const harm =
      s.fire === 2
        ? 0
        : Math.max(
            1,
            foe.attack -
              (b === 2 ? 3 : 0) +
              (foe.id === 6 ? s.beat - 1 : foe.id === 7 && s.beat === 3 ? 4 : 0),
          );
    s.target = Math.max(0, s.target - hit);
    s.fire = 0;
    s.hit = { hit, harm: s.target ? harm : 0 };
    s.pulse++;
    s.log = "击中 " + hit + "　·　反击 " + s.hit.harm;
    if (!s.target) {
      s.score += s.health + s.charge * 5 + (7 - s.beat) * 2;
      s.owned.push(foe.id);
      s.state = s.round === 3 ? "won" : "cleared";
      s.log = "商印入库 · " + foe.name + " 加入商队";
      break;
    }
    s.health = Math.max(0, s.health - harm);
    if (!s.health || s.beat === 7) {
      s.state = "lost";
      break;
    }
    if (b === 4) s.health = Math.min(beasts[a][1] + s.round * 2, s.health + 3);
  }
}
