import {
  actor,
  frame,
  line,
  poly,
  rect,
  shadow,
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
  noise,
  pine,
  hills,
  label,
} from "../chase-kit/ink.js";
import { init, tick, move, shoot, activate, hurt, shot, finish, trail, hit } from "../chase-kit/battle.js";
export const meta = {
  title: "雪岭破围",
  tone: "#94fdff",
  mode: "雪坡突袭",
  genre: "runner",
  aim: "auto",
  move: "滑行",
  skill: "腾跃",
  pitch: "驾驶雪橇冲下山坡，射开冰障。趁腾跃瞄准上空的围猎机，还是留着跳跃应付下一面冰墙？",
  objective: "抵达山脚前，在空中击落八架围猎机",
  controls: "左右滑行，按住开火击碎冰墙。腾跃时自动仰射前方敌机并飞越冰墙。",
  tip: "跳起后横向转弯较慢。先对正敌机，再按腾跃。冰墙逼近时也可用跳跃躲避。",
  world: "雾紫雪坡穿过松林，橙色雪橇在晶蓝冰棱之间飞起，头顶掠过巡逻旋翼。",
  risk: "起跳能闪过冰墙并瞄准高处，落地后需要等到弹簧复位。提早起跳可以追击更多敌机。",
};
function wave(s) {
  s.next++;
  const sign = s.next % 2 ? 1 : -1;
  const gap = sign * (s.next % 3 === 1 ? 275 : 0);
  for (const lane of [-275, 0, 275])
    if (gap !== lane) s.walls.push({ h: lane, p: 0, x: 500 + lane * 0.42, y: 210, hp: 5 });
}
function drone(s) {
  s.enemy = { x: 500 + 226 * Math.sin(s.t * 0.77), y: 127, hp: 4 };
}
function stats(s) {
  s.progress = "击落 " + s.kills + " / 8";
  s.meter = "下坡 " + Math.ceil(s.time) + " 秒";
  s.hint = s.boost
    ? "腾跃 · 仰射围猎机"
    : s.walls.some((b) => b.p > 0.65)
      ? "冰墙接近 · 射穿或跳过"
      : "对准敌机后腾跃开火";
}
export function create() {
  const s = { ...init(49, 6), next: 0, kills: 0, cool: 0, walls: [], age: 2.22 };
  drone(s);
  wave(s);
  stats(s);
  return s;
}
const px = (s, p) => 500 + (s.x - 500) * (0.42 + p * 0.58);
const visible = (s, b) => Math.abs(s.x - (b.h + 500)) < 134;
export function step(s, i, dt) {
  if (s.state !== "play") return;
  tick(s, dt);
  activate(s, i, dt, 2.93, 1.23);
  move(s, i, dt, s.boost ? 243 : 453, s.boost ? 3 : 7, 148);
  s.y = 468 - 157 * Math.sin((s.boost * Math.PI) / 1.23);
  if ((s.age -= dt) < 0) {
    wave(s);
    s.age = s.t < 24 ? 2.25 : 1.82;
  }
  if (!s.enemy && (s.cool -= dt) <= 0) drone(s);
  const b = s.enemy;
  if (b) {
    b.x =
      s.kills < 3
        ? 500 + 259 * Math.sin(s.t * 0.77)
        : 500 + (s.kills % 2 ? 1 : -1) * (201 + 94 * Math.sin(s.t * 1.72));
    b.y = 116 + 31 * Math.cos(1.16 * s.t);
  }
  for (const o of s.walls) {
    o.p += dt * 0.435;
    o.y = 210 + o.p * 270;
    o.x = 500 + o.h * (0.42 + 0.58 * o.p);
  }
  if (shoot(s, i, 0.115)) {
    const z = s.boost ? 0 : 1;
    const target = s.boost ? b : s.walls.find((o) => visible(s, o));
    const match = target && (!s.boost || Math.abs(target.x - s.x) < 134);
    shot(s, s.x, s.y - 29, match ? target.x : z ? px(s, 0) : s.x, match ? target.y - 9 : z ? 209 : 111, hot);
    if (match) {
      hit(s, target);
      if (s.boost && target.hp <= 0) {
        s.kills++;
        s.enemy = null;
        s.cool = 1.25;
      }
    }
  }
  for (const o of s.walls) if (o.hp > 0 && o.p >= 1 && visible(s, o) && s.y > 422) hurt(s);
  s.walls = s.walls.filter((o) => o.hp > 0 && o.p < 1);
  finish(
    s,
    s.kills >= 8,
    "空中威胁解除，雪岭突围成功！",
    s.hp ? "到达山脚，敌机尚在。贴准目标再跳起连射。" : "撞上了冰墙。落地前向缺口滑行。",
  );
  stats(s);
}
function sled(c, s) {
  pair(c, () => {
    poly(c, shadow, 26, -28, 57, -52, 86, 27, 48, 35);
    poly(c, "#ff692a", 32, -27, 56, -47, 78, 19, 48, 24);
    line(c, "#352c52", 11, 54, 24, 78, 41);
    line(c, "#11507a", 8, 54, 47, 95, 38);
    thrust(c, 49, 21, s.boost ? 64 : 22, gold);
  });
  oval(c, shadow, 0, 7, 41, 47);
  rect(c, "#f44a2b", -30, -36, 60, 66);
  for (let n = 0; n < 4; n++) rect(c, "#363754", -27, n * 10, 54, 6);
  oval(c, "#252841", 0, -42, 35, 50);
  oval(c, "#e54c25", 0, -39, 28, 41);
  line(c, gold, 6, -21, -46, 0, -31, 21, -46);
  oval(c, shadow, 0, -76, 27);
  oval(c, "#fff7db", 0, -79, 23);
  rect(c, hot, -22, -87, 44, 10);
}
export function draw(c, s, w, h, i) {
  frame(c, w, h);
  sky(c, "#6250a3", "#ffc3af", 218);
  actor(c, 245, 116, 1, 0, () => oval(c, "#ffecbf", 0, 0, 64));
  hills(c, 33, 178, 59, "#885793");
  hills(c, 21, 206, 49, "#695689");
  rect(c, mist(c, 204, 600, "#fff6ec", "#a6caec"), 0, 204, 1000, 396);
  for (let j = 0; j < 33; j++) {
    const q = frac(j / 33 + s.t * 0.23) ** 2;
    for (const k of [-1, 1]) {
      const x = 500 + k * (154 + 703 * q + noise(j) * 71);
      pine(c, x, 213 + q * 426, 0.29 + q * 1.93, "#403965", "#f9eefc");
      line(
        c,
        "#fafaffb3",
        1 + 5 * q,
        500 + k * (51 + 177 * q),
        204 + q * 396,
        500 + k * (68 + 193 * q),
        229 + q * 396,
      );
    }
  }
  for (let j = 0; j < 112; j++)
    oval(
      c,
      "#ffffffc9",
      1000 * frac(noise(j) + s.t * 0.07),
      600 * frac(noise(j * 3) + s.t * 0.29),
      (j % 3) + 0.7,
    );
  const b = s.enemy;
  if (b) {
    actor(c, b.x, b.y, 0.79, Math.cos(s.t * 0.77) * 0.18, () => {
      pair(c, () => {
        rect(c, shadow, 12, -8, 79, 14);
        rect(c, "#544975", 51, -16, 39, 42);
        oval(c, "#211832ce", 71, -21, 42 + Math.cos(s.t * 40) * 12, 5);
        thrust(c, 70, 23, 23, hot);
      });
      oval(c, shadow, 0, 0, 44, 33);
      oval(c, b.lit > s.t ? "white" : "#952957", 0, -5, 41, 26);
      rect(c, shadow, -28, -17, 56, 19);
      rect(c, hot, -24, -14, 48, 11);
      light(c, hot, 0, -11, 27);
    });
    health(c, b.x, b.y - 48, b.hp / 4);
    if (!s.boost && Math.abs(s.x - b.x) < 134 && s.ready === 1) label(c, "腾跃", b.x, b.y + 54, gold);
  }
  for (const o of s.walls) {
    const x = o.x,
      y = o.y,
      u = 0.42 + o.p * 0.58;
    oval(c, "#4f72ab7a", x, y, 122 * u, 14 * u);
    for (let j = -1; j <= 1; j++) {
      const a = x + j * u * 73,
        v = u * 39,
        top = y - u * (j ? 73 : 99);
      poly(
        c,
        o.lit > s.t ? "white" : "#458bd7",
        a - v,
        y,
        a - v * 1.2,
        top + 23,
        a,
        top,
        a + v,
        top + 31,
        a + v,
        y,
      );
      poly(c, "#76f7fe", a - v, y, a - v * 1.2, top + 23, a, top, a + v * 0.5, y - 33);
      line(c, "white", 3, a - v * 0.94, top + 27, a, top + 5, a + v, top + 32);
    }
    health(c, x, y - 106 * u, o.hp / 5, "#f66841", 111 * u);
  }
  if (s.boost) sight(c, s.x, b?.y ?? 110, b && Math.abs(s.x - b.x) < 134);
  oval(c, "#443b6382", s.x, 495, 92, 24);
  actor(c, s.x, s.y, 0.98, s.v * 0.00053, () => sled(c, s));
  trail(c, s);
}
