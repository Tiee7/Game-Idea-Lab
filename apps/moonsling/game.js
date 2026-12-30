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
  grad,
  halo,
  hit,
  hurt,
  line,
  local,
  near,
  noise,
  poly,
  ray,
  shoot,
  sin,
  sky,
  tick,
} from "../sight-kit/foundry.js";
export const meta = {
  title: "月背引弧",
  tone: "#ceabff",
  mode: "陨石穿越",
  genre: "flight",
  aim: "direct",
  move: "侧喷",
  skill: "引力井",
  pitch: "陨石被击中会裂变。趁它远时先轰碎，还是留到撞击前一秒彻底蒸发？",
  objective: "在月球背面穿越二十四颗大陨石的轨迹",
  controls: "侧喷改变航线，点射轨道炮。引力井把场上陨石拉向准星，便于一炮连消。",
  tip: "紫环大陨石会分裂，红环大陨石能一炮蒸发。侧喷躲开危险红线。",
  world: "星环横跨月球暗面，熔岩陨石与耀眼的紫色引力井在星光中旋转。",
  risk: "早开炮能获得更长反应时间，也会制造额外碎片；放到近处再击破需要更快的目标切换。",
};
function incoming(s) {
  const j = s.count++;
  s.rocks.push({ x: 143 + noise(j + 45) * 710, y: 119 + noise(j + 63) * 208, drift: noise(j) * 65 - 32, j, t: 0 });
}
export function create() {
  const s = { ...base(6, "陨石 0/24", "炮膛就绪"), rocks: [], count: 0, next: 1.7 };
  incoming(s);
  incoming(s);
  s.rocks[0].t = 0.37;
  s.rocks[1].x = 804;
  return s;
}
const hull = (s) => ({ x: 500 + 261 * s.px, y: 392 + 99 * s.py });
export function step(s, i, d) {
  if (s.state !== "play") return;
  const a = tick(s, i, d, 9.3),
    g = hull(s);
  if (s.time > s.next && s.count < 24) {
    incoming(s);
    s.next += 1.52 - s.count * 0.033;
  }
  if (a.special) s.well = { ...a, t: 1.65 };
  if (s.well && (s.well.t -= d) <= 0) s.well = null;
  const fired = i.fire && !s.cd;
  if (fired) {
    shoot(s, 0.53);
    ray(s, g, a, meta.tone);
    burst(s, a, meta.tone, 0.49);
  }
  const debris = [];
  s.rocks = s.rocks.filter((p) => {
    if (p.t < 0.54 || !p.focus) p.focus = g;
    const dx = s.well ? s.well.x : p.focus.x,
      dy = s.well ? s.well.y : p.focus.y;
    p.x += d * ((dx - p.x) * (s.well ? 5 : 0.27) + (s.well ? 0 : p.drift));
    p.y += d * (dy - p.y) * (s.well ? 5 : 0.31);
    p.t += d * (s.well ? 0.068 : p.chip ? 0.255 : 0.172 + p.j * 0.0037);
    if (fired && near(a, p, s.well ? 99 : 66)) {
      if (!p.chip && p.t < 0.72)
        for (const dir of [-1, 1])
          debris.push({ ...p, chip: true, drift: 57 * dir, x: cap(p.x + dir * 75, 44, 956) });
      burst(s, p);
      hit(s, p.chip ? 45 : 100);
      return false;
    }
    if (p.t < 1) return true;
    if (near(g, p, p.chip ? 145 : 195)) {
      hurt(s, p.chip ? 1 : 2);
      burst(s, p);
    } else s.score += 18;
    return false;
  });
  s.rocks.push(...debris);
  s.meter = s.cd ? "充能 " + Math.round((1 - s.cd / 0.53) * 100) + "%" : "炮膛就绪";
  s.progress = "穿越 " + (s.count - s.rocks.filter((p) => !p.chip).length) + "/24";
  s.hint = s.well ? "引力井生效，向中心开炮" : "紫环会分裂，红环可直接蒸发";
  if (!s.hp) finish(s, false, "船体破裂，侧喷避让或打掉红环目标。");
  else if (s.count === 24 && !s.rocks.length) finish(s, true, "远离碎石带，成功驶入月背。");
}
export function draw(c, s, w, h, i) {
  field(c, w, h);
  sky(c, "#070d28", "#39295d", "#733c78", "#241e50");
  for (let j = 0; j < 310; j++) {
    const x = noise(j) * 1000,
      y = noise(j + 61) * 650;
    line(
      c,
      j % 3 ? "#f4c7fd88" : "#ffffff",
      noise(j + 124) * 2 + 0.4,
      x,
      y,
      x + (x - 500) * 0.009,
      y + (y - 325) * 0.009,
    );
  }
  local(c, 291, 194, 1, -0.36);
  glow(c, "#eeb2f577", 0, 0, 255);
  circle(c, grad(c, -119, 90, "#ffcdaf", "#b56297", "#2a2053"), 0, 0, 152);
  for (const k of [0, 17, 35, 41]) line(c, k === 17 ? "#ffc1cda1" : "#a371bf99", 6, -376, k, 376, k - 19);
  c.restore();
  local(c, 637, 372 + 627 * Math.sqrt((w * 0.65) / h));
  circle(c, "#e5d5ef", 0, 0, 627);
  circle(c, grad(c, -626, -416, "#a59ab6", "#493e5f", "#191730"), 0, 0, 621);
  for (let j = 0; j < 100; j++) {
    const x = noise(j) * 1010 - 505,
      y = -Math.sqrt(597 ** 2 - x * x) + noise(j + 32) * 157;
    circle(c, "#36325870", x, y, noise(j) * 22);
  }
  c.restore();
  const g = hull(s);
  if (s.well) {
    local(c, s.well.x, s.well.y, 1, s.time * 3);
    glow(c, "#cd8cff", 0, 0, 247);
    circle(c, "#180734", 0, 0, 58);
    for (let n = 0; n < 6; n++) circle(c, "#c6afff", 0, 0, 67 + n * 18, 5, n, n + 2.2);
    c.restore();
  }
  for (const p of s.rocks) {
    if (p.t > 0.63 && near(g, p, p.chip ? 145 : 195)) line(c, "#ff453d", 4, g.x, g.y, p.x, p.y);
    const k = (p.chip ? 0.61 : 1) * (0.55 + p.t * 0.78);
    local(c, p.x, p.y, k, p.j + s.time * 0.5);
    glow(c, "#ff825da0", 0, 0, 102);
    const pts = [];
    for (let j = 0; j < 10; j++) {
      const a = j * 0.628,
        r = 41 + noise(j + p.j) * 21;
      pts.push([r * cos(a), r * sin(a)]);
    }
    for (let j = 0; j < 10; j++)
      poly(
        c,
        ["#a17d94", "#693955", "#703749", "#463253", "#ac7470"][j % 5],
        -8,
        7,
        ...pts[j],
        ...pts[(j + 1) % 10],
      );
    poly(c, "#35213d", -27, -7, 13, -30, 29, 2, 18, 30, -17, 18);
    line(c, "#ff9a61", 5, -34, -18, -8, 5, 13, 1, 17, 28);
    line(c, "#ffdaa4", 2, -8, 5, -1, -11, 13, -18);
    c.restore();
    if (!p.chip) halo(c, p, 69 * k, 0.99, p.t >= 0.72 ? "#ff5a4c" : meta.tone);
  }
  line(c, "#95ecff", 4, g.x - 30, g.y - 12, g.x, g.y, g.x + 30, g.y - 12);
  const a = aim(i),
    x = 500 + (a.x - 500) * 0.34;
  for (const z of [-1, 1]) {
    poly(c, "#11162f", x + 20 * z, 661, x + 44 * z, 510, x + 135 * z, 455, x + 108 * z, 545, x + 238 * z, 661);
    poly(c, "#6577aa", x + 66 * z, 634, x + 45 * z, 515, x + 132 * z, 456, x + 88 * z, 525);
    line(c, meta.tone, 7, x + 37 * z, 616, x + 63 * z, 495, x + 125 * z, 461);
  }
  glow(c, "#c382ff", x, 542, 91);
  circle(c, "#dccaff", x, 542, 38 * (1 - s.cd / 0.53));
  effects(c, s, i, meta.tone, 26);
}
