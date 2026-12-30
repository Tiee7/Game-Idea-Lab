const point = (x, y) => `${x},${y}`;

export const LEVELS = [
  {
    title: "静灯工段",
    width: 5,
    height: 5,
    start: "0,2",
    exit: "4,2",
    walls: ["2,1", "2,3"],
    relays: ["1,0", "3,4"],
    cover: ["0,1", "0,3", "4,3", "3,0"],
    console: "2,2",
    shutters: [{ id: "西侧百叶", shield: ["4,2", "3,2"], orientation: 0 }],
    scans: ["1,2", "2,2", "3,2", "4,2", "3,4", "4,4", "1,0", "3,2", "4,3", "2,2", "0,0", "4,2", "0,1"],
    intro: "先取上层黑匣，再穿过巡灯中线。百叶能遮住一个落点。",
  },
  {
    title: "偏压车间",
    width: 6,
    height: 5,
    start: "0,2",
    exit: "5,4",
    walls: ["2,1", "2,2", "2,3", "3,1"],
    relays: ["1,0", "4,0", "4,4"],
    cover: ["0,1", "0,0", "3,4", "5,3"],
    console: "4,2",
    shutters: [{ id: "压机百叶", shield: ["4,3", "3,2"], orientation: 0 }],
    scans: ["1,2", "2,2", "3,2", "4,2", "4,3", "1,4", "4,2", "4,3", "1,0", "3,2", "4,4", "0,3", "2,2"],
    intro: "三枚黑匣分在两端。选上方快线，还是留步绕过探照线。",
  },
  {
    title: "总装回廊",
    width: 7,
    height: 6,
    start: "0,3",
    exit: "0,5",
    walls: ["2,1", "2,2", "2,3", "2,4", "4,2", "4,3"],
    relays: ["1,0", "4,0", "5,5", "2,5"],
    cover: ["0,2", "0,1", "3,0", "6,4", "1,5"],
    console: "6,2",
    shutters: [{ id: "总闸百叶", shield: ["5,3", "6,3"], orientation: 0 }],
    scans: [
      "1,2", "2,2", "3,2", "4,2", "5,0", "6,0", "5,1", "4,1", "3,1", "2,0", "6,2",
      "1,5", "6,3", "6,4", "6,5", "5,5", "4,5", "3,5", "2,5", "1,5", "0,5",
    ],
    intro: "四个黑匣、两条隔断和更密的扫描。把总闸转向，留出最后一段阴影。",
  },
].map((level) => ({
  ...level,
  relays: [...level.relays],
  walls: [...level.walls],
  cover: [...level.cover],
  scans: [...level.scans],
  shutters: level.shutters.map((shutter) => ({ ...shutter, shield: [...shutter.shield] })),
}));

export const ALERT_LIMIT = 3;
export const DECOYS_PER_WAVE = 1;

const xy = (cell) => cell.split(",").map(Number);
const distance = (a, b) => {
  const [ax, ay] = xy(a);
  const [bx, by] = xy(b);
  return Math.abs(ax - bx) + Math.abs(ay - by);
};
const inBounds = (level, cell) => {
  const [x, y] = xy(cell);
  return x >= 0 && y >= 0 && x < level.width && y < level.height;
};
const isFloor = (level, cell) => inBounds(level, cell) && !level.walls.includes(cell);

export function createRun(wave = 0) {
  const level = LEVELS[wave];
  if (!level) throw new RangeError(`Unknown wave ${wave}`);
  return {
    wave,
    status: "ready",
    position: level.start,
    route: [level.start],
    found: [],
    alert: 0,
    turn: 0,
    scanIndex: 0,
    decoys: DECOYS_PER_WAVE,
    lastScan: null,
    lastDecoy: null,
    shutters: level.shutters.map((shutter) => ({ id: shutter.id, orientation: shutter.orientation })),
    message: level.intro,
  };
}

export function start(run) {
  if (run.status !== "ready") return false;
  run.status = "playing";
  run.message = "行动开始。红色光点是下一次扫描；灰黑遮棚能清掉警戒。";
  return true;
}

export function currentScan(run) {
  const level = LEVELS[run.wave];
  return level.scans[run.scanIndex % level.scans.length];
}

export function protectedCells(run) {
  const level = LEVELS[run.wave];
  const cells = new Set(level.cover);
  for (const shutter of run.shutters) {
    const rule = level.shutters.find((item) => item.id === shutter.id);
    cells.add(rule.shield[shutter.orientation]);
  }
  return cells;
}

