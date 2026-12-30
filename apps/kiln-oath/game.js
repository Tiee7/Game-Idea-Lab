export const SECTORS = 8;
export const MAX_DASHES = 2;
export const CORE = 4;
export const ARMOR_PER_WAVE = 3;

export const PATTERNS = [
  ["lance", "fan", "lance"],
  ["fan", "crush", "lance", "fan"],
  ["crush", "fan", "lance", "crush", "fan"],
];

export const ATTACK_NAMES = {
  lance: "穿轨矛",
  fan: "扇面横扫",
  crush: "内环压炉",
};

const wrap = (value) => (value % SECTORS + SECTORS) % SECTORS;
const sectorGap = (a, b) => {
  const d = Math.abs(wrap(a) - wrap(b));
  return Math.min(d, SECTORS - d);
};

export function laneCount(run) {
  return Math.min(4, 2 + run.wave);
}

export function coverSectors(run) {
  return [wrap(1 + run.wave * 2 + run.coverShift), wrap(5 + run.wave * 2 + run.coverShift)];
}

function intentAt(run, beat) {
  const patterns = PATTERNS[Math.min(run.wave, PATTERNS.length - 1)];
  const type = patterns[beat % patterns.length];
  return { type, sector: wrap(run.wave * 3 + beat * 2), beat };
}

function makeIntent(run, offset = 0) {
  return intentAt(run, run.beat + offset);
}

export function createRun() {
  const run = {
    status: "ready",
    wave: 0,
    beat: 0,
    player: { sector: 0, lane: 2, facing: 1 },
    core: CORE,
    boss: ARMOR_PER_WAVE,
    dashes: MAX_DASHES,
    coverShift: 0,
    ventsUsed: [false, false, false],
    score: 0,
    hits: 0,
    evades: 0,
    intent: null,
    exposed: false,
    openTurns: 0,
    event: "扇面落地前离开红线。等炉卫露出青白色散热核，再用 J 反击。",
  };
  run.intent = makeIntent(run);
  return run;
}

export function startRun(run) {
  if (run.status === "ready") {
    run.status = "playing";
    run.event = "炉卫锁定 1 号扇区。A / D 驾驶换轨，先从红色穿轨矛旁移开。";
  }
  return run;
}

export function forecast(run, count = 3) {
  if (!Number.isInteger(count) || count < 1 || count > 5) throw new Error("Forecast count must be 1–5");
  const start = run.exposed ? run.beat + 1 : run.beat;
  return Array.from({ length: count }, (_, i) => intentAt(run, start + i));
}

export function coverBlocks(run, sector = run.player.sector, lane = run.player.lane, intent = run.intent) {
  if (!intent || intent.type === "crush" || lane <= 1) return false;
  if (!coverSectors(run).includes(wrap(sector))) return false;
  return intent.type === "lance" || sectorGap(sector, intent.sector) <= 1;
}

export function intentThreatens(run, intent = run.intent, sector = run.player.sector, lane = run.player.lane) {
  if (!intent) return false;
  if (intent.type === "lance") return wrap(sector) === intent.sector;
  if (intent.type === "fan") return sectorGap(sector, intent.sector) <= 1;
  return lane === 1;
}

function settleIntent(run) {
  const intent = run.intent;
  if (!intent) return run;
  const threatened = intentThreatens(run, intent);
  const blocked = threatened && coverBlocks(run, run.player.sector, run.player.lane, intent);
  if (threatened && !blocked) {
    run.core = Math.max(0, run.core - 1);
    run.event = `${ATTACK_NAMES[intent.type]} 命中驾驶舱。回炉后再进场，别留在红色预告区。`;
    if (!run.core) {
      run.status = "lost";
      run.exposed = false;
      run.intent = null;
      return run;
    }
  } else {
    run.evades += 1;
    run.event = blocked
      ? "装甲挡板吃下冲击。炉卫的冷却核已露出，抓住这次反击窗口。"
      : `${ATTACK_NAMES[intent.type]} 落空。炉卫过冲，冷却核露出。`;
  }
  run.intent = null;
  run.exposed = true;
  run.openTurns = 2;
  return run;
}

function closeOpening(run) {
  run.exposed = false;
  run.openTurns = 0;
  run.beat += 1;
  run.intent = makeIntent(run);
}

function spendOpeningAction(run) {
  if (!run.exposed) return;
  run.openTurns -= 1;
  if (run.openTurns <= 0) {
    closeOpening(run);
    run.event = `散热窗合拢。下一击：${ATTACK_NAMES[run.intent.type]}，观察红色扇区。`;
  }
}

function active(run) {
  return run.status === "playing";
}

export function move(run, sectorDelta = 0, laneDelta = 0) {
  if (!active(run)) return run;
  if (Math.abs(sectorDelta) + Math.abs(laneDelta) !== 1) return run;
  const sector = wrap(run.player.sector + sectorDelta);
  const lane = run.player.lane + laneDelta;
  if (lane < 1 || lane > laneCount(run)) {
    run.event = lane < 1 ? "中心炉膛封闭。沿轨横移或向外环避让。" : "外环仍在扩建，先在当前轨道寻找角度。";
    return run;
  }
  run.player.sector = sector;
  run.player.lane = lane;
  if (sectorDelta) run.player.facing = Math.sign(sectorDelta);
  if (run.exposed) spendOpeningAction(run);
  else settleIntent(run);
  return run;
}

