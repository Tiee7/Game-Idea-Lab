export const DIRECTIONS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export const STAGES = [
  {
    cols: 7, rows: 7, budget: 4, linkSupply: 2,
    start: { x: 3, y: 3 }, beacon: { x: 1, y: 3 },
    islands: [[1, 3], [2, 3], [3, 3], [5, 3], [6, 3], [3, 1], [3, 2], [4, 1], [5, 1], [6, 1]],
    enemies: [
      { id: "gale-raider", name: "疾风劫掠艇", polarity: "black", hp: 2, route: [[6, 3], [5, 3], [4, 3], [3, 3], [2, 3], [1, 3]] },
      { id: "white-wisp", name: "白帆掠影", polarity: "white", hp: 2, route: [[6, 1], [5, 1], [4, 1], [3, 1], [3, 2], [3, 3], [2, 3], [1, 3]] },
    ],
  },
  {
    cols: 9, rows: 7, budget: 11, linkSupply: 2,
    start: { x: 3, y: 3 }, beacon: { x: 1, y: 3 },
    islands: [
      [1, 3], [2, 3], [3, 3], [5, 3], [6, 3], [7, 3], [8, 3],
      [3, 1], [4, 1], [5, 1], [6, 1], [7, 1], [8, 1], [3, 2], [5, 2],
    ],
    enemies: [
      { id: "gale-raider", name: "疾风劫掠艇", polarity: "black", hp: 2, route: [[8, 3], [7, 3], [6, 3], [5, 3], [4, 3], [3, 3], [2, 3], [1, 3]] },
      { id: "white-wisp", name: "白帆掠影", polarity: "white", hp: 2, route: [[8, 1], [7, 1], [6, 1], [5, 1], [4, 1], [3, 1], [3, 2], [3, 3], [2, 3], [1, 3]] },
    ],
  },
  {
    cols: 9, rows: 9, budget: 14, linkSupply: 2,
    start: { x: 3, y: 4 }, beacon: { x: 1, y: 4 },
    islands: [
      [1, 4], [2, 4], [3, 4], [5, 4], [6, 4], [7, 4], [8, 4],
      [3, 1], [4, 1], [5, 1], [6, 1], [7, 1], [8, 1], [3, 2], [5, 2], [3, 3], [5, 3],
      [3, 5], [5, 5], [3, 6], [5, 6], [3, 7], [4, 7], [5, 7], [6, 7], [7, 7], [8, 7],
    ],
    enemies: [
      { id: "gale-raider", name: "疾风劫掠艇", polarity: "black", hp: 2, route: [[8, 4], [7, 4], [6, 4], [5, 4], [4, 4], [3, 4], [2, 4], [1, 4]] },
      { id: "white-wisp", name: "白帆掠影", polarity: "white", hp: 2, route: [[8, 1], [7, 1], [6, 1], [5, 1], [4, 1], [3, 1], [3, 2], [3, 3], [3, 4], [2, 4], [1, 4]] },
      { id: "undertow", name: "逆潮劫掠艇", polarity: "black", hp: 3, route: [[8, 7], [7, 7], [6, 7], [5, 7], [4, 7], [3, 7], [3, 6], [3, 5], [3, 4], [2, 4], [1, 4]] },
    ],
  },
];

const clone = (value) => JSON.parse(JSON.stringify(value));
const pointKey = ({ x, y }) => x + "," + y;
const linkKey = (a, b) => [pointKey(a), pointKey(b)].sort().join("|");
const same = (a, b) => Boolean(a && b && a.x === b.x && a.y === b.y);

function stageData(index) {
  const stage = clone(STAGES[index]);
  stage.islands = stage.islands.map(([x, y]) => ({ x, y }));
  stage.enemies = stage.enemies.map((enemy) => ({
    ...enemy,
    maxHp: enemy.hp,
    route: enemy.route.map(([x, y]) => ({ x, y })),
    routeIndex: 0,
    x: enemy.route[0][0],
    y: enemy.route[0][1],
  }));
  return stage;
}

