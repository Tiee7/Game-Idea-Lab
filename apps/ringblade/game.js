export const WORLD = 720;
export const CENTER = WORLD / 2;
export const OPERATORS = [
  { id: "edge", name: "弧刃", callsign: "MORA", style: "扇斩", cooldown: 0.42 },
  { id: "lance", name: "贯线", callsign: "TAL", style: "贯穿", cooldown: 0.55 },
  { id: "ward", name: "脉冲盾", callsign: "IVA", style: "震荡", cooldown: 0.78 },
];
export const PHASES = { white: "白相", black: "黑相" };
export const UPGRADES = {
  edge: { title: "刃距校准", detail: "三类攻击的有效距离 + 24", cost: 2 },
  cell: { title: "熔炉扩容", detail: "能量上限 + 2，并立即补满", cost: 2 },
  core: { title: "炉芯补片", detail: "修复 1 点炉芯完整度", cost: 3 },
};

const clone = (value) => structuredClone(value);
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const length = (x, y) => Math.hypot(x, y);
const phaseFor = (n) => (n % 2 === 0 ? "white" : "black");
const waveCounts = [5, 7, 9];
const waveIntervals = [3.4, 2.9, 2.45];

export function createRun(seed = 119) {
  const run = {
    seed: Number(seed) >>> 0 || 119,
    phase: "ready",
    paused: false,
    wave: 0,
    operator: 0,
    polarity: "white",
    player: { x: CENTER, y: CENTER + 112, health: 3, invulnerable: 0 },
    core: 3,
    maxCore: 3,
    energy: 6,
    maxEnergy: 6,
    salvage: 0,
    score: 0,
    kills: 0,
    rangeBonus: 0,
    attackCooldown: 0,
    switchCooldown: 0,
    phaseCooldown: 0,
    time: 0,
    spawnTimer: 0,
    spawned: 0,
    total: waveCounts[0],
    enemies: [],
    effects: [],
    upgrades: [],
    message: "炉芯待命。沿轨走位，锁定来敌，再切换攻击或相位。",
    result: "",
  };
  return run;
}

export function start(run) {
  if (run.phase !== "ready") return run;
  const next = clone(run);
  next.phase = "play";
  next.paused = false;
  next.message = "第一波进入外环。红线指向炉芯，琥珀线会追逐小队。";
  return next;
}

export function pause(run) {
  if (run.phase !== "play") return run;
  const next = clone(run);
  next.paused = !next.paused;
  next.message = next.paused ? "战斗已暂停。" : "继续守住环炉。";
  return next;
}

export function selectOperator(run, index) {
  if (run.phase !== "play" || !Number.isInteger(index) || index < 0 || index >= OPERATORS.length || index === run.operator) return run;
  const next = clone(run);
  next.operator = index;
  next.message = `切换至 ${OPERATORS[index].name}：${OPERATORS[index].style}。`;
  return next;
}

export function restart() {
  return createRun();
}

function spawn(run) {
  const i = run.spawned;
  const lane = (i * 2 + run.wave * 3 + run.seed % 6) % 6;
  const angle = (lane * Math.PI) / 3 - Math.PI / 2;
  const breaker = i % 3 !== 2;
  const radius = 302 + (i % 2) * 14;
  run.enemies.push({
    id: `${run.wave}-${i}`,
    kind: breaker ? "breaker" : "stalker",
    phase: phaseFor(i + run.wave),
    x: CENTER + Math.cos(angle) * radius,
    y: CENTER + Math.sin(angle) * radius,
    hp: 2,
    radius: breaker ? 18 : 15,
    speed: breaker ? 28 + run.wave * 5 : 43 + run.wave * 7,
    stun: 0,
    lane,
  });
  run.spawned += 1;
  run.message = breaker ? "破炉者沿红色导轨压向炉芯。" : "追猎者转向小队，准备近身冲撞。";
}

function clampPlayer(player) {
  let dx = player.x - CENTER;
  let dy = player.y - CENTER;
  let d = length(dx, dy);
  if (d < 88) {
    if (d < 0.001) { dx = 0; dy = 1; d = 1; }
    player.x = CENTER + (dx / d) * 88;
    player.y = CENTER + (dy / d) * 88;
  }
  dx = player.x - CENTER;
  dy = player.y - CENTER;
  d = length(dx, dy);
  if (d > 306) {
    player.x = CENTER + (dx / d) * 306;
    player.y = CENTER + (dy / d) * 306;
  }
}

