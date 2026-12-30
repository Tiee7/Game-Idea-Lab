export const size = 9;
export const maxRounds = 14;
export const sectors = [
  { id: 0, name: "西北门", at: [3, 3], outside: [2, 3] },
  { id: 1, name: "东北门", at: [5, 3], outside: [6, 3] },
  { id: 2, name: "东南门", at: [5, 5], outside: [6, 5] },
  { id: 3, name: "西南门", at: [3, 5], outside: [2, 5] },
];

const key = (x, y) => `${x},${y}`;
const same = (a, b) => a.x === b.x && a.y === b.y;
const inside = (p, radius) => Math.max(Math.abs(p.x - 4), Math.abs(p.y - 4)) <= radius;
const alive = (crew) => crew.alive;
const initCrews = () => [
  { id: 0, name: "白线", x: 2, y: 3, hp: 3, shield: 0, ammo: 6, alive: true, bot: false, eliminations: 0, scanUsed: false, scannedRound: 0 },
  { id: 1, name: "黑炉", x: 6, y: 3, hp: 3, shield: 0, ammo: 6, alive: true, bot: true, eliminations: 0, scanUsed: false, scannedRound: 0 },
  { id: 2, name: "冷锻", x: 6, y: 5, hp: 3, shield: 0, ammo: 6, alive: true, bot: true, eliminations: 0, scanUsed: false, scannedRound: 0 },
  { id: 3, name: "余压", x: 2, y: 5, hp: 3, shield: 0, ammo: 6, alive: true, bot: true, eliminations: 0, scanUsed: false, scannedRound: 0 },
];
const initSupplies = () => [
  { id: "A", type: "ammo", x: 2, y: 2, taken: false },
  { id: "B", type: "shield", x: 6, y: 2, taken: false },
  { id: "C", type: "shield", x: 2, y: 6, taken: false },
  { id: "D", type: "ammo", x: 6, y: 6, taken: false },
];

export function create() {
  return {
    phase: "ready", round: 1, wave: 0, turnIndex: 0, order: [0, 1, 2, 3], active: 0,
    radius: 4, warningRadius: null, gate: 0, nextGate: 1, remote: false,
    crews: initCrews(), supplies: initSupplies(),
    winnerId: null, lastAction: null,
    notice: "四支操作员小队落在炉区边缘。白色热环会提前一轮揭示下一次收缩。",
  };
}

export function start(s, remote = false) {
  if (s.phase !== "ready") return false;
  s.phase = "live";
  s.remote = Boolean(remote);
  s.crews.forEach((crew) => { crew.bot = crew.id > 1 || (crew.id === 1 && !s.remote); });
  s.notice = s.remote ? "双人裁决开启：白线与黑炉由两名玩家指挥，冷锻与余压自主行动。" : "单人演算：白线由你指挥，其余小队自主行动。";
  return true;
}

export function gateAt(x, y) {
  return sectors.findIndex((gate) => gate.at[0] === x && gate.at[1] === y);
}

function edgeOpen(s, a, b) {
  const central = (p) => p.x >= 3 && p.x <= 5 && p.y >= 3 && p.y <= 5;
  const aCentral = central(a), bCentral = central(b);
  if (aCentral && bCentral) return true;
  if (aCentral !== bCentral) {
    const door = aCentral ? a : b;
    const outer = aCentral ? b : a;
    const gate = sectors.findIndex((item) => item.at[0] === door.x && item.at[1] === door.y && item.outside[0] === outer.x && item.outside[1] === outer.y);
    return gate === s.gate;
  }
  if (a.x !== b.x && (a.x === 3 || a.x === 4) && b.x === (a.x === 3 ? 4 : 3)) return false;
  if (a.y !== b.y && (a.y === 3 || a.y === 4) && b.y === (a.y === 3 ? 4 : 3)) return false;
  return true;
}

export function neighbors(s, p) {
  const candidates = [{ x: p.x - 1, y: p.y }, { x: p.x + 1, y: p.y }, { x: p.x, y: p.y - 1 }, { x: p.x, y: p.y + 1 }];
  return candidates.filter((q) => q.x >= 0 && q.y >= 0 && q.x < size && q.y < size && edgeOpen(s, p, q));
}

function sectorOf(p) {
  if (p.x === 4 || p.y === 4) return "spine";
  return `${p.x < 4 ? "w" : "e"}${p.y < 4 ? "n" : "s"}`;
}

export function canSee(s, actorId, targetId) {
  const actor = s.crews[actorId], target = s.crews[targetId];
  if (!actor?.alive || !target?.alive) return false;
  if (actor.scanUsed && actor.scannedRound === s.round) return true;
  if (sectorOf(actor) === sectorOf(target)) return true;
  return Math.abs(actor.x - target.x) + Math.abs(actor.y - target.y) <= 2;
}

