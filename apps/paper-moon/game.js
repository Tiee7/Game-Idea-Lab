// Paper Moon voyage rules. The board is a binary relay network; rendering and
// persistence live outside this deterministic module.
export const CHAPTERS = [
  { title: "借灯湾", subtitle: "第一卷 · 海雾照见来路", size: 5 },
  { title: "纸潮峡", subtitle: "第二卷 · 新航道从折痕里生长", size: 7 },
  { title: "无名天港", subtitle: "第三卷 · 旧星图正在失焦", size: 9 },
  { title: "月背灯城", subtitle: "终卷 · 把最后一盏灯送回家", size: 11 },
];

export const WAVES = ["潮前信号", "墨影来袭", "守灯之名"];
export const UPGRADES = [
  { id: "heart", name: "潮汐心匣", mark: "01", copy: "修复灯城 2 点耐久，上限提高 1。" },
  { id: "spark", name: "月火余辉", mark: "02", copy: "永久提高 2 点月火容量，并补满。" },
  { id: "seal", name: "折星罗盘", mark: "03", copy: "永久提高 2 枚调相符容量，并补满。" },
];

export const DIRECTIONS = {
  N: { x: 0, y: -1, name: "北" },
  E: { x: 1, y: 0, name: "东" },
  S: { x: 0, y: 1, name: "南" },
  W: { x: -1, y: 0, name: "西" },
};

const clone = (value) => JSON.parse(JSON.stringify(value));
const indexOf = (size, x, y) => y * size + x;
const inside = (size, x, y) => x >= 0 && y >= 0 && x < size && y < size;
export const centerOf = (size) => Math.floor(size / 2);
const ringOffsets = [
  [-1, -1], [0, -1], [1, -1], [1, 0],
  [1, 1], [0, 1], [-1, 1], [-1, 0],
];

function perturbations(chapter, wave, center) {
  const sequence = [
    [-1, 0], [0, -1], [1, 0], [0, 1],
  ];
  const count = Math.min(4, 1 + wave + Math.floor(chapter / 2));
  return sequence.slice(0, count).map(([dx, dy]) => ({ x: center + dx, y: center + dy }));
}

export function flipCross(nodes, size, x, y) {
  if (!inside(size, x, y)) return nodes;
  for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = x + dx;
    const ny = y + dy;
    if (inside(size, nx, ny)) nodes[indexOf(size, nx, ny)] ^= 1;
  }
  return nodes;
}

export function makeNodes(chapter, wave) {
  const size = CHAPTERS[chapter].size;
  const center = centerOf(size);
  const nodes = Array(size * size).fill(0);
  nodes[indexOf(size, center, center)] = 1;
  for (const point of perturbations(chapter, wave, center)) flipCross(nodes, size, point.x, point.y);
  return nodes;
}

export function hasWardLoop(run) {
  const c = centerOf(run.size);
  if (run.nodes[indexOf(run.size, c, c)] !== 1) return false;
  return ringOffsets.every(([dx, dy]) => run.nodes[indexOf(run.size, c + dx, c + dy)] === 0);
}

export function activeEdge(run, a, b) {
  if (!inside(run.size, a.x, a.y) || !inside(run.size, b.x, b.y)) return false;
  if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) !== 1) return false;
  return run.nodes[indexOf(run.size, a.x, a.y)] === run.nodes[indexOf(run.size, b.x, b.y)];
}

export function legalMoves(run, from = run.pilot) {
  return Object.values(DIRECTIONS)
    .map(({ x, y }) => ({ x: from.x + x, y: from.y + y }))
    .filter((point) => activeEdge(run, from, point));
}

