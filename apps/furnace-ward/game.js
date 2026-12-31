// Deterministic rules for a short, real-time 3D forge defense.
export const LANES = 3;
export const SECTORS = 8;
export const WAVES = 3;
export const HAZARD_ROUTE = [[2, 5], [0, 2], [1, 6], [2, 1], [0, 5], [1, 3]];

const copy = (value) => structuredClone(value);
const wrap = (n) => (n + SECTORS) % SECTORS;
const ringDistance = (a, b) => Math.min(Math.abs(a - b), SECTORS - Math.abs(a - b));
const socketId = (lane, sector) => lane * SECTORS + wrap(sector);
const coordinates = (id) => ({ lane: Math.floor(id / SECTORS), sector: id % SECTORS });
const inRange = (a, b) => Math.abs(a.lane - b.lane) <= 1 && ringDistance(a.sector, b.sector) <= 1;

function makeBoss(wave) {
  return {
    lane: 2,
    sector: [4, 1, 6][wave],
    hp: 3 + wave,
    maxHp: 3 + wave,
    mode: "approach",
    timer: 3.4,
  };
}

export function create(seed = 0) {
  if (!Number.isSafeInteger(seed)) throw new Error("Seed must be an integer");
  return {
    phase: "ready",
    seed,
    wave: 0,
    time: 0,
    waveTime: 0,
    player: { lane: 1, sector: 0, hp: 4, maxHp: 4, parryUntil: -1, invulnerableUntil: -1, attackReadyAt: 0, parryBonus: 0 },
    boss: makeBoss(0),
    core: 5,
    coreMax: 5,
    energy: 5,
    energyMax: 6,
    score: 0,
    devices: Array(LANES * SECTORS).fill(null),
    links: [],
    productionTimer: 5,
    hazard: { mode: "idle", timer: 2.5, index: 0, lane: null, sector: null },
    message: "靠近插槽部署熔座或护轨，留意炉纹与红色裂隙预告。",
  };
}

export function start(state) {
  if (state.phase !== "ready") return state;
  const next = copy(state);
  next.phase = "play";
  next.message = "第一圈开始：炉纹会提前标出裂隙轨段。";
  return next;
}

export function poweredSockets(state) {
  const visited = new Set();
  const queue = [];
  for (let sector = 0; sector < SECTORS; sector++) {
    const id = socketId(0, sector);
    if (state.devices[id]) {
      visited.add(id);
      queue.push(id);
    }
  }
  while (queue.length) {
    const here = queue.shift();
    for (const edge of state.links) {
      const other = edge[0] === here ? edge[1] : edge[1] === here ? edge[0] : -1;
      if (other >= 0 && !visited.has(other) && state.devices[other]) {
        visited.add(other);
        queue.push(other);
      }
    }
  }
  return visited;
}

export function place(state, lane, sector, kind) {
  if (state.phase !== "play") return state;
  if (kind !== "forge" && kind !== "ward") return state;
  if (!Number.isInteger(lane) || lane < 0 || lane >= LANES || !Number.isInteger(sector)) return state;
  const target = { lane, sector: wrap(sector) };
  if (Math.abs(target.lane - state.player.lane) > 1 || ringDistance(target.sector, state.player.sector) > 2) return state;
  const id = socketId(target.lane, target.sector);
  if (state.devices[id] || state.energy < 2) return state;
  const next = copy(state);
  next.devices[id] = kind;
  next.energy -= 2;
  next.message = kind === "forge" ? "熔座已落位；接回炉心后每圈产出余烬。" : "护轨节点已落位；通电后可锚定危险轨段。";
  return next;
}

function areAdjacent(a, b) {
  const x = coordinates(a);
  const y = coordinates(b);
  return (x.lane === y.lane && ringDistance(x.sector, y.sector) === 1) ||
    (x.sector === y.sector && Math.abs(x.lane - y.lane) === 1);
}

