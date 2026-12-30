export const chapters = [
  { name: "引潮环", nodes: 8, beacons: [1, 3, 5] },
  { name: "折光环", nodes: 10, beacons: [1, 5, 8] },
  { name: "极昼环", nodes: 12, beacons: [1, 5, 9] },
];
export const maxCore = 7;
export const maxStamina = 3;
export const roleNames = { runner: "飞步手", tuner: "调相师", warden: "守环者" };

const opposite = (team) => 1 - team;
const mod = (n, size) => (n % size + size) % size;
export const ringDistance = (a, b, size) => Math.min(mod(a - b, size), mod(b - a, size));

export function create(mode = "practice", seed = 106) {
  const chapter = chapters[0];
  return {
    version: 1,
    mode: mode === "online" ? "online" : "practice",
    seed,
    phase: "ready",
    chapter: 0,
    round: 0,
    turn: 0,
    revision: 0,
    nodes: chapter.nodes,
    cores: [maxCore, maxCore],
    pressure: [0, 0],
    units: [
      { id: "A1", team: 0, role: "runner", pos: 0, stamina: 3, dashReady: true, guard: 0 },
      { id: "A2", team: 0, role: "tuner", pos: 1, stamina: 3, dashReady: false, guard: 0 },
      { id: "A3", team: 0, role: "warden", pos: 2, stamina: 3, dashReady: false, guard: 0 },
      { id: "B1", team: 1, role: "runner", pos: 4, stamina: 3, dashReady: true, guard: 0 },
      { id: "B2", team: 1, role: "tuner", pos: 5, stamina: 3, dashReady: false, guard: 0 },
      { id: "B3", team: 1, role: "warden", pos: 6, stamina: 3, dashReady: false, guard: 0 },
    ],
    beacons: chapter.beacons.map((pos, index) => ({
      id: `K${index + 1}`,
      pos,
      phase: [0, 0, 1][index],
    })),
    winner: null,
    sudden: false,
    message: "三座信标争多数。调相能改变控制归属，冲刺与攻击会耗尽行动者体力。",
    lastAction: null,
  };
}

export function start(s) {
  if (s.phase !== "ready" && s.phase !== "paused") return false;
  s.phase = "live";
  s.message = `${chapters[s.chapter].name}开战。先手：${s.turn === 0 ? "极昼" : "极夜"}。`;
  return true;
}

export function togglePause(s) {
  if (s.phase === "live") s.phase = "paused";
  else if (s.phase === "paused") s.phase = "live";
  else return false;
  return true;
}

export function occupied(s, pos, except = "") {
  return s.units.some((unit) => unit.id !== except && unit.pos === pos);
}

export function beaconOwners(s) {
  return s.beacons.map((beacon) => {
    const unit = s.units.find((candidate) => candidate.pos === beacon.pos);
    return unit && unit.team === beacon.phase ? unit.team : null;
  });
}

export function controlCount(s, team) {
  return beaconOwners(s).filter((owner) => owner === team).length;
}

function action(kind, unit, fields = {}) {
  return { kind, unit: unit.id, ...fields };
}

function protectedFromStrike(s, target) {
  return target.guard > 0 || s.units.some((ally) => ally.team === target.team && ally.role === "warden" &&
    ally.guard > 0 && ringDistance(ally.pos, target.pos, s.nodes) <= 1);
}

export function legalActions(s, team = s.turn, unitId = null) {
  if (s.phase !== "live" || team !== s.turn || ![0, 1].includes(team)) return [];
  const units = s.units.filter((unit) => unit.team === team && (!unitId || unit.id === unitId));
  const actions = [];
  for (const unit of units) {
    for (const direction of [-1, 1]) {
      const to = mod(unit.pos + direction, s.nodes);
      if (!occupied(s, to, unit.id)) actions.push(action("move", unit, { to }));
      const dashVia = to;
      const dashTo = mod(unit.pos + 2 * direction, s.nodes);
      if ((unit.stamina > 0 || (unit.role === "runner" && unit.dashReady)) &&
        !occupied(s, dashVia, unit.id) && !occupied(s, dashTo, unit.id))
        actions.push(action("dash", unit, { to: dashTo, direction }));
    }
    for (const foe of s.units.filter((candidate) => candidate.team !== team)) {
      const d = mod(foe.pos - unit.pos, s.nodes);
      const direction = d === 1 ? 1 : d === s.nodes - 1 ? -1 : 0;
      if (!direction || unit.stamina < 1) continue;
      const landing = mod(foe.pos + direction, s.nodes);
      if (protectedFromStrike(s, foe) || !occupied(s, landing, foe.id))
        actions.push(action("strike", unit, { target: foe.id, direction }));
    }
    for (const beacon of s.beacons) {
      if (ringDistance(unit.pos, beacon.pos, s.nodes) <= (unit.role === "tuner" ? 2 : 1) && unit.stamina > 0)
        actions.push(action("tune", unit, { beacon: beacon.id }));
    }
    for (const ally of s.units.filter((candidate) => candidate.team === team && !candidate.guard &&
      (candidate.id === unit.id || (unit.role === "warden" && ringDistance(candidate.pos, unit.pos, s.nodes) <= 1))))
      actions.push(action("guard", unit, { target: ally.id }));
    if (unit.stamina < maxStamina) actions.push(action("rest", unit));
  }
  return actions;
}

