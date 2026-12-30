export const fronts = [
  { name: "南铸坞", width: 4, height: 4, budget: 4, core: [1, 1], hazard: [1, 2], heroes: [[0, 1], [0, 2]], enemies: [["raider", 3, 0, 1], ["bulwark", 3, 2, 2], ["drone", 2, 3, 1]] },
  { name: "升链厂", width: 5, height: 5, budget: 5, core: [2, 2], hazard: [1, 3], heroes: [[0, 2], [0, 3]], enemies: [["raider", 4, 0, 1], ["bulwark", 4, 2, 2], ["drone", 4, 4, 1], ["bulwark", 2, 4, 2]] },
  { name: "北炉枢纽", width: 6, height: 5, budget: 6, core: [2, 2], hazard: [3, 1], heroes: [[0, 2], [0, 3]], enemies: [["raider", 5, 0, 1], ["bulwark", 5, 2, 2], ["drone", 5, 4, 1], ["bulwark", 3, 4, 2], ["raider", 3, 0, 1]] },
];

const copy = (value) => JSON.parse(JSON.stringify(value));
const distance = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const tile = (x, y) => ({ x, y });
const inside = (s, x, y) => Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < s.width && y < s.height;
const at = (a, x, y) => a.find((v) => v.x === x && v.y === y);
const frontFor = (n) => fronts[Math.max(0, Math.min(fronts.length - 1, n))];

function units(front) {
  return front.heroes.map(([x, y], i) => ({
    id: i,
    name: i ? "壁垒" : "棱镜",
    title: i ? "护线重装" : "标线游侠",
    x,
    y,
    hp: 2,
  }));
}

function foes(front, sector) {
  return front.enemies.map(([kind, x, y, hp], i) => ({
    id: sector * 100 + i + 1,
    kind,
    x,
    y,
    hp,
    maxHp: hp,
    windup: false,
  }));
}

export function create() {
  const front = frontFor(0);
  return {
    phase: "ready",
    sector: 0,
    width: front.width,
    height: front.height,
    budget: front.budget,
    round: 1,
    core: 4,
    maxCore: 4,
    guard: 0,
    burst: 0,
    markedId: null,
    active: 0,
    actions: 0,
    kills: 0,
    heroes: units(front),
    enemies: foes(front, 0),
    hazard: tile(...front.hazard),
    lastAction: null,
    notice: "",
  };
}

export function start(s) {
  if (s.phase !== "ready") return false;
  s.phase = "live";
  s.notice = "先标记威胁或开火；壁垒可越敌突击、也能替核心挡下一击。";
  return true;
}

function target(s, id) {
  return s.enemies.find((enemy) => enemy.id === id);
}

function removeEnemy(s, enemy) {
  s.enemies = s.enemies.filter((item) => item.id !== enemy.id);
  s.kills++;
  if (s.markedId === enemy.id) s.markedId = null;
}

function lose(s, message) {
  s.phase = "lost";
  s.notice = message;
  return false;
}

function settleRound(s) {
  if (s.enemies.length === 0) {
    s.phase = s.sector === fronts.length - 1 ? "won" : "clear";
    s.notice = s.phase === "won" ? "三段铸线全部夺回，炉心仍在运转。" : `${frontFor(s.sector).name}清空，下一段轨网已经显形。`;
    return;
  }
  s.active = 1 - s.active;
  if (s.active !== 0) return;
  s.round++;
  s.budget--;
  enemyPhase(s);
  if (s.core <= 0) return lose(s, "炉心失守。重整编队再试一次。");
  if (!s.enemies.length) {
    s.phase = s.sector === fronts.length - 1 ? "won" : "clear";
    s.notice = s.phase === "won" ? "三段铸线全部夺回，炉心仍在运转。" : `${frontFor(s.sector).name}清空，下一段轨网已经显形。`;
    return;
  }
  if (s.budget <= 0) return lose(s, "行动配额耗尽，仍有敌方机体在轨。重排出手顺序再试。");
}

