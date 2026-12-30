import { advance, sortie, spark, fire, finish, damage, testHit, sin, cos, abs, trace } from "../salvo/armor.js";
import { atelier, pilot, fire as red, ice, sun, ink, milk, grain } from "../salvo/paint.js";
export const meta = {
  title: "鸦巷夜巡",
  tone: "#d2a3ff",
  mode: "霰弹狩猎",
  aim: "direct",
  move: "游走",
  skill: "诱饵",
  pitch: "雨夜追猎机械狼。双管霰弹在近处能轰穿整群，换弹的空当留下诱饵让狼扑空。",
  objective: "用双管霰弹歼灭十八头机械狼",
  controls: "瞄准狼群开火，两枪后自动装填。点诱饵吸引追击，再移动到安全位置。",
  tip: "弹丸会同时打中准星附近的几头狼。等它们靠近诱饵再打，少把两发子弹都浪费在远处。",
  world: "紫色商店灯牌和积水倒影映亮屋顶雨巷。猎手转身开枪，金属猎犬跃过天台。",
  risk: "远距离安全却要花两发，等狼聚集后再开火更划算。过晚诱敌可能来不及躲扑击。",
};
function wolf(j) {
  return { x: 130 + ((j * 367 + 53) % 744), y: 176 + 21 * (j % 3), hp: 2, z: 0, id: j };
}
export function create() {
  return {
    ...sortie(6),
    pack: [wolf(0), wolf(1), wolf(2)],
    spawned: 3,
    next: 2.5,
    ammo: 2,
    reload: 0,
    lure: 0,
    hunted: 0,
    progress: "猎杀 0/18",
    meter: "双管 2",
  };
}
export function step(s, i, dt) {
  if (s.state !== "play" || !(dt > 0)) return;
  const cast = advance(s, i, dt, 333);
  s.ready = Math.min(1, s.ready + dt / 5.6);
  s.lure -= dt;
  if (cast && s.ready >= 1) {
    s.ready = 0;
    s.lure = 2.9;
    s.lx = s.x;
    s.fx = "skill";
  }
  if (s.spawned < 18 && (s.next -= dt) <= 0) {
    s.pack.push(wolf(s.spawned++));
    s.next = s.spawned % 3 ? 0.46 : 2.86;
  }
  if (s.ammo === 0 && (s.reload -= dt) <= 0) {
    s.ammo = 2;
    s.fx = "reload";
  }
  if (i.fire && s.ammo && s.fireIn <= 0) {
    fire(s, 0.32, sun, 9);
    for (let j = -2; j <= 2; j++)
      trace(s, [s.x + 30, s.y - 26], [s.aim[0] + j * 63, s.aim[1] + sin(j) * 28], sun, 3);
    if (!--s.ammo) s.reload = 1.22;
    for (const a of s.pack)
      if (testHit(s, a.x, a.y, 128, 59)) {
        a.hp -= a.y >= 305 ? 2 : 1;
        spark(s, a.x, a.y, red);
        if (a.hp <= 0) {
          s.hunted++;
          s.score += 100;
          s.fx = "kill";
        }
      }
  }
  s.pack = s.pack.filter((a) => a.hp > 0);
  for (const a of s.pack) {
    a.z += dt * (0.177 + 0.018 * (a.id % 3));
    if (a.z < 0.8) a.x += ((s.lure > 0 ? s.lx : s.x) - a.x) * dt * 0.53 + sin(s.t * 3.2 + a.id) * dt * 73;
    a.y = 181 + 229 * a.z + 25 * sin(a.id) - 13 * abs(sin(s.t * 7));
    if (a.z >= 1) {
      if (abs(a.x - s.x) < 168 && !(s.lure > 0 && abs(a.x - s.lx) < 199)) damage(s);
      a.z = 0.14;
      a.x = a.x < 500 ? 860 : 140;
    }
  }
  s.progress = "猎杀 " + s.hunted + "/18";
  s.meter = s.ammo ? "双管 " + s.ammo : "装填 " + s.reload.toFixed(1);
  s.hint =
    s.lure > 0 ? "趁狼群聚拢，瞄准一枪多杀" : s.ammo ? "近处一击必杀，注意红色扑击圈" : "换弹中，移动避开扑击";
  finish(s, s.hunted >= 18, "街区恢复安静", "被狼群追上，装填时要继续移动");
}
export function draw(ctx, s, w, h, i) {
  const b = atelier(ctx, w, h),
    { g, shape, line, oval, box, glow, fade, bar, local } = b;
  fade("#190f42", "#b15dcb", "#301e53", "#131832");
  local(420, 85, 1, () => {
    oval("#fff2dc", 0, 0, 49);
    oval("#693077", 13, -14, 44);
  });
  for (let j = 0; j < 25; j++) {
    const x = j * 50 - 60,
      y = 121 + grain(j) * 93 - abs(x - 500) * 0.29;
    box(j % 2 ? "#25214c" : "#151737", x, y, 51, 329);
    for (let k = 0; k < 6; k++) box(k % 2 ? "#ff8566" : "#925ed1", x + 9, y + 17 + k * 23, 22, 5);
  }
  shape("#302946", [330, 204, 670, 204, 1500, 600, -500, 600]);
  for (const d of [-1, 1]) {
    const x = 500 + d * 334;
    box("#161630", x - 47, 21, 95, 247);
    box("#cc4980", x - 36, 34, 72, 207);
    for (let j = 0; j < 3; j++) b.gem(x, 76 + 61 * j, 18, sun);
    glow(x, 251, 95, "#ff4a75");
    line(ice, 6, 500 + d * 172, 204, 500 + d * 722, 535);
    for (let j = 0; j < 76; j++) {
      const y = 285 + j * 4;
      box(j % 2 ? "#ff64ae55" : "#433353", x - 30 + grain(j) * 56, y, 78 * grain(j + 7), 3);
    }
  }
  for (let j = 0; j < 140; j++) {
    const x = grain(j) * 1030,
      y = (s.t * 555 + j * 103) % 600;
    line("#a3ceff6a", 1.4, x, y, x - 5, y + 23);
  }
  if (s.lure > 0) {
    oval("#42f6ff40", s.lx, 448, 175, 34, 3, ice);
    for (let j = 0; j < 8; j++) line(ice, 6, s.lx - 26, 360 + j * 10, s.lx + 26, 360 + j * 10);
  }
  for (const a of [...s.pack].sort((a, b) => a.z - b.z)) {
    const pulse = sin(s.t * 12 + a.id) * 22;
    if (a.z > 0.76) b.warning(a.x, s.y, 167, (a.z - 0.76) / 0.24);
    local(a.x, a.y, 0.55 + 0.61 * a.z, () => {
      oval("#110f28aa", 0, 62, 78, 12);
      oval(ink, 0, -22, 56, 47);
      for (const d of [-1, 1]) {
        g.save();
        g.scale(d, 1);
        line(ink, 14, 25, -13, 57, 4, 46, 45 + d * pulse);
        line("#9578bf", 7, 25, -13, 57, 4, 46, 45 + d * pulse);
        shape("#615176", [2, -18, 55, -69, 46, 4, 0, 38], 4);
        shape("#c3bfd5", [10, -15, 43, -49, 33, -1, 2, 7]);
        line(red, 9, 9, 5, 32, -8);
        glow(21, 0, 19, red);
        g.restore();
      }
      shape(ink, [-26, 6, 28, 6, 0, 43]);
      for (const d of [-1, 1]) line(milk, 4, d * 15, 16, d * 10, 29);
    });
  }
  pilot(b, s, i, meta.tone, "hunt");
}
