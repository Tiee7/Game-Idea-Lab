import {
  actor,
  frame,
  line,
  poly,
  rect,
  shadow,
  ice,
  gold,
  hot,
  oval,
  pair,
  light,
  sky,
  mist,
  frac,
  health,
  thrust,
  sight,
  clamp,
  noise,
  label,
} from "../chase-kit/ink.js";
import { init, tick, move, shoot, hit, hurt, burst, shot, finish, trail } from "../chase-kit/battle.js";
export const meta = {
  title: "霓虹飞轮",
  tone: "#7df0ff",
  mode: "武装竞速",
  genre: "race",
  aim: "auto",
  move: "压弯",
  skill: "超频",
  pitch: "在雨夜高架紧跟对手攒尾流，再超频冲线。击退落雷的前车，还是留住它为自己挡风？",
  objective: "让对手打滑两次并在高架赛道率先冲线",
  controls: "左右压车，按住射击使前车打滑。跟入青色尾流可充能，攒满后开启超频。",
  tip: "被你打滑的车辆无法提供尾流。等青条满了再开火，冲刺到下一辆车身后。",
  world: "紫红落日和霓虹楼群掠过，三辆竞速机车在高架桥留下尾流光带。",
  risk: "先射击能防止对手拉开距离，在尾流区克制射击则更快攒满冲刺。冲刺中可追下一辆。",
};
function stats(s) {
  const place = 1 + s.pack.filter((r) => r.d > s.d).length;
  s.progress = "第 " + place + " 名 · " + Math.ceil(Math.max(0, 1800 - s.d)) + "米";
  s.meter = "击退 " + Math.min(s.stuns, 2) + " / 2";
  s.hint = s.trap
    ? "红雷 · 让开危险车道"
    : s.boost
      ? "超频推进"
      : s.ready === 1
        ? "超频就绪 · 加速超车"
        : s.draft
          ? "已跟车 · 停火蓄能"
          : "对准前车吸入尾流";
}
function path(n, t) {
  return 500 + (n - 1) * 222 + 105 * Math.sin(t * 0.88 + n * 3.85);
}
export function create() {
  const s = {
    ...init(44),
    d: 0,
    stuns: 0,
    trap: null,
    cool: 2.6,
    ready: 0.18,
    draft: true,
    pack: [0, 1, 2].map((n) => ({
      n,
      d: 26 + n * 46,
      x: path(n, 0),
      stun: 0,
      hp: 6,
    })),
  };
  stats(s);
  return s;
}
const projected = (x, gap) => 500 + (x - 500) * clamp(1 - gap / 230, 0.32, 1.2);
const roadY = (gap) => 470 - 1.93 * gap;
export function step(s, i, dt) {
  if (s.state !== "play") return;
  tick(s, dt);
  move(s, i, dt, 577, 8, 148);
  s.draft = false;
  if (i.skill && s.ready === 1) {
    s.boost = 2.35;
    s.fx = "skill";
    s.ready = 0;
  }
  s.d += (s.boost ? 99 : 57) * dt;
  for (const r of s.pack) {
    r.stun = Math.max(0, r.stun - dt);
    r.d += dt * (r.stun ? 25 : 60 + r.n + (r.d < s.d ? 3 : 0));
    r.x = path(r.n, s.t);
    const gap = r.d - s.d;
    if (!r.stun && gap > 0 && gap < 110 && Math.abs(r.x - s.x) < 108) s.draft = true;
  }
  if ((s.cool -= dt) <= 0) {
    const source = s.pack.find((r) => r.d > s.d && !r.stun);
    if (source) {
      s.trap = { x: s.x, source: source.n, t: 1 };
      s.cool = 2.9;
    }
  }
  if (s.trap) {
    const m = s.trap;
    m.t -= dt;
    if (s.pack[m.source].stun) s.trap = null;
    else if (m.t <= 0) {
      if (Math.abs(m.x - s.x) < 101) hurt(s);
      s.trap = null;
    }
  }
  if (!s.boost) s.ready = Math.min(1, s.ready + dt * (s.draft ? 0.56 : 0.042));
  if (shoot(s, i, 0.155)) {
    const target = s.pack
      .filter((r) => !r.stun && Math.abs(r.x - s.x) < 98 && r.d > s.d && r.d - s.d < 147)
      .sort((a, b) => a.d - b.d)[0];
    const gap = target ? target.d - s.d : 140;
    const x = projected(s.x, gap),
      y = roadY(gap) - 30;
    shot(s, s.x, s.y - 18, x, y, "#fd58fc");
    if (target) {
      target.hp--;
      s.score += 5;
      burst(s, x, y, 0.45);
      s.fx = "hit";
      if (target.hp <= 0) {
        s.stuns++;
        target.hp = 6;
        target.stun = 1.54;
        s.score += 32;
        s.fx = "kill";
        burst(s, x, y, 1.45);
      }
    }
  }
  const lead = Math.max(...s.pack.map((r) => r.d));
  if (lead >= 1800 || s.d >= 1800) s.time = 0;
  finish(
    s,
    s.stuns >= 2 && s.d >= 1800 && s.d >= lead,
    "率先冲线！整座高架都是你的。",
    !s.hp
      ? "机车停摆。红雷落下时变道或击退落雷的前车。"
      : s.stuns < 2
        ? "必须射击前车，累计造成两次打滑。"
        : "被抢先冲线。紧跟最近的对手，攒满超频再开火。",
  );
  stats(s);
}
function bike(c, color, t, boost) {
  oval(c, "#080a24bc", 0, 28, 68, 18);
  pair(c, () => {
    poly(c, shadow, 0, 22, 28, 22, 50, -26, 57, -59, 18, -61);
    poly(c, color, 18, 11, 37, -7, 51, -42, 34, -35);
    line(c, "#060b22", 14, 21, -51, 44, -48, 58, -62);
    line(c, color, 5, 24, -56, 45, -51, 57, -61);
    thrust(c, 38, -4, boost ? 95 + Math.sin(t * 53) * 18 : 25, color);
  });
  oval(c, "#09081c", 0, -6, 23, 48);
  oval(c, "#292644", 0, -3, 14, 39);
  rect(c, color, -4, -23, 8, 58);
  poly(c, "#10152a", -33, -55, -14, -85, 14, -85, 33, -55, 16, -17, -16, -17);
  oval(c, color, 0, -84, 24);
  oval(c, shadow, 0, -83, 19);
  rect(c, color, -11, -77, 22, 4);
  line(c, color, 6, -19, -57, 0, -43, 19, -57);
  rect(c, hot, -23, -28, 46, 9);
  light(c, hot, 0, -23, 27);
}
export function draw(c, s, w, h, i) {
  frame(c, w, h);
  sky(c, "#220e56", "#f750ab", 211);
  actor(c, 500, 130, 1, 0, () => {
    oval(c, mist(c, -111, 87, "#fff89c", "#ff5389"), 0, 0, 114);
    for (let j = 0; j < 7; j++) rect(c, "#d33b98", -113, j * 14, 226, 2 + j);
  });
  for (let j = 0; j < 46; j++) {
    const x = ((j * 77) % 1070) - 70,
      y = 168 - (noise(j) * 180 * Math.abs(x - 500)) / 500;
    rect(c, "#232052", x, y, 72, 198 - y);
    rect(c, "#492263", x + 54, y, 18, 198 - y);
    for (let k = 0; k < 8; k++) rect(c, k % 3 ? "#9e3fa8" : "#42d2cc", x + 8, y + 11 + k * 16, 28, 3);
  }
  rect(c, mist(c, 172, 600, "#6c266e", "#0b112a"), 0, 173, 1000, 427);
  for (const side of [-1, 1]) {
    line(c, "#321937", 35, 500 + side * 91, 190, 500 + side * 738, 496);
    line(c, "#fe69df", 6, 500 + side * 91, 180, 500 + side * 738, 491);
    for (let j = 0; j < 7; j++)
      line(c, j === 6 ? ice : "#984087", j === 6 ? 6 : 1, 500 + side * 14 * j, 173, 500 + side * 160 * j, 600);
    for (let j = 0; j < 16; j++) {
      const a = frac(j / 16 + s.d / 260) ** 2,
        x = 500 + side * (98 + 822 * a),
        y = 175 + 391 * a;
      line(c, "#150e31", 5 + 21 * a, x, y, x, y - 157 * a - 36);
      line(c, ice, 3 + 9 * a, x, y - 16, x, y - 157 * a - 32);
      line(c, "#33ffff6e", 3, x - side * 41, y + 8, x + side * 68 * a, y + 14 + 109 * a);
    }
  }
  if (!i.reduced)
    for (let j = 0; j < 112; j++) {
      const x = noise(173 + j) * 1060,
        y = frac(noise(j) + s.t * 1.23) * 625;
      line(c, "#c9ddff4d", 1, x, y, x - 3, y + 14);
    }
  const distance = 1800 - s.d;
  if (distance < 141) {
    const y = roadY(distance),
      unit = 14 + 26 * (1 - distance / 141);
    for (let j = -20; j < 20; j++)
      for (let k = 0; k < 2; k++) {
        rect(
          c,
          (j + k) % 2 ? "#eae2fc" : "#121328",
          500 + j * unit,
          y + k * unit * 0.37,
          unit + 0.5,
          unit * 0.39,
        );
      }
  }
  for (const r of [...s.pack].sort((a, b) => b.d - a.d)) {
    const gap = Math.min(150, r.d - s.d),
      x = projected(r.x, gap),
      y = roadY(gap);
    if (gap < -49) continue;
    const z = clamp(1 - gap / 217, 0.36, 1);
    if (!r.stun && gap > 0 && gap < 110) {
      poly(c, "#1fffff43", x - 37 * z, y, x + 37 * z, y, r.x + 108, 480, r.x - 108, 480);
    }
    actor(c, x, y, z, r.stun ? 0.44 : Math.sin(s.t * 0.88 + r.n) * 0.12, () =>
      bike(c, [gold, "#ff4d8d", "#ff7444"][r.n], s.t, false),
    );
    if (r.stun) label(c, "打滑", x, y - 100, gold);
    else health(c, x, y - 120 * z, r.hp / 6, hot, 70);
  }
  if (s.trap) {
    const m = s.trap,
      x = projected(m.x, 125 * m.t),
      y = roadY(120 * m.t);
    line(c, "#fa353aa1", 52, x, y, m.x, 512);
    line(c, hot, 6, x, y, m.x, 512);
    actor(c, x, y, 1, 0, () => {
      oval(c, shadow, 0, 0, 32, 16);
      oval(c, hot, 0, -6, 27, 13);
      light(c, hot, 0, -9, 31);
    });
  }
  sight(c, projected(s.x, 85), roadY(85) - 36, s.draft);
  actor(c, s.x, s.y + 19, 1.24, -s.v * 0.00055, () => bike(c, ice, s.t, s.boost));
  trail(c, s);
}