export function connect(state, from, to) {
  if (state.phase !== "play" || !Number.isInteger(from) || !Number.isInteger(to) || from === to) return state;
  if (from < 0 || from >= state.devices.length || to < 0 || to >= state.devices.length) return state;
  if (!state.devices[from] || !state.devices[to] || !areAdjacent(from, to) || state.energy < 1) return state;
  const edge = from < to ? [from, to] : [to, from];
  if (state.links.some(([a, b]) => a === edge[0] && b === edge[1])) return state;
  const next = copy(state);
  next.links.push(edge);
  next.energy -= 1;
  next.message = "连接完成；只有与炉心连通的设备会生效。";
  return next;
}

export function move(state, laneDelta, sectorDelta) {
  if (state.phase !== "play" || !Number.isInteger(laneDelta) || !Number.isInteger(sectorDelta)) return state;
  if (Math.abs(laneDelta) + Math.abs(sectorDelta) !== 1) return state;
  const lane = state.player.lane + laneDelta;
  const sector = wrap(state.player.sector + sectorDelta);
  if (lane < 0 || lane >= LANES) return state;
  const id = socketId(lane, sector);
  if (state.hazard.mode === "active" && state.hazard.lane === lane && state.hazard.sector === sector && !hasPoweredWard(state, id)) {
    const next = copy(state);
    next.phase = "lost";
    next.message = "你踏入已点亮的裂隙轨段。炉纹会提前给出下一处危险，重开后可改线避开。";
    return next;
  }
  const next = copy(state);
  next.player.lane = lane;
  next.player.sector = sector;
  next.score += 1;
  return next;
}

export function dodge(state, laneDelta, sectorDelta) {
  if (state.phase !== "play") return state;
  const moved = move(state, laneDelta, sectorDelta);
  if (moved === state || moved.phase !== "play") return moved;
  const next = copy(moved);
  next.player.invulnerableUntil = next.time + 0.34;
  next.message = "闪步穿过一格轨段；短暂避开敌首出手。";
  return next;
}

function hasPoweredWard(state, id) {
  return state.devices[id] === "ward" && poweredSockets(state).has(id);
}

function resolveBossDefeat(next) {
  next.score += 100 * (next.wave + 1);
  if (next.wave >= WAVES - 1) {
    next.phase = "won";
    next.boss.mode = "defeated";
    next.message = `三圈守炉完成，余烬回路仍在运转。最终战绩 ${next.score}。`;
  } else {
    next.phase = "between";
    next.boss.mode = "defeated";
    next.message = `第 ${next.wave + 1} 圈敌首退去。选择修炉、增产或延长弹反窗口。`;
  }
}

export function strike(state) {
  if (state.phase !== "play" || state.boss.mode === "defeated") return state;
  if (state.time < state.player.attackReadyAt) return state;
  if (!inRange(state.player, state.boss)) return state;
  const next = copy(state);
  next.player.attackReadyAt = state.time + 0.38;
  const damage = state.boss.mode === "recover" ? 2 : 1;
  next.boss.hp = Math.max(0, next.boss.hp - damage);
  next.score += damage * 12;
  next.message = damage === 2 ? "敌首失衡；重击击穿护甲。" : "刀锋命中。敌首受击反馈已记录。";
  if (next.boss.hp === 0) resolveBossDefeat(next);
  else if (next.boss.mode !== "recover") {
    next.boss.mode = "recover";
    next.boss.timer = 1.8;
  }
  return next;
}

export function parry(state) {
  if (state.phase !== "play") return state;
  const next = copy(state);
  next.player.parryUntil = state.time + 0.32 + state.player.parryBonus;
  next.message = "弹反架势亮起；贴近敌首并在出手窗内截住攻击。";
  return next;
}

