export const sectors = [
  {
    name: "裂风天阙", width: 4, height: 5, budget: 18, entry: [0, 2], switch: [2, 2],
    enemies: [["sentinel", 1, 2, 1], ["wraith", 2, 1, 1], ["wraith", 2, 3, 1]],
  },
  {
    name: "浮钟回廊", width: 5, height: 5, budget: 26, entry: [0, 2], switch: [2, 2],
    enemies: [["sentinel", 1, 2, 2], ["wraith", 3, 1, 1], ["warden", 3, 3, 2], ["wraith", 4, 1, 1]],
  },
  {
    name: "星门内庭", width: 6, height: 5, budget: 34, entry: [0, 2], switch: [2, 2],
    enemies: [["sentinel", 1, 2, 2], ["wraith", 3, 1, 1], ["warden", 3, 3, 2], ["wraith", 4, 1, 1], ["wraith", 4, 3, 1]],
  },
];

export const relics = [
  { id: "ember", name: "余烬心", color: "amber", hint: "炉火印" },
  { id: "gale", name: "风骨片", color: "teal", hint: "风脉印" },
  { id: "echo", name: "回声籽", color: "violet", hint: "回音印" },
];

const key = (x, y) => String(x) + "," + String(y);
const pos = (p) => ({ x: p[0], y: p[1] });
const same = (a, b) => a.x === b.x && a.y === b.y;
const mission = (n) => sectors[Math.max(0, Math.min(sectors.length - 1, n))];

function floorNodes(m) {
  const nodes = [];
  for (let x = 0; x <= 2; x++) nodes.push([x, 2]);
  for (let x = 2; x < m.width; x++) {
    nodes.push([x, 1], [x, 3]);
  }
  return [...new Map(nodes.map(([x, y]) => [key(x, y), { x, y }])).values()];
}

function starting(m, saved = {}) {
  const entry = pos(m.entry);
  const relicsOnMap = [
    { ...pos([m.width - 1, 1]), kind: "ember" },
    { ...pos([m.width - 1, 3]), kind: "gale" },
    { ...pos([2, 2]), kind: "echo" },
  ];
  const sector = saved.sector ?? 0;
  const enemies = m.enemies.map(([kind, x, y, hp], i) => ({
    id: sector * 100 + i + 1, kind, x, y, hp, maxHp: hp, windup: false, distracted: 0,
  }));
  const visible = new Set([key(entry.x, entry.y), key(1, 2), key(2, 2), key(2, 1), key(2, 3)]);
  return {
    phase: "live", sector, width: m.width, height: m.height, budget: m.budget, turns: 0,
    player: entry, ward: Math.min(4, 3 + (saved.wardProduction || 0)),
    maxWard: Math.min(4, 3 + (saved.wardProduction || 0)),
    ammo: Math.min(12, 6 + (saved.ammoProduction || 0)),
    cargo: [], ground: relicsOnMap, enemies, visible: [...visible], phaseKey: "sun",
    scans: 1, commandCharge: 1, anchors: saved.anchors ?? 3,
    ammoProduction: saved.ammoProduction || 0, wardProduction: saved.wardProduction || 0,
    signalProduction: saved.signalProduction || 0, parts: saved.parts || 0,
    secured: saved.secured || 0, kills: saved.kills || 0,
    notice: "找出三枚异色遗物。日门与月门一开一闭；带齐后返回入场环。",
    lastAction: null,
  };
}

export function create() {
  const state = starting(mission(0), { sector: 0 });
  state.phase = "ready";
  return state;
}
export function start(s) {
  if (s.phase !== "ready") return false;
  s.phase = "live";
  return true;
}

function walkable(s, p) {
  return floorNodes(mission(s.sector)).some((node) => same(node, p));
}
function gateOpen(s, a, b) {
  const linked = a.x === 2 && b.x === 2 && Math.abs(a.y - b.y) === 1;
  if (linked && Math.min(a.y, b.y) === 1) return s.phaseKey === "sun";
  if (linked && Math.min(a.y, b.y) === 2) return s.phaseKey === "moon";
  return true;
}

