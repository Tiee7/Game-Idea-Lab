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
  clouds,
  hills,
  mist,
  noise,
  frac,
  health,
  thrust,
  sight,
  clamp,
  ring,
  label,
} from "../chase-kit/ink.js";
import { init, tick, move, shoot, hit, hurt, shot, finish, trail } from "../chase-kit/battle.js";
export const meta = {
  title: "卷云僚猎",
  tone: "#67ebff",
  mode: "双机空战",
  genre: "flight",
  aim: "auto",
  move: "飞行",
  skill: "导弹",
  pitch: "以机头追踪云端双机。咬住尾翼攒够导弹锁定时间，或翻滚躲开逐渐收紧的炮线。",
  objective: "在穿出云层前击落三对巡航战斗机",
  controls: "上下左右飞行，机炮打击准心内敌机。持续贴准后按导弹重创目标。",
  tip: "大红圈会标记敌机齐射的落点。移动出圈再折返追击，可保住大半锁定进度。",
  world: "暖白卷云覆盖靛蓝高原，双引擎截击机在橙红色无人机后紧追。",
  risk: "持续压住同一架能发射导弹，贪锁定也会被集火。先击落频繁开炮的领机更稳。",
};
function position(s, b) {
  const angle = s.t * (0.69 + 0.033 * s.kills) + 1.83 * b.n;
  b.x = 500 + (b.n ? 98 : -82) + 239 * Math.sin(angle);
  b.y = 204 + 97 * Math.sin(s.t * (0.76 + 0.066 * s.kills) + b.n * 3.1);
}
function squad(s) {
  s.jets = [0, 1].map((n) => ({ n, hp: 25, delay: n * 1.35 + 1.7 }));
  for (const b of s.jets) position(s, b);
}
function hud(s) {
  s.progress = "击落 " + s.kills + " / 6";
  s.meter = "锁定 " + Math.floor(100 * s.ready) + "% · " + Math.ceil(s.time) + "秒";
  s.hint = s.red.length ? "移出红圈 · 敌机集火" : s.ready === 1 ? "导弹锁定 · 立即发射" : "机头追踪敌机蓄锁";
}
export function create() {
  const s = { ...init(62, 8), y: 406, ready: 0, lock: -1, kills: 0, red: [] };
  squad(s);
  hud(s);
  return s;
}
const near = (s, b) => Math.hypot((b.x - s.x) * 0.81, b.y - s.y + 180);
export function step(s, i, dt) {
  if (s.state !== "play") return;
  tick(s, dt);
  move(s, i, dt, 525, 11, 90);
  s.y = clamp(s.y + 315 * dt * i.y, 260, 525);
  for (const b of s.jets) {
    position(s, b);
    if ((b.delay -= dt) <= 0) {
      b.delay = 3.55 - s.kills * 0.19;
      s.red.push({ x: s.x, y: s.y, from: b.n, tx: b.x, ty: b.y, t: 1 });
    }
  }
  for (const r of s.red) {
    if ((r.t -= dt) > 0) continue;
    shot(s, r.tx, r.ty, r.x, r.y, hot);
    if (Math.hypot((s.x - r.x) * 0.64, s.y - r.y) < 76) hurt(s);
  }
  s.red = s.red.filter((r) => r.t > 0);
  const target = s.jets.find((b) => near(s, b) < 76);
  if (target) {
    if (s.lock !== target.n) s.ready = 0;
    s.lock = target.n;
    s.ready = Math.min(1, s.ready + dt * 1.43);
    if (i.skill && s.ready === 1) {
      hit(s, target, 12);
      s.ready = 0;
      s.fx = "skill";
      shot(s, s.x + 79, s.y, target.x, target.y, ice);
    }
  } else s.ready = Math.max(0, s.ready - dt * 0.52);
  if (shoot(s, i, 0.103)) {
    for (const k of [-1, 1]) shot(s, s.x + 47 * k, s.y, s.x + 8 * k, s.y - 180);
    if (target && target.hp > 0) hit(s, target);
  }
  if (target && target.hp <= 0) {
    s.kills++;
    s.ready = 0;
    s.jets = s.jets.filter((b) => b.hp > 0);
    s.red = s.red.filter((r) => r.from !== target.n);
    if (!s.jets.length && s.kills < 6) squad(s);
  }
  finish(
    s,
    s.kills === 6,
    "空域肃清，成功会合！",
    s.hp ? "敌机已经穿云。机炮压制时同步发射导弹。" : "截击机坠毁。看到红圈就切换高度。",
  );
  hud(s);
}
function jet(c, t, friend, flash = false) {
  const base = flash ? "#fff" : friend ? "#f2fbff" : "#ff7057",
    dark = friend ? "#385f8c" : "#98314a";
  pair(c, () => {
    poly(c, shadow, -3, -67, 29, -17, 123, 22, 122, 35, 36, 23, 59, 47, 45, 53, 0, 38);
    poly(c, base, 0, -65, 21, -18, 119, 21, 119, 30, 21, 16, 54, 43, 38, 46, 0, 30);
    poly(c, dark, 35, -9, 58, 0, 76, 23, 59, 20);
    poly(c, "#869ab2", 17, -32, 30, 5, 29, 36, 3, 24);
    poly(c, shadow, 13, 19, 42, -27, 49, -21, 31, 26);
    poly(c, friend ? "#28b2d9" : "#ffb234", 22, 17, 43, -23, 42, -12, 28, 18);
    oval(c, shadow, 16, 29, 12, 10);
    thrust(c, 16, 28, 42 + Math.sin(t * 57) * 8, friend ? ice : hot);
  });
  poly(c, base, 0, -77, 16, -26, 8, 27, 0, 47, -8, 27, -16, -26);
  oval(c, shadow, 0, -25, 10, 24);
  oval(c, "#2a90ae", 0, -29, 7, 18);
  oval(c, "#c2fff7", -3, -34, 3, 9);
}
export function draw(c, s, w, h, i) {
  frame(c, w, h);
  c.save();
  c.translate(500, 300);
  c.rotate(i.reduced ? 0 : s.v * 0.00018);
  c.scale(1.19, 1.19);
  c.translate(-500, -300);
  sky(c, "#0b387a", "#b5faff", 361);
  actor(c, 772, 153, 1, 0, () => {
    light(c, "#ffefaa", 0, 0, 159);
    oval(c, "#fffbd8", 0, 0, 37);
  });
  clouds(c, s.t, 127);
  hills(c, 12, 379, 65, "#6b8cb3");
  hills(c, 21, 428, 57, "#30588d");
  for (let j = 0; j < 17; j++) {
    const x = (j * 129) % 1037,
      y = 375 + noise(j) * 90;
    poly(
      c,
      "#deeff8",
      x - 69,
      y,
      x + noise(j) * 71,
      y - 111,
      x + 96,
      y - 16,
      x + 55,
      y - 25,
      x + 47,
      y - 14,
      x + 13,
      y - 48,
    );
  }
  rect(c, mist(c, 357, 510, "#a7deff00", "#e1faff"), 0, 350, 1000, 250);
  for (let j = 0; j < 66; j++) {
    const y = frac(noise(j) + s.t * 0.07);
    oval(
      c,
      j % 3 === 0 ? "#ffffffd6" : "#ddf6ffe6",
      500 + (noise(76 - j) - 0.5) * (900 + y * 420),
      378 + y * 237,
      43 + y * 117,
      18 + y * 41,
    );
  }
  c.restore();
  for (const b of s.jets) {
    line(c, "#e2fbffa6", 4, b.x, b.y, b.x + 127 * Math.cos(s.t + b.n), b.y + 98);
    actor(c, b.x, b.y, 0.5, b.n * 0.25 + Math.sin(s.t * 2) * 0.31, () => jet(c, s.t, false, b.lit > s.t));
    health(c, b.x, b.y - 51, b.hp / 25, hot, 76);
    if (b.n === s.lock && s.ready)
      actor(c, b.x, b.y, 1, 0, () => ring(c, s.ready === 1 ? gold : ice, 0, 0, 53, 5, s.ready));
  }
  const locked = s.jets.some((b) => near(s, b) < 76);
  sight(c, s.x, s.y - 180, locked);
  actor(c, s.x, s.y, 0.9, s.v * 0.00076, () => jet(c, s.t, true));
  for (const r of s.red) {
    line(c, "#ff392088", 2, r.tx, r.ty, r.x, r.y);
    c.save();
    c.translate(r.x, r.y);
    c.scale(1 / 0.64, 1);
    ring(c, hot, 0, 0, 77, 4);
    ring(c, "#ffe29b", 0, 0, 78 * r.t, 4);
    c.restore();
    label(c, "齐射", r.x, r.y - 85, "#ffd9b6", 18);
  }
  trail(c, s);
}
