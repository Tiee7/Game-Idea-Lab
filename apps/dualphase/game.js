export const SECTOR_COUNT = 4;
export const MAX_ACTIONS = 2;
export const COLORS = ["white", "black"];
export const UNITS = {
  captain: { name: "领航员", mark: "领" },
  hauler: { name: "运料机", mark: "运" },
  warden: { name: "守炉机", mark: "守" },
};

const BASE_NODES = [
  { id: "hub", x: 400, y: 526, name: "炉心", type: "core" },
  { id: "west", x: 215, y: 428, name: "白轨站", type: "station" },
  { id: "east", x: 585, y: 428, name: "黑轨站", type: "station" },
  { id: "forge", x: 190, y: 305, name: "铸造台", type: "forge" },
  { id: "relay", x: 610, y: 305, name: "相位中继", type: "relay" },
  { id: "fork", x: 400, y: 286, name: "汇流井", type: "junction" },
  { id: "archive", x: 75, y: 218, name: "封存库", type: "archive" },
  { id: "cache", x: 725, y: 218, name: "熔芯仓", type: "cache" },
  { id: "gate", x: 400, y: 148, name: "旧闸门", type: "gate" },
  { id: "boss", x: 400, y: 56, name: "相位监工", type: "boss" },
];

const BASE_EDGES = [
  ["hub", "west", "white"], ["hub", "east", "black"],
  ["west", "forge", null], ["east", "relay", null],
  ["forge", "fork", null], ["relay", "fork", null], ["east", "fork", null],
  ["forge", "archive", "key"], ["relay", "cache", null],
  ["fork", "gate", null], ["gate", "boss", null],
];
const EXPANSIONS = [
  { x: 80, y: 540, anchor: "west", polarity: "white" },
  { x: 720, y: 540, anchor: "east", polarity: "black" },
  { x: 720, y: 96, anchor: "cache", polarity: "white" },
];

function sectorNetwork(sector, keys = 0) {
  const nodes = BASE_NODES.map((node) => ({ ...node, visible: true, collected: false }));
  const edges = BASE_EDGES.map(([a, b, lock]) => ({ a, b, lock }));
  for (let i = 0; i < sector; i++) {
    const id = `spur-${i}`;
    const expansion = EXPANSIONS[i];
    nodes.push({
      id, x: expansion.x, y: expansion.y, name: `扩建支线 ${String(i + 1).padStart(2, "0")}`,
      type: i === sector - 1 ? "cache" : "dead-end", visible: true, collected: false,
    });
    edges.push({ a: expansion.anchor, b: id, lock: expansion.polarity });
  }
  const nodeMap = Object.fromEntries(nodes.map((node) => [node.id, node]));
  const adjacency = Object.fromEntries(nodes.map((node) => [node.id, []]));
  for (const edge of edges) {
    adjacency[edge.a].push(edge.b);
    adjacency[edge.b].push(edge.a);
  }
  return { nodes: nodeMap, edges, adjacency, keys, expansion: nodes.length };
}

export function createRun(seed = 115) {
  const run = {
    seed: Number(seed) >>> 0 || 115,
    phase: "ready",
    sector: 0,
    cleared: [],
    keys: 0,
    archiveReads: [],
    polarity: "white",
    charge: 4,
    core: 4,
    shield: 0,
    round: 1,
    actions: 0,
    acted: [],
    commands: 0,
    units: { captain: "hub", hauler: "hub", warden: "hub" },
    network: sectorNetwork(0),
    sentry: { id: "watcher", node: "west", hp: 1, visible: true },
    boss: { hp: 2, maxHp: 2, windup: 2, target: "hub", cycles: 0 },
    clue: "维修手册的白色线路只在白相导通。",
    message: "调度两台维修机各行动一次；敌方会在每次指令后推进攻击节拍。",
    score: 0,
    bestScore: 0,
    result: "",
  };
  return run;
}

function copy(run) {
  return structuredClone(run);
}

function append(run, message) {
  run.message = message;
}

function neighbors(run, node) {
  return run.network.edges.filter((edge) => edge.a === node || edge.b === node);
}

function other(edge, node) {
  return edge.a === node ? edge.b : edge.a;
}

export function edgeOpen(run, edge) {
  if (edge.lock === "key") return run.keys > run.sector;
  return edge.lock === null || edge.lock === run.polarity;
}

