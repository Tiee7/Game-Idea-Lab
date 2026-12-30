import { advance, sortie, spark, fire, finish, damage, testHit, sin, cos, abs, trace } from "../salvo/armor.js";
import { atelier, pilot, fire as red, ice, sun, ink, milk, grain } from "../salvo/paint.js";
export const meta = {
  title: "砂行裂甲",
  tone: "#fac45c",
  mode: "牵引攻坚",
  aim: "direct",
  move: "奔跑",
  skill: "拖索",
  pitch: "横穿巨型步行机的炮线，用拖索拉倒它，趁机扫射露出的动力舱。",
  objective: "击毁两台沙漠步行机的动力舱",
  controls: "点拖索自动挂腿，横移拉满索绳使巨机跪倒。扫射橙核，提前躲开红色激光。",
  tip: "在场边挂索，朝另一头跑。倒地后的步行机无法开炮，抓紧时间输出。",
  world: "层叠流沙与巨大神庙残柱之间，六足装甲机拖行着黑烟，白金猎手拉出青色索绳。",
  risk: "横穿时可抢先掀翻步行机，但会暴露在扫射下。也能在安全位置耐心射击小散热口。",
};
export function create() {
  return {
    ...sortie(6),
    wave: 1,
    armor: 65,
    u: 500,
    v: 206,
    towed: 0,
    down: 0,
    mark: 0,
    next: 1.4,
    progress: "巨机 1/2",
    meter: "护甲 65",
  };
}
export function step(s, i, dt) {
  if (s.state !== "play" || !(dt > 0)) return;
  const cast = advance(s, i, dt, 450);
  s.ready = Math.min(1, s.ready + dt / 3.4);
  s.down -= dt;
  if (s.down <= 0) {
    s.u = 500 + 175 * sin(s.t * 0.96);
    if (cast && s.ready >= 1) {
      s.ready = 0;
      s.towed = 2.45;
      s.pin = s.x;
      s.fx = "skill";
    }
    if (s.towed > 0) {
      s.towed -= dt;
      if (abs(s.x - s.pin) > 332) {
        s.down = 2.7;
        s.towed = 0;
        s.next = 1.35;
        s.score += 220;
        s.fx = "kill";
        spark(s, s.u, s.v, sun, 24);
      }
    }
    s.next -= dt;
    if (s.next < 0.83 && !s.mark) s.mark = s.x;
    if (s.next <= 0) {
      trace(s, [s.u, s.v], [s.mark, 600], red, 34, 0.24);
      if (abs(s.x - s.mark) < 139) damage(s);
      s.mark = 0;
      s.next = s.wave === 1 ? 1.9 : 1.32;
    }
  } else s.mark = 0;
  s.v = s.down > 0 ? 287 : 200 + 8 * cos(s.t * 6);
  if (i.fire && s.fireIn <= 0) {
    fire(s, 0.122, sun);
    if (testHit(s, s.u, s.v, s.down > 0 ? 122 : 48, s.down > 0 ? 74 : 39)) {
      s.armor -= s.down > 0 ? 3 : 1;
      s.score += 20;
      s.fx = "hit";
      spark(s, ...s.aim, sun, 6);
    }
  }
  if (s.armor <= 0 && s.wave === 1) {
    s.wave = 2;
    s.armor = 80;
    s.mark = 0;
    s.next = 1.55;
    s.down = 0;
    s.ready = 1;
    s.towed = 0;
    s.fx = "kill";
    s.hp = Math.min(s.hp + 2, 6);
  }
  s.progress = "巨机 " + s.wave + "/2";
  s.meter = "机甲 " + Math.max(0, s.armor);
  s.hint =
    s.down > 0
      ? "机身倒地 · 扫射橙色动力舱"
      : s.towed > 0
        ? "保持横移 · 张力 " + Math.floor(abs(s.x - s.pin) / 3.32) + "%"
        : "按拖索自动挂腿，向一侧疾跑";
  finish(s, s.armor <= 0, "两具铁甲轰然倒下", "没有离开激光扫射带");
}
export function draw(ctx, s, w, h, i) {
  const b = atelier(ctx, w, h),
    { g, shape, line, oval, box, glow, fade, bar, local } = b;
  fade("#036f97", "#f5d482", "#eaa24b", "#a34828");
  local(236, 98, 1, () => {
    glow(0, 0, 133, milk);
    oval(milk, 0, 0, 71);
  });
  for (let j = 0; j < 15; j++) {
    const x = j * 81,
      y = grain(j) * 171 + 72;
    box("#cd7738", x, y, 57, 280);
    box("#89412b", x + 25, y, 32, 260);
    box("#f6bc60", x - 6, y - 8, 67, 14);
    for (let k = 0; k < 4; k++) box("#a24a28", x + 7, y + 21 + 38 * k, 12, 7);
  }
  for (let j = 0; j < 4; j++)
    b.ridge(321 + j * 76, 65, ["#bf622f", "#ec9d40", "#f2b954", "#d47636"][j], j + 85, 151);
  for (let j = 0; j < 88; j++) box("#ffce73", grain(j) * 1000, 360 + 225 * grain(j - 93), grain(j + 85) * 31, 3);
  const x = s.u,
    y = s.v;
  oval("#8f4229aa", x, 365, 298, 35);
  if (s.mark) shape("#f72137aa", [x, y, s.mark + 160, 600, s.mark - 160, 600]);
  for (const d of [-1, 1])
    for (let k = 0; k < 3; k++) {
      const u = x + d * (152 + 68 * k),
        v = 353 + 13 * k - (s.down > 0 ? 0 : Math.max(0, 29 * sin(s.t * 6 + k * 2 + d)));
      const path = [x, y + 6, u - d * 40, y - 52 + 21 * k, u, v];
      line(ink, 30, ...path);
      line("#53636e", 19, ...path);
      line("#edb568", 6, ...path);
      oval(ink, u - d * 40, y - 52 + 21 * k, 21);
      oval(sun, u - d * 40, y - 52 + 21 * k, 11);
      box(ink, u - 26, v - 13, 52, 26);
    }
  if (s.towed > 0) line(ice, 6, s.x, s.y, x + (s.pin < x ? -217 : 217), 342);
  local(x, y, 1, () => {
    shape("#263242", [-196, -44, -128, -96, 96, -96, 178, -32, 132, 60, -121, 60], 7);
    for (const d of [-1, 1]) {
      g.save();
      g.scale(d, 1);
      shape(s.wave === 1 ? "#b9bdb8" : "#c74738", [38, -79, 126, -79, 184, -42, 118, -8, 101, 36, 48, 36], 4);
      for (let j = 0; j < 3; j++) line(ink, 6, 76, -61 + 11 * j, 111, -61 + 11 * j);
      g.restore();
    }
    const r = s.down > 0 ? 79 : 39;
    oval(ink, 0, 0, r + 8);
    oval("#ff7427", 0, 0, r);
    glow(0, 0, r * 1.7, sun);
    oval(milk, 0, 0, r * 0.43);
  });
  bar(x, y - 115, s.armor / (s.wave === 1 ? 65 : 80), 228, sun);
  pilot(b, s, i, meta.tone, "mag");
}
