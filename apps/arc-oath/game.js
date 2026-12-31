// Deterministic rules for 弧域誓线. Rendering and browser state live elsewhere.
export const MAX_ROUNDS = 5;
export const START_CORE = 5;
export const MAX_CORE = 5;

export const DIRECTIONS = Object.freeze({
  N: Object.freeze({ x: 0, y: -1, label: "北" }),
  E: Object.freeze({ x: 1, y: 0, label: "东" }),
  S: Object.freeze({ x: 0, y: 1, label: "南" }),
  W: Object.freeze({ x: -1, y: 0, label: "西" }),
});

const OPPOSITE = Object.freeze({ N: "S", E: "W", S: "N", W: "E" });
const SIDES = Object.keys(DIRECTIONS);

export const PILOTS = Object.freeze([
  Object.freeze({
    id: "rail",
    name: "岚弦",
    callsign: "刹轨手",
    ability: "brake",
    abilityTitle: "寸停",
    abilityCopy: "每场一次，可在滑行途中选定停点。",
    color: "#58d9cb",
    mark: "△",
  }),
  Object.freeze({
    id: "prism",
    name: "弥光",
    callsign: "折射手",
    ability: "prism",
    abilityTitle: "穿棱",
    abilityCopy: "每场一次，射线可越过一块障石。",
    color: "#d6ad67",
    mark: "◇",
  }),
  Object.freeze({
    id: "ward",
    name: "泊灯",
    callsign: "守炬手",
    ability: "ward",
    abilityTitle: "回护",
    abilityCopy: "成功守势时，每场可修复一格中枢。",
    color: "#91b9ee",
    mark: "⬡",
  }),
  Object.freeze({
    id: "seer",
    name: "垣序",
    callsign: "观测手",
    ability: "seer",
    abilityTitle: "远读",
    abilityCopy: "读招时额外揭示一段后续轨迹。",
    color: "#d69bd8",
    mark: "✳",
  }),
]);

export const WAVES = Object.freeze([
  Object.freeze({
    title: "北针初鸣",
    rival: "游弧者",
    size: 7,
    seals: ["N", "E", "S"],
    path: ["N", "E", "S", "W", "N"],
    pattern: "顺脉脉冲",
  }),
  Object.freeze({
    title: "白环折返",
    rival: "镜背客",
    size: 7,
    seals: ["E", "S", "W"],
    path: ["E", "S", "W", "N", "E"],
    pattern: "折返脉冲",
    radius: 1,
    gates: [{ x: 5, y: 3, kind: "glass" }],
  }),
  Object.freeze({
    title: "潮界长音",
    rival: "潮汐校准师",
    size: 9,
    seals: ["S", "W", "N"],
    path: ["S", "W", "N", "E", "S"],
    pattern: "逆弧脉冲",
  }),
  Object.freeze({
    title: "断弦合拍",
    rival: "铸谱人",
    size: 9,
    seals: ["W", "N", "E"],
    path: ["W", "N", "E", "S", "W"],
    pattern: "错拍脉冲",
    pulseDamage: 2,
  }),
  Object.freeze({
    title: "星尺回响",
    rival: "深图师",
    size: 11,
    seals: ["E", "N", "W"],
    path: ["E", "N", "W", "S", "E"],
    pattern: "换轨脉冲",
    radius: 2,
    gates: [{ x: 8, y: 5, kind: "glass" }],
    pulseDamage: 2,
  }),
  Object.freeze({
    title: "终域誓线",
    rival: "零刻舰长",
    size: 11,
    seals: ["E", "N", "W"],
    path: ["E", "N", "W", "S", "E"],
    pattern: "逆时脉冲",
    pulseDamage: 2,
  }),
]);

