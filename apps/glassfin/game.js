import {
  base,
  burst,
  circle,
  cos,
  effects,
  field,
  finish,
  glow,
  grad,
  halo,
  hit,
  hurt,
  line,
  local,
  max,
  near,
  noise,
  poly,
  rect,
  shoot,
  sin,
  sky,
  tick,
  weapon,
} from "../sight-kit/foundry.js";
export const meta = {
  title: "蓝渊猎潜",
  tone: "#63fce2",
  mode: "猎杀潜艇",
  genre: "vehicle",
  aim: "direct",
  move: "潜航",
  skill: "震荡",
  pitch: "鱼雷穿过海沟需要时间。抢先击穿潜艇的引擎，还是拦截越来越近的追击水雷？",
  objective: "在深海击穿猎鲸号的五十四层装甲",
  controls: "按住发射鱼雷，四发后装填。移动潜艇避开水雷终点，震荡清雷但会停火。",
  tip: "瞄准猎鲸号的前进方向，鱼雷需要半秒抵达。红圈转绿表示威胁已避开。",
  world: "蓝绿光束穿过水下峡谷，珊瑚礁和巨大机械潜艇交错游过舷窗。",
  risk: "装填时靠走位躲开已锁定的水雷。打掉攻势能争到连射时间，先攻母舰则会更快触发密集布雷。",
};
export function create() {
  return {
    ...base(5, "装甲 54", "鱼雷 4"),
    ship: { x: 500, y: 242, hp: 54 },
    shots: [],
    mines: [],
    next: 0.83,
    clip: 4,
    ring: 0,
  };
}
const hull = (s) => ({ x: 500 + 335 * s.px, y: 472 + 92 * s.py });
export function step(s, i, d) {
  if (s.state !== "play") return;
  const a = tick(s, i, d, 6),
    p = s.ship,
    g = hull(s);
  p.x = 500 + 346 * sin(s.time * 0.39);
  p.y = 211 + 72 * sin(s.time * 0.98);
  if (s.time > s.next) {
    s.next += 0.65 + p.hp * 0.018;
    for (const dir of p.hp < 24 ? [-1, 1] : [1]) {
      s.mines.push({
        x: p.x + dir * 72,
        y: p.y,
        bx: p.x + dir * 72,
        by: p.y,
        tx: g.x + (p.hp < 24 ? dir * 48 : 0),
        ty: g.y,
        t: 0,
      });
    }
  }
  if (a.special) {
    for (const m of s.mines) burst(s, m, "#68fbfa");
    s.ring = 0.6;
    s.mines = [];
    s.cd = max(0.9, s.cd);
  }
  s.ring = max(0, s.ring - d);
  if (!s.clip && !s.cd) s.clip = 4;
  if (i.fire && !s.cd) {
    s.shots.push({ tx: a.x, ty: a.y, ...g, t: 0 });
    shoot(s, --s.clip ? 0.33 : 1.33);
  }
  s.shots = s.shots.filter((b) => {
    if ((b.t += d) < 0.45) return true;
    const end = { x: b.tx, y: b.ty };
    burst(s, end, "#7dfff7");
    for (const m of s.mines)
      if (near(end, m, 81)) {
        m.dead = true;
        hit(s, 30);
      }
    if (Math.hypot((p.x - end.x) / 1.8, p.y - end.y) < 73) {
      const damage = near(p, end, 49) ? 3 : 2;
      p.hp = max(0, p.hp - damage);
      hit(s, damage * 20);
    }
    return false;
  });
  s.mines = s.mines.filter((m) => {
    if (m.dead) return false;
    m.t += d * 0.392;
    m.x = m.bx + (m.tx - m.bx) * m.t;
    m.y = m.by + (m.ty - m.by) * m.t;
    if (m.t < 1) return true;
    if (near(g, m, 111)) hurt(s);
    burst(s, m);
    return false;
  });
  s.progress = "装甲 " + p.hp;
  s.meter = s.clip ? "鱼雷 " + s.clip : "装填中";
  s.hint = s.mines.some((m) => m.t > 0.6 && near(g, { x: m.tx, y: m.ty }, 111))
    ? "移动避开红圈或震荡清雷"
    : "瞄准船腹亮灯可击穿三层装甲";
  if (!p.hp) finish(s, true, "猎鲸号解体，航道已清空。");
  else if (!s.hp) finish(s, false, "鱼雷舱进水，换位避开已锁定的水雷。");
}
export function draw(c, s, w, h, i) {
  field(c, w, h);
  sky(c, "#48decf", "#056493", "#132153", "#081933");
  for (let j = 0; j < 15; j++) {
    const x = noise(j) * 1050 + sin(s.time * 0.8 + j) * 30;
    poly(c, "#acfff618", x, 0, x + noise(j + 26) * 78, 0, x - 174, 650, x - 345, 650);
  }
  for (let j = 0; j < 23; j++) {
    const x = j * 50 - 50 + s.px * 23,
      y = 373 + noise(j) * 228 - 110 * cos(j * 0.31);
    poly(c, "#082747", x - 47, 650, x - 16, y, x + 21, y - 24, x + 69, 650);
    poly(c, "#124268", x - 39, 650, x - 16, y, x + 21, y - 24, x + 13, 442);
    if (j % 3)
      for (let n = -2; n < 3; n++) {
        const bend = n * 13,
          tip = y - 59 + noise(n + j * 22) * 39;
        line(c, j % 2 ? "#ff7c72" : "#2ec6b1", 6, x, y, x + bend, y - 16, x + bend + sin(n + s.time) * 5, tip);
      }
  }
  for (let j = 0; j < 74; j++)
    circle(
      c,
      "#c6ffff6b",
      noise(j) * 1000,
      650 - ((noise(j + 19) * 650 + s.time * 32) % 650),
      1 + noise(j + 8) * 6,
      1,
    );
  const p = s.ship;
  local(c, p.x, p.y, 0.92);
  if (cos(s.time * 0.39) < 0) c.scale(-1, 1);
  poly(c, "#102741", -44, -35, -32, -73, 10, -70, 32, -35, -167, 18, -203, 36, -181, 0, -193, -45, -123, -24);
  rect(c, "#eab247", -23, -65, 31, 8);
  poly(
    c,
    grad(c, -44, 44, "#8bacbb", "#375268", "#142439"),
    -180,
    -8,
    -94,
    -35,
    78,
    -46,
    137,
    -31,
    160,
    3,
    133,
    33,
    37,
    47,
    -104,
    29,
    -180,
    13,
  );
  poly(c, "#f68e32", -152, -18, 98, -42, 126, -26, -110, -6);
  for (let j = 0; j < 4; j++) line(c, "#86fdea", 5, 60 + j * 17, -11, 67 + j * 17, 0);
  for (let j = 0; j < 6; j++) line(c, "#143449", 4, -126 + j * 13, -15, -120 + j * 13, 11);
  circle(c, "#082744", 0, 0, 34);
  circle(c, "#f97147", 0, 0, 25, 6);
  glow(c, "#ff7048", 0, 0, 42);
  circle(c, "#fff8a9", 0, 0, 13);
  c.restore();
  halo(c, p, 68, p.hp / 54, meta.tone);
  const g = hull(s);
  for (const m of s.mines) {
    const color = near(g, { x: m.tx, y: m.ty }, 111) ? "#ff7066" : "#65ffba";
    circle(c, color, m.tx, m.ty, 53, 4);
    line(c, color, 1.5, m.x, m.y, m.tx, m.ty);
    local(c, m.x, m.y, 0.52 + m.t * 0.61, s.time);
    for (let n = 0; n < 8; n++) {
      c.rotate(Math.PI / 4);
      rect(c, "#0c253c", 17, -5, 24, 10);
    }
    circle(c, "#254a67", 0, 0, 29);
    circle(c, "#fb6556", 0, 0, 19);
    circle(c, "#fffce1", 0, 0, 10);
    c.restore();
  }
  circle(c, "#c9fff4", g.x, g.y, 24, 4);
  for (const b of s.shots) {
    const t = b.t / 0.45,
      x = b.x + (b.tx - b.x) * t,
      y = b.y + (b.ty - b.y) * t;
    line(c, "#bffffcbb", 6, b.x, b.y, x, y);
    circle(c, "#fff8bd", x, y, 9);
  }
  if (s.ring) circle(c, meta.tone, g.x, g.y, 740 - s.ring * 1200, 7);
  weapon(c, s, i, meta.tone, "torpedo", s.clip / 4);
  effects(c, s, i, meta.tone, 26);
}
