export const size = 5;
export const levels = [
  { name: "回风场", start: 22, exit: 12, cargo: [13, 19, 23], fault: 24, suspects: [24, 14] },
  { name: "冷锻线", start: 14, exit: 24, cargo: [11, 13, 15, 21, 23], fault: 12, suspects: [12, 20] },
  { name: "分岔仓", start: 22, exit: 12, cargo: [11, 13, 15, 17, 19, 21, 23], fault: 24, suspects: [24, 14] },
  { name: "终端环线", start: 14, exit: 20, cargo: [3, 7, 9, 11, 13, 15, 17, 19, 23], fault: 12, suspects: [12, 22] },
];
export const chapterNames = levels.map((level) => level.name);

function levelState(s, chapter = s.chapter) {
  const level = levels[chapter];
  return {
    train: level.start,
    exit: level.exit,
    cargo: [...level.cargo],
    fault: level.fault,
    suspects: [...level.suspects],
    revealed: [],
    repaired: false,
    shifts: 0,
    shiftLimit: level.cargo.length + 2 + s.extraShifts,
    usedFreeSurvey: false,
  };
}

export function create(seed = 54) {
  const s = {
    version: 1,
    seed,
    phase: "ready",
    chapter: 0,
    turn: 0,
    train: levels[0].start,
    exit: levels[0].exit,
    cargo: [...levels[0].cargo],
    fault: levels[0].fault,
    suspects: [...levels[0].suspects],
    revealed: [],
    repaired: false,
    shifts: 0,
    shiftLimit: levels[0].cargo.length + 2,
    extraShifts: 0,
    freeSurvey: false,
    usedFreeSurvey: false,
    score: 0,
    best: 0,
    upgrade: "",
    reason: "",
    message: "读出货单，留意两处信号候选，再决定要不要先探测。",
  };
  return s;
}

export function start(s) {
  if (s.phase !== "ready" && s.phase !== "paused") return false;
  s.phase = "live";
  s.message = "两名调度员轮流行动。越轨清货，也可以先探测或检修。";
  return true;
}

export function togglePause(s) {
  if (s.phase === "live") s.phase = "paused";
  else if (s.phase === "paused") s.phase = "live";
  else return false;
  return true;
}

export function legalMoves(s) {
  if (s.phase !== "live" || s.cargo.length === 0) return [];
  const cargo = new Set(s.cargo);
  const moves = [];
  const x = s.train % size;
  const y = Math.floor(s.train / size);
  for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
    const mx = x + dx;
    const my = y + dy;
    const tx = x + dx * 2;
    const ty = y + dy * 2;
    if (mx < 0 || mx >= size || my < 0 || my >= size || tx < 0 || tx >= size || ty < 0 || ty >= size) continue;
    const middle = my * size + mx;
    const to = ty * size + tx;
    if (!cargo.has(middle) || cargo.has(to) || to === s.train) continue;
    moves.push({ type: "jump", from: s.train, middle, to });
  }
  return moves;
}

function afterAction(s) {
  s.turn = 1 - s.turn;
  if (s.phase !== "live") return;
  if (s.shifts >= s.shiftLimit) {
    s.phase = "lost";
    s.reason = "time";
    s.message = "班次结束，货场仍未清空。重试本章，重新分配探测和检修。";
  } else if (s.cargo.length && !legalMoves(s).length && !s.revealed.includes(s.fault)) {
    // An unrevealed fault may still be repairable, so the caller can scan it.
    if (s.suspects.some((pos) => !s.revealed.includes(pos))) return;
    s.phase = "lost";
    s.reason = "stuck";
    s.message = "货车仍在场内，机车却无合法越轨路线。";
  } else if (s.cargo.length && !legalMoves(s).length && s.revealed.includes(s.fault) && !s.repaired) {
    s.message = "越轨路线已堵住。检修已揭示的断轨，或调整剩余货车的顺序。";
  } else if (s.cargo.length && !legalMoves(s).length) {
    s.phase = "lost";
    s.reason = "stuck";
    s.message = "断轨已处理，但货车仍未清空且没有合法越轨路线。";
  }
}

export function survey(s, pos) {
  if (s.phase !== "live" || !s.suspects.includes(pos) || s.revealed.length || s.shifts >= s.shiftLimit) return false;
  const free = s.freeSurvey && !s.usedFreeSurvey;
  s.revealed = [...s.suspects];
  if (free) s.usedFreeSurvey = true;
  else s.shifts++;
  s.score += 5;
  s.message = pos === s.fault
    ? `探测确认 ${station(pos)} 是断轨；另一候选站正常。先检修，才能安全落点。`
    : `探测确认 ${station(pos)} 正常；${station(s.fault)} 是隐藏断轨。`;
  afterAction(s);
  return true;
}

