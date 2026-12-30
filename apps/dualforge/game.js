export const DIRECTIONS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export const STAGES = [
  {
    cols: 7,
    rows: 7,
    spawns: [{ x: 0, y: 3 }, { x: 1, y: 5 }],
    worker: { x: 3, y: 3, hp: 3 },
    exit: { x: 5, y: 2, width: 2, height: 3 },
    walls: [{ x: 2, y: 2 }, { x: 2, y: 4 }, { x: 4, y: 1 }, { x: 4, y: 5 }],
    vents: [{ x: 3, y: 2 }, { x: 3, y: 4 }],
    rails: [{ x: 2, y: 3, direction: "horizontal" }, { x: 4, y: 3, direction: "vertical" }],
    plate: { x: 2, y: 2, size: 3 },
    enemies: [
      { id: "anvil", x: 5, y: 2, polarity: "black", focus: "black", hp: 2, name: "黑甲挡路者" },
      { id: "hook", x: 5, y: 4, polarity: "white", focus: "white", hp: 2, name: "白甲巡炉员" },
      { id: "runner", x: 4, y: 3, polarity: "black", focus: "worker", hp: 2, name: "黑甲穿梭手" },
    ],
  },
  {
    cols: 9,
    rows: 7,
    spawns: [{ x: 0, y: 2 }, { x: 0, y: 4 }],
    worker: { x: 4, y: 3, hp: 3 },
    exit: { x: 7, y: 2, width: 2, height: 3 },
    walls: [{ x: 3, y: 2 }, { x: 3, y: 4 }, { x: 5, y: 2 }, { x: 5, y: 4 }],
    vents: [{ x: 4, y: 2 }, { x: 4, y: 4 }],
    rails: [{ x: 4, y: 1, direction: "horizontal" }, { x: 4, y: 5, direction: "horizontal" }],
    plate: { x: 3, y: 2, size: 3 },
    enemies: [
      { id: "anvil", x: 7, y: 1, polarity: "black", focus: "black", hp: 2, name: "黑甲挡路者" },
      { id: "hook", x: 7, y: 5, polarity: "white", focus: "white", hp: 2, name: "白甲巡炉员" },
      { id: "runner", x: 7, y: 3, polarity: "black", focus: "worker", hp: 2, name: "黑甲穿梭手" },
      { id: "breaker", x: 5, y: 1, polarity: "white", focus: "black", hp: 2, name: "白甲破门手" },
    ],
  },
  {
    cols: 9,
    rows: 9,
    spawns: [{ x: 0, y: 3 }, { x: 0, y: 5 }],
    worker: { x: 4, y: 4, hp: 3 },
    exit: { x: 7, y: 3, width: 2, height: 3 },
    walls: [{ x: 3, y: 3 }, { x: 3, y: 5 }, { x: 5, y: 3 }, { x: 5, y: 5 }],
    vents: [{ x: 4, y: 3 }, { x: 4, y: 5 }],
    rails: [{ x: 3, y: 4, direction: "vertical" }, { x: 5, y: 4, direction: "vertical" }],
    plate: { x: 3, y: 3, size: 3 },
    enemies: [
      { id: "anvil", x: 7, y: 1, polarity: "black", focus: "black", hp: 2, name: "黑甲挡路者" },
      { id: "hook", x: 7, y: 7, polarity: "white", focus: "white", hp: 2, name: "白甲巡炉员" },
      { id: "runner", x: 6, y: 2, polarity: "black", focus: "worker", hp: 2, name: "黑甲穿梭手" },
      { id: "breaker", x: 6, y: 6, polarity: "white", focus: "black", hp: 3, name: "白甲破门手" },
    ],
  },
];

const copy = (value) => JSON.parse(JSON.stringify(value));
const pointKey = ({ x, y }) => `${x},${y}`;
const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

function stageData(index) {
  const data = copy(STAGES[index]);
  data.enemies = data.enemies.map((enemy) => ({ ...enemy, maxHp: enemy.hp, intent: null, cooldown: 0 }));
  return data;
}

export function createRun() {
  const layout = stageData(0);
  return {
    status: "ready",
    stage: 0,
    cols: layout.cols,
    rows: layout.rows,
    units: [
      { id: "black", name: "黑手", polarity: "black", x: layout.spawns[0].x, y: layout.spawns[0].y, hp: 3, maxHp: 3, facing: "right" },
      { id: "white", name: "白手", polarity: "white", x: layout.spawns[1].x, y: layout.spawns[1].y, hp: 3, maxHp: 3, facing: "right" },
    ],
    active: 0,
    worker: { ...layout.worker, rescued: false, carrierId: null },
    exit: layout.exit,
    walls: layout.walls,
    vents: layout.vents,
    rails: layout.rails,
    plate: layout.plate,
    enemies: layout.enemies,
    rotor: 2,
    rotorBonus: 0,
    guard: null,
    turn: 0,
    event: "黑锤与白刃的护甲纹样不同。先看敌群的预告，再决定从哪条线靠近。",
    history: [],
  };
}

