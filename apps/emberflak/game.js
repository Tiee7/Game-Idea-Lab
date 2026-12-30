import {
  base,
  burst,
  cap,
  circle,
  effects,
  field,
  finish,
  floor,
  glow,
  grad,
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
  weapon,
} from "../sight-kit/foundry.js";
export const meta = {
  title: "落日防空",
  tone: "#ffcd69",
  mode: "港湾防空",
  genre: "defense",
  aim: "direct",
  move: "调炮",
  skill: "清空",
  pitch: "截击金港上空的轰炸机，瞄准机体阻止投弹，或在弹雨中布下滞留的破片网。",
  objective: "守住金港，撑过十二架重型轰炸机的空袭",
  controls: "移动炮座可缩短同侧弹道，按住开炮布网，清空可瞬间引爆所有落弹。",
  tip: "机腹亮起即将投弹。让快降到城里的炸弹先进入破片网，空袭密集时再清空。",
  world: "夕照中的橘色港口，成列工业吊车和黑色机翼从港湾上空掠过。",
  risk: "每架轰炸机都能投下两轮炸弹。提前打飞机可减少威胁，等投弹后再防守能用一发拦下多枚炸弹。",
};
function launch(s, j) {
  const v = (j % 2 ? -1 : 1) * (91 + j * 5);
  s.planes.push({
    id: j,
    x: j === 0 ? 455 : j === 1 ? 818 : v < 0 ? 1080 : -80,
    y: 98 + ((j * 67) % 163),
    v,
    born: s.time,
    drop: j === 0 ? 1.25 : j === 1 ? 2.1 : 3.5,
    hp: 2,
  });
}
export function create() {
  const s = { ...base(7, "敌机 0/12", "炮位 50%"), planes: [], bombs: [], net: [], count: 2, next: 2.3 };
  launch(s, 0);
  launch(s, 1);
  return s;
}
const gun = (s) => ({ x: 500 + 416 * s.px, y: 541 + 66 * s.py });
export function step(s, i, d) {
  if (s.state !== "play") return;
  const a = tick(s, i, d, 8),
    g = gun(s);
  if (s.count < 12 && s.time > s.next) {
    launch(s, s.count++);
    s.next += 2.62 - s.count * 0.098;
  }
  if (i.fire && s.cd <= 0) {
    shoot(s, 0.5);
    const flight = 0.07 + Math.hypot(a.x - g.x, a.y - g.y) / 2400;
    s.net.push({ ...a, start: g, flight, t: -flight, caught: [] });
  }
  if (a.special) {
    for (const b of s.bombs) {
      burst(s, b);
      s.score += 25;
    }
    s.bombs = [];
    s.pulse = 0.45;
  }
  s.pulse = max(0, (s.pulse || 0) - d);
  for (const n of s.net) n.t += d;
  for (const p of s.planes) {
    p.x += p.v * d;
    for (const n of s.net)
      if (n.t >= 0 && near(n, p, 104) && !n.caught.includes(p.id) && p.hp) {
        n.caught.push(p.id);
        p.hp--;
        hit(s, p.hp ? 0 : 120);
        burst(s, p, "#ffb258", p.hp ? 0.5 : 1.5);
      }
    if (p.hp && s.time > p.drop + p.born && p.x > 59 && p.x < 941) {
      p.drop += 2.2;
      for (const dir of [-1, 1]) s.bombs.push({ x: p.x, y: p.y, vx: dir * 24 });
    }
  }
  s.planes = s.planes.filter((p) => p.hp && p.x > -120 && p.x < 1120);
  s.bombs = s.bombs.filter((b) => {
    b.y += d * (86 + s.count * 3.7);
    b.x = cap(b.x + b.vx * d, 29, 971);
    if (s.net.some((n) => n.t >= 0 && near(n, b, 97))) {
      hit(s, 25);
      burst(s, b);
      return false;
    }
    if (b.y > 475) {
      hurt(s);
      burst(s, b, "#fd612e", 1.7);
      return false;
    }
    return true;
  });
  s.net = s.net.filter((n) => n.t < 0.56);
  s.meter = "炮位 " + floor(g.x / 10) + "%";
  s.progress = "离场 " + (s.count - s.planes.length) + "/12";
  s.hint = s.bombs.some((b) => b.y > 350) ? "低空告急，拦截落弹" : "瞄准机头前方，提前布网";
  if (!s.hp) finish(s, false, "港区失守。留一次清空应对低空弹群。");
  else if (s.count === 12 && !s.planes.length && !s.bombs.length) finish(s, true, "末班轮渡安全离港。");
}
export function draw(c, s, w, h, i) {
  field(c, w, h);
  sky(c, "#413871", "#df5962", "#ffb35c", "#ffde87", "#34203a");
  local(c, 723, 280);
  glow(c, "#ffa95d", 0, 0, 290);
  circle(c, "#fff4be", 0, 0, 108);
  c.restore();
  for (let j = 0; j < 32; j++) {
    const x = ((noise(j) * 1350 + s.time * 7) % 1350) - 270,
      y = noise(j + 8) * 320;
    poly(c, "#ffca9068", x, y, x + 56, y - 10, x + 129, y - 6, x + 185, y - 16, x + 270, y);
  }
  for (let j = 0; j < 65; j++) {
    const x = j * 16,
      y = 460 - noise(j) * 84;
    rect(c, "#af505a", x, y, 19, 467 - y);
    for (let k = 0; k < 2; k++) rect(c, "#ffc372", x + 4 + k * 6, y + 6, 3, 6);
  }
  rect(c, grad(c, 467, 650, "#ffa966", "#532b48"), 0, 467, 1000, 190);
  for (let j = 0; j < 150; j++)
    rect(c, "#ffd2749b", noise(j) * 1000, 470 + noise(j + 82) * 150, noise(j + 26) * 68, 2);
  for (const x of [54, 252, 893]) {
    line(c, "#4e2442", 16, x - 33, 505, x, 389, x + 33, 505);
    line(c, "#482441", 11, x - 42, 407, x + 124, 365);
    line(c, "#482441", 4, x - 40, 407, x, 349, x + 124, 365, x + 124, 420);
    rect(c, "#482441", x - 26, 386, 45, 29);
  }
  for (const p of s.planes) {
    local(c, p.x, p.y, p.v > 0 ? 1 : -1);
    if (p.v < 0) c.scale(1, -1);
    line(c, "#ffca9da1", 5, -146, 2, -21, 1);
    poly(
      c,
      "#241d36",
      -56,
      5,
      -68,
      -27,
      -56,
      -28,
      -37,
      -9,
      8,
      -11,
      -24,
      -40,
      -4,
      -40,
      39,
      -12,
      64,
      -7,
      76,
      3,
      57,
      11,
      27,
      12,
      -21,
      34,
      -39,
      33,
      -6,
      10,
    );
    poly(c, "#544166", -39, -8, 53, -7, 67, 0, -54, 3);
    line(c, "#ffdd89", 5, 39, -6, 55, -6);
    line(c, "#ff5b39", 6, -50, -10, -58, -23);
    if (p.drop + p.born - s.time < 0.92) glow(c, "#fff952", 8, 12, 35);
    c.restore();
  }
  for (const b of s.bombs) {
    line(c, "#b03937aa", 3, b.x, b.y, cap(b.x + (b.vx * (475 - b.y)) / (86 + s.count * 3.7), 29, 971), 475);
    local(c, b.x, b.y);
    circle(c, "#ffef95", 0, 0, 19);
    rect(c, "#53213d", -8, -22, 16, 29);
    circle(c, "#ef3425", 0, 4, 8);
    c.restore();
  }
  const g = gun(s);
  line(c, "#fff6b7", 5, g.x - 22, g.y, g.x, g.y - 17, g.x + 22, g.y);
  for (const n of s.net) {
    if (n.t < 0) {
      const f = -n.t / n.flight;
      line(c, "#fff9ae", 5, n.start.x, n.start.y, n.x * (1 - f) + n.start.x * f, n.y * (1 - f) + n.start.y * f);
    } else {
      c.globalAlpha = cap(1.4 - n.t * 2.5);
      glow(c, "#fff392", n.x, n.y, 95);
      circle(c, "#fff1a6", n.x, n.y, 90, 3);
      for (let j = 0; j < 11; j++)
        circle(c, "#51243a88", n.x + sin(j * 7) * 62, n.y + sin(j * 157) * 55, 7 + noise(j) * 18);
      c.globalAlpha = 1;
    }
  }
  if (s.pulse) line(c, "#fff6bc", 13, 0, s.pulse * 1250, 1000, s.pulse * 1250);
  weapon(c, s, i, meta.tone, "flak", 1 - s.cd / 0.5);
  effects(c, s, i, meta.tone, 28);
}
