export const grid = { width: 9, height: 7 };
const id = (x, y) => y * grid.width + x;
const point = (n) => [n % grid.width, Math.floor(n / grid.width)];
const route = (pairs) => pairs.map(([x, y]) => id(x, y));

export const levels = [
  {
    name: "晨铸泊岛",
    start: id(0, 3), core: id(4, 3),
    rival: route([[8, 6], [7, 6], [6, 6], [5, 6], [4, 6], [4, 5], [5, 5], [5, 4], [5, 3], [4, 3]]),
    recommended: route([[0, 3], [1, 3], [2, 3], [3, 3], [4, 3]]),
    budget: 10,
  },
  {
    name: "熔脊外环", budget: 17,
    start: id(0, 3), core: id(5, 2),
    rival: route([[8, 6], [7, 6], [6, 6], [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6], [0, 5], [1, 5], [2, 5], [3, 5], [4, 5], [5, 5], [6, 5], [7, 5], [7, 4], [6, 4], [5, 4], [5, 3], [5, 2]]),
    recommended: route([[0, 3], [1, 3], [2, 3], [2, 2], [3, 2], [4, 2], [4, 1], [5, 1], [5, 2]]),
  },
  {
    name: "归炉天梯", budget: 22,
    start: id(0, 3), core: id(8, 3),
    rival: route([[8, 6], [7, 6], [6, 6], [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6], [0, 5], [1, 5], [2, 5], [3, 5], [4, 5], [5, 5], [6, 5], [7, 5], [7, 4], [6, 4], [6, 3], [7, 3], [8, 3]]),
    recommended: route([[0, 3], [1, 3], [2, 3], [2, 2], [3, 2], [4, 2], [4, 1], [5, 1], [6, 1], [7, 1], [7, 2], [8, 2], [8, 3]]),
  },
];

const adjacent = (a, b) => {
  const [ax, ay] = point(a), [bx, by] = point(b);
  return Math.abs(ax - bx) + Math.abs(ay - by) === 1;
};
const edgeKey = (a, b) => a < b ? `${a}:${b}` : `${b}:${a}`;
function orientation(a, b, c) {
  const [ax, ay] = point(a), [bx, by] = point(b), [cx, cy] = point(c);
  return Math.sign((bx - ax) * (cy - ay) - (by - ay) * (cx - ax));
}
function onSegment(a, b, c) {
  const [ax, ay] = point(a), [bx, by] = point(b), [cx, cy] = point(c);
  return cx >= Math.min(ax, bx) && cx <= Math.max(ax, bx) && cy >= Math.min(ay, by) && cy <= Math.max(ay, by);
}
export function segmentsIntersect(a, b, c, d) {
  const o1 = orientation(a, b, c), o2 = orientation(a, b, d), o3 = orientation(c, d, a), o4 = orientation(c, d, b);
  if (o1 !== o2 && o3 !== o4) return true;
  return (o1 === 0 && onSegment(a, b, c)) || (o2 === 0 && onSegment(a, b, d)) || (o3 === 0 && onSegment(c, d, a)) || (o4 === 0 && onSegment(c, d, b));
}
function sharedAllowed(a, b, c, d, core) {
  const shared = [a, b].filter((n) => n === c || n === d);
  return shared.length === 1 && shared[0] === core;
}
function crossesRival(s, a, b) {
  for (let i = 0; i < s.rival.route.length - 1; i++) {
    const c = s.rival.route[i], d = s.rival.route[i + 1];
    if (segmentsIntersect(a, b, c, d) && !sharedAllowed(a, b, c, d, s.core)) return true;
  }
  return false;
}

function setChapter(s, chapter) {
  const level = levels[chapter];
  s.chapter = chapter;
  s.name = level.name;
  s.core = level.core;
  s.start = level.start;
  s.player = level.start;
  s.frontier = level.start;
  s.playerNodes = [level.start];
  s.playerEdges = [];
  s.rival = { route: [...level.rival], progress: 0, builtEdges: 0 };
  s.actions = 0;
  s.budget = level.budget + s.extraBudget;
  s.wardCharges = 1 + s.extraWards;
  s.wardPending = 0;
  s.coreProtected = false;
  s.selected = null;
  s.preview = [];
  s.message = `${level.name}开场。橙色虚线是对手预定的铺设路线；先找不交叉的蓝线。`;
}