export const UPGRADES = Object.freeze([
  Object.freeze({
    id: "brake",
    title: "磁轨刹扣",
    copy: "全队每场可额外中途刹停一次。",
  }),
  Object.freeze({
    id: "prism",
    title: "白棱导镜",
    copy: "全队每场可让一发射线穿过一块障石。",
  }),
  Object.freeze({
    id: "read",
    title: "远距星尺",
    copy: "读招时揭示后续三道脉冲轨迹。",
  }),
]);

const clone = (value) => JSON.parse(JSON.stringify(value));
const pilotDef = (id) => PILOTS.find((pilot) => pilot.id === id) ?? null;

function validTeam(team) {
  return Array.isArray(team)
    && team.length === 4
    && new Set(team).size === 4
    && team.every((id) => pilotDef(id));
}

function centerOf(size) {
  return Math.floor(size / 2);
}

export function orbitCell(size, side, fixedRadius = null) {
  const d = DIRECTIONS[side];
  if (!d) return null;
  const center = centerOf(size);
  const radius = fixedRadius ?? Math.max(2, center - 1);
  return { x: center + d.x * radius, y: center + d.y * radius };
}

export function coreCell(size) {
  const center = centerOf(size);
  return { x: center, y: center };
}

function startCells(size) {
  const center = centerOf(size);
  return [
    { x: center, y: 0 },
    { x: size - 1, y: center },
    { x: center, y: size - 1 },
    { x: 0, y: center },
  ];
}

export function obstaclesFor(size, gates = []) {
  const last = size - 2;
  const obstacles = [
    { x: 1, y: 1, kind: "glass" },
    { x: last, y: 1, kind: "glass" },
    { x: 1, y: last, kind: "stone" },
    { x: last, y: last, kind: "stone" },
  ];
  if (size >= 9) {
    const center = centerOf(size);
    obstacles.push(
      { x: center - 2, y: center - 2, kind: "stone" },
      { x: center + 2, y: center + 2, kind: "glass" },
    );
  }
  return [...obstacles, ...gates.map((gate) => ({ ...gate }))];
}

function waveAt(index) {
  return WAVES[index] ?? null;
}

function createPilot(id, position) {
  const base = pilotDef(id);
  return {
    id,
    name: base.name,
    callsign: base.callsign,
    ability: base.ability,
    x: position.x,
    y: position.y,
    acted: false,
    brakeUsed: false,
    prismUsed: false,
    wardUsed: false,
  };
}

function configureWave(run, waveIndex) {
  const wave = waveAt(waveIndex);
  if (!wave) return { ...run, phase: "won", message: "六道誓线全部闭合。中枢仍在发光。" };
  const size = wave.size;
  const starts = startCells(size);
  const center = centerOf(size);
  const orbitRadius = wave.radius ?? Math.max(2, center - 1);
  const newRun = {
    ...run,
    phase: "live",
    wave: waveIndex,
    chapter: Math.floor(waveIndex / 2),
    size,
    orbitRadius,
    round: 1,
    roundLimit: MAX_ROUNDS,
    acted: [],
    shotUsed: false,
    guarded: false,
    forecast: [],
    specialUsed: { brake: false, prism: false },
    sealIndex: 0,
    obstacles: obstaclesFor(size, wave.gates),
    pilots: run.team.map((id, index) => createPilot(id, starts[index])),
    boss: {
      name: wave.rival,
      side: wave.path[0],
      pathIndex: 0,
      x: orbitCell(size, wave.path[0], orbitRadius).x,
      y: orbitCell(size, wave.path[0], orbitRadius).y,
    },
    message: `${wave.title} · ${wave.rival}亮出 01 护印，预告射线指向中枢。`,
    center,
  };
  return newRun;
}

export function createRun() {
  return {
    version: 1,
    phase: "roster",
    team: [],
    pilots: [],
    wave: 0,
    chapter: 0,
    size: WAVES[0].size,
    round: 1,
    roundLimit: MAX_ROUNDS,
    core: START_CORE,
    retries: 2,
    mods: [],
    acted: [],
    shotUsed: false,
    guarded: false,
    forecast: [],
    specialUsed: { brake: false, prism: false },
    boss: null,
    obstacles: [],
    sealIndex: 0,
    history: [],
    message: "四名星图员全员参战。每轮给三人各下一道命令，第四人待命。",
    paused: false,
  };
}

