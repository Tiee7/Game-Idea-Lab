import {
  base,
  burst,
  cap,
  circle,
  cos,
  effects,
  field,
  finish,
  grad,
  hit,
  hurt,
  label,
  line,
  local,
  max,
  min,
  near,
  poly,
  ray,
  rect,
  shoot,
  sky,
  tick,
  weapon,
} from "../sight-kit/foundry.js";
export const meta = {
  title: "赤廊突入",
  tone: "#ffd56c",
  mode: "破门突击",
  genre: "fps",
  aim: "direct",
  move: "进退",
  skill: "强装填",
  pitch: "端起泵动霰弹枪闯过四间封锁室。贴身轰散冲锋队，或退回远端逐发装填？",
  objective: "击退甲兵，用霰弹枪突破四道封锁",
  controls: "前推近身增伤，横移避开火线。拖动扫射，停火逐发装填，强装填瞬间补满。",
  tip: "红色照射带锁死后横移。只剩一发时，等敌人靠近或主动逼近再开火。",
  world: "透视红廊里排列着警示斜纹、层叠发光门框与戴面甲的突击机甲。",
  risk: "逼近能打出散射加成，却缩短敌人的出枪时间。保留一次强装填给最后两名重装兵。",
};
function enter(s) {
  s.room++;
  s.pack = [];
  s.wait = 0;
  for (let j = 0; j <= s.room + 1; j++)
    s.pack.push({
      lane: (j % 3) - 1,
      x: 500 + 204 * ((j % 3) - 1),
      y: 300,
      z: 0.5,
      hp: s.room >= 3 && j >= 3 ? 5 : 3,
      t: -max(0, j - 2) * 1.7,
      cycle: 2.1 + ((j + s.room) % 3) * 0.54,
    });
}
export function create() {
  const s = { ...base(6, "封锁 1/4", "霰弹 5"), room: 0, rounds: 5, load: 0 };
  enter(s);
  return s;
}
export function step(s, i, d) {
  if (s.state !== "play") return;
  const a = tick(s, i, d, 6);
  if (s.wait) {
    s.wait = max(0, s.wait - d);
    if (!s.wait) enter(s);
  }
  if (a.special) {
    s.rounds = 5;
    s.load = 0;
  }
  for (const p of s.pack) {
    p.hit = max(0, (p.hit || 0) - d);
    p.t += d * (1 - s.py * 0.25);
    p.z = cap(p.t * 0.34 + 0.26 - s.py * 0.24);
    p.x = 500 + (156 + 156 * p.z) * p.lane - s.px * 96;
    p.y = 249 + 95 * p.z;
    if (p.t > p.cycle - 0.57 && p.dx === undefined) p.dx = s.px;
  }
  if (i.fire && s.rounds && !s.cd) {
    shoot(s, 0.48);
    s.rounds--;
    s.load = 0;
    for (let j = -2; j <= 2; j++)
      ray(s, { x: 550, y: 522 }, { x: a.x + j * 38, y: a.y + cos(j * 11 + s.time) * 33 });
    for (const p of s.pack)
      if (p.t >= 0 && near(a, p, 125)) {
        p.hp -= near(a, p, 79) ? (p.z >= 0.67 ? 4 : 2) : 1;
        hit(s, p.hp <= 0 ? 125 : 0);
        p.hit = 0.14;
        burst(s, p, "#ff9343", p.hp <= 0 ? 1.2 : 0.4);
      }
  } else if (!s.cd && s.rounds < 5 && (s.load += d) > 0.42) {
    s.rounds++;
    s.load = 0;
    s.fx = "hit";
  }
  s.pack = s.pack.filter((p) => p.hp > 0);
  for (const p of s.pack)
    if (p.t >= p.cycle) {
      if (Math.abs(p.dx - s.px) < 0.53) hurt(s);
      ray(s, p, { x: 500 + (p.dx - s.px) * 310, y: 616 }, "#ff6956");
      p.t = 0.37;
      delete p.dx;
    }
  if (!s.hp) finish(s, false, "防线封锁。火线亮起后向其侧面冲刺。");
  else if (!s.pack.length && !s.wait) {
    if (s.room >= 4) finish(s, true, "突破成功，警戒室解除封锁。");
    else {
      s.wait = 0.77;
      s.hp = min(s.maxHp, s.hp + 1);
    }
  }
  s.progress = "封锁 " + s.room + "/4";
  s.meter = "霰弹 " + s.rounds + " / 5";
  s.hint = s.wait ? "前进！修复一点护甲" : s.rounds ? "靠近后霰弹伤害翻倍" : "正在装填，横移避开红区";
}
export function draw(c, s, w, h, i) {
  field(c, w, h);
  sky(c, "#140f26", "#8c3540", "#251327", "#211a31");
  const x = 500 - s.px * 96;
  for (let j = 0; j <= 4; j++) {
    const z = 1 / (j * 0.45 + 1 + s.py * 0.14 + s.wait * 0.36),
      dx = 680 * z,
      top = 240 - 314 * z,
      bottom = 240 + 493 * z;
    const room = s.room % 2 ? "#783336" : "#364359";
    rect(c, "#13162a", x - dx, top, dx * 2, bottom - top);
    rect(c, room, x - dx + 8, top + 10, dx * 2 - 16, bottom - top - 25);
    rect(c, "#261b2d", x - dx + 27, top + 24, dx * 2 - 54, bottom - top - 58);
    for (const b of [-1, 1]) {
      const bx = x + b * dx;
      line(
        c,
        "#ff653a",
        9,
        bx - b * 24,
        top + 150 * z,
        bx - b * 24,
        top + 52 * z,
        bx - b * 54,
        top + 25,
        x + b * 86,
        top + 25,
      );
      line(
        c,
        "#ffe3b3",
        3,
        bx - b * 24,
        top + 151 * z,
        bx - b * 24,
        top + 52 * z,
        bx - b * 54,
        top + 25,
        x + b * 86,
        top + 25,
      );
      rect(c, room, bx - b * 57, 248, b * 57, 152 * z);
      for (let k = 0; k < 4; k++) line(c, "#ffab56", 6, bx - b * 45, 264 + 19 * k, bx - b * 30, 255 + 19 * k);
    }
  }
  const gap = s.wait ? 200 * (1 - s.wait / 0.77) : 0;
  for (const b of [-1, 1]) rect(c, "#3d303c", x + b * (gap + 4), 174, b * 190, 201);
  label(c, x, 163, "0" + s.room, "#ffbf6a", 40);
  poly(
    c,
    grad(c, 371, 650, "#554451", "#170f20"),
    0,
    417,
    x - 201,
    370,
    x + 201,
    370,
    1000,
    417,
    1000,
    650,
    0,
    650,
  );
  for (const b of [-2, -1, 1, 2]) line(c, "#db7455", 5, x + b * 65, 370, x + b * 380, 650);
  for (const p of [...s.pack].reverse())
    if (p.t >= 0) {
      const k = 0.64 + p.z * 0.58;
      local(c, p.x, p.y, k);
      c.save();
      c.scale(1, 0.3);
      circle(c, "#111223", 0, 387, 59);
      c.restore();
      for (const b of [-1, 1]) {
        line(c, "#142335", 31, b * 17, 40, b * 27, 108);
        line(c, "#b25c3e", 12, b * 25, 67, b * 27, 87);
        line(c, "#0a1526", 38, b * 34, -9, b * 47, 27);
        rect(c, "#b75f37", b * 28, -26, b * 28, 32);
      }
      poly(c, p.hit ? "#fff3cb" : "#687689", -39, -31, 39, -31, 22, 60, -22, 60);
      poly(c, "#1c2a40", -31, -2, 2, 18, 30, -1, 18, 46, -19, 46);
      rect(c, "#16202e", -27, -64, 54, 50);
      rect(c, "#dd7145", -24, -70, 48, 18);
      line(c, "#ff3439", 8, -18, -44, 18, -44);
      circle(c, "#11172a", -22, 12, 18);
      circle(c, "#ffba56", -22, 12, 10, 4);
      for (let j = 0; j < p.hp; j++) rect(c, meta.tone, -7 * p.hp + j * 14, -84, 11, 6);
      c.restore();
      if (p.dx !== undefined) {
        const b = 500 + (p.dx - s.px) * 310;
        poly(c, "#ff382957", p.x, p.y, b + 164, 650, b - 164, 650);
        line(c, "#ff644a", 3, p.x, p.y, b, 650);
      }
    }
  weapon(c, s, i, meta.tone, "pump", s.rounds / 5);
  effects(c, s, i, meta.tone, 47);
}
