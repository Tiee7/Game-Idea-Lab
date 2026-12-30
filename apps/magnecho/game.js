import { advance, sortie, spark, fire, finish, damage, testHit, sin, abs, trace } from "../salvo/armor.js";
import { atelier, pilot, fire as red, ice, sun, ink, milk, grain } from "../salvo/paint.js";
export const meta = {
  title: "废港磁暴",
  tone: "#50efc5",
  mode: "磁轨反攻",
  aim: "direct",
  move: "接弹",
  skill: "磁盾",
  pitch: "用磁盾截获飞来的炮弹，放开盾把废铁轰回发射它们的炮台。",
  objective: "接住红色磁弹，摧毁三座岸炮",
  controls: "横移对准弹道，按住磁盾吸收近身炮弹，松盾瞄准射出穿甲弹。空仓可用轻枪。",
  tip: "治疗不了的损伤会累积。看准红色落点再开盾，尽量在弹道交汇时接住两发。",
  world: "工厂岸线布满吊钩、废旧集装箱和浮动废铁。铜壳巨炮对着岸边黄黑条纹平台齐射。",
  risk: "蓄盾不能开火。磁场用尽会留下缺口，保留部分电力比全程举盾更安全。",
};
export function create() {
  return {
    ...sortie(),
    guns: [0, 1, 2].map((j) => ({ x: 190 + 310 * j, y: 225 - (j % 2) * 70, hp: 45, reload: 0.5 + j * 0.54 })),
    rounds: [],
    ammo: 0,
    charge: 1,
    shield: false,
    progress: "岸炮 3",
    meter: "磁弹 0",
  };
}
export function step(s, i, dt) {
  if (s.state !== "play" || !(dt > 0)) return;
  advance(s, i, dt, 398);
  s.shield = i.skill && s.charge > 0 && !s.empty;
  s.charge = Math.max(0, Math.min(1, s.charge + (s.shield ? -0.49 : 0.32) * dt));
  if (!s.charge) s.empty = true;
  if (!i.skill || s.charge > 0.55) s.empty = false;
  s.ready = s.charge;
  for (const a of s.guns)
    if (a.hp > 0) {
      if ((a.reload -= dt) <= 0) {
        a.reload = 1.84;
        s.rounds.push({ x: a.x, y: a.y, end: s.x, t: 0 });
      }
    }
  for (const r of s.rounds) {
    r.t += dt / 1.32;
    const x = r.x + (r.end - r.x) * r.t,
      y = r.y + (524 - r.y) * r.t;
    if (r.t > 0.59 && s.shield && abs(x - s.x) < 161 && abs(y - s.y) < 155) {
      r.gone = true;
      s.ammo = Math.min(4, s.ammo + 1);
      s.score += 35;
      s.fx = "skill";
      spark(s, x, y, ice);
    } else if (y > s.y + 9) {
      if (abs(x - s.x) < 79) damage(s);
      r.gone = true;
    }
  }
  s.rounds = s.rounds.filter((r) => !r.gone && r.t < 1.25);
  if (!s.shield && i.fire && s.fireIn <= 0) {
    const big = s.ammo > 0;
    if (big) s.ammo--;
    fire(s, big ? 0.32 : 0.16, big ? ice : sun, big ? 14 : 3);
    const a = s.guns.find((t) => t.hp > 0 && testHit(s, t.x, t.y, 92, 69));
    if (a) {
      a.hp -= big ? 16 : 1;
      s.score += big ? 190 : 10;
      s.fx = a.hp <= 0 ? "kill" : "hit";
      spark(s, ...s.aim, big ? ice : sun, big ? 30 : 6);
    }
  }
  const left = s.guns.filter((t) => t.hp > 0).length;
  s.progress = "岸炮 " + left + " / 3";
  s.meter = "磁弹 " + s.ammo + " / 4";
  s.hint = s.shield
    ? "吸收中，松盾才能反击"
    : s.ammo
      ? "重弹已装填，瞄准铜色炮身"
      : "炮弹接近时举盾，接弹补充重火力";
  finish(s, !left, "磁轨炮阵已摧毁", "装甲被击穿，试着缩短每次举盾时间");
}
export function draw(ctx, s, w, h, i) {
  const b = atelier(ctx, w, h),
    { g, box, shape, line, oval, glow, fade, bar, local, warning } = b;
  fade("#224356", "#e89967", "#eeb27c", "#263b46");
  for (let j = 0; j < 20; j++) {
    const x = j * 56,
      y = 85 + grain(j) * 153;
    box("#754f52", x, y, 44, 275 - y);
    box("#5d474b", x, y, 8, 275 - y);
    box(sun, x + 13, y + 15, 12, 4);
  }
  for (const x of [80, 441, 777]) {
    line(ink, 12, x, 302, x, 47, x + 125, 47);
    line(ink, 3, x - 34, 294, x, 35, x + 125, 46);
    const v = x + 97 + sin(s.t) * 8;
    line(ink, 2, x + 97, 47, v, 104);
    box(ink, v - 7, 104, 14, 12);
    for (let j = 0; j < 5; j++) line("#33404a", 5, x - 17, 65 + j * 49, x + 17, 87 + j * 49, x - 17, 114 + j * 49);
  }
  box("#365361", 0, 270, 1000, 330);
  for (let j = 0; j < 160; j++)
    box(
      j % 4 ? "#708086" : "#f59c6e",
      grain(j) * 1000 + sin(s.t + j) * 9,
      278 + grain(j + 88) * 226,
      grain(j * 34) * 77,
      2,
    );
  shape("#222934", [0, 378, 1000, 378, 1000, 600, 0, 600]);
  for (let j = -1; j < 15; j++) {
    shape("#394552", [j * 80, 383, j * 80 + 77, 383, 2 * j * 80 - 346, 600, 2 * j * 80 - 497, 600]);
    shape("#f6bf49", [j * 80, 382, j * 80 + 37, 382, j * 80 + 18, 398, j * 80 - 19, 398]);
  }
  for (const a of s.guns) {
    const v = a.reload < 0.47,
      dead = a.hp <= 0;
    local(a.x, a.y, 1, () => {
      box("#282a35", -72, 0, 144, 116);
      for (const d of [-1, 1]) {
        box("#714332", d * 62 - 15, 40, 30, 65);
        box("#a5683f", d * 62 - 10, 40, 14, 65);
      }
      if (dead) {
        for (let n = 0; n < 4; n++) oval("#283443aa", n * 8, -(s.t * 62 + n * 25) % 100, 21 + n * 4);
        return;
      }
      oval("#a95735", 0, 0, 83, 72, 5);
      oval("#ffb35d", 0, -5, 74, 62, 4);
      for (let k = 0; k < 8; k++) oval(ink, 61 * sin(k * 0.785), 51 * sin(k * 0.785 + 1.57), 5);
      oval("#653d3e", 0, 10, 48, 45, 5);
      oval("#252837", 0, 20, 43, 41, 4);
      oval(ink, 0, 22, 29);
      glow(0, 22, v ? 49 : 24, red);
      oval(v ? milk : red, 0, 22, 10);
    });
    if (!dead) bar(a.x, a.y - 80, a.hp / 45, 130, sun);
  }
  for (const r of s.rounds) {
    const x = r.x + (r.end - r.x) * r.t,
      y = r.y + (524 - r.y) * r.t;
    warning(r.end, s.y, 68, r.t);
    line("#fb7a5980", 4, r.x, r.y, x, y);
    local(x, y, 1, () => {
      glow(0, 0, 48, red);
      oval(red, 0, 0, 10 + 11 * r.t, 10 + 11 * r.t, 2);
      oval(milk, 0, 0, 7);
    });
  }
  if (s.shield) {
    oval("#64ffdf33", s.x, s.y - 26, 153, 93, 5, ice);
    for (let j = -2; j <= 2; j++) line(ice, 1, s.x + j * 48, s.y - 89, s.x + j * 48 - 36, s.y + 17);
  }
  pilot(b, s, i, meta.tone, "mag");
  for (let j = 0; j < s.ammo; j++) b.gem(s.x - 30 + j * 20, s.y - 76, 8, ice);
}