function safestDodge(run) {
  const intent = run.intent;
  const candidates = [];
  for (const sectorDelta of [-2, 2]) {
    const sector = wrap(run.player.sector + sectorDelta);
    candidates.push({ sector, lane: run.player.lane, sectorDelta, laneDelta: 0 });
  }
  if (intent?.type === "crush") {
    const lane = run.player.lane > 1 ? run.player.lane : Math.min(laneCount(run), 2);
    candidates.unshift({ sector: run.player.sector, lane, sectorDelta: 0, laneDelta: lane - run.player.lane });
  }
  return candidates.sort((a, b) => {
    const ah = intentThreatens(run, intent, a.sector, a.lane) && !coverBlocks(run, a.sector, a.lane, intent);
    const bh = intentThreatens(run, intent, b.sector, b.lane) && !coverBlocks(run, b.sector, b.lane, intent);
    return Number(ah) - Number(bh) || sectorGap(a.sector, intent?.sector ?? 0) - sectorGap(b.sector, intent?.sector ?? 0);
  })[0];
}

export function dodge(run) {
  if (!active(run)) return run;
  if (run.dashes <= 0) {
    run.event = "本炉次的两枚冲刺芯已耗尽。普通换轨仍可避开单线，挡板也能拦截横扫。";
    return run;
  }
  run.dashes -= 1;
  const target = run.exposed
    ? { sector: wrap(run.player.sector + run.player.facing * 2), lane: run.player.lane }
    : safestDodge(run);
  run.player.sector = target.sector;
  run.player.lane = target.lane;
  if (run.exposed) spendOpeningAction(run);
  else settleIntent(run);
  return run;
}

export function rotateCover(run, direction = 1) {
  if (!active(run) || ![-1, 1].includes(direction)) return run;
  run.coverShift = wrap(run.coverShift + direction);
  if (run.exposed) spendOpeningAction(run);
  else settleIntent(run);
  return run;
}

function nextWave(run) {
  run.wave += 1;
  if (run.wave >= 3) {
    run.status = "won";
    run.intent = null;
    run.exposed = false;
    run.score += 1200 + run.core * 150;
    run.event = `三道炉印全部击碎。核心完整度 ${run.core}/${CORE}；穿过扩建后的外环脱离熔室。`;
    return run;
  }
  run.boss = ARMOR_PER_WAVE;
  run.beat = 0;
  run.coverShift = wrap(run.coverShift + 1);
  run.dashes = Math.min(MAX_DASHES, run.dashes + 1);
  run.intent = makeIntent(run);
  run.exposed = false;
  run.openTurns = 0;
  run.player.lane = Math.min(laneCount(run), 2);
  run.event = `炉膛扩展到 ${laneCount(run)} 圈。挡板同步移位，下一段攻击序列已开始。`;
  return run;
}

export function strike(run) {
  if (!active(run)) return run;
  if (!run.exposed) {
    run.event = "炉卫还在蓄势。先从红色扇区移开，等散热核亮起再按 J。";
    return run;
  }
  if (run.player.lane > 3) {
    run.event = "炉卫在射程之外。趁散热窗未关，向内环移动一圈再反击。";
    return run;
  }
  if (coverSectors(run).includes(run.player.sector) && run.player.lane > 1) {
    run.event = "挡板挡住反击线。按 Q / E 转开钢幕，或换到相邻扇区。";
    return run;
  }
  run.boss -= 1;
  run.hits += 1;
  run.score += 320;
  run.dashes = Math.min(MAX_DASHES, run.dashes + 1);
  if (run.boss <= 0) return nextWave(run);
  closeOpening(run);
  run.event = `散热核命中。炉印剩余 ${run.boss}/3；下一击：${ATTACK_NAMES[run.intent.type]}。`;
  return run;
}

export function vent(run) {
  if (!active(run)) return run;
  const sector = wrap(6 + run.wave * 3);
  if (run.ventsUsed[run.wave]) {
    run.event = "本炉膛的补能阀已用过。用挡板挡住下一击，或等反击命中回收冲刺芯。";
    return run;
  }
  if (run.player.sector !== sector || run.player.lane !== laneCount(run)) {
    run.event = `补能阀在 ${sector + 1} 号扇区最外环。向那里靠近后按 F。`;
    return run;
  }
  run.ventsUsed[run.wave] = true;
  run.dashes = Math.min(MAX_DASHES, run.dashes + 1);
  if (run.exposed) spendOpeningAction(run);
  else settleIntent(run);
  if (run.status === "playing") run.event = `外环补能阀喷出冷雾。冲刺芯 ${run.dashes}/${MAX_DASHES}。`;
  return run;
}

export function pause(run) {
  if (run.status === "playing") run.status = "paused";
  else if (run.status === "paused") run.status = "playing";
  return run;
}

export function statusText(run) {
  return ({ ready: "待启动", playing: "交锋中", paused: "已暂停", won: "炉印击碎", lost: "机舱失守" })[run.status];
}

export function objective(run) {
  if (run.status === "won") return "穿过四圈扩建轨道，离开熔室";
  if (run.status === "lost") return "核心完整度归零。重新读招，留出下一次闪避。";
  return `第 ${run.wave + 1} / 3 炉次 · 炉印 ${run.boss} / 3 · 场地 ${laneCount(run)} 圈`;
}

