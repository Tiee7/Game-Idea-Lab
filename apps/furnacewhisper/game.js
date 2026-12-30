// Deterministic social deduction and conduit-loop rules for Furnace Whisper.
export const CHAPTERS = 3;
export const SIZES = [6, 8, 10];

export const ROSTER = [
  { id: "qin", name: "秦砧", role: "焊接手", mark: "斜纹", color: "#e6aa68" },
  { id: "lan", name: "岚尺", role: "巡检员", mark: "双点", color: "#7dd6d1" },
  { id: "zhou", name: "周辙", role: "运料手", mark: "断环", color: "#a9b5d0" },
  { id: "yan", name: "严阀", role: "守阀员", mark: "三齿", color: "#d07c61" },
];

const clone = (value) => JSON.parse(JSON.stringify(value));

function hash(seed, salt = 0) {
  let value = (Number(seed) ^ Math.imul(salt + 1, 0x45d9f3b)) >>> 0;
  value = Math.imul(value ^ (value >>> 16), 0x45d9f3b) >>> 0;
  value = Math.imul(value ^ (value >>> 16), 0x45d9f3b) >>> 0;
  return (value ^ (value >>> 16)) >>> 0;
}

function shuffled(items, seed) {
  const out = [...items];
  let state = hash(seed, 91) || 1;
  for (let i = out.length - 1; i > 0; i--) {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    const j = (state >>> 0) % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function activeCrew(state) {
  return state.crew.filter((member) => member.active).map((member) => member.id);
}

function makeClaims(seed, chapter, available, culprit, caught) {
  if (caught) return [];
  const honest = shuffled(available.filter((id) => id !== culprit), hash(seed, chapter + 11));
  const others = shuffled(available.filter((id) => id !== culprit), hash(seed, chapter + 27));
  const setFor = new Map();
  if (available.length === 4) {
    honest.forEach((speaker, index) => setFor.set(speaker, [culprit, others[index]]));
    setFor.set(culprit, [...others]);
  } else {
    // With three active operators, both honest reports list the same two-person
    // possibility set, while the hidden operator excludes themself.
    honest.forEach((speaker) => setFor.set(speaker, [culprit, others[0]]));
    setFor.set(culprit, [others[0]]);
  }
  return shuffled(available, hash(seed, chapter + 42)).map((speaker) => ({
    speaker,
    possibleIds: setFor.get(speaker),
    revealed: false,
  }));
}

function makeChapter(state, chapter) {
  const available = activeCrew(state);
  const size = SIZES[chapter];
  return {
    chapter,
    size,
    pressure: 0,
    pressureLimit: size / 2 + 4,
    workBatches: 0,
    sabotageUsed: false,
    protectedEdge: null,
    edges: Array.from({ length: size }, (_, index) => ({
      index,
      built: false,
      faulty: false,
      hiddenOperator: null,
      crew: [],
    })),
    claims: makeClaims(state.seed, chapter, available, state.culprit, state.caught),
  };
}

export function createRun(seed = 108) {
  const safeSeed = Math.abs(Number.isInteger(Number(seed)) ? Number(seed) : 108) || 108;
  const crew = ROSTER.map((member) => ({ ...member, active: true }));
  const run = {
    seed: safeSeed,
    phase: "ready",
    paused: false,
    culprit: ROSTER[hash(safeSeed, 3) % ROSTER.length].id,
    caught: false,
    mistakes: 0,
    score: 0,
    crew,
    chapter: null,
    message: "四名操作员中有一人暗中改线。先看熔环和当班职责，再开始同步施工。",
  };
  run.chapter = makeChapter(run, 0);
  return run;
}

export function startRun(state) {
  if (state.phase !== "ready") return state;
  const next = clone(state);
  next.phase = "active";
  next.message = "第一班开始。两名操作员各接一段管线；第二批施工时暗线会第一次显形。";
  return next;
}

function failPressure(state) {
  return state.chapter.pressure > state.chapter.pressureLimit;
}

function charge(state, amount = 1) {
  state.chapter.pressure += amount;
  if (failPressure(state)) {
    state.phase = "lost";
    state.message = "熔压越过红线，工位强制停机。重排施工与调查顺序再试一次。";
    return false;
  }
  return true;
}

function canOperate(state) {
  return state.phase === "active" && !state.paused;
}

function currentComplete(state) {
  return state.chapter.edges.every((edge) => edge.built && !edge.faulty);
}

function settleCircuit(state) {
  if (!currentComplete(state)) return state;
  state.score += state.chapter.size * 100 - state.chapter.pressure * 8;
  if (state.chapter.chapter === CHAPTERS - 1) {
    state.phase = state.caught ? "won" : "decision";
    state.message = state.caught
      ? "十段冷却环闭合，暗线已被移出工位。熔炉区稳定。"
      : "十段冷却环已闭合，但暗线仍在工位。核对证词后指认一人，才能结束战役。";
  } else {
    state.phase = "chapter-complete";
    state.message = `第 ${state.chapter.chapter + 1} 座熔炉区已闭环。带着现有人手进入下一班，或先核对证词。`;
  }
  return state;
}

function validWorkers(state, workers) {
  return Array.isArray(workers) && workers.length === 2 && workers[0] !== workers[1] &&
    workers.every((id) => activeCrew(state).includes(id));
}

export function validBatch(state, edgeIds, workerIds) {
  return canOperate(state) && Array.isArray(edgeIds) && edgeIds.length === 2 && edgeIds[0] !== edgeIds[1] &&
    edgeIds.every((index) => Number.isInteger(index) && state.chapter.edges[index] && !state.chapter.edges[index].built) &&
    validWorkers(state, workerIds);
}

function revealWorkerClaims(chapter, workers) {
  for (const claim of chapter.claims) if (workers.includes(claim.speaker)) claim.revealed = true;
}

export function weldBatch(state, edgeIds, workerIds) {
  if (!validBatch(state, edgeIds, workerIds)) return state;
  const next = clone(state);
  const chapter = next.chapter;
  const batchIndex = chapter.workBatches;
  chapter.workBatches++;
  for (let i = 0; i < 2; i++) {
    const edge = chapter.edges[edgeIds[i]];
    edge.built = true;
    edge.crew = [...workerIds];
    edge.hiddenOperator = workerIds[i];
  }

  if (!next.caught && !chapter.sabotageUsed && batchIndex === 1) {
    const culpritIndex = workerIds.indexOf(next.culprit);
    const faultyEdgeId = culpritIndex >= 0
      ? edgeIds[culpritIndex]
      : edgeIds[hash(next.seed, chapter.chapter * 17 + batchIndex) % 2];
    const edge = chapter.edges[faultyEdgeId];
    if (chapter.protectedEdge === faultyEdgeId) {
      chapter.protectedEdge = null;
      edge.faulty = false;
      next.message = `守阀工位挡住了第 ${faultyEdgeId + 1} 段反向接线；暗线仍未确认。`;
    } else {
      edge.faulty = true;
      chapter.sabotageUsed = true;
      next.message = `第 ${faultyEdgeId + 1} 段流向反转。两名当班操作员都在现场，记录没有标出具体操作者。`;
    }
  } else {
    next.message = `同步焊接完成：第 ${edgeIds[0] + 1}、${edgeIds[1] + 1} 段接入冷却环。`;
  }
  revealWorkerClaims(chapter, workerIds);
  if (!charge(next)) return next;
  return settleCircuit(next);
}

export function braceSegment(state, edgeId) {
  if (!canOperate(state) || !Number.isInteger(edgeId) || !state.chapter.edges[edgeId] || state.chapter.edges[edgeId].built || state.chapter.protectedEdge !== null)
    return state;
  const next = clone(state);
  next.chapter.protectedEdge = edgeId;
  next.message = `第 ${edgeId + 1} 段已封护。下一次暗线操作若落在此段，会被挡下。`;
  if (!charge(next)) return next;
  return next;
}

export function repairSegment(state, edgeId, workerIds) {
  const edge = state.chapter.edges[edgeId];
  if (!canOperate(state) || !edge?.faulty || !validWorkers(state, workerIds)) return state;
  const next = clone(state);
  const target = next.chapter.edges[edgeId];
  target.faulty = false;
  target.hiddenOperator = null;
  target.crew = [...new Set([...target.crew, ...workerIds])];
  revealWorkerClaims(next.chapter, workerIds);
  next.message = `第 ${edgeId + 1} 段流向校正完成。已记录维修小组，继续闭环。`;
  if (!charge(next)) return next;
  return settleCircuit(next);
}

export function interrogate(state, workerId) {
  if (state.paused || !["active", "chapter-complete", "decision"].includes(state.phase)) return state;
  const claim = state.chapter.claims.find((item) => item.speaker === workerId && !item.revealed);
  if (!claim) return state;
  const next = clone(state);
  const statement = next.chapter.claims.find((item) => item.speaker === workerId);
  statement.revealed = true;
  const inspector = next.crew.find((member) => member.active && member.role === "巡检员");
  const freeCheck = inspector && !next.chapter.inspectorUsed;
  if (freeCheck) next.chapter.inspectorUsed = true;
  next.message = `${next.crew.find((member) => member.id === workerId).name}补充证词：暗线只可能在「${claimNames(next, statement).join("、")}」中。${freeCheck ? "巡检员核验，未增加熔压。" : "调查消耗一格熔压。"}`;
  if (!freeCheck && !charge(next)) return next;
  return next;
}

export function claimNames(state, claim) {
  return claim.possibleIds.map((id) => state.crew.find((member) => member.id === id)?.name ?? id);
}

export function inferCandidates(state) {
  const claims = state.chapter.claims.filter((claim) => claim.revealed);
  if (!claims.length || state.caught) return [];
  const unknown = state.chapter.claims.length - claims.length;
  return activeCrew(state).filter((candidate) => {
    const lies = claims.filter((claim) => !claim.possibleIds.includes(candidate)).length;
    return lies <= 1 && lies + unknown >= 1;
  });
}

export function accuse(state, workerId) {
  if (state.paused || !["active", "chapter-complete", "decision"].includes(state.phase) || !activeCrew(state).includes(workerId) || state.caught)
    return state;
  const next = clone(state);
  const member = next.crew.find((person) => person.id === workerId);
  if (workerId === next.culprit) {
    member.active = false;
    next.caught = true;
    next.message = `${member.name}被停职。暗线证词已核实，后续接线不再遭到破坏。`;
    if (next.phase === "decision") next.phase = "won";
  } else {
    member.active = false;
    next.mistakes++;
    next.message = `错判 ${member.name}；一名无辜操作员离开工位，之后只有 ${activeCrew(next).length} 人可派遣。`;
  }
  if (next.phase !== "won" && next.phase !== "lost" && !charge(next)) return next;
  if (activeCrew(next).length < 2 && next.phase !== "won") {
    next.phase = "lost";
    next.message = "可用操作员不足两人，无法组成施工小组。";
    return next;
  }
  if (next.phase === "won") return next;
  return settleCircuit(next);
}

export function nextChapter(state) {
  if (state.phase !== "chapter-complete") return state;
  const next = clone(state);
  next.chapter = makeChapter(next, state.chapter.chapter + 1);
  next.phase = "active";
  next.message = `第 ${next.chapter.chapter + 1} 班开始：${next.chapter.size} 段冷却环、熔压上限 ${next.chapter.pressureLimit}。`;
  return next;
}

export function togglePause(state) {
  if (!["active", "chapter-complete", "decision"].includes(state.phase)) return state;
  return { ...state, paused: !state.paused, message: state.paused ? "工位恢复；熔压与证词进度继续。" : "班次暂停；可查看证词和管段。" };
}

export function newRun(state, seed = state.seed + 1) {
  return createRun(seed);
}

export function statusText(state) {
  return ({
    ready: "待值守",
    active: "生产中",
    "chapter-complete": "回路闭合",
    decision: "最终指认",
    won: "工厂复产",
    lost: "熔室停机",
  })[state.phase] ?? "待值守";
}