function unitById(s, id) {
  return s.units.find((unit) => unit.id === id) || null;
}

function resolvePulse(s) {
  const held = [controlCount(s, 0), controlCount(s, 1)];
  let scored = null;
  if (held[0] >= 2) {
    s.cores[1] = Math.max(0, s.cores[1] - 1);
    s.pressure[0]++;
    scored = 0;
  } else if (held[1] >= 2) {
    s.cores[0] = Math.max(0, s.cores[0] - 1);
    s.pressure[1]++;
    scored = 1;
  }
  if (s.cores[0] === 0 || s.cores[1] === 0) {
    s.phase = "won";
    s.winner = s.cores[0] === 0 ? 1 : 0;
    s.message = `${s.winner === 0 ? "极昼" : "极夜"}的信标压穿对方核心。对局结束。`;
    return;
  }

  s.round++;
  for (const unit of s.units) {
    unit.stamina = Math.min(maxStamina, unit.stamina + 1);
    if (unit.role === "runner") unit.dashReady = true;
  }
  if (scored === null) s.message = `第 ${s.round} 轮：无人占据两座同相信标。核心压力不变。`;
  else s.message = `第 ${s.round} 轮：${scored === 0 ? "极昼" : "极夜"}掌握多数信标，对手核心 −1。`;

  if (s.round === 3 || s.round === 6) {
    const oldNodes = s.nodes;
    s.chapter++;
    s.nodes = chapters[s.chapter].nodes;
    for (const unit of s.units) unit.pos = mod(Math.round(unit.pos * s.nodes / oldNodes), s.nodes);
    s.beacons = s.beacons.map((beacon, i) => ({ ...beacon, pos: chapters[s.chapter].beacons[i] }));
    s.message = `${chapters[s.chapter].name}展开为 ${s.nodes} 节。信标重新落位，队员体力按新章节上限补回。`;
    for (const unit of s.units) unit.stamina = maxStamina;
  }

  if (s.round >= 9) {
    if (s.cores[0] === s.cores[1]) {
      s.sudden = true;
      s.message = "三章结束，核心压力相同。进入决胜脉冲，下一次信标多数直接赢下对局。";
    } else {
      s.phase = "won";
      s.winner = s.cores[0] > s.cores[1] ? 0 : 1;
      s.message = `${s.winner === 0 ? "极昼" : "极夜"}以更完整的核心赢下三章战役。`;
    }
  }
}

export function apply(s, command) {
  if (!command || s.phase !== "live" || ![0, 1].includes(s.turn)) return false;
  const options = legalActions(s, s.turn, command.unit);
  const legal = options.find((candidate) =>
    candidate.kind === command.kind && candidate.unit === command.unit &&
    ["to", "target", "direction", "beacon"].every((key) => candidate[key] === command[key])
  );
  if (!legal) return false;
  const unit = unitById(s, legal.unit);
  const actor = unit.team;
  if (legal.kind === "move") unit.pos = legal.to;
  else if (legal.kind === "dash") {
    unit.pos = legal.to;
    if (unit.role === "runner" && unit.dashReady) unit.dashReady = false;
    else unit.stamina--;
  } else if (legal.kind === "strike") {
    const target = unitById(s, legal.target);
    unit.stamina--;
    const protector = target.guard ? target : s.units.find((ally) => ally.team === target.team &&
      ally.role === "warden" && ally.guard && ringDistance(ally.pos, target.pos, s.nodes) <= 1);
    if (protector) protector.guard = 0;
    else target.pos = mod(target.pos + legal.direction, s.nodes);
  } else if (legal.kind === "tune") {
    const beacon = s.beacons.find((item) => item.id === legal.beacon);
    beacon.phase = opposite(beacon.phase);
    unit.stamina--;
  } else if (legal.kind === "guard") unitById(s, legal.target || unit.id).guard = 1;
  else if (legal.kind === "rest") unit.stamina = Math.min(maxStamina, unit.stamina + 2);
  s.lastAction = { team: actor, ...legal };
  s.turn = opposite(s.turn);
  s.revision++;
  if (s.turn === 0) resolvePulse(s);
  else s.message = `${actor === 0 ? "极昼" : "极夜"}已行动。现在轮到${s.turn === 0 ? "极昼" : "极夜"}。`;
  return true;
}

