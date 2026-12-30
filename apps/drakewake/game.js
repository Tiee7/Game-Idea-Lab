import { advance, sortie, spark, fire, finish, damage, testHit, sin, cos, abs } from "../salvo/armor.js";
import { atelier, pilot, fire as red, ice, sun, ink, milk, grain } from "../salvo/paint.js";
export const meta = {
  title: "霜喉坠猎",
  tone: "#85f7ff",
  mode: "空中猎龙",
  aim: "direct",
  move: "滑翔",
  skill: "瞬飞",
  pitch: "驾冰翼追击山脊巨龙，瞄准燃烧的咽喉抢断吐息，或收枪冲出火海。",
  objective: "击落霜龙，躲开标红的吐息航道",
  controls: "按住龙头连发冰枪，喷火前连续四枪打断蓄力，瞬飞可穿过火线。",
  tip: "喷火预告出现后才锁定航道。打断来不及时立刻向两侧飞，或在火柱落下前瞬飞。",
  world: "雪峰峡谷上空，巨型蓝龙收翼俯冲，背负喷射冰翼的猎人在云层间追击。",
  risk: "开火时滑翔减速。吐息中断后能打出高伤害，提前横移则可以节省瞬飞。",
};
export function create() {
  return {
    ...sortie(5),
    dragon: 165,
    head: [500, 214],
    cycle: 0,
    lane: null,
    combo: 0,
    wind: 0,
    stun: 0,
    progress: "龙甲 165",
    meter: "寒枪就绪",
  };
}
export function step(s, i, dt) {
  if (s.state !== "play" || !(dt > 0)) return;
  const cast = advance(s, i, dt, i.fire ? 145 : 420);
  s.ready = Math.min(1, s.ready + dt / 4.2);
  if (cast && s.ready >= 1) {
    s.immune = 0.7;
    s.ready = 0;
    s.fx = "skill";
    spark(s, s.x, s.y, ice, 22);
  }
  s.cycle += dt;
  const p = s.cycle,
    ang = s.t * (s.dragon < 80 ? 1.7 : 1.2);
  const locked = p > 1.48 && p < 2.85;
  if (locked && s.lane === null) {
    s.lane = s.x;
    s.combo = 0;
  }
  if (!locked && p < 1.48) s.head = [500 + sin(ang) * 246, 209 + cos(ang * 2) * 39];
  if (p >= 2.85 && p < 3.22 && s.combo < 4 && abs(s.x - s.lane) < 189) damage(s, 2);
  if (p >= 3.82) {
    s.cycle = 0;
    s.lane = null;
    s.combo = 0;
  }
  if (i.fire && s.fireIn <= 0) {
    fire(s, 0.175, ice, 6);
    if (testHit(s, ...s.head, 71, 57)) {
      if (locked && s.combo < 4) {
        s.combo++;
        if (s.combo === 4) {
          s.fx = "kill";
          spark(s, ...s.head, sun, 26);
        }
      }
      const d = s.combo === 4 ? 4 : 2;
      s.dragon -= d;
      s.score += d * 10;
      s.fx = "hit";
      spark(s, ...s.aim, sun, 6);
    }
  }
  s.progress = "龙甲 " + Math.max(0, s.dragon);
  s.meter = s.combo === 4 ? "吐息打断" : locked ? "打断 " + s.combo + "/4" : "霜枪连射";
  s.hint =
    s.combo === 4 ? "龙喉失守，趁机追击" : s.lane === null ? "跟随龙头，预留瞬飞" : "红区即将喷火，瞄准喉部或横移";
  finish(s, s.dragon <= 0, "巨龙坠入冰川", "被吐息烧穿了冰翼");
}
export function draw(ctx, s, w, h, i) {
  const b = atelier(ctx, w, h),
    { g, shape, line, oval, glow, fade, bar, local } = b;
  fade("#18366a", "#7cb5dc", "#e5ecff", "#5897c2");
  local(770, 99, 1, () => {
    glow(0, 0, 138, "#ffeeac");
    oval("#fffbe1", 0, 0, 55);
  });
  for (let j = 0; j < 18; j++) {
    const x = j * 74 - 140,
      y = 104 + grain(j) * 241;
    shape("#577ca7", [x - 180, 445, x, y, x + 224, 445]);
    shape("#264c7b", [x + 30, 442, x, y, x + 226, 445]);
    shape("#f0fcff", [x - 74, y + 105, x, y, x + 68, y + 88, x + 19, y + 50, x + 15, y + 78, x - 17, y + 50]);
  }
  for (let j = 0; j < 37; j++)
    oval(
      "#d9f8ff9a",
      grain(32 + j) * 1000,
      344 + ((j * 37 + s.t * 53) % 258),
      35 + 74 * grain(j),
      7 + grain(j) * 19,
    );
  const [x, y] = s.head,
    beat = sin(s.t * 4.5),
    breath = s.cycle > 2.84 && s.cycle < 3.24 && s.combo < 4;
  if (s.lane !== null && s.combo < 4) {
    const u = s.lane;
    shape("#fe335547", [x - 4, y, x + 4, y, u + 200, 600, u - 200, 600]);
    for (const a of [-1, 1]) line(red, 4, x, y, u + a * 194, 600);
    if (breath)
      for (let j = 0; j < 30; j++) {
        let v = j / 30;
        glow(x + (u - x) * v, y + (600 - y) * v, v * 174 + 60, j % 2 ? sun : red);
      }
  }
  local(x, y, breath ? 1.28 : 1, () => {
    const blue = "#243a76",
      mid = "#458cc2";
    for (let j = 12; j >= 0; j--) {
      const t = j * 0.29 + s.t;
      oval(blue, sin(t) * j * 13, 20 - j * 9, 40 - j * 2.7, 28 - j * 1.7, 3);
    }
    for (const d of [-1, 1]) {
      g.save();
      g.scale(d, 1);
      const v = -104 + 76 * beat;
      shape(blue, [0, 16, 116, v, 286, v - 24, 231, v + 20, 251, 60, 173, 23, 123, 97, 76, 65, 0, 90], 5);
      for (const [a, c] of [
        [247, 49],
        [171, 13],
        [119, 86],
      ])
        shape(mid, [78, 6, 122, v + 12, a, c, 101, 20]);
      line(ice, 5, 18, 13, 114, v, 276, v - 23);
      shape(milk, [20, -41, 81, -110, 56, -30, 12, -9], 4);
      shape("#3779aa", [19, -45, 93, -60, 65, -7, 88, 11, 34, 38, 0, 20], 4);
      shape(ice, [38, -22, 77, -46, 47, -17]);
      g.restore();
    }
    shape(blue, [-52, -24, 0, -60, 52, -24, 41, 30, 0, 60, -41, 30], 5);
    for (const a of [-1, 1]) line(sun, 8, a * 31, -23, a * 16, -14);
    oval(ink, 0, 23, 30, 27);
    oval(s.combo === 4 ? ice : red, 0, 23, 18, 17);
    for (const d of [-1, 1]) shape(milk, [d * 24, 3, d * 15, 1, d * 17, 23]);
    glow(0, 24, 24 + (s.lane !== null && s.combo < 4 ? 43 : 0), s.combo === 4 ? ice : "#ff722a");
  });
  bar(x, Math.max(20, y - 135), s.dragon / 165, 155);
  for (let j = 0; j < 70; j++)
    line(
      milk,
      1.4,
      (j * 137) % 1000,
      (j * 23 + s.t * 134) % 600,
      ((j * 137) % 1000) - 2,
      ((j * 23 + s.t * 134) % 600) + 4,
    );
  pilot(b, s, i, meta.tone, "fly");
}
