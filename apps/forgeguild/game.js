// Pure turn rules for a saved, three-stage guild raid in a partitioned arena.
export const CREW = [
  { id: "driver", name: "车手", mark: "驾" },
  { id: "striker", name: "斩手", mark: "斩" },
  { id: "warden", name: "护卫", mark: "护" },
];

export const UPGRADES = [
  { id: "ram", title: "磁轨冲角", text: "动力车撞击额外破甲一点。" },
  { id: "blade", title: "合金刃网", text: "斩手命中额外破甲一点。" },
  { id: "dome", title: "双层炉穹", text: "炉心护盾上限加一，并立即补满。" },
  { id: "capacitor", title: "蓄热匣", text: "辉流上限加二，立即补充两点。" },
];

const ORDER = CREW.map((role) => role.id);
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const key = ({ x, y }) => `${x},${y}`;
const same = (a, b) => a.x === b.x && a.y === b.y;
const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function random(seed) {
  let value = Number(seed) >>> 0 || 1;
  return () => (value = (Math.imul(1664525, value) + 1013904223) >>> 0) / 4294967296;
}

function makeStage(seed, stage, size) {
  const rng = random((seed ^ (stage * 0x45d9f3b)) >>> 0);
  const center = Math.floor(size / 2);
  const low = 1 + Math.floor(rng() * (center - 1));
  const high = center + 2 + Math.floor(rng() * (size - center - 3));
  const lowAcross = 1 + Math.floor(rng() * (center - 1));
  const highAcross = center + 2 + Math.floor(rng() * (size - center - 3));
  return {
    stage,
    size,
    center,
    gates: { verticalY: [low, high], horizontalX: [lowAcross, highAcross] },
    hazard: { x: stage === 1 ? 0 : size - 1, y: 1 + Math.floor(rng() * (size - 2)), warning: true },
    powerSite: stage % 2 ? { x: 1, y: center + 1 } : { x: size - 2, y: center },
  };
}

export function createRun(seed = 103) {
  const value = Number(seed) >>> 0 || 103;
  const stage = makeStage(value, 1, 7);
  const c = stage.center;
  return {
    seed: value,
    phase: "opening",
    round: 1,
    stage: 1,
    size: 7,
    center: c,
    gates: stage.gates,
    hazard: stage.hazard,
    powerSite: stage.powerSite,
    units: {
      driver: { x: 1, y: c },
      striker: { x: 5, y: c + 1 },
      warden: { x: c, y: 5 },
    },
    core: { x: c, y: c, hp: 6, maxHp: 6, shield: 0, maxShield: 2 },
    boss: { x: c, y: 0, hp: 12, maxHp: 12, armor: 2, maxArmor: 2 },
    enemies: [],
    order: ORDER.slice(),
    acted: [],
    charge: 2,
    maxCharge: 4,
    upgrades: [],
    offers: [],
    siteUsed: false,
    message: "排好三位队员的行动序。红色熔口会在预警后亮起，进入亮红格立即结束远征。",
    log: ["炉盟进入第七铸区。公会炉心和敌会铸星师的入口已标出。"],
  };
}

function clone(run) {
  return structuredClone(run);
}

function note(run, text) {
  run.log.unshift(text);
  run.log.length = Math.min(run.log.length, 6);
}

export function isHazard(run, point) {
  return run.hazard.x === point.x && run.hazard.y === point.y && !run.hazard.warning;
}

export function openStep(run, from, to) {
  if (manhattan(from, to) !== 1 || to.x < 0 || to.y < 0 || to.x >= run.size || to.y >= run.size) return false;
  const verticalGates = run.gates.verticalY;
  if (from.x === run.center && to.x === run.center + 1 && !verticalGates.includes(from.y)) return false;
  if (from.x === run.center + 1 && to.x === run.center && !verticalGates.includes(from.y)) return false;
  const horizontalGates = run.gates.horizontalX;
  if (from.y === run.center && to.y === run.center + 1 && !horizontalGates.includes(from.x)) return false;
  if (from.y === run.center + 1 && to.y === run.center && !horizontalGates.includes(from.x)) return false;
  return true;
}