export function start(run) {
  if (run.status !== "ready") return false;
  run.status = "playing";
  run.event = "敌人已看见你们。炉工还在中线，先破甲或先旋炉台由你决定。";
  return true;
}

export function switchUnit(run) {
  if (run.status !== "playing") return false;
  run.active = 1 - run.active;
  run.event = `${unit(run).name}接过指挥。切人不推进敌方动作。`;
  return true;
}

export function unit(run, index = run.active) {
  return run.units[index];
}

export function workerPosition(run) {
  if (!run.worker.rescued) return { x: run.worker.x, y: run.worker.y };
  const carrier = run.units.find((member) => member.id === run.worker.carrierId);
  return carrier ? { x: carrier.x, y: carrier.y } : { x: run.worker.x, y: run.worker.y };
}

export function isExit(run, member) {
  return member.x >= run.exit.x && member.x < run.exit.x + run.exit.width &&
    member.y >= run.exit.y && member.y < run.exit.y + run.exit.height;
}

export function canEscape(run) {
  return run.enemies.length === 0 && run.worker.rescued && run.units.every((member) => member.hp > 0 && isExit(run, member));
}

export function rotatePoint(point, plate, direction) {
  const dx = point.x - plate.x, dy = point.y - plate.y;
  if (direction === "clockwise") return { x: plate.x + plate.size - 1 - dy, y: plate.y + dx };
  if (direction === "counterclockwise") return { x: plate.x + dy, y: plate.y + plate.size - 1 - dx };
  return { ...point };
}

function hasFeature(list, x, y) {
  return list.some((item) => item.x === x && item.y === y);
}

function pointOccupied(run, x, y) {
  return run.units.some((member) => member.x === x && member.y === y) ||
    run.enemies.some((enemy) => enemy.x === x && enemy.y === y) ||
    (!run.worker.rescued && run.worker.x === x && run.worker.y === y);
}

function rotateFeatures(list, plate, direction) {
  return list.map((item) => {
    const inside = item.x >= plate.x && item.x < plate.x + plate.size && item.y >= plate.y && item.y < plate.y + plate.size;
    if (!inside) return { ...item };
    return { ...item, ...rotatePoint(item, plate, direction) };
  });
}

export function rotatePlate(run, direction) {
  if (run.status !== "playing" || !["clockwise", "counterclockwise"].includes(direction) || run.rotor < 1) return false;
  const nextWalls = rotateFeatures(run.walls, run.plate, direction);
  const nextVents = rotateFeatures(run.vents, run.plate, direction);
  const occupied = [...run.units, ...run.enemies, ...(run.worker.rescued ? [] : [run.worker])];
  if (occupied.some((entity) => hasFeature(nextWalls, entity.x, entity.y) || hasFeature(nextVents, entity.x, entity.y))) return false;
  run.walls = nextWalls;
  run.vents = nextVents;
  run.rails = rotateFeatures(run.rails, run.plate, direction);
  run.rotor -= 1;
  run.event = `炉台${direction === "clockwise" ? "顺" : "逆"}转；墙与热口位置已经置换，炉压还剩 ${run.rotor} 格。`;
  advance(run);
  return true;
}

export function previewMove(run, direction) {
  const delta = DIRECTIONS[direction];
  if (!delta) return { valid: false, blocked: true, hazard: false };
  const member = unit(run);
  const x = member.x + delta.x, y = member.y + delta.y;
  const blocked = x < 0 || x >= run.cols || y < 0 || y >= run.rows ||
    hasFeature(run.walls, x, y) || pointOccupied(run, x, y);
  return { x, y, valid: !blocked && !hasFeature(run.vents, x, y), blocked, hazard: !blocked && hasFeature(run.vents, x, y) };
}

function findEnemy(run, x, y) {
  return run.enemies.find((enemy) => enemy.x === x && enemy.y === y);
}

export function move(run, direction) {
  if (run.status !== "playing" || !DIRECTIONS[direction]) return false;
  const member = unit(run), delta = DIRECTIONS[direction];
  member.facing = direction;
  const preview = previewMove(run, direction);
  const { x, y } = preview;
  if (preview.blocked) {
    run.event = "通路被墙、队员或炉工挡住；没有消耗行动。";
    return false;
  }
  if (preview.hazard) {
    run.status = "lost";
    run.event = "热口在落点清楚闪烁；队员踏入后本次出勤失败。";
    return true;
  }
  member.x = x; member.y = y;
  run.event = `${member.name}步进到 ${x + 1} 号列、${y + 1} 号行。`;
  if (run.worker.rescued && run.worker.carrierId === member.id) {
    run.worker.x = x; run.worker.y = y;
  }
  advance(run);
  return true;
}

