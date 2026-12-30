export const heatNames = ["盐场", "焦炉", "磨坊", "灰港", "中枢"];
export const parts = ["炮座", "熔炉", "装甲"];
export const stations = [0, 1, 2, 3, 4, 5];
const lanes = ["011010", "100101", "100110", "010011", "110101"];
const dt = 1 / 90;
export const angle = (p) => Math.PI / 2 + (p * Math.PI) / 3;
export const point = (p, r = 0) => [
  600 + (397 + 100 * r) * Math.cos(angle(p)),
  400 + (238 + 95 * r) * Math.sin(angle(p)),
];
export const segmentTime = (s) => 1.83 - s.heat * 0.14;
export function start(heat = 0, levels = [0, 0, 0], ore = 0) {
  const s = {
    heat,
    levels: levels.slice(),
    ore,
    phase: "brief",
    hp: 10 + levels[2] * 2,
    station: 0,
    pos: 0,
    lane: 0,
    target: 0,
    clock: 0,
    step: 0,
    coreAt: Array(6).fill(-1),
    stationOf: Array(6).fill(-1),
    reveal: 1,
    boost: 0,
    rival: 2.6,
    rivalLane: 1,
    cool: 0,
    gun: 0,
    blast: -1,
    kills: 0,
    enemies: [],
    debris: [],
    flashes: [],
    serial: 0,
    status: "",
    stamp: 0,
    events: [],
    shots: 0,
  };
  s.ring = stations.map((i) => Number(lanes[heat][i]));
  return s;
}
export const maxHP = (s) => 10 + s.levels[2] * 2;
export const capacity = (s) => 1 + s.levels[1];
export const nextLane = (s) => s.ring[s.station % 6];
export const pairs = (s) => s.coreAt.filter((v) => v >= 0).length;
export const moves = (s) =>
  stations.filter((i) => s.coreAt[i] === -1 && [i, i + 6].some((k) => k >= s.station));
