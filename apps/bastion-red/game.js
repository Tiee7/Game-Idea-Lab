import {
  arena,
  spawn,
  stepArena,
  fire,
  hit,
  beam,
  dist,
  target,
  lob,
  bearing,
  incoming,
  use,
  tip,
  finish,
} from "../roam-kit/battle.js";
export { draw } from "../roam-kit/paint.js";
export const meta = {
  capture: [
    ["#start", "delay:420"],
    ["down:ArrowLeft", "down:Space", "delay:220", "up:ArrowLeft", "delay:840"],
  ],
  title: "赤岩围城",
  tone: "#ffda62",
  genre: "fps",
  mode: "巨炮攻坚",
  aim: "turn",
  move: "走位",
  skill: "泄压",
  pitch: "横移扫射攻城巨蟹。放任机炮过热会卡膛，主动泄压也能吹散即将命中的炮弹。",
  objective: "击毁两侧炮台，再打穿巨蟹的中央炉心",
  controls: "摇杆移动，左右拖动转向连射，泄压可立即降温并清除身边炮弹。",
  tip: "炮口变红时横向移动，机炮快过热就松手，留着泄压对付密集齐射。",
  world: "烈日下的赤岩峡谷，六足攻城炮从黄沙和断墙之间逼近。",
  risk: "把泄压用在连续输出会失去下一次近身清弹的机会，先拆速射炮或重炮都会改变第二轮弹幕。",
};
export function create() {
  const s = arena("fort", meta.tone, 11, 10, -6, [
    [-7, 1, 1.25],
    [7, 1, 1.25],
  ]);
  s.heat = 0;
  s.jam = 0;
  spawn(s, "crab", 0, 5, 44, 2.35, { cool: 3, shield: true });
  for (const k of [-1, 1]) spawn(s, "cannon", 3.5 * k, 4.3, 18, 1.1, { k, cool: k > 0 ? 2.5 : 1.4 });
  report(s);
  return s;
}
function report(s) {
  const core = s.mobs[0],
    n = s.mobs.filter((m) => m.kind === "cannon" && m.hp > 0).length;
  core.shield = n > 0;
  s.progress = n ? "副炮 " + (2 - n) + "/2" : "炉心 " + Math.ceil((core.hp / 44) * 100) + "%";
  s.meter = s.jam > 0 ? "卡膛 " + s.jam.toFixed(1) : "热量 " + Math.floor(s.heat) + "%";
}
export function step(s, i, dt) {
  if (!stepArena(s, i, dt, i.fire ? 3.6 : 5)) return;
  const core = s.mobs[0];
  core.x = 1.7 * Math.sin(0.54 * s.t);
  core.z = 5 - 2.9 * Math.sin(0.16 * s.t);
  s.p.z = Math.min(core.z - 3.4, s.p.z);
  for (const m of s.mobs) {
    if (m.k) {
      m.x = core.x + 3.5 * m.k;
      m.z = core.z - 0.7;
    }
    m.cool -= dt;
    m.warn = Math.max(0, 1 - m.cool / 0.85);
    if (m.cool <= 0) {
      const n = m.k === 1 ? 1 : m.k === -1 ? 0 : core.shield ? 2 : 3;
      for (let j = -n; j <= n; j++)
        lob(s, m, bearing(m, s.p) + 0.22 * j, n ? 5.7 : 8, n ? 13 : 22, n ? 0.2 : 0.36);
      m.cool = m.k === 1 ? 2.8 : m.k === -1 ? 1.9 : core.shield ? 4 : 2;
    }
  }
  s.jam = Math.max(0, s.jam - dt);
  if (i.skill && use(s, 6)) {
    s.jam = 0;
    s.heat = 0;
    s.bullets = s.bullets.filter((b) => dist(s.p, b) > 5);
    tip(s, "泄压清弹 · 热量归零");
  }
  if (i.fire && !s.jam && fire(s, 0.08)) {
    const m = target(s);
    if (m?.shield) tip(s, "护罩未破 · 先拆左右副炮");
    else hit(s, m, 1);
    beam(s, s.p, m || { x: s.p.x + Math.sin(s.yaw) * 30, z: s.p.z + Math.cos(s.yaw) * 30 });
    if ((s.heat += 4) >= 100) {
      s.heat = 100;
      s.jam = 2.1;
      tip(s, "机炮卡膛 · 可用泄压");
    }
  }
  if (!i.fire || s.jam) s.heat = Math.max(0, s.heat - dt * 48);
  incoming(s, dt);
  report(s);
  if (!core.hp) finish(s, true, "巨蟹失去动力，峡谷通路已打开");
  else if (!s.hp) finish(s, false, "炮火击穿装甲，看到红光后换方向横移");
}