export function create(seed = 62) {
  const s = {
    version: 1, seed: seed >>> 0, phase: "ready", chapter: 0,
    name: "", core: 0, start: 0, player: 0, frontier: 0,
    playerNodes: [], playerEdges: [], rival: { route: [], progress: 0, builtEdges: 0 },
    actions: 0, budget: 0, extraBudget: 0, extraWards: 0, wardCharges: 1, wardPending: 0,
    coreProtected: false, selected: null, preview: [], chaptersCleared: [], message: "", failure: "",
  };
  setChapter(s, 0);
  s.phase = "ready";
  s.message = "一笔吊装落下两块相连栈桥。你和对手都要抵达并守住炉心。";
  return s;
}

export function start(s) {
  if (!["ready", "paused"].includes(s.phase)) return false;
  s.phase = "live";
  s.message = "先确认一组双跨，再按边缘平台逐跳推进。";
  return true;
}
export function pause(s) {
  if (s.phase === "live") s.phase = "paused";
  else if (s.phase === "paused") s.phase = "live";
  else return false;
  return true;
}
function fail(s, reason, message) {
  s.phase = "lost"; s.failure = reason; s.message = message;
}
function rivalAdvance(s) {
  if (s.wardPending > 0) {
    s.wardPending--;
    s.message += " 配重护梁卡住对手一拍。";
    return;
  }
  s.rival.progress = Math.min(s.rival.progress + 1, s.rival.route.length - 1);
  s.rival.builtEdges = Math.min(s.rival.route.length - 1, Math.ceil(s.rival.progress / 2) * 2);
  if (s.rival.progress >= s.rival.route.length - 1) {
    fail(s, "rival", "对手先抵达炉心，蓝线尚未完成。重新规划栈桥顺序。");
  }
}
function afterAction(s) {
  s.actions++;
  rivalAdvance(s);
  if (s.phase === "live" && s.actions >= s.budget) fail(s, "budget", "行动配额耗尽，归炉通路还没有完成。保留最后局面，试一条更短的路线。");
}

export function buildPair(s, via, to) {
  if (s.phase !== "live" || !Number.isInteger(via) || !Number.isInteger(to)) return false;
  const from = s.frontier;
  if (from === s.core || via === s.core) return false;
  if (via < 0 || to < 0 || via >= grid.width * grid.height || to >= grid.width * grid.height || via === to) return false;
  if (!adjacent(from, via) || !adjacent(via, to)) return false;
  if (s.playerNodes.includes(via) || (s.playerNodes.includes(to) && to !== s.core)) return false;
  if (s.playerNodes.includes(to) || s.playerEdges.includes(edgeKey(from, via)) || s.playerEdges.includes(edgeKey(via, to))) return false;
  if (crossesRival(s, from, via) || crossesRival(s, via, to)) return false;
  s.playerEdges.push(edgeKey(from, via), edgeKey(via, to));
  s.playerNodes.push(via, to);
  s.frontier = to;
  s.message = `成组吊装完成：两段栈桥已接入 ${point(to).map((v) => v + 1).join(" / ")}。`;
  afterAction(s);
  if (s.phase === "live" && s.frontier === s.core) s.message = "蓝色双跨已接到炉心；让工长跳到炉心，再架起护梁。";
  return true;
}

export function canJump(s, to) {
  return s.phase === "live" && Number.isInteger(to) && to >= 0 && to < grid.width * grid.height && s.playerEdges.includes(edgeKey(s.player, to));
}
export function jump(s, to) {
  if (!canJump(s, to)) return false;
  const from = s.player;
  s.player = to;
  s.message = `工长从 ${point(from).map((v) => v + 1).join(" / ")} 跳到 ${point(to).map((v) => v + 1).join(" / ")}。`;
  afterAction(s);
  return true;
}

export function brace(s) {
  if (s.phase !== "live" || s.wardCharges <= 0) return false;
  s.wardCharges--;
  s.wardPending++;
  s.message = "配重护梁落下，下一次对手推进会被挡住。";
  afterAction(s);
  return true;
}

export function secureCore(s) {
  if (s.phase !== "live" || s.player !== s.core || s.coreProtected) return false;
  s.coreProtected = true;
  s.message = "炉心护梁已锁定，当前岛链守住了能源核心。";
  afterAction(s);
  if (s.phase === "live") {
    s.chaptersCleared.push(s.chapter);
    s.phase = s.chapter === levels.length - 1 ? "won" : "interlude";
    s.message = s.phase === "won" ? "三座炉岛全部守住，蓝色供应线贯通群岛。" : `${s.name}已守住。选择下一庭的工坊储备。`;
  }
  return true;
}

