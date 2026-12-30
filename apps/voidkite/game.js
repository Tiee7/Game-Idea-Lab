import {
  actor,
  frame,
  line,
  poly,
  ice,
  gold,
  hot,
  oval,
  pair,
  light,
  sky,
  mist,
  frac,
  thrust,
  sight,
  clamp,
  noise,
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
  aim,
} from "../chase-kit/battle.js";
export const meta = {
  title: "碎星引力",
  tone: "#a6e7ff",
  mode: "碎星回收",
  genre: "extraction",
  aim: "direct",
  move: "飞行",
  skill: "引力",
  pitch: "射碎浮岩再回收青晶。引力井可以瞬间吸来一大群晶体，也会让红色爆雷加速扑向你。",
  objective: "在跃迁前射碎小行星并回收十八枚青晶",
  controls: "驾驶滑翔翼接取青晶，点击拖动射击岩石和爆雷。开启引力能把所有晶体拉到身边。",
  tip: "先开火打掉附近的红雷，再开启引力。无引力时，也能直接飞向晶体拾取。",
  world: "碎裂卫星横在蓝紫行星和采矿飞翼之间，电青矿脉嵌在棱角分明的褐色浮岩里。",
  risk: "标红的爆雷会乘引力冲来。耐久充足可用剩余装甲换最后一批晶体，或先清雷再捡。",
};
function spawn(s, z = 0) {
  const j = s.serial++,
    mine = j % 3 === 2,
    offset = j === 0 ? 0 : noise(j * 33) * 2 - 1;
  s.pool.push({
    type: mine ? "mine" : "rock",
    j,
    z,
    hp: mine ? 2 : 3,
    offset,
    x: 500 + offset * (226 + z * 250),
    y: 100 + z * 386,
  });
}
function stats(s) {
  s.progress = "青晶 " + s.collected + " / 18";
  s.meter = "跃迁 " + Math.ceil(s.time) + " 秒";
  s.hint = s.boost
    ? "引力井开启 · 注意红雷"
    : s.pool.some((b) => b.type === "mine" && b.z > 0.39)
      ? "红雷逼近 · 先击毁再吸取"
      : "击碎浮岩 · 飞过青晶回收";
}
export function create() {
  const s = { ...init(52, 6), pool: [], serial: 0, spawn: 0.8, collected: 0 };
  for (const z of [0.39, 0.18, 0.53, 0.05]) spawn(s, z);
  stats(s);
  return s;
}
function cursor(s, i) {
  return aim(i, s.x, s.y - 202);
}
export function step(s, i, dt) {
  if (s.state !== "play") return;
  tick(s, dt);
  move(s, i, dt, 525, 7, 86);
  s.y = clamp(s.y + dt * i.y * 276, 339, 514);
  activate(s, i, dt, 5, 1.55);
  if ((s.spawn -= dt) < 0) {
    spawn(s);
    s.spawn = 0.92;
  }
  for (const o of s.pool) {
    if (o.type === "gem") {
      o.y += dt * 99;
      if (s.boost) {
        o.x += (s.x - o.x) * dt * 5;
        o.y += (s.y - o.y) * dt * 5;
      }
      if (Math.hypot(s.x - o.x, s.y - o.y) < 73) {
        o.gone = true;
        s.collected = Math.min(18, s.collected + 1);
        s.score += 45;
        s.fx = "skill";
        burst(s, o.x, o.y, 0.65, ice);
      }
    } else {
      o.z += dt * 0.212;
      o.y = 100 + o.z * 386;
      if (o.type === "mine" && s.boost) {
        o.z += dt * 0.44;
        o.offset += (clamp((s.x - 500) / (226 + o.z * 250)) - o.offset) * dt * 4;
      }
      o.x = 500 + o.offset * (226 + o.z * 250);
      if (Math.hypot((s.x - o.x) * 0.73, s.y - o.y) < 66) {
        hurt(s);
        o.gone = true;
      }
    }
  }
  const [x, y] = cursor(s, i);
  if (shoot(s, i, 0.12)) {
    shot(s, s.x, s.y - 48, x, y, ice);
    const d = (b) => Math.hypot((b.x - x) * 0.8, b.y - y);
    const o = s.pool.filter((b) => !b.gone && b.type !== "gem" && d(b) < 63).sort((a, b) => d(a) - d(b))[0];
    if (o) {
      burst(s, o.x, o.y, 0.7);
      o.lit = s.t + 0.083;
      o.hp--;
      s.fx = "hit";
      if (!o.hp) {
        o.gone = true;
        s.score += 45;
        s.fx = "kill";
        burst(s, o.x, o.y, 1.6);
        if (o.type === "rock")
          for (const k of [-1, 1]) s.pool.push({ type: "gem", x: o.x + k * 42, y: o.y + 14 * k });
      }
    }
  }
  s.pool = s.pool.filter((b) => !b.gone && b.y < 607);
  finish(
    s,
    s.collected >= 18,
    "货舱满载，跃迁启动！",
    s.hp ? "跃迁窗口关闭。等多颗岩石炸散再拉引力。" : "机翼碎裂。先击破红雷，别把它吸过来。",
  );
  stats(s);
}
function rock(c, b, s) {
  if (b.type === "gem") {
    light(c, ice, 0, 0, 35);
    poly(c, ice, 0, -23, 17, 0, 0, 23, -17, 0);
    poly(c, "white", 0, -23, 4, 1, -17, 0);
    poly(c, "#378ae9", 0, 23, 4, 1, 17, 0);
    return;
  }
  if (b.type === "mine") {
    for (let j = 0; j < 8; j++) {
      c.rotate(Math.PI / 4);
      poly(c, "#ff678c", -9, 11, 0, 56, 9, 11);
    }
    oval(c, "#522648", 0, 0, 32);
    ring(c, hot, 0, 0, 25, 5);
    light(c, hot, 0, 0, 59);
    oval(c, "#ffe6bb", 0, 0, 12);
    return;
  }
  const pts = [];
  for (let j = 0; j < 9; j++) {
    const a = (j * 2 * Math.PI) / 9,
      r = 39 + noise(j * 3 + b.j) * 28;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  for (let j = 0; j < 9; j++)
    poly(
      c,
      b.lit > s.t
        ? "white"
        : ["#594960", "#382f4f", "#4c415a", "#926884", "#c38c8b", "#d6ae9c", "#a37976", "#634d63", "#614258"][
            j
          ],
      -8,
      -4,
      ...pts[j],
      ...pts[(j + 1) % 9],
    );
  line(c, ice, 5, -37, -24, -17, 2, 4, -14, 24, 26);
  line(c, "#2f204b", 4, -14, 5, 7, -9, 21, 23);
  light(c, ice, -3, 3, 17);
}
function kite(c, s) {
  pair(c, () => {
    poly(c, "#514892", 0, 7, 118, -28, 94, 36, 15, 13);
    poly(c, "#dddeff", 0, -27, 127, -53, 91, -18, 33, 14);
    poly(c, "#7c67cc", 16, -18, 118, -49, 86, -22, 39, 7);
    line(c, ice, 4, 26, -12, 91, -29);
    oval(c, "#10153b", 36, 14, 18, 13);
    thrust(c, 36, 19, 43 + Math.sin(s.t * 40) * 6, ice);
  });
  poly(c, "#a886ec", 0, -78, 32, 3, 0, 37, -32, 3);
  poly(c, "#222343", 0, -66, 24, -2, 0, 16, -24, -2);
  poly(c, gold, 0, -42, 13, -8, 0, 4, -13, -8);
}
export function draw(c, s, w, h, i) {
  frame(c, w, h);
  sky(c, "#050523", "#342064", 575);
  actor(c, 841, 192, 1, 0, () => {
    light(c, "#9551fa", 0, 0, 403);
    oval(c, "#d691ec", 0, 0, 174);
    oval(c, mist(c, -172, 160, "#b271db", "#240e4c"), 0, 3, 173);
    oval(c, "#27154f", 25, 19, 148);
    c.rotate(-0.44);
    oval(c, "#c891ed8b", 0, 17, 305, 13);
    oval(c, "#f4cdffcc", 0, 6, 269, 4);
  });
  for (let j = 0; j < 255; j++) {
    const p = frac(s.t * 0.107 + noise(j)),
      a = 7.137 * j;
    line(
      c,
      j % 4 ? "#ffe9e9bf" : "#9dffff",
      0.65 + p,
      500 + Math.cos(a) * p * 685,
      135 + Math.sin(a) * p * 520,
      500 + Math.cos(a) * p * 695,
      135 + Math.sin(a) * p * 533,
    );
  }
  for (const b of s.pool) {
    if (s.boost && b.type !== "rock") line(c, b.type === "mine" ? hot : ice, 2, b.x, b.y, s.x, s.y);
    actor(c, b.x, b.y, b.type === "gem" ? 1 : 0.58 + b.z * 0.54, s.t * 0.64 + (b.j || 0), () => rock(c, b, s));
  }
  if (s.boost)
    for (let n = 0; n < 3; n++)
      actor(c, s.x, s.y, 1, 0, () => ring(c, "#65fbffc2", 0, 0, 224 * frac(s.boost + n / 3), 3));
  actor(c, s.x, s.y, 0.95, s.v * 0.00072, () => kite(c, s));
  sight(c, ...cursor(s, i), false);
  trail(c, s);
}
