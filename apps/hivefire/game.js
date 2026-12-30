import {
  aim,
  base,
  burst,
  cap,
  circle,
  cos,
  effects,
  field,
  finish,
  glow,
  halo,
  hit,
  hurt,
  line,
  local,
  max,
  near,
  noise,
  poly,
  rect,
  shoot,
  sin,
  sky,
  tick,
} from "../sight-kit/foundry.js";
export const meta = {
  title: "酸巢喷焰",
  tone: "#c5ff67",
  mode: "焚巢生存",
  genre: "survival",
  aim: "direct",
  move: "引虫",
  skill: "气浪",
  pitch: "在生长的酸蚀洞穴里喷出火墙。拖动虫群让火势传开，还是强攻不断孵化的巢穴？",
  objective: "喷射火焰，烧毁四座不断孵化的虫巢",
  controls: "拖动喷火，松手回气；移动引开虫群，气浪将虫群吹回并补充燃料。",
  tip: "起火的虫会点燃周围同伴和巢穴，趁火势蔓延时松手回气。",
  world: "绿紫荧光真菌与黑曜石钟乳交织，琥珀色虫卵在裂隙间呼吸。",
  risk: "持续喷射会耗尽燃料。先烧巢能降低孵化压力，也能让追兵聚在一起再一口气引燃。",
};
function spawn(s, n) {
  s.bugs.push({ x: n.x, y: n.y, v: 66 + noise(s.seq++ + 7) * 29, hp: 1.1, fire: 0 });
}
export function create() {
  const s = { ...base(7, "巢穴 4", "燃料 100%"), fuel: 1, puff: 0, seq: 0, bugs: [], empty: false };
  s.nests = [
    { x: 160, y: 257 },
    { x: 392, y: 153 },
    { x: 628, y: 231 },
    { x: 836, y: 160 },
  ].map((p, j) => ({ ...p, hp: 7, fire: 0, next: 0.8 + j * 0.5 }));
  for (const n of s.nests) {
    spawn(s, n);
    s.bugs.at(-1).y += 103;
  }
  return s;
}
const player = (s) => ({ x: 500 + 356 * s.px, y: 532 + 65 * s.py });
export function step(s, i, d) {
  if (s.state !== "play") return;
  const a = tick(s, i, d, 8),
    g = player(s);
  if (a.special) {
    s.puff = 0.5;
    s.fuel = 1;
    for (const b of s.bugs) b.y = max(119, b.y - 226);
  }
  s.puff = max(0, s.puff - d);
  if (s.fuel > 0.28) s.empty = false;
  s.flame = i.fire && !s.empty;
  s.fuel = cap(s.fuel + (s.flame ? -0.312 : 0.51) * d);
  if (!s.fuel) s.empty = true;
  if (s.flame && !s.cd) shoot(s, 0.21);
  const live = [...s.bugs, ...s.nests];
  for (const p of live) {
    const direct = s.flame && near(a, p, p.v ? 87 : 103);
    if (direct) p.fire = 1.68;
    if (p.fire > 0) {
      p.hp -= d * (direct ? 2.58 : 1.34);
      p.fire -= d;
      for (const q of live) if (p !== q && q.fire <= 0 && near(p, q, 113)) q.fire = 0.96;
      if (p.hp <= 0) {
        burst(s, p, "#ff983c", p.v ? 1 : 2);
        hit(s, p.v ? 30 : 240);
      }
    }
  }
  s.nests = s.nests.filter((n) => n.hp > 0);
  for (const n of s.nests)
    if (s.time > n.next) {
      spawn(s, n);
      n.next += 2.93;
    }
  s.bugs = s.bugs.filter((b) => {
    if (b.hp <= 0) return false;
    const r = Math.hypot(g.x - b.x, g.y - b.y);
    if (r < 32) {
      if (!s.hurt) hurt(s);
      burst(s, b, "#bdf331");
      return false;
    }
    b.x += (d * (g.x - b.x) * b.v) / r;
    b.y += (d * (g.y - b.y) * b.v) / r;
    return true;
  });
  if (!s.nests.length) finish(s, true, "孵化源全灭，气闸开启。");
  else if (!s.hp) finish(s, false, "酸虫咬穿护服，危险时用气浪击退。");
  s.progress = "巢穴 " + s.nests.length;
  s.meter = "燃料 " + Math.round(s.fuel * 100) + "%";
  s.hint = s.empty
    ? "燃料耗尽，等气压回升"
    : s.bugs.some((b) => near(b, g, 148))
      ? "近身告警，用气浪击退"
      : "点燃后松手回气，让虫群传火";
}
export function draw(c, s, w, h, i) {
  field(c, w, h);
  sky(c, "#1c1239", "#256764", "#177c65", "#251237");
  for (let l = 0; l < 2; l++)
    for (let j = 0; j < 25; j++) {
      const x = 43 * j - 36 + s.px * 9,
        y = noise(j + 6 * l) * 149;
      poly(c, l ? "#22183b" : "#293253", x - 44, 0, x + 41, 0, x, y + 64 - l * 85);
      poly(c, l ? "#161238" : "#234763", x - 63, 650, x - 5, 384 + y + l * 83, x + 41, 650);
      const h = 392 + y,
        k = 16 + noise(j + 12) * 25;
      line(c, "#30264f", 8, x - 6, 555, x, h);
      poly(c, j % 3 ? "#41d28d" : "#cd77df", x - k, h + 4, x - k / 2, h - 16, x + 7, h - 22, x + k, h, x, h + 11);
      glow(c, "#9eff7f70", x, h - 13, k * 2);
    }
  for (let j = 0; j < 96; j++)
    circle(c, "#eafa9388", noise(j) * 1000, (noise(j * 3) * 650 + 650 - ((s.time * 17) % 650)) % 650, 2);
  for (const n of s.nests) {
    const { x, y } = n;
    local(c, x, y, 1 + 0.05 * sin(s.time * 5));
    for (let j = 0; j < 10; j++) {
      c.rotate(Math.PI / 5);
      poly(c, "#341e4a", -24, 6, 0, -96, 18, -28);
      circle(c, "#ae447e", 0, -46, 21);
      circle(c, "#fcac58", 0, -42, 14);
      circle(c, "#fff9a5", -7, -47, 5);
    }
    circle(c, "#241532", 0, 0, 40);
    for (let j = 0; j < 5; j++) {
      c.rotate(1.257);
      poly(c, "#ebffb0", -6, -36, 8, -36, 2, -15);
    }
    glow(c, n.fire ? "#ff6437" : "#b44e98", 0, 0, 60);
    c.restore();
    halo(c, n, 77, n.hp / 7, n.fire ? "#ffad3d" : meta.tone);
  }
  const g = player(s);
  for (const b of s.bugs) {
    if (near(g, b, 150)) halo(c, b, 44, 1);
    local(c, b.x, b.y, 0.83 + sin(s.time * 13) * 0.07, Math.atan2(g.y - b.y, g.x - b.x) - Math.PI / 2);
    for (const r of [-1, 1]) {
      for (let j = -1; j <= 1; j++)
        line(c, "#2d173f", 7, 0, j * 12, r * 34, j * 14, r * 42, 22 * j + 14 * sin(s.time * 16 + j));
      poly(c, "#ffe89a", r * 22, 10, r * 8, 13, r * 14, 39);
    }
    circle(c, "#26153c", 0, -3, 28);
    circle(c, b.fire ? "#ff6437" : "#bdfa38", 0, -8, 19);
    rect(c, "#331545", -20, -12, 40, 6);
    circle(c, "#fff", 0, 17, 6);
    c.restore();
    if (b.fire) glow(c, "#ffa529", b.x, b.y, 47);
  }
  circle(c, meta.tone, g.x, g.y, 29, 3);
  const a = aim(i);
  if (s.puff) circle(c, "#c3faff", g.x, g.y, 625 - s.puff * 1210, 7);
  if (s.flame)
    for (let j = 0; j < 43; j++) {
      const t = (j / 43 + s.time * 3) % 1,
        r = 9 + t * 31;
      const x = g.x + (a.x - g.x) * t + sin(j * 8) * t * 44,
        y = g.y + (a.y - g.y) * t - 38 * sin(t * 3) + cos(j * 7) * t * 28;
      circle(c, "#ff631b9b", x, y, r);
      circle(c, "#ffcf41c7", x, y, r * 0.68);
      circle(c, "#fffcc1c7", x, y, r * 0.38);
    }
  local(c, g.x, g.y, 1, cap((a.x - g.x) / 1600, -0.36, 0.36));
  for (const b of [-1, 1]) {
    rect(c, "#162137", b * 37, 50, b * 50, 225);
    rect(c, "#c25339", b * 42, 56, b * 40, 120);
    rect(c, "#ffd66d", b * 44, 68, b * 8, 101);
  }
  poly(c, "#0f1931", -64, 212, -26, -6, 26, -6, 64, 212);
  for (let j = 0; j < 6; j++) {
    const w = 32 + 4 * j;
    rect(c, j % 2 ? "#463849" : "#997467", -w, j * 20, w * 2, 18);
    rect(c, meta.tone, -w + 8, j * 20 + 3, (w * 2 - 16) * s.fuel, 6);
  }
  glow(c, "#ffe98e", 0, -5, 35);
  c.restore();
  effects(c, s, i, "#ffd450", 41);
}