export function canFire(s, actorId, targetId, requireSight = true) {
  const actor = s.crews.find((crew) => crew.id === actorId);
  const target = s.crews.find((crew) => crew.id === targetId);
  if (!actor?.alive || !target?.alive || target.id === actor.id || actor.ammo <= 0) return false;
  if (requireSight && actorId < 2 && !canSee(s, actorId, targetId)) return false;
  if (actor.x !== target.x && actor.y !== target.y) return false;
  const distance = Math.abs(actor.x - target.x) + Math.abs(actor.y - target.y);
  if (distance < 1 || distance > 3) return false;
  let at = { x: actor.x, y: actor.y };
  while (!same(at, target)) {
    const step = { x: at.x + Math.sign(target.x - at.x), y: at.y + Math.sign(target.y - at.y) };
    if (!edgeOpen(s, at, step)) return false;
    if (!same(step, target) && s.crews.some((crew) => crew.alive && crew.id !== actorId && same(crew, step))) return false;
    at = step;
  }
  return true;
}

function targetAt(s, p, id) { return s.crews.find((crew) => crew.alive && crew.id !== id && same(crew, p)); }

function damage(s, victim, source, reason) {
  if (victim.shield > 0) {
    victim.shield--;
    s.notice = `${victim.name} 的黑钢护盾吸收了${reason}，剩余护盾 ${victim.shield}。`;
    return;
  }
  victim.hp--;
  if (victim.hp <= 0) {
    victim.alive = false;
    if (source && source.id !== victim.id) source.eliminations++;
    s.notice = `${victim.name} 被${reason}淘汰。`;
  } else s.notice = `${victim.name} 受${reason}命中，耐久 ${victim.hp}/3。`;
}

function evaluateWinner(s) {
  const survivors = s.crews.filter(alive);
  if (survivors.length === 1) {
    s.phase = survivors[0].id === 0 ? "won" : "lost";
    s.winnerId = survivors[0].id;
    s.notice = `${survivors[0].name} 成为白烬炉界的最后幸存者。`;
    return true;
  }
  if (survivors.length === 0) {
    s.phase = "lost";
    s.winnerId = null;
    s.notice = "四支小队同时失去信号；炉界无人带出胜利铭牌。";
    return true;
  }
  return false;
}

function storm(s, radius) {
  for (const crew of s.crews) if (crew.alive && !inside(crew, radius)) damage(s, crew, null, "扩张的白烬风墙");
}

function finishRound(s) {
  if (s.warningRadius !== null) {
    s.radius = s.warningRadius;
    s.warningRadius = null;
    s.wave++;
    storm(s, s.radius);
    if (evaluateWinner(s)) return;
    if (s.radius === 0) s.notice = "炉心成为唯一安全格。下一次脉冲会逐回合打击炉心之外的小队。";
  } else if (s.radius > 1) {
    s.warningRadius = s.radius - 1;
    s.nextGate = (s.gate + 1) % sectors.length;
    s.notice = `白烬墙扩张预告：下次收缩至半径 ${s.warningRadius}；${sectors[s.nextGate].name}隔门即将点亮。`;
  } else {
    s.wave++;
    storm(s, 1);
    if (evaluateWinner(s)) return;
    s.notice = "白噪脉冲扫过炉心外围；中央三乘三仍可周旋。";
  }
  if (s.round >= maxRounds && s.phase === "live") {
    const ranked = s.crews.filter(alive).sort((a, b) => b.hp + b.shield - a.hp - a.shield || b.eliminations - a.eliminations || a.id - b.id);
    s.winnerId = ranked[0]?.id ?? null;
    s.phase = s.winnerId === 0 ? "won" : "lost";
    s.notice = ranked[0] ? `${ranked[0].name} 以耐久和清除数赢下最终裁定。` : "最终裁定没有幸存者。";
    return;
  }
  s.gate = (s.gate + 1) % sectors.length;
  s.nextGate = (s.gate + 1) % sectors.length;
  s.round++;
  s.crews.forEach((crew) => { crew.scanUsed = false; });
  s.order = s.order.slice(1).concat(s.order[0]);
  s.turnIndex = 0;
  while (s.turnIndex < s.order.length && !s.crews[s.order[s.turnIndex]].alive) s.turnIndex++;
  if (s.turnIndex >= s.order.length) { evaluateWinner(s); return; }
  s.active = s.order[s.turnIndex];
}