function beginStage(run, index) {
  const stage = stageData(index);
  run.stage = index;
  run.cols = stage.cols;
  run.rows = stage.rows;
  run.budget = stage.budget;
  run.linkSupply = stage.linkSupply + run.linkBonus;
  run.pilot = { ...stage.start, polarity: run.pilot?.polarity || "black", facing: "right" };
  run.beacon = { ...stage.beacon, hp: run.beacon?.hp ?? 4, maxHp: 4, ward: 0 };
  run.islands = stage.islands;
  run.links = [];
  run.enemies = stage.enemies;
  run.turn = 0;
  run.event = "第 " + (index + 1) + " 波开始。先看敌船航路，再选截击位置。";
  run.status = "playing";
}

export function createRun() {
  const run = {
    status: "ready", stage: 0, cols: 7, rows: 7,
    pilot: { x: 2, y: 3, polarity: "black", facing: "right" },
    beacon: { x: 1, y: 3, hp: 4, maxHp: 4, ward: 0 },
    islands: [], links: [], linkSupply: 0, linkBonus: 0, budget: 8, turn: 0,
    enemies: [], history: [], event: "灯塔外的浮岛断开了。铺链、截击与守护都会推进敌船。",
  };
  beginStage(run, 0);
  run.status = "ready";
  return run;
}

export function start(run) {
  if (run.status !== "ready") return false;
  run.status = "playing";
  run.event = "第一艘劫掠艇已进入航路；每个有效行动都会让它向灯塔前进。";
  return true;
}

export function isIsland(run, point) {
  return run.islands.some((island) => same(island, point));
}

export function isLinked(run, a, b) {
  return run.links.includes(linkKey(a, b));
}

function nextIsland(run, from, direction) {
  const delta = DIRECTIONS[direction];
  const adjacent = { x: from.x + delta.x, y: from.y + delta.y };
  if (isIsland(run, adjacent)) return adjacent;
  const far = { x: from.x + delta.x * 2, y: from.y + delta.y * 2 };
  return isIsland(run, far) && isLinked(run, from, far) ? far : null;
}

export function previewMove(run, direction) {
  if (!DIRECTIONS[direction]) return { valid: false, blocked: true, x: run.pilot.x, y: run.pilot.y, hops: 0 };
  let point = { x: run.pilot.x, y: run.pilot.y };
  let hops = 0;
  for (; hops < 2; hops += 1) {
    const next = nextIsland(run, point, direction);
    if (!next) break;
    point = next;
  }
  return { valid: hops > 0, blocked: hops === 0, x: point.x, y: point.y, hops };
}

export function previewLink(run, direction = run.pilot.facing) {
  const delta = DIRECTIONS[direction];
  if (!delta || run.linkSupply <= 0) return null;
  const from = { x: run.pilot.x, y: run.pilot.y };
  const water = { x: from.x + delta.x, y: from.y + delta.y };
  const to = { x: from.x + delta.x * 2, y: from.y + delta.y * 2 };
  if (!isIsland(run, from) || isIsland(run, water) || !isIsland(run, to) || isLinked(run, from, to)) return null;
  return { from, to, water };
}

function attackTarget(run) {
  const { x, y, facing } = run.pilot;
  const delta = DIRECTIONS[facing];
  return run.enemies.find((enemy) => {
    const distance = Math.abs(enemy.x - x) + Math.abs(enemy.y - y);
    if (distance <= 1) return true;
    if (enemy.x !== x + delta.x * distance || enemy.y !== y + delta.y * distance || distance > 2) return false;
    const middle = { x: x + delta.x, y: y + delta.y };
    return isIsland(run, middle) || isLinked(run, run.pilot, enemy);
  });
}

export function previewAttack(run) {
  const enemy = attackTarget(run);
  return enemy ? { id: enemy.id, damage: enemy.polarity === run.pilot.polarity ? 2 : 1 } : null;
}

