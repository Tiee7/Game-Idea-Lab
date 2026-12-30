import { advance, sortie, spark, fire, finish, damage, testHit, sin, cos, hypot } from "../salvo/armor.js";
import { atelier, pilot, fire as red, ice, sun, ink, milk, grain } from "../salvo/paint.js";
export const meta = {
  title: "荧苔猎场",
  tone: "#adf565",
  mode: "菌巢清剿",
  aim: "direct",
  move: "横移",
  skill: "净焰",
  pitch: "荧光孢子飘向营地，打爆它们能给净焰充能。集中烧穿母巢，或把火力留给飘落的孢子。",
  objective: "赶在营地被吞没前清掉五座母巢",
  controls: "拖动连发，拦截孢子储能。净焰会烧掉整条纵线上的孢子并重创母巢。",
  tip: "孢子会追着你横移。把它们引到一个巢口下方再放净焰，越挤收益越高。",
  world: "巨蕈构成的蓝紫森林，发光的菌丝铺满山坡，荧绿的种荚向下喷射孢子。",
  risk: "只打巢口，漏掉的孢子会损伤营地。持续拦截换来更强的清巢火力。",
};
export function create() {
  return {
    ...sortie(7),
    nests: [150, 335, 505, 682, 858].map((x, j) => ({
      x,
      y: 205 + 58 * cos(2.8 * j),
      hp: 23,
      next: 0.6 + j * 0.46,
    })),
    seeds: [],
    ready: 0,
    beam: 0,
    progress: "母巢 5",
    meter: "净焰 0%",
  };
}
export function step(s, i, dt) {
  if (s.state !== "play" || !(dt > 0)) return;
  const cast = advance(s, i, dt, 475);
  s.beam -= dt;
  for (const n of s.nests) {
    if (n.hp > 0 && (n.next -= dt) <= 0) {
      s.seeds.push({ x: n.x, y: n.y, vx: 0 });
      n.next = 3.5 + sin(s.t + n.x) * 0.35;
    }
  }
  for (const t of s.seeds) {
    t.vx += (s.x - t.x) * 0.85 * dt;
    t.vx *= 0.988;
    t.x += dt * t.vx;
    t.y += dt * 76;
    if (t.y >= 526) {
      damage(s);
      t.gone = true;
      s.immune = 0;
      spark(s, t.x, t.y, red);
    }
  }
  s.ready = Math.min(1, s.ready + dt * 0.05);
  if (cast && s.ready >= 1) {
    s.beam = 0.48;
    s.lance = s.x;
    s.ready = 0;
    s.fx = "skill";
    for (const t of s.seeds)
      if (Math.abs(t.x - s.x) < 149) {
        t.gone = true;
        s.score += 90;
        spark(s, t.x, t.y, ice);
      }
    for (const n of s.nests)
      if (n.hp > 0 && Math.abs(n.x - s.x) < 149) {
        n.hp -= 16;
        s.score += 160;
        spark(s, n.x, n.y, sun, 24);
      }
  }
  if (i.fire && s.fireIn <= 0) {
    fire(s, 0.119, "#b8fa50");
    const t = s.seeds.find((q) => !q.gone && testHit(s, q.x, q.y, 63, 49));
    if (t) {
      t.gone = true;
      s.ready = Math.min(1, s.ready + 0.29);
      s.score += 85;
      s.fx = "hit";
      spark(s, t.x, t.y, ice);
    } else {
      const n = s.nests.find((n) => n.hp > 0 && testHit(s, n.x, n.y, 77, 64));
      if (n) {
        n.hp--;
        s.score += 15;
        s.fx = n.hp ? "hit" : "kill";
        spark(s, ...s.aim, sun, 5);
      }
    }
  }
  s.seeds = s.seeds.filter((t) => !t.gone);
  const alive = s.nests.filter((n) => n.hp > 0).length;
  s.progress = "母巢 " + alive + " / 5";
  s.meter = "净焰 " + Math.floor(s.ready * 100) + "%";
  s.hint =
    s.ready >= 1
      ? "对齐两巢之间释放净焰"
      : s.seeds.some((t) => t.y > 415)
        ? "危险 · 先打接近下方黄线的孢子"
        : "拦截发光孢子，充能净焰";
  finish(s, !alive, "菌雾退散，营地安全", "漏网的孢子侵入了营地");
}
export function draw(ctx, s, w, h, i) {
  const b = atelier(ctx, w, h),
    { g, shape, line, oval, box, glow, fade, bar, local } = b;
  fade("#080932", "#414ea3", "#138d87", "#111a3b");
  for (let j = 0; j < 21; j++) {
    const x = grain(j) * 1040,
      y = grain(j + 45) * 261 - 40,
      r = 24 + grain(j + 33) * 124;
    line("#17214e", r * 0.22, x, y, x + 26, 185, x - 5, 373);
    oval("#1c1e5e", x, y, r, r * 0.49);
    oval("#633b9e", x, y + 9, r, r * 0.34);
    oval("#242452", x, y + 19, r, r * 0.24);
    line("#6b87f4", 3, x - r, y + 4, x, y + 20, x + r, y + 4);
  }
  for (let j = 0; j < 6; j++)
    b.ridge(348 + j * 45, 41, ["#104256", "#0b354f", "#1e5961", "#173851", "#122c42", "#0c1a30"][j], j, 42);
  for (let j = 1; j < 185; j++) {
    const x = grain(j) * 1000,
      y = grain(j + 21) * 600;
    line(j % 3 ? "#88d577" : "#29c7bf", 2, x, y, x + 3, y - 6);
    if (j % 6 === 0) glow(x, y, 17, ice);
  }
  line(sun, 3, 0, 526, 1000, 526);
  for (const n of s.nests) {
    const { x, y } = n;
    for (const a of [-1, 1]) {
      line("#231443", 14, x, y + 13, x + a * 33, y + 74, x + a * 15, 350, x + a * 87, 392);
      line("#5c3a8a", 4, x, y + 13, x + a * 30, y + 84, x + a * 15, 350, x + a * 86, 392);
    }
    if (n.hp <= 0) {
      oval("#1e1933", x, y, 42, 20);
      continue;
    }
    local(x, y, 1, () => {
      for (let k = 0; k < 8; k++) {
        const a = k * 0.785 + s.t * 0.3;
        oval("#bb4e91", cos(a) * 42, sin(a) * 42, 21, 26, 3);
        oval("#fc8aa0", cos(a) * 48, sin(a) * 48 - 8, 11, 8);
      }
      oval("#301833", 0, 0, 41, 42, 4);
      oval("#e45e53", 0, 0, 31, 29);
      oval(sun, 0, 0, 11 + 8 * sin(s.t * 4));
      glow(0, 0, 37, sun);
    });
    bar(x, y - 79, n.hp / 23, 97);
  }
  for (const t of s.seeds)
    local(t.x, t.y, 1, () => {
      glow(0, 0, 53, "#b4ee56");
      oval("#a7df32", 0, 0, 21, 21, 3);
      oval(milk, -6, -7, 10);
      oval("#638d18", 4, 9, 6);
    });
  if (s.beam > 0) {
    box("#c7ff7c80", s.lance - 144, 0, 288, 550);
    line(milk, 24, s.lance, 0, s.lance, s.y);
  }
  pilot(b, s, i, meta.tone, "mag");
}
