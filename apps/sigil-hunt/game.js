// Deterministic rules for a short turn-based rune-skiff duel.
export const SIZE = 7;
export const MAX_HULL = 3;
export const MAX_ARMOR = 3;
export const ACTIONS_PER_ROUND = 2;
export const MAX_ROUNDS = 8;

export const SIGILS = [
  { id: "jade", name: "青金", glyph: "◈", color: "#83d5c7" },
  { id: "amber", name: "琥珀", glyph: "△", color: "#efbd78" },
  { id: "rose", name: "绯晶", glyph: "◇", color: "#db9ad2" },
];

const ROTATE = (point, turns) => {
  let { x, y } = point;
  for (let i = 0; i < turns; i += 1) [x, y] = [SIZE - 1 - y, x];
  return { x, y };
};
const clone = (value) => structuredClone(value);
const log = (state, message) => {
  state.message = message;
  state.log.unshift(message);
  state.log.length = Math.min(7, state.log.length);
};

function layout(seed) {
  const rotation = Math.abs(seed - 112) % 4;
  const pairs = [
    { id: "jade", glyph: "◈", cells: [{ x: 1, y: 1 }, { x: 5, y: 5 }] },
    { id: "amber", glyph: "△", cells: [{ x: 5, y: 1 }, { x: 1, y: 5 }] },
    { id: "rose", glyph: "◇", cells: [{ x: 1, y: 3 }, { x: 5, y: 3 }] },
  ].map((pair) => ({ ...pair, cells: pair.cells.map((point) => ROTATE(point, rotation)), linked: false }));
  const obstacles = [{ x: 2, y: 2 }, { x: 4, y: 2 }, { x: 2, y: 4 }, { x: 4, y: 4 }]
    .map((point) => ROTATE(point, rotation));
  const weaknessOrder = rotation % 2 === 0 ? ["jade", "amber", "rose"] : ["amber", "rose", "jade"];
  return { pairs, obstacles, weaknessOrder };
}

export function warningFor(seed, round) {
  const rotation = Math.abs(seed - 112) % 4;
  const patterns = [
    { type: "row", value: 6 },
    { type: "column", value: 1 },
    { type: "diagonal", value: 0 },
    { type: "row", value: 2 },
    { type: "column", value: 5 },
    { type: "antidiagonal", value: SIZE - 1 },
    { type: "row", value: 4 },
    { type: "column", value: 3 },
  ];
  const pattern = patterns[(round - 1 + rotation) % patterns.length];
  return { ...pattern, round };
}

export function warningCells(warning) {
  if (warning.type === "row") return Array.from({ length: SIZE }, (_, x) => ({ x, y: warning.value }));
  if (warning.type === "column") return Array.from({ length: SIZE }, (_, y) => ({ x: warning.value, y }));
  if (warning.type === "diagonal") return Array.from({ length: SIZE }, (_, i) => ({ x: i, y: i }));
  return Array.from({ length: SIZE }, (_, i) => ({ x: SIZE - 1 - i, y: i }));
}

export function createRun(seed = 112) {
  const normalized = Number.isSafeInteger(seed) ? seed : 112;
  const { pairs, obstacles, weaknessOrder } = layout(normalized);
  return {
    version: 1,
    seed: normalized,
    phase: "ready",
    round: 1,
    maxRounds: MAX_ROUNDS,
    actionsLeft: ACTIONS_PER_ROUND,
    player: { x: 3, y: 6, hull: MAX_HULL },
    rival: { x: 3, y: 0, armor: MAX_ARMOR, weaknessOrder, weakIndex: 0 },
    pairs,
    ammo: Object.fromEntries(SIGILS.map((sigil) => [sigil.id, 0])),
    obstacles,
    warning: warningFor(normalized, 1),
    shield: false,
    stunned: false,
    pairedCount: 0,
    winner: null,
    message: "镜骑士已举弦。先看预告线，再安排本轮两次命令。",
    log: ["星盘对决建立；三组同纹星印会为符炮产出限量弹药。"],
  };
}

