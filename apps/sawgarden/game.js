import {
  arena,
  spawn,
  stepArena,
  fire,
  hit,
  dist,
  bearing,
  offset,
  target,
  move,
  hurt,
  use,
  tip,
  finish,
} from "../roam-kit/battle.js";
export { draw } from "../roam-kit/paint.js";
export const meta = {
  capture: [
    ["#start", "delay:420"],
    ["down:Space", "down:a", "delay:490", "up:a", "#skill"],
  ],
  title: "荆棘回刃",
  tone: "#aafa65",
  genre: "hero",
  mode: "回旋猎场",
  aim: "turn",
  move: "穿林",
  skill: "召回",
  pitch: "射出贯穿花巢的飞锯，再横移接刀。提早召回保命，还是等更多刺蛛排成一线？",
  objective: "孢子铺满林地之前摧毁四座花巢",
  controls: "移动摇杆走位，横拖屏幕发射三枚飞锯，召回让所有飞锯立即折返。",
  tip: "飞锯回程伤害翻倍，来回共命中两次还能回血。用脚步牵引回程轨迹。",
  world: "林间绿光从密叶间穿过，玫红荆棘从四座巨花中不断孵化。",
  risk: "飞锯未回收就不能再发射，同时召回会出现短暂无刀可用的空当。换一个移动方向就能改变回程穿透的目标。",
};
export function create() {
  const s = arena("garden", meta.tone, 11, 11, -7, [
    [-8, -2, 1.2],
    [8, 1, 1.2],
    [-1, 6, 0.8],
  ]);
  s.blades = [];
  s.spore = 0;
  s.nests = 4;
  for (const [x, z] of [
    [0, 1],
    [-5, 4],
    [4, 7],
    [7, -4],
  ])
    spawn(s, "nest", x, z, 11, 1.17, { hatch: 1 + s.seq * 0.82 });
  spawn(s, "thorn", 2.7, -0.3, 3, 0.6);
  report(s);
  return s;
}
function report(s) {
  s.progress = "花巢 " + (4 - s.nests) + "/4";
  s.meter = "飞锯 " + (3 - s.blades.length) + " · 孢 " + Math.floor(s.spore) + "%";
}
export function step(s, i, dt) {
  if (!stepArena(s, i, dt)) return;
  if (i.fire && s.blades.length < 3 && fire(s, 0.28)) {
    const m = target(s);
    s.blades.push({ ...s.p, a: m ? bearing(s.p, m) : s.yaw, age: 0, cut: [], hits: 0 });
  }
  if (i.skill && s.blades.some((b) => !b.back) && use(s, 2.4)) {
    for (const b of s.blades) b.age = 1.1;
    tip(s, "飞锯召回 · 回程双倍");
  }
  s.blades = s.blades.filter((b) => {
    b.age += dt;
    if (!b.back && (b.age > 1 || Math.abs(b.x) >= s.width || Math.abs(b.z) >= s.depth)) {
      b.cut = [];
      b.back = true;
    }
    Object.assign(b, offset(b, dt * (b.back ? 20 : 16), b.back ? bearing(b, s.p) : b.a));
    for (const m of s.mobs) {
      if (m.hp > 0 && !b.cut.includes(m.id) && dist(b, m) < m.r + 0.42) {
        b.hits++;
        b.cut.push(m.id);
        if (hit(s, m, b.back ? 4 : 2) && m.kind === "nest") {
          s.nests--;
          s.spore = Math.max(0, s.spore - 6);
        }
      }
    }
    if (b.back && dist(s.p, b) < 0.56) {
      if (b.hits >= 2) {
        s.hp = Math.min(100, s.hp + 5);
        tip(s, "连斩接刀 · 生命 +5");
      }
      return false;
    }
    return true;
  });
  for (const m of s.mobs) {
    if (!m.hp) continue;
    if (m.kind === "nest") {
      m.hatch -= dt;
      m.warn = Math.max(0, 1 - m.hatch / 0.8);
      if (m.hatch <= 0) {
        spawn(s, "thorn", m.x, m.z, 3, 0.59);
        m.hatch = 5.8;
      }
    } else {
      move(s, m, bearing(m, s.p) + 0.31 * Math.sin(m.id + s.t * 3), 2.1 * dt);
      if (dist(s.p, m) < 1.05) {
        m.warn += dt * 1.8;
        if (m.warn >= 1) {
          hurt(s, 16);
          move(s, m, bearing(s.p, m), 2.6);
          m.warn = 0;
        }
      } else m.warn = 0;
    }
  }
  s.spore += dt * (1.8 + s.nests * 0.39);
  report(s);
  if (!s.nests) finish(s, true, "四座花巢已切开，孢子潮消散");
  else if (!s.hp || s.spore >= 100)
    finish(s, false, !s.hp ? "刺蛛围住了你，错步召回飞锯清出退路" : "孢子蔓延到林冠，先追击孵化中的花巢");
}