export function startCampaign(run, team = PILOTS.map((pilot) => pilot.id)) {
  if (run?.phase !== "roster") return { ...run, message: "队伍已出发，不能在战役途中重编。" };
  if (!validTeam(team)) return { ...run, message: "四名星图员必须各不相同。" };
  return configureWave({ ...run, team: [...team], core: START_CORE, retries: 2, mods: [], history: [] }, 0);
}

export function currentWave(run) {
  return waveAt(run.wave);
}

export function currentSeal(run) {
  const wave = waveAt(run.wave);
  if (!wave || run.sealIndex >= wave.seals.length) return null;
  return wave.seals[run.sealIndex];
}

function inside(size, x, y) {
  return x >= 0 && y >= 0 && x < size && y < size;
}

function occupied(run, x, y, exceptPilot = null) {
  return run.pilots.some((pilot) => pilot.id !== exceptPilot && pilot.x === x && pilot.y === y);
}

function isCell(list, x, y) {
  return list.some((item) => item.x === x && item.y === y);
}

function isBlocked(run, x, y, exceptPilot = null) {
  const core = coreCell(run.size);
  return !inside(run.size, x, y)
    || isCell(run.obstacles, x, y)
    || (core.x === x && core.y === y)
    || (run.boss.x === x && run.boss.y === y)
    || occupied(run, x, y, exceptPilot);
}

function brakeAvailable(run, pilot) {
  return (pilot.ability === "brake" && !pilot.brakeUsed)
    || (run.mods.includes("brake") && !run.specialUsed.brake);
}

export function previewSlide(run, pilotId, direction, stopAfter = null) {
  const pilot = run.pilots.find((item) => item.id === pilotId);
  const vector = DIRECTIONS[direction];
  if (!pilot || !vector) return { valid: false, path: [], x: pilot?.x ?? 0, y: pilot?.y ?? 0, reason: "invalid" };
  const path = [];
  let x = pilot.x;
  let y = pilot.y;
  for (let index = 0; index < run.size; index += 1) {
    const nx = x + vector.x;
    const ny = y + vector.y;
    if (isBlocked(run, nx, ny, pilotId)) break;
    x = nx;
    y = ny;
    path.push({ x, y });
  }
  let brake = false;
  if (stopAfter !== null) {
    if (!brakeAvailable(run, pilot) || !Number.isInteger(stopAfter) || stopAfter < 1 || stopAfter > path.length) {
      return { valid: false, path, x: pilot.x, y: pilot.y, reason: "brake-unavailable" };
    }
    x = path[stopAfter - 1].x;
    y = path[stopAfter - 1].y;
    brake = stopAfter < path.length;
  } else if (path.length) {
    x = path.at(-1).x;
    y = path.at(-1).y;
  }
  return {
    valid: path.length > 0,
    path,
    x,
    y,
    brake,
    reason: path.length ? "" : "blocked",
  };
}

function sideFromAim(direction) {
  return OPPOSITE[direction] ?? null;
}

