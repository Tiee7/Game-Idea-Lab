// Cloud Anvil Expedition: compact real-time action-RPG rules.
export const HEROES = Object.freeze([
  { id: "mira", name: "米拉·折风", role: "领航员", sigil: "风", color: "#74d5cb", hp: 4, speed: 3.25, range: 1.2, damage: 1, trait: "闪避冲刺距离更远，冷却更短。" },
  { id: "tor", name: "托尔·石帆", role: "护阵者", sigil: "盾", color: "#d7b677", hp: 5, speed: 2.7, range: 1.25, damage: 2, trait: "近战重击；护阵能挡住一次来袭。" },
  { id: "orin", name: "奥林·炉匠", role: "造岛师", sigil: "砧", color: "#e6926f", hp: 4, speed: 2.8, range: 1.2, damage: 1, trait: "靠近晶脉时采集更快，合金产量 +1。" },
  { id: "yara", name: "雅拉·远弧", role: "巡航射手", sigil: "弧", color: "#b5a2e5", hp: 3, speed: 3, range: 4.2, damage: 1, trait: "直线远射；攻击距离更远，生命较少。" },
  { id: "nemea", name: "涅弥娅·回声", role: "医护官", sigil: "铃", color: "#efc8a1", hp: 4, speed: 2.85, range: 1.15, damage: 1, trait: "急救技能恢复一名附近队员 2 点生命。" },
]);

export const ISLANDS = Object.freeze([
  {
    name: "铜帆栈岛", title: "起锚台", timeLimit: 115,
    start: [[2.6, 5.8], [3.5, 6], [4.4, 5.8]], exit: { x: 3.5, y: 0.6 }, nodes: [{ x: 1.05, y: 3.9 }, { x: 5.95, y: 3.9 }],
    rocks: [{ x: 3.5, y: 3 }, { x: 4.1, y: 3.5 }],
    enemies: [{ kind: "drifter", x: 1.2, y: 1.2 }, { kind: "sentry", x: 5.8, y: 1.3 }, { kind: "drifter", x: 3.5, y: 2.0 }],
  },
  {
    name: "琉璃盘岛", title: "风眼矿台", timeLimit: 130,
    start: [[2.6, 5.8], [3.5, 6], [4.4, 5.8]], exit: { x: 3.5, y: 0.6 }, nodes: [{ x: 1.05, y: 3.0 }, { x: 5.95, y: 3.0 }],
    rocks: [{ x: 2.5, y: 2.4 }, { x: 4.5, y: 2.4 }, { x: 3.5, y: 4.0 }],
    enemies: [{ kind: "drifter", x: 1.1, y: 1.1 }, { kind: "sentry", x: 5.9, y: 1.1 }, { kind: "drifter", x: 2.0, y: 2.5 }, { kind: "drifter", x: 5.0, y: 2.5 }],
  },
  {
    name: "天衡锻岛", title: "云砧核心", timeLimit: 150,
    start: [[2.6, 0.9], [3.5, 0.65], [4.4, 0.9]], exit: { x: 3.5, y: 6.1 }, nodes: [{ x: 1.05, y: 2.8 }, { x: 5.95, y: 2.8 }],
    rocks: [{ x: 3.5, y: 3.6 }, { x: 2.5, y: 4.2 }, { x: 4.5, y: 4.2 }],
    enemies: [{ kind: "drifter", x: 1.2, y: 5.2 }, { kind: "sentry", x: 5.8, y: 5.2 }, { kind: "drifter", x: 2.2, y: 4.9 }, { kind: "drifter", x: 4.8, y: 4.9 }, { kind: "breaker", x: 3.5, y: 5.6 }],
  },
]);

export const UPGRADES = Object.freeze([
  { id: "foundry", name: "恒燃炉芯", sigil: "⌁", color: "#ea9d71", text: "每处晶脉多产出 1 份合金。" },
  { id: "plating", name: "风铠护层", sigil: "◈", color: "#88d8ca", text: "全队最大生命 +1，并恢复 1 点。" },
  { id: "winch", name: "云索回卷", sigil: "↗", color: "#baa8e8", text: "闪避冲刺距离 +0.7 格。" },
]);

