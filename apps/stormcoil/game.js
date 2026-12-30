import {
  aim,
  base,
  burst,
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
  max,
  near,
  noise,
  poly,
  ray,
  rect,
  shoot,
  sin,
  sky,
  tick,
} from "../sight-kit/foundry.js";
export const meta = {
  title: "雷暴炮台",
  tone: "#a4e7ff",
  mode: "电弧阻击",
  genre: "defense",
  aim: "direct",
  move: "布极",
  skill: "泄雷",
  pitch: "用连锁电弧拦住驶向灯塔的快艇。越发烫的炮管能引出越强的雷击，也会反噬塔身。",
  objective: "阻止二十八艘突袭艇登陆海上灯塔",
  controls: "持续射击令雷电跳到邻艇。移动电极扩大附近传导范围，泄雷会消耗热量轰击全场。",
  tip: "把电极放在最密集的船群旁。接近满热时泄雷，过热会损伤塔身并停火。",
  world: "暴雨中的青黑色海峡，铆钉炮台、岸边航标与敌方汽艇被树枝状闪电照亮。",
  risk: "等船队接近可提高连锁覆盖，最前排也会更快着陆。适时松手让炮管降温，或保留热量等下轮突袭。",
};
function boat(s, z = 0) {
  const j = s.count++;
  s.boats.push({
    j,
    x: 500 + ((j % 4) - 1.5) * 134,
    y: 153 + 287 * z,
    z,
    hp: 3.7 + (j % 5 === 3 ? 2 : 0),
    angle: ((j % 4) - 1.5) * 0.52 + noise(j + 38) * 0.15 - 0.075,
  });
}
export function create() {
  const s = { ...base(7, "突袭 0/28", "热量 0%"), heat: 0, boats: [], next: 1.34, count: 0 };
  for (let j = 0; j < 4; j++) boat(s, 0.53 - j * 0.112);
  return s;
}
const pole = (s) => ({ x: 500 + 390 * s.px, y: 294 + 173 * s.py });
function strike(s, from, p, power) {
  ray(s, from, p, meta.tone);
  p.hp -= power;
  p.stun = 0.12;
  if (p.hp <= 0) {
    hit(s, 130);
    burst(s, p);
  }
}
export function step(s, i, d) {
  if (s.state !== "play") return;
  const a = tick(s, i, d, 6.1);
  if (s.count < 28 && s.time > s.next) {
    boat(s);
    s.next += s.count % 4 === 0 ? 1.91 : 0.48;
  }
  for (const p of s.boats) {
    p.z += d * (0.113 + noise(p.j + 68) * 0.044);
    p.x = 500 + p.angle * (212 + p.z * 219) + sin(s.time * 2 + p.j) * 42;
    p.y = 153 + 287 * p.z;
    p.stun = max(0, (p.stun || 0) - d);
  }
  if (a.special) {
    for (const p of s.boats) strike(s, { x: p.x - 80, y: 0 }, p, 0.32 + 3.85 * s.heat);
    s.heat = 0;
  }
  if (i.fire && !s.cd) {
    shoot(s, 0.171);
    s.heat += 0.085;
    const pool = s.boats.filter((p) => p.hp > 0);
    let from = pool.filter((p) => near(a, p, 69)).sort((x, y) => y.z - x.z)[0];
    if (from) {
      strike(s, { x: 500, y: 529 }, from, 1);
      const used = new Set([from]);
      for (let j = 0; j < 3; j++) {
        const radius = near(from, pole(s), 167) ? 246 : 143;
        const target = pool.find((p) => !used.has(p) && near(from, p, radius));
        if (!target) break;
        strike(s, from, target, 0.81);
        used.add(target);
        from = target;
      }
    } else ray(s, { x: 500, y: 531 }, a, meta.tone);
    if (s.heat >= 1) {
      hurt(s, 2);
      s.cd = 1.7;
      s.heat = 0;
    }
  }
  if (!i.fire) s.heat = max(0, s.heat - d * 0.51);
  s.boats = s.boats.filter((p) => {
    if (p.hp <= 0) return false;
    if (p.z < 1) return true;
    hurt(s);
    burst(s, p);
    return false;
  });
  s.progress = "突袭 " + (s.count - s.boats.length) + "/28";
  s.meter = "热量 " + Math.round(s.heat * 100) + "%";
  s.hint =
    s.cd > 0.25 ? "线圈熔断，紧急维护" : s.heat > 0.72 ? "快过热了，松手或泄雷" : "瞄准电极圈里的快艇，扩大连锁";
  if (!s.hp) finish(s, false, "灯塔被击穿，注意炮管热量和近岸快艇。");
  else if (s.count === 28 && !s.boats.length) finish(s, true, "雷暴平息，海面恢复畅通。");
}
function lightning(c, x, y, u, v, t) {
  const pts = [x, y];
  for (let j = 1; j < 12; j++)
    pts.push(x + ((u - x) * j) / 12 + noise(j + t) * 43 - 21, y + ((v - y) * j) / 12 + noise(j + t + 40) * 22 - 11);
  pts.push(u, v);
  line(c, "#55d9ff77", 13, ...pts);
  line(c, "#ebffff", 4, ...pts);
}
export function draw(c, s, w, h, i) {
  field(c, w, h);
  sky(c, "#10192f", "#546881", "#243c62", "#0a2136");
  for (let j = 0; j < 38; j++) circle(c, "#19233b83", j * 32, noise(j) * 37, noise(j + 9) * 59 + 37);
  lightning(c, 611, -21, 422, 154, i.reduced ? 2 : Math.floor(s.time * 0.8));
  rect(c, grad(c, 148, 650, "#5494a1", "#133560", "#081730"), 0, 148, 1000, 510);
  for (const x of [44, 843]) {
    poly(c, "#19223c", x - 60, 171, x - 12, 107, x + 29, 121, x + 91, 171);
    poly(c, "#0a253b", x - 14, 153, x - 9, 73, x + 9, 73, x + 14, 153);
    rect(c, "#ff9447", x - 9, 67, 18, 13);
    glow(c, "#ffb658", x, 73, 41);
  }
  for (let j = 0; j < 252; j++) {
    const x = noise(j + 44) * 1070 - 42,
      y = 154 + noise(j ** 2 + 12) * 474;
    line(
      c,
      j % 3 ? "#07113244" : "#8febff61",
      1 + y / 172,
      x,
      y,
      x + 27 + 13 * cos(s.time + j),
      y + sin(j + s.time) * 6,
    );
  }
  const g = pole(s);
  circle(c, "#a6ffec5c", g.x, g.y, 165, 3);
  line(c, "#68e2d9", 5, g.x - 11, g.y, g.x + 11, g.y);
  line(c, "#68e2d9", 5, g.x, g.y + 11, g.x, g.y - 11);
  for (const p of [...s.boats].reverse()) {
    local(c, p.x, p.y, 0.48 + p.z * 0.85, sin(s.time * 4 + p.j) * 0.06);
    for (const dir of [-1, 1]) {
      line(c, "#c8ffff78", 6, dir * 41, 43, dir * 79, 17, dir * 116, -34);
      line(c, "#ecffffff", 2, dir * 62, 42, dir * 105, 0);
    }
    poly(c, "#09132e", -62, -1, -34, -11, -25, -46, 32, -46, 42, -13, 61, -3, 38, 39, 0, 54, -42, 41);
    poly(c, p.stun ? "#a6ffff" : "#b54a39", -54, 4, 0, -11, 52, 4, 32, 32, 0, 47, -36, 34);
    poly(c, "#541f3a", 0, -11, 53, 4, 32, 32, 0, 46);
    poly(c, "#ffcb57", -32, -18, -25, -38, 24, -38, 31, -19, 0, -23);
    rect(c, "#21253b", -12, -9, 24, 41);
    circle(c, "#ffc966", 0, -7, 10, 3);
    c.restore();
    if (p.z > 0.7) halo(c, p, 69, p.z);
  }
  for (let j = 0; j < 104; j++) {
    const x = noise(j) * 1100,
      y = (noise(j + 5) * 685 + s.time * 541) % 685;
    line(c, "#cce3ff66", 1, x, y, x - 8, y + 22);
  }
  for (const p of s.rays) lightning(c, p.x, p.y, p.ex, p.ey, p.life);
  const a = aim(i);
  local(c, 500 + (a.x - 500) * 0.16, 660, 1, (a.x - 500) / 1800);
  for (const b of [-1, 1]) {
    poly(c, "#111e39", b * 173, 49, b * 113, -105, b * 69, -165, b * 33, -104, b * 63, 44);
    for (let j = 0; j < 7; j++) {
      const x = b * (85 + j * 5);
      line(c, "#693246", 16, x - 43, -52 - j * 12, x + 41, -56 - j * 12);
      line(c, s.heat > j / 7 ? "#ff8752" : "#6698b4", 7, x - 41, -54 - j * 12, x + 40, -58 - j * 12);
    }
  }
  glow(c, "#72e3ff", 0, -112, 128);
  circle(c, "#ebffff", 0, -133, 16 + 14 * s.heat);
  c.restore();
  effects(c, s, i, meta.tone, 26);
}