export function complete(s) {
  if (pairs(s) !== 6) return false;
  const graph = stations.map(() => []);
  for (const i of stations) {
    const a = s.coreAt[i],
      b = s.coreAt[(i + 1) % 6];
    if (!stations.includes(a) || !stations.includes(b) || s.stationOf[a] !== i) return false;
    graph[a].push(b);
    graph[b].push(a);
  }
  const visited = new Set([0]);
  for (const i of visited) for (const j of graph[i]) visited.add(j);
  return visited.size === 6 && graph.every((n) => n.length === 2 && n[0] !== n[1]);
}
export function launch(s) {
  if (s.phase !== "brief") return false;
  s.phase = "live";
  return true;
}
export function steer(s, lane) {
  if (!["brief", "live"].includes(s.phase) || ![0, 1].includes(lane)) return false;
  s.target = lane;
  if (s.phase === "brief") s.lane = lane;
  return true;
}
function emit(s, event, text) {
  s.events.push(event);
  if (s.events.length > 8) s.events.shift();
  if (text) {
    s.status = text;
    s.stamp = s.clock;
  }
}
export function pulse(s) {
  if (s.phase !== "live" || s.cool > 0) return false;
  s.cool = 4.3;
  s.blast = s.clock;
  s.boost = 0.86;
  const [x, y] = point(s.pos, s.lane);
  for (const bot of s.enemies) if (Math.hypot(x - bot.x, y - bot.y) < 306) bot.hp = 0;
  emit(s, "pulse", "震荡波展开 · 短时免疫");
  return true;
}
function hit(s, label) {
  s.hp = Math.max(0, s.hp - 1);
  emit(s, "hurt", label + " · 炉心 −1");
  if (!s.hp) s.phase = "lost";
}
function stop(s) {
  const i = s.station % 6,
    key = (i + 2 * s.heat + 1) % 6;
  if (s.coreAt[i] === -1 && Math.abs(s.lane - s.ring[i]) < 0.35) {
    s.coreAt[i] = key;
    s.stationOf[key] = i;
    s.ore += capacity(s);
    emit(s, "pair", "配对 " + (i + 1) + " 号站 · 矿 +" + capacity(s));
  } else if (s.coreAt[i] === -1) emit(s, "miss", "漏过 " + (i + 1) + " 号站");
  else if (Math.abs(s.lane - s.ring[i]) < 0.32) s.ore++;
  s.station++;
  s.reveal = Math.min(6, s.station + 1);
  if (complete(s)) s.phase = s.heat === 4 ? "won" : "dock";
  else if (!moves(s).length) s.phase = "lost";
}
function spawn(s) {
  const id = s.serial++;
  const a = id * 2.39996 + s.heat * 1.78 + 0.3;
  const x = 600 + Math.cos(a) * 735,
    y = 400 + Math.sin(a) * 538;
  const speed = 0.145 + s.heat * 0.017;
  const boss = (id + 1) % 5 === 0;
  s.enemies.push({ x, y, vx: (600 - x) * speed, vy: (400 - y) * speed, hp: boss ? 2 : 1, boss, id });
}
function tick(s) {
  s.clock += dt;
  s.pos += dt / segmentTime(s);
  s.lane += Math.max(-dt * 2.8, Math.min(dt * 2.8, s.target - s.lane));
  s.boost = Math.max(s.boost - dt, 0);
  s.cool = Math.max(0, s.cool - dt);
  const [x, y] = point(s.pos, s.lane);
  const old = Math.floor((s.rival + 3) / 6);
  s.rival -= dt * (0.54 + s.heat * 0.04);
  if (Math.floor((s.rival + 3) / 6) !== old) s.rivalLane = 1 - s.rivalLane;
  const [rx, ry] = point(s.rival, s.rivalLane);
  if (Math.hypot(x - rx, y - ry) < 60 && !s.boost) {
    hit(s, "黑车冲撞");
    s.boost = 0.8;
  }
  if (s.phase !== "live") return;
  s.gun -= dt;
  if (s.clock >= s.serial * (0.76 - s.heat * 0.041)) spawn(s);
  for (const bot of s.enemies) {
    if (bot.hp <= 0) continue;
    bot.x += bot.vx * dt;
    bot.y += bot.vy * dt;
    if (Math.hypot(bot.x - 600, bot.y - 400) < 134) {
      bot.hp = -1;
      hit(s, "无人机突入");
      if (s.phase !== "live") return;
    }
  }
  const distance = (bot) => Math.hypot(bot.x - x, bot.y - y);
  if (s.gun <= 0) {
    const nearest = s.enemies
      .filter((b) => b.hp > 0 && distance(b) < 318 + s.levels[0] * 36)
      .sort((a, b) => distance(a) - distance(b))[0];
    if (nearest) {
      nearest.hp--;
      s.gun = 0.31 - 0.047 * s.levels[0];
      s.flashes.push({ x, y, tx: nearest.x, ty: nearest.y, expires: s.clock + 0.12 });
      s.shots++;
      emit(s, "fire");
    }
  }
  for (const bot of s.enemies)
    if (bot.hp === 0) {
      s.kills++;
      s.debris.push({ x: bot.x, y: bot.y, expires: s.clock + 4.5 });
    }
  s.enemies = s.enemies.filter((b) => b.hp > 0);
  s.flashes = s.flashes.filter((b) => b.expires > s.clock);
  s.debris = s.debris.filter((b) => {
    if (Math.hypot(b.x - x, b.y - y) < 76) {
      s.ore++;
      emit(s, "salvage");
      return false;
    }
    return b.expires > s.clock;
  });
  if (s.pos >= s.station + 1) stop(s);
}
export function advance(s, seconds) {
  if (s.phase !== "live" || !Number.isFinite(seconds) || seconds <= 0) return;
  s.step += seconds;
  while (s.step >= dt && s.phase === "live") {
    s.step -= dt;
    tick(s);
  }
}
export function cost(s, id) {
  return 5 + 3 * s.levels[id];
}
export function buy(s, id) {
  if (s.phase !== "dock" || ![0, 1, 2].includes(id) || s.levels[id] >= 3 || s.ore < cost(s, id))
    return false;
  s.ore -= cost(s, id);
  s.levels[id]++;
  return true;
}
export function next(s) {
  if (s.phase !== "dock") return false;
  Object.assign(s, start(s.heat + 1, s.levels, s.ore));
  return true;
}
export function restore(raw) {
  if (
    !Number.isSafeInteger(raw?.heat) ||
    !heatNames[raw.heat] ||
    !Array.isArray(raw.levels) ||
    raw.levels.length !== 3 ||
    raw.levels.some((v) => !Number.isSafeInteger(v) || v < 0 || v > 3) ||
    !Number.isSafeInteger(raw.ore) ||
    raw.ore < 0 ||
    raw.ore > 500 ||
    !["brief", "dock", "won"].includes(raw.phase)
  )
    throw Error("Invalid checkpoint");
  const s = start(raw.heat, raw.levels, raw.ore);
  if (raw.phase !== "brief") {
    if ((raw.heat === 4) !== (raw.phase === "won")) throw Error("Invalid phase");
    s.phase = raw.phase;
    s.station = 6;
    s.reveal = 6;
    s.pos = 6;
    for (const i of stations) s.coreAt[i] = s.stationOf[i] = i;
  }
  return s;
}
