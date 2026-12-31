// Pure deterministic rules for the single-player prism-ward duel.
export const SIZE = 7;
export const WAVES = 5;
export const BEAT_MS = 900;
export const WINDOW_MS = 840;
export const MAX_CORE = 3;
export const MAX_SPARK = 5;
export const CORE = { x: 3, y: 3 };
export const SOCKETS = {
  north: { x: 3, y: 2 }, east: { x: 4, y: 3 }, south: { x: 3, y: 4 }, west: { x: 2, y: 3 },
};

const DIRECTIONS = {
  north: { x: 0, y: -1 }, east: { x: 1, y: 0 }, south: { x: 0, y: 1 }, west: { x: -1, y: 0 },
};
const ORDER = ["north", "east", "south", "west", "north"];
const clone = (state) => structuredClone(state);
const keyOf = (point) => `${point.x},${point.y}`;
const same = (a, b) => a.x === b.x && a.y === b.y;
const inBounds = (point) => point.x >= 0 && point.x < SIZE && point.y >= 0 && point.y < SIZE;
const opposite = (phase) => phase === "white" ? "black" : "white";

function obstaclesFor(seed, wave) {
  const patterns = [
    [{ x: 1, y: 1 }, { x: 5, y: 5 }, { x: 1, y: 5 }],
    [{ x: 5, y: 1 }, { x: 1, y: 5 }, { x: 5, y: 5 }],
    [{ x: 1, y: 1 }, { x: 5, y: 1 }, { x: 5, y: 5 }],
    [{ x: 1, y: 1 }, { x: 1, y: 5 }, { x: 5, y: 1 }],
    [{ x: 2, y: 1 }, { x: 5, y: 2 }, { x: 4, y: 5 }],
  ];
  const offset = Math.abs(seed) % patterns.length;
  return patterns[(wave - 1 + offset) % patterns.length].map((point) => ({ ...point }));
}

function spawnFor(side) {
  if (side === "north") return { x: 3, y: 0 };
  if (side === "east") return { x: 6, y: 3 };
  if (side === "south") return { x: 3, y: 6 };
  return { x: 0, y: 3 };
}

function isSocket(point) {
  return Object.values(SOCKETS).some((socket) => same(socket, point));
}

export function create(seed = 110) {
  const normalized = Number.isSafeInteger(seed) ? seed : 110;
  return {
    version: 1,
    seed: normalized,
    phase: "ready",
    wave: 1,
    beat: 0,
    lastBeatAt: 0,
    light: "white",
    player: { x: 1, y: 3, health: 3 },
    rival: { ...spawnFor(ORDER[(Math.abs(normalized) - 110 + 500) % ORDER.length]), health: 3, stunned: false },
    core: MAX_CORE,
    spark: 3,
    barriers: [],
    obstacles: obstaclesFor(normalized, 1),
    warningSide: null,
    windowAt: -Infinity,
    guarded: false,
    surgeUsed: false,
    covered: false,
    winner: null,
    message: "五道冲击即将到来。连接棱幕，读准蓄击灯，在节拍窗里守住星核。",
  };
}

export function start(state, now = 0) {
  if (state.phase !== "ready") return state;
  const next = clone(state);
  next.phase = "active";
  next.lastBeatAt = now;
  next.message = "巡行灯已亮。方向键滑行，先接入一个侧向封印。";
  return next;
}

export function restore(saved, now = 0) {
  if (!stateValid(saved)) return create(Number.isSafeInteger(saved?.seed) ? saved.seed : 110);
  const next = clone(saved);
  if (next.phase === "active") {
    next.lastBeatAt = Number.isFinite(now) ? now : 0;
    next.windowAt = next.warningSide && next.beat % 4 === 3 ? next.lastBeatAt : -Infinity;
    next.message = "本机存档已续接。检查棱幕和电容，继续守印。";
  }
  return next;
}

export function connectedBarriers(state) {
  const barriers = new Set(state.barriers.map((item) => keyOf(item)));
  const connected = new Set();
  const seen = new Set([keyOf(CORE)]);
  const queue = [{ ...CORE }];
  while (queue.length) {
    const here = queue.shift();
    for (const delta of Object.values(DIRECTIONS)) {
      const point = { x: here.x + delta.x, y: here.y + delta.y };
      const key = keyOf(point);
      if (inBounds(point) && barriers.has(key) && !seen.has(key)) {
        seen.add(key);
        connected.add(key);
        queue.push(point);
      }
    }
  }
  return connected;
}