function nextEnemyPoint(enemy) {
  return enemy.route[enemy.routeIndex + 1] || null;
}

export function canGuard(run) {
  if (run.beacon.ward > 0) return false;
  return run.enemies.some((enemy) => same(nextEnemyPoint(enemy), run.beacon));
}

function canTakeAction(run) {
  if (Object.keys(DIRECTIONS).some((direction) => previewMove(run, direction).valid)) return true;
  if (Object.keys(DIRECTIONS).some((direction) => previewLink(run, direction))) return true;
  if (attackTarget(run)) return true;
  return canGuard(run);
}

function finishOrFail(run) {
  if (run.beacon.hp <= 0) {
    run.status = "lost";
    run.event = "灯火熄灭；这一波没有守住群岛灯塔。";
    return;
  }
  if (run.enemies.length === 0) {
    run.status = run.stage === STAGES.length - 1 ? "won" : "intermission";
    run.event = run.status === "won" ? "三波劫掠者全部退散，灯塔仍照亮群岛。" : "本波守住了。选择下一波携带更多风链或修复灯塔。";
    return;
  }
  if (run.budget <= 0) {
    run.status = "lost";
    run.event = "本波航令用尽，仍有劫掠者留在航线上。";
    return;
  }
  if (!canTakeAction(run)) {
    run.status = "lost";
    run.event = "风帆艇搁浅；当前没有可走岛面、可放风链或可攻击目标。";
  }
}

function moveEnemies(run) {
  const survivors = [];
  const impacts = [];
  for (const enemy of run.enemies) {
    const next = nextEnemyPoint(enemy);
    if (!next) continue;
    if (same(next, run.beacon)) {
      if (run.beacon.ward > 0) {
        run.beacon.ward -= 1;
        impacts.push(enemy.name + "撞上风障");
      } else {
        run.beacon.hp -= 1;
        impacts.push(enemy.name + "撞击灯塔（灯火 " + run.beacon.hp + "/" + run.beacon.maxHp + "）");
      }
      continue;
    }
    enemy.routeIndex += 1;
    enemy.x = next.x;
    enemy.y = next.y;
    survivors.push(enemy);
  }
  run.enemies = survivors;
  return impacts;
}

function advance(run) {
  run.turn += 1;
  run.budget -= 1;
  const impacts = moveEnemies(run);
  if (impacts.length) run.event += " · " + impacts.join("、");
  finishOrFail(run);
  run.history.push({ turn: run.turn, event: run.event });
  if (run.history.length > 10) run.history.shift();
}

export function move(run, direction) {
  if (run.status !== "playing" || !DIRECTIONS[direction]) return false;
  const preview = previewMove(run, direction);
  if (!preview.valid) {
    run.event = "前方断岛；这次输入不耗航令。先在可连接的锚点放置风链。";
    return false;
  }
  run.pilot.facing = direction;
  run.pilot.x = preview.x;
  run.pilot.y = preview.y;
  const compass = { left: "西", right: "东", up: "北", down: "南" }[direction];
  run.event = "风帆艇向" + compass + "滑行 " + preview.hops + " 段，停在第 " + (preview.x + 1) + " 列、第 " + (preview.y + 1) + " 行。";
  advance(run);
  return true;
}

export function placeLink(run, direction = run.pilot.facing) {
  if (run.status !== "playing") return false;
  const link = previewLink(run, direction);
  if (!link) {
    run.event = run.linkSupply <= 0 ? "本波风链已用完。" : "正前方没有符合距离的断岛锚点；放链不耗航令。";
    return false;
  }
  run.links.push(linkKey(link.from, link.to));
  run.linkSupply -= 1;
  run.event = "风链接通两座浮岛；本波剩余 " + run.linkSupply + " 段。";
  advance(run);
  return true;
}

