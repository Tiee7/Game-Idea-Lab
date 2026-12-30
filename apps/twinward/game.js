export const size = 7;
export const core = 24;
export const maxCharge = 5;
export const chapters = ["白磷峡", "回声镜窟", "暮环要塞"];
const directions = [
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
];
const arenas = [
  { walls: [16, 18, 30, 32], forge: [8, 12, 42, 48] },
  { walls: [9, 11, 37, 39, 17], forge: [1, 5, 43, 47] },
  { walls: [15, 19, 29, 33, 8, 12], forge: [2, 4, 44, 46] },
];
const waves = [
  [
    [
      { type: "wisp", pos: 1, hp: 1 },
      { type: "wisp", pos: 5, hp: 1 },
    ],
    [
      { type: "warden", pos: 14, hp: 2 },
      { type: "wisp", pos: 34, hp: 1 },
    ],
  ],
  [
    [
      { type: "wisp", pos: 7, hp: 1 },
      { type: "wisp", pos: 47, hp: 1 },
    ],
    [
      { type: "warden", pos: 2, hp: 2 },
      { type: "warden", pos: 46, hp: 2 },
    ],
  ],
  [
    [
      { type: "warden", pos: 0, hp: 2 },
      { type: "wisp", pos: 48, hp: 1 },
    ],
    [
      { type: "warden", pos: 6, hp: 2 },
      { type: "warden", pos: 42, hp: 2 },
    ],
  ],
];
const gates = [
  { id: "sun", a: 10, b: 38 },
  { id: "moon", a: 21, b: 27 },
];
const toXY = (pos) => ({ x: pos % size, y: Math.floor(pos / size) });
const at = (x, y) => y * size + x;
const manhattan = (a, b) => {
  const A = toXY(a),
    B = toXY(b);
  return Math.abs(A.x - B.x) + Math.abs(A.y - B.y);
};

function enemiesFor(chapter, wave) {
  return waves[chapter][wave].map((e, i) => ({ ...e, id: `${chapter}-${wave}-${i}`, max: e.hp }));
}

export function create(seed = 53) {
  return {
    version: 1,
    seed,
    phase: "ready",
    chapter: 0,
    wave: 0,
    round: 0,
    actions: 0,
    turn: 0,
    score: 0,
    best: 0,
    coreHp: 6,
    coreMax: 6,
    charge: 2,
    gate: "sun",
    pilots: [
      { id: 0, pos: 44, name: "日巡" },
      { id: 1, pos: 46, name: "月巡" },
    ],
    enemies: enemiesFor(0, 0),
    upgrade: null,
    message: "两辆巡车轮流下令。护住心火，预读敌路。",
    lastOrder: "",
    reason: "",
  };
}

export function arena(s) {
  return arenas[s.chapter];
}

export function togglePause(s) {
  if (s.phase === "live") s.phase = "paused";
  else if (s.phase === "paused") s.phase = "live";
  else return false;
  return true;
}

export function start(s) {
  if (s.phase !== "ready" && s.phase !== "paused") return false;
  s.phase = "live";
  s.message = "下达一条命令，再等搭档行动。两令后敌阵推进。";
  return true;
}

function gateAt(s, pos) {
  return gates.find((g) => g.a === pos || g.b === pos) || null;
}

function passable(s, pos, from = -1) {
  if (pos < 0 || pos >= size * size || arena(s).walls.includes(pos)) return false;
  const gate = gateAt(s, pos);
  return !gate || gate.id === s.gate || pos === from;
}

function gateDestination(s, pos) {
  const gate = gateAt(s, pos);
  if (!gate || gate.id !== s.gate) return pos;
  return gate.a === pos ? gate.b : gate.a;
}

function adjacent(s, pos) {
  const { x, y } = toXY(pos);
  return directions
    .map((d) => ({ x: x + d.x, y: y + d.y }))
    .filter((p) => p.x >= 0 && p.x < size && p.y >= 0 && p.y < size)
    .map((p) => at(p.x, p.y));
}

function occupant(s, pos, except = -1) {
  return s.pilots.find((p) => p.id !== except && p.pos === pos) || null;
}

function enemyAt(s, pos) {
  return s.enemies.find((e) => e.pos === pos) || null;
}