function enemyPhase(s) {
  const core = tile(...frontFor(s.sector).core);
  const occupied = () => new Set([
    ...s.heroes.map((hero) => `${hero.x},${hero.y}`),
    ...s.enemies.map((enemy) => `${enemy.x},${enemy.y}`),
    `${core.x},${core.y}`,
  ]);
  for (const enemy of [...s.enemies]) {
    if (enemy.windup) {
      enemy.windup = false;
      if (s.guard > 0) {
        s.guard--;
        s.notice = "壁垒撑住了炉心，敌方冲击被抵消。";
      } else {
        s.core--;
        s.notice = "炉心遭到一次冲击。";
      }
      removeEnemy(s, enemy);
      continue;
    }
    const d = distance(enemy, core);
    if (d <= 1) {
      enemy.windup = true;
      s.notice = "红色预警：下一轮这台敌机将撞击炉心。";
      continue;
    }
    const blocked = occupied();
    const candidates = [
      [enemy.x - 1, enemy.y], [enemy.x + 1, enemy.y],
      [enemy.x, enemy.y - 1], [enemy.x, enemy.y + 1],
    ].filter(([x, y]) => inside(s, x, y) && !blocked.has(`${x},${y}`));
    candidates.sort((a, b) => distance(tile(...a), core) - distance(tile(...b), core));
    const next = candidates[0];
    if (next && distance(tile(...next), core) < d) {
      enemy.x = next[0];
      enemy.y = next[1];
      if (distance(enemy, core) <= 1) enemy.windup = true;
    }
  }
}

function spend(s, action, message) {
  s.actions++;
  s.lastAction = { ...action, serial: s.actions };
  s.notice = message;
  if (!s.enemies.length) {
    s.phase = s.sector === fronts.length - 1 ? "won" : "clear";
    s.notice = s.phase === "won" ? "三段铸线全部夺回，炉心仍在运转。" : `${frontFor(s.sector).name}清空，下一段轨网已经显形。`;
    return true;
  }
  settleRound(s);
  return true;
}

export function act(s, command) {
  if (s.phase !== "live" || !command || typeof command !== "object") return false;
  const hero = s.heroes[s.active];
  if (!hero) return false;
  const type = command.type;
  if (type === "move") {
    const x = command.x, y = command.y;
    if (!inside(s, x, y) || distance(hero, tile(x, y)) !== 1) return false;
    if (at(s.heroes.filter((item) => item.id !== hero.id), x, y) || at(s.enemies, x, y)) return false;
    const front = frontFor(s.sector);
    if (x === front.core[0] && y === front.core[1]) return false;
    if (x === s.hazard.x && y === s.hazard.y) return lose(s, "你踏入了清楚标出的熔融轨段。任务终止；重开后绕开红色热区。");
    const from = tile(hero.x, hero.y);
    hero.x = x;
    hero.y = y;
    return spend(s, { type, hero: hero.id, from, to: tile(x, y) }, `${hero.name}沿铸轨前进。`);
  }
  if (type === "mark" || type === "fire") {
    const enemy = target(s, command.id);
    if (!enemy) return false;
    const range = hero.id === 0 ? 4 : 2;
    if (distance(hero, enemy) > range) return false;
    if (type === "mark") {
      if (hero.id !== 0) return false;
      s.markedId = enemy.id;
      return spend(s, { type, hero: hero.id, id: enemy.id }, `棱镜已锁定${enemy.kind === "bulwark" ? "重甲机" : "敌方机体"}。友军下一次命中额外造成一点伤害。`);
    }
    let damage = hero.id === 0 ? 1 : 1;
    if (s.markedId === enemy.id) {
      damage++;
      s.markedId = null;
    }
    if (s.burst > 0) {
      damage++;
      s.burst--;
    }
    enemy.hp -= damage;
    if (enemy.hp <= 0) removeEnemy(s, enemy);
    return spend(s, { type, hero: hero.id, id: enemy.id, damage }, enemy.hp <= 0 ? "精准命中，敌方单位离线。" : `命中装甲，剩余耐久 ${enemy.hp}。`);
  }
  if (type === "leap" && hero.id === 1) {
    const x = command.x, y = command.y;
    const dx = x - hero.x, dy = y - hero.y;
    if (Math.abs(dx) + Math.abs(dy) !== 2 || (dx !== 0 && dy !== 0) || !inside(s, x, y)) return false;
    const enemy = at(s.enemies, hero.x + dx / 2, hero.y + dy / 2);
    if (!enemy || at(s.heroes.filter((item) => item.id !== hero.id), x, y) || at(s.enemies, x, y)) return false;
    const front = frontFor(s.sector);
    if (x === front.core[0] && y === front.core[1]) return false;
    if (x === s.hazard.x && y === s.hazard.y) return lose(s, "越敌落点落在熔融轨段。任务终止；重新部署时绕开红色热区。");
    const from = tile(hero.x, hero.y);
    hero.x = x;
    hero.y = y;
    enemy.hp -= 2;
    if (enemy.hp <= 0) removeEnemy(s, enemy);
    return spend(s, { type, hero: hero.id, id: enemy.id, from, to: tile(x, y), damage: 2 }, enemy.hp <= 0 ? "壁垒越敌破阵，敌机被直接移除。" : "越敌冲击击穿两层装甲中的一层。" );
  }
  if (type === "brace" && hero.id === 1) {
    if (s.guard >= 2) return false;
    s.guard++;
    return spend(s, { type, hero: hero.id }, "壁垒为炉心架起一层拦截盾。" );
  }
  return false;
}