function waveEnemies(chapter, wave, size) {
  const c = centerOf(size);
  const outer = size - 1;
  if (wave === 0) return [{ id: `c${chapter}-w${wave}-a`, kind: "paper wraith", name: "剪影", x: outer, y: 0, hp: 1, maxHp: 1, revealed: false }];
  if (wave === 1) return [
    { id: `c${chapter}-w${wave}-a`, kind: "paper wraith", name: "剪影", x: outer, y: 0, hp: 1, maxHp: 1, revealed: false },
    { id: `c${chapter}-w${wave}-b`, kind: "ink rider", name: "墨骑", x: 0, y: outer, hp: 1, maxHp: 1, revealed: false },
  ];
  return [
    { id: `c${chapter}-w${wave}-boss`, kind: "boss", name: chapter === 3 ? "无灯天君" : "折纸夜叉", x: outer, y: outer, hp: 2 + chapter, maxHp: 2 + chapter, revealed: false },
    { id: `c${chapter}-w${wave}-guard`, kind: "ink rider", name: "守门影", x: 0, y: outer, hp: 1, maxHp: 1, revealed: false },
  ];
}

function loadWave(run, chapter, wave) {
  const size = CHAPTERS[chapter].size;
  run.chapter = chapter;
  run.wave = wave;
  run.size = size;
  run.nodes = makeNodes(chapter, wave);
  run.pilot = { x: 0, y: 0 };
  run.enemies = waveEnemies(chapter, wave, size);
  run.insightUsed = false;
  run.loopBonusClaimed = false;
  run.ordersLeft = 2;
  run.round = 1;
  run.stuckRounds = 0;
  run.wellsCollected = [];
  run.wells = [
    { x: size - 1, y: 0 },
    { x: 0, y: size - 1 },
    { x: size - 1, y: size - 1 },
  ];
  run.phase = "playing";
  run.message = `${WAVES[wave]} · 先看信号，再选路线。每轮两道命令。`;
  return run;
}

export function createRun() {
  return {
    version: 1,
    phase: "opening",
    chapter: 0,
    wave: 0,
    size: CHAPTERS[0].size,
    nodes: [],
    pilot: { x: 0, y: 0 },
    enemies: [],
    integrity: 5,
    maxIntegrity: 5,
    ward: 0,
    maxWard: 2,
    spark: 5,
    maxSpark: 6,
    seals: 5,
    maxSeals: 6,
    ordersLeft: 2,
    round: 1,
    insightUsed: false,
    loopBonusClaimed: false,
    stuckRounds: 0,
    wells: [],
    wellsCollected: [],
    upgrades: [],
    message: "月舟待命。沿同相星线行驶，翻转灯站可改变整片相邻路网。",
  };
}

export function startCampaign(run = createRun()) {
  if (run.phase !== "opening") return run;
  return loadWave(clone(run), 0, 0);
}

function shortestStep(run, start) {
  const center = centerOf(run.size);
  const goal = { x: center, y: center };
  const key = (p) => `${p.x},${p.y}`;
  const queue = [{ ...start, first: null }];
  const seen = new Set([key(start)]);
  for (let cursor = 0; cursor < queue.length; cursor += 1) {
    const current = queue[cursor];
    if (current.x === goal.x && current.y === goal.y) return current.first;
    for (const next of legalMoves(run, current)) {
      if (seen.has(key(next))) continue;
      seen.add(key(next));
      queue.push({ ...next, first: current.first ?? next });
    }
  }
  return null;
}

function endWave(run) {
  if (run.wave === 2 && run.chapter === CHAPTERS.length - 1) {
    run.phase = "won";
    run.message = `纸月航线闭合。灯城耐久 ${run.integrity}/${run.maxIntegrity}，共完成 12 场守灯交锋。`;
  } else if (run.wave === 2) {
    run.phase = "upgrade";
    run.message = `${CHAPTERS[run.chapter].title}的三场守灯交锋结束。选择一项改装，再驶入扩大的星图。`;
  } else {
    run.phase = "camp";
    run.message = `${WAVES[run.wave]}已平息。月火、调相符和灯城耐久都会带进下一波。`;
  }
}

