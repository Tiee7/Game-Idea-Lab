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
  local,
  pair,
  light,
  sky,
  clouds,
  hills,
  mist,
  noise,
  frac,
  health,
  thrust,
  sight,
  clamp,
} from "../chase-kit/ink.js";
import {
  init,
  tick,
  move,
  activate,
  shoot,
  hit,
  hurt,
  burst,
  shot,
  finish,
  trail,
} from "../chase-kit/battle.js";

export const meta = {
  title: "赤沙劫车",
  tone: "#ffbc52",
  mode: "荒漠追缉",
  genre: "vehicle",
  aim: "auto",
  move: "转向",
  skill: "氮气",
  pitch: "咬住装甲油罐车的尾部开火。喷氮贴近后火力翻倍，飞雷也会更快砸向前挡。",
  objective: "在油罐车驶离峡谷前击穿它的装甲",
  controls: "左右追车，按住开火沿车头直射。喷氮两秒内伤害翻倍。",
  tip: "车尾红灯亮起就要撒雷。先偏开，再加速贴近打出短连射。",
  world: "朱红岩柱围绕黄沙公路，双排气管的蓝色越野车追击橙红油罐。",
  risk: "提早冲刺能打满输出，也会压缩躲雷时间。留到车尾的爆雷经过再贴近更安全。",
};
function hud(s) {
  s.progress = "装甲 " + Math.max(0, s.target.hp) + " / 105";
  s.meter = (s.boost ? "火力 ×2 · " : "撤离 ") + Math.ceil(s.time) + " 秒";
  s.hint = s.drop < 0.56 ? "尾灯报警 · 准备躲雷" : s.boost ? "抵近射击 · 伤害翻倍" : "车头对准油罐车开火";
}
export function create() {
  const s = { ...init(42), target: { hp: 105, x: 500, y: 240 }, mines: [], drop: 1.45, next: 0, km: 0 };
  hud(s);
  return s;
}
const aimX = (s) => 500 + (s.x - 500) * 0.67;
export function step(s, i, dt) {
  if (s.state !== "play") return;
  tick(s, dt);
  move(s, i, dt, 510, 7, 126);
  activate(s, i, dt, 5, 2);
  const b = s.target;
  s.km += dt * (s.boost ? 2.6 : 1.5);
  b.x = 500 + 204 * Math.sin(s.t * 0.98) * Math.cos(0.37 * s.t);
  b.y += (242 + (s.boost ? 63 : 22) - b.y) * dt * 4;
  if ((s.drop -= dt) <= 0) {
    s.mines.push({ x: 500 + (b.x - 500) / 0.67, t: 0 });
    if (++s.next % 3 === 0) s.mines.push({ x: clamp(s.x, 150, 850), t: -0.22 });
    s.drop = b.hp < 48 ? 1.18 : 1.6;
  }
  for (const m of s.mines) {
    m.t += dt * (s.boost ? 1.9 : 0.82);
    if (m.t >= 1 && Math.abs(m.x - s.x) < 98) hurt(s);
  }
  s.mines = s.mines.filter((m) => m.t < 1);
  if (shoot(s, i, 0.12)) {
    const x = aimX(s);
    shot(s, s.x - 27, s.y - 37, x, b.y, gold);
    shot(s, s.x + 27, s.y - 37, x, b.y, gold);
    if (Math.abs(x - b.x) < (s.boost ? 100 : 79)) hit(s, b, s.boost ? 2 : 1);
    else burst(s, x, b.y, 0.28);
  }
  finish(
    s,
    b.hp <= 0,
    "罐车熄火，峡谷拦截成功！",
    s.hp ? "油罐车已逃脱。追准后喷氮可加倍输出。" : "车轴被炸断。尾灯变红时提前偏出一车位。",
  );
  hud(s);
}
function rig(c, s) {
  oval(c, "#2d172274", 0, 13, 127, 24);
  pair(c, () => {
    rect(c, shadow, 49, -44, 45, 67);
    for (let j = 0; j < 7; j++) rect(c, "#3b3842", 51, j * 9 - 39, 42, 4);
    rect(c, "#595268", 91, -108, 11, 77);
    rect(c, "#fedfa8", 92, -106, 3, 75);
  });
  rect(c, shadow, -95, -64, 190, 72);
  rect(c, "#af3841", -90, -62, 180, 50);
  oval(c, "#563044", 0, -73, 87, 62);
  oval(c, "#d07753", 0, -77, 85, 59);
  oval(c, s.target.lit > s.t ? "#fff8da" : "#ff8939", 0, -77, 82, 55);
  oval(c, "#ac4140", 0, -72, 78, 49);
  oval(c, "#692637", 0, -66, 68, 43);
  pair(c, () => {
    line(c, "#dfa665", 7, 30, -126, 30, -20);
    rect(c, "#2d273d", 51, -36, 28, 17);
    rect(c, s.drop < 0.56 ? "#fff7b4" : hot, 54, -33, 22, 11);
    if (s.drop < 0.56) light(c, hot, 66, -27, 49);
    for (let j = 0; j < 4; j++) poly(c, gold, j * 23, 6, j * 23 + 9, 6, j * 23 + 19, -9, j * 23 + 10, -9);
  });
  poly(c, gold, 0, -98, 23, -74, 0, -50, -23, -74);
  line(c, shadow, 6, 0, -87, 0, -72);
  oval(c, shadow, 0, -65, 3);
}
function truck(c, s) {
  oval(c, "#241b2999", 0, 34, 126, 26);
  pair(c, () => {
    rect(c, "#16192c", 52, -42, 44, 88);
    for (let j = 0; j < 9; j++) rect(c, "#434258", 56, j * 9 - 36, 37, 5);
    poly(c, "#418ab1", 61, -59, 84, -57, 105, -25, 99, -12, 64, -14);
  });
  poly(c, shadow, -82, 21, -80, -41, -49, -85, 49, -85, 83, -41, 82, 21);
  poly(c, "#2cbcca", -73, -40, -45, -83, 45, -83, 78, -40, 75, 3, -73, 3);
  rect(c, "#173555", -48, -66, 96, 24);
  rect(c, "#3882a2", -42, -64, 84, 6);
  rect(c, "#115186", -74, -15, 148, 29);
  rect(c, "#ffb238", -13, -82, 26, 92);
  rect(c, "#212136", -52, -39, 104, 26);
  for (let j = 0; j < 5; j++) rect(c, "#7289a1", -43, -36 + j * 5, 86, 2);
  pair(c, () => {
    rect(c, "#15243a", 27, -94, 12, 56);
    rect(c, "#95b4c8", 30, -94, 5, 53);
    rect(c, hot, 45, -5, 29, 9);
    rect(c, "#fff3a5", 47, -3, 25, 4);
    oval(c, shadow, 44, 23, 14, 12);
    thrust(c, 44, 23, s.boost ? 77 + Math.sin(s.t * 54) * 15 : 19, s.boost ? ice : gold);
  });
}
export function draw(c, s, w, h, i) {
  frame(c, w, h);
  sky(c, "#396bb0", "#ffde9c", 173);
  actor(c, 696, 104, 1, 0, () => oval(c, "#fff6bf", 0, 0, 63));
  clouds(c, s.t, 0, "#fff5c0a6");
  hills(c, 4, 174, 36, "#e99666");
  hills(c, 7, 183, 24, "#b95541");
  rect(c, mist(c, 177, 600, "#f2ae58", "#c45829"), 0, 177, 1000, 423);
  const road = (x, z) => [500 + x * (99 + 890 * z), 176 + 430 * z];
  for (let j = 0; j < 14; j++) {
    const z = frac(j / 14 + s.km * 0.072) ** 2;
    for (const k of [-1, 1]) {
      local(c, ...road(k * 2.15, z), 0.12 + z, 0, () => {
        const y = -220 - noise(j + k * 16) * 315;
        poly(c, "#923948", -140, 0, -70, y + 80, 0, y, 145, y, 180, 0);
        poly(c, "#eb8744", -140, 0, -70, y + 80, 0, y, 66, y, 12, 0);
        for (let n = 0; n < 5; n++) line(c, "#87344570", 18, -67, y + 142 + n * 56, 153, y + 141 + n * 56);
      });
    }
  }
  poly(c, "#633741", ...road(-1, 0), ...road(1, 0), ...road(1, 1), ...road(-1, 1));
  poly(c, "#342d39", ...road(-0.87, 0), ...road(0.87, 0), ...road(0.87, 1), ...road(-0.87, 1));
  for (let j = 0; j < 21; j++) {
    const z = frac(j / 21 + s.km * 0.124),
      a = z * z,
      b = (z + 0.026) ** 2;
    for (const k of [-1, 1]) {
      for (const x of [0.31, 0.9])
        poly(
          c,
          x > 0.5 ? "#ffc772" : "#dbac82",
          ...road(k * x, a),
          ...road(k * (x + 0.026), a),
          ...road(k * (x + 0.026), b),
          ...road(k * x, b),
        );
      line(c, "#fff2bb33", 1, ...road(k * 1.2, a), ...road(k * 1.2, b));
    }
  }
  const b = s.target;
  actor(c, b.x, b.y, 0.67 + 0.002 * (b.y - 240), 0, () => rig(c, s));
  health(c, b.x, b.y - 114, b.hp / 105);
  for (const m of s.mines)
    if (m.t >= 0) {
      const p = m.t,
        x = 500 + (m.x - 500) * (0.67 + 0.33 * p),
        y = b.y + 15 + (460 - b.y) * p;
      line(c, "#ff57489c", 6, x, y, m.x, 513);
      actor(c, x, y, 0.4 + p, 0, () => {
        oval(c, shadow, 0, 4, 32, 12);
        oval(c, hot, 0, -5, 24, 12);
        rect(c, gold, -14, -9, 28, 6);
        light(c, hot, 0, -3, 27);
      });
    }
  sight(c, aimX(s), b.y - 37, Math.abs(aimX(s) - b.x) < (s.boost ? 100 : 79));
  actor(c, s.x, s.y + (i.reduced ? 0 : Math.sin(s.t * 45) * 1.6), 0.98, s.v * 0.0001, () => truck(c, s));
  trail(c, s);
}