export function distance(run, start, goal, ignoreLocks = false) {
  if (start === goal) return 0;
  const queue = [[start, 0]];
  const seen = new Set([start]);
  for (let i = 0; i < queue.length; i++) {
    const [node, length] = queue[i];
    for (const edge of neighbors(run, node)) {
      if (!ignoreLocks && !edgeOpen(run, edge)) continue;
      const next = other(edge, node);
      if (seen.has(next)) continue;
      if (next === goal) return length + 1;
      seen.add(next);
      queue.push([next, length + 1]);
    }
  }
  return Infinity;
}

function occupiedByUnit(run, node, except) {
  return Object.entries(run.units).some(([unit, position]) => unit !== except && position === node);
}

function enemyAt(run, node) {
  return (run.sentry?.hp > 0 && run.sentry.node === node) || (run.boss.hp > 0 && run.network.nodes[node]?.type === "boss");
}

function canAct(run, unit, action) {
  if (run.phase !== "play" || !UNITS[unit] || run.acted.includes(unit)) return false;
  if (action === "move" || action === "jump") return unit === "captain" || unit === "hauler" || unit === "warden";
  if (action === "switch") return unit === "captain" && ["relay", "fork"].includes(run.network.nodes[run.units[unit]]?.type) && run.charge > 0;
  if (action === "scan") return unit === "captain" && ["relay", "fork", "archive"].includes(run.network.nodes[run.units[unit]]?.type);
  if (action === "haul") return unit === "hauler" && run.network.nodes[run.units[unit]]?.type === "cache" && !run.network.nodes[run.units[unit]].collected;
  if (action === "forge") return unit === "hauler" && run.network.nodes[run.units[unit]]?.type === "forge" && run.charge > 0 && run.shield < 2;
  if (action === "guard") return unit === "warden" && distance(run, run.units[unit], "hub") <= 1;
  if (action === "dodge") {
    if (run.boss.windup !== 1 || run.units[unit] !== run.boss.target) return false;
    return neighbors(run, run.units[unit]).some((edge) => {
      const target = other(edge, run.units[unit]);
      return edgeOpen(run, edge) && !occupiedByUnit(run, target, unit) && !enemyAt(run, target);
    });
  }
  if (action === "counter") return ["captain", "warden"].includes(unit) && run.boss.hp > 0 && distance(run, run.units[unit], "boss") <= 1;
  return false;
}

export function canCommand(run, unit, action) {
  return canAct(run, unit, action);
}

function finishSector(run) {
  if (run.boss.hp > 0 || run.core <= 0) return;
  if (!run.cleared.includes(run.sector)) {
    run.cleared.push(run.sector);
    run.keys = Math.max(run.keys, run.sector + 1);
    run.score += 100 + run.core * 20 + run.charge * 5;
  }
  if (run.sector === 3) {
    run.phase = "won";
    run.result = "四座区间恢复供能，双相工网重新联通。";
    return;
  }
  run.phase = "between";
  run.message = `第 ${run.sector + 1} 区间稳定。新相位钥匙可开启旧区封存库；可以回访，也可以继续扩张。`;
}

function enemyBeat(run) {
  if (run.boss.hp <= 0 || run.phase !== "play") return;
  run.boss.windup -= 1;
  if (run.boss.windup > 0) return;
  const target = run.boss.target;
  const occupants = Object.entries(run.units).filter(([, node]) => node === target);
  if (target === "hub") {
    if (run.shield > 0) {
      run.shield -= 1;
      append(run, "相位冲击命中炉心护幕；护幕吸收了伤害。下一击还有两个指令节拍。");
    } else {
      run.core = Math.max(0, run.core - 1);
      append(run, `相位冲击削弱炉心耐久至 ${run.core}/4。守炉机可架盾，运料机能在铸造台补护幕。`);
    }
  } else if (occupants.length) {
    const [unit] = occupants[0];
    run.units[unit] = "hub";
    run.core = Math.max(0, run.core - 1);
    append(run, `${UNITS[unit].name}被冲回炉心，耐久降至 ${run.core}/4。`);
  } else {
    append(run, "监工砸向空站点。你避过了这拍，监工的线路开始回摆。");
  }
  run.boss.cycles += 1;
  run.boss.target = run.boss.cycles % 2 ? "relay" : "hub";
  run.boss.windup = 2;
  if (run.core <= 0) {
    run.phase = "lost";
    run.result = "炉心供能中断。已清理的区间与相位钥匙仍可保留后重试。";
  }
}

function spendAction(run, unit) {
  run.acted.push(unit);
  run.actions += 1;
  run.commands += 1;
  enemyBeat(run);
  if (run.phase === "play" && run.actions >= MAX_ACTIONS) {
    run.actions = 0;
    run.acted = [];
    run.round += 1;
  }
  if (run.phase === "play" && run.boss.hp <= 0) finishSector(run);
  return run;
}