export function legalMoves(s, pilotId = s.turn) {
  if (s.phase !== "live") return [];
  const pilot = s.pilots.find((p) => p.id === pilotId);
  if (!pilot) return [];
  const rows = [];
  for (const via of adjacent(s, pilot.pos)) {
    if (!passable(s, via, pilot.pos) || occupant(s, via, pilotId)) continue;
    const firstFoe = enemyAt(s, via);
    const to = firstFoe ? via : gateDestination(s, via);
    if (to === core || occupant(s, to, pilotId)) continue;
    const foe = firstFoe || enemyAt(s, to);
    rows.push(foe
      ? { type: "strike", pilot: pilotId, via, to, enemy: foe.id }
      : { type: "move", pilot: pilotId, via, to });
  }
  return rows;
}

export function canFlip(s) {
  return s.phase === "live" && s.charge >= 1;
}

export function canRepair(s) {
  return s.phase === "live" && s.charge >= 2 && s.coreHp < s.coreMax;
}

export function hasAnyAction(s) {
  if (s.phase !== "live") return false;
  return s.pilots.some((p) => legalMoves(s, p.id).length) || canFlip(s) || canRepair(s);
}

function pathToCore(s, start) {
  const queue = [[start]], seen = new Set([start]);
  while (queue.length) {
    const path = queue.shift(), pos = path.at(-1);
    if (pos === core) return path;
    for (const via of adjacent(s, pos)) {
      if (!passable(s, via, pos)) continue;
      const to = gateDestination(s, via);
      if (seen.has(to)) continue;
      seen.add(to);
      queue.push([...path, to]);
    }
  }
  return [];
}

export function enemyPath(s, enemyId) {
  const e = s.enemies.find((x) => x.id === enemyId);
  return e ? pathToCore(s, e.pos) : [];
}

function spawnNext(s) {
  if (s.wave < waves[s.chapter].length - 1) {
    s.wave++;
    s.enemies = enemiesFor(s.chapter, s.wave);
    s.message = `第 ${s.wave + 1} 波入场。镜门仍为${s.gate === "sun" ? "日" : "月"}相。`;
    return;
  }
  if (s.chapter === chapters.length - 1) {
    s.phase = "won";
    s.score += s.coreHp * 35 + s.charge * 8;
    s.message = "暮环重归安静。心火仍亮着。";
    return;
  }
  s.phase = "interlude";
  s.upgrade = null;
  s.message = `${chapters[s.chapter]}守住了。选择下一章的远征补给。`;
}

export function chooseUpgrade(s, id) {
  if (s.phase !== "interlude" || !["fortify", "furnace", "edge"].includes(id)) return false;
  if (id === "fortify") {
    s.coreMax = Math.min(8, s.coreMax + 1);
    s.coreHp = Math.min(s.coreMax, s.coreHp + 1);
  } else if (id === "furnace") s.charge = Math.min(maxCharge, s.charge + 2);
  else for (const p of s.pilots) p.damage = (p.damage || 1) + 1;
  s.upgrade = id;
  s.chapter++;
  s.wave = 0;
  s.round = 0;
  s.actions = 0;
  s.turn = 0;
  s.gate = s.chapter % 2 ? "moon" : "sun";
  s.enemies = enemiesFor(s.chapter, 0);
  s.phase = "live";
  s.message = `${chapters[s.chapter]}开战。${id === "fortify" ? "心火加固" : id === "furnace" ? "炉匣扩容" : "双巡车刃锋增强"}已生效。`;
  return true;
}

function advanceEnemies(s) {
  let breached = 0;
  const dissipated = new Set();
  const occupied = new Set(s.enemies.map((e) => e.pos));
  for (const e of s.enemies) {
    occupied.delete(e.pos);
    const path = pathToCore(s, e.pos);
    const next = path[1];
    if (next === undefined) continue;
    if (next === core) {
      breached++;
      dissipated.add(e.id);
      continue;
    }
    if (!occupant(s, next) && !occupied.has(next)) e.pos = next;
    occupied.add(e.pos);
  }
  if (dissipated.size) s.enemies = s.enemies.filter((e) => !dissipated.has(e.id));
  if (breached) {
    s.coreHp = Math.max(0, s.coreHp - breached);
    s.message = `${breached} 道影刃撞上中枢。心火 −${breached}。`;
  } else if (s.enemies.length) s.message = "敌阵推进一格。预览线标出下一条入侵路线。";
  if (s.coreHp <= 0) {
    s.phase = "lost";
    s.reason = "core";
    s.message = "心火熄灭。下次先拦住逼近的重甲卫。";
    return;
  }
  const income = s.pilots.filter((p) => arena(s).forge.includes(p.pos)).length;
  if (income) {
    const gained = Math.min(income, maxCharge - s.charge);
    s.charge += gained;
    s.score += gained * 10;
    if (gained) s.message += ` 炉台产出 ${gained} 枚辉砂。`;
  }
  s.round++;
  if (!s.enemies.length) spawnNext(s);
}