export function currentWeakness(state) {
  return state.rival.weaknessOrder[state.rival.weakIndex % state.rival.weaknessOrder.length];
}

export function currentPair(state, id) {
  return state.pairs.find((pair) => pair.id === id) || null;
}

export function isWarningCell(state, point) {
  return warningCells(state.warning).some((cell) => cell.x === point.x && cell.y === point.y);
}

export function canAim(state, target = state.rival) {
  const targetDx = target.x - state.player.x;
  const targetDy = target.y - state.player.y;
  if (targetDx === 0 && targetDy === 0) return false;
  if (!(targetDx === 0 || targetDy === 0 || Math.abs(targetDx) === Math.abs(targetDy))) return false;
  const dx = state.rival.x - state.player.x;
  const dy = state.rival.y - state.player.y;
  if (dx === 0 && dy === 0) return false;
  if (!(dx === 0 || dy === 0 || Math.abs(dx) === Math.abs(dy))) return false;
  const sx = Math.sign(dx);
  const sy = Math.sign(dy);
  if (Math.sign(targetDx) !== sx || Math.sign(targetDy) !== sy ||
      (targetDx !== 0 && targetDy !== 0 && Math.abs(targetDx) !== Math.abs(targetDy)) ||
      (targetDx === 0 && dx !== 0) || (targetDy === 0 && dy !== 0)) return false;
  let x = state.player.x + sx;
  let y = state.player.y + sy;
  while (x !== state.rival.x || y !== state.rival.y) {
    if (state.obstacles.some((point) => point.x === x && point.y === y)) return false;
    x += sx;
    y += sy;
  }
  return true;
}

function resolveRound(state) {
  let message = `第 ${state.round} 轮结束。`;
  if (state.stunned) {
    message = "命中令镜骑士失衡；它这一轮无法完成扫射。";
  } else if (isWarningCell(state, state.player)) {
    if (state.shield) {
      state.shield = false;
      message = "预告射线命中护盾；符艇没有受损。";
    } else {
      state.player.hull -= 1;
      message = `符艇被扫射擦中，耐久 ${Math.max(0, state.player.hull)}/${MAX_HULL}。`;
    }
  } else {
    state.shield = false;
    message = "预告射线掠过空格；符艇安全。";
  }
  state.stunned = false;
  log(state, message);
  if (state.player.hull <= 0) {
    state.phase = "lost";
    state.winner = "rival";
    log(state, "符艇耐久归零；镜骑士守住了星盘。重排配对路线再战。 ");
    return;
  }
  if (state.round >= state.maxRounds) {
    state.phase = "lost";
    state.winner = "rival";
    log(state, "星盘收束到最后一轮，镜甲仍未击穿。可先装填当前弱点，再择机开火。 ");
    return;
  }
  state.round += 1;
  state.actionsLeft = ACTIONS_PER_ROUND;
  state.warning = warningFor(state.seed, state.round);
  log(state, `第 ${state.round} 轮预告：${warningName(state.warning)}；骑士弱点为${sigilName(currentWeakness(state))}。`);
}

export function warningName(warning) {
  if (warning.type === "row") return `第 ${warning.value + 1} 行扫射`;
  if (warning.type === "column") return `第 ${warning.value + 1} 列扫射`;
  if (warning.type === "diagonal") return "主对角线扫射";
  return "副对角线扫射";
}

export function sigilName(id) {
  return SIGILS.find((sigil) => sigil.id === id)?.name || "未知星印";
}

function spend(state, actionMessage) {
  log(state, actionMessage);
  state.actionsLeft -= 1;
  if (state.actionsLeft <= 0) resolveRound(state);
}

export function start(state) {
  if (state.phase !== "ready") return state;
  const next = clone(state);
  next.phase = "active";
  log(next, `第 1 轮开始；预告${warningName(next.warning)}。`);
  return next;
}

