// Static, deterministic rules for Silent Works. Coordinates are [x, y].
export const ACTIONS_PER_SHIFT = 3;
export const ALERT_LIMIT = 5;

const rawStages = [
  {
    name: "冷轧前室", size: [9, 7], start: [1, 3], exit: [8, 3], bench: [7, 3],
    walls: [[3,1],[3,2],[3,4],[3,5],[5,1],[5,5]],
    shadows: [[1,5],[7,1],[8,5]],
    panels: [{id:"A", x:4, y:3, axis:"x", min:2, max:6}],
    parts: [[2,1],[6,1],[6,5]],
    patrols: [[[6,2],[7,2],[7,3],[7,4],[6,4],[5,4],[5,3],[5,2]]],
  },
  {
    name: "铆接廊桥", size: [10, 8], start: [1, 6], exit: [9, 4], bench: [8, 4],
    walls: [[4,1],[4,2],[4,3],[4,5],[4,6]],
    shadows: [[1,2],[5,4],[8,7]],
    panels: [{id:"B", x:5, y:3, axis:"x", min:2, max:8},{id:"C", x:7, y:4, axis:"y", min:1, max:6}],
    parts: [[2,2],[7,1],[8,6]],
    patrols: [
      [[5,1],[6,1],[7,1],[8,1],[8,2],[8,3],[7,3],[6,3],[5,3],[5,2]],
      [[8,5],[8,6],[7,6],[6,6],[5,6],[5,5],[5,4],[6,4],[7,4],[8,4]],
    ],
  },
  {
    name: "涂层车间", size: [11, 8], start: [1, 4], exit: [10, 4], bench: [9, 4],
    walls: [[3,1],[3,2],[3,3],[3,5],[3,6],[7,1],[7,2],[7,5],[7,6]],
    shadows: [[1,1],[5,7],[9,1]],
    panels: [{id:"D", x:5, y:2, axis:"y", min:1, max:6},{id:"E", x:8, y:4, axis:"x", min:5, max:9}],
    parts: [[2,1],[8,1],[8,6]],
    patrols: [
      [[4,1],[5,1],[6,1],[6,2],[6,3],[6,4],[6,5],[5,5],[4,5],[4,4],[4,3],[4,2]],
      [[8,2],[9,2],[9,3],[9,4],[9,5],[8,5],[8,4],[8,3]],
    ],
  },
  {
    name: "主炉封存区", size: [12, 9], start: [1, 7], exit: [11, 5], bench: [10, 5],
    walls: [[4,1],[4,2],[4,3],[4,5],[4,6],[4,7],[7,2],[7,3],[7,5],[7,6],[7,7],[9,4],[10,4]],
    shadows: [[1,1],[5,8],[8,8],[10,1]],
    panels: [{id:"F", x:5, y:4, axis:"x", min:2, max:9},{id:"G", x:8, y:3, axis:"y", min:1, max:7},{id:"H", x:6, y:6, axis:"x", min:5, max:10}],
    parts: [[2,2],[9,2],[9,7]],
    patrols: [
      [[5,1],[6,1],[7,1],[8,1],[9,1],[10,1],[10,2],[10,3],[11,3],[11,4],[11,5],[11,6],[10,6],[9,6],[8,6],[8,5],[8,4],[8,3],[8,2],[8,1],[7,1],[6,1]],
      [[5,7],[6,7],[6,6],[6,5],[6,4],[6,3],[5,3],[5,4],[5,5],[5,6]],
    ],
  },
];

export const STAGES = rawStages.map((stage, index) => ({
  ...stage,
  index,
  width: stage.size[0],
  height: stage.size[1],
  parts: stage.parts.map(([x, y], order) => ({x, y, order, id: order + 1})),
  patrols: stage.patrols.map((route, i) => ({id: i + 1, route})),
}));

const clone = (value) => structuredClone(value);
const key = (x, y) => `${x},${y}`;
const same = (a, b) => a[0] === b[0] && a[1] === b[1];
const manhattan = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);