function evaluate(s, team) {
  const own = controlCount(s, team);
  const enemy = controlCount(s, opposite(team));
  let value = (own - enemy) * 5 + (s.pressure[team] - s.pressure[opposite(team)]) * 10;
  value += (s.cores[opposite(team)] - s.cores[team]) * 12;
  for (const beacon of s.beacons) {
    const holder = s.units.find((unit) => unit.pos === beacon.pos);
    if (holder) continue;
    const compatible = beacon.phase === team ? 0.8 : 0.15;
    const ownDist = Math.min(...s.units.filter((unit) => unit.team === team).map((unit) => ringDistance(unit.pos, beacon.pos, s.nodes)));
    const foeDist = Math.min(...s.units.filter((unit) => unit.team !== team).map((unit) => ringDistance(unit.pos, beacon.pos, s.nodes)));
    value += compatible * (foeDist - ownDist) * 0.55;
  }
  value += s.units.filter((unit) => unit.team === team).reduce((sum, unit) => sum + unit.stamina * 0.08 + unit.guard * 0.11, 0);
  return value;
}

export function cpuAction(s) {
  if (s.phase !== "live" || s.turn !== 1) return null;
  const actions = legalActions(s, 1);
  let best = null;
  let bestValue = -Infinity;
  for (let i = 0; i < actions.length; i++) {
    const copy = structuredClone(s);
    apply(copy, actions[i]);
    const noise = ((s.seed * 31 + s.round * 17 + i * 13) % 19) / 1000;
    const score = evaluate(copy, 1) + noise;
    if (score > bestValue) {
      bestValue = score;
      best = actions[i];
    }
  }
  return best;
}

export function validState(s) {
  if (!s || s.version !== 1 || !["practice", "online"].includes(s.mode) ||
    !["ready", "live", "paused", "won"].includes(s.phase) ||
    !Number.isInteger(s.chapter) || s.chapter < 0 || s.chapter > 2 ||
    !Number.isInteger(s.round) || s.round < 0 || s.round > 100 ||
    ![0, 1].includes(s.turn) || !Number.isSafeInteger(s.revision) || s.revision < 0 ||
    s.nodes !== chapters[s.chapter].nodes || !Array.isArray(s.cores) || s.cores.length !== 2 ||
    !s.cores.every((hp) => Number.isInteger(hp) && hp >= 0 && hp <= maxCore) ||
    !Array.isArray(s.units) || s.units.length !== 6 || !Array.isArray(s.beacons) || s.beacons.length !== 3 ||
    !Array.isArray(s.pressure) || s.pressure.length !== 2 ||
    !s.pressure.every((n) => Number.isInteger(n) && n >= 0 && n <= 100) ||
    typeof s.message !== "string" || s.message.length > 160 || typeof s.sudden !== "boolean") return false;
  const ids = new Set();
  const positions = new Set();
  for (const unit of s.units) {
    const expectedRole = unit?.id ? ({ "1": "runner", "2": "tuner", "3": "warden" })[unit.id[1]] : null;
    if (!unit || !["A1", "A2", "A3", "B1", "B2", "B3"].includes(unit.id) || ids.has(unit.id) ||
      ![0, 1].includes(unit.team) || unit.team !== (unit.id[0] === "A" ? 0 : 1) || unit.role !== expectedRole ||
      !Number.isInteger(unit.pos) || unit.pos < 0 || unit.pos >= s.nodes || positions.has(unit.pos) ||
      !Number.isInteger(unit.stamina) || unit.stamina < 0 || unit.stamina > maxStamina ||
      typeof unit.dashReady !== "boolean" || (unit.role !== "runner" && unit.dashReady) || ![0, 1].includes(unit.guard)) return false;
    ids.add(unit.id);
    positions.add(unit.pos);
  }
  const beaconIds = new Set();
  const beaconPositions = new Set();
  for (const beacon of s.beacons) {
    if (!beacon || !["K1", "K2", "K3"].includes(beacon.id) || beaconIds.has(beacon.id) ||
      !Number.isInteger(beacon.pos) || beacon.pos < 0 || beacon.pos >= s.nodes || beaconPositions.has(beacon.pos) ||
      ![0, 1].includes(beacon.phase)) return false;
    beaconIds.add(beacon.id);
    beaconPositions.add(beacon.pos);
  }
  if (s.phase === "won" && ![0, 1].includes(s.winner)) return false;
  if (s.phase !== "won" && s.winner !== null) return false;
  return true;
}

export function safeLoad(raw) {
  try {
    const value = JSON.parse(raw);
    return validState(value) ? value : null;
  } catch {
    return null;
  }
}