export function previewShot(run, pilotId, direction) {
  const pilot = run.pilots.find((item) => item.id === pilotId);
  const vector = DIRECTIONS[direction];
  const empty = { valid: false, reachesBoss: false, side: null, hit: false, blocked: false, reason: "invalid" };
  if (!pilot || !vector) return empty;
  if (run.shotUsed) return { ...empty, reason: "closed" };
  let x = pilot.x;
  let y = pilot.y;
  let passedGlass = 0;
  let pierced = false;
  for (let index = 0; index < run.size; index += 1) {
    x += vector.x;
    y += vector.y;
    if (!inside(run.size, x, y)) return { ...empty, reason: "edge" };
    if (x === run.boss.x && y === run.boss.y) {
      const side = sideFromAim(direction);
      const expected = currentSeal(run);
      return {
        valid: true,
        reachesBoss: true,
        side,
        expected,
        hit: side === expected,
        blocked: false,
        pierced,
        reason: side === expected ? "open" : "wrong-side",
      };
    }
    const core = coreCell(run.size);
    if (x === core.x && y === core.y) return { ...empty, blocked: true, reason: "core" };
    if (occupied(run, x, y, pilotId)) return { ...empty, blocked: true, reason: "crew" };
    const obstacle = run.obstacles.find((item) => item.x === x && item.y === y);
    if (obstacle) {
      passedGlass += obstacle.kind === "glass" ? 1 : 2;
      const pilotCanPierce = pilot.ability === "prism" && !pilot.prismUsed;
      const modCanPierce = run.mods.includes("prism") && !run.specialUsed.prism;
      if (obstacle.kind !== "glass" || passedGlass > 1 || (!pilotCanPierce && !modCanPierce)) {
        return { ...empty, blocked: true, reason: obstacle.kind };
      }
      pierced = true;
    }
  }
  return { ...empty, reason: "no-target" };
}

function appendHistory(run, entry) {
  const history = [...run.history, { round: run.round, wave: run.wave + 1, ...entry }];
  return history.slice(-80);
}

function finishWave(run) {
  const completed = run.wave + 1;
  if (completed === WAVES.length) {
    return {
      ...run,
      phase: "won",
      paused: false,
      message: "六场决斗胜利，弧域中枢仍然完整。",
    };
  }
  const chapterComplete = completed === 2 || completed === 4;
  const healed = chapterComplete ? Math.min(MAX_CORE, run.core + 1) : run.core;
  return {
    ...run,
    phase: chapterComplete ? "upgrade" : "between",
    paused: false,
    core: healed,
    message: chapterComplete
      ? `第 ${completed} 场结束。中枢恢复一格，选择永久改装。`
      : `第 ${completed} 场结束。下一名对手正在入场。`,
  };
}

function resolveRound(run) {
  const wave = waveAt(run.wave);
  const next = { ...run };
  const blocked = next.guarded;
  let healing = 0;
  if (blocked) {
    const guard = next.pilots.find((pilot) => pilot.acted && pilot.lastAction === "guard");
    if (guard?.ability === "ward" && !guard.wardUsed) {
      next.pilots = next.pilots.map((pilot) => pilot.id === guard.id ? { ...pilot, wardUsed: true } : pilot);
      next.core = Math.min(MAX_CORE, next.core + 1);
      healing = 1;
    }
  } else {
    next.core -= wave.pulseDamage ?? 1;
  }
  next.history = appendHistory(next, {
    kind: "pulse",
    blocked,
    damage: blocked ? 0 : wave.pulseDamage ?? 1,
    healed: healing,
    side: next.boss.side,
  });
  if (next.core <= 0) {
    next.phase = "lost";
    next.message = "中枢熄灭。你可以消耗一次共鸣复起，从本场重试。";
    return next;
  }
  if (next.round >= next.roundLimit) {
    next.phase = "lost";
    next.message = "第五轮结束，护印仍未全部破除。你可以消耗一次共鸣复起重试。";
    return next;
  }
  next.round += 1;
  const nextPathIndex = Math.min(next.boss.pathIndex + 1, wave.path.length - 1);
  const nextSide = wave.path[nextPathIndex];
  const cell = orbitCell(next.size, nextSide, next.orbitRadius);
  next.boss = { ...next.boss, side: nextSide, pathIndex: nextPathIndex, x: cell.x, y: cell.y };
  next.acted = [];
  next.shotUsed = false;
  next.guarded = false;
  next.forecast = [];
  next.pilots = next.pilots.map((pilot) => ({ ...pilot, acted: false, lastAction: null }));
  next.message = blocked
    ? (healing ? "守势挡下脉冲并修复中枢。新一轮开始，下一枚护印已开启。" : "守势挡下脉冲。新一轮开始，下一枚护印已开启。")
    : `脉冲击中中枢，耐久 -${wave.pulseDamage ?? 1}。新一轮开始，下一枚护印已开启。`;
  return next;
}

