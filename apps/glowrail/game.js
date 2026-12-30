// Pure, deterministic rules for the Star Ferry idle logistics campaign.
export const HOME = "4,4";
export const MAX_STAGES = 3;
export const START_LUMEN = 6;
export const MAX_LUMEN = 36;
export const LINK_COST = 1;

const GATES = ["2,4", "1,4", "0,4"];
const RIFTS = [
  ["2,2", "2,3", "3,3", "4,3", HOME],
  ["1,2", "1,3", "2,3", "3,3", "4,3", HOME],
  ["0,2", "0,3", "1,3", "2,3", "3,3", "4,3", HOME],
];
const WELL_DEFS = [
  { id: "north-well", node: "4,3", stage: 0, low: 2, high: 4 },
  { id: "south-well", node: "4,5", stage: 0, low: 1, high: 2 },
  { id: "east-well", node: "6,4", stage: 0, low: 1, high: 3 },
  { id: "outer-well-a", node: "1,5", stage: 1, low: 2, high: 4 },
  { id: "outer-well-b", node: "6,2", stage: 1, low: 1, high: 3 },
  { id: "outer-well-c", node: "0,6", stage: 2, low: 2, high: 4 },
  { id: "outer-well-d", node: "7,2", stage: 2, low: 1, high: 3 },
];

const clone = (value) => JSON.parse(JSON.stringify(value));
const key = (x, y) => `${x},${y}`;
const xy = (id) => id.split(",").map(Number);
const edgeKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
const manhattan = (a, b) => {
  const [ax, ay] = xy(a);
  const [bx, by] = xy(b);
  return Math.abs(ax - bx) + Math.abs(ay - by);
};

function random(seed) {
  let value = (Number(seed) >>> 0) || 1;
  return () => {
    value ^= value << 13;
    value ^= value >>> 17;
    value ^= value << 5;
    return (value >>> 0) / 4294967296;
  };
}

export function activeBounds(stage) {
  const edge = 2 - stage;
  return { min: edge, max: 8 - edge };
}

export function isActive(state, node) {
  const [x, y] = xy(node);
  const bounds = activeBounds(state.stage);
  return x >= bounds.min && x <= bounds.max && y >= bounds.min && y <= bounds.max;
}

export function isBlocked(node) {
  return node === "3,4";
}

function makeWells(seed) {
  const roll = random(seed ^ 0x91ab5d3);
  return WELL_DEFS.map((well) => ({
    ...well,
    yield: well.low + Math.floor(roll() * (well.high - well.low + 1)),
    known: well.id === "south-well",
  }));
}

function makeUnit(id, name, title, speed) {
  return { id, name, title, speed, target: null, route: [HOME], cursor: 0, deliveries: 0 };
}

export function create(seed = 107, meta = {}) {
  const saved = {
    memory: Math.max(0, Number(meta.memory) || 0),
    startBonus: Math.min(4, Math.max(0, Number(meta.startBonus) || 0)),
    wardBonus: Math.min(2, Math.max(0, Number(meta.wardBonus) || 0)),
  };
  return {
    seed: Number(seed) >>> 0,
    phase: "ready",
    stage: 0,
    pulses: 0,
    totalPulses: 0,
    lumen: START_LUMEN + saved.startBonus,
    meta: saved,
    wells: makeWells(Number(seed) >>> 0),
    links: [],
    units: [
      makeUnit("seer", "杳星", "观测灵使 · 两步巡行", 2),
      makeUnit("keeper", "烛心", "守护灵使 · 一次护灯", 1),
    ],
    wards: [],
    wardCharges: 1 + saved.wardBonus,
    hazardIndex: 0,
    deliveries: 0,
    message: "先连一口星井获得持续辉光，再规划绕开裂隙的星门航路。",
  };
}

export function gateFor(state) {
  return GATES[state.stage] || null;
}

export function hazardTrack(state) {
  return RIFTS[state.stage] || RIFTS.at(-1);
}

export function hazardAt(state) {
  return hazardTrack(state)[Math.min(state.hazardIndex, hazardTrack(state).length - 1)];
}

export function nextHazardAt(state) {
  const track = hazardTrack(state);
  return track[Math.min(state.hazardIndex + 1, track.length - 1)];
}

export function wellAt(state, node) {
  return state.wells.find((well) => well.node === node && well.stage <= state.stage) || null;
}

export function connectedNodes(state) {
  const seen = new Set([HOME]);
  const edges = state.links.map((entry) => entry.split("|"));
  let changed = true;
  while (changed) {
    changed = false;
    for (const [a, b] of edges) {
      if (seen.has(a) && !seen.has(b)) { seen.add(b); changed = true; }
      else if (seen.has(b) && !seen.has(a)) { seen.add(a); changed = true; }
    }
  }
  return seen;
}