function enemyTurn(run) {
  if (run.phase !== "playing") return;
  const updated = [];
  for (const enemy of run.enemies) {
    let current = { x: enemy.x, y: enemy.y };
    let arrived = false;
    const steps = enemy.kind === "boss" ? 1 : 1;
    for (let step = 0; step < steps; step += 1) {
      const next = shortestStep(run, current);
      if (!next) break;
      current = next;
      const center = centerOf(run.size);
      if (current.x === center && current.y === center) {
        arrived = true;
        if (run.ward > 0) {
          run.ward -= 1;
          run.message = `${enemy.name}撞上月灯护幕，护符抵消冲击。`;
        } else {
          run.integrity = Math.max(0, run.integrity - 1);
          run.message = `${enemy.name}穿过缺口抵达灯城，耐久 -1。`;
        }
        if (run.integrity <= 0) {
          run.phase = "lost";
          run.message = "灯城最后一盏灯熄灭。重开后优先修复环线，或留月火给近身敌影。";
        }
        break;
      }
    }
    if (run.phase === "lost") break;
    if (!arrived) updated.push({ ...enemy, ...current });
  }
  run.enemies = updated;
  if (run.phase === "playing" && run.enemies.length === 0) {
    endWave(run);
    return;
  }
  if (run.phase === "playing") {
    run.round += 1;
    run.ordersLeft = 2;
    const noRoute = legalMoves(run).length === 0 && run.seals <= 0;
    run.stuckRounds = noRoute ? run.stuckRounds + 1 : 0;
    if (run.stuckRounds >= 2) {
      run.phase = "lost";
      run.message = "月舟连续两轮没有可走星线，也无调相符重开航路。重试时先保留一枚符。";
    }
  }
}

function finishAction(run, message) {
  run.message = message;
  run.ordersLeft -= 1;
  if (run.enemies.length === 0) {
    endWave(run);
    return run;
  }
  if (run.ordersLeft <= 0) enemyTurn(run);
  return run;
}

export function movePilot(state, x, y) {
  if (state.phase !== "playing" || state.ordersLeft <= 0 || !activeEdge(state, state.pilot, { x, y })) return state;
  const run = clone(state);
  run.pilot = { x, y };
  const well = run.wells.find((item) => item.x === x && item.y === y && !run.wellsCollected.some((point) => point.x === x && point.y === y));
  let reward = "";
  if (well) {
    run.wellsCollected.push({ x, y });
    run.spark = Math.min(run.maxSpark, run.spark + 1);
    run.seals = Math.min(run.maxSeals, run.seals + 1);
    reward = "· 拾得月泉：月火与调相符各 +1";
  }
  return finishAction(run, `月舟驶到 ${x + 1} / ${y + 1}${reward}。`);
}

export function toggleNode(state, x, y) {
  if (state.phase !== "playing" || state.ordersLeft <= 0 || state.seals <= 0 || !inside(state.size, x, y)) return state;
  const run = clone(state);
  flipCross(run.nodes, run.size, x, y);
  run.seals -= 1;
  const loop = hasWardLoop(run);
  let suffix = "邻站相位翻转，路线与射线已重算。";
  if (loop && !run.loopBonusClaimed) {
    run.ward = Math.min(run.maxWard, run.ward + 1);
    run.loopBonusClaimed = true;
    suffix = "守灯闭环完成：灯城被隔离保护，并获得 1 层护幕。";
  }
  return finishAction(run, suffix);
}

export function previewShot(run, direction) {
  const vector = DIRECTIONS[direction];
  if (!vector) return { valid: false, reason: "direction", path: [], target: null };
  const path = [];
  let previous = run.pilot;
  for (let distance = 1; distance < run.size; distance += 1) {
    const point = { x: run.pilot.x + vector.x * distance, y: run.pilot.y + vector.y * distance };
    if (!inside(run.size, point.x, point.y)) break;
    if (!activeEdge(run, previous, point)) return { valid: false, reason: "closed-link", path, target: null };
    path.push(point);
    const enemy = run.enemies.find((item) => item.x === point.x && item.y === point.y);
    if (enemy) {
      if (!enemy.revealed) return { valid: false, reason: "unseen", path, target: null };
      if (run.spark <= 0) return { valid: false, reason: "no-spark", path, target: enemy };
      return { valid: true, reason: "hit", path, target: enemy };
    }
    previous = point;
  }
  return { valid: false, reason: "empty", path, target: null };
}