export function move(state, dx, dy) {
  if (state.phase !== "active" || Math.abs(dx) + Math.abs(dy) !== 1 || state.actionsLeft < 1) return state;
  const x = state.player.x + dx;
  const y = state.player.y + dy;
  if (x < 0 || x >= SIZE || y < 0 || y >= SIZE) return state;
  if (state.obstacles.some((point) => point.x === x && point.y === y)) return state;
  const next = clone(state);
  next.player.x = x;
  next.player.y = y;
  spend(next, `符艇驶到 ${String.fromCharCode(65 + x)}${y + 1} 格。`);
  return next;
}

export function pairSigils(state, id, fromIndex = 0, toIndex = 1) {
  if (state.phase !== "active" || state.actionsLeft < 1 || fromIndex === toIndex) return state;
  const pair = currentPair(state, id);
  if (!pair || pair.linked) return state;
  if (!pair.cells[fromIndex] || !pair.cells[toIndex]) return state;
  const next = clone(state);
  const found = currentPair(next, id);
  found.linked = true;
  next.ammo[id] += 1;
  next.pairedCount += 1;
  spend(next, `拖接${sigilName(id)}双星印，符炮产出 1 枚${sigilName(id)}弹。`);
  return next;
}

export function guard(state) {
  if (state.phase !== "active" || state.actionsLeft < 1 || state.shield) return state;
  const next = clone(state);
  next.shield = true;
  spend(next, "符艇升起一层护盾；本轮可抵消一次预告扫射。 ");
  return next;
}

export function fire(state, target = state.rival) {
  if (state.phase !== "active" || state.actionsLeft < 1 || !canAim(state, target)) return state;
  const weak = currentWeakness(state);
  if (state.ammo[weak] < 1) return state;
  const next = clone(state);
  next.ammo[weak] -= 1;
  next.rival.armor -= 1;
  next.rival.weakIndex += 1;
  next.stunned = true;
  if (next.rival.armor <= 0) {
    next.phase = "won";
    next.winner = "player";
    log(next, "第三枚镜甲碎裂；星盘重归静默，符艇完成护航。 ");
    return next;
  }
  spend(next, `命中${sigilName(weak)}弱点；镜甲 ${next.rival.armor}/${MAX_ARMOR}，本轮扫射被打断。`);
  return next;
}

export function pause(state) {
  if (state.phase !== "active") return state;
  const next = clone(state);
  next.phase = "paused";
  log(next, "战局暂停；位置和符印装填已保存。 ");
  return next;
}

export function resume(state) {
  if (state.phase !== "paused") return state;
  const next = clone(state);
  next.phase = "active";
  log(next, "战局继续；检查当前预告线。 ");
  return next;
}

export function stateValid(state) {
  return Boolean(
    state && state.version === 1 && Number.isSafeInteger(state.seed) &&
    ["ready", "active", "paused", "won", "lost"].includes(state.phase) &&
    Number.isInteger(state.round) && state.round >= 1 && state.round <= MAX_ROUNDS &&
    Number.isInteger(state.actionsLeft) && state.actionsLeft >= 0 && state.actionsLeft <= ACTIONS_PER_ROUND &&
    Number.isInteger(state.player?.x) && state.player.x >= 0 && state.player.x < SIZE &&
    Number.isInteger(state.player?.y) && state.player.y >= 0 && state.player.y < SIZE &&
    Number.isInteger(state.player?.hull) && state.player.hull >= 0 && state.player.hull <= MAX_HULL &&
    Number.isInteger(state.rival?.armor) && state.rival.armor >= 0 && state.rival.armor <= MAX_ARMOR &&
    Array.isArray(state.pairs) && state.pairs.length === SIGILS.length &&
    state.ammo && SIGILS.every((sigil) => Number.isInteger(state.ammo[sigil.id]) && state.ammo[sigil.id] >= 0) &&
    Array.isArray(state.log) && typeof state.message === "string"
  );
}