export function route(run, from, to, blocked = new Set()) {
  const queue = [[from]];
  const seen = new Set([key(from)]);
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const path = queue[cursor];
    const current = path.at(-1);
    if (same(current, to)) return path;
    const next = [
      { x: current.x + 1, y: current.y }, { x: current.x - 1, y: current.y },
      { x: current.x, y: current.y + 1 }, { x: current.x, y: current.y - 1 },
    ];
    for (const point of next) {
      const id = key(point);
      if (seen.has(id) || (blocked.has(id) && !same(point, to)) || isHazard(run, point) || !openStep(run, current, point)) continue;
      seen.add(id);
      queue.push([...path, point]);
    }
  }
  return null;
}

export function setOrder(run, order) {
  if (run.phase !== "play" || run.acted.length || !Array.isArray(order)) return run;
  if (order.length !== ORDER.length || new Set(order).size !== ORDER.length || order.some((id) => !ORDER.includes(id))) return run;
  const next = clone(run);
  next.order = order.slice();
  next.message = `行动序已调整：${next.order.map((id) => CREW.find((role) => role.id === id).name).join(" → ")}。`;
  return next;
}

function spawnEnemy(run) {
  if (run.round % 2 !== 1) return;
  const edge = (run.seed + run.round * 3 + run.stage) % 4;
  const points = [
    { x: 0, y: run.center }, { x: run.size - 1, y: run.center },
    { x: run.center, y: 0 }, { x: run.center, y: run.size - 1 },
  ];
  const candidates = Array.from({ length: 4 }, (_, offset) => points[(edge + offset) % 4]);
  const point = candidates.find((candidate) =>
    !same(candidate, run.hazard) && !Object.values(run.units).some((unit) => same(unit, candidate))
    && !same(run.core, candidate) && !same(run.boss, candidate)
    && !run.enemies.some((enemy) => same(enemy, candidate)));
  if (!point) return;
  run.enemies.push({ id: `raider-${run.round}`, ...point, hp: run.stage > 1 ? 2 : 1, maxHp: run.stage > 1 ? 2 : 1 });
  const side = points.findIndex((candidate) => same(candidate, point));
  note(run, `敌会突击手从 ${side === 0 ? "西" : side === 1 ? "东" : side === 2 ? "北" : "南"} 门进入。目标线指向炉心。`);
}

function damageBoss(run, amount, source) {
  let remaining = amount;
  if (run.boss.armor > 0) {
    const stripped = Math.min(run.boss.armor, remaining);
    run.boss.armor -= stripped;
    remaining -= stripped;
    if (stripped) note(run, `${source}击碎铸星师 ${stripped} 层护甲。`);
  }
  if (remaining > 0) {
    run.boss.hp = Math.max(0, run.boss.hp - remaining);
    note(run, `${source}命中铸星师，耐久 ${run.boss.hp}/${run.boss.maxHp}。`);
  }
}

function enemyStep(run, enemy) {
  const occupied = new Set([
    ...Object.values(run.units).map(key), key(run.core), ...run.enemies.filter((item) => item.id !== enemy.id).map(key),
  ]);
  const path = route(run, enemy, run.core, occupied);
  if (!path) {
    note(run, "突击手前路被堵，停在当前格等待下一轮。");
    return false;
  }
  if (path.length <= 2) {
    if (run.core.shield > 0) {
      run.core.shield--;
      note(run, "穹顶挡下一次炉心冲击。");
    } else {
      run.core.hp--;
      note(run, `敌影撞击炉心，完整度 ${run.core.hp}/${run.core.maxHp}。`);
    }
    return true;
  }
  enemy.x = path[1].x;
  enemy.y = path[1].y;
  return false;
}

function shiftArena(run) {
  run.stage++;
  run.size += 2;
  for (const point of [...Object.values(run.units), run.core, run.boss, ...run.enemies]) {
    point.x++;
    point.y++;
  }
  const next = makeStage(run.seed, run.stage, run.size);
  run.center = next.center;
  run.gates = next.gates;
  run.hazard = next.hazard;
  run.powerSite = next.powerSite;
  run.siteUsed = false;
  run.boss.armor = Math.min(run.boss.maxArmor + 2, run.boss.armor + 1);
  run.boss.maxArmor = Math.max(run.boss.maxArmor, run.boss.armor);
  note(run, `熔炉竞技场扩张为 ${run.size}×${run.size}。新门位和红色熔口已标出。`);
}

function offers(run) {
  const available = UPGRADES.filter((item) => !run.upgrades.includes(item.id));
  const rng = random(run.seed * 97 + run.round * 211);
  const shuffled = available.slice();
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled.slice(0, 3).map((item) => item.id);
}