function stageState(index) {
  const stage = clone(STAGES[index]);
  return {
    ...stage,
    player: [...stage.start],
    partsFound: 0,
    assembled: false,
    guards: stage.patrols.map((p) => ({id: p.id, route: p.route, step: 0, position: [...p.route[0]]})),
    panelPositions: Object.fromEntries(stage.panels.map((p) => [p.id, [p.x, p.y]])),
  };
}

export function create() {
  return {
    phase: "ready", stageIndex: 0, stage: stageState(0), shift: 1, actions: 0,
    alert: 0, alertLimit: ALERT_LIMIT, cargo: 3, cargoMax: 3, beacons: 2,
    upgrades: [], selectedPanel: null, selectedPart: null, hidden: false, decoy: null,
    message: "读巡逻箭头和扇形视线，按顺序取零件；隔音幕只挡视线，不挡通行。",
    log: ["交班简报已接收。巡逻路径公开，拿齐 01 → 02 → 03 后装配并撤离。"],
    score: 0, pausedFrom: null,
  };
}

export function start(s) {
  if (s.phase !== "ready") return false;
  s.phase = "live";
  s.message = "开始本班。每班 3 条命令，交班时巡逻按预告路线推进。";
  log(s, s.message);
  return true;
}

function log(s, message) {
  s.log.unshift(message);
  if (s.log.length > 4) s.log.length = 4;
}

function live(s) {
  return s.phase === "live";
}

function blocked(s, x, y) {
  return x < 0 || y < 0 || x >= s.stage.width || y >= s.stage.height ||
    s.stage.walls.some(([wx, wy]) => wx === x && wy === y);
}

function spend(s, message) {
  s.actions++;
  s.message = message;
  log(s, message);
  if (s.actions >= ACTIONS_PER_SHIFT) resolveShift(s);
}

function direction(guard) {
  const here = guard.position;
  const next = guard.route[(guard.step + 1) % guard.route.length];
  return [Math.sign(next[0] - here[0]), Math.sign(next[1] - here[1])];
}

function rayClear(s, from, to) {
  const dx = to[0] - from[0], dy = to[1] - from[1];
  const steps = Math.max(Math.abs(dx), Math.abs(dy));
  if (steps <= 1) return true;
  for (let i = 1; i < steps; i++) {
    const x = Math.round(from[0] + dx * i / steps);
    const y = Math.round(from[1] + dy * i / steps);
    if (s.stage.walls.some(([wx, wy]) => wx === x && wy === y)) return false;
    if (Object.values(s.stage.panelPositions).some(([px, py]) => px === x && py === y)) return false;
  }
  return true;
}

export function sees(s, guard, target = s.stage.player) {
  const [fx, fy] = direction(guard);
  const dx = target[0] - guard.position[0], dy = target[1] - guard.position[1];
  if (dx === 0 && dy === 0) return true;
  const forward = dx * fx + dy * fy;
  const side = Math.abs(dx * fy - dy * fx);
  const range = s.stageIndex > 1 ? 5 : 4;
  return forward > 0 && forward <= range && side <= Math.max(1, Math.floor(forward * 0.35)) && rayClear(s, guard.position, target);
}

function nearestDecoyGuard(s) {
  if (!s.decoy) return null;
  return [...s.stage.guards].sort((a, b) => manhattan(a.position, s.decoy) - manhattan(b.position, s.decoy))[0];
}