export const CREW_SIZE = 3;
const TYPES = Object.freeze({
  drifter: { name: "裂岛追行者", hp: 3, damage: 1, reach: 1.05, speed: 1.2, score: 140 },
  sentry: { name: "浮晶弩台", hp: 3, damage: 1, reach: 5.1, speed: 0, score: 190 },
  breaker: { name: "锻岛破界者", hp: 9, damage: 2, reach: 1.25, speed: 0.78, score: 720 },
});
const clone = (s) => ({
  ...s,
  crew: s.crew.map((u) => ({ ...u })), enemies: s.enemies.map((e) => ({ ...e })),
  mined: [...s.mined], warnings: s.warnings.map((w) => ({ ...w, cell: { ...w.cell } })),
  options: [...s.options], upgrades: [...s.upgrades],
});
const key = (p) => `${Math.round(p.x * 10) / 10},${Math.round(p.y * 10) / 10}`;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const inside = (p) => p.x >= 0.2 && p.y >= 0.2 && p.x <= 6.8 && p.y <= 6.8;
const mapOf = (s) => ISLANDS[s.island];
const alive = (s) => s.crew.filter((u) => u.hp > 0);
const heroById = (id) => HEROES.find((u) => u.id === id);

export function create() {
  return {
    phase: "draft", island: 0, crew: [], enemies: [], mined: [], warnings: [],
    activeId: null, alloy: 0, score: 0, kills: 0, record: 0, time: ISLANDS[0].timeLimit,
    selectedUpgrade: null, options: [], upgrades: [], mining: 0, mineNode: null,
    message: "选三名云砧队员，带他们穿过三座浮岛。",
  };
}

export function selectHero(state, id) {
  if (state.phase !== "draft" || state.crew.some((u) => u.id === id) || state.crew.length >= CREW_SIZE) return state;
  const template = heroById(id);
  if (!template) throw new Error(`Unknown operator: ${id}`);
  const next = clone(state); const pos = ISLANDS[0].start[next.crew.length];
  next.crew.push({ ...template, x: pos[0], y: pos[1], maxHp: template.hp, guard: 0, attackCd: 0, dashCd: 0, healCd: 0, facingX: 0, facingY: -1 });
  next.message = next.crew.length === CREW_SIZE ? "三人编队就位。靠近晶脉时按住采矿，再决定何时清敌和撤离。" : "再选一位队员；采矿、重击、远射与急救各有取舍。";
  return next;
}

export function removeHero(state, id) {
  if (state.phase !== "draft") return state;
  const next = clone(state); const i = next.crew.findIndex((u) => u.id === id);
  if (i < 0) return state;
  next.crew.splice(i, 1); next.crew.forEach((u, n) => { u.x = ISLANDS[0].start[n][0]; u.y = ISLANDS[0].start[n][1]; });
  return next;
}

function makeEnemies(index) {
  return ISLANDS[index].enemies.map((e, i) => ({
    id: `i${index}-e${i}`, ...e, ...TYPES[e.kind], maxHp: TYPES[e.kind].hp,
    windup: 0, cooldown: 0.45 + (i % 3) * 0.22, aimX: e.x, aimY: e.y, targetId: null, flash: 0,
  }));
}

function warn(state) {
  state.warnings = state.enemies.filter((e) => e.windup > 0).map((e) => ({
    enemyId: e.id, unitId: e.targetId, cell: { x: e.aimX, y: e.aimY }, damage: e.damage,
  }));
}

export function start(state) {
  if (state.phase !== "draft" || state.crew.length !== CREW_SIZE) return state;
  const next = clone(state); next.phase = "live"; next.island = 0; next.time = ISLANDS[0].timeLimit;
  next.enemies = makeEnemies(0); next.activeId = next.crew[0].id; next.mined = []; next.mining = 0;
  next.message = "晶脉与敌人都在岛上。按住方向键走位；先清敌还是冒险采矿，由你决定。";
  warn(next); return next;
}