export function chooseUpgrade(state, upgrade) {
  if (state.phase !== "between") return state;
  if (!["repair", "forge", "parry"].includes(upgrade)) return state;
  const next = copy(state);
  if (upgrade === "repair") {
    next.core = Math.min(next.coreMax, next.core + 2);
    next.message = "修炉完成，炉心恢复两格。";
  } else if (upgrade === "forge") {
    next.energyMax += 1;
    next.energy = Math.min(next.energyMax, next.energy + 2);
    next.message = "增产改装完成，携带余烬与储量上限提高。";
  } else {
    next.player.parryBonus += 0.12;
    next.message = "弹反棘轮装好；后续出手窗略微延长。";
  }
  next.wave += 1;
  next.waveTime = 0;
  next.boss = makeBoss(next.wave);
  next.phase = "play";
  return next;
}

function resolveBossBeat(next) {
  const close = inRange(next.player, next.boss);
  const coreTarget = socketId(next.boss.lane, next.boss.sector);
  const grounded = next.boss.lane === 0 && hasPoweredWard(next, coreTarget);
  if (close && next.player.parryUntil >= next.time) {
    next.boss.hp = Math.max(0, next.boss.hp - 1);
    next.energy = Math.min(next.energyMax, next.energy + 1);
    next.score += 35;
    next.message = "精准弹反！敌首失衡，余烬回收。";
    if (next.boss.hp === 0) {
      resolveBossDefeat(next);
      return;
    }
  } else if (close && next.player.invulnerableUntil >= next.time) {
    if (next.boss.lane === 0 && !grounded) next.core = Math.max(0, next.core - 1);
    next.message = "闪步避开了敌首的重击。";
  } else if (close) {
    next.player.hp = Math.max(0, next.player.hp - 1);
    if (next.boss.lane === 0 && !grounded) next.core = Math.max(0, next.core - 1);
    next.message = grounded ? "弹反错过窗口；通电护轨接住炉心冲击。" : "弹反错过窗口。炉纹仍可帮助预判下一次出手。";
    if (next.player.hp === 0 || next.core === 0) {
      next.phase = "lost";
      return;
    }
  } else if (next.boss.lane === 0 && !grounded) {
    next.core = Math.max(0, next.core - 1);
    next.message = "敌首冲到炉心边缘，击中核心。接通护轨或亲自拦截。";
    if (next.core === 0) {
      next.phase = "lost";
      return;
    }
  } else if (next.boss.lane === 0) {
    next.message = "通电护轨接住了敌首冲击。";
  }
  next.boss.mode = "recover";
  next.boss.timer = 0.65;
}

function advanceBoss(next, dt) {
  next.boss.timer -= dt;
  if (next.boss.timer > 0) return;
  if (next.boss.mode === "approach") {
    if (next.boss.lane > 0) next.boss.lane -= 1;
    next.boss.mode = "tell";
    next.boss.timer = 0.75;
    next.message = "敌首压近并点亮攻击扇区。闪离，或在出手亮窗弹反。";
  } else if (next.boss.mode === "tell") {
    resolveBossBeat(next);
    if (next.phase === "play") next.boss.timer = 1.7;
  } else if (next.boss.mode === "recover") {
    next.boss.mode = "approach";
    next.boss.timer = Math.max(2.1, 2.7 - next.wave * 0.15);
  }
}

function advanceHazard(next, dt) {
  next.hazard.timer -= dt;
  if (next.hazard.timer > 0) return;
  if (next.hazard.mode === "idle") {
    const [lane, sector] = HAZARD_ROUTE[next.hazard.index % HAZARD_ROUTE.length];
    next.hazard.lane = lane;
    next.hazard.sector = sector;
    next.hazard.mode = "warning";
    next.hazard.timer = 0.8;
    next.message = `裂隙炉纹预告：第 ${lane + 1} 圈、${sector + 1} 号轨段将点亮。`;
  } else if (next.hazard.mode === "warning") {
    next.hazard.mode = "active";
    next.hazard.timer = 1.15;
    if (next.player.lane === next.hazard.lane && next.player.sector === next.hazard.sector && !hasPoweredWard(next, socketId(next.hazard.lane, next.hazard.sector))) {
      next.phase = "lost";
      next.message = "裂隙点亮时巡炉人还站在危险轨段。";
    }
  } else {
    next.hazard.mode = "idle";
    next.hazard.index += 1;
    next.hazard.timer = 2.4;
  }
}