export function coverage(state) {
  const connected = connectedBarriers(state);
  const protectedSides = Object.entries(SOCKETS).filter(([side, point]) => {
    const barrier = state.barriers.find((item) => same(item, point));
    return barrier && connected.has(keyOf(point)) && barrier.phase === state.light;
  }).map(([side]) => side);
  const poweredSides = Object.entries(SOCKETS).filter(([side, point]) => {
    const barrier = state.barriers.find((item) => same(item, point));
    return barrier && connected.has(keyOf(point));
  }).map(([side]) => side);
  return { powered: poweredSides.length, protected: protectedSides.length, sides: protectedSides };
}

export function canBuild(state, point) {
  if (!inBounds(point) || same(point, CORE) || same(point, state.player) || same(point, state.rival)) return false;
  if (state.spark < 1 || state.obstacles.some((item) => same(item, point))) return false;
  if (state.barriers.some((item) => same(item, point))) return false;
  const connected = connectedBarriers(state);
  return Object.values(DIRECTIONS).some((delta) => {
    const near = { x: point.x + delta.x, y: point.y + delta.y };
    return same(near, CORE) || connected.has(keyOf(near));
  });
}

function blocked(state, point, ignoreRival = false) {
  return !inBounds(point) || same(point, CORE) || state.obstacles.some((item) => same(item, point)) ||
    state.barriers.some((item) => same(item, point)) || (!ignoreRival && same(state.rival, point));
}

function invalid(state, message) {
  return { ...state, message };
}

function moveRival(state) {
  if (state.rival.stunned) return;
  const target = SOCKETS[state.warningSide ?? ORDER[(state.wave - 1) % ORDER.length]];
  const candidates = Object.values(DIRECTIONS).map((delta) => ({ x: state.rival.x + delta.x, y: state.rival.y + delta.y }))
    .filter((point) => inBounds(point) && !same(point, state.player) && !same(point, CORE) && !state.obstacles.some((item) => same(item, point)));
  candidates.sort((a, b) => Math.abs(a.x - target.x) + Math.abs(a.y - target.y) - (Math.abs(b.x - target.x) + Math.abs(b.y - target.y)));
  const next = candidates.find((point) => !state.barriers.some((item) => same(item, point) && item.phase === state.light)) ??
    candidates.find((point) => !state.barriers.some((item) => same(item, point)));
  if (next) {
    state.rival.x = next.x;
    state.rival.y = next.y;
  }
}

function resolveImpact(state) {
  const side = ORDER[(state.wave - 1) % ORDER.length];
  const socket = SOCKETS[side];
  const barrier = state.barriers.find((item) => same(item, socket));
  const liveNetwork = connectedBarriers(state).has(keyOf(socket));
  const shielded = barrier && liveNetwork && barrier.phase === state.light;
  if (shielded) {
    state.spark = Math.min(MAX_SPARK, state.spark + 1);
    if (state.guarded) {
      state.rival.health = Math.max(0, state.rival.health - 1);
      state.rival.stunned = true;
      state.message = `${side.toUpperCase()} 棱幕挡下冲击并回收电容；守势同步反击，斗士失去 1 点耐久。`;
    } else state.message = `${side.toUpperCase()} 棱幕共振，挡下冲击并回收一格电容。`;
  } else if (state.guarded) {
    state.rival.health = Math.max(0, state.rival.health - 1);
    state.rival.stunned = true;
    state.message = "守势压中节拍窗，镜面斗士失衡并失去 1 点耐久。";
  } else {
    state.core = Math.max(0, state.core - 1);
    state.message = `${side.toUpperCase()} 侧没有同相护幕，星核耐久 −1。`;
  }
  if (state.rival.health <= 0) {
    state.phase = "won";
    state.winner = "operator";
    state.message = "镜面斗士的三枚棱核全部熄灭。守印者赢下决斗。";
    return;
  }
  if (state.core <= 0) {
    state.phase = "lost";
    state.winner = "rival";
    state.message = "中央星核破裂。镜面斗士冲破棱幕。";
    return;
  }
  state.wave += 1;
  state.light = opposite(state.light);
  state.guarded = false;
  state.surgeUsed = false;
  state.warningSide = null;
  state.rival.stunned = false;
  if (state.wave > WAVES) {
    state.phase = "won";
    state.winner = "operator";
    state.message = "五道冲击全部被守住。星核稳定，棱幕守印完成。";
    return;
  }
  state.obstacles = obstaclesFor(state.seed, state.wave);
  state.rival = { ...spawnFor(ORDER[(state.wave - 1) % ORDER.length]), health: state.rival.health, stunned: false };
}