function resolveMove(s, order) {
  const legal = legalMoves(s, order.pilot).find(
    (x) => x.type === order.type && x.via === order.via && x.to === order.to && x.enemy === order.enemy,
  );
  if (!legal) return false;
  if (legal.type === "strike") {
    const foe = s.enemies.find((e) => e.id === legal.enemy);
    foe.hp -= s.pilots[order.pilot].damage || 1;
    s.score += 15;
    if (foe.hp <= 0) {
      s.enemies = s.enemies.filter((e) => e.id !== foe.id);
      s.score += foe.type === "warden" ? 120 : 90;
      s.message = `${foe.type === "warden" ? "重甲卫" : "影侍"}被击破。`;
    } else s.message = "重甲卫受创，还能再承受一次打击。";
  } else {
    const pilot = s.pilots[order.pilot];
    pilot.pos = order.to;
    s.message = `${pilot.name}移动到${arena(s).forge.includes(order.to) ? "辉砂炉台" : "防线节点"}。`;
  }
  return true;
}

export function order(s, command, perfect = false) {
  if (s.phase !== "live" || !command || ![0, 1].includes(command.pilot)) return false;
  if (command.pilot !== s.turn) return false;
  let applied = false;
  if (command.type === "move" || command.type === "strike") applied = resolveMove(s, command);
  else if (command.type === "flip" && canFlip(s)) {
    s.charge--;
    s.gate = s.gate === "sun" ? "moon" : "sun";
    s.message = `联动镜门翻至${s.gate === "sun" ? "日相" : "月相"}。两座门同步换位。`;
    applied = true;
  } else if (command.type === "repair" && canRepair(s)) {
    s.charge -= 2;
    s.coreHp = Math.min(s.coreMax, s.coreHp + 1);
    s.message = "将两枚辉砂熔成一层中枢护壳。";
    applied = true;
  }
  if (!applied) return false;
  if (perfect) {
    const gained = Math.min(1, maxCharge - s.charge);
    s.charge += gained;
    s.score += 20;
    s.lastOrder = gained ? "节拍命中 · +1 辉砂" : "节拍命中 · 记分 +20";
  } else s.lastOrder = "命令已执行";
  s.actions++;
  s.turn = 1 - s.turn;
  if (s.actions >= 2) {
    s.actions = 0;
    advanceEnemies(s);
    s.turn = 0;
  }
  if (s.phase === "live" && !hasAnyAction(s)) {
    s.phase = "lost";
    s.reason = "stuck";
    s.message = "两辆巡车都无路可走，辉砂也已耗尽。";
  }
  return true;
}

export function validState(s) {
  return !!s && s.version === 1 &&
    ["ready", "live", "paused", "interlude", "won", "lost"].includes(s.phase) &&
    Number.isInteger(s.chapter) && s.chapter >= 0 && s.chapter < chapters.length &&
    Number.isInteger(s.wave) && s.wave >= 0 && s.wave < 2 &&
    Number.isInteger(s.round) && s.round >= 0 && s.round < 999 &&
    [0, 1].includes(s.turn) && [0, 1].includes(s.actions) &&
    Number.isInteger(s.coreHp) && s.coreHp >= 0 && s.coreHp <= s.coreMax && s.coreMax >= 6 && s.coreMax <= 8 &&
    Number.isInteger(s.charge) && s.charge >= 0 && s.charge <= maxCharge &&
    ["sun", "moon"].includes(s.gate) && Array.isArray(s.pilots) && s.pilots.length === 2 &&
    s.pilots.every((p, i) => p.id === i && Number.isInteger(p.pos) && p.pos >= 0 && p.pos < size * size) &&
    Array.isArray(s.enemies) && s.enemies.length <= 12 &&
    s.enemies.every((e) => Number.isInteger(e.pos) && e.pos >= 0 && e.pos < size * size && e.hp > 0 && e.hp <= 3) &&
    Number.isFinite(s.score) && s.score >= 0 && typeof s.message === "string" && s.message.length < 160;
}

export function safeLoad(raw) {
  try {
    const s = JSON.parse(raw);
    return validState(s) ? s : null;
  } catch {
    return null;
  }
}

export function legalActionSummary(s) {
  return s.pilots.flatMap((p) => legalMoves(s, p.id)).length +
    (canFlip(s) ? 1 : 0) + (canRepair(s) ? 1 : 0);
}

export function layout(s) {
  return {
    ...arena(s),
    gates: gates.map((g) => ({ ...g, open: g.id === s.gate })),
  };
}

export function distance(a, b) {
  return manhattan(a, b);
}