export function neighbors(s, point = s.player) {
  const candidates = [
    { x: point.x - 1, y: point.y }, { x: point.x + 1, y: point.y },
    { x: point.x, y: point.y - 1 }, { x: point.x, y: point.y + 1 },
  ];
  return candidates.filter((to) => walkable(s, to) && gateOpen(s, point, to));
}

export function canShoot(s, id) {
  const enemy = s.enemies.find((item) => item.id === id);
  return !!enemy && s.ammo > 0 && lineShot(s, s.player, enemy);
}

function path(s, from, to) {
  if (same(from, to)) return [from];
  const seen = new Set([key(from.x, from.y)]);
  const queue = [{ at: from, route: [from] }];
  for (let i = 0; i < queue.length; i++) {
    for (const next of neighbors(s, queue[i].at)) {
      const k = key(next.x, next.y);
      if (seen.has(k)) continue;
      const route = [...queue[i].route, next];
      if (same(next, to)) return route;
      seen.add(k);
      queue.push({ at: next, route });
    }
  }
  return null;
}

function lineShot(s, from, to) {
  if (from.x !== to.x && from.y !== to.y) return false;
  const distance = Math.abs(from.x - to.x) + Math.abs(from.y - to.y);
  if (distance < 1 || distance > 4) return false;
  let at = { ...from };
  while (!same(at, to)) {
    const next = { x: at.x + Math.sign(to.x - at.x), y: at.y + Math.sign(to.y - at.y) };
    if (!walkable(s, next) || !gateOpen(s, at, next)) return false;
    if (!same(next, to) && s.enemies.some((enemy) => same(enemy, next))) return false;
    at = next;
  }
  return true;
}

function reveal(s, center) {
  const visible = new Set(s.visible);
  visible.add(key(center.x, center.y));
  for (const next of neighbors(s, center)) visible.add(key(next.x, next.y));
  s.visible = [...visible];
}

function pickup(s) {
  const found = s.ground.filter((item) => same(item, s.player));
  if (!found.length) return;
  for (const item of found) {
    if (s.cargo.some((x) => x.kind === item.kind)) {
      s.notice = "同类印记不能重复携带；碎屑转成工坊材料。";
      s.parts++;
      continue;
    }
    if (s.cargo.length >= relics.length) continue;
    const name = relics.find((r) => r.id === item.kind).name;
    s.cargo.push({ kind: item.kind, name });
    s.notice = "收下" + name + "。三种印记齐全后返回入场环。";
  }
  s.ground = s.ground.filter((item) => !found.includes(item));
}

function fail(s, reason) {
  s.anchors = Math.max(0, s.anchors - 1);
  s.cargo = [];
  s.phase = s.anchors > 0 ? "retry" : "lost";
  s.notice = s.anchors > 0 ? reason + " · 锚印剩余 " + s.anchors + "，可以重进本层。" : reason + " · 最后一枚锚印熄灭。";
  return false;
}

function extract(s) {
  if (s.cargo.length !== relics.length || !same(s.player, pos(mission(s.sector).entry))) return false;
  s.secured += s.cargo.length;
  s.cargo = [];
  s.parts++;
  if (s.sector === sectors.length - 1) {
    s.phase = "won";
    s.notice = "三层遗迹均已撤离，带回 " + s.secured + " 枚异色遗物。";
  } else {
    s.phase = "upgrade";
    s.notice = mission(s.sector).name + "撤离成功。工坊材料 +1；整备后进入下一层。";
  }
  return true;
}