function resolveShift(s) {
  if (!live(s)) return;
  const targetGuard = nearestDecoyGuard(s);
  let spotted = 0;
  for (const guard of s.stage.guards) {
    if (s.decoy && guard.id === targetGuard.id) {
      // The alarm lure makes the nearest patrol pause and look away for one phase.
      continue;
    }
    const spottedNow = !s.hidden && sees(s, guard);
    if (spottedNow) spotted++;
    const next = guard.route[(guard.step + 1) % guard.route.length];
    if (!same(next, s.stage.player)) {
      guard.step = (guard.step + 1) % guard.route.length;
      guard.position = [...next];
    } else {
      s.cargo = Math.max(0, s.cargo - 1);
      spotted++;
    }
  }
  if (spotted) {
    s.alert++;
    s.message = spotted > 1 ? `被 ${spotted} 条巡逻线同时照到！热度共 +1。` : "巡逻视线扫到队员，热度 +1。下一班换线或躲进暗格。";
    log(s, s.message);
  } else {
    s.message = s.decoy ? "声标引开一台巡逻机，安全完成交班。" : "巡逻按公开路线推进，当前班次未暴露。";
    log(s, s.message);
  }
  if (s.hidden) {
    s.alert = Math.max(0, s.alert - 1);
    s.message = "队员缩进暗格，警戒热度冷却 1 格。";
    log(s, s.message);
  }
  s.hidden = false;
  s.decoy = null;
  s.actions = 0;
  s.shift++;
  if (s.alert >= s.alertLimit || s.cargo <= 0) {
    s.phase = "lost";
    s.message = s.cargo <= 0 ? "核心样件外壳破损，护送失败。" : "警戒热度到顶，巡逻封锁整层。";
    log(s, s.message);
  }
}

export function move(s, dx, dy) {
  if (!live(s) || Math.abs(dx) + Math.abs(dy) !== 1) return false;
  const [x, y] = s.stage.player;
  const nx = x + dx, ny = y + dy;
  if (blocked(s, nx, ny) || s.stage.guards.some((g) => same(g.position, [nx, ny]))) return false;
  s.stage.player = [nx, ny];
  const part = s.stage.parts.find((p) => same([p.x, p.y], [nx, ny]) && p.order === s.stage.partsFound);
  const outOfOrder = s.stage.parts.some((p) => same([p.x, p.y], [nx, ny]) && p.order !== s.stage.partsFound && p.order >= s.stage.partsFound);
  if (part) {
    s.stage.partsFound++;
    s.score += 100;
    s.message = `图样件 ${String(part.id).padStart(2, "0")} 收录。下一件是 ${String(s.stage.partsFound + 1).padStart(2, "0")}。`;
    log(s, s.message);
  } else {
    s.message = outOfOrder ? "这件还没排到装配序列，先按图样顺序找下一件。" : `移至 ${nx + 1} · ${ny + 1}。`;
  }
  if (s.stage.assembled && same([nx, ny], s.stage.exit)) {
    completeStage(s);
    return true;
  }
  spend(s, s.message);
  return true;
}

export function slide(s, panelId, step) {
  if (!live(s) || ![-1, 1].includes(step)) return false;
  const panel = s.stage.panels.find((p) => p.id === panelId);
  if (!panel) return false;
  const position = s.stage.panelPositions[panelId];
  const offset = panel.axis === "x" ? [step, 0] : [0, step];
  const distance = s.upgrades.includes("ratchet") ? 2 : 1;
  let next = position;
  for (let i = 1; i <= distance; i++) {
    next = [position[0] + offset[0] * i, position[1] + offset[1] * i];
    const coordinate = panel.axis === "x" ? next[0] : next[1];
    if (coordinate < panel.min || coordinate > panel.max || blocked(s, ...next) ||
        Object.entries(s.stage.panelPositions).some(([id, pos]) => id !== panelId && same(pos, next))) return false;
  }
  s.stage.panelPositions[panelId] = next;
  spend(s, `隔音幕 ${panelId} ${distance === 2 ? "连续滑过两格" : "滑过一格"}，视线随之改道。`);
  return true;
}

export function hide(s) {
  if (!live(s) || !s.stage.shadows.some(([x, y]) => same([x, y], s.stage.player))) return false;
  s.hidden = true;
  spend(s, "进入遮光凹位，下一次巡逻扫描会落空并冷却 1 格热度。");
  return true;
}

export function distract(s, target) {
  if (!live(s) || s.beacons <= 0 || !Array.isArray(target) || target.length !== 2 ||
      blocked(s, target[0], target[1]) || manhattan(s.stage.player, target) > 4) return false;
  s.beacons--;
  s.decoy = [...target];
  spend(s, "声标已投向指定格；最近的巡逻机下一拍转向并跳过扫描。");
  return true;
}