export function start(run) {
  if (run.phase !== "ready") return run;
  const next = copy(run);
  next.phase = "play";
  next.message = "监工锁定炉心。先选路运芯、切相接通白黑轨，或让守炉机先架盾。";
  return next;
}

export function move(run, unit, target) {
  if (!canAct(run, unit, "move") || !run.network.nodes[target] || occupiedByUnit(run, target, unit) || enemyAt(run, target)) return run;
  const current = run.units[unit];
  const edge = neighbors(run, current).find((item) => other(item, current) === target && edgeOpen(run, item));
  if (!edge) return run;
  const next = copy(run);
  next.units[unit] = target;
  append(next, `${UNITS[unit].name}移至${next.network.nodes[target].name}。监工还剩 ${next.boss.windup} 拍出手。`);
  return spendAction(next, unit);
}

export function dodge(run, unit, target) {
  if (!canAct(run, unit, "dodge") || !run.network.nodes[target] || target === run.units[unit] || occupiedByUnit(run, target, unit) || enemyAt(run, target)) return run;
  const current = run.units[unit];
  const edge = neighbors(run, current).find((item) => other(item, current) === target && edgeOpen(run, item));
  if (!edge) return run;
  const next = copy(run);
  next.units[unit] = target;
  const anotherUnitRemains = Object.entries(run.units).some(([id, node]) => id !== unit && node === run.boss.target);
  append(next, `${UNITS[unit].name}闪向${next.network.nodes[target].name}。`);
  const result = spendAction(next, unit);
  if (!anotherUnitRemains && result.phase !== "lost") append(result, `${UNITS[unit].name}在最后一拍闪离预告站点，冲击落空；炉心未受损。`);
  return result;
}

export function jump(run, target) {
  if (!canAct(run, "captain", "jump") || !run.network.nodes[target] || occupiedByUnit(run, target, "captain") || enemyAt(run, target)) return run;
  const from = run.units.captain;
  const middle = neighbors(run, from).find((edge) => {
    if (!edgeOpen(run, edge)) return false;
    const node = other(edge, from);
    return run.sentry?.hp > 0 && run.sentry.node === node && neighbors(run, node).some((second) => edgeOpen(run, second) && other(second, node) === target);
  });
  if (!middle) return run;
  const mid = other(middle, from);
  const next = copy(run);
  next.units.captain = target;
  next.sentry.hp = 0;
  append(next, `领航员越过 ${next.network.nodes[mid].name} 的巡检机并将它拆除，通路打通。`);
  return spendAction(next, "captain");
}

export function switchPolarity(run) {
  if (!canAct(run, "captain", "switch")) return run;
  const next = copy(run);
  next.charge -= 1;
  next.polarity = next.polarity === "white" ? "black" : "white";
  append(next, `中继切为${next.polarity === "white" ? "白相" : "黑相"}，相应轨道和门已接通。`);
  return spendAction(next, "captain");
}

export function scan(run) {
  if (!canAct(run, "captain", "scan")) return run;
  const next = copy(run);
  if (next.network.nodes[next.units.captain]?.type === "archive" && next.keys > next.sector && !next.archiveReads.includes(next.sector)) {
    next.archiveReads.push(next.sector);
    next.charge = Math.min(6, next.charge + 1);
    next.score += 30;
    next.clue = "封存库留下的相位记录验证了旧路：黑白门并非死路，切换极性即可返回炉心。";
    append(next, `旧区封存库已解读，供能 +1。相位钥匙打开了回程线路；本区纪录已更新。`);
    return spendAction(next, "captain");
  }
  const direction = next.boss.target === "hub" ? "炉心" : "相位中继";
  next.clue = `巡检纹码显示：监工将在 ${next.boss.windup} 拍后打击「${direction}」。`;
  append(next, next.clue);
  return spendAction(next, "captain");
}

export function haul(run) {
  const node = run.network.nodes[run.units.hauler];
  if (!canAct(run, "hauler", "haul") || !node) return run;
  const next = copy(run);
  next.network.nodes[next.units.hauler].collected = true;
  next.charge = Math.min(6, next.charge + 1);
  next.score += 20;
  append(next, `运回一枚熔芯，供能 ${next.charge}/6。熔芯仓已封存，后续指令可改走安全路线。`);
  return spendAction(next, "hauler");
}