export function setActive(state, id) {
  if (state.phase !== "live" || !state.crew.some((u) => u.id === id && u.hp > 0)) return state;
  const next = clone(state); next.activeId = id; next.mining = 0; next.mineNode = null;
  next.message = `${heroById(id).name}已接管前线。其他队员会自动跟进并压制附近敌人。`;
  return next;
}

function clearRay(a, b, rocks) {
  const n = Math.max(1, Math.ceil(dist(a, b) * 4));
  for (let i = 1; i < n; i++) {
    const t = i / n; const x = a.x + (b.x - a.x) * t; const y = a.y + (b.y - a.y) * t;
    if (rocks.some((r) => Math.hypot(x - r.x, y - r.y) < 0.42)) return false;
  }
  return true;
}

function damageEnemy(state, enemy, amount, source) {
  if (!state.enemies.includes(enemy)) return;
  enemy.hp -= amount; enemy.flash = 0.16;
  if (enemy.hp > 0) state.message = `${source}命中${enemy.name}，剩余 ${enemy.hp} 点耐久。`;
  if (enemy.hp <= 0) {
    state.enemies = state.enemies.filter((e) => e.id !== enemy.id); state.kills += 1; state.score += enemy.score;
    state.message = `${source}击毁${enemy.name}。`;
  }
}

function attackWithUnit(state, unit) {
  if (unit.attackCd > 0) return false;
  const range = unit.range;
  const target = state.enemies.filter((enemy) => {
    const dx = enemy.x - unit.x; const dy = enemy.y - unit.y; const d = Math.hypot(dx, dy);
    const dot = d < 0.001 ? 1 : (dx * unit.facingX + dy * unit.facingY) / d;
    return d <= range && dot >= 0.08 && (unit.id !== "yara" || clearRay(unit, enemy, mapOf(state).rocks));
  }).sort((a, b) => dist(unit, a) - dist(unit, b))[0];
  if (!target) return false;
  damageEnemy(state, target, unit.damage + (unit.id === "tor" ? 1 : 0), unit.name);
  unit.attackCd = unit.id === "tor" ? 0.72 : 0.48;
  return true;
}

export function act(state, action) {
  if (state.phase !== "live") return state;
  const next = clone(state); const unit = next.crew.find((u) => u.id === next.activeId && u.hp > 0);
  if (!unit) return state;
  const map = mapOf(next);
  if (action === "attack") {
    return attackWithUnit(next, unit) ? next : state;
  }
  if (action === "dash") {
    if (unit.dashCd > 0) return state;
    const length = (unit.id === "mira" ? 2.55 : 1.75) + (next.upgrades.includes("winch") ? 0.7 : 0);
    const tx = Math.max(0.3, Math.min(6.7, unit.x + unit.facingX * length));
    const ty = Math.max(0.3, Math.min(6.7, unit.y + unit.facingY * length));
    if (!inside({ x: tx, y: ty }) || map.rocks.some((r) => dist({ x: tx, y: ty }, r) < 0.6)) return state;
    unit.x = tx; unit.y = ty; unit.dashCd = unit.id === "mira" ? 2.1 : 3.1; next.mining = 0; next.mineNode = null;
    next.message = `${unit.name}闪步离开敌方落点。`; return next;
  }
  if (action === "guard") {
    if (unit.id !== "tor" || unit.guard > 0) return state;
    unit.guard = 1.35; next.message = "托尔展开护阵，可挡住一次即将命中的攻击。"; return next;
  }
  if (action === "heal") {
    if (unit.id !== "nemea" || unit.healCd > 0) return state;
    const patient = alive(next).filter((u) => u.hp < u.maxHp && dist(unit, u) <= 2.5).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (!patient) return state;
    patient.hp = Math.min(patient.maxHp, patient.hp + 2); unit.healCd = 8; next.message = `${patient.name}恢复 2 点生命。`; return next;
  }
  if (action === "mine") {
    const node = map.nodes.find((n) => !next.mined.some((m) => m.id === key(n)) && dist(unit, n) <= 0.8);
    if (!node) { next.message = "走到仍发光的晶脉旁，再按住采矿。"; return next; }
    next.mineNode = key(node); next.mining = Math.min(1, next.mining + 0.42);
    if (next.mining >= 1) {
      next.mined.push({ id: key(node) }); next.alloy += 1 + (unit.id === "orin" ? 1 : 0) + (next.upgrades.includes("foundry") ? 1 : 0);
      next.score += 250; next.mining = 0; next.mineNode = null; next.message = `${unit.name}采回晶脉合金。`;
    } else next.message = `正在采矿 ${Math.round(next.mining * 100)}%。离开晶脉会中断。`;
    return next;
  }
  if (action === "extract") {
    if (next.enemies.length || next.mined.length < map.nodes.length || dist(unit, map.exit) > 0.82) {
      next.message = "先采完两处晶脉、清除敌人，再靠近航路闸撤离。"; return next;
    }
    next.score += Math.max(0, Math.floor(next.time)) * 4 + alive(next).reduce((sum, u) => sum + u.hp * 30, 0);
    if (next.island === ISLANDS.length - 1) {
      next.phase = "won"; next.message = `云砧核心已回收。三座浮岛撤离成功，击退 ${next.kills} 个敌人。`;
    } else {
      next.phase = "upgrade"; next.options = UPGRADES.map((u) => u.id); next.message = `${map.name}撤离成功。选择一件远征改装。`;
    }
    return next;
  }
  return state;
}

