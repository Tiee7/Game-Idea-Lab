export const BOARD_SIZES = [5, 7, 9];
export const MAX_HEARTS = 3;
export const MAX_FOCUS = 2;
export const BEAT_MS = 2400;

export const DIRECTIONS = {
  N: { x: 0, y: -1, label: "北" },
  E: { x: 1, y: 0, label: "东" },
  S: { x: 0, y: 1, label: "南" },
  W: { x: -1, y: 0, label: "西" },
};

export const INTENTS = {
  jab: "点刺",
  cross: "横扫",
  rake: "纵劈",
  crush: "坠击",
};

const copy = (value) => structuredClone(value);
const inside = (size, x, y) => x >= 0 && y >= 0 && x < size && y < size;
const keyOf = (x, y) => `${x},${y}`;

function hash(seed, bout, x, y) {
  let value = (seed ^ Math.imul(bout + 1, 0x9e3779b1) ^ Math.imul(x + 11, 0x85ebca6b) ^ Math.imul(y + 17, 0xc2b2ae35)) >>> 0;
  value ^= value >>> 16;
  value = Math.imul(value, 0x7feb352d) >>> 0;
  value ^= value >>> 15;
  return value >>> 0;
}

function manhattan(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

function faceToward(from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? "E" : "W";
  return dy >= 0 ? "S" : "N";
}

function boutCells(size, seed, bout) {
  const center = Math.floor(size / 2);
  const cells = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const edge = x === 0 || y === 0 || x === size - 1 || y === size - 1;
      const laneEdge = (x === 0 || x === size - 1) && y === center || (y === 0 || y === size - 1) && x === center;
      const danger = laneEdge || edge && hash(seed, bout, x, y) % 11 === 0;
      cells.push({ x, y, danger, mirror: false });
    }
  }
  const mirror = { x: center, y: Math.max(1, center - 1), danger: false, mirror: true };
  const mirrorCell = cells.find((cell) => cell.x === mirror.x && cell.y === mirror.y);
  Object.assign(mirrorCell, mirror);
  return cells;
}

function makeIntent(run, turn = run.turn) {
  const kinds = ["jab", "cross", "rake", "crush"];
  const kind = kinds[(turn + run.round) % kinds.length];
  const p = run.player;
  const cells = [];
  const push = (x, y) => { if (inside(run.size, x, y) && !cells.some((cell) => cell.x === x && cell.y === y)) cells.push({ x, y }); };
  if (kind === "jab") push(p.x, p.y);
  if (kind === "cross") {
    for (let dx = -1; dx <= 1; dx++) push(p.x + dx, p.y);
  }
  if (kind === "rake") {
    for (let dy = -1; dy <= 1; dy++) push(p.x, p.y + dy);
  }
  if (kind === "crush") {
    push(p.x, p.y);
    push(p.x - 1, p.y);
    push(p.x + 1, p.y);
    push(p.x, p.y - 1);
    push(p.x, p.y + 1);
  }
  return {
    type: kind,
    cells,
    facing: faceToward(p, run.rival),
    serial: turn,
    mirrored: false,
  };
}

function setupBout(run, round) {
  const size = BOARD_SIZES[round];
  const center = Math.floor(size / 2);
  run.round = round;
  run.size = size;
  run.player = { x: 1, y: center, hearts: MAX_HEARTS, maxHearts: MAX_HEARTS };
  run.rival = { x: size - 2, y: center, hearts: 3, maxHearts: 3, exposed: false };
  run.cells = boutCells(size, run.seed, round);
  run.focus = MAX_FOCUS;
  run.turn = 0;
  run.pending = null;
  run.forecast = [];
  run.intent = makeIntent(run, 0);
  run.mirrorFlips = 0;
  run.boutScore = 0;
}

export function createRun(seed = 117) {
  const run = {
    seed: Number(seed) >>> 0 || 117,
    phase: "ready",
    round: 0,
    size: BOARD_SIZES[0],
    wins: 0,
    losses: 0,
    totalTurns: 0,
    score: 0,
    player: { x: 1, y: 2, hearts: MAX_HEARTS, maxHearts: MAX_HEARTS },
    rival: { x: 3, y: 2, hearts: 3, maxHearts: 3, exposed: false },
    cells: [],
    focus: MAX_FOCUS,
    intent: null,
    forecast: [],
    turn: 0,
    pending: null,
    mirrorFlips: 0,
    lastReflected: null,
    boutScore: 0,
    message: "看清红色预告，再用一步避开或正面架势。成功格挡与闪开都会留下反击窗口。",
    result: "",
  };
  setupBout(run, 0);
  run.message = "按下开始进入 5×5 擂台。第一拍的红点会落在你当前站位。";
  return run;
}