export function strike(run) {
  if (run.status !== "playing") return false;
  const member = unit(run), delta = DIRECTIONS[member.facing];
  const enemy = findEnemy(run, member.x + delta.x, member.y + delta.y);
  if (!enemy) {
    run.event = "前方一格没有守卫；攻击没有耗时。";
    return false;
  }
  const damage = member.polarity === enemy.polarity ? 2 : 1;
  enemy.hp -= damage;
  if (enemy.hp <= 0) {
    run.enemies = run.enemies.filter((candidate) => candidate.id !== enemy.id);
    run.event = `${member.name}破开${enemy.polarity === "black" ? "黑" : "白"}甲，${enemy.name}倒地。`;
  } else {
    run.event = `${member.name}击中${enemy.name}，外甲还剩 ${enemy.hp}。`;
  }
  advance(run);
  return true;
}

export function rescue(run) {
  if (run.status !== "playing" || run.worker.rescued || manhattan(unit(run), run.worker) !== 1) return false;
  run.worker.rescued = true;
  run.worker.carrierId = unit(run).id;
  run.worker.x = unit(run).x;
  run.worker.y = unit(run).y;
  run.event = `${unit(run).name}接起炉工。敌群现在会追向护送队员。`;
  advance(run);
  return true;
}

export function guard(run) {
  if (run.status !== "playing") return false;
  const member = unit(run);
  const worker = workerPosition(run);
  if (manhattan(member, worker) <= 1) {
    run.guard = { type: "worker", id: "worker" };
    run.event = `${member.name}护在炉工身前，可挡住本轮指向炉工的攻击。`;
  } else {
    run.guard = { type: "unit", id: member.id };
    run.event = `${member.name}立起护架，可挡住本轮指向自己的攻击。`;
  }
  advance(run);
  return true;
}

function targetFor(run, enemy) {
  if (enemy.focus === "worker") {
    if (!run.worker.rescued) return { type: "worker", id: "worker", ...workerPosition(run) };
    const carrier = run.units.find((member) => member.id === run.worker.carrierId);
    if (carrier) return { type: "unit", id: carrier.id, x: carrier.x, y: carrier.y };
  }
  if (enemy.focus === "black" || enemy.focus === "white") {
    const focused = run.units.find((member) => member.id === enemy.focus);
    if (focused) return { type: "unit", id: focused.id, x: focused.x, y: focused.y };
  }
  const candidates = run.units.filter((member) => member.hp > 0)
    .sort((a, b) => manhattan(enemy, a) - manhattan(enemy, b) || a.id.localeCompare(b.id));
  const chosen = candidates[0];
  return chosen ? { type: "unit", id: chosen.id, x: chosen.x, y: chosen.y } : null;
}

function passable(run, x, y, enemy) {
  return x >= 0 && x < run.cols && y >= 0 && y < run.rows &&
    !hasFeature(run.walls, x, y) && !hasFeature(run.vents, x, y) &&
    !run.enemies.some((other) => other !== enemy && other.x === x && other.y === y) &&
    !run.units.some((member) => member.x === x && member.y === y && member.id !== enemy.intent?.id);
}

function approachStep(run, enemy, target) {
  const goals = [
    { x: target.x + 1, y: target.y }, { x: target.x - 1, y: target.y },
    { x: target.x, y: target.y + 1 }, { x: target.x, y: target.y - 1 },
  ].filter((cell) => cell.x >= 0 && cell.x < run.cols && cell.y >= 0 && cell.y < run.rows &&
    !hasFeature(run.walls, cell.x, cell.y) && !hasFeature(run.vents, cell.x, cell.y));
  const queue = [{ x: enemy.x, y: enemy.y, path: [] }];
  const seen = new Set([pointKey(enemy)]);
  while (queue.length) {
    const current = queue.shift();
    if (goals.some((goal) => goal.x === current.x && goal.y === current.y)) return current.path[0] || null;
    for (const delta of Object.values(DIRECTIONS)) {
      const next = { x: current.x + delta.x, y: current.y + delta.y };
      const key = pointKey(next);
      if (seen.has(key) || !passable(run, next.x, next.y, enemy)) continue;
      seen.add(key);
      queue.push({ ...next, path: [...current.path, next] });
    }
  }
  return null;
}

