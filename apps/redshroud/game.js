import { advance, sortie, spark, fire, finish, damage, testHit, sin, cos, abs, trace } from "../salvo/armor.js";
import { atelier, pilot, fire as red, ice, sun, ink, milk, grain } from "../salvo/paint.js";
export const meta = {
  title: "绯门对决",
  tone: "#ff9889",
  mode: "近身决斗",
  aim: "direct",
  move: "错步",
  skill: "弹反",
  pitch: "短铳对刀刃。鬼将看见枪火会格挡，等他出刀时错步还击，或迎刃弹反后连射。",
  objective: "趁鬼将拔刀和失衡时开火，破尽六层刃甲",
  controls: "按住目标连射，金光出现时轻点弹反。退步避斩，靠近能打出双倍伤害。",
  tip: "每次收刀前都能补枪。弹反失败会有冷却，先向红线外横移，再抓收刀时机。",
  world: "暮色里的朱漆鸟居和石灯，披斗笠的铳士与面具刀客隔着飘落的红叶对峙。",
  risk: "侧闪比弹反安全，近身弹反则换来更长的开火窗口。鬼将失去一半刃甲后会加快出刀。",
};
export function create() {
  return {
    ...sortie(5),
    blade: 90,
    beat: 0,
    round: 0,
    enemy: 500,
    guard: 0,
    stun: 0,
    zone: null,
    progress: "刃甲 6 / 6",
    meter: "架势稳固",
  };
}
export function step(s, i, dt) {
  if (s.state !== "play" || !(dt > 0)) return;
  const cast = advance(s, i, dt, 407);
  s.ready = Math.min(1, s.ready + dt / 1.82);
  s.guard -= dt;
  s.stun -= dt;
  if (cast && s.ready >= 1) {
    s.guard = 0.43;
    s.ready = 0;
    s.fx = "skill";
  }
  if (s.stun <= 0) {
    s.beat += dt * (s.blade <= 45 ? 1.32 : 1);
    if (s.beat < 1.2) s.enemy = 500 + 305 * sin(2 * s.t + 0.6);
    else if (s.beat < 2.1 && s.zone === null) s.zone = s.x;
    if (s.beat >= 2.1 && s.zone !== null) {
      if (s.guard >= 0 && abs(s.zone - s.x) < 219) {
        s.stun = 1.36;
        s.blade -= 5;
        s.fx = "kill";
        spark(s, s.enemy, 251, sun, 34);
      } else if (abs(s.zone - s.x) < 219) damage(s, s.y < 458 ? 2 : 1);
      trace(s, [s.enemy, 164], [s.zone, 585], s.stun > 0 ? ice : red, 20, 0.2);
      s.zone = null;
    }
    if (s.beat > 2.76) {
      s.beat = 0;
      s.round++;
    }
  }
  s.open = s.beat >= 1.7 || s.stun > 0;
  if (s.guard < 0 && i.fire && s.fireIn <= 0) {
    fire(s, 0.19, sun);
    if (testHit(s, s.enemy, 246, 96, 119)) {
      if (s.open) {
        s.blade -= s.y < 458 ? 4 : 2;
        s.fx = "hit";
        s.score += 75;
      }
      spark(s, ...s.aim, s.open ? red : milk, 8);
    }
  }
  s.progress = "刃甲 " + Math.ceil(Math.max(0, s.blade) / 15) + " / 6";
  s.meter = s.stun > 0 ? "失衡！" : s.open ? "开枪！" : "格挡中";
  s.hint =
    s.beat >= 1.81 && s.zone !== null
      ? "金光 · 现在弹反"
      : s.zone !== null
        ? "红线锁定 · 向外移动"
        : "前压可打出双倍伤害";
  finish(s, s.blade <= 0, "刀锋折断，朱门开启", "被斩击命中，注意金色闪光");
}
export function draw(ctx, s, w, h, i) {
  const b = atelier(ctx, w, h),
    { g, shape, line, oval, box, glow, fade, bar, local } = b;
  fade("#6a1841", "#ff7755", "#ffa25b", "#251630");
  local(523, 130, 1, () => oval("#ffe89d", 0, 0, 101));
  for (let j = 0; j < 3; j++) b.ridge(249 + j * 45, 90, ["#b64446", "#87213c", "#401932"][j], j, 97);
  box("#281829", 0, 330, 1000, 270);
  for (let y = 334; y < 600; y += (y - 309) * 0.28) line("#68273b", 3, 0, y, 1000, y);
  for (let j = -5; j <= 5; j++) line("#9c383f", 2, 500 + j * 68, 330, 500 + j * 162, 600);
  for (let j = 0; j < 4; j++) {
    let k = 0.38 + j * 0.3;
    for (const a of [-1, 1]) {
      const x = 500 + a * 268 * k;
      box("#8d1822", x - 21 * k, 310 - 208 * k, 42 * k, 264 * k);
      box("#e83f25", x - 16 * k, 310 - 205 * k, 12 * k, 255 * k);
      box(ink, x - 29 * k, 309 + 28 * k, 58 * k, 27 * k);
    }
    line("#9b1b28", 17 * k, 500 - 326 * k, 314 - 166 * k, 500 + 326 * k, 314 - 166 * k);
    line(
      ink,
      21 * k,
      500 - 388 * k,
      300 - 220 * k,
      500 - 294 * k,
      312 - 220 * k,
      500 + 294 * k,
      312 - 220 * k,
      500 + 388 * k,
      300 - 220 * k,
    );
  }
  for (let j = 0; j < 10; j++) {
    const k = j % 5,
      x = j < 5 ? 52 + k * 65 : 948 - k * 65,
      y = 484 - 32 * k;
    box(ink, x - 11, y - 76, 22, 80);
    box(sun, x - 10, y - 73, 20, 26);
    glow(x, y - 60, 43, "#ff8822");
    shape(ink, [x - 25, y - 70, x, y - 99, x + 25, y - 70]);
  }
  if (s.zone !== null) {
    shape("#f9214369", [s.enemy, 215, s.zone + 249, 600, s.zone - 249, 600]);
    line(red, 4, s.enemy, 215, s.zone, 600);
  }
  const wind = s.beat > 1.7 && s.zone !== null;
  local(s.enemy, 242 + s.stun * 24, s.zone !== null ? 1.14 : 1, () => {
    oval("#130e20ab", 0, 122, 98, 12);
    for (const a of [-1, 1]) {
      g.save();
      g.scale(a, 1);
      shape(ink, [7, -38, 67, -24, 100, 91, 59, 73, 40, 121, 12, 121, 3, 69], 4);
      shape("#812543", [15, -28, 73, -19, 52, 24, 82, 65, 2, 29], 4);
      for (let n = 0; n < 3; n++) line("#df4339", 5, 26, n * 11 - 26, 73, n * 11 - 20);
      shape(sun, [15, -59, 51, -94, 35, -43]);
      g.restore();
    }
    oval(ink, 0, -36, 37, 46, 3);
    shape("#fddeb6", [-30, -46, 0, -55, 30, -46, 20, -17, 0, -7, -20, -17], 3);
    line(ink, 5, -25, -38, 0, -27, 25, -38);
    b.gem(0, 8, 16, s.open ? sun : red);
    const a = wind ? -0.97 : s.open ? 0.52 : -0.37;
    line(ink, 16, -34, 27, 34, 5, 128 * cos(a), 131 * sin(a) - 13);
    line(s.stun > 0 ? "#648998" : wind ? sun : milk, 7, 34, 5, 128 * cos(a), 131 * sin(a) - 13);
    if (wind) b.burst(128 * cos(a), 131 * sin(a) - 13, 57, sun);
    if (s.stun > 0)
      for (let j = 0; j < 3; j++) b.burst(cos(s.t * 5 + 2 * j) * 50, -94 + sin(s.t * 5 + 2 * j) * 9, 14, sun);
  });
  bar(s.enemy, 95, s.blade / 90, 172, sun);
  for (let j = 0; j < 95; j++) {
    const x = (grain(j) * 1000 + s.t * 75) % 1000,
      y = (grain(j + 124) * 600 + s.t * 49) % 600;
    line("#ff7140", 3, x, y, x + 7 * sin(j + s.t), y + 4);
  }
  if (s.guard > 0) oval("#54eae744", s.x, s.y, 96, 88, 4, ice);
  pilot(b, s, i, meta.tone, "ronin");
}