export function legalMoves(run) {
  if (run.status !== "playing") return [];
  const level = LEVELS[run.wave];
  const [x, y] = xy(run.position);
  const goalsDone = level.relays.every((cell) => run.found.includes(cell));
  return [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]
    .map(([nx, ny]) => point(nx, ny))
    .filter((cell) => isFloor(level, cell) && !run.route.includes(cell))
    .filter((cell) => cell !== level.exit || goalsDone);
}

function finishAction(run, scanOverride = null) {
  const level = LEVELS[run.wave];
  const scan = scanOverride ?? currentScan(run);
  run.lastScan = scan;
  run.lastDecoy = scanOverride;
  run.scanIndex += 1;
  run.turn += 1;
  const watched = scan === run.position && !protectedCells(run).has(run.position);
  run.alert = watched ? Math.min(ALERT_LIMIT, run.alert + 1) : Math.max(0, run.alert - 1);
  if (run.alert >= ALERT_LIMIT) {
    run.status = "caught";
    run.message = "第三次被照中，巡逻队合围。重开后改走阴影，或把诱饵留到扫描交叉处。";
    return;
  }
  if (run.alert === ALERT_LIMIT - 1) {
    run.message = "锁定预警！再被探照命中一次就会被捕。";
  } else if (watched) {
    run.message = `探照命中，警戒升至 ${run.alert} / ${ALERT_LIMIT}。下一束光已显示。`;
  } else {
    const remaining = level.relays.filter((cell) => !run.found.includes(cell)).length;
    run.message = `扫描掠过空位；剩余黑匣 ${remaining}，警戒 ${run.alert} / ${ALERT_LIMIT}。`;
  }
  if (run.status === "playing" && !legalMoves(run).length) {
    run.status = "stuck";
    run.message = "路线被自己封死，撤离口也不可达。重开时先给回程留一条未走过的工段。";
  }
}

export function move(run, cell) {
  if (!legalMoves(run).includes(cell)) return false;
  const level = LEVELS[run.wave];
  run.position = cell;
  run.route.push(cell);
  if (level.relays.includes(cell) && !run.found.includes(cell)) run.found.push(cell);
  if (cell === level.exit) {
    run.status = run.wave === LEVELS.length - 1 ? "won" : "cleared";
    finishAction(run);
    if (run.status === "cleared") run.message = "本班黑匣已送出。可整备后进入扩建工段。";
    if (run.status === "won") run.message = "三班黑匣全部送出，巡灯没有抓到你。";
    return true;
  }
  finishAction(run);
  return true;
}

export function rotateShutter(run, id) {
  if (run.status !== "playing") return false;
  const level = LEVELS[run.wave];
  const shutter = level.shutters.find((item) => item.id === id);
  const state = run.shutters.find((item) => item.id === id);
  if (!shutter || !state || distance(run.position, level.console) > 1) return false;
  state.orientation = (state.orientation + 1) % shutter.shield.length;
  finishAction(run);
  if (run.status === "playing") run.message = `已转动${id}，阴影改落在 ${shutter.shield[state.orientation]}。`;
  return true;
}

export function deployDecoy(run, target) {
  if (run.status !== "playing" || run.decoys <= 0) return false;
  const level = LEVELS[run.wave];
  if (!isFloor(level, target) || target === run.position || distance(run.position, target) > 3) return false;
  run.decoys -= 1;
  finishAction(run, target);
  if (run.status === "playing") run.message = `诱饵把扫描带到 ${target}；本班不再有第二枚。`;
  return true;
}

export function nextWave(run) {
  if (run.status !== "cleared") return null;
  return createRun(run.wave + 1);
}

export function reset(run) {
  return createRun(run.wave);
}

export function validate(run) {
  if (!run || !Number.isInteger(run.wave) || !LEVELS[run.wave]) return false;
  const level = LEVELS[run.wave];
  if (!isFloor(level, run.position) || !Array.isArray(run.route) || !run.route.length) return false;
  if (run.route[run.route.length - 1] !== run.position || new Set(run.route).size !== run.route.length) return false;
  if (!Number.isInteger(run.alert) || run.alert < 0 || run.alert > ALERT_LIMIT) return false;
  if (!Number.isInteger(run.decoys) || run.decoys < 0 || run.decoys > DECOYS_PER_WAVE) return false;
  return ["ready", "playing", "cleared", "caught", "stuck", "won"].includes(run.status);
}
