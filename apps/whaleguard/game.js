import { advance, sortie, spark, fire, finish, damage, testHit, sin, cos, abs, trace } from "../salvo/armor.js";
import { atelier, pilot, fire as red, ice, sun, ink, milk, grain } from "../salvo/paint.js";
export const meta = {
  title: "云鲸护航",
  tone: "#7effca",
  mode: "天鲸护送",
  aim: "direct",
  move: "掠翼",
  skill: "掠切",
  pitch: "猎艇的钩索正在拖慢云鲸。扫射快艇，或从空中掠过，用翼刃斩断成束的钩索。",
  objective: "护送云鲸飞越一千米高空猎场",
  controls: "瞄准两侧飞艇射击。向挂索的飞艇靠近再点掠切，能切断附近的拖索并击落飞艇。",
  tip: "蓝鲸越慢，下一批猎艇越容易追上。优先击落已经挂索的目标，清空拖索即可恢复航速。",
  world: "暖粉天空下成群浮岛从鲸腹下方掠过。淡蓝鲸背拖着流光，两边海盗飞艇亮起红灯。",
  risk: "提前击落一侧猎艇，另一侧可能已经挂索。留住翼刃来救回速度，避免鲸背持续受伤。",
};
function ship(n) {
  return { x: n % 2 ? 865 : 135, y: 150 + (n % 4) * 44, hp: 5, age: 0, id: n };
}
export function create() {
  return {
    ...sortie(9),
    boats: [ship(0), ship(1)],
    n: 2,
    next: 1.8,
    travel: 0,
    slash: 0,
    stress: 0,
    progress: "航程 0 米",
    meter: "钩索 0",
  };
}
export function step(s, i, dt) {
  if (s.state !== "play" || !(dt > 0)) return;
  const cast = advance(s, i, dt, 520);
  s.ready = Math.min(1, s.ready + dt / 3.3);
  s.slash -= dt;
  if ((s.next -= dt) < 0) {
    if (s.boats.length < 6) s.boats.push(ship(s.n++));
    s.next = s.travel > 540 ? 1.17 : 1.64;
  }
  for (const a of s.boats) {
    a.age += dt;
    a.x = (a.id % 2 ? 810 : 190) + 85 * sin(a.age * 1.6 + a.id);
    a.y = 123 + (152 * (a.id % 4)) / 3 + sin(a.age * 2.2) * 36;
    a.hooked = a.age >= 2.9;
  }
  if (cast && s.ready >= 1) {
    s.slash = 0.3;
    s.fx = "skill";
    s.ready = 0;
    for (const a of s.boats)
      if (abs(a.x - s.x) < 228) {
        a.hp = 0;
        trace(s, [s.x, s.y], [a.x, a.y], ice, 10, 0.28);
      }
  }
  if (i.fire && s.fireIn <= 0) {
    fire(s, 0.14, ice);
    const a = s.boats.find((a) => a.hp > 0 && testHit(s, a.x, a.y, 95, 61));
    if (a) {
      s.fx = "hit";
      a.hp--;
      spark(s, ...s.aim, sun, 6);
    }
  }
  for (const a of s.boats)
    if (a.hp <= 0) {
      s.score += 120;
      s.fx = "kill";
      spark(s, a.x, a.y, sun);
    }
  s.boats = s.boats.filter((a) => a.hp > 0);
  const hooks = s.boats.filter((a) => a.hooked).length;
  s.stress += dt * hooks;
  if (s.stress > 1.9) {
    s.stress = 0;
    damage(s);
  }
  s.travel += dt * Math.max(2, 37 - hooks * 14);
  s.progress = "航程 " + Math.floor(Math.min(1000, s.travel)) + " 米";
  s.meter = "钩索 " + hooks;
  s.hint = hooks ? "云鲸受困，向红索靠近后掠切" : "阻止两侧的飞艇抛索";
  finish(s, s.travel >= 1000, "云鲸抵达新家园", "钩索撕裂了鲸背");
}
export function draw(ctx, s, w, h, i) {
  const b = atelier(ctx, w, h),
    { g, shape, line, oval, box, glow, fade, bar, local } = b;
  fade("#3e4795", "#e794a4", "#ffdd99", "#b56c8c");
  local(650, 170, 1, () => {
    glow(0, 0, 210, sun);
    oval(milk, 0, 0, 100);
  });
  for (let j = 0; j < 48; j++) {
    let x = grain(j) * 1000,
      y = 235 + ((j * 97 + s.travel * 0.28) % 378),
      r = grain(j + 85) * 100 + 42;
    oval("#ffdcbe90", x, y, r, r * 0.28);
    oval("#ffecce8a", x + r * 0.18, y - r * 0.18, r * 0.62, r * 0.31);
  }
  for (let j = 0; j < 6; j++) {
    const x = 90 + grain(j) * 781,
      y = 289 + ((s.travel * 0.42 + 179 * j) % 355);
    local(x, y, y / 750, () => {
      shape("#925175", [-135, 0, 126, 0, 36, 84, 16, 125, -16, 75, -48, 90]);
      oval("#4b8789", 0, -3, 131, 25);
      oval("#83cf99", 0, -13, 116, 15);
      for (let k = 0; k < 6; k++)
        shape("#2e606b", [-64 + k * 27, -22, -43 + k * 27, -22, -57 + k * 27, -54 - grain(k) * 60]);
    });
  }
  const y = 239 + sin(s.t * 2) * 17;
  local(500, y, 1.06, () => {
    for (const d of [-1, 1]) {
      g.save();
      g.scale(d, 1);
      shape("#227596", [20, 40, 181, 68 + sin(s.t * 2) * 26, 124, 7, 34, -47], 4);
      line(ice, 5, 152, 49 + sin(s.t * 2) * 24, 107, 23, 58, 14);
      g.restore();
    }
    oval("#283961", 0, 0, 100, 123, 4);
    oval("#3d88ae", 0, -24, 97, 99);
    oval("#72dbdc", 0, -54, 83, 63);
    oval("#aadedd", 0, -72, 65, 39);
    for (const a of [-1, 1]) for (let j = 0; j < 5; j++) oval(ice, a * (48 - 5 * j), j * 16 - 29, 6, 4);
    shape("#346691", [-30, 61, 0, 131, -94, 116, -59, 151, 0, 166, 65, 153, 101, 112, 6, 132, 31, 55]);
    line(ice, 4, -89, 121, 0, 151, 95, 117);
  });
  for (const a of s.boats) {
    if (a.hooked) line(red, 5, 500, y, a.x, a.y);
    local(a.x, a.y, 1, () => {
      oval("#a1373c", 0, -7, 62, 28, 4);
      oval("#ff7957", -5, -14, 54, 17);
      for (const k of [-33, 0, 33]) line("#653345", 5, k, -31, k, 29);
      shape(ink, [-49, 13, 49, 13, 30, 43, -25, 43]);
      oval(sun, 0, 28, 9);
      if (a.hooked) glow(0, 28, 41, red);
    });
    bar(a.x, a.y - 51, a.hp / 5, 78);
  }
  if (s.slash > 0) oval("#77ffff77", s.x, s.y, 222, 41, 4, milk);
  pilot(b, s, i, meta.tone, "jet");
}