function operatorGeometry(operator, range, enemy, player, angle) {
  const dx = enemy.x - player.x;
  const dy = enemy.y - player.y;
  const d = length(dx, dy);
  if (operator === 0) {
    if (d > range || d < 1) return false;
    const diff = Math.atan2(Math.sin(Math.atan2(dy, dx) - angle), Math.cos(Math.atan2(dy, dx) - angle));
    return Math.abs(diff) <= 0.94;
  }
  if (operator === 1) {
    if (d > range || d < 1) return false;
    const ux = Math.cos(angle);
    const uy = Math.sin(angle);
    const along = dx * ux + dy * uy;
    const across = Math.abs(dx * uy - dy * ux);
    return along > 0 && along <= range && across <= 22;
  }
  return d <= range * 0.72;
}

function addEffect(run, type, angle, power) {
  run.effects.push({ type, angle, power, life: 0.2, x: run.player.x, y: run.player.y });
  if (run.effects.length > 12) run.effects.shift();
}

function attack(run, angle) {
  const operator = run.operator;
  const profile = OPERATORS[operator];
  if (run.attackCooldown > 0 || run.energy < 1) return;
  run.energy -= 1;
  run.attackCooldown = profile.cooldown;
  const range = (operator === 1 ? 304 : operator === 0 ? 136 : 166) + run.rangeBonus;
  let hits = 0;
  const survivors = [];
  for (const enemy of run.enemies) {
    if (!operatorGeometry(operator, range, enemy, run.player, angle)) {
      survivors.push(enemy);
      continue;
    }
    const matched = enemy.phase === run.polarity;
    enemy.hp -= matched ? 2 : 1;
    if (operator === 2) {
      const dx = enemy.x - run.player.x;
      const dy = enemy.y - run.player.y;
      const d = length(dx, dy) || 1;
      enemy.x += (dx / d) * 62;
      enemy.y += (dy / d) * 62;
      enemy.stun = Math.max(enemy.stun, 0.72);
    }
    hits += 1;
    if (enemy.hp <= 0) {
      run.kills += 1;
      run.salvage += 1;
      run.score += matched ? 120 : 80;
      run.energy = Math.min(run.maxEnergy, run.energy + 0.82);
      run.message = matched ? `${profile.name} 对上 ${PHASES[enemy.phase]}，装甲一击贯穿。` : `${profile.name} 击裂外甲；再中一击即可清除。`;
    } else {
      run.message = `${profile.name} 命中${matched ? "护甲内侧" : "外层装甲"}。来敌仍未清除。`;
      survivors.push(enemy);
    }
  }
  run.enemies = survivors;
  addEffect(run, operator === 0 ? "slash" : operator === 1 ? "lance" : "pulse", angle, hits);
  if (!hits) run.message = `${profile.name} 扫过空轨。按敌人相位调整角度或换一名操作员。`;
}

function damagePlayer(run, enemy) {
  if (run.player.invulnerable > 0) return;
  run.player.health -= 1;
  run.player.invulnerable = 0.95;
  const dx = enemy.x - run.player.x;
  const dy = enemy.y - run.player.y;
  const d = length(dx, dy) || 1;
  enemy.x += (dx / d) * 48;
  enemy.y += (dy / d) * 48;
  enemy.stun = 0.75;
  run.message = run.player.health > 0 ? `小队受创，剩余耐久 ${run.player.health}/3。` : "小队失去行动能力。";
}

function moveEnemies(run, dt) {
  const survivors = [];
  for (const enemy of run.enemies) {
    if (enemy.stun > 0) {
      enemy.stun = Math.max(0, enemy.stun - dt);
      survivors.push(enemy);
      continue;
    }
    const target = enemy.kind === "breaker" ? { x: CENTER, y: CENTER } : run.player;
    const dx = target.x - enemy.x;
    const dy = target.y - enemy.y;
    const d = length(dx, dy) || 1;
    const threshold = enemy.kind === "breaker" ? 48 : 26;
    if (d <= threshold) {
      if (enemy.kind === "breaker") {
        run.core -= 1;
        run.message = `破炉者撞上炉芯，完整度 ${Math.max(0, run.core)}/${run.maxCore}。`;
        run.effects.push({ type: "core-hit", angle: Math.atan2(dy, dx), power: 1, life: 0.32, x: CENTER, y: CENTER });
      } else {
        damagePlayer(run, enemy);
        survivors.push(enemy);
      }
      continue;
    }
    enemy.x += (dx / d) * enemy.speed * dt;
    enemy.y += (dy / d) * enemy.speed * dt;
    survivors.push(enemy);
  }
  run.enemies = survivors;
}