function moveUnit(unit, dx, dy, dt, map) {
  const mag = Math.hypot(dx, dy); if (mag < 0.001) return;
  dx /= mag; dy /= mag; unit.facingX = dx; unit.facingY = dy;
  const speed = unit.speed * (unit.guard > 0 ? 0.75 : 1);
  const p = { x: unit.x + dx * speed * dt, y: unit.y + dy * speed * dt };
  if (inside(p) && !map.rocks.some((r) => dist(p, r) < 0.56)) { unit.x = p.x; unit.y = p.y; }
}

function nearest(crew, unit) { return crew.filter((u) => u.hp > 0).sort((a, b) => dist(a, unit) - dist(b, unit))[0] ?? null; }

function enemyStep(state, enemy, dt, map) {
  enemy.flash = Math.max(0, enemy.flash - dt); enemy.cooldown -= dt;
  if (enemy.windup > 0) {
    enemy.windup -= dt;
    if (enemy.windup <= 0) {
      const target = state.crew.find((u) => u.id === enemy.targetId && u.hp > 0);
      if (target && dist(target, { x: enemy.aimX, y: enemy.aimY }) <= 0.8) {
        if (target.guard > 0) { target.guard = 0; state.message = `${target.name}用护阵挡下了冲击。`; }
        else { target.hp = Math.max(0, target.hp - enemy.damage); state.message = `${target.name}被${enemy.name}击中。`; }
      }
      enemy.cooldown = enemy.kind === "sentry" ? 2.8 : 1.55;
    }
    return;
  }
  const target = nearest(state.crew, enemy); if (!target) return;
  const d = dist(enemy, target);
  if (d <= enemy.reach && enemy.cooldown <= 0) {
    enemy.targetId = target.id; enemy.aimX = target.x; enemy.aimY = target.y; enemy.windup = enemy.kind === "sentry" ? 0.85 : 0.62;
    return;
  }
  if (enemy.kind === "sentry" || d < 0.001) return;
  const dx = (target.x - enemy.x) / d; const dy = (target.y - enemy.y) / d;
  const p = { x: enemy.x + dx * enemy.speed * dt, y: enemy.y + dy * enemy.speed * dt };
  if (inside(p) && !map.rocks.some((r) => dist(p, r) < 0.55)) { enemy.x = p.x; enemy.y = p.y; }
}

function companionStep(state, unit, dt, map, active) {
  unit.attackCd = Math.max(0, unit.attackCd - dt); unit.guard = Math.max(0, unit.guard - dt);
  unit.healCd = Math.max(0, unit.healCd - dt); unit.dashCd = Math.max(0, unit.dashCd - dt);
  if (unit.id === state.activeId) return;
  const d = dist(unit, active);
  if (d > 1.35) moveUnit(unit, active.x - unit.x, active.y - unit.y, dt * Math.min(1, d - 0.3), map);
  const range = unit.range * (unit.id === "yara" ? 1 : 1.05);
  const target = state.enemies.filter((e) => dist(unit, e) <= range && (unit.id !== "yara" || clearRay(unit, e, map.rocks))).sort((a,b)=>dist(unit,a)-dist(unit,b))[0];
  if (target && unit.attackCd <= 0) { damageEnemy(state, target, unit.damage, unit.name); unit.attackCd = unit.id === "tor" ? 1.05 : 1.3; }
}