export function fire(state, direction) {
  if (state.phase !== "playing" || state.ordersLeft <= 0) return state;
  const preview = previewShot(state, direction);
  if (!preview.valid) return state;
  const run = clone(state);
  run.spark -= 1;
  const enemy = run.enemies.find((item) => item.id === preview.target.id);
  enemy.hp -= 1;
  let message;
  if (enemy.hp <= 0) {
    run.enemies = run.enemies.filter((item) => item.id !== enemy.id);
    message = `月针命中 ${enemy.name}，纸影散去。`;
  } else {
    message = `月针命中 ${enemy.name}。还需 ${enemy.hp} 次清除。`;
  }
  return finishAction(run, message);
}

export function insight(state) {
  if (state.phase !== "playing" || state.ordersLeft <= 0 || state.insightUsed) return state;
  const run = clone(state);
  run.insightUsed = true;
  run.enemies = run.enemies.map((enemy) => ({ ...enemy, revealed: true }));
  const sectors = [...new Set(run.enemies.map((enemy) => {
    const c = centerOf(run.size);
    const vertical = enemy.y < c ? "北" : enemy.y > c ? "南" : "中";
    const horizontal = enemy.x < c ? "西" : enemy.x > c ? "东" : "央";
    return vertical + horizontal;
  }))];
  return finishAction(run, `观星读出 ${sectors.join("、")} 象的来敌，现已显形；同一条亮线可用月针拦截。`);
}

export function castWard(state) {
  if (state.phase !== "playing" || state.ordersLeft <= 0 || state.seals <= 0 || state.ward >= state.maxWard) return state;
  const run = clone(state);
  run.seals -= 1;
  run.ward += 1;
  return finishAction(run, "把一枚调相符折成护灯纸幕，抵消下一次冲击。");
}

export function endTurn(state) {
  if (state.phase !== "playing" || state.ordersLeft <= 0) return state;
  const run = clone(state);
  run.ordersLeft = 0;
  enemyTurn(run);
  return run;
}

export function advanceWave(state) {
  if (state.phase !== "camp") return state;
  const run = clone(state);
  return loadWave(run, run.chapter, run.wave + 1);
}

export function chooseUpgrade(state, id) {
  if (state.phase !== "upgrade" || !UPGRADES.some((item) => item.id === id)) return state;
  const run = clone(state);
  run.upgrades.push(id);
  if (id === "heart") {
    run.maxIntegrity += 1;
    run.integrity = Math.min(run.maxIntegrity, run.integrity + 2);
  } else if (id === "spark") {
    run.maxSpark += 2;
    run.spark = run.maxSpark;
  } else {
    run.maxSeals += 2;
    run.seals = run.maxSeals;
  }
  return loadWave(run, run.chapter + 1, 0);
}

export function validateRun(value) {
  return Boolean(
    value && value.version === 1 &&
    ["opening", "playing", "camp", "upgrade", "won", "lost"].includes(value.phase) &&
    Number.isInteger(value.chapter) && value.chapter >= 0 && value.chapter < CHAPTERS.length &&
    Number.isInteger(value.wave) && value.wave >= 0 && value.wave < 3 &&
    Number.isInteger(value.size) && value.size === CHAPTERS[value.chapter].size &&
    Number.isInteger(value.integrity) && value.integrity >= 0 && value.integrity <= value.maxIntegrity &&
    Number.isInteger(value.ordersLeft) && value.ordersLeft >= 0 && value.ordersLeft <= 2 &&
    Array.isArray(value.nodes) && value.nodes.length === value.size * value.size && value.nodes.every((phase) => phase === 0 || phase === 1) &&
    value.pilot && inside(value.size, value.pilot.x, value.pilot.y) &&
    Array.isArray(value.enemies) && value.enemies.every((enemy) => inside(value.size, enemy.x, enemy.y) && enemy.hp > 0 && enemy.hp <= enemy.maxHp)
  );
}
