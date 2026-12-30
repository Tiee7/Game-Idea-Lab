import {
  base,
  burst,
  cap,
  circle,
  cos,
  effects,
  field,
  finish,
  floor,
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
  rect,
  shoot,
  sin,
  sky,
  tick,
  weapon,
} from "../sight-kit/foundry.js";
export const meta = {
  title: "飞轨拦截",
  tone: "#8dfafa",
  mode: "列车追击",
  genre: "driving",
  aim: "direct",
  move: "驾驶",
  skill: "甩钩",
  pitch: "在峡谷高速列车上用激光割断拖钩。是斩断绳索保住速度，还是拆掉飞行器永绝后患？",
  objective: "保护列车，穿过一千米封锁线抵达隧道",
  controls: "前推提速，左右换轨，持续照射机体或亮黄钩头。甩钩全解，但会损失速度。",
  tip: "拖钩落在所在轨道就会挂车。换轨可避开落钩，速度过低时车体持续受损。",
  world: "高速穿过赭红砂岩峡谷，悬浮列车在三条钢轨上疾驰，捕猎旋翼机从两侧迫近。",
  risk: "割钩快却不能消灭追兵。拖拽会导致失速，判断何时牺牲当前速度解开所有拖钩。",
};
function raider(s) {
  const j = s.serial++;
  s.pack.push({
    x: 135 + ((j * 371) % 746),
    y: 93 + ((j * 89) % 193),
    hp: 1.05,
    seed: j,
    t: j === 0 ? 1.1 : 0,
    hook: false,
  });
}
export function create() {
  const s = { ...base(100, "前方 1000米", "时速 144"), pack: [], next: 1.2, serial: 0, vel: 40, dist: 0 };
  raider(s);
  raider(s);
  return s;
}
const lane = (s) => 500 + Math.round(s.px) * 240;
function cut(p) {
  p.t = -1.1;
  p.hook = false;
  p.tx = null;
}
export function step(s, i, d) {
  if (s.state !== "play") return;
  const a = tick(s, i, d, 6);
  if (s.time > s.next) {
    s.next += max(0.95, 1.8 - s.time * 0.033);
    if (s.pack.length < 7) raider(s);
  }
  let drag = 0;
  for (const p of s.pack) {
    p.t += d;
    p.x = 500 + 367 * sin(s.time * 0.85 + p.seed * 3.84 - 0.25);
    p.y = 111 + 65 * (cos(s.time * 1.38 + p.seed * 1.6) + 1) + (p.seed % 2) * 52;
    if (p.t > 1.42 && p.tx == null) p.tx = lane(s);
    if (p.t > 2.5 && !p.hook) {
      if (p.tx !== lane(s)) {
        cut(p);
        continue;
      }
      p.hook = true;
      p.heat = 0.25;
    }
    if (a.special && p.hook) {
      burst(s, p.tip, meta.tone);
      cut(p);
      continue;
    }
    p.tip = { x: p.x * 0.55 + lane(s) * 0.45, y: 364 + sin(s.time * 4 + p.seed) * 21 };
    if (i.fire) {
      if (p.hook && near(a, p.tip, 64)) {
        p.heat -= d;
        if (p.heat <= 0) {
          hit(s, 30);
          burst(s, p.tip);
          cut(p);
        }
      } else if (near(a, p, 79)) {
        p.hp -= d;
        if (p.hp <= 0) {
          hit(s, 110);
          burst(s, p);
        }
      }
    }
    if (p.hook && p.hp > 0) drag++;
  }
  s.pack = s.pack.filter((p) => p.hp > 0);
  if (i.fire && !s.cd) shoot(s, 0.26);
  if (a.special) s.vel = max(10, s.vel - 26);
  const target = cap(40 - 16 * s.py - drag * 21, 0, 56);
  s.vel += (target - s.vel) * d * 1.35;
  s.dist += d * s.vel;
  if (s.vel < 23 && drag && !s.hurt) hurt(s, 7);
  s.meter = "时速 " + Math.round(s.vel * 3.6);
  s.progress = "前方 " + max(0, Math.ceil(1000 - s.dist)) + "米";
  s.hint = drag ? "挂钩 " + drag + " 条，瞄准黄色钩头" : "横移躲钩，向前加速";
  if (!s.hp) finish(s, false, "列车被拖停，注意先松钩再提速。");
  else if (s.dist >= 1000) {
    s.score += floor(s.hp * 6);
    finish(s, true, "列车冲入隧道，追击终止。");
  }
}
export function draw(c, s, w, h, i) {
  field(c, w, h);
  sky(c, "#3057a7", "#76d8e7", "#ffde92", "#ef8655", "#422541");
  local(c, 634, 173);
  circle(c, "#fff8c0", 0, 0, 82);
  c.restore();
  peaks(c, 366, 165, 52, "#bf5760", "#f7a45b");
  for (const side of [-1, 1])
    for (let j = 8; j >= 0; j--) {
      const z = 1 / (1 + j - ((s.dist / 61) % 1)),
        x = 500 + side * (145 + 330 * z);
      const y = 264 - 260 * z * noise(j + 5),
        b = 331 + 146 * z;
      poly(c, "#974459", x, y, x + side * (32 + 170 * z), y - 37 * z, x + side * 254 * z, b, x - 41 * side * z, b);
      poly(
        c,
        "#ef8053",
        x,
        y,
        x + side * 48 * z,
        y - 10 * z,
        x + side * 69 * z,
        y + 65 * z,
        x + side * 21 * z,
        b,
        x - 41 * side * z,
        b,
      );
      line(c, "#6a334a", 9, x, y + 62 * z, x + side * 97 * z, y + 51 * z);
    }
  poly(c, "#482f43", 362, 314, 638, 314, 1100, 650, -100, 650);
  for (let j = 0; j < 19; j++) {
    const z = ((j + ((s.dist / 6) % 1)) / 19) ** 2,
      y = 314 + 361 * z,
      dx = 143 + 559 * z;
    line(c, "#82504f", 2 + 17 * z, 500 - dx, y, 500 + dx, y);
  }
  for (const j of [-1, 0, 1])
    for (const d of [-1, 1]) {
      const x = 500 + j * 334 + 77 * d;
      poly(c, "#cbddda", 500 + j * 68 + 19 * d, 314, x - 12, 650, x + 12, 650);
    }
  for (const p of s.pack) {
    if (p.tx != null)
      line(
        c,
        p.hook ? "#ffaf2d" : "#ff6447",
        p.hook ? 7 : 3,
        p.x,
        p.y,
        p.hook ? p.tip.x : p.tx,
        p.hook ? p.tip.y : 549,
        p.hook ? lane(s) : p.tx,
        554,
      );
    if (p.hook) {
      local(c, p.tip.x, p.tip.y);
      circle(c, "#683330", 0, 0, 31);
      circle(c, "#fff36e", 0, 0, 22, 10);
      c.restore();
    }
    local(c, p.x, p.y, 1, sin(s.time * 0.85 + p.seed * 3.84) * 0.25);
    for (const b of [-1, 1]) {
      line(c, "#202d46", 12, 0, 2, 58 * b, -11);
      rect(c, "#1e344e", 49 * b, -31, 17 * b, 37);
      const spin = 32 * cos(s.time * 31);
      line(c, "#f6ffff", 4, 57 * b - spin, -31, 57 * b + spin, -31);
    }
    poly(c, "#172742", -41, -3, -24, -23, 28, -23, 41, -6, 13, 29, -21, 29);
    poly(c, "#ff4943", -35, -6, 0, -13, 37, -6, 27, 8, -28, 8);
    circle(c, "#fff6ba", 0, 1, 11);
    c.restore();
    halo(c, p, 45, p.hp / 1.05, meta.tone);
  }
  const x = lane(s);
  poly(c, "#152c43", x - 238, 650, x - 109, 486, x + 109, 486, x + 238, 650);
  line(c, meta.tone, 9, x - 113, 488, x + 113, 488);
  if (i.fire)
    for (const d of [-1, 1]) {
      const a = 1000 * (i.ax ?? 0.5),
        b = 650 * (i.ay ?? 0.46);
      line(c, "#64fffa88", 12, 500 + 180 * d, 503, a, b);
      line(c, "#e7ffff", 3, 500 + 180 * d, 503, a, b);
    }
  weapon(c, s, i, meta.tone, "laser", s.vel / 56);
  effects(c, s, i, meta.tone);
}