function produce(next, dt) {
  next.productionTimer -= dt;
  if (next.productionTimer > 0) return;
  next.productionTimer = 5;
  const powered = poweredSockets(next);
  const count = [...powered].filter((id) => next.devices[id] === "forge").length;
  if (count > 0) {
    next.energy = Math.min(next.energyMax, next.energy + count);
    next.message = `连通熔座完成一圈，产出 ${count} 份余烬。`;
  }
}

export function tick(state, deltaSeconds) {
  if (state.phase !== "play" || !Number.isFinite(deltaSeconds) || deltaSeconds <= 0) return state;
  const dt = Math.min(deltaSeconds, 0.25);
  const next = copy(state);
  next.time += dt;
  next.waveTime += dt;
  advanceHazard(next, dt);
  if (next.phase !== "play") return next;
  advanceBoss(next, dt);
  if (next.phase !== "play") return next;
  produce(next, dt);
  return next;
}

export function togglePause(state) {
  if (state.phase === "play") return { ...copy(state), phase: "paused", message: "守炉暂停；时间、敌人和裂隙均已冻结。" };
  if (state.phase === "paused") return { ...copy(state), phase: "play", message: "继续守炉。" };
  return state;
}

export function serialize(state) {
  return JSON.stringify(state);
}

export function load(raw) {
  let value;
  try { value = typeof raw === "string" ? JSON.parse(raw) : raw; } catch { return null; }
  if (!value || typeof value !== "object" || !["ready", "play", "paused", "between", "won", "lost"].includes(value.phase)) return null;
  if (value.player && value.player.attackReadyAt === undefined && Number.isFinite(value.time)) value.player.attackReadyAt = value.time;
  if (!Number.isInteger(value.wave) || value.wave < 0 || value.wave >= WAVES || !Number.isFinite(value.energyMax) || value.energyMax < 1 || !Number.isFinite(value.energy) || value.energy < 0 || value.energy > value.energyMax) return null;
  if (!Number.isFinite(value.core) || !Number.isFinite(value.coreMax) || value.core < 0 || value.core > value.coreMax || !Number.isFinite(value.waveTime) || !Number.isFinite(value.productionTimer)) return null;
  if (!Array.isArray(value.devices) || value.devices.length !== LANES * SECTORS || !Array.isArray(value.links)) return null;
  if (!value.player || !Number.isInteger(value.player.lane) || value.player.lane < 0 || value.player.lane >= LANES || !Number.isInteger(value.player.sector) || value.player.sector < 0 || value.player.sector >= SECTORS) return null;
  if (!value.boss || !Number.isInteger(value.boss.hp) || !Number.isInteger(value.boss.maxHp) || value.boss.maxHp < 1 || value.boss.hp < 0 || value.boss.hp > value.boss.maxHp || !["approach", "tell", "recover", "defeated"].includes(value.boss.mode) || !Number.isFinite(value.boss.timer) || !value.hazard || !["idle", "warning", "active"].includes(value.hazard.mode) || !Number.isFinite(value.time)) return null;
  if (!Number.isFinite(value.player.hp) || !Number.isFinite(value.player.maxHp) || value.player.hp < 0 || value.player.hp > value.player.maxHp || !Number.isFinite(value.player.parryUntil) || !Number.isFinite(value.player.invulnerableUntil) || !Number.isFinite(value.player.attackReadyAt) || !Number.isFinite(value.player.parryBonus)) return null;
  if (value.devices.some((device) => device !== null && device !== "forge" && device !== "ward")) return null;
  for (const edge of value.links) {
    if (!Array.isArray(edge) || edge.length !== 2 || !edge.every((id) => Number.isInteger(id) && id >= 0 && id < value.devices.length) || !areAdjacent(edge[0], edge[1]) || !value.devices[edge[0]] || !value.devices[edge[1]]) return null;
  }
  return copy(value);
}