export function chooseUpgrade(s, upgrade) {
  if (s.phase !== "interlude" || !["deck", "counterweight"].includes(upgrade)) return false;
  if (upgrade === "deck") s.extraBudget += 2;
  else s.extraWards++;
  setChapter(s, s.chapter + 1);
  s.phase = "ready";
  s.message = `${s.name}已解锁。查看对手路线并开始本章。`;
  return true;
}

export function retryChapter(s) {
  if (!["ready", "live", "paused", "lost", "won"].includes(s.phase)) return false;
  const chapter = s.chapter;
  s.chaptersCleared = s.chaptersCleared.filter((n) => n < chapter);
  setChapter(s, chapter);
  s.phase = "ready";
  s.message = `${s.name}已重置。查看两条路线后开始。`;
  return true;
}
export function reset() { return create(62); }

export function edgeCrossesRival(s, a, b) { return crossesRival(s, a, b); }
export function edgeKeyFor(a, b) { return edgeKey(a, b); }
export function nodeAt(x, y) { return id(x, y); }
export function nodePoint(n) { return point(n); }

export function safeLoad(raw) {
  try {
    const s = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (!s || s.version !== 1 || !["ready", "live", "paused", "interlude", "won", "lost"].includes(s.phase)) return null;
    if (!Number.isInteger(s.seed) || s.seed < 0 || s.seed > 0xffffffff) return null;
    if (!Number.isInteger(s.chapter) || s.chapter < 0 || s.chapter >= levels.length || s.name !== levels[s.chapter].name || s.core !== levels[s.chapter].core || s.start !== levels[s.chapter].start) return null;
    const validNode = (n) => Number.isInteger(n) && n >= 0 && n < grid.width * grid.height;
    if (!validNode(s.player) || !validNode(s.frontier) || !Array.isArray(s.playerNodes) || !s.playerNodes.length || s.playerNodes[0] !== s.start || new Set(s.playerNodes).size !== s.playerNodes.length || s.playerNodes.some((n) => !validNode(n)) || !Array.isArray(s.playerEdges) || s.playerEdges.length !== s.playerNodes.length - 1) return null;
    for (let i = 1; i < s.playerNodes.length; i++) {
      const a = s.playerNodes[i - 1], b = s.playerNodes[i];
      if (!adjacent(a, b) || s.playerEdges[i - 1] !== edgeKey(a, b) || crossesRival(s, a, b)) return null;
    }
    if (s.frontier !== s.playerNodes.at(-1) || !s.playerNodes.includes(s.player)) return null;
    if (!s.rival || !Array.isArray(s.rival.route) || JSON.stringify(s.rival.route) !== JSON.stringify(levels[s.chapter].rival) || !Number.isInteger(s.rival.progress) || s.rival.progress < 0 || s.rival.progress >= s.rival.route.length || !Number.isInteger(s.rival.builtEdges) || s.rival.builtEdges < 0 || s.rival.builtEdges >= s.rival.route.length) return null;
    if (s.rival.builtEdges !== Math.min(s.rival.route.length - 1, Math.ceil(s.rival.progress / 2) * 2)) return null;
    if (!Number.isInteger(s.actions) || s.actions < 0 || !Number.isInteger(s.budget) || s.budget < levels[s.chapter].budget || s.actions > s.budget || !Number.isInteger(s.extraBudget) || s.extraBudget < 0 || !Number.isInteger(s.extraWards) || s.extraWards < 0 || !Number.isInteger(s.wardCharges) || s.wardCharges < 0 || s.wardCharges > 1 + s.extraWards || !Number.isInteger(s.wardPending) || s.wardPending < 0 || s.wardPending > 1) return null;
    if (typeof s.coreProtected !== "boolean" || (s.coreProtected && s.player !== s.core) || (s.selected !== null && !validNode(s.selected)) || !Array.isArray(s.preview) || s.preview.length > 2 || s.preview.some((n) => !validNode(n)) || !Array.isArray(s.chaptersCleared) || s.chaptersCleared.some((n) => !Number.isInteger(n) || n < 0 || n >= levels.length)) return null;
    if (typeof s.message !== "string" || s.message.length > 200 || typeof s.failure !== "string") return null;
    return s;
  } catch { return null; }
}
