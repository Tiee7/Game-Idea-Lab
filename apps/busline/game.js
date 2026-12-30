export const width = 9;
export const height = 7;
export const core = { x: 4, y: 3 };
export const waves = [
  {
    title: "压线井",
    quota: 1,
    starts: [[1, 1], [7, 5]],
    walls: [[4, 0], [4, 6]],
    groups: [
      { id: "A", axis: "x", lane: 1, start: 2, low: 1, high: 6, target: 4, kind: "ammo", name: "弹壳压机" },
      { id: "B", axis: "x", lane: 5, start: 5, low: 1, high: 6, target: 3, kind: "arc", name: "线圈炮" },
    ],
    enemies: [
      { id: "A1", x: 8, y: 0, hp: 1, kind: "skitter" },
      { id: "A2", x: 8, y: 6, hp: 1, kind: "skitter" },
      { id: "A3", x: 0, y: 6, hp: 2, kind: "ram" },
    ],
  },
  {
    title: "冷轧中枢",
    quota: 2,
    starts: [[1, 1], [7, 1]],
    walls: [[4, 0], [4, 6], [3, 2], [5, 4]],
    groups: [
      { id: "A", axis: "x", lane: 1, start: 2, low: 1, high: 6, target: 4, kind: "ammo", name: "弹壳压机" },
      { id: "B", axis: "x", lane: 5, start: 5, low: 1, high: 6, target: 3, kind: "arc", name: "线圈炮" },
      { id: "C", axis: "y", lane: 7, start: 2, low: 1, high: 5, target: 4, kind: "shield", name: "护芯模具" },
    ],
    enemies: [
      { id: "B1", x: 8, y: 0, hp: 1, kind: "skitter" },
      { id: "B2", x: 8, y: 6, hp: 1, kind: "skitter" },
      { id: "B3", x: 0, y: 0, hp: 2, kind: "ram" },
      { id: "B4", x: 0, y: 6, hp: 1, kind: "skitter" },
      { id: "B5", x: 4, y: 1, hp: 2, kind: "ram" },
    ],
  },
  {
    title: "母炉干线",
    quota: 3,
    starts: [[1, 1], [7, 1]],
    walls: [[4, 0], [4, 6], [3, 2], [5, 4], [2, 3], [6, 3]],
    groups: [
      { id: "A", axis: "x", lane: 1, start: 2, low: 1, high: 6, target: 4, kind: "ammo", name: "弹壳压机" },
      { id: "B", axis: "x", lane: 5, start: 5, low: 1, high: 6, target: 3, kind: "arc", name: "线圈炮" },
      { id: "C", axis: "y", lane: 7, start: 2, low: 1, high: 5, target: 4, kind: "shield", name: "护芯模具" },
      { id: "D", axis: "y", lane: 1, start: 4, low: 1, high: 5, target: 2, kind: "arc", name: "侧线炮" },
    ],
    enemies: [
      { id: "C1", x: 8, y: 0, hp: 1, kind: "skitter" },
      { id: "C2", x: 8, y: 6, hp: 1, kind: "skitter" },
      { id: "C3", x: 0, y: 0, hp: 2, kind: "ram" },
      { id: "C4", x: 0, y: 6, hp: 1, kind: "skitter" },
      { id: "C5", x: 4, y: 1, hp: 2, kind: "ram" },
      { id: "C6", x: 8, y: 3, hp: 1, kind: "skitter" },
      { id: "C7", x: 0, y: 3, hp: 1, kind: "skitter" },
    ],
  },
];

