import {
  arena,
  spawn,
  stepArena,
  fire,
  hit,
  beam,
  burst,
  dist,
  bearing,
  offset,
  target,
  move,
  use,
  tip,
  finish,
  lob,
  incoming,
} from "../roam-kit/battle.js";
export { draw } from "../roam-kit/paint.js";
export const meta = {
  capture: [
    ["#start", "delay:420"],
    ["down:Space", "delay:760", "down:ArrowLeft", "delay:170", "up:ArrowLeft", "delay:220"],
  ],
  title: "雪原堡垒",
  tone: "#84fffe",
  genre: "defense",
  mode: "冰箭守核",
  aim: "turn",
  move: "换位",
  skill: "碎冰",
  pitch: "用冰弩迟滞扑向反应堆的飞翼。集中打掉领头机，或给两翼都挂霜再一并引爆。",
  objective: "拦住三波飞翼，守住身后的反应堆",
  controls: "移动并横拖转向射冰箭，命中减速三秒。碎冰会击碎所有挂霜的飞翼。",
  tip: "橙色警示条越长，敌机离反应堆越近。先给最快的一架挂霜，转火时再碎冰。",
  world: "冷蓝雪山之间的冻湖防线，赤红飞翼迎着极光滑翔，背后是蓝色反应堆。",
  risk: "连续射中同一目标能稳妥击落它，分散射击则能用碎冰收割整群，过早引爆会错过下一批俯冲。",
};
function wave(s) {
  s.wave++;
  s.next = 0;
  for (let j = 0; j < s.wave + 3; j++) {
    const pos = (j % 2 ? 1 : -1) * Math.ceil(j / 2);
    spawn(s, "kite", pos * 2.55, 2 + Math.abs(pos) * 2.1, 5, 0.79, {
      ice: 0,
      cool: 3.4 + j,
      rate: 1.05 + s.wave * 0.25 + 0.15 * (j % 3),
    });
  }
}
export function create() {
  const s = arena("snow", meta.tone, 11, 12, -6, [
    [-10, 2, 0.82],
    [9, -2, 1.1],
    [-8, 8, 1.24],
  ]);
  s.specials = [{ kind: "reactor", x: 0, z: -10, r: 1.55 }];
  s.wave = 0;
  s.reactor = 5;
  wave(s);
  report(s);
  return s;
}
function report(s) {
  s.progress = "第 " + s.wave + " 波 · 堆 " + s.reactor + "/5";
  s.meter = "挂霜 " + s.mobs.filter((m) => m.hp && m.ice > 0).length;
}
export function step(s, i, dt) {
  if (!stepArena(s, i, dt)) return;
  if (i.fire && fire(s, 0.39)) {
    const m = target(s);
    beam(s, s.p, m || offset(s.p, 25, s.yaw));
    if (m) {
      m.ice = 3;
      hit(s, m, 1);
    }
  }
  if (i.skill && s.mobs.some((m) => m.ice > 0 && m.hp) && use(s, 4.5)) {
    let n = 0;
    for (const m of s.mobs) if (m.ice > 0 && hit(s, m, 6)) n++;
    tip(s, "碎冰 · 击落 " + n + " 架");
  }
  const reactor = s.specials[0];
  for (const m of s.mobs) {
    if (!m.hp) continue;
    m.ice = Math.max(0, m.ice - dt);
    const d = dist(m, reactor);
    move(s, m, bearing(m, reactor) + 0.24 * Math.sin(m.id + 2 * s.t), m.rate * dt * (m.ice > 0 ? 0.24 : 1));
    m.warn = Math.max(0, 1 - d / 8);
    if ((m.cool -= dt) <= 0 && m.ice === 0) {
      lob(s, m, bearing(m, s.p), 5.55, 10);
      m.cool = 5.2;
    }
    if (d < 1.46) {
      m.hp = 0;
      burst(s, m, "#ff5975");
      s.reactor = Math.max(0, s.reactor - 1);
      tip(s, "飞翼撞击 · 堆体受损");
    }
  }
  incoming(s, dt);
  report(s);
  if (!s.hp || !s.reactor) finish(s, false, s.hp ? "反应堆失守，给最快的飞翼挂霜" : "装甲破碎，侧移避开来袭炮弹");
  else if (!s.mobs.some((m) => m.hp)) {
    if (s.wave === 3) finish(s, true, "三波攻势瓦解，反应堆安全");
    else {
      s.next += dt;
      tip(s, "下一波将至 · 观察雷达");
      if (s.next >= 1.8) {
        wave(s);
        s.ready = 1;
      }
    }
  }
}
