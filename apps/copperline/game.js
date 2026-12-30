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
} from "../chase-kit/ink.js";
import { init, tick, shoot, hit, hurt, shot, finish, trail } from "../chase-kit/battle.js";
export const meta = {
  title: "铜轨列炮",
  tone: "#ffba58",
  mode: "三轨守车",
  genre: "defense",
  aim: "direct",
  move: "转炮",
  skill: "贯轨",
  pitch: "操纵矿车尾炮阻击越线的劫轨车。是立刻用穿甲炮清除近敌，还是稍等一秒贯穿整列？",
  objective: "抵御十九辆劫轨车，保住运矿列车",
  controls: "左右控制炮塔或按住目标所在轨道射击。机炮打最近一辆，贯轨炮清空一条轨道。",
  tip: "射击命中可以给贯轨炮充能。近处轨道亮红时，那辆车马上就要撞上你。",
  world: "深铜色矿井中有三条发光索轨，黄铜火车尾部的转炮守住满仓矿石。",
  risk: "远处车阵相当密集，要在保护列车和攒穿甲炮多杀之间做决定。重型劫轨车撞击会损失两格耐久。",
};
const raid = [1, 0, 2, 1, 1, 2, 0, 0, 1, 0, 2, 2, 1, 1, 1, 2, 0, 0, 2];
const point = (lane, z) => [500 + (lane - 1) * (83 + 282 * z), 139 + 282 * z];
function hud(s) {
  s.progress = "拦截 " + s.kills + " / 19";
  s.meter = "穿甲 " + Math.floor(s.ready * 100) + "%";
  s.hint = s.cars.some((b) => b.z > 0.77)
    ? "接近车尾 · 优先阻截"
    : s.ready === 1
      ? "贯轨炮就绪 · 可穿透整列"
      : "命中可为贯轨炮充能";
}
function spawn(s, n, z = 0) {
  const lane = raid[n],
    hp = n % 5 === 0 ? 9 : 6;
  const [x, y] = point(lane, z);
  s.cars.push({ lane, n, z, x, y, hp, max: hp, speed: 0.177 + n * 0.0016 });
}
export function create() {
  const s = { ...init(48, 7), kills: 0, cars: [], next: 1.15, lane: 1, index: 3 };
  spawn(s, 0, 0.48);
  spawn(s, 1, 0.26);
  spawn(s, 2, 0.037);
  hud(s);
  return s;
}
export function step(s, i, dt) {
  if (s.state !== "play") return;
  tick(s, dt);
  if (i.x) s.x = clamp(s.x + i.x * 915 * dt, 178, 822);
  else if (i.aiming) {
    const z = clamp((i.ay * 600 - 139) / 282, 0, 1);
    s.x = clamp(500 + ((i.ax * 1000 - 500) * 322) / (83 + 282 * z), 178, 822);
  }
  s.lane = clamp(Math.round((s.x - 500) / 322) + 1, 0, 2);
  if ((s.next -= dt) <= 0 && s.index < raid.length) {
    spawn(s, s.index++);
    s.next = s.index < 11 ? 1.05 : 0.8;
  }
  s.ready = Math.min(1, s.ready + dt * 0.048);
  for (const b of s.cars) {
    b.z += dt * b.speed;
    [b.x, b.y] = point(b.lane, b.z);
  }
  const targets = s.cars.filter((b) => b.lane === s.lane);
  if (i.skill && s.ready === 1 && targets.length) {
    for (const b of targets) hit(s, b, b.hp);
    shot(s, ...point(s.lane, 0.995), ...point(s.lane, 0.01), ice);
    s.boost = 0.24;
    s.ready = 0;
    s.fx = "skill";
  } else if (shoot(s, i, 0.115)) {
    const b = targets[0];
    const [x, y] = point(s.lane, b?.z ?? 0);
    shot(s, 500, 469, x, y - 19);
    if (b) {
      hit(s, b);
      s.ready = Math.min(1, s.ready + 0.047);
    }
  }
  for (const b of s.cars) {
    if (b.hp <= 0) s.kills++;
    else if (b.z >= 1) hurt(s, b.max === 9 ? 2 : 1);
  }
  s.cars = s.cars.filter((b) => b.hp > 0 && b.z < 1);
  const survived = s.index === raid.length && !s.cars.length;
  finish(s, survived, "矿车出井！截停了 " + s.kills + " 辆劫轨车。", "尾车被撞脱钩。先集火最前端的重车。");
  hud(s);
}
function cart(c, b, s) {
  const shell = b.lit > s.t ? "white" : b.max === 9 ? "#b13557" : "#d47133";
  oval(c, "#161129b5", 0, 0, 77, 13);
  pair(c, () => {
    oval(c, shadow, 49, -6, 16, 18);
    oval(c, "#8e776a", 49, -5, 10);
  });
  poly(c, shadow, -75, -41, -53, -80, 52, -80, 75, -41, 56, -3, -56, -3);
  poly(c, shell, -71, -44, -49, -76, 46, -76, 70, -44, 55, -12, -55, -12);
  poly(c, "#411e32", -44, -65, 43, -65, 53, -43, -53, -43);
  rect(c, gold, -36, -58, 72, 9);
  light(c, gold, 0, -54, 39);
  for (let j = -3; j <= 3; j++) rect(c, shadow, 13 * j - 4, -34, 8, 18);
  if (b.max === 9)
    pair(c, () => {
      rect(c, "#393155", 44, -97, 22, 50);
      rect(c, hot, 48, -90, 14, 20);
    });
}
export function draw(c, s, w, h, i) {
  frame(c, w, h);
  sky(c, "#171325", "#a95132", 290);
  rect(c, mist(c, 129, 600, "#763638", "#1e1830"), 0, 131, 1000, 469);
  for (let j = 0; j < 12; j++) {
    const z = frac(j / 12 + s.t * 0.213) ** 2,
      u = 151 + 822 * z,
      y = 127 + 498 * z;
    line(
      c,
      "#331e2b",
      12 + 42 * z,
      500 - u,
      y,
      500 - u * 0.88,
      93 - 435 * z,
      500 + u * 0.88,
      93 - 435 * z,
      500 + u,
      y,
    );
    line(
      c,
      "#b2674a",
      4 + 7 * z,
      500 - u,
      y,
      500 - u * 0.88,
      96 - 435 * z,
      500 + u * 0.88,
      96 - 435 * z,
      500 + u,
      y,
    );
    for (const k of [-1, 1]) {
      const x = 500 + k * (u - 18);
      light(c, "#ff6b25", x, y - 30 - 157 * z, 31 + 92 * z);
      rect(c, "#ffe797", x - 7, y - 40 - 162 * z, 16 + 23 * z, 6 + 9 * z);
    }
  }
  for (let n = 0; n < 3; n++) {
    const danger = s.cars.some((b) => b.lane === n && b.z > 0.77);
    const rail = (k, z) => {
      const [x, y] = point(n, z);
      return [x + k * (18 + 77 * z), y];
    };
    poly(
      c,
      s.lane === n ? (s.boost ? "#49ecfa90" : "#f6a64158") : danger ? "#f6423870" : "#382533",
      ...rail(-1.5, 0),
      ...rail(1.5, 0),
      ...rail(1.5, 2),
      ...rail(-1.5, 2),
    );
    for (let j = 0; j < 17; j++) {
      const z = 2 * frac(j / 17 + s.t * 0.23) ** 2;
      line(c, "#1f1629", 4 + 9 * z, ...rail(-1.3, z), ...rail(1.3, z));
    }
    for (const side of [-1, 1]) {
      line(c, "#211b31", 16, ...rail(side, 0), ...rail(side, 2));
      line(c, danger ? hot : s.lane === n ? gold : "#8b8596", 6, ...rail(side, 0), ...rail(side, 2));
    }
  }
  for (let j = s.cars.length - 1; j >= 0; j--) {
    const b = s.cars[j],
      z = 0.34 + 0.67 * b.z;
    actor(c, b.x, b.y, z, 0, () => cart(c, b, s));
    health(c, b.x, b.y - z * 109, b.hp / b.max, hot, 80 * z);
  }
  const marked = s.cars.find((b) => b.lane === s.lane);
  sight(c, marked?.x ?? point(s.lane, 0.63)[0], marked ? marked.y - 21 : 300, !!marked);
  poly(c, "#4b3f4a", 189, 600, 297, 477, 703, 477, 811, 600);
  rect(c, "#e4a44e", 291, 484, 418, 12);
  actor(c, 500, 516, 1, 0, () => {
    oval(c, shadow, 0, 0, 137, 59);
    oval(c, "#bd6d35", 0, -14, 119, 53);
    c.rotate((s.lane - 1) * 0.87);
    pair(c, () => {
      rect(c, shadow, 12, -136 + s.fire * 80, 31, 124);
      rect(c, "#9a98a4", 16, -126 + s.fire * 80, 10, 117);
      rect(c, "#402d36", 10, -114 + s.fire * 80, 35, 20);
    });
    oval(c, shadow, 0, 0, 69, 55);
    oval(c, "#fbae41", 0, -7, 61, 43);
    rect(c, "#542e34", -34, -29, 68, 28);
    rect(c, s.ready === 1 ? ice : gold, -27, -23, 54 * s.ready, 16);
  });
  trail(c, s);
}