export function lineOfSight(state, from, to) {
  const distance = manhattan(from, to);
  if (distance < 1 || distance > 3) return false;
  const [fx, fy] = xy(from);
  const [tx, ty] = xy(to);
  if (fx !== tx && fy !== ty) return false;
  const dx = Math.sign(tx - fx);
  const dy = Math.sign(ty - fy);
  for (let step = 1; step < distance; step++) {
    if (isBlocked(key(fx + dx * step, fy + dy * step))) return false;
  }
  return true;
}

export function shortestRoute(state, target) {
  if (!isActive(state, target) || isBlocked(target)) return null;
  const found = new Map([[HOME, null]]);
  const queue = [HOME];
  for (let index = 0; index < queue.length && !found.has(target); index++) {
    const current = queue[index];
    for (const edge of state.links) {
      const [a, b] = edge.split("|");
      const next = a === current ? b : b === current ? a : null;
      if (next && !found.has(next)) {
        found.set(next, current);
        queue.push(next);
      }
    }
  }
  if (!found.has(target)) return null;
  const path = [];
  for (let at = target; at; at = found.get(at)) path.push(at);
  path.reverse();
  return path;
}

export function canLink(state, a, b) {
  if (!isActive(state, a) || !isActive(state, b)) return { ok: false, reason: "星图边界之外" };
  if (isBlocked(a) || isBlocked(b)) return { ok: false, reason: "暗云遮断此处，绕开它再接线" };
  if (manhattan(a, b) !== 1) return { ok: false, reason: "星线只能接到相邻节点" };
  if (state.links.includes(edgeKey(a, b))) return { ok: false, reason: "这段星线已经接通" };
  const online = connectedNodes(state);
  if (!online.has(a) && !online.has(b)) return { ok: false, reason: "新线必须接回已点亮的网络" };
  if (state.lumen < LINK_COST) return { ok: false, reason: "辉光不足，等在线星井产出" };
  return { ok: true, reason: "" };
}

export function linkNodes(state, a, b) {
  const check = canLink(state, a, b);
  if (!check.ok) return { ...state, message: check.reason };
  const next = clone(state);
  next.links.push(edgeKey(a, b));
  next.lumen -= LINK_COST;
  const well = wellAt(next, a) || wellAt(next, b);
  next.message = well ? `星井接通：每次巡航自动产出 ${well.yield} 点辉光。` : "星线已接通，网络向前延伸一格。";
  return next;
}

function unitPosition(unit) {
  return unit.route[unit.cursor] || HOME;
}

export function scan(state, node) {
  const scout = state.units.find((unit) => unit.id === "seer");
  const well = state.wells.find((item) => item.node === node && item.stage <= state.stage);
  if (!well) return { ...state, message: "这里没有可辨认的星井信号。" };
  if (well.known) return { ...state, message: `已知星井每次巡航产出 ${well.yield} 点辉光。` };
  if (!lineOfSight(state, unitPosition(scout), node)) return { ...state, message: "杳星看不到这处信号；先连近处节点，或绕开暗云。" };
  if (state.lumen < 1) return { ...state, message: "观测需要 1 点辉光。" };
  const next = clone(state);
  next.lumen -= 1;
  next.wells.find((item) => item.id === well.id).known = true;
  next.message = `看清了：${well.yield} 点辉光 / 脉冲。可以据此决定是否延长北线。`;
  return next;
}

export function assignTarget(state, unitId, target) {
  const unit = state.units.find((item) => item.id === unitId);
  const well = wellAt(state, target);
  const isGate = target === gateFor(state);
  if (!unit || (!well && !isGate)) return { ...state, message: "只能派往已知星井或本层星门。" };
  if (unit.cursor !== 0) return { ...state, message: `${unit.name}还在航路上，等它回到灯塔再改派。` };
  if (!connectedNodes(state).has(target)) return { ...state, message: "先把目的站接入星网。" };
  if (state.units.some((other) => other.id !== unitId && other.target === target)) return { ...state, message: "小队目的站不能重复，给另一位灵使选不同地点。" };
  const outward = shortestRoute(state, target);
  if (!outward) return { ...state, message: "到达路径尚未连通。" };
  const route = outward.concat(outward.slice(0, -1).reverse());
  const next = clone(state);
  const selected = next.units.find((item) => item.id === unitId);
  selected.target = target;
  selected.route = route;
  selected.cursor = 0;
  next.message = `${selected.name}接下${isGate ? "星门" : "星井"}航线：${route.length - 1} 个步进往返。`;
  return next;
}

export function placeWard(state, node) {
  if (state.wardCharges < 1) return { ...state, message: "本层护灯结界已用完。" };
  if (!connectedNodes(state).has(node)) return { ...state, message: "结界只能安在已点亮的星网节点。" };
  if (state.wards.includes(node)) return { ...state, message: "此节点已经有结界。" };
  const next = clone(state);
  next.wardCharges -= 1;
  next.wards.push(node);
  next.message = "结界已锚定；裂隙碰到这格时会消耗结界而不伤灵使。";
  return next;
}