function enemyPhase(s) {
  for (const enemy of [...s.enemies]) {
    if (enemy.distracted > 0) {
      enemy.distracted--;
      enemy.windup = false;
      continue;
    }
    const route = path(s, enemy, s.player);
    const distance = route ? route.length - 1 : Infinity;
    if (enemy.windup && distance <= 1) {
      s.ward--;
      enemy.windup = false;
      if (s.cargo.length) {
        const dropped = s.cargo.pop();
        s.ground.push({ kind: dropped.kind, name: dropped.name, x: s.player.x, y: s.player.y });
        s.notice = "护符受击，" + dropped.name + "掉在脚边；可以回身拾取。";
      } else s.notice = "护符受击，失去一点守护。";
      if (s.ward <= 0) return fail(s, "护符耗尽，守门灵封闭了撤离通道。");
      continue;
    }
    if (distance <= 1) {
      enemy.windup = true;
      continue;
    }
    if (!route || route.length < 2) {
      enemy.windup = false;
      continue;
    }
    const step = route[1];
    if (s.enemies.some((other) => other.id !== enemy.id && same(other, step))) {
      enemy.windup = false;
      continue;
    }
    enemy.x = step.x;
    enemy.y = step.y;
    enemy.windup = route.length - 1 <= 2;
  }
}

function spend(s, action, notice) {
  s.turns++;
  s.budget--;
  s.lastAction = { ...action, turn: s.turns };
  if (notice) s.notice = notice;
  enemyPhase(s);
  if (s.phase !== "live") return true;
  if (s.budget <= 0) return fail(s, "本层行动预算耗尽，遗物未能安全带出。");
  return true;
}

export function act(s, command) {
  if (s.phase !== "live" || !command || typeof command !== "object") return false;
  if (command.type === "move") {
    const to = { x: command.x, y: command.y };
    if (!Number.isInteger(to.x) || !Number.isInteger(to.y) || !neighbors(s).some((p) => same(p, to)) || s.enemies.some((enemy) => same(enemy, to))) return false;
    s.player = to;
    reveal(s, to);
    pickup(s);
    if (extract(s)) {
      s.lastAction = { type: "extract", turn: s.turns + 1 };
      s.turns++;
      s.budget--;
      return true;
    }
    return spend(s, { type: "move", to }, s.notice);
  }
  if (command.type === "fire") {
    const enemy = s.enemies.find((item) => item.id === command.id);
    if (!enemy || s.ammo <= 0 || !lineShot(s, s.player, enemy)) return false;
    s.ammo--;
    enemy.hp--;
    const hit = enemy.hp <= 0;
    if (hit) {
      s.enemies = s.enemies.filter((item) => item.id !== enemy.id);
      s.kills++;
    }
    const notice = hit ? "命中，守门灵散成光屑。" : "命中护甲；还需 " + enemy.hp + " 次有效射击。";
    return spend(s, { type: "fire", id: enemy.id }, notice);
  }
  if (command.type === "toggle") {
    if (!same(s.player, pos(mission(s.sector).switch))) return false;
    s.phaseKey = s.phaseKey === "sun" ? "moon" : "sun";
    const notice = s.phaseKey === "sun" ? "双门联动翻转：曜门开启，月门关闭。" : "双门联动翻转：月门开启，曜门关闭。";
    return spend(s, { type: "toggle", phaseKey: s.phaseKey }, notice);
  }
  if (command.type === "command") {
    const enemy = s.enemies.find((item) => item.id === command.id);
    if (!enemy || s.commandCharge <= 0 || Math.abs(enemy.x - s.player.x) + Math.abs(enemy.y - s.player.y) > 4) return false;
    s.commandCharge--;
    enemy.distracted = 1;
    enemy.windup = false;
    return spend(s, { type: "command", id: enemy.id }, "灵侍牵住目标，敌方本轮停步。");
  }
  return false;
}

export function scan(s) {
  if (s.phase !== "live" || s.scans <= 0) return false;
  s.scans--;
  s.visible = floorNodes(mission(s.sector)).map((p) => key(p.x, p.y));
  s.notice = "灵侍回传三处独特印记与双门位置；扫描不推进敌方行动。";
  s.lastAction = { type: "scan", turn: s.turns };
  return true;
}