function markAction(run, pilotId, action, message) {
  const next = { ...run };
  next.acted = [...run.acted, pilotId];
  next.pilots = run.pilots.map((pilot) => pilot.id === pilotId
    ? { ...pilot, acted: true, lastAction: action }
    : pilot);
  next.message = message;
  if (next.acted.length >= 3) return resolveRound(next);
  return next;
}

export function act(run, pilotId, command) {
  const pilot = run.pilots.find((item) => item.id === pilotId);
  if (run.phase !== "live" || run.paused) return { ...run, message: "当前不能下达命令。" };
  if (!pilot) return { ...run, message: "没有找到这名队员。" };
  if (run.acted.includes(pilotId)) return { ...run, message: `${pilot.name} 本轮已经行动。` };
  if (!command || !["glide", "fire", "guard", "insight"].includes(command.type)) {
    return { ...run, message: "命令无效，队伍未行动。" };
  }
  let next;
  if (command.type === "glide") {
    const move = previewSlide(run, pilotId, command.direction, command.stopAfter ?? null);
    if (!move.valid) return { ...run, message: move.reason === "brake-unavailable" ? "没有可用的刹停次数。" : "前方被挡，队员保持原位；命令未消耗。" };
    next = { ...run, pilots: run.pilots.map((item) => item.id === pilotId
      ? { ...item, x: move.x, y: move.y, brakeUsed: item.brakeUsed || move.brake }
      : item) };
    if (move.brake) {
      if (pilot.ability === "brake") {
        next.pilots = next.pilots.map((item) => item.id === pilotId ? { ...item, brakeUsed: true } : item);
      } else {
        next.specialUsed = { ...run.specialUsed, brake: true };
      }
    }
    next.history = appendHistory(next, { kind: "glide", pilotId, from: [pilot.x, pilot.y], to: [move.x, move.y] });
    return markAction(next, pilotId, "glide", `${pilot.name} 沿${DIRECTIONS[command.direction].label}线滑行 ${move.path.length} 格${move.brake ? "，在刻度处刹停" : ""}。`);
  }
  if (command.type === "fire") {
    const shot = previewShot(run, pilotId, command.direction);
    if (!shot.valid || !shot.reachesBoss) return { ...run, message: "这条瞄准线没有通到对手，命令未消耗。" };
    next = { ...run, shotUsed: true };
    if (shot.pierced) {
      if (pilot.ability === "prism") {
        next.pilots = next.pilots.map((item) => item.id === pilotId ? { ...item, prismUsed: true } : item);
      } else {
        next.specialUsed = { ...run.specialUsed, prism: true };
      }
    }
    if (shot.hit) {
      next.sealIndex += 1;
      next.history = appendHistory(next, { kind: "hit", pilotId, side: shot.side, seal: run.sealIndex + 1 });
      next.message = `${pilot.name} 命中 0${run.sealIndex + 1} 护印。${run.sealIndex + 1 >= 3 ? "对手阵列崩解。" : "这轮护印闭合，下一轮开启后才能继续。"}`;
      if (next.sealIndex >= waveAt(run.wave).seals.length) return finishWave(next);
    } else {
      next.history = appendHistory(next, { kind: "deflect", pilotId, side: shot.side, expected: shot.expected });
      next.message = `射线被护幕弹开：当前只开放${DIRECTIONS[shot.expected].label}侧。`;
    }
    return markAction(next, pilotId, "fire", next.message);
  }
  if (command.type === "guard") {
    if (run.guarded) return { ...run, message: "中枢本轮已有屏障，命令未消耗。" };
    next = { ...run, guarded: true };
    next.history = appendHistory(next, { kind: "guard", pilotId });
    return markAction(next, pilotId, "guard", `${pilot.name} 接通守炬链路，本轮中枢屏障已架起。`);
  }
  next = { ...run, forecast: forecastFor(run, pilot) };
  next.history = appendHistory(next, { kind: "insight", pilotId, forecast: next.forecast });
  return markAction(next, pilotId, "insight", next.forecast.length
    ? `读出后续 ${next.forecast.length} 道脉冲方位。`
    : "已读完对手的剩余轨迹；现在优先重排射线或守势。" );
}

