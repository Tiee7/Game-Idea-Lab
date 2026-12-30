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
  lob,
  incoming,
  clear,
} from "../roam-kit/battle.js";
export { draw } from "../roam-kit/paint.js";
export const meta = {
  capture: [
    ["#start", "delay:420"],
    ["down:Space", "down:w", "delay:900", "up:w", "up:Space", "down:ArrowLeft", "delay:280", "up:ArrowLeft"],
  ],
  title: "潮港夺箱",
  tone: "#66ffd8",
  genre: "extraction",
  mode: "重载撤离",
  aim: "turn",
  move: "穿行",
  skill: "磁吸",
  pitch: "击坠运货艇，抢三箱黄金回码头。多背一箱就慢一截，留着磁吸在掩体后隔空抢货。",
  objective: "取回三只金箱并回到青色的撤离光柱",
  controls: "移动靠近金箱自动拾取，横拖转向射击，磁吸会牵引七米内的全部金箱。",
  tip: "雷达金点是货物，青点是码头。红灯预告双发导弹，利用货柜阻挡火线。",
  world: "日光照亮蓝湾栈桥，集装箱切分航路，浮空艇在港口起重机下巡弋。",
  risk: "击落首批运输艇后增援会逼近，携带黄金减速。下次可先移动到回程路线旁再击落目标。",
};
export function create() {
  const s = arena("port", meta.tone, 12, 12, -8, [
    [-5, -3, 0.9],
    [4.8, -0.4, 0.95],
    [-2, 7, 1.35],
    [8, 5.5, 1],
  ]);
  s.specials = [{ x: 0, z: -10, kind: "exit", r: 1.2 }];
  s.cargo = 0;
  s.next = 8;
  for (const [x, z] of [
    [0, -1],
    [-4, 3.5],
    [4, 6],
    [7, -3],
    [-9, -4],
  ])
    spawn(s, "skiff", x, z, 5, 0.78, { cargo: true, cool: 2 + s.seq * 0.77 });
  report(s);
  return s;
}
function report(s) {
  s.progress = s.cargo < 3 ? "金箱 " + s.cargo + "/3" : "返回青柱";
  s.meter = "离港 " + Math.max(0, Math.ceil(42 - s.t)) + "秒";
}
export function step(s, i, dt) {
  if (!stepArena(s, i, dt, 5 - 0.61 * s.cargo)) return;
  if (s.next < s.t) {
    spawn(s, "skiff", s.seq % 2 ? 10 : -10, 8, 4, 0.72, { cool: 1.52 });
    s.next += 5;
  }
  if (i.fire && fire(s, 0.18)) {
    const m = target(s);
    beam(s, s.p, m || offset(s.p, 24, s.yaw));
    if (hit(s, m, 1) && m.cargo) {
      s.specials.push({ kind: "box", x: m.x, z: m.z, r: 0.72 });
      tip(s, "金箱落地 · 靠近或磁吸");
    }
  }
  if (i.skill && use(s, 4.5)) {
    for (const box of s.specials.slice(1)) if (dist(s.p, box) < 7) box.pulled = true;
    tip(s, "磁吸 · 牵引七米内金箱");
  }
  s.specials = s.specials.filter((b) => {
    if (b.kind === "exit" || s.cargo >= 3) return true;
    if (b.pulled) Object.assign(b, offset(b, dt * 16, bearing(b, s.p)));
    if (dist(b, s.p) < 1.25) {
      s.cargo++;
      s.score += 150;
      s.hp = Math.min(100, s.hp + 14);
      tip(s, s.cargo === 3 ? "装载完成 · 回到青色光柱" : "重载减速 · 护甲 +14");
      return false;
    }
    return true;
  });
  for (const m of s.mobs) {
    if (!m.hp) continue;
    const angle = bearing(m, s.p);
    move(s, m, angle + (m.id % 2 ? -1 : 1) * (dist(m, s.p) > 7 ? 0.65 : 1.7), dt * (m.cargo ? 0.72 : 1.91));
    m.cool -= dt;
    m.warn = Math.max(0, 1 - m.cool / 0.7);
    if (m.cool <= 0) {
      if (clear(s, s.p, m)) for (const a of [-0.055, 0.055]) lob(s, m, angle + a, 6.8, 15);
      m.cool = 3.7;
    }
  }
  incoming(s, dt);
  report(s);
  if (!s.hp) finish(s, false, "护甲被击穿，先借货柜挡住追击");
  else if (s.cargo === 3 && dist(s.p, s.specials[0]) < 2.1) finish(s, true, "三箱黄金已登船，顺利离港");
  else if (s.t >= 42) finish(s, false, "错过末班船，留够重载撤回的时间");
}