function finishWave(run) {
  if (run.spawned < run.total || run.enemies.length > 0) return;
  run.score += 300 + run.wave * 100;
  if (run.wave === 2) {
    run.phase = "won";
    run.result = `三波清场，小队回收 ${run.kills} 枚熔屑，炉芯保持 ${Math.max(0, run.core)}/${run.maxCore}。`;
    run.message = "导轨安静下来。环炉重新点亮。";
  } else {
    run.phase = "upgrade";
    run.message = `第 ${run.wave + 1} 波清空，剩余熔屑 ${run.salvage}。选一项改装再出发。`;
  }
}

export function advance(run, dt, input = {}) {
  if (run.phase !== "play" || run.paused) return run;
  const next = clone(run);
  const elapsed = clamp(Number(dt) || 0, 0, 0.05);
  if (input.switch && next.switchCooldown <= 0) {
    next.operator = (next.operator + 1) % OPERATORS.length;
    next.switchCooldown = 0.22;
    next.message = `切换至 ${OPERATORS[next.operator].name}：${OPERATORS[next.operator].style}。`;
  }
  if (input.polarity && next.phaseCooldown <= 0) {
    next.polarity = next.polarity === "white" ? "black" : "white";
    next.phaseCooldown = 0.18;
    next.message = `调相至${PHASES[next.polarity]}。`;
  }
  next.time += elapsed;
  next.attackCooldown = Math.max(0, next.attackCooldown - elapsed);
  next.switchCooldown = Math.max(0, next.switchCooldown - elapsed);
  next.phaseCooldown = Math.max(0, next.phaseCooldown - elapsed);
  next.player.invulnerable = Math.max(0, next.player.invulnerable - elapsed);
  next.energy = Math.min(next.maxEnergy, next.energy + elapsed * 0.34);
  next.effects = next.effects.map((effect) => ({ ...effect, life: effect.life - elapsed })).filter((effect) => effect.life > 0);
  const mx = clamp(Number(input.x) || 0, -1, 1);
  const my = clamp(Number(input.y) || 0, -1, 1);
  const mag = length(mx, my);
  if (mag > 0.05) {
    const speed = 180;
    next.player.x += (mx / Math.max(1, mag)) * speed * elapsed;
    next.player.y += (my / Math.max(1, mag)) * speed * elapsed;
    clampPlayer(next.player);
  }
  const angle = Number.isFinite(input.angle) ? input.angle : -Math.PI / 2;
  if (input.attack) attack(next, angle);
  next.spawnTimer -= elapsed;
  const interval = waveIntervals[next.wave];
  while (next.spawned < next.total && next.spawnTimer <= 0) {
    spawn(next);
    next.spawnTimer += interval;
  }
  moveEnemies(next, elapsed);
  if (next.player.health <= 0 || next.core <= 0) {
    next.phase = "lost";
    next.result = next.core <= 0 ? "炉芯熄灭。" : "小队耐久耗尽。";
  } else finishWave(next);
  return next;
}

export function chooseUpgrade(run, id) {
  if (run.phase !== "upgrade" || !UPGRADES[id]) return run;
  const upgrade = UPGRADES[id];
  if (run.salvage < upgrade.cost || (id === "core" && run.core >= run.maxCore)) return run;
  const next = clone(run);
  next.salvage -= upgrade.cost;
  next.upgrades.push(id);
  if (id === "edge") next.rangeBonus += 24;
  if (id === "cell") {
    next.maxEnergy += 2;
    next.energy = next.maxEnergy;
  }
  if (id === "core") next.core = Math.min(next.maxCore, next.core + 1);
  next.wave += 1;
  next.total = waveCounts[next.wave];
  next.spawned = 0;
  next.spawnTimer = 0;
  next.enemies = [];
  next.phase = "play";
  next.attackCooldown = 0;
  next.message = `改装完成，进入第 ${next.wave + 1} 波。剩余熔屑 ${next.salvage}。`;
  return next;
}

export function validateRun(value) {
  return Boolean(value && value.seed && ["ready", "play", "upgrade", "won", "lost"].includes(value.phase)
    && Number.isInteger(value.wave) && value.wave >= 0 && value.wave <= 2
    && value.player && Number.isFinite(value.player.x) && Number.isFinite(value.player.y)
    && Number.isFinite(value.player.health) && Number.isFinite(value.core)
    && Number.isFinite(value.energy) && Array.isArray(value.enemies)
    && value.enemies.every((enemy) => Number.isFinite(enemy.x) && Number.isFinite(enemy.y) && Number.isFinite(enemy.hp)));
}