export function start(run) {
  if (run.phase !== "ready") return run;
  const next = copy(run);
  next.phase = "play";
  next.message = "第一拍已亮。移动离开红区，或选择朝对手方向架势。";
  return next;
}

export function adjacent(a, b) {
  return manhattan(a, b) === 1;
}

function validAction(run, action) {
  if (!action || typeof action !== "object" || typeof action.type !== "string") return false;
  if (action.type === "wait" || action.type === "strike") return true;
  if (action.type === "move") {
    const d = DIRECTIONS[action.dir];
    return Boolean(d) && inside(run.size, run.player.x + d.x, run.player.y + d.y)
      && !(run.rival.x === run.player.x + d.x && run.rival.y === run.player.y + d.y);
  }
  if (action.type === "guard") return Boolean(DIRECTIONS[action.dir]);
  if (action.type === "insight") return run.focus > 0;
  if (action.type === "flip") {
    return run.focus > 0 && Number.isInteger(action.x) && Number.isInteger(action.y)
      && run.cells.some((cell) => cell.x === action.x && cell.y === action.y && cell.mirror);
  }
  return false;
}

export function queueAction(run, action) {
  if (run.phase !== "play" || run.pending || !validAction(run, action)) return run;
  const next = copy(run);
  next.pending = copy(action);
  next.message = action.type === "wait"
    ? "本拍选择停步；红区命中后会失去一格生命。"
    : `已锁定本拍动作：${actionLabel(action)}。拍点结算前可以检查红色攻击区。`;
  return next;
}

function actionLabel(action) {
  if (action.type === "move") return `踏步·${DIRECTIONS[action.dir].label}`;
  if (action.type === "guard") return `架势·${DIRECTIONS[action.dir].label}`;
  if (action.type === "flip") return "翻转镜盘";
  if (action.type === "insight") return "洞察后两拍";
  if (action.type === "strike") return "反击";
  return "停步";
}

function revealForecast(run) {
  return [1, 2].map((ahead) => {
    const kinds = ["jab", "cross", "rake", "crush"];
    return kinds[(run.turn + ahead + run.round) % kinds.length];
  });
}

function hitIntent(run, intent) {
  return intent.cells.some((cell) => cell.x === run.player.x && cell.y === run.player.y);
}

function toggleMirrorLines(run, mirror) {
  for (const cell of run.cells) {
    if (cell.x === mirror.x || cell.y === mirror.y) cell.danger = !cell.danger;
  }
}

function reflectIntent(run) {
  run.intent.cells = run.intent.cells.map(({ x, y }) => ({ x: run.size - 1 - x, y: run.size - 1 - y }));
  run.intent.facing = ({ N: "S", E: "W", S: "N", W: "E" })[run.intent.facing];
  run.intent.mirrored = !run.intent.mirrored;
}

function finishBout(run, won, message) {
  if (won) {
    run.wins += 1;
    const earned = 100 + run.player.hearts * 15 + run.focus * 8;
    run.score += earned;
    run.boutScore = earned;
    run.message = `${message} 本局 +${earned} 分；${run.wins} 胜 ${run.losses} 负。`;
  } else {
    run.losses += 1;
    run.boutScore = 0;
    run.message = `${message} 本局落败；${run.wins} 胜 ${run.losses} 负。`;
  }
  run.pending = null;
  run.forecast = [];
  if (run.wins >= 2) {
    run.phase = "won";
    run.result = `两胜夺下三段擂台，累计 ${run.score} 分。`;
  } else if (run.losses >= 2) {
    run.phase = "lost";
    run.result = `对手先拿两胜。你累计 ${run.wins} 胜；重开可试另一种进身路线。`;
  } else if (run.round >= BOARD_SIZES.length - 1) {
    run.phase = run.wins > run.losses ? "won" : "lost";
    run.result = run.phase === "won" ? `三局结束，你以 ${run.wins} 比 ${run.losses} 获胜。` : `三局结束，对手以 ${run.losses} 比 ${run.wins} 获胜。`;
  } else {
    run.phase = "between";
  }
}