export const directions = {
  up: { x: 0, y: -1 },
  right: { x: 1, y: 0 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
};

const copy = (value) => JSON.parse(JSON.stringify(value));
const same = (a, b) => a.x === b.x && a.y === b.y;
const step = (p, dir, amount = 1) => ({ x: p.x + dir.x * amount, y: p.y + dir.y * amount });
const inside = (p) => p.x >= 0 && p.x < width && p.y >= 0 && p.y < height;
const key = (p) => `${p.x},${p.y}`;
const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

function cells(group, start = group.start) {
  if (group.axis === "x") return [{ x: start, y: group.lane }, { x: start + 1, y: group.lane }];
  return [{ x: group.lane, y: start }, { x: group.lane, y: start + 1 }];
}

export function create() {
  const s = {
    version: 1,
    phase: "ready",
    wave: 0,
    round: 0,
    actionsInBeat: 0,
    active: 0,
    players: [
      { id: 0, x: 1, y: 1, hp: 2, aim: "right", label: "蓝线" },
      { id: 1, x: 7, y: 5, hp: 2, aim: "left", label: "琥珀线" },
    ],
    coreHp: 5,
    coreMax: 5,
    coreShield: 0,
    ammo: 4,
    ammoMax: 6,
    press: 0,
    shotPower: 1,
    scrap: 0,
    score: 0,
    groups: [],
    enemies: [],
    events: [],
    lastMessage: "双人轮替行动。每两条命令后，入侵者沿运输网推进。",
    lostReason: "",
  };
  loadWave(s, 0);
  return s;
}

export function map(s) {
  return waves[s.wave];
}

export function groupCells(group, start = group.start) {
  return cells(group, start);
}

export function start(s) {
  if (s.phase !== "ready") return false;
  s.phase = "live";
  s.lastMessage = `${map(s).title} · 两名操作员交替下令，留意核心与生产配额。`;
  return true;
}

function loadWave(s, wave) {
  s.wave = wave;
  const data = waves[wave];
  for (const [i, [x, y]] of data.starts.entries()) {
    s.players[i].x = x; s.players[i].y = y;
    s.players[i].aim = i === 0 ? "right" : "left";
  }
  s.groups = data.groups.map((g) => ({ ...copy(g), powered: false }));
  s.enemies = data.enemies.map((e) => ({ ...e, maxHp: e.hp }));
  s.actionsInBeat = 0;
  s.round = 0;
  s.active = s.players.find((p) => p.hp > 0)?.id ?? 0;
}

export function togglePause(s) {
  if (s.phase === "live") s.phase = "paused";
  else if (s.phase === "paused") s.phase = "live";
  else return false;
  return true;
}

export function setAim(s, playerId, dirName) {
  const p = s.players.find((x) => x.id === playerId);
  if (!p || p.hp <= 0 || !directions[dirName]) return false;
  p.aim = dirName;
  return true;
}

function isWall(s, p) {
  return !inside(p) || map(s).walls.some(([x, y]) => x === p.x && y === p.y);
}

function groupAt(s, p, except = "") {
  return s.groups.find((g) => !g.powered && g.id !== except && cells(g).some((c) => same(c, p))) || null;
}

function enemyAt(s, p) {
  return s.enemies.find((e) => same(e, p)) || null;
}

function playerAt(s, p, except = -1) {
  return s.players.find((player) => player.hp > 0 && player.id !== except && same(player, p)) || null;
}

export function legalMoves(s, playerId = s.active) {
  if (s.phase !== "live") return [];
  const p = s.players.find((x) => x.id === playerId);
  if (!p || p.hp <= 0) return [];
  return Object.entries(directions).filter(([, d]) => {
    const next = step(p, d);
    return !isWall(s, next) && !groupAt(s, next) && !enemyAt(s, next) && !playerAt(s, next, playerId);
  }).map(([dir]) => dir);
}

function rayCells(s, p, dirName, range = 4) {
  const d = directions[dirName];
  if (!d) return [];
  const out = [];
  for (let i = 1; i <= range; i++) {
    const q = step(p, d, i);
    if (isWall(s, q) || groupAt(s, q) || playerAt(s, q, p.id)) break;
    out.push(q);
    if (enemyAt(s, q)) break;
  }
  return out;
}

export function targetInRay(s, playerId, dirName) {
  const p = s.players.find((x) => x.id === playerId);
  if (!p || p.hp <= 0 || !directions[dirName]) return null;
  for (const q of rayCells(s, p, dirName)) {
    const target = enemyAt(s, q);
    if (target) return target;
  }
  return null;
}

export function canFire(s, playerId = s.active, dirName = s.players[playerId]?.aim) {
  return s.phase === "live" && s.ammo > 0 && !!targetInRay(s, playerId, dirName);
}

function findPush(s, playerId, dirName) {
  const p = s.players.find((x) => x.id === playerId);
  const d = directions[dirName];
  if (!p || p.hp <= 0 || !d || !((d.x && !d.y) || (d.y && !d.x))) return null;
  for (const g of s.groups) {
    if (g.powered || (g.axis === "x") !== !!d.x) continue;
    const here = cells(g).sort((a, b) => g.axis === "x" ? a.x - b.x : a.y - b.y);
    const behind = d.x > 0 ? { x: here[0].x - 1, y: here[0].y }
      : d.x < 0 ? { x: here.at(-1).x + 1, y: here.at(-1).y }
      : d.y > 0 ? { x: here[0].x, y: here[0].y - 1 }
      : { x: here.at(-1).x, y: here.at(-1).y + 1 };
    if (!same(p, behind)) continue;
    const nextStart = g.start + (d.x || d.y);
    const low = g.axis === "x" ? g.low : g.low;
    const high = g.high;
    if (nextStart < low || nextStart > high) return null;
    const destination = cells(g, nextStart);
    if (destination.some((q) => isWall(s, q) || enemyAt(s, q) || playerAt(s, q) || groupAt(s, q, g.id))) return null;
    return { group: g, nextStart, destination };
  }
  return null;
}

export function canPush(s, playerId = s.active, dirName = s.players[playerId]?.aim) {
  return s.phase === "live" && !!findPush(s, playerId, dirName);
}

export function canReload(s) {
  return s.phase === "live" && s.ammo < s.ammoMax;
}

export function hasAnyAction(s, playerId) {
  if (s.phase !== "live") return false;
  return legalMoves(s, playerId).length > 0 || canReload(s) ||
    Object.keys(directions).some((d) => canFire(s, playerId, d) || canPush(s, playerId, d));
}

function emit(s, type, message, data = {}) {
  s.events.push({ type, message, ...data });
  if (s.events.length > 12) s.events.shift();
  if (message) s.lastMessage = message;
}

function damageEnemy(s, enemy, amount, source) {
  enemy.hp -= amount;
  emit(s, "hit", enemy.hp <= 0 ? `${enemy.kind === "ram" ? "重装机" : "巡游机"}被击毁 · 废料 +1` : "命中 · 装甲削减", { enemyId: enemy.id, source });
  if (enemy.hp <= 0) {
    s.enemies = s.enemies.filter((e) => e.id !== enemy.id);
    s.scrap += enemy.kind === "ram" ? 2 : 1;
    s.score += enemy.kind === "ram" ? 140 : 90;
    emit(s, "kill", "目标离线 · 废料进入铸机", { enemyId: enemy.id });
  }
}

function move(s, dirName) {
  const p = s.players[s.active];
  const d = directions[dirName];
  if (!d || !legalMoves(s, p.id).includes(dirName)) return false;
  p.x += d.x; p.y += d.y;
  emit(s, "move", `${p.label}推进至 ${p.x + 1} / ${p.y + 1}`, { playerId: p.id, x: p.x, y: p.y });
  return true;
}

function fire(s, dirName) {
  const p = s.players[s.active];
  const target = targetInRay(s, p.id, dirName);
  if (!target || s.ammo <= 0) return false;
  const from = { x: p.x, y: p.y }, to = { x: target.x, y: target.y };
  p.aim = dirName;
  s.ammo--;
  emit(s, "shot", `脉冲击中 ${target.kind === "ram" ? "重装机" : "巡游机"}`, { playerId: p.id, enemyId: target.id, from, to });
  damageEnemy(s, target, s.shotPower, "operator");
  return true;
}

function push(s, dirName) {
  const p = s.players[s.active];
  const found = findPush(s, p.id, dirName);
  if (!found) return false;
  const { group, nextStart } = found;
  group.start = nextStart;
  p.aim = dirName;
  const powered = group.start === group.target;
  emit(s, "push", powered ? `${group.name}接入 · 产线已启动` : `联组 ${group.id} 沿母线推移`, {
    playerId: p.id, groupId: group.id, powered,
  });
  if (powered) {
    group.powered = true;
    if (group.kind === "ammo") s.ammo = Math.min(s.ammoMax, s.ammo + 2);
    if (group.kind === "shield") s.coreShield = Math.min(3, s.coreShield + 1);
    s.score += 120;
  }
  return true;
}

function neighbors(p) {
  return Object.values(directions).map((d) => step(p, d));
}

function pathToCore(s, startPos) {
  const queue = [[startPos]];
  const seen = new Set([key(startPos)]);
  while (queue.length) {
    const path = queue.shift();
    const pos = path.at(-1);
    if (Math.abs(pos.x - core.x) + Math.abs(pos.y - core.y) === 1) return path;
    for (const next of neighbors(pos)) {
      if (!inside(next) || isWall(s, next) || groupAt(s, next)) continue;
      const id = key(next);
      if (!seen.has(id)) { seen.add(id); queue.push([...path, next]); }
    }
  }
  return [];
}

function enemyStep(s) {
  const remove = new Set();
  for (const enemy of s.enemies) {
    const path = pathToCore(s, enemy);
    const next = path[1];
    if (path.length === 1) {
      if (s.coreShield > 0) { s.coreShield--; emit(s, "shield", "核心护层吸收冲击"); }
      else { s.coreHp = Math.max(0, s.coreHp - 1); emit(s, "hurt", `炉心受击 · ${s.coreHp}/${s.coreMax}`); }
      continue;
    }
    if (!next) continue;
    if (same(next, core)) {
      if (s.coreShield > 0) { s.coreShield--; emit(s, "shield", "核心护层吸收冲击"); }
      else { s.coreHp = Math.max(0, s.coreHp - 1); emit(s, "hurt", `炉心受击 · ${s.coreHp}/${s.coreMax}`); }
      continue;
    }
    const pilot = s.players.find((p) => p.hp > 0 && same(p, next));
    if (pilot) {
      pilot.hp = Math.max(0, pilot.hp - 1);
      remove.add(enemy.id);
      s.scrap++;
      emit(s, "hurt", `${pilot.label}拦截冲击 · 耐久 ${pilot.hp}`, { playerId: pilot.id });
      continue;
    }
    if (!s.enemies.some((other) => other.id !== enemy.id && same(other, next))) {
      enemy.x = next.x; enemy.y = next.y;
      emit(s, "enemy-move", "巡游机沿运输线推进", { enemyId: enemy.id, x: enemy.x, y: enemy.y });
    }
  }
  if (remove.size) s.enemies = s.enemies.filter((e) => !remove.has(e.id));
}

function lineOfSight(s, a, b) {
  if (a.x !== b.x && a.y !== b.y) return false;
  const dx = Math.sign(b.x - a.x), dy = Math.sign(b.y - a.y);
  let p = { x: a.x + dx, y: a.y + dy };
  while (!same(p, b)) {
    if (isWall(s, p) || groupAt(s, p)) return false;
    p = { x: p.x + dx, y: p.y + dy };
  }
  return true;
}

function stationStep(s) {
  for (const g of s.groups.filter((x) => x.powered)) {
    const center = cells(g, g.target)[0];
    if (g.kind === "ammo") s.ammo = Math.min(s.ammoMax, s.ammo + 1 + s.press);
    if (g.kind === "arc") {
      const target = s.enemies.filter((e) => cheb(center, e) <= 5 && lineOfSight(s, center, e))
        .sort((a, b) => cheb(center, a) - cheb(center, b) || a.id.localeCompare(b.id))[0];
      if (target) damageEnemy(s, target, 1, "relay");
    }
  }
}

function noLegalMissionMove(s) {
  return !s.players.some((p) => p.hp > 0 && hasAnyAction(s, p.id));
}

function finishWave(s) {
  const count = s.groups.filter((g) => g.powered).length;
  if (s.enemies.length || count < map(s).quota) return false;
  s.score += s.coreHp * 70 + s.coreShield * 30 + count * 80;
  if (s.wave === waves.length - 1) {
    s.phase = "won";
    s.lastMessage = "母炉接通 · 三段入侵已清空";
  } else {
    s.phase = "intermission";
    s.lastMessage = `${map(s).title}守住。选择一项扩产改造，再进入下一段。`;
  }
  return true;
}

function enemyPhase(s) {
  s.round++;
  enemyStep(s);
  if (s.coreHp <= 0) {
    s.phase = "lost"; s.lostReason = "core"; s.lastMessage = "炉心失压 · 重新部署后再试"; return;
  }
  stationStep(s);
  if (s.players.every((p) => p.hp <= 0)) {
    s.phase = "lost"; s.lostReason = "crew"; s.lastMessage = "两名操作员均失联 · 母线停止"; return;
  }
  if (finishWave(s)) return;
  if (noLegalMissionMove(s)) {
    s.phase = "lost"; s.lostReason = "stuck"; s.lastMessage = "网路卡死 · 配额未满且没有合法操作";
  }
}

function nextActive(s) {
  const next = (s.active + 1) % s.players.length;
  if (s.players[next].hp > 0 && hasAnyAction(s, next)) s.active = next;
  else if (s.players[s.active].hp > 0 && hasAnyAction(s, s.active)) {
    // A disabled partner is skipped; the surviving operator takes both orders.
  } else if (s.players[next].hp > 0) s.active = next;
  else s.active = next;
}

function commit(s) {
  s.actionsInBeat++;
  nextActive(s);
  if (s.actionsInBeat >= 2) {
    s.actionsInBeat = 0;
    enemyPhase(s);
  }
  if (s.phase === "live" && noLegalMissionMove(s)) {
    s.phase = "lost"; s.lostReason = "stuck"; s.lastMessage = "配额未满且没有合法操作 · 本段无法恢复";
  }
}

export function act(s, command) {
  if (s.phase !== "live" || !command || typeof command !== "object") return false;
  const p = s.players[s.active];
  if (!p || p.hp <= 0) return false;
  let ok = false;
  if (command.type === "move") ok = move(s, command.dir);
  if (command.type === "fire") ok = fire(s, command.dir || p.aim);
  if (command.type === "push") ok = push(s, command.dir || p.aim);
  if (command.type === "reload" && canReload(s)) {
    const restored = Math.min(2, s.ammoMax - s.ammo);
    s.ammo += restored;
    emit(s, "reload", `弹壳压机补入 ${restored} 发`);
    ok = true;
  }
  if (ok) commit(s);
  return ok;
}

export function chooseUpgrade(s, id) {
  if (s.phase !== "intermission" || !["press", "plating", "sight", "skip"].includes(id)) return false;
  if (id === "press" && s.scrap < 2) return false;
  if (id === "plating" && s.scrap < 2) return false;
  if (id === "sight" && s.scrap < 3) return false;
  if (id === "press") {
    s.scrap -= 2; s.press++; s.ammoMax = Math.min(10, s.ammoMax + 1); s.ammo = Math.min(s.ammoMax, s.ammo + 2);
  } else if (id === "plating") {
    s.scrap -= 2; s.coreMax = Math.min(9, s.coreMax + 1); s.coreHp = Math.min(s.coreMax, s.coreHp + 1); s.coreShield = Math.min(3, s.coreShield + 1);
  } else if (id === "sight") {
    s.scrap -= 3; s.shotPower++; s.ammo = Math.min(s.ammoMax, s.ammo + 1);
  }
  loadWave(s, s.wave + 1);
  s.phase = "live";
  s.lastMessage = `${map(s).title}开始 · ${id === "press" ? "压弹线扩产" : id === "plating" ? "炉心覆层加固" : id === "sight" ? "准星组件校准" : "改装延期"}`;
  return true;
}

export function restart(s) {
  const fresh = create();
  for (const key of Object.keys(s)) delete s[key];
  Object.assign(s, fresh);
  return s;
}

export function valid(s) {
  return s && s.version === 1 && ["ready", "live", "paused", "intermission", "won", "lost"].includes(s.phase) &&
    Number.isSafeInteger(s.wave) && s.wave >= 0 && s.wave < waves.length &&
    Number.isSafeInteger(s.coreHp) && s.coreHp >= 0 && s.coreHp <= s.coreMax &&
    Number.isSafeInteger(s.ammo) && s.ammo >= 0 && s.ammo <= s.ammoMax &&
    Array.isArray(s.players) && s.players.length === 2 && s.players.every((p) => inside(p) && Number.isSafeInteger(p.hp) && p.hp >= 0 && p.hp <= 2) &&
    Array.isArray(s.groups) && Array.isArray(s.enemies) && s.groups.every((g) => cells(g).every(inside));
}
