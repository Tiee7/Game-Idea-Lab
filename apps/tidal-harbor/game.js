// Deterministic harbor-management rules. No DOM, timers, or global randomness.
export const WAVE_COUNT = 3;
export const UPGRADE_CHOICES = ["repair", "work", "shield"];

const clone = (value) => structuredClone(value);

function random(seed) {
  let x = seed >>> 0;
  return () => {
    x = (x + 0x6d2b79f5) >>> 0;
    let t = x;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(values, rng) {
  const list = values.slice();
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

function addLog(run, text) {
  run.log.unshift(text);
  run.log.length = Math.min(run.log.length, 8);
  run.message = text;
}

function buildWave(seed, wave, carry = {}) {
  const size = 8 + (wave - 1) * 2;
  const goal = wave + 1;
  const tickets = 8 + wave + (carry.ticketBonus || 0);
  const rng = random(seed + wave * 913);
  const slots = shuffle(Array.from({ length: size - 1 }, (_, i) => i + 1), rng);
  const cargoCount = goal + 2;
  const nodes = Array.from({ length: size }, (_, index) => ({
    index,
    kind: index === 0 ? "exit" : "empty",
    revealed: index === 0,
    value: 0,
  }));

  for (let i = 0; i < cargoCount; i++) {
    const index = slots[i];
    nodes[index] = { index, kind: "cargo", revealed: false, value: 1 + (i % 2) };
  }
  const hazardCount = wave === 3 ? 2 : wave === 2 ? 2 : 1;
  for (let i = 0; i < hazardCount; i++) {
    const index = slots[cargoCount + i];
    nodes[index] = { index, kind: "hazard", revealed: false, value: 0 };
  }
  const cacheIndex = slots[cargoCount + hazardCount];
  nodes[cacheIndex] = { index: cacheIndex, kind: "cache", revealed: false, value: 2 };

  const occupied = new Set(nodes.filter((node) => node.kind !== "empty").map((node) => node.index));
  const rivalIndex = Array.from({ length: size - 1 }, (_, i) => i + 1).find((index) => !occupied.has(index));

  return {
    seed,
    wave,
    size,
    goal,
    phase: "ready",
    tickets,
    ticketBonus: 0,
    ticketCap: tickets + 2,
    round: 0,
    nodes,
    dock: 0,
    exit: 0,
    rivalIndex,
    rivalDirection: (seed + wave) % 2 ? 1 : -1,
    rivalStolen: 0,
    hull: carry.hull ?? 3,
    maxHull: 3,
    shield: carry.shield ?? 0,
    haul: 0,
    credits: carry.credits ?? 0,
    secured: carry.secured ?? 0,
    message: wave === 1 ? "第一班次開始；先查看风暴標記與競争船長的航向。" : `第 ${wave} 段開放：泊站擴至 ${size} 個節点，配額提高。`,
    log: [wave === 1 ? "調度台接通，外環貨標尚未扫描。" : `环站擴展為 ${size} 泊位，開始新班次。`],
  };
}

export function createRun(seed = 111) {
  return buildWave(seed, 1);
}

export function nextStorm(run) {
  return (run.seed + run.wave * 7 + run.round * 3 + 1) % run.size;
}

export function rivalNext(run) {
  const targets = run.nodes.filter((node) => node.kind === "cargo");
  if (!targets.length) return (run.rivalIndex + run.rivalDirection + run.size) % run.size;
  const candidates = targets.map((node) => {
    const cw = (node.index - run.rivalIndex + run.size) % run.size;
    const ccw = (run.rivalIndex - node.index + run.size) % run.size;
    return { index: node.index, distance: Math.min(cw, ccw), direction: cw < ccw ? 1 : ccw < cw ? -1 : run.rivalDirection };
  }).sort((a, b) => a.distance - b.distance || a.index - b.index);
  const target = candidates[0];
  return (run.rivalIndex + target.direction + run.size) % run.size;
}

function distance(a, b, size) {
  const cw = (b - a + size) % size;
  return Math.min(cw, size - cw);
}

function collect(run, index, source = "拖船") {
  const node = run.nodes[index];
  if (node.kind !== "cargo" && node.kind !== "stolen") return false;
  run.haul++;
  run.credits += node.value;
  run.nodes[index] = { ...node, kind: "collected", revealed: true };
  addLog(run, `${source}回收浮货 ${run.haul}/${run.goal}，入账 ${node.value} 份泊务信用。`);
  return true;
}

function hit(run, text) {
  if (run.shield > 0) {
    run.shield--;
    addLog(run, `${text}；护罩吸收冲击，剩余 ${run.shield} 层。`);
  } else {
    run.hull--;
    addLog(run, `${text}；船体降至 ${run.hull}/${run.maxHull}。`);
  }
  if (run.hull <= 0) {
    run.phase = "lost";
    run.message = "拖船船体失效。重排路线或提早架罩后再试。";
    run.log.unshift(run.message);
  }
}

function advanceRival(run) {
  const from = run.rivalIndex;
  const to = rivalNext(run);
  run.rivalIndex = to;
  run.rivalDirection = Math.sign((to - from + run.size) % run.size) || run.rivalDirection;
  const node = run.nodes[to];
  if (node?.kind === "cargo") {
    run.nodes[to] = { ...node, kind: "stolen", revealed: true };
    run.rivalStolen++;
    addLog(run, `对手先一步拿走 ${String.fromCharCode(65 + to)} 泊位浮货；剩余可搶貨 ${run.nodes.filter((item) => item.kind === "cargo").length} 件。`);
  } else {
    addLog(run, `竞争船长前进到 ${String.fromCharCode(65 + to)} 泊位，下一步追逐最近货标。`);
  }
}

function resolveWorld(run, threatenedIndex) {
  if (run.dock === threatenedIndex) hit(run, `风暴掃過拖船所在的 ${String.fromCharCode(65 + threatenedIndex)} 泊位`);
  if (run.phase !== "play") return;
  run.round++;
  if (run.round % 3 === 0) advanceRival(run);
  const available = run.nodes.filter((node) => node.kind === "cargo").length;
  if (run.haul + available < run.goal) {
    run.phase = "lost";
    run.message = `剩余浮货不足配額 ${run.haul}+${available}/${run.goal}，班次中止。`;
    run.log.unshift(run.message);
  } else if (run.tickets <= 0) {
    run.phase = "lost";
    run.message = "工票用盡，拖船未能交班。可少扫描、利用转环縮短航程。";
    run.log.unshift(run.message);
  }
}

function spendAndResolve(next, cost) {
  const threatened = nextStorm(next);
  next.tickets -= cost;
  resolveWorld(next, threatened);
}

export function start(run) {
  if (run.phase !== "ready") return run;
  const next = clone(run);
  next.phase = "play";
  addLog(next, `第 ${next.wave} 段开工：回收 ${next.goal} 件浮货并從 A 出口撤離。`);
  return next;
}

export function step(run, action, target = run.dock) {
  if (run.phase !== "play") return run;
  if (!Number.isInteger(target) || target < 0 || target >= run.size) return run;
  const next = clone(run);
  const node = next.nodes[target];

  if (action === "scan") {
    if (node.revealed || next.tickets < 1) return run;
    node.revealed = true;
    const names = { cargo: "浮货回波", hazard: "风暴碎片", cache: "備用工票箱", empty: "空泊位" };
    addLog(next, `扫描 ${String.fromCharCode(65 + target)} 泊位：${names[node.kind] || "已清理泊位"}。`);
    spendAndResolve(next, 1);
    return next;
  }

  if (action === "dispatch") {
    if (target === next.dock) return run;
    const cost = Math.max(1, distance(next.dock, target, next.size));
    if (next.tickets < cost || (target === next.rivalIndex && node.kind === "cargo")) return run;
    next.dock = target;
    if (!node.revealed) node.revealed = true;
    if (node.kind === "cargo") collect(next, target);
    else if (node.kind === "hazard") {
      next.nodes[target] = { ...node, kind: "spent-hazard", revealed: true };
      hit(next, `拖船触发 ${String.fromCharCode(65 + target)} 泊位的碎片雷`);
    } else if (node.kind === "cache") {
      next.nodes[target] = { ...node, kind: "collected", revealed: true };
      const recovered = Math.min(node.value, next.ticketCap - next.tickets + cost);
      next.tickets += recovered;
      next.credits++;
      addLog(next, `在 ${String.fromCharCode(65 + target)} 泊位回收備用工票箱，補回 ${recovered} 張。`);
    } else addLog(next, `拖船抵達 ${String.fromCharCode(65 + target)} 泊位，航道暫時安全。`);
    if (next.phase === "play") spendAndResolve(next, cost);
    return next;
  }

  if (action === "rotate-left" || action === "rotate-right") {
    const direction = action === "rotate-right" ? 1 : -1;
    if (next.tickets < 1) return run;
    next.nodes = next.nodes.map((_, index) => {
      const moved = (index - direction + next.size) % next.size;
      return { ...next.nodes[moved], index };
    });
    next.rivalIndex = (next.rivalIndex + direction + next.size) % next.size;
    addLog(next, `${direction > 0 ? "顺潮" : "逆潮"}转环：浮货与竞争船长同步移位，中心出口保持固定。`);
    spendAndResolve(next, 1);
    return next;
  }

  if (action === "guard") {
    if (next.tickets < 1 || next.shield >= 2) return run;
    next.shield++;
    addLog(next, `架起一层护罩，現有 ${next.shield} 层。`);
    spendAndResolve(next, 1);
    return next;
  }

  if (action === "challenge") {
    if (target !== next.rivalIndex || (node.kind !== "cargo" && node.kind !== "stolen") || next.tickets < 2) return run;
    collect(next, target, "争货小队");
    if (next.shield > 0) {
      next.shield--;
      addLog(next, `争夺成功；护罩承受对手撞角，剩余 ${next.shield} 层。`);
    } else {
      next.hull--;
      addLog(next, `争夺成功但船体受损，耐久 ${next.hull}/${next.maxHull}。`);
    }
    next.rivalIndex = (next.rivalIndex - 1 + next.size) % next.size;
    if (next.hull <= 0) {
      next.phase = "lost";
      next.message = "争货后拖船船体失效。";
      next.log.unshift(next.message);
    } else spendAndResolve(next, 2);
    return next;
  }

  if (action === "evacuate") {
    if (target !== next.exit || next.dock !== next.exit || next.haul < next.goal || next.tickets < 1) return run;
    next.tickets--;
    next.secured += next.haul;
    next.credits += 2;
    if (next.wave >= WAVE_COUNT) {
      next.phase = "won";
      next.message = `三段泊務完成，共护送 ${next.secured} 件浮货安全離港。`;
      next.log.unshift(next.message);
    } else {
      next.phase = "break";
      next.message = `第 ${next.wave} 段安全交班；拖船與浮货完成撤離。`;
      next.log.unshift(next.message);
    }
    return next;
  }
  return run;
}

export function nextWave(run, upgrade) {
  if (run.phase !== "break" || !UPGRADE_CHOICES.includes(upgrade)) return run;
  const carry = { hull: run.hull, shield: run.shield, credits: run.credits, secured: run.secured };
  if (upgrade === "repair") carry.hull = Math.min(run.maxHull, carry.hull + 1);
  if (upgrade === "shield") carry.shield = Math.min(2, carry.shield + 1);
  const next = buildWave(run.seed, run.wave + 1, carry);
  if (upgrade === "work") next.tickets += 2;
  next.ticketCap = next.tickets + 2;
  addLog(next, `整備完成：${upgrade === "repair" ? "船体修復" : upgrade === "shield" ? "額外护罩" : "增加兩張工票"}。`);
  return next;
}