export function resolveBeat(run) {
  if (run.phase !== "play") return run;
  const next = copy(run);
  next.lastReflected = null;
  const action = next.pending || { type: "wait" };
  next.pending = null;
  let guardDir = null;
  let staggered = false;
  let message = "";

  if (action.type === "move") {
    const d = DIRECTIONS[action.dir];
    next.player.x += d.x;
    next.player.y += d.y;
    message = `你向${d.label}踏步，${hitIntent(next, next.intent) ? "还在红色攻击区" : "离开了本拍红区"}。`;
  } else if (action.type === "guard") {
    guardDir = action.dir;
    message = `你朝${DIRECTIONS[action.dir].label}架势。`;
  } else if (action.type === "strike") {
    if (next.rival.exposed && adjacent(next.player, next.rival)) {
      next.rival.hearts -= 1;
      next.rival.exposed = false;
      next.score += 20;
      staggered = true;
      message = `反击命中！对手还剩 ${Math.max(0, next.rival.hearts)}/3 格耐久。`;
    } else if (!adjacent(next.player, next.rival)) {
      message = "距离还差一格，反击没能触及对手。";
    } else {
      message = "对手尚未露出破绽，重击被架住。";
    }
  } else if (action.type === "insight") {
    next.focus -= 1;
    next.forecast = revealForecast(next);
    message = `洞察耗用 1 点专注；后两拍是「${INTENTS[next.forecast[0]]} → ${INTENTS[next.forecast[1]]}」。`;
  } else if (action.type === "flip") {
    const mirror = next.cells.find((cell) => cell.x === action.x && cell.y === action.y && cell.mirror);
    next.focus -= 1;
    next.mirrorFlips += 1;
    toggleMirrorLines(next, mirror);
    reflectIntent(next);
    next.lastReflected = copy(next.intent);
    next.forecast = revealForecast(next);
    message = `镜盘翻转：红色预告已反射，${mirror.x + 1} 列与 ${mirror.y + 1} 行的危险相位改变；后两拍已显影。`;
  } else {
    message = "你留在原地，等待这一拍落下。";
  }

  const isHit = hitIntent(next, next.intent);
  let guarded = false;
  if (!staggered && isHit) {
    if (guardDir === next.intent.facing) {
      guarded = true;
      next.rival.exposed = true;
      next.score += 10;
      message += " 架势正对来招，成功格挡；对手露出破绽。";
    } else {
      next.player.hearts -= 1;
      next.rival.exposed = false;
      message += guardDir ? " 架势方向错开，受击。" : " 被攻击命中，失去一格耐久。";
    }
  } else if (!staggered) {
    next.rival.exposed = true;
    message += " 攻击落空，对手露出破绽。";
  }

  if (next.cells.some((cell) => cell.x === next.player.x && cell.y === next.player.y && cell.danger)) {
    next.player.hearts -= 1;
    message += " 脚下危险格灼伤了你。";
  }

  next.turn += 1;
  next.totalTurns += 1;
  if (next.rival.hearts <= 0) {
    finishBout(next, true, `${message} 对手被迫退场。`);
    return next;
  }
  if (next.player.hearts <= 0) {
    finishBout(next, false, `${message} 你的耐久耗尽。`);
    return next;
  }

  next.intent = makeIntent(next, next.turn);
  next.message = message;
  return next;
}

export function nextBout(run) {
  if (run.phase !== "between" || run.round >= BOARD_SIZES.length - 1) return run;
  const next = copy(run);
  setupBout(next, run.round + 1);
  next.phase = "play";
  next.message = `擂台扩展到 ${next.size}×${next.size}。你和对手都恢复耐久，专注补满；注意新的危险格。`;
  return next;
}

export function restart(seed = 117) {
  return createRun(seed);
}

export function snapshot(run) {
  return copy(run);
}

export function validateRun(value) {
  if (!value || typeof value !== "object") return false;
  if (!["ready", "play", "between", "won", "lost"].includes(value.phase)) return false;
  if (!Number.isInteger(value.round) || value.round < 0 || value.round >= BOARD_SIZES.length) return false;
  if (value.size !== BOARD_SIZES[value.round]) return false;
  if (!Number.isInteger(value.wins) || value.wins < 0 || value.wins > 2) return false;
  if (!Number.isInteger(value.losses) || value.losses < 0 || value.losses > 2) return false;
  if (!value.player || !Number.isInteger(value.player.x) || !Number.isInteger(value.player.y)
      || !inside(value.size, value.player.x, value.player.y) || !Number.isInteger(value.player.hearts)
      || value.player.hearts < 0 || value.player.hearts > MAX_HEARTS) return false;
  if (!value.rival || !Number.isInteger(value.rival.x) || !Number.isInteger(value.rival.y)
      || !inside(value.size, value.rival.x, value.rival.y) || !Number.isInteger(value.rival.hearts)
      || value.rival.hearts < 0 || value.rival.hearts > 3) return false;
  if (!Array.isArray(value.cells) || !Array.isArray(value.forecast)) return false;
  if (value.cells.length !== value.size * value.size || !Number.isInteger(value.focus) || value.focus < 0 || value.focus > MAX_FOCUS) return false;
  if (value.pending !== null && value.pending !== undefined && !validAction(value, value.pending)) return false;
  if (value.phase === "play" && (!value.intent || !Array.isArray(value.intent.cells))) return false;
  return true;
}