const station = (pos) => `${String.fromCharCode(65 + pos % size)}${Math.floor(pos / size) + 1}`;

export function repair(s) {
  if (s.phase !== "live" || !s.revealed.includes(s.fault) || s.repaired || s.shifts >= s.shiftLimit) return false;
  s.shifts++;
  s.repaired = true;
  s.score += 10;
  s.message = `${station(s.fault)} 断轨已修复，可以安全通过。`;
  afterAction(s);
  return true;
}

function chapterCleared(s) {
  s.score += Math.max(0, s.shiftLimit - s.shifts) * 25 + 150;
  s.message = `${chapterNames[s.chapter]}清场完成，余班计入维护资金。`;
  if (s.chapter === levels.length - 1) {
    s.phase = "won";
    s.message = `四座货场全部交付。战役得分 ${s.score}。`;
  } else s.phase = "interlude";
}

export function order(s, command) {
  if (s.phase !== "live" || !command || s.shifts >= s.shiftLimit) return false;
  if (command.type === "survey") return survey(s, command.pos);
  if (command.type === "repair") return repair(s);
  if (command.type !== "jump" || command.from !== s.train) return false;
  const move = legalMoves(s).find((candidate) => candidate.middle === command.middle && candidate.to === command.to);
  if (!move) return false;
  s.shifts++;
  s.train = move.to;
  s.cargo = s.cargo.filter((pos) => pos !== move.middle);
  s.score += 35;
  if (!s.repaired && s.train === s.fault) {
    s.phase = "lost";
    s.reason = "hazard";
    s.message = `机车落入未检修断轨 ${station(s.fault)}，本章中止。`;
    s.turn = 1 - s.turn;
    return true;
  }
  if (!s.cargo.length) {
    if (s.train === s.exit) chapterCleared(s);
    else {
      s.phase = "lost";
      s.reason = "exit";
      s.message = "货物已清空，但机车没能落在出库站。重试本章，调整最后一次越轨。";
    }
  } else s.message = `${station(move.middle)} 货车已出库。剩余 ${s.cargo.length} 节。`;
  if (s.phase === "live") afterAction(s);
  else s.turn = 1 - s.turn;
  return true;
}

export function chooseUpgrade(s, upgrade) {
  if (s.phase !== "interlude" || !["capacity", "scanner"].includes(upgrade)) return false;
  if (upgrade === "capacity") s.extraShifts++;
  else s.freeSurvey = true;
  s.upgrade = upgrade;
  s.chapter++;
  Object.assign(s, levelState(s));
  s.phase = "live";
  s.turn = 0;
  s.message = `${chapterNames[s.chapter]}开场。班次与检修配置已更新。`;
  return true;
}

export function retryChapter(s) {
  if (s.phase !== "lost") return false;
  Object.assign(s, levelState(s));
  s.phase = "live";
  s.turn = 0;
  s.reason = "";
  s.message = `${chapterNames[s.chapter]}重新开班。观察候选站，再安排调度。`;
  return true;
}

export function validState(s) {
  return !!s && s.version === 1 &&
    ["ready", "live", "paused", "interlude", "won", "lost"].includes(s.phase) &&
    Number.isInteger(s.chapter) && s.chapter >= 0 && s.chapter < levels.length &&
    [0, 1].includes(s.turn) && Number.isInteger(s.train) && s.train >= 0 && s.train < size * size &&
    s.exit === levels[s.chapter].exit && Array.isArray(s.cargo) &&
    new Set(s.cargo).size === s.cargo.length && s.cargo.every((pos) => Number.isInteger(pos) && pos >= 0 && pos < size * size && pos !== s.train) &&
    Array.isArray(s.suspects) && s.suspects.length === 2 && s.suspects.every((pos) => Number.isInteger(pos) && pos >= 0 && pos < size * size) &&
    s.suspects.includes(s.fault) && Array.isArray(s.revealed) && s.revealed.every((pos) => s.suspects.includes(pos)) &&
    typeof s.repaired === "boolean" && Number.isInteger(s.shifts) && s.shifts >= 0 && s.shifts <= s.shiftLimit &&
    Number.isInteger(s.shiftLimit) && s.shiftLimit >= levels[s.chapter].cargo.length + 2 &&
    Number.isInteger(s.extraShifts) && s.extraShifts >= 0 && typeof s.freeSurvey === "boolean" &&
    typeof s.usedFreeSurvey === "boolean" && Number.isFinite(s.score) && s.score >= 0 &&
    typeof s.message === "string" && s.message.length < 180;
}

export function safeLoad(raw) {
  try {
    const state = JSON.parse(raw);
    return validState(state) ? state : null;
  } catch {
    return null;
  }
}
