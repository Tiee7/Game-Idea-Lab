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
  sky,
  clouds,
  hills,
  mist,
  noise,
  frac,
  health,
  thrust,
  sight,
  ring,
} from "../chase-kit/ink.js";
import { init, tick, move, shoot, hit, hurt, burst, shot, finish, trail, aim } from "../chase-kit/battle.js";
export const meta = {
  title: "珊瑚猎雷",
  tone: "#39ffdf",
  mode: "舰队反击",
  genre: "vehicle",
  aim: "direct",
  move: "掌舵",
  skill: "反雷",
  pitch: "驾驶水翼艇冲进舰队。迎着鱼雷开启脉冲，反送一枚重雷，或侧滑远离交叉火网。",
  objective: "在潮汐封锁前击沉海峡里的三艘战舰",
  controls: "左右掌舵，拖动开炮。鱼雷接近时按反雷，脉冲能把鱼雷弹回敌舰。",
  tip: "白色尾迹指向来雷，亮起金圈时最适合反击。反雷充能期间走位避开下一波。",
  world: "绿松石浅海中的断崖和灯塔，白色水翼艇身后涌出两股浪花。",
  risk: "反雷不消耗弹药但有冷却，故意撞向密集鱼雷能一次打回多发，也可能挨炸。",
};
function stats(s) {
  s.progress = "沉舰 " + (3 - s.boats.length) + " / 3";
  s.meter = "反雷 " + s.returns + " · " + Math.ceil(s.time) + "秒";
  s.hint = s.boost
    ? "脉冲生效 · 冲向鱼雷"
    : s.torp.some((m) => m.p > 0.72)
      ? "来雷接近 · 闪避或反击"
      : "瞄准炮塔 · 直接开火";
}
export function create() {
  const s = {
    ...init(49, 6),
    torp: [],
    returns: 0,
    boats: [0, 1, 2].map((n) => ({
      n,
      x: 210 + n * 290 + Math.sin(n * 2) * 91,
      y: n === 1 ? 211 : 247,
      hp: 54,
      next: n === 1 ? 0.65 : 1.5 + n * 0.4,
    })),
  };
  stats(s);
  return s;
}
const target = (s, i) => aim(i, s.x, 224);
export function step(s, i, dt) {
  if (s.state !== "play") return;
  tick(s, dt);
  move(s, i, dt, 545, 6, 105);
  s.ready = Math.min(1, s.ready + dt * 0.36);
  if (s.ready === 1 && i.skill) {
    s.boost = 0.64;
    s.ready = 0;
    s.fx = "skill";
  }
  for (const b of s.boats) {
    b.x = 210 + b.n * 290 + Math.sin(s.t * 1.1 + b.n * 2) * 91;
    if ((b.next -= dt) <= 0) {
      b.next = 1.45 + 0.77 * s.boats.length;
      s.torp.push({ x: b.x, y: b.y, ox: b.x, oy: b.y, to: s.x, p: 0, source: b.n });
    }
  }
  const [x, y] = target(s, i);
  if (shoot(s, i, 0.124)) {
    const b = s.boats.find((b) => Math.abs(b.x - x) < 108 && Math.abs(b.y - 27 - y) < 76);
    shot(s, s.x, s.y - 38, x, y, ice);
    if (b) hit(s, b);
    else burst(s, x, y, 0.4, ice);
  }
  for (const m of s.torp) {
    m.p += dt * 0.705;
    const b = s.boats.find((v) => v.n === m.source) || s.boats[0];
    m.x = m.ox + ((m.reverse ? b.x : m.to) - m.ox) * m.p;
    m.y = m.oy + ((m.reverse ? b.y : s.y) - m.oy) * m.p;
    if (!m.reverse && Math.abs(m.x - s.x) < 148 && m.p > 0.66 && s.boost) {
      m.reverse = true;
      m.ox = m.x;
      m.oy = m.y;
      m.p = 0;
      s.returns++;
      burst(s, m.x, m.y, 1.2, ice);
      s.fx = "skill";
    }
    if (m.p >= 1) {
      if (m.reverse) hit(s, b, 19);
      else if (Math.abs(m.x - s.x) < 92) hurt(s);
      else burst(s, m.x, m.y, 0.54, ice);
    }
  }
  s.torp = s.torp.filter((m) => m.p < 1);
  s.boats = s.boats.filter((b) => b.hp > 0);
  finish(
    s,
    !s.boats.length,
    "海峡封锁解除了！",
    s.hp ? "涨潮封锁入口。反雷能大量削减舰体耐久。" : "船底破裂。鱼雷进入金圈，再开脉冲。",
  );
  stats(s);
}
function skiff(c, t) {
  for (const a of [-1, 1]) {
    poly(c, "#ebffffad", a * 22, 11, a * 40, 25, a * 121, 240, a * 30, 235);
    for (let j = 0; j < 19; j++) {
      const f = frac(t * 1.3 + noise(j));
      line(c, "#ffffff99", 4, a * (34 + 45 * f), 30 + 152 * f, a * (56 + 48 * f), 38 + 162 * f);
    }
  }
  pair(c, () => {
    poly(c, shadow, 0, -86, 32, -24, 87, 23, 81, 36, 25, 14, 23, 40, 0, 44);
    poly(c, "#effdff", 0, -81, 27, -25, 85, 20, 31, 1, 18, 30, 0, 33);
    poly(c, "#219fca", 3, -67, 16, -25, 35, 6, 11, 21);
    rect(c, shadow, 22, -43, 7, 49);
    oval(c, "#0d3a59", 18, 22, 9);
    thrust(c, 18, 26, 35 + 6 * Math.sin(t * 32));
  });
  oval(c, shadow, 0, -14, 17, 27);
  oval(c, "#2688ab", 0, -22, 13, 16);
  poly(c, gold, -11, -14, 0, -21, 11, -14, 0, -3);
}
function frigate(c, flash) {
  oval(c, "#06385d60", 0, 5, 121, 9);
  poly(c, shadow, -130, -26, 123, -26, 92, 7, -106, 7);
  poly(c, flash ? "#fff" : "#537283", -124, -30, 118, -30, 102, -11, -111, -4);
  rect(c, hot, -99, -3, 191, 8);
  rect(c, "#335064", -41, -73, 62, 46);
  rect(c, "#7795a4", -26, -73, 58, 46);
  rect(c, shadow, -39, -69, 71, 13);
  rect(c, gold, -3, -68, 31, 7);
  rect(c, shadow, -8, -119, 5, 48);
  poly(c, hot, -6, -119, 26, -111, -6, -101);
  rect(c, "#284a5a", -31, -88, 50, 7);
  for (const k of [-1, 1]) {
    rect(c, shadow, k * 69 - 11, -49, 27, 19);
    line(c, shadow, 7, k * 69, -43, k * 98, -59);
  }
}
export function draw(c, s, w, h, i) {
  frame(c, w, h);
  sky(c, "#239ed4", "#fff9cd", 194);
  clouds(c, s.t, -3);
  hills(c, 8, 182, 36, "#248995");
  for (const x of [26, 958]) {
    poly(c, "#14556c", x - 93, 211, x - 60, 72, x + 32, 92, x + 113, 219);
    poly(c, "#47963f", x - 62, 70, x - 18, 51, x + 38, 79, x + 56, 118, x, 93, x - 53, 109);
  }
  rect(c, "#fff4b8", 766, 98, 19, 62);
  rect(c, hot, 766, 119, 19, 21);
  rect(c, shadow, 761, 93, 30, 10);
  rect(c, mist(c, 191, 600, "#126895", "#2cd9c6"), 0, 191, 1000, 409);
  for (let j = 0; j < 205; j++) {
    const z = frac(noise(j) + s.t * 0.19) ** 2;
    rect(
      c,
      j % 3 ? "#bafff799" : "#126b9a61",
      500 + (noise(j * 17) - 0.5) * (1000 + 400 * z),
      191 + z * 411,
      6 + 55 * z,
      1 + z * 3,
    );
  }
  for (const b of s.boats) {
    actor(c, b.x, b.y + Math.sin(b.n * 2 + s.t * 2) * 4, b.n === 1 ? 0.67 : 0.8, Math.sin(s.t) * 0.03, () =>
      frigate(c, b.lit > s.t),
    );
    health(c, b.x, b.y - 95, b.hp / 54);
  }
  for (const m of s.torp) {
    line(c, "#ffffffa6", 5, m.ox, m.oy, m.x, m.y);
    actor(c, m.x, m.y, 1, 0, () => {
      oval(c, shadow, 0, 0, 12, 17);
      oval(c, m.reverse ? ice : hot, 0, 0, 8, 14);
      if (!m.reverse && m.p > 0.66) ring(c, gold, 0, 0, 24, 4);
    });
  }
  actor(c, s.x, s.y + Math.sin(s.t * 6) * 3, 1.03, s.v * 0.00045, () => skiff(c, s.t));
  if (s.boost) {
    oval(c, "#b5fff752", s.x, s.y, 149, 85);
    ring(c, ice, s.x, s.y, 84, 6);
  }
  const [x, y] = target(s, i);
  sight(
    c,
    x,
    y,
    s.boats.some((b) => Math.abs(b.x - x) < 108 && Math.abs(b.y - 27 - y) < 76),
  );
  trail(c, s);
}