function finishRound(run) {
  for (const enemy of [...run.enemies]) {
    const hit = enemyStep(run, enemy);
    if (hit) run.enemies = run.enemies.filter((item) => item.id !== enemy.id);
    if (run.core.hp <= 0) {
      run.phase = "lost";
      run.message = "公会炉心熄灭。下次可以更早移动车队，或把护卫排在攻击者前面。";
      return run;
    }
  }
  run.hazard.warning = false;
  if (run.round % 3 === 0) {
    if (run.core.shield > 0) {
      run.core.shield--;
      note(run, "铸星师的红线冲击消耗了一层炉穹。");
    } else {
      run.core.hp--;
      note(run, `铸星师的红线击中炉心，完整度 ${run.core.hp}/${run.core.maxHp}。`);
      if (run.core.hp <= 0) {
        run.phase = "lost";
        run.message = "铸星师击穿炉心。下一局可在红线轮前安排护卫架盾。";
        return run;
      }
    }
  }
  if (run.boss.hp <= 0) {
    run.phase = "won";
    run.message = `铸星师已被击败，炉心完整度 ${run.core.hp}/${run.core.maxHp}。`;
    return run;
  }
  if (run.round >= 12) {
    run.phase = "lost";
    run.message = "第十二轮结束，铸星师仍在场。重开后可调整行动顺序和公会改装。";
    return run;
  }
  if (run.round === 4 || run.round === 8) {
    shiftArena(run);
    run.phase = "draft";
    run.offers = offers(run);
    run.message = `第 ${run.round} 轮结束。选择公会模块，再进入扩张后的分区竞技场。`;
    return run;
  }
  run.round++;
  run.acted = [];
  run.message = `第 ${run.round} 轮开始。三位队员各行动一次，敌会将在整轮结束后推进。`;
  spawnEnemy(run);
  return run;
}

function finishAction(run, role, message) {
  run.acted.push(role);
  run.message = message;
  if (run.acted.length === ORDER.length) finishRound(run);
  return run;
}

function occupiedByUnit(run, point, role) {
  return Object.entries(run.units).some(([id, unit]) => id !== role && same(unit, point));
}

export function start(run) {
  if (run.phase !== "opening") return run;
  const next = clone(run);
  next.phase = "play";
  next.message = "红线已标出敌会计划。拖动队员卡调整行动序，再安排第一次攻势。";
  spawnEnemy(next);
  return next;
}