function afterAction(s) {
  if (evaluateWinner(s)) return;
  s.turnIndex++;
  while (s.turnIndex < s.order.length && !s.crews[s.order[s.turnIndex]].alive) s.turnIndex++;
  if (s.turnIndex >= s.order.length) {
    s.turnIndex = 0;
    finishRound(s);
  } else s.active = s.order[s.turnIndex];
}

function routeTo(s, from, target) {
  const seen = new Set([key(from.x, from.y)]), queue = [{ at: from, first: null }];
  const occupiedTarget = targetAt(s, target, -1);
  const goals = occupiedTarget
    ? neighbors(s, target).filter((p) => !s.crews.some((crew) => crew.alive && same(crew, p)))
    : [target];
  const goalKeys = new Set(goals.map((p) => key(p.x, p.y)));
  for (let i = 0; i < queue.length; i++) {
    for (const next of neighbors(s, queue[i].at)) {
      const k = key(next.x, next.y);
      if (seen.has(k) || s.crews.some((crew) => crew.alive && same(crew, next))) continue;
      seen.add(k);
      const first = queue[i].first || next;
      if (goalKeys.has(k)) return first;
      queue.push({ at: next, first });
    }
  }
  return null;
}

function visibleTargets(s, id) {
  return s.crews.filter((crew) => crew.alive && crew.id !== id && canSee(s, id, crew.id))
    .sort((a, b) => Math.abs(a.x - s.crews[id].x) + Math.abs(a.y - s.crews[id].y) - Math.abs(b.x - s.crews[id].x) - Math.abs(b.y - s.crews[id].y) || a.id - b.id);
}

function botAction(s, id) {
  const actor = s.crews[id];
  const targets = s.crews.filter((crew) => crew.alive && crew.id !== id)
    .sort((a, b) => Math.abs(a.x - actor.x) + Math.abs(a.y - actor.y) - Math.abs(b.x - actor.x) - Math.abs(b.y - actor.y) || a.id - b.id);
  const shot = targets.find((crew) => canFire(s, id, crew.id, false));
  if (shot) return perform(s, id, { type: "fire", id: shot.id });
  if (actor.ammo <= 2) return perform(s, id, { type: "reload" });
  let step = null;
  for (const target of targets.filter((crew) => inside(crew, s.warningRadius ?? s.radius))) {
    step = routeTo(s, actor, target);
    if (step) break;
  }
  if (!step) step = routeTo(s, actor, { x: 4, y: 4 });
  if (step && !s.crews.some((crew) => crew.alive && same(crew, step))) return perform(s, id, { type: "move", x: step.x, y: step.y });
  if (actor.shield < 2) return perform(s, id, { type: "brace" });
  if (actor.ammo < 6) return perform(s, id, { type: "reload" });
  return perform(s, id, { type: "hold" });
}

function collect(s, actor) {
  const supply = s.supplies.find((item) => !item.taken && item.x === actor.x && item.y === actor.y);
  if (!supply) return false;
  supply.taken = true;
  if (supply.type === "ammo") {
    const previous = actor.ammo;
    actor.ammo = Math.min(6, actor.ammo + 3);
    s.notice = `${actor.name} 拾取 A-4 弹仓，弹药 ${previous} → ${actor.ammo}。`;
  } else {
    const previous = actor.shield;
    actor.shield = Math.min(2, actor.shield + 1);
    s.notice = `${actor.name} 拾取护盾芯片，护盾 ${previous} → ${actor.shield}。`;
  }
  return true;
}

function perform(s, actorId, command) {
  const actor = s.crews[actorId];
  if (!actor?.alive || s.phase !== "live" || s.active !== actorId) return false;
  if (command.type === "move") {
    const to = { x: command.x, y: command.y };
    if (!Number.isInteger(to.x) || !Number.isInteger(to.y) || !neighbors(s, actor).some((p) => same(p, to)) || s.crews.some((crew) => crew.alive && same(crew, to))) return false;
    actor.x = to.x; actor.y = to.y;
    if (!collect(s, actor)) s.notice = `${actor.name} 沿${sectors[s.gate].name}隔门机列移动。`;
  } else if (command.type === "fire") {
    const target = s.crews.find((crew) => crew.id === command.id);
    if (!target || !canFire(s, actorId, target.id, !actor.bot)) return false;
    actor.ammo--;
    damage(s, target, actor, "炉轨脉冲");
  } else if (command.type === "brace") {
    if (actor.shield >= 2) return false;
    actor.shield++;
    s.notice = `${actor.name} 架起一层黑钢拦截盾，护盾 ${actor.shield}/2。`;
  } else if (command.type === "reload") {
    if (actor.ammo >= 6) return false;
    const previous = actor.ammo;
    actor.ammo = Math.min(6, actor.ammo + 3);
    s.notice = `${actor.name} 安全上膛，弹药 ${previous} → ${actor.ammo}。`;
  } else if (command.type === "hold") {
    s.notice = `${actor.name} 守住当前仓位，等待更好的转移窗口。`;
  } else return false;
  actor.scanUsed = false;
  s.lastAction = { actorId, ...command, round: s.round };
  afterAction(s);
  return true;
}