export function advance(state, now) {
  if (state.phase !== "active" || !Number.isFinite(now) || now < state.lastBeatAt + BEAT_MS) return state;
  const next = clone(state);
  let steps = 0;
  while (next.phase === "active" && now >= next.lastBeatAt + BEAT_MS && steps < 24) {
    next.lastBeatAt += BEAT_MS;
    next.beat += 1;
    steps += 1;
    const step = next.beat % 4;
    if (step === 1) moveRival(next);
    else if (step === 2) {
      next.warningSide = ORDER[(next.wave - 1) % ORDER.length];
      moveRival(next);
      next.message = `${next.warningSide.toUpperCase()} 边蓄击。确认相位，准备守势或补幕。`;
    } else if (step === 3) {
      next.windowAt = next.lastBeatAt;
      next.message = `${next.warningSide?.toUpperCase() ?? "侧边"} 蓄击灯闪烁：守势窗口已打开。`;
    } else {
      resolveImpact(next);
    }
    if (next.phase === "active" && next.beat % 2 === 0 && connectedBarriers(next).size >= 2)
      next.spark = Math.min(MAX_SPARK, next.spark + 1);
  }
  return next;
}

export function step(state, command, now = state.lastBeatAt) {
  if (state.phase !== "active") return state;
  if (!command || typeof command.type !== "string") return invalid(state, "无效命令。选择滑行、搭幕、调相、拆幕或守势。");
  const next = clone(state);

  if (command.type === "glide") {
    const delta = DIRECTIONS[command.direction];
    if (!delta) return invalid(state, "滑行方向无效。");
    const origin = { x: next.player.x, y: next.player.y };
    while (!blocked(next, { x: next.player.x + delta.x, y: next.player.y + delta.y })) {
      next.player.x += delta.x;
      next.player.y += delta.y;
    }
    if (same(origin, next.player)) return invalid(state, "前方无可滑行格。拆幕或改换方向。");
    next.message = `守印者滑到 ${next.player.x + 1} / ${next.player.y + 1}。`;
    return next;
  }

  if (command.type === "surge") {
    const delta = DIRECTIONS[command.direction];
    if (!delta) return invalid(state, "冲刺方向无效。");
    if (next.surgeUsed || next.spark < 2) return invalid(state, "相位冲刺每波一次，需要两格电容。");
    const first = { x: next.player.x + delta.x, y: next.player.y + delta.y };
    const destination = { x: next.player.x + delta.x * 2, y: next.player.y + delta.y * 2 };
    if (!inBounds(destination) || same(first, CORE) || same(destination, CORE) ||
        state.obstacles.some((item) => same(item, first) || same(item, destination)) ||
        same(next.rival, first) || same(next.rival, destination)) return invalid(state, "冲刺路线被星核、斗士或固定障碍封死。");
    const barrierIndex = next.barriers.findIndex((item) => same(item, first));
    if (next.barriers.some((item) => same(item, destination))) return invalid(state, "冲刺落点被棱幕占据。");
    if (barrierIndex >= 0) next.barriers.splice(barrierIndex, 1);
    next.player.x = destination.x;
    next.player.y = destination.y;
    next.spark -= 2;
    next.surgeUsed = true;
    next.message = barrierIndex >= 0 ? "相位冲刺击碎一段棱幕并脱离封锁。" : "相位冲刺越过一格，脱离封锁。";
    return next;
  }

  if (command.type === "build") {
    const point = { x: Number(command.x), y: Number(command.y) };
    if (!canBuild(state, point)) return invalid(state, "棱幕必须接触星核或已通电网络，并且需要空格和一格电容。");
    next.spark -= 1;
    next.barriers.push({ ...point, phase: next.light });
    const seal = Object.entries(SOCKETS).find(([, socket]) => same(socket, point))?.[0];
    next.message = seal ? `${seal.toUpperCase()} 封印接入网络，${next.light === "white" ? "白" : "黑"}相蓄能。` : "新棱幕接入星核网络。";
    return next;
  }

  if (command.type === "tune") {
    const point = { x: Number(command.x), y: Number(command.y) };
    const barrier = next.barriers.find((item) => same(item, point));
    if (!barrier) return invalid(state, "只能调相本场已建的棱幕。");
    if (next.spark < 1) return invalid(state, "电容不足，无法切换棱幕相位。");
    barrier.phase = opposite(barrier.phase);
    next.spark -= 1;
    next.message = `棱幕翻转为${barrier.phase === "white" ? "白" : "黑"}相。`;
    return next;
  }

  if (command.type === "dismantle") {
    const point = { x: Number(command.x), y: Number(command.y) };
    const index = next.barriers.findIndex((item) => same(item, point));
    if (index < 0) return invalid(state, "没有可回收的棱幕。");
    next.barriers.splice(index, 1);
    next.spark = Math.min(MAX_SPARK, next.spark + 1);
    next.message = "拆回一片棱幕，回收一格电容。";
    return next;
  }

  if (command.type === "guard") {
    const open = next.warningSide && now >= next.windowAt && now - next.windowAt <= WINDOW_MS;
    if (!open) return invalid(state, "守势窗口尚未打开。等蓄击灯闪烁再按。 ");
    next.guarded = true;
    next.message = "守印者进入守势，等待镜面斗士的冲击。";
    return next;
  }

  if (command.type === "strike") {
    const open = next.warningSide && now >= next.windowAt && now - next.windowAt <= WINDOW_MS;
    const distance = Math.abs(next.player.x - next.rival.x) + Math.abs(next.player.y - next.rival.y);
    if (next.rival.stunned) return invalid(state, "镜面斗士已经失衡，本次窗口不能重复反击。");
    if (!open || distance !== 1) return invalid(state, "必须在蓄击节拍窗内贴近镜面斗士才能反击。");
    next.rival.health = Math.max(0, next.rival.health - 1);
    next.rival.stunned = true;
    next.message = `节拍反击命中。镜面斗士耐久 ${next.rival.health} / 3。`;
    if (next.rival.health === 0) {
      next.phase = "won";
      next.winner = "operator";
      next.message = "镜面斗士的三枚棱核全部熄灭。守印者赢下决斗。";
    }
    return next;
  }

  return invalid(state, "未知命令。选择滑行、搭幕、调相、拆幕或守势。");
}