export function act(run, role, action, target = null, perfect = false, boost = false) {
  if (run.phase !== "play" || !ORDER.includes(role) || run.acted.includes(role)) return run;
  if (role !== run.order[run.acted.length]) return run;
  const next = clone(run);
  if (role === "driver" && action === "drive") {
    if (!target || !Number.isInteger(target.x) || !Number.isInteger(target.y)) return run;
    const origin = next.units.driver;
    if (origin.x !== target.x && origin.y !== target.y) return run;
    const distance = manhattan(origin, target);
    const reach = 2 + Number(perfect) + Number(boost);
    if (distance < 1 || distance > reach || (boost && next.charge < 1)) return run;
    const sign = origin.x !== target.x ? Math.sign(target.x - origin.x) : Math.sign(target.y - origin.y);
    const dx = origin.x === target.x ? 0 : sign;
    const dy = origin.y === target.y ? 0 : sign;
    if (boost) next.charge--;
    let point = { ...origin };
    for (let step = 0; step < distance; step++) {
      const cell = { x: point.x + dx, y: point.y + dy };
      if (!openStep(next, point, cell) || occupiedByUnit(next, cell, role)) return run;
      if (same(next.core, cell)) return run;
      if (isHazard(next, cell)) {
        next.phase = "lost";
        next.message = "动力车驶入已亮红的熔口，炉盟远征立即结束。";
        note(next, "驾驶路径触及致命熔口。");
        return next;
      }
      const enemy = next.enemies.find((item) => same(item, cell));
      if (enemy) {
        enemy.hp -= 1 + Number(perfect) + Number(next.upgrades.includes("ram"));
        if (enemy.hp <= 0) {
          next.enemies = next.enemies.filter((item) => item.id !== enemy.id);
          point = cell;
          note(next, "动力车冲角击散一名突击手。");
        } else {
          note(next, `动力车撞中突击手，剩余耐久 ${enemy.hp}。`);
        }
        break;
      }
      if (same(next.boss, cell)) {
        damageBoss(next, 1 + Number(perfect) + Number(next.upgrades.includes("ram")), "动力车冲角");
        break;
      }
      point = cell;
    }
    next.units.driver = point;
    if (same(point, next.powerSite) && !next.siteUsed) {
      next.charge = Math.min(next.maxCharge, next.charge + 1);
      next.siteUsed = true;
      note(next, "车队接入工坊端口，回收一点辉流。");
    }
    return finishAction(next, role, perfect ? "动力车踩中金拍，额外驶出一格并增强冲角。" : "车队沿安全轨道驶入新位置。");
  }
  if (role === "striker" && action === "move") {
    const origin = next.units.striker;
    if (!target || !openStep(next, origin, target) || occupiedByUnit(next, target, role)
      || next.enemies.some((enemy) => same(enemy, target)) || same(next.boss, target) || same(next.core, target)) return run;
    if (isHazard(next, target)) {
      next.phase = "lost";
      next.message = "斩手踏入已亮红的熔口，炉盟远征立即结束。";
      note(next, "斩手移动进入致命熔口。");
      return next;
    }
    next.units.striker = { ...target };
    return finishAction(next, role, "斩手穿过一格安全通道，靠近敌会目标。");
  }
  if (role === "striker" && action === "strike") {
    const enemy = next.enemies.find((item) => item.id === target);
    const destination = enemy ?? (target === "boss" ? next.boss : null);
    if (!destination || manhattan(next.units.striker, destination) > 2 || !route(next, next.units.striker, destination)) return run;
    const damage = 1 + Number(perfect) + Number(next.upgrades.includes("blade"));
    if (target === "boss") damageBoss(next, damage, "斩手");
    else {
      destination.hp -= damage;
      if (destination.hp <= 0) {
        next.enemies = next.enemies.filter((item) => item.id !== destination.id);
        note(next, "斩手击散一名敌会突击手。");
      } else note(next, `斩手命中突击手，剩余耐久 ${destination.hp}。`);
    }
    return finishAction(next, role, perfect ? `金拍命中，造成 ${damage} 点破甲。` : `斩手完成攻击，造成 ${damage} 点伤害。`);
  }
  if (role === "warden" && action === "move") {
    const origin = next.units.warden;
    if (!target || !openStep(next, origin, target) || occupiedByUnit(next, target, role)
      || next.enemies.some((enemy) => same(enemy, target)) || same(next.boss, target) || same(next.core, target)) return run;
    if (isHazard(next, target)) {
      next.phase = "lost";
      next.message = "护卫踏入已亮红的熔口，炉盟远征立即结束。";
      note(next, "护卫移动进入致命熔口。");
      return next;
    }
    next.units.warden = { ...target };
    return finishAction(next, role, "护卫占住一格安全位置，行动仍会让敌会推进。");
  }
  if (role === "warden" && action === "guard") {
    if (target !== "core") return run;
    if (next.core.shield < next.core.maxShield) {
      next.core.shield = Math.min(next.core.maxShield, next.core.shield + 1 + Number(perfect));
      return finishAction(next, role, perfect ? "金拍架盾，炉心穹顶增加两层。" : "炉心穹顶增加一层。" );
    }
    if (next.core.hp < next.core.maxHp) {
      next.core.hp++;
      return finishAction(next, role, "护盾已满，护卫修复一点炉心完整度。" );
    }
    if (next.charge < next.maxCharge) next.charge++;
    return finishAction(next, role, "炉心和辉流均充足；护卫稳住穹顶并结束行动。" );
  }
  return run;
}

export function chooseUpgrade(run, id) {
  if (run.phase !== "draft" || !run.offers.includes(id) || run.upgrades.includes(id)) return run;
  const next = clone(run);
  next.upgrades.push(id);
  if (id === "dome") {
    next.core.maxShield++;
    next.core.shield = next.core.maxShield;
  } else if (id === "capacitor") {
    next.maxCharge += 2;
    next.charge = Math.min(next.maxCharge, next.charge + 2);
  }
  next.round++;
  next.acted = [];
  next.offers = [];
  next.phase = "play";
  next.message = `已安装「${UPGRADES.find((item) => item.id === id)?.title}」。第 ${next.round} 轮开始。`;
  spawnEnemy(next);
  return next;
}

export function expectedRole(run) {
  return run.order[run.acted.length] ?? null;
}

export function remainingRoles(run) {
  return run.order.slice(run.acted.length);
}