function forecastFor(run, pilot) {
  const wave = waveAt(run.wave);
  const bonus = pilot.ability === "seer" || run.mods.includes("read") ? 1 : 0;
  return wave.path.slice(run.boss.pathIndex + 1, run.boss.pathIndex + 3 + bonus);
}

export function previewRun(run, pilotId) {
  const pilot = run.pilots.find((item) => item.id === pilotId);
  if (!pilot) return { glide: null, fire: {} };
  return {
    glide: Object.fromEntries(SIDES.map((side) => [side, previewSlide(run, pilotId, side)])),
    fire: Object.fromEntries(SIDES.map((side) => [side, previewShot(run, pilotId, side)])),
  };
}

export function advanceWave(run) {
  if (run.phase !== "between") return { ...run, message: "当前没有待进入的下一场。" };
  return configureWave(run, run.wave + 1);
}

export function chooseUpgrade(run, upgradeId) {
  if (run.phase !== "upgrade" || !UPGRADES.some((item) => item.id === upgradeId)) {
    return { ...run, message: "当前不能使用这项改装。" };
  }
  if (run.mods.includes(upgradeId)) return { ...run, message: "这项改装已经装配。" };
  return configureWave({ ...run, mods: [...run.mods, upgradeId] }, run.wave + 1);
}

export function retryWave(run) {
  if (run.phase !== "lost" || run.retries <= 0) return { ...run, message: "没有可用的共鸣复起。" };
  const restored = { ...run, retries: run.retries - 1, core: Math.max(2, run.core) };
  return configureWave(restored, run.wave);
}

export function togglePause(run, paused = !run.paused) {
  if (run.phase !== "live") return run;
  return { ...run, paused: Boolean(paused), message: paused ? "战斗已暂停，当前命令已保存。" : "战斗继续。" };
}

export function restartCampaign() {
  return createRun();
}

export function validateRun(value) {
  if (!value || typeof value !== "object" || Array.isArray(value) || value.version !== 1) return false;
  if (!["roster", "live", "between", "upgrade", "lost", "won"].includes(value.phase)) return false;
  if (!Number.isInteger(value.core) || value.core < 0 || value.core > MAX_CORE) return false;
  if (!Number.isInteger(value.retries) || value.retries < 0 || value.retries > 2) return false;
  if (!Array.isArray(value.team)) return false;
  if (value.phase === "roster") return value.team.length === 0;
  if (!validTeam(value.team) || !Array.isArray(value.pilots) || value.pilots.length !== 4) return false;
  if (!Number.isInteger(value.wave) || value.wave < 0 || value.wave >= WAVES.length) return false;
  if (!Number.isInteger(value.round) || value.round < 1 || value.round > MAX_ROUNDS) return false;
  if (!Array.isArray(value.acted) || new Set(value.acted).size !== value.acted.length || value.acted.some((id) => !value.team.includes(id))) return false;
  if (value.phase === "live") {
    if (value.size !== WAVES[value.wave].size || !value.boss || !inside(value.size, value.boss.x, value.boss.y)) return false;
    if (!Number.isInteger(value.sealIndex) || value.sealIndex < 0 || value.sealIndex > 3) return false;
    if (!Array.isArray(value.obstacles) || value.pilots.some((pilot) => !inside(value.size, pilot.x, pilot.y))) return false;
  }
  return true;
}