export function forge(run) {
  if (!canAct(run, "hauler", "forge")) return run;
  const next = copy(run);
  next.charge -= 1;
  next.shield += 1;
  append(next, `铸造台将一格供能压成核心护幕 ${next.shield}/2。`);
  return spendAction(next, "hauler");
}

export function guard(run) {
  if (!canAct(run, "warden", "guard")) return run;
  const next = copy(run);
  next.shield = Math.min(2, next.shield + 1);
  append(next, next.shield === run.shield ? `守炉机稳住满载护幕 ${next.shield}/2，监工预告继续推进。` : `守炉机展开核心护幕 ${next.shield}/2，挡住一次相位冲击。`);
  return spendAction(next, "warden");
}

export function counter(run, unit) {
  if (!canAct(run, unit, "counter")) return run;
  const next = copy(run);
  const damage = next.boss.windup === 1 ? 2 : 1;
  next.boss.hp = Math.max(0, next.boss.hp - damage);
  next.score += damage * 15;
  append(next, damage === 2 ? `节拍窗正好开启，反制命中 ${damage} 点。` : "反制擦中监工，未撞上节拍窗口。");
  const result = spendAction(next, unit);
  finishSector(result);
  return result;
}

export function selectSector(run, sector) {
  if (run.phase !== "between" || !Number.isInteger(sector) || sector < 0 || sector >= SECTOR_COUNT) return run;
  if (sector !== run.sector + 1 && !run.cleared.includes(sector)) return run;
  const next = copy(run);
  next.sector = sector;
  next.network = sectorNetwork(sector, next.keys);
  next.units = { captain: "hub", hauler: "hub", warden: "hub" };
  next.polarity = sector % 2 ? "black" : "white";
  next.actions = 0;
  next.acted = [];
  next.round = 1;
  next.boss = { hp: 2 + sector, maxHp: 2 + sector, windup: 2, target: "hub", cycles: 0 };
  next.sentry = { id: `watcher-${sector}`, node: "west", hp: 1, visible: true };
  next.phase = "play";
  next.message = sector <= Math.max(...next.cleared, -1) ? "旧区再次开放。新相位钥匙接通了封存库入口。" : "区间规模扩大；先读新节点和红色冲击预告，再分配两次指令。";
  return next;
}

export function restart(run) {
  return createRun(run.seed);
}

export function retry(run) {
  const next = createRun(run.seed);
  next.sector = run.sector;
  next.cleared = run.cleared.slice();
  next.keys = run.keys;
  next.archiveReads = run.archiveReads.slice();
  next.network = sectorNetwork(run.sector, run.keys);
  next.charge = Math.min(6, Math.max(3, run.charge));
  next.score = run.score;
  next.phase = "ready";
  next.polarity = run.sector % 2 ? "black" : "white";
  next.boss = { hp: 2 + run.sector, maxHp: 2 + run.sector, windup: 2, target: "hub", cycles: 0 };
  next.sentry = { id: `watcher-${run.sector}`, node: "west", hp: 1, visible: true };
  next.message = "回到最近区间检查点。已恢复的旧区、相位钥匙和纪录都保留。";
  return next;
}

export function validateRun(run) {
  if (!run || typeof run !== "object" || run.seed !== 115 || !["ready", "play", "between", "won", "lost"].includes(run.phase)) return false;
  if (!Number.isInteger(run.sector) || run.sector < 0 || run.sector >= SECTOR_COUNT) return false;
  if (!Number.isInteger(run.core) || run.core < 0 || run.core > 4 || !Number.isInteger(run.charge) || run.charge < 0 || run.charge > 6 || !Number.isInteger(run.shield) || run.shield < 0 || run.shield > 2) return false;
  if (!Array.isArray(run.cleared) || new Set(run.cleared).size !== run.cleared.length || run.cleared.some((x) => !Number.isInteger(x) || x < 0 || x >= SECTOR_COUNT)) return false;
  if (!Array.isArray(run.acted) || run.acted.some((x) => !Object.hasOwn(UNITS, x)) || new Set(run.acted).size !== run.acted.length || run.actions !== run.acted.length || run.actions < 0 || run.actions >= MAX_ACTIONS) return false;
  if (!run.network?.nodes || !run.units || Object.keys(UNITS).some((unit) => !run.network.nodes[run.units[unit]])) return false;
  if (!COLORS.includes(run.polarity) || !Number.isInteger(run.boss?.hp) || run.boss.hp < 0 || run.boss.hp > run.boss.maxHp || !Number.isInteger(run.boss.windup) || run.boss.windup < 1 || run.boss.windup > 2) return false;
  return true;
}

export function snapshot(run) {
  return copy(run);
}
