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
  sight,
  clamp,
  noise,
  hills,
  ring,
} from "../chase-kit/ink.js";
import {
  init,
  tick,
  move,
  shoot,
  activate,
  hurt,
  burst,
  shot,
  finish,
  trail,
  hit,
  aim,
} from "../chase-kit/battle.js";
export const meta = {
  title: "雾泽空骑",
  tone: "#b1f590",
  mode: "低空营救",
  genre: "vehicle",
  aim: "direct",
  move: "横飞",
  skill: "诱饵",
  pitch: "在沼泽火网中悬停拉起落水机师。用诱饵骗过追踪弹，或先扫掉两侧的导弹塔再下绳。",
  objective: "飞越七个救援点，至少救回五名机师",
  controls: "左右飞行并拖动扫射炮塔，悬停在绿环上方自动营救。诱饵能引爆飞行中的追踪弹。",
  tip: "机下绳索变绿就松开方向。离开后救援进度会回退，来弹快到时再投诱饵。",
  world: "墨绿沼泽里浮着苔藓和芦苇，红白双旋翼救援机沿夕阳的倒影低飞。",
  risk: "稳住机身才能吊起机师。抢时间下绳会暴露在炮火下，先灭掉导弹塔则会损失一段救援时间。",
};
const zones = [500, 223, 715, 362, 756, 234, 545];
function area(s) {
  s.zone = zones[s.n];
  s.lift = 0;
  s.left = 7.3;
  s.boarded = false;
  s.towers = [0, 1].map((j) => ({
    x: 244 + j * 512 + 96 * Math.sin(s.n * 5 + j),
    y: 215 + j * 27,
    next: 0.77 + j * 1.08,
    hp: 9,
  }));
}
function stats(s) {
  s.progress = "获救 " + s.safe + " / 5";
  s.meter = "第 " + (s.n + 1) + " 站 · " + Math.ceil(s.left) + " 秒";
  s.hint = s.boarded
    ? "已登机 · 飞往下一站"
    : s.missiles.some((b) => b.p > 0.72)
      ? "导弹接近 · 投放诱饵"
      : s.lift > 0
        ? "稳住吊索 · 继续悬停"
        : "移动到绿环上方 · 松开方向";
}
export function create() {
  const s = { ...init(60, 7), n: 0, safe: 0, missiles: [], y: 365 };
  area(s);
  stats(s);
  return s;
}
function target(s, i) {
  const b = s.towers.find((t) => Math.abs(s.x - t.x) < 151);
  return aim(i, b?.x ?? s.x, b?.y ?? 220);
}
export function step(s, i, dt) {
  if (s.state !== "play") return;
  tick(s, dt);
  move(s, i, dt, 448, 12, 131);
  if (activate(s, i, dt, 4, 0.9)) {
    for (const m of s.missiles) burst(s, m.x, m.y, 1.25, gold);
    s.missiles = [];
  }
  for (const b of s.towers)
    if ((b.next -= dt) <= 0) {
      b.next = 2.45;
      if (!s.boost) s.missiles.push({ x: b.x, y: b.y, p: 0, x0: b.x, y0: b.y, to: s.x });
    }
  const [x, y] = target(s, i);
  if (shoot(s, i, 0.114)) {
    shot(s, s.x, s.y + 15, x, y);
    const tower = s.towers.find((b) => Math.abs(b.x - x) < 93 && Math.abs(b.y - 25 - y) < 78);
    if (tower) hit(s, tower);
    else burst(s, x, y, 0.39);
  }
  s.towers = s.towers.filter((t) => t.hp > 0);
  for (const m of s.missiles) {
    m.p += dt * 0.716;
    if (m.p < 0.6) m.to = s.x;
    m.x = m.x0 + (m.to - m.x0) * m.p;
    m.y = m.y0 + (s.y - m.y0) * m.p - 141 * Math.sin(m.p * Math.PI);
    if (m.p >= 1 && Math.abs(m.x - s.x) < 107) hurt(s);
  }
  s.missiles = s.missiles.filter((m) => m.p < 1);
  if (!s.boarded) {
    s.lift = clamp(s.lift + dt * (Math.abs(s.x - s.zone) < 103 && Math.abs(s.v) < 95 ? 0.49 : -0.34), 0, 1);
    if (s.lift === 1) {
      s.safe++;
      s.boarded = true;
      s.score += 200;
      s.left = 0.96;
      s.fx = "kill";
      burst(s, s.x, s.y, 1.1, ice);
    }
  }
  if ((s.left -= dt) <= 0) {
    if (++s.n >= 7 || 7 - s.n + s.safe < 5) s.time = 0;
    else area(s);
  }
  finish(
    s,
    s.safe >= 5,
    "五人都上来了，安全返航！",
    s.hp
      ? "剩下的救援点不够了。先稳住机身，悬停时也能射击。"
      : "旋翼受损。用诱饵打断追踪弹，左右急转也能避弹。",
  );
  stats(s);
}
function heli(c, s) {
  pair(c, () => {
    poly(c, shadow, 16, -28, 142, -18, 142, 0, 19, 13);
    poly(c, "#dddcc7", 35, -22, 131, -13, 97, 1, 44, -5);
    rect(c, shadow, 97, -54, 19, 51);
    oval(c, "#bd362a", 106, -14, 21, 36);
    rect(c, "#dddcc7", 91, -36, 30, 13);
    oval(c, "#081c25a1", 106, -51, 69, 8);
    line(c, shadow, 4, 106 - 71 * Math.sin(s.t * 53), -57, 106 + 71 * Math.sin(s.t * 53), -46);
    line(c, shadow, 8, 19, 33, 36, 59, 66, 57);
  });
  oval(c, "#183131", 0, -9, 57, 70);
  oval(c, "#e14c2c", 0, -13, 52, 65);
  rect(c, "#fffce2", -48, -34, 96, 21);
  oval(c, "#214352", 0, -33, 34, 30);
  oval(c, "#548693", 3, -43, 28, 16);
  poly(c, "#f0e9c0", -19, 24, -9, -11, 0, -93, 12, -26, 19, 24);
  line(c, shadow, 6, -24, -67, 22, -67);
  oval(c, gold, 0, -69, 7);
  if (s.boost)
    pair(c, () => {
      for (let j = 0; j < 6; j++) {
        const d = 1 - s.boost + 0.11 * j;
        line(c, "#ffea75", 4, 68 + 96 * d, 66 * d, 82 + 128 * d, 106 * d * d);
        light(c, "#ff9b28", 82 + 128 * d, 106 * d * d, 24);
      }
    });
}
export function draw(c, s, w, h, i) {
  frame(c, w, h);
  sky(c, "#7e5985", "#ffb866", 161);
  actor(c, 547, 105, 1, 0, () => oval(c, "#ffefa2", 0, 0, 64));
  hills(c, 13, 170, 21, "#826156");
  rect(c, mist(c, 152, 600, "#bd9050", "#174e55"), 0, 152, 1000, 448);
  for (let j = 0; j < 93; j++) {
    const x = 522 + 130 * (noise(j * 26) - 0.5),
      y = 155 + noise(j + 27) * 311;
    rect(c, "#ffd6719e", x, y, 29 + noise(j) * 82, 2);
  }
  for (const k of [-1, 1]) {
    for (let j = 0; j < 28; j++) {
      const z = frac(j / 28 + s.t * 0.063) ** 2,
        x = 500 + k * (138 + noise(j) * 189 + 504 * z),
        y = 165 + z * 473;
      actor(c, x, y, 0.24 + z * 0.95, 0, () => {
        oval(c, "#234436", 0, 0, 99, 19);
        line(c, "#32263a", 21, -23, 2, 12, -82, -25, -208, 16, -289);
        for (let a = 0; a < 10; a++)
          oval(c, a % 2 ? "#265439" : "#19433e", noise(a) * 190 - 96, -238 + noise(j + a) * 121, 62, 54);
      });
    }
  }
  for (let j = 0; j < 41; j++)
    oval(c, "#448459", 1000 * noise(j * 14), 337 + frac(noise(j) + s.t * 0.089) * 278, 19 + noise(j) * 17, 6);
  for (const b of s.towers) {
    actor(c, b.x, b.y, 0.82, 0, () => {
      oval(c, shadow, 0, 5, 79, 18);
      rect(c, b.lit > s.t ? "#fff" : "#66474a", -27, -63, 54, 67);
      for (let k = 0; k < 3; k++) line(c, "#312432", 7, -27, -k * 22, 26, -k * 22 - 19);
      rect(c, shadow, -47, -83, 94, 33);
      rect(c, hot, -30, -77, 60, 14);
      if (b.next < 0.8) light(c, hot, 0, -67, 49);
    });
    health(c, b.x, b.y - 84, b.hp / 9);
  }
  const y = 497;
  if (!s.boarded) {
    actor(c, s.zone, y, 1, 0, () => {
      oval(c, "#59ffac5f", 0, 0, 94, 32);
      ring(c, "#95ff74", 0, 0, 53, 6);
      ring(c, gold, 0, 0, 60, 10, s.lift);
      oval(c, "#ee602d", 0, 3, 34, 21);
      oval(c, "#093144", 0, 2, 25, 13);
    });
    const near = Math.abs(s.zone - s.x) < 103;
    if (near || s.lift > 0) line(c, near ? ice : gold, 4, s.x, s.y, s.zone, y - 93 * s.lift);
    actor(c, s.zone, y - 93 * s.lift, 1, 0, () => {
      oval(c, "#202431", 0, -17, 15, 22);
      oval(c, "#ffac59", 0, -40, 13);
      rect(c, "#0d4754", -12, -43, 24, 6);
      line(c, gold, 6, -24, -32, -3, -20, 24, -36);
    });
  }
  for (const m of s.missiles) {
    line(c, hot, 4, m.x0, m.y0, m.x, m.y);
    oval(c, hot, m.x, m.y, 14);
    light(c, gold, m.x, m.y, 21);
  }
  actor(c, s.x, s.y + Math.sin(s.t * 4) * 5, 0.91, s.v * 0.00043, () => heli(c, s));
  sight(c, ...target(s, i));
  trail(c, s);
}