export function advance(s, choice) {
  if (s.phase !== "clear" || s.sector >= fronts.length - 1) return false;
  if (choice === "repair") s.core = Math.min(s.maxCore, s.core + 1);
  else if (choice === "capacitor") s.burst = Math.min(2, s.burst + 1);
  else return false;
  s.sector++;
  const front = frontFor(s.sector);
  s.width = front.width;
  s.height = front.height;
  s.budget = front.budget;
  s.round = 1;
  s.active = 0;
  s.markedId = null;
  s.heroes = units(front);
  s.enemies = foes(front, s.sector);
  s.hazard = tile(...front.hazard);
  s.phase = "live";
  s.notice = choice === "repair" ? "炉心修复一点。前线扩展至升链厂。" : "电容充能完成，下一次命中额外造成一点伤害。前线扩展至升链厂。";
  return true;
}

export function togglePause(s) {
  if (s.phase === "live") s.phase = "paused";
  else if (s.phase === "paused") s.phase = "live";
  else return false;
  return true;
}

export function restart() {
  return create();
}

export function validState(s) {
  if (!s || typeof s !== "object" || !["ready", "live", "paused", "clear", "won", "lost"].includes(s.phase)) return false;
  if (!Number.isInteger(s.sector) || s.sector < 0 || s.sector >= fronts.length) return false;
  const front = fronts[s.sector];
  if (s.width !== front.width || s.height !== front.height || !Number.isInteger(s.budget) || s.budget < 0 || s.budget > 8) return false;
  if (!Number.isInteger(s.core) || s.core < 0 || s.core > 4 || !Number.isInteger(s.guard) || s.guard < 0 || s.guard > 2 || !Number.isInteger(s.burst) || s.burst < 0 || s.burst > 2) return false;
  if (!Number.isInteger(s.active) || ![0, 1].includes(s.active) || !Number.isInteger(s.round) || s.round < 1 || s.round > 8) return false;
  if (!Array.isArray(s.heroes) || s.heroes.length !== 2 || !s.heroes.every((h, i) => h.id === i && inside(s, h.x, h.y) && Number.isInteger(h.hp) && h.hp >= 0 && h.hp <= 2)) return false;
  if (!Array.isArray(s.enemies) || s.enemies.length > 8 || !s.enemies.every((e) => Number.isInteger(e.id) && ["raider", "bulwark", "drone"].includes(e.kind) && inside(s, e.x, e.y) && Number.isInteger(e.hp) && e.hp > 0 && e.hp <= e.maxHp && typeof e.windup === "boolean")) return false;
  if (!s.hazard || !inside(s, s.hazard.x, s.hazard.y)) return false;
  if (s.markedId !== null && !Number.isInteger(s.markedId)) return false;
  if (!Number.isInteger(s.actions) || s.actions < 0 || s.actions > 100 || !Number.isInteger(s.kills) || s.kills < 0 || s.kills > 100) return false;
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
