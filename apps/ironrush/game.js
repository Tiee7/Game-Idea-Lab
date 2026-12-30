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
  move,
  hurt,
  use,
  tip,
  finish,
  lob,
  incoming,
  wrap,
  clear,
} from "../roam-kit/battle.js";
export { draw } from "../roam-kit/paint.js";
export const meta = {
  capture: [
    ["#start", "delay:420"],
    ["down:w", "down:Space", "delay:440", "#skill", "delay:1190"],
  ],
  title: "熔厂突围",
  tone: "#ffb44a",
  genre: "action",
  mode: "熔潮追逃",
  aim: "turn",
  move: "突进",
  skill: "冲撞",
  pitch: "熔潮紧追，举起霰弹枪撞开铸铁守卫。贴脸才能一枪重创，冲得太快却会撞上齐射。",
  objective: "击破三道防线的铸铁守卫，冲到通道终点",
  controls: "向前移动，横拖转向打出扇形霰弹，冲撞时穿过子弹并伤害路径上的守卫。",
  tip: "贴近四米内霰弹火力翻倍，铸铁守卫启动齐射时迎着弹雨冲撞。",
  world: "锻造厂烟囱间的狭窄直道，热浪追身，红色铠甲巨像守在通道上。",
  risk: "停步清敌会被熔潮追上，空放冲撞则难以规避齐射；可以变换进场距离，或先拉开角度让霰弹覆盖两名守卫。",
};
export function create() {
  const s = arena("foundry", meta.tone, 6, 23, -19, [
    [-4.7, -8, 1],
    [4.5, -1.5, 0.95],
    [-4, 7, 1.2],
    [4, 14, 1.1],
  ]);
  s.front = -23;
  s.boost = 0;
  s.line = 0;
  s.specials = [{ x: 0, z: 21, kind: "exit", r: 1.5 }];
  for (const [j, list] of [
    [0, [0]],
    [1, [-1.6, 1.6]],
    [2, [-2.25, 0, 2.25]],
  ])
    for (const x of list) spawn(s, "brute", x, -12 + j * 13, 12, 1, { wave: j, cool: 1.4 + x * 0.28, home: x });
  report(s);
  return s;
}
function report(s) {
  s.progress = s.line >= 3 ? "冲向终点" : "守卫 " + s.kills + "/6";
  s.meter = "熔潮 " + Math.max(0, Math.ceil(s.p.z - s.front)) + "米";
}
export function step(s, i, dt) {
  if (!stepArena(s, i, dt, 4.6)) return;
  if (i.skill && use(s, 3.4)) {
    s.boost = 0.31;
    s.dashAngle = s.yaw;
    s.struck = [];
    tip(s, "冲撞 · 无敌突进", 0.6);
  }
  s.boost = Math.max(0, s.boost - dt);
  s.immune = s.boost;
  if (s.boost > 0) {
    move(s, s.p, s.dashAngle, dt * 13);
    for (const m of s.mobs)
      if (!s.struck.includes(m.id) && dist(m, s.p) < 1.7) {
        s.struck.push(m.id);
        hit(s, m, 5);
      }
  }
  if (s.t > 4) s.front += 1.35 * dt;
  if (s.front + 3 > s.p.z) tip(s, "熔潮迫近 · 加速前进", 0.4);
  if (i.fire && fire(s, 0.54)) {
    for (let j = -2; j <= 2; j++) beam(s, s.p, offset(s.p, 9, s.yaw + j * 0.155));
    for (const m of s.mobs) {
      const d = dist(s.p, m);
      if (d > 10 || !clear(s, s.p, m)) continue;
      if (Math.abs(wrap(bearing(s.p, m) - s.yaw)) > 0.31 + Math.atan2(m.r, d)) continue;
      if (hit(s, m, d < 4.2 ? 7 : 3)) s.hp = Math.min(100, s.hp + 8);
    }
  }
  for (const m of s.mobs) {
    if (!m.hp || m.wave !== s.line) continue;
    m.x = m.home + 0.61 * Math.sin(s.t * 1.8 + m.id);
    m.warn = Math.max(0, 1 - (m.cool -= dt) / 0.71);
    if (m.cool <= 0) {
      for (let j = -2; j <= 2; j++) lob(s, m, bearing(m, s.p) + j * 0.22, 6.5, 13, 0.19);
      m.cool = 2.65;
    }
    if (dist(m, s.p) < 1.08) hurt(s, 14);
  }
  incoming(s, dt);
  while (s.line < 3 && !s.mobs.some((m) => m.hp && m.wave === s.line)) {
    s.line++;
    s.ready = 1;
    tip(s, s.line === 3 ? "通道清空 · 冲向光柱" : "防线已破 · 冲撞就绪");
  }
  if (s.line < 3) s.p.z = Math.min(s.p.z, -12 + 13 * s.line - 0.7);
  report(s);
  if (!s.hp || s.p.z <= s.front)
    finish(s, false, !s.hp ? "铠甲被打穿，红光亮起时冲撞" : "被熔潮追上，向前贴近守卫用霰弹速战");
  else if (s.line === 3 && s.p.z >= 20) finish(s, true, "逃离熔潮，六名守卫全部倒下");
}
