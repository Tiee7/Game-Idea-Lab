import {
  arena,
  spawn,
  stepArena,
  fire,
  hit,
  beam,
  dist,
  bearing,
  offset,
  target,
  move,
  use,
  tip,
  finish,
  clear,
  hurt,
  wrap,
} from "../roam-kit/battle.js";
export { draw } from "../roam-kit/paint.js";
export const meta = {
  capture: [
    ["#start", "delay:420"],
    ["#skill", "down:ArrowRight", "down:d", "delay:520", "up:ArrowRight", "up:d", "delay:680"],
  ],
  title: "暮城夺冠",
  tone: "#ffd981",
  genre: "br",
  mode: "暮色决圈",
  aim: "turn",
  move: "游击",
  skill: "隐身",
  pitch: "七名骑士争夺最后的安全圈。隐身转移能躲开锁定，提前开火则给敌人反击机会。",
  objective: "在缩小的暮色结界内击败最后一名骑士",
  controls: "移动并横拖转向射击，隐身解除所有锁定，可隐蔽三秒或提前开火现身。",
  tip: "红线外持续扣血。对手之间也会交火，亲自补枪击倒可回二十点生命。",
  world: "残阳笼罩紫金城堡，暮色结界从四周向散落的石柱和王座广场逼近。",
  risk: "隐身等对手厮杀更安全，但会错失补枪回血；抢占内圈能躲过缩圈，也会陷入多方火线。",
};
const throne = { x: 0, z: 0 };
export function create() {
  const s = arena("crown", meta.tone, 13, 13, -8, [
    [-5, -3, 1],
    [4.7, -4, 1],
    [4, 4.8, 1.1],
    [-4, 4, 1.05],
  ]);
  s.ring = 13;
  s.hidden = 0;
  s.burn = 0;
  for (const [x, z] of [
    [0, -1],
    [-4, 2],
    [4, 1],
    [8, -5],
    [-8, -6],
    [6, 9],
    [-6, 9],
  ])
    spawn(s, "knight", x, z, 7, 0.72, { cool: 1 + s.seq * 0.33 });
  report(s);
  return s;
}
function report(s) {
  s.progress = "对手 " + s.mobs.filter((m) => m.hp).length;
  s.meter = s.hidden > 0 ? "隐身 " + s.hidden.toFixed(1) : "圈径 " + Math.ceil(s.ring * 2) + "米";
}
function choose(s, m) {
  const rivals = s.mobs.filter((t) => t !== m && t.hp);
  if (s.hidden <= 0) rivals.push(s.p);
  return rivals.filter((t) => clear(s, m, t)).sort((a, b) => dist(a, m) - dist(b, m))[0];
}
export function step(s, i, dt) {
  if (!stepArena(s, i, dt)) return;
  s.ring = Math.max(1.5, 13 - 0.36 * s.t);
  s.hidden = Math.max(0, s.hidden - dt);
  if (i.skill && use(s, 8)) {
    s.hidden = 3;
    for (const m of s.mobs)
      if (m.enemy === s.p) {
        m.enemy = null;
        m.cool = 1.3;
      }
    tip(s, "隐身转移 · 开火后现形");
  }
  if (i.fire && !i.skill && fire(s, 0.23)) {
    s.hidden = 0;
    const m = target(s);
    beam(s, s.p, m || offset(s.p, 25, s.yaw));
    if (hit(s, m, 1)) {
      s.hp = Math.min(100, s.hp + 20);
      tip(s, "击倒骑士 · 生命 +20");
    }
  }
  for (const m of s.mobs) {
    if (!m.hp) continue;
    if (!m.enemy || (!m.enemy.hp && m.enemy !== s.p) || (m.enemy === s.p && s.hidden > 0)) m.enemy = choose(s, m);
    const outside = dist(m, throne) > s.ring - 1.25;
    const to = outside ? throne : m.enemy || throne;
    const angle =
      bearing(m, to) + (outside ? 0 : clear(s, m, to) && dist(m, to) > 5 ? 0.45 : 1.38) * (m.id % 2 ? 1 : -1);
    move(s, m, angle, dt * (outside ? 2.63 : 1.46));
    if ((m.cool -= dt) < 0.68 && !m.warn) {
      m.enemy = choose(s, m);
      if (!m.enemy) {
        m.cool = 1;
        continue;
      }
      m.a = bearing(m, m.enemy);
    }
    m.warn = Math.max(0, 1 - m.cool / 0.68);
    if (m.cool <= 0 && m.enemy) {
      const e = m.enemy;
      if (clear(s, m, e) && Math.abs(wrap(bearing(m, e) - m.a)) < 0.21) {
        beam(s, m, e, "#ff4538");
        if (e === s.p) hurt(s, 18);
        else hit(s, e, 2, "#ffd489", false);
      } else beam(s, m, offset(m, 12, m.a), "#ff4538");
      m.cool = 1.95;
      m.enemy = null;
      m.warn = 0;
    }
  }
  if (dist(s.p, throne) > s.ring) {
    tip(s, "身处圈外 · 靠近雷达红圈", 0.4);
    if ((s.burn -= dt) <= 0) {
      hurt(s, 10);
      s.burn = 0.52;
    }
  }
  report(s);
  if (!s.hp) finish(s, false, "被淘汰，避开交叉火力再进圈");
  else if (!s.mobs.some((m) => m.hp)) finish(s, true, "暮色降临，你是最后的骑士");
}