function activeIncome(state) {
  const online = connectedNodes(state);
  return state.wells.reduce((sum, well) => sum + (well.stage <= state.stage && online.has(well.node) ? well.yield : 0), 0);
}

function blockAt(state, node) {
  const wardIndex = state.wards.indexOf(node);
  if (wardIndex >= 0) {
    state.wards.splice(wardIndex, 1);
    state.message = `结界挡住裂隙（${node}），这趟巡航继续。`;
    return false;
  }
  state.phase = "lost";
  state.message = node === HOME ? "裂隙触到中央灯塔，本次星图熄灭。" : `裂隙与灵使在 ${node} 相遇，本次星图熄灭。`;
  return true;
}

function deliverGate(state) {
  state.deliveries += 1;
  state.meta.memory += 1;
  if (state.stage + 1 >= MAX_STAGES) {
    state.phase = "won";
    state.message = "三道星门全部送达，星渡驿网稳定运行。记忆已保存，可购买一项永久改良或重开新图。";
    return;
  }
  state.stage += 1;
  state.pulses = 0;
  state.hazardIndex = 0;
  for (const unit of state.units) {
    unit.target = null;
    unit.route = [HOME];
    unit.cursor = 0;
  }
  state.message = `第 ${state.stage + 1} 层星图展开：边界扩张，新的星井与星门已出现。`;
}

export function advance(state) {
  if (state.phase !== "running") return state;
  const next = clone(state);
  next.pulses += 1;
  next.totalPulses += 1;
  next.lumen = Math.min(MAX_LUMEN, next.lumen + activeIncome(next));
  if (next.pulses % 3 === 0) next.hazardIndex = Math.min(next.hazardIndex + 1, hazardTrack(next).length - 1);
  const danger = hazardAt(next);
  let absorbed = false;
  const wardIndex = next.wards.indexOf(danger);
  if (wardIndex >= 0) {
    next.wards.splice(wardIndex, 1);
    absorbed = true;
    next.message = `结界挡住裂隙（${danger}），这趟巡航继续。`;
  }
  let gateDelivered = false;
  for (const unit of next.units) {
    if (!unit.target || unit.route.length < 2) continue;
    for (let step = 0; step < unit.speed; step++) {
      const cursor = unit.cursor + 1;
      if (cursor >= unit.route.length) {
        unit.cursor = 0;
        unit.deliveries += 1;
        next.lumen = Math.min(MAX_LUMEN, next.lumen + 2);
        next.message = `${unit.name}回到灯塔，交付 2 点辉光。`;
        if (unit.target === gateFor(next)) gateDelivered = true;
        break;
      }
      unit.cursor = cursor;
      if (!absorbed && unitPosition(unit) === danger && blockAt(next, danger)) return next;
      if (unit.cursor === unit.route.length - 1) {
        unit.cursor = 0;
        unit.deliveries += 1;
        next.lumen = Math.min(MAX_LUMEN, next.lumen + 2);
        next.message = `${unit.name}回到灯塔，交付 2 点辉光。`;
        if (unit.target === gateFor(next)) gateDelivered = true;
        break;
      }
    }
    if (gateDelivered) break;
  }
  if (danger === HOME && !absorbed) {
    next.phase = "lost";
    next.message = "裂隙逼近中央灯塔；提前守护灯塔或绕开北线。";
    return next;
  }
  if (danger === HOME && absorbed) {
    next.hazardIndex = 0;
    next.message = "中央结界吞下裂隙脉冲，新的暗潮从外缘生成。";
  }
  if (gateDelivered) deliverGate(next);
  else if (!absorbed && next.phase === "running") next.message = `巡航 ${next.pulses}：星井持续产出；裂隙当前在 ${danger}，下一个节点已标出。`;
  return next;
}

export function start(state) {
  if (state.phase !== "ready") return state;
  return { ...state, phase: "running", message: "网络开始运转。每个脉冲在线星井都会自动产出辉光。" };
}

export function togglePause(state) {
  if (state.phase === "running") return { ...state, phase: "paused", message: "航路已冻结，可以安心改线、观测或调整岗位。" };
  if (state.phase === "paused") return { ...state, phase: "running", message: "巡航继续；下一次裂隙位置仍可预判。" };
  return state;
}

export function newRun(state, seed = state.seed + 1) {
  return create(seed, state.meta);
}

export function buyUpgrade(state, kind) {
  if (state.meta.memory < 2) return { ...state, message: "需要 2 点星图记忆才能改良。" };
  const next = clone(state);
  if (kind === "lumen" && next.meta.startBonus < 4) {
    next.meta.memory -= 2;
    next.meta.startBonus += 2;
    next.message = "星图改良：下一趟多带 2 点开局辉光。";
  } else if (kind === "ward" && next.meta.wardBonus < 2) {
    next.meta.memory -= 2;
    next.meta.wardBonus += 1;
    next.message = "星图改良：每层增加 1 次护灯结界。";
  } else {
    next.message = "这项星图改良已经达到上限。";
  }
  return next;
}