export function scan(s, actorId) {
  const actor = s.crews[actorId];
  if (s.phase !== "live" || s.active !== actorId || actorId > 1 || !actor?.alive || actor.scanUsed) return false;
  actor.scanUsed = true;
  actor.scannedRound = s.round;
  s.notice = `${actor.name} 脉冲扫描完成：隔区信号已揭露，本次指令不消耗行动。`;
  return true;
}

export function act(s, actorId, command) {
  if (s.phase !== "live" || actorId !== s.active || actorId > 1) return false;
  if (actorId === 1 && !s.remote) return false;
  if (!perform(s, actorId, command)) return false;
  runBots(s);
  return true;
}

export function runBots(s) {
  let guard = 0;
  while (s.phase === "live" && (s.active > 1 || (s.active === 1 && !s.remote)) && guard++ < 16) {
    if (!botAction(s, s.active)) {
      perform(s, s.active, { type: "hold" });
    }
  }
}

export function togglePause(s) {
  if (s.phase === "live") s.phase = "paused";
  else if (s.phase === "paused") s.phase = "live";
  else return false;
  return true;
}

export function reset() { return create(); }

export function validState(s) {
  if (!s || typeof s !== "object" || !["ready", "live", "paused", "won", "lost"].includes(s.phase)) return false;
  if (!Number.isInteger(s.round) || s.round < 1 || s.round > maxRounds || !Number.isInteger(s.wave) || s.wave < 0 || s.wave > 11) return false;
  if (!Number.isInteger(s.turnIndex) || s.turnIndex < 0 || s.turnIndex > 3 || !Array.isArray(s.order) || s.order.length !== 4 || new Set(s.order).size !== 4 || s.order.some((id) => !Number.isInteger(id) || id < 0 || id > 3)) return false;
  if (["live", "paused"].includes(s.phase) && (!Number.isInteger(s.active) || s.active !== s.order[s.turnIndex])) return false;
  if (!Number.isInteger(s.active) || s.active < 0 || s.active > 3 || !Number.isInteger(s.radius) || s.radius < 0 || s.radius > 4 || (s.warningRadius !== null && (!Number.isInteger(s.warningRadius) || s.warningRadius < 0 || s.warningRadius >= s.radius))) return false;
  if (!Number.isInteger(s.gate) || s.gate < 0 || s.gate > 3 || !Number.isInteger(s.nextGate) || s.nextGate < 0 || s.nextGate > 3 || typeof s.remote !== "boolean") return false;
  if (!Array.isArray(s.crews) || s.crews.length !== 4 || s.crews.some((crew, id) => crew.id !== id || !Number.isInteger(crew.x) || crew.x < 0 || crew.x >= size || !Number.isInteger(crew.y) || crew.y < 0 || crew.y >= size || !Number.isInteger(crew.hp) || crew.hp < 0 || crew.hp > 3 || !Number.isInteger(crew.shield) || crew.shield < 0 || crew.shield > 2 || !Number.isInteger(crew.ammo) || crew.ammo < 0 || crew.ammo > 6 || typeof crew.alive !== "boolean" || typeof crew.bot !== "boolean" || !Number.isInteger(crew.eliminations) || crew.eliminations < 0 || typeof crew.scanUsed !== "boolean" || !Number.isInteger(crew.scannedRound) || crew.scannedRound < 0 || crew.scannedRound > s.round)) return false;
  if (new Set(s.crews.filter(alive).map((crew) => key(crew.x, crew.y))).size !== s.crews.filter(alive).length) return false;
  if (!Array.isArray(s.supplies) || s.supplies.length !== 4 || s.supplies.some((item) => !["ammo", "shield"].includes(item.type) || !Number.isInteger(item.x) || item.x < 0 || item.x >= size || !Number.isInteger(item.y) || item.y < 0 || item.y >= size || typeof item.taken !== "boolean")) return false;
  if (s.winnerId !== null && (!Number.isInteger(s.winnerId) || s.winnerId < 0 || s.winnerId > 3)) return false;
  return true;
}

export function safeLoad(raw) {
  try { const state = JSON.parse(raw); return validState(state) ? state : null; }
  catch { return null; }
}