function resolveIntent(run, enemy) {
  if (!enemy.intent) return false;
  const intent = enemy.intent;
  let guarded = false;
  const target = intent.type === "worker"
    ? workerPosition(run)
    : run.units.find((member) => member.id === intent.id);
  if (target && target.x === intent.x && target.y === intent.y) {
    const protectingCarrier = run.guard?.type === "worker" && run.worker.rescued && run.worker.carrierId === intent.id;
    if ((run.guard?.type === intent.type && run.guard.id === intent.id) || protectingCarrier) {
      run.event = `${enemy.name}的攻击撞上护架；炉工或队员无伤。`;
      guarded = true;
    } else if (intent.type === "worker") {
      run.worker.hp -= 1;
      run.event = `${enemy.name}击中炉工，炉工生命降到 ${run.worker.hp}。`;
    } else {
      target.hp -= 1;
      run.event = `${enemy.name}击中${target.name}，护甲降到 ${target.hp}。`;
    }
  }
  enemy.intent = null;
  enemy.cooldown = 1;
  return guarded;
}

function setIntentOrStep(run, enemy) {
  if (enemy.cooldown > 0) {
    enemy.cooldown -= 1;
    return;
  }
  const target = targetFor(run, enemy);
  if (!target) return;
  if (manhattan(enemy, target) === 1) {
    enemy.intent = { type: target.type, id: target.id, x: target.x, y: target.y };
    return;
  }
  const next = approachStep(run, enemy, target);
  if (next) { enemy.x = next.x; enemy.y = next.y; }
  if (manhattan(enemy, target) === 1) enemy.intent = { type: target.type, id: target.id, x: target.x, y: target.y };
}

function enemyBeat(run) {
  let guardSpent = false;
  for (const enemy of [...run.enemies]) guardSpent = resolveIntent(run, enemy) || guardSpent;
  if (guardSpent) run.guard = null;
  if (run.worker.hp <= 0 || run.units.some((member) => member.hp <= 0)) {
    run.status = "lost";
    run.event = run.worker.hp <= 0 ? "炉工被击倒；这次护送失败。" : "队员护甲耗尽；小队无法撤离。";
    return;
  }
  for (const enemy of run.enemies) setIntentOrStep(run, enemy);
}

function checkOutcome(run) {
  if (run.status !== "playing") return;
  if (run.enemies.length === 0 && run.worker.rescued && run.units.every((member) => isExit(run, member))) {
    run.status = run.stage === STAGES.length - 1 ? "won" : "intermission";
    run.event = run.status === "won" ? "三次出勤完成；两名队员和炉工都抵达撤离线。" : "厂区外墙守住了。下一次出勤会扩张一圈。";
  }
}

function advance(run) {
  run.turn += 1;
  enemyBeat(run);
  checkOutcome(run);
  run.history.push({ turn: run.turn, event: run.event });
  if (run.history.length > 12) run.history.shift();
}

export function chooseUpgrade(run, choice) {
  if (run.status !== "intermission" || !["rotor", "armor"].includes(choice)) return false;
  if (choice === "rotor") run.rotorBonus = Math.min(3, run.rotorBonus + 1);
  else for (const member of run.units) member.hp = Math.min(member.maxHp, member.hp + 1);
  run.stage += 1;
  const layout = stageData(run.stage);
  run.cols = layout.cols; run.rows = layout.rows;
  run.units.forEach((member, index) => {
    member.x = layout.spawns[index].x; member.y = layout.spawns[index].y;
    member.facing = "right";
  });
  run.worker = { ...layout.worker, rescued: false, carrierId: null };
  run.exit = layout.exit;
  run.walls = layout.walls; run.vents = layout.vents; run.rails = layout.rails;
  run.plate = layout.plate; run.enemies = layout.enemies;
  run.rotor = 2 + run.rotorBonus;
  run.guard = null;
  run.status = "playing";
  run.event = `${run.cols}×${run.rows} 的新厂区展开；检查炉台与黑白外甲。`;
  return true;
}

export function restart(run) {
  const fresh = createRun();
  for (const key of Object.keys(run)) delete run[key];
  Object.assign(run, fresh);
  return run;
}

export function togglePause(run) {
  if (run.status === "playing") run.status = "paused";
  else if (run.status === "paused") run.status = "playing";
  else return false;
  return true;
}

export function safeLoad(raw) {
  try {
    const data = JSON.parse(raw);
    if (!data || data.version !== 1 || !["playing", "paused", "intermission"].includes(data.status) ||
        !Number.isInteger(data.stage) || data.stage < 0 || data.stage >= STAGES.length ||
        !Array.isArray(data.units) || data.units.length !== 2 ||
        data.units.some((member) => !Number.isInteger(member.hp) || member.hp < 1 || member.hp > 3) ||
        !Array.isArray(data.enemies) || data.enemies.some((enemy) => !Number.isInteger(enemy.hp) || enemy.hp < 1 || enemy.hp > enemy.maxHp)) return null;
    return data;
  } catch { return null; }
}

export function serializable(run) {
  return JSON.stringify({ ...run, version: 1 });
}