export function isWindowOpen(state, now) {
  return Boolean(state.warningSide && now >= state.windowAt && now - state.windowAt <= WINDOW_MS);
}

export function stateValid(state) {
  if (!state || state.version !== 1 || !["ready", "active", "won", "lost"].includes(state.phase) ||
      !Number.isInteger(state.wave) || state.wave < 1 || state.wave > WAVES + 1 ||
      !Number.isInteger(state.beat) || state.beat < 0 || !["white", "black"].includes(state.light) ||
      !Number.isInteger(state.core) || state.core < 0 || state.core > MAX_CORE ||
      !Number.isInteger(state.spark) || state.spark < 0 || state.spark > MAX_SPARK ||
      !Array.isArray(state.barriers) || !Array.isArray(state.obstacles) || typeof state.message !== "string" ||
      (state.warningSide !== null && !Object.hasOwn(SOCKETS, state.warningSide)) ||
      !Number.isFinite(state.lastBeatAt) ||
      (state.windowAt !== null && !Number.isFinite(state.windowAt) && state.windowAt !== -Infinity) ||
      !Number.isInteger(state.rival?.health) || state.rival.health < 0 || state.rival.health > 3 ||
      typeof state.rival?.stunned !== "boolean" || typeof state.guarded !== "boolean") return false;
  const points = new Set();
  for (const point of [...state.barriers, ...state.obstacles, state.player, state.rival]) {
    if (!point || !Number.isInteger(point.x) || !Number.isInteger(point.y) || !inBounds(point)) return false;
  }
  for (const barrier of state.barriers) {
    const key = keyOf(barrier);
    if (points.has(key) || !["white", "black"].includes(barrier.phase)) return false;
    points.add(key);
  }
  return true;
}