export function strike(run) {
  if (run.status !== "playing") return false;
  const enemy = attackTarget(run);
  if (!enemy) {
    run.event = "艇首方向两格内没有可命中的劫掠艇。";
    return false;
  }
  const damage = enemy.polarity === run.pilot.polarity ? 2 : 1;
  enemy.hp -= damage;
  run.event = enemy.hp <= 0
    ? (run.pilot.polarity === "black" ? "黑帆" : "白帆") + "击退" + enemy.name + "。"
    : "命中" + enemy.name + "，护甲还剩 " + enemy.hp + " 格。";
  if (enemy.hp <= 0) run.enemies = run.enemies.filter((candidate) => candidate !== enemy);
  advance(run);
  return true;
}

export function switchPolarity(run) {
  if (run.status !== "playing") return false;
  run.pilot.polarity = run.pilot.polarity === "black" ? "white" : "black";
  run.event = "风帆切换为" + (run.pilot.polarity === "black" ? "黑" : "白") + "极；这次切换不耗航令。";
  return true;
}

export function guard(run) {
  if (run.status !== "playing" || !canGuard(run)) return false;
  run.beacon.ward = 1;
  run.event = "灯塔风障已升起；下一名抵达的劫掠艇会被挡开。";
  advance(run);
  return true;
}

export function chooseUpgrade(run, choice) {
  if (run.status !== "intermission" || !["chain", "repair"].includes(choice)) return false;
  if (choice === "chain") run.linkBonus = Math.min(4, run.linkBonus + 1);
  else run.beacon.hp = Math.min(run.beacon.maxHp, run.beacon.hp + 1);
  beginStage(run, run.stage + 1);
  return true;
}

export function togglePause(run) {
  if (run.status === "playing") run.status = "paused";
  else if (run.status === "paused") run.status = "playing";
  else return false;
  return true;
}

export function restart(run) {
  const fresh = createRun();
  for (const key of Object.keys(run)) delete run[key];
  Object.assign(run, fresh);
  return run;
}

export function safeLoad(raw) {
  try {
    const data = JSON.parse(raw);
    if (!data || data.version !== 1 || !["playing", "paused", "intermission"].includes(data.status) ||
        !Number.isInteger(data.stage) || data.stage < 0 || data.stage >= STAGES.length ||
        !Number.isInteger(data.budget) || data.budget < 0 || data.budget > 20 ||
        !Number.isInteger(data.linkSupply) || data.linkSupply < 0 || data.linkSupply > 8 ||
        !data.pilot || !["black", "white"].includes(data.pilot.polarity) ||
        !Number.isInteger(data.pilot.x) || data.pilot.x < 0 || data.pilot.x >= data.cols ||
        !Number.isInteger(data.pilot.y) || data.pilot.y < 0 || data.pilot.y >= data.rows ||
        !data.beacon || !Number.isInteger(data.beacon.hp) || data.beacon.hp < 1 || data.beacon.hp > data.beacon.maxHp ||
        !Array.isArray(data.islands) || !Array.isArray(data.links) || !Array.isArray(data.enemies) ||
        !data.islands.some((island) => same(island, data.pilot)) ||
        data.enemies.some((enemy) => !["black", "white"].includes(enemy.polarity) ||
          !Number.isInteger(enemy.hp) || enemy.hp < 1 || enemy.hp > enemy.maxHp ||
          !Array.isArray(enemy.route) || !Number.isInteger(enemy.routeIndex) ||
          enemy.routeIndex < 0 || enemy.routeIndex >= enemy.route.length ||
          !Number.isInteger(enemy.x) || enemy.x < 0 || enemy.x >= data.cols ||
          !Number.isInteger(enemy.y) || enemy.y < 0 || enemy.y >= data.rows)) return null;
    return data;
  } catch {
    return null;
  }
}

export function serializable(run) {
  const { previewMove: _previewMove, ...state } = run;
  return JSON.stringify({ ...state, version: 1 });
}