export function upgrade(s, kind) {
  if (s.phase !== "upgrade" || s.parts <= 0) return false;
  if (kind === "ammo" && s.ammoProduction < 5) s.ammoProduction = Math.min(5, s.ammoProduction + 2);
  else if (kind === "ward" && s.wardProduction < 1) s.wardProduction++;
  else if (kind === "signal" && s.signalProduction < 2) s.signalProduction++;
  else return false;
  s.parts--;
  s.sector++;
  const next = starting(mission(s.sector), s);
  Object.assign(s, next, { notice: "工坊整备完成。" + mission(s.sector).name + "入口已定位。" });
  s.scans = 1 + s.signalProduction;
  return true;
}

export function retry(s) {
  if (s.phase !== "retry" || s.anchors <= 0) return false;
  const next = starting(mission(s.sector), s);
  Object.assign(s, next, { notice: "重入本层。遗物已重置，工坊整备保留。" });
  s.scans = 1 + s.signalProduction;
  return true;
}

export function togglePause(s) {
  if (s.phase === "live") s.phase = "paused";
  else if (s.phase === "paused") s.phase = "live";
  else return false;
  return true;
}
export function reset() { return create(); }

export function validState(s) {
  if (!s || typeof s !== "object" || !["ready", "live", "paused", "upgrade", "retry", "won", "lost"].includes(s.phase)) return false;
  if (!Number.isInteger(s.sector) || s.sector < 0 || s.sector >= sectors.length) return false;
  const m = mission(s.sector);
  if (s.width !== m.width || s.height !== m.height || !Number.isInteger(s.budget) || s.budget < 0 || s.budget > 40) return false;
  if (!s.player || !walkable(s, s.player) || !Number.isInteger(s.ward) || s.ward < 0 || s.ward > 4 || !Number.isInteger(s.maxWard) || s.maxWard !== Math.min(4, 3 + s.wardProduction) || s.ward > s.maxWard || !Number.isInteger(s.ammo) || s.ammo < 0 || s.ammo > 12) return false;
  if (!["sun", "moon"].includes(s.phaseKey) || !Number.isInteger(s.anchors) || s.anchors < 0 || s.anchors > 3) return false;
  if (!Array.isArray(s.cargo) || s.cargo.length > 3 || new Set(s.cargo.map((x) => x.kind)).size !== s.cargo.length || s.cargo.some((x) => !relics.some((r) => r.id === x.kind))) return false;
  if (!Array.isArray(s.ground) || s.ground.length > 8 || s.ground.some((x) => !relics.some((r) => r.id === x.kind) || !walkable(s, x))) return false;
  if (!Array.isArray(s.enemies) || s.enemies.length > 8 || s.enemies.some((e) => !Number.isInteger(e.id) || !["sentinel", "wraith", "warden"].includes(e.kind) || !walkable(s, e) || same(e, s.player) || !Number.isInteger(e.hp) || e.hp <= 0 || e.hp > e.maxHp || typeof e.windup !== "boolean" || !Number.isInteger(e.distracted) || e.distracted < 0 || e.distracted > 1) || new Set(s.enemies.map((e) => key(e.x, e.y))).size !== s.enemies.length) return false;
  if (!Array.isArray(s.visible) || s.visible.some((k) => !floorNodes(m).some((p) => key(p.x, p.y) === k))) return false;
  if (![s.scans, s.commandCharge, s.parts, s.secured, s.kills, s.turns, s.ammoProduction, s.wardProduction, s.signalProduction].every(Number.isInteger)) return false;
  if (s.scans < 0 || s.scans > 3 || s.commandCharge < 0 || s.commandCharge > 1 || s.parts < 0 || s.secured < 0 || s.kills < 0 || s.turns < 0 || s.turns > 200) return false;
  if (s.ammoProduction < 0 || s.ammoProduction > 5 || s.wardProduction < 0 || s.wardProduction > 1 || s.signalProduction < 0 || s.signalProduction > 2) return false;
  return true;
}

export function safeLoad(raw) {
  try {
    const state = JSON.parse(raw);
    return validState(state) ? state : null;
  } catch {
    return null;
  }
}