export function tick(state, input = {}, dt = 0.05) {
  if (state.phase !== "live") return state;
  const delta = Math.max(0, Math.min(0.08, dt)); const next = clone(state); const map = mapOf(next);
  let active = next.crew.find((u) => u.id === next.activeId && u.hp > 0);
  if (!active) {
    active = alive(next)[0];
    if (!active) { next.phase = "lost"; next.message = "小队全员倒下，远征中断。"; return next; }
    next.activeId = active.id; next.message = `${active.name}接过前线指挥。`;
  }
  next.time = Math.max(0, next.time - delta);
  moveUnit(active, Number(input.dx) || 0, Number(input.dy) || 0, delta, map);
  if (!input.mine) { next.mining = 0; next.mineNode = null; }
  else {
    const node = map.nodes.find((n) => !next.mined.some((m) => m.id === key(n)) && dist(active, n) <= 0.8);
    if (node) {
      if (next.mineNode !== key(node)) { next.mineNode = key(node); next.mining = 0; }
      const speed = active.id === "orin" ? 1.45 : 0.82;
      next.mining += delta * speed;
      if (next.mining >= 1) {
        next.mined.push({ id: key(node) }); next.alloy += 1 + (active.id === "orin" ? 1 : 0) + (next.upgrades.includes("foundry") ? 1 : 0);
        next.score += 250; next.mining = 0; next.mineNode = null; next.message = `${active.name}采回晶脉合金。`;
      }
    } else { next.mining = 0; next.mineNode = null; }
  }
  for (const unit of [...next.crew]) companionStep(next, unit, delta, map, active);
  if (input.attack) attackWithUnit(next, active);
  for (const enemy of [...next.enemies]) enemyStep(next, enemy, delta, map);
  warn(next);
  if (!alive(next).length) { next.phase = "lost"; next.message = "小队全员倒下。换编队、强化装备，或调整清敌与采矿顺序。"; }
  else if (next.time <= 0) { next.phase = "lost"; next.message = "浮岛风暴封锁了航路。可以换编队或更早处理敌人。"; }
  return next;
}

export function chooseUpgrade(state, id) {
  if (state.phase !== "upgrade" || !state.options.includes(id)) return state;
  const next = clone(state); const item = UPGRADES.find((u) => u.id === id);
  next.upgrades.push(id); next.selectedUpgrade = id; next.island += 1; next.time = ISLANDS[next.island].timeLimit;
  if (id === "plating") next.crew.forEach((u) => { u.maxHp += 1; u.hp = Math.min(u.maxHp, u.hp + 1); });
  const cells = ISLANDS[next.island].start;
  next.crew.forEach((u,i) => { u.x=cells[i][0]; u.y=cells[i][1]; u.dashCd=0; u.guard=0; u.attackCd=0.4; });
  next.enemies = makeEnemies(next.island); next.phase = "live"; next.mined = []; next.mining = 0;
  next.message = `${item.name}已装配。第 ${next.island + 1} 座浮岛 · ${ISLANDS[next.island].name}。`;
  warn(next); return next;
}

export function validate(state) {
  return Boolean(state && ["draft", "live", "upgrade", "won", "lost"].includes(state.phase)
    && Number.isInteger(state.island) && state.island >= 0 && state.island < ISLANDS.length
    && Array.isArray(state.crew) && state.crew.length <= CREW_SIZE
    && Array.isArray(state.enemies) && Array.isArray(state.mined)
    && state.crew.every((u) => u.hp >= 0 && u.hp <= u.maxHp)
    && state.enemies.every((e) => e.hp > 0 && e.hp <= e.maxHp));
}
