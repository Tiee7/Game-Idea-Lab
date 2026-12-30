import {
  arena,
  spawn,
  stepArena,
  fire,
  hit,
  beam,
  dist,
  bearing,
  offset,
  target,
  move,
  hurt,
  use,
  tip,
  finish,
  clear,
  TAU,
} from "../roam-kit/battle.js";
export { draw } from "../roam-kit/paint.js";
export const meta = {
  capture: [
    ["#start", "delay:420"],
    ["#skill", "down:d", "delay:380", "up:d", "down:Space", "delay:550"],
  ],
  title: "墓园霆链",
  tone: "#61e5ff",
  genre: "survivors",
  mode: "连锁灭魂",
  aim: "turn",
  move: "游走",
  skill: "聚魂",
  pitch: "引诱游魂挤向避雷针，再开火引发连锁闪电。多等半秒能多电几只，也可能被围。",
  objective: "游走躲过自爆，在四十秒内击破二十四只游魂",
  controls: "移动并横拖转向，雷枪最多串联五只游魂。聚魂会在前方放下诱饵。",
  tip: "发红的游魂将要自爆，倒退保持距离。射击聚集的幽灵能快速充回聚魂。",
  world: "紫月下的墓碑与尖顶教堂，游魂从四周飘来，蓝色电流在墓园跳跃。",
  risk: "游魂稀疏时先开火可能只击伤一只。绕过墓碑重新聚拢敌群，连杀可更早放下下一根诱饵。",
};
function add(s, x, z) {
  spawn(s, "wraith", x, z, 4, 0.64, { charge: 0 });
}
export function create() {
  const s = arena("crypt", meta.tone, 11, 11, -5, [
    [-6, -2, 0.9],
    [6, 1, 0.72],
    [-3, 6, 0.92],
    [4, -8, 0.75],
  ]);
  for (let j = -2; j <= 2; j++) add(s, j * 1.85, 2 + Math.abs(j) * 1.7);
  s.next = 3;
  s.round = 0;
  report(s);
  return s;
}
function report(s) {
  s.progress = "灭魂 " + Math.min(24, s.kills) + "/24";
  s.meter = "雷暴 " + Math.ceil(Math.max(0, 40 - s.t)) + "秒";
}
export function step(s, i, dt) {
  if (!stepArena(s, i, dt, 4)) return;
  if (s.t >= s.next) {
    const a = (s.round++ * 2.4) % TAU;
    for (let j = -1; j <= 1; j++) {
      const p = offset({ x: 0, z: 0 }, 9.8, a + j * 0.38);
      add(s, p.x, p.z);
    }
    s.next += 2.55;
  }
  if (i.skill && use(s, 7)) {
    const rod = { ...s.p, kind: "rod", r: 0.9, ttl: 3.6 };
    move(s, rod, s.yaw, 4.8);
    s.specials = [rod];
    tip(s, "诱饵生效 · 游魂聚集");
  }
  const rod = s.specials[0];
  if (rod && (rod.ttl -= dt) <= 0) s.specials = [];
  if (i.fire && fire(s, 0.54)) {
    let a = s.p,
      b = target(s);
    const struck = [];
    while (b && struck.length < 5) {
      beam(s, a, b, s.tone, true);
      struck.push(b);
      if (hit(s, b, 2)) s.ready = Math.min(1, s.ready + 0.09);
      a = b;
      b = s.mobs
        .filter((m) => m.hp > 0 && !struck.includes(m) && dist(a, m) < 3.7 && clear(s, a, m))
        .sort((x, y) => dist(a, x) - dist(a, y))[0];
    }
    if (!struck.length) beam(s, s.p, offset(s.p, 20, s.yaw), s.tone, true);
    if (struck.length >= 3) tip(s, "霆链 · 串联 " + struck.length + " 只", 0.8);
  }
  for (const m of s.mobs) {
    if (!m.hp) continue;
    const to = rod || s.p;
    if (dist(m, to) > 0.34) {
      const arc = clear(s, m, to) ? 0.12 : 1.12;
      move(s, m, bearing(m, to) + arc * (m.id % 2 ? 1 : -1), dt * (rod ? 4 : 1.88));
    }
    if (!rod && dist(m, s.p) < 1.56) m.charge += dt;
    else m.charge = Math.max(0, m.charge - 2 * dt);
    m.warn = m.charge / 0.82;
    if (m.warn >= 1) {
      hurt(s, 24);
      hit(s, m, 4, "#ff428b", false);
    }
  }
  report(s);
  if (s.kills >= 24) finish(s, true, "游魂溃散，墓园重归寂静");
  else if (!s.hp || s.t >= 40)
    finish(s, false, !s.hp ? "红光亮起时退半步，绕碑避开自爆" : "错过雷暴，利用诱饵成群串联");
}
