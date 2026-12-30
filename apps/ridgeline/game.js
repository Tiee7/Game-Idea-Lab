import {
  aim,
  base,
  burst,
  circle,
  effects,
  field,
  finish,
  glow,
  halo,
  hit,
  hurt,
  line,
  local,
  max,
  near,
  noise,
  peaks,
  poly,
  ray,
  rect,
  shoot,
  sin,
  sky,
  tick,
  weapon,
} from "../sight-kit/foundry.js";
export const meta = {
  title: "雪脊远镜",
  tone: "#87f4ff",
  mode: "雪山对狙",
  genre: "tactical",
  aim: "direct",
  move: "换位",
  skill: "烟幕",
  pitch: "守住高山索道，稳住镜头穿透护板。红线合拢时坚持瞄准，还是先换位保命？",
  objective: "在四处雪脊歼灭十二名机械狙击手",
  controls: "按住目标稳定瞄准，满环自动射击。红线变实后移动脱离锁定，烟幕能打断全场瞄准。",
  tip: "狙击手头顶黄环将满时先按烟幕，移动会让自动瞄准变慢。",
  world: "墨蓝山巅上飘着雪粒，风电塔、山脊掩体与青色索道跨过峡谷。",
  risk: "边移边射可以避开刚锁死的射线，却让瞄准耗时变长。优先打掉黄环增长最快的狙击手。",
};
function wave(s) {
  s.pack = Array.from({ length: 3 }, (_, j) => ({
    x: 181 + 313 * j + noise(j + s.round * 7) * 100 - 50,
    y: 168 + noise(13 * j + s.round * 72) * 201,
    cycle: 2.36 + j * 0.81 - s.round * 0.19,
    t: 0,
  }));
}
export function create() {
  const s = { ...base(5, "山脊 1/4", "稳镜 0%"), round: 1, focus: 0, smoke: 0 };
  wave(s);
  return s;
}
const locked = (s, p) => Math.hypot(p.dx - s.px, p.dy - s.py) < 0.54;
export function step(s, i, d) {
  if (s.state !== "play") return;
  const a = tick(s, i, d, 7);
  if (a.special) {
    s.smoke = 1.8;
    for (const p of s.pack) p.t = 0;
  }
  s.smoke = max(0, s.smoke - d);
  const mark = i.fire && s.pack.find((p) => near(a, p, 64));
  if (mark !== s.mark) {
    s.focus = 0;
    s.mark = mark;
  }
  if (mark && !s.cd) {
    s.focus += d * (i.x || i.y ? 0.81 : 1.85);
    if (s.focus >= 1) {
      shoot(s, 0.37);
      hit(s, 145);
      s.focus = 0;
      burst(s, mark);
      ray(s, { x: 545, y: 533 }, mark);
      s.pack.splice(s.pack.indexOf(mark), 1);
    }
  }
  for (const p of s.pack) {
    if (!s.smoke) p.t += d;
    if (p.t >= p.cycle - 0.68 && p.dx === undefined) {
      p.dx = s.px;
      p.dy = s.py;
    }
    if (p.t >= p.cycle) {
      ray(s, p, { x: 500 + 210 * p.dx, y: 506 + 76 * p.dy }, "#ff3041");
      if (locked(s, p)) hurt(s);
      p.t = 0;
      delete p.dx;
    }
  }
  if (!s.pack.length) {
    if (s.round < 4) {
      s.round++;
      wave(s);
    } else finish(s, true, "索道净空，最后一段山脊已拿下。");
  }
  if (!s.hp) finish(s, false, "遭到多点狙击，红色射线出现后尽快换位。");
  s.meter = "稳镜 " + Math.round(100 * s.focus) + "%";
  s.progress = "山脊 " + s.round + "/4";
  s.hint = s.smoke
    ? "烟幕遮断，稳住瞄准"
    : s.pack.some((p) => locked(s, p))
      ? "红线锁定，立刻换位！"
      : "盯住同一目标，满环穿甲";
}
export function draw(c, s, w, h, i) {
  field(c, w, h);
  sky(c, "#094379", "#88dbfd", "#fffdf6", "#5877a4");
  local(c, 347, 120);
  glow(c, "#fffefa", 0, 0, 180);
  circle(c, "#ffecbd", 0, 0, 56);
  c.restore();
  peaks(c, 372, 275, 76, "#7392bf", "#e6f6ff", s.px * 14);
  peaks(c, 429, 220, 91, "#355789", "#aac9e6", s.px * 28);
  for (const x of [30, 675, 925]) {
    line(c, "#37628b", 9, x, 138, x, 411);
    local(c, x, 138, 0.82, s.time * 0.8);
    for (let j = 0; j < 3; j++) {
      c.rotate(2.094);
      poly(c, "#eefcff", -6, 2, 0, -95, 7, -26, 4, 3);
    }
    circle(c, "#224166", 0, 0, 7);
    c.restore();
  }
  line(c, "#173552", 4, 0, 491, 526, 422, 1000, 312);
  for (let j = 0; j < 3; j++) {
    const x = (1000 + 362 * j - s.time * 40) % 1100,
      y = x < 526 ? 491 - x * 0.13 : 422 - (x - 526) * 0.232;
    line(c, "#15273d", 6, x, y, x, y + 35);
    rect(c, "#24819d", x - 32, y + 29, 64, 44);
    rect(c, "#11263b", x - 27, y + 33, 54, 20);
  }
  for (const p of s.pack) {
    const { x, y } = p;
    poly(c, "#20334f", x - 174, 650, x - 67, y + 50, x + 60, y + 43, x + 120, 650);
    poly(c, "#526783", x + 8, 650, x - 59, y + 50, x + 10, y + 46, x + 61, 650);
    poly(
      c,
      "#d6ebf8",
      x - 91,
      y + 94,
      x - 70,
      y + 43,
      x + 60,
      y + 36,
      x + 69,
      y + 110,
      x + 42,
      y + 60,
      x - 11,
      y + 107,
      x - 36,
      y + 75,
    );
    local(c, x, y);
    rect(c, "#132742", -39, 0, 78, 52);
    poly(c, "#fc624f", -34, -5, -29, -26, 17, -31, 33, -19, 36, 13, -31, 12);
    rect(c, "#2b1937", -27, -16, 55, 17);
    line(c, "#ffeda6", 5, -19, -9, 17, -9);
    for (const r of [21, 13, 7]) circle(c, r === 21 ? "#7998aa" : r === 13 ? "#10152f" : "#ff4932", 12, 8, r);
    glow(c, "#ff531e", 12, 8, 25);
    c.restore();
    halo(c, p, 56, p.t / p.cycle, "#ffb732");
    if (p.dx !== undefined && !s.smoke)
      line(c, locked(s, p) ? "#fa2b36" : "#7affa7", 4, x, y, 500 + p.dx * 210, 506 + p.dy * 76);
  }
  line(c, "#112541", 13, 280, 506 + 76 * s.py, 720, 506 + 76 * s.py);
  circle(c, "#95f6ff", 500 + s.px * 210, 506 + 76 * s.py, 13);
  for (let j = 0; j < 105; j++) {
    const x = (noise(j) * 1060 + s.time * 35) % 1060;
    rect(c, "#ffffffa8", x, (noise(j + 26) * 650 + s.time * 58) % 650, 2, 5);
  }
  if (s.smoke) for (let j = 0; j < 17; j++) glow(c, "#f4faff66", j * 71, 501 + 47 * sin(j + s.time), 121);
  weapon(c, s, i, meta.tone, "scope", s.focus);
  const a = aim(i);
  if (i.fire) {
    local(c, a.x, a.y);
    circle(c, "#082340aa", 0, 0, 101, 12);
    for (let j = 0; j < 24; j++) {
      c.rotate(Math.PI / 12);
      line(c, "#101d3b", 2, 80, 0, 91, 0);
    }
    c.restore();
    halo(c, a, 60, s.focus, "#68ffff");
  }
  effects(c, s, i, meta.tone);
}