export function assemble(s) {
  if (!live(s) || s.stage.partsFound !== 3 || s.stage.assembled || !same(s.stage.player, s.stage.bench)) return false;
  s.stage.assembled = true;
  s.score += 250;
  spend(s, "三件组件按图样合装完成，撤离门解锁。巡逻还会继续推进。 ");
  return true;
}

export function endShift(s) {
  if (!live(s) || s.actions === 0) return false;
  resolveShift(s);
  return true;
}

function completeStage(s) {
  s.score += 500 + Math.max(0, s.alertLimit - s.alert) * 100 + s.cargo * 50;
  if (s.stageIndex === STAGES.length - 1) {
    s.phase = "won";
    s.message = "核心样件已撤离。主炉停机，四层封存记录完整。";
    log(s, s.message);
    return;
  }
  s.phase = "upgrade";
  s.message = `${s.stage.name} 已撤离。挑一件工装，带进下一层。`;
  log(s, s.message);
}

export const upgrades = [
  {id:"shell", title:"陶瓷内衬", text:"核心样件外壳上限 +1，并立刻修复 1 点。", glyph:"⬡"},
  {id:"beacon", title:"静音声标", text:"全程多带 1 枚声标，能压过一台巡逻机的扫描。", glyph:"◉"},
  {id:"ratchet", title:"双齿棘轮", text:"推移隔音幕时可一次滑过两格。", glyph:"⇆"},
];

export function chooseUpgrade(s, id) {
  if (s.phase !== "upgrade" || !upgrades.some((item) => item.id === id) || s.upgrades.includes(id)) return false;
  s.upgrades.push(id);
  if (id === "shell") {
    s.cargoMax++;
    s.cargo = Math.min(s.cargoMax, s.cargo + 1);
  } else if (id === "beacon") {
    s.beacons++;
  }
  s.stageIndex++;
  s.stage = stageState(s.stageIndex);
  s.alert = Math.max(0, s.alert - 2);
  s.shift = 1;
  s.actions = 0;
  s.hidden = false;
  s.decoy = null;
  s.selectedPanel = null;
  s.phase = "live";
  s.message = `${STAGES[s.stageIndex].name} 开班。保留装备，热度冷却 1 格。`;
  log(s, s.message);
  return true;
}

export function pause(s) {
  if (s.phase === "live") {
    s.pausedFrom = "live";
    s.phase = "paused";
    s.message = "演算暂停。按 P 或点继续回到当前班次。";
    return true;
  }
  if (s.phase === "paused") {
    s.phase = s.pausedFrom || "live";
    s.pausedFrom = null;
    s.message = "继续执行当前班次。";
    return true;
  }
  return false;
}

export function save(s) {
  return JSON.stringify(s);
}

export function load(raw) {
  try {
    const s = typeof raw === "string" ? JSON.parse(raw) : clone(raw);
    if (!s || !["ready","live","paused","upgrade","won","lost"].includes(s.phase) ||
        !Number.isInteger(s.stageIndex) || s.stageIndex < 0 || s.stageIndex >= STAGES.length ||
        !Number.isInteger(s.alert) || s.alert < 0 || s.alert > 20 ||
        !Number.isInteger(s.cargo) || s.cargo < 0 || s.cargo > s.cargoMax ||
        !Number.isInteger(s.beacons) || s.beacons < 0 || !s.stage ||
        s.stage.width !== STAGES[s.stageIndex].width || s.stage.height !== STAGES[s.stageIndex].height ||
        !Array.isArray(s.stage.player) || s.stage.player.length !== 2 || blocked(s, ...s.stage.player) ||
        !Array.isArray(s.stage.guards) || s.stage.guards.length !== STAGES[s.stageIndex].patrols.length ||
        !Array.isArray(s.stage.panelPositions) && typeof s.stage.panelPositions !== "object") return create();
    return s;
  } catch {
    return create();
  }
}

export function snapshot(s) {
  return clone(s);
}
