// Deterministic combat and link rules. Rendering, input devices and storage live in play.js.
export const WAVES = 5;
export const MAX_LINKS = 4;
export const BASE_ENERGY = 4;
export const ANCHORS = [
  { id: 0, x: -4.2, z: -2.4, name: "北阶" },
  { id: 1, x: -4.2, z: 2.4, name: "西阶" },
  { id: 2, x: 0, z: 4.6, name: "南井" },
  { id: 3, x: 4.2, z: 2.4, name: "东阶" },
  { id: 4, x: 4.2, z: -2.4, name: "北塔" },
  { id: 5, x: 0, z: -4.6, name: "钟门" },
];

const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const copy = (value) => JSON.parse(JSON.stringify(value));
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const cross = (a, b, c) => (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
const EPS = 1e-7;

function onSegment(a, b, p) {
  return Math.abs(cross(a, b, p)) < EPS &&
    p.x >= Math.min(a.x, b.x) - EPS && p.x <= Math.max(a.x, b.x) + EPS &&
    p.z >= Math.min(a.z, b.z) - EPS && p.z <= Math.max(a.z, b.z) + EPS;
}

export function segmentsIntersect(a, b, c, d, includeTouch = true) {
  const abC = cross(a, b, c), abD = cross(a, b, d);
  const cdA = cross(c, d, a), cdB = cross(c, d, b);
  if ((abC > EPS && abD < -EPS || abC < -EPS && abD > EPS) &&
      (cdA > EPS && cdB < -EPS || cdA < -EPS && cdB > EPS)) return true;
  if (!includeTouch) return false;
  return Math.abs(abC) < EPS && onSegment(a, b, c) ||
    Math.abs(abD) < EPS && onSegment(a, b, d) ||
    Math.abs(cdA) < EPS && onSegment(c, d, a) ||
    Math.abs(cdB) < EPS && onSegment(c, d, b);
}

function linePoint(id) { return ANCHORS[id]; }
export function edgeCrosses(a, b, edge, anchors = ANCHORS) {
  if (a === edge.a || a === edge.b || b === edge.a || b === edge.b) return false;
  return segmentsIntersect(anchors[a], anchors[b], anchors[edge.a], anchors[edge.b]);
}

function freshBoss(wave) {
  const bossPositions = [
    { x: 0, z: -2.8 }, { x: 2.4, z: -1.9 }, { x: -2.4, z: -1.9 },
    { x: 2.0, z: -2.8 }, { x: -2.0, z: -2.8 },
  ];
  return {
    x: bossPositions[wave],
    hp: 2 + wave,
    maxHp: 2 + wave,
    mode: "sleep",
    timer: 0,
    cycle: 0,
    attack: null,
    punished: false,
    stagger: 0,
  };
}

function checkpointOf(run) {
  return {
    wave: run.wave,
    player: copy(run.player),
    core: run.core,
    energy: run.energy,
    energyMax: run.energyMax,
    links: copy(run.links),
    support: run.support,
    wardReady: run.wardReady,
    routeHistory: [...run.routeHistory],
  };
}

function warningTime(run) {
  return Math.max(1.2, 2.15 - run.wave * 0.1 + (run.support === "seer" ? 0.38 : 0));
}

function attackFor(run, cycle) {
  const patterns = [
    ["lance", "bell", "sweep"],
    ["sweep", "lance", "bell"],
    ["bell", "sweep", "lance"],
  ];
  const type = patterns[run.wave % patterns.length][cycle % 3];
  return { type, target: type === "bell" ? "core" : "player" };
}

function beginTell(run) {
  run.boss.mode = "tell";
  run.boss.attack = attackFor(run, run.boss.cycle);
  run.boss.timer = warningTime(run);
  run.boss.punished = false;
  run.message = run.boss.attack.type === "bell"
    ? "守誓人转向钟炉。把织线横在直视路上，或留好守庭灵的护炉令。"
    : run.boss.attack.type === "sweep"
      ? "守誓人抬起宽刃。地面的扇形边界会标出横扫范围。"
      : "视线长枪锁定了你。侧闪、举盾或藏到织线后面。";
}

function hitLink(run, from, to) {
  const i = run.links.findIndex((edge) => segmentsIntersect(from, to, linePoint(edge.a), linePoint(edge.b), true));
  if (i < 0) return false;
  const [edge] = run.links.splice(i, 1);
  run.message = `直视冲击击碎了「${ANCHORS[edge.a].name}—${ANCHORS[edge.b].name}」守线。钟炉安然无恙。`;
  return true;
}

function fail(run, why) {
  run.player.guard = false;
  run.message = why;
  run.phase = run.lives > 1 ? "retry" : "lost";
}

function resolveAttack(run) {
  const attack = run.boss.attack;
  run.boss.mode = "recover";
  run.boss.timer = Math.max(1.05, 1.5 - run.wave * 0.06);
  run.boss.stagger = run.boss.timer;
  if (attack.type === "bell") {
    const corePoint = { x: 0, z: 0 };
    const blocked = hitLink(run, run.boss.x, corePoint);
    if (!blocked && run.wardReady) {
      run.wardReady = false;
      run.message = "守庭灵挡下了直指钟炉的一击；破绽已打开，追击他。";
    } else if (!blocked) {
      run.core = Math.max(0, run.core - 1);
      run.message = `钟炉被击中，余下 ${run.core} 格。沿线布防，或派守庭灵回防。`;
      if (run.core === 0) fail(run, "钟炉熄灭。重试会回到本波开场，消耗一枚誓火。");
    }
    return;
  }
  const player = run.player;
  const close = dist(player, run.boss.x) < (attack.type === "sweep" ? 3.8 : 5.6);
  if (!close) {
    run.message = "你已离开攻击范围。守誓人收招，短暂露出核心。";
  } else if (player.invulnerable > 0.02) {
    run.message = "闪避穿过了攻击线。趁他收势时靠近反击。";
  } else if (player.guard && player.stamina >= 20) {
    player.stamina -= 20;
    run.message = "格挡稳稳接住了重击。守誓人失衡。";
  } else if (hitLink(run, run.boss.x, player)) {
    // The strike severs the line but cannot pass through it.
  } else {
    player.hp = Math.max(0, player.hp - 1);
    run.message = `被守誓人击中，剩余 ${player.hp} 点生命。看准起手再闪。`;
    if (player.hp === 0) fail(run, "你倒在霜庭。重试会回到本波开场，消耗一枚誓火。");
  }
}

function finishWave(run) {
  run.score += 120 + run.player.hp * 20 + run.core * 25;
  if (run.wave === WAVES - 1) {
    run.phase = "won";
    run.message = `五波守庭战已结束。钟炉尚存 ${run.core} 格，记录 ${run.score} 分。`;
    return;
  }
  run.phase = "between";
  run.message = "守誓人退入回廊。选一条岔路，并命令一位守庭灵接下来的岗位。";
}

function startWave(run, wave) {
  run.wave = wave;
  run.phase = "play";
  run.boss = freshBoss(wave);
  run.player.guard = false;
  run.player.dodge = 0;
  run.player.invulnerable = 0;
  run.player.cooldown = 0;
  run.player.x = run.boss.x.x * .45;
  run.player.z = 2.65;
  run.player.hp = Math.min(run.player.maxHp, run.player.hp + (wave ? 1 : 0));
  run.player.stamina = run.player.staminaMax;
  run.boss.mode = "tell";
  run.boss.attack = attackFor(run, 0);
  run.boss.timer = warningTime(run);
  run.boss.punished = false;
  run.energy = Math.min(run.energyMax, run.energy + (run.support === "weaver" ? 1 : 0));
  run.energyTimer = 0;
  run.checkpoint = checkpointOf(run);
  run.message = run.boss.attack.type === "bell"
    ? "守誓人盯上钟炉。点两枚锚石织出一道守线。"
    : "看清他肩甲的光纹和地面轮廓，再决定进攻还是先布防。";
}

export function create() {
  return {
    phase: "ready",
    wave: 0,
    score: 0,
    core: 3,
    coreMax: 4,
    energy: 3,
    energyMax: BASE_ENERGY,
    energyTimer: 0,
    lives: 3,
    player: { x: 1.7, z: 3.5, hp: 4, maxHp: 4, stamina: 100, staminaMax: 100, guard: false, invulnerable: 0, cooldown: 0, attackFlash: 0 },
    boss: freshBoss(0),
    links: [],
    selectedAnchor: null,
    support: "keeper",
    wardReady: true,
    routeHistory: [],
    checkpoint: null,
    elapsed: 0,
    message: "五波守庭战。先织一道线，再读守誓人的起手。",
  };
}

export function start(run) {
  if (run.phase !== "ready") return false;
  startWave(run, 0);
  return true;
}

export function selectAnchor(run, id) {
  if (!Number.isInteger(id) || id < 0 || id >= ANCHORS.length) return false;
  if (!["ready", "play", "between"].includes(run.phase)) return false;
  if (run.selectedAnchor === null) {
    run.selectedAnchor = id;
    run.message = `已选「${ANCHORS[id].name}」。再点另一枚锚石织线。`;
    return true;
  }
  if (run.selectedAnchor === id) {
    run.selectedAnchor = null;
    run.message = "取消锚石选择。";
    return true;
  }
  return connect(run, run.selectedAnchor, id);
}

export function connect(run, a, b) {
  if (!["ready", "play", "between"].includes(run.phase)) return false;
  if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || a >= ANCHORS.length || b < 0 || b >= ANCHORS.length || a === b) return false;
  if (run.links.length >= MAX_LINKS) {
    run.message = `守线已达 ${MAX_LINKS} 条上限。等待敌击断线再改路。`;
    return false;
  }
  if (run.energy < 1) {
    run.message = "辉光不足。现存守线会持续产出辉光。";
    return false;
  }
  if (run.links.some((e) => e.a === a && e.b === b || e.a === b && e.b === a)) {
    run.message = "这两枚锚石已经接通。";
    return false;
  }
  if (run.links.some((e) => edgeCrosses(a, b, e))) {
    run.message = "这条线会穿过现有守线；换一组不交叉的锚石。";
    return false;
  }
  run.energy -= 1;
  run.links.push({ a, b });
  run.selectedAnchor = null;
  run.message = `「${ANCHORS[a].name}—${ANCHORS[b].name}」已接通：挡住直视攻击并持续产出辉光。`;
  if (run.phase === "play" && run.boss.mode === "tell") run.boss.timer = Math.max(0.3, run.boss.timer - 0.22);
  return true;
}

export function move(run, dx, dz, seconds) {
  if (run.phase !== "play" || !Number.isFinite(seconds) || seconds <= 0) return false;
  const length = Math.hypot(dx, dz);
  if (length < 0.001 || run.player.guard) return false;
  const speed = run.player.invulnerable > 0 ? 9.2 : 5.4;
  const nextX = run.player.x + dx / length * speed * seconds;
  const nextZ = run.player.z + dz / length * speed * seconds;
  const radius = Math.hypot(nextX, nextZ);
  const scale = radius > 5.05 ? 5.05 / radius : 1;
  run.player.x = nextX * scale;
  run.player.z = nextZ * scale;
  return true;
}

export function setGuard(run, holding) {
  if (run.phase !== "play") return false;
  if (holding && run.player.stamina < 20) {
    run.message = "体力不足，无法举盾。走位片刻再出手。";
    return false;
  }
  run.player.guard = Boolean(holding);
  return true;
}

export function dodge(run, dx = 0, dz = 0) {
  if (run.phase !== "play" || run.player.stamina < 32 || run.player.cooldown > 0) {
    if (run.phase === "play") run.message = "闪避需要 32 点体力，并有短暂回转时间。";
    return false;
  }
  let length = Math.hypot(dx, dz);
  if (length < 0.001) {
    dx = run.player.x - run.boss.x.x;
    dz = run.player.z - run.boss.x.z;
    length = Math.hypot(dx, dz) || 1;
  }
  run.player.stamina -= 32;
  run.player.invulnerable = 0.52;
  run.player.cooldown = 0.68;
  const distance = 2.2;
  const nextX = run.player.x + dx / length * distance;
  const nextZ = run.player.z + dz / length * distance;
  const radius = Math.hypot(nextX, nextZ);
  const scale = radius > 5 ? 5 / radius : 1;
  run.player.x = nextX * scale;
  run.player.z = nextZ * scale;
  run.player.guard = false;
  run.message = "闪避窗口已打开。现在可以穿过红色攻击线。";
  return true;
}

export function strike(run) {
  if (run.phase !== "play") return false;
  if (run.player.cooldown > 0.04 || run.player.stamina < 15) {
    run.message = "武器还在回转，或体力不足。";
    return false;
  }
  if (dist(run.player, run.boss.x) > 2.75) {
    run.message = "距离太远。靠近守誓人，在他收招时出剑。";
    return false;
  }
  if (run.boss.mode !== "recover" || run.boss.punished) {
    run.message = "护甲仍闭合。先躲开或挡住一招，再抓收势时机。";
    return false;
  }
  run.player.stamina -= 15;
  run.player.cooldown = 0.52;
  run.player.attackFlash = 0.34;
  run.boss.hp -= 1;
  run.boss.punished = true;
  run.score += 45;
  run.message = run.boss.hp > 0
    ? `斩开一道护甲，守誓人还剩 ${run.boss.hp} 格。下一招已开始读势。`
    : "最后一道护甲崩裂。霜庭短暂安静下来。";
  if (run.boss.hp <= 0) finishWave(run);
  return true;
}

export function pulse(run) {
  if (run.phase !== "play" || run.boss.mode !== "tell" || run.energy < 2) {
    if (run.phase === "play") run.message = "辉光不足，或守誓人尚未进入蓄力。";
    return false;
  }
  run.energy -= 2;
  run.boss.mode = "recover";
  run.boss.timer = 1.7;
  run.boss.stagger = 1.7;
  run.boss.punished = false;
  run.message = "辉光击碎了敌人的读势。趁他失衡追击。";
  return true;
}

export function chooseRoute(run, route) {
  if (run.phase !== "between" || !["keeper", "weaver", "seer"].includes(route)) return false;
  run.support = route;
  run.routeHistory.push(route);
  if (route === "keeper") {
    run.core = Math.min(run.coreMax, run.core + 1);
    run.wardReady = true;
    run.message = "你命令守庭灵回防钟炉：修复一格，并准备挡下下一记重击。";
  } else if (route === "weaver") {
    run.energyMax = Math.min(6, run.energyMax + 1);
    run.energy = Math.min(run.energyMax, run.energy + 1);
    run.message = "你命令织光灵守住锚石：储量上限提高，开战补回一格辉光。";
  } else {
    run.player.staminaMax = Math.min(130, run.player.staminaMax + 8);
    run.player.stamina = run.player.staminaMax;
    run.message = "你命令观星灵标出守誓人的起手：下一波蓄力时间延长。";
  }
  startWave(run, run.wave + 1);
  return true;
}

export function retry(run) {
  if (run.phase !== "retry" || !run.checkpoint || run.lives <= 1) return false;
  run.lives -= 1;
  const saved = copy(run.checkpoint);
  run.wave = saved.wave;
  run.core = saved.core;
  run.energy = saved.energy;
  run.energyMax = saved.energyMax;
  run.links = saved.links;
  run.support = saved.support;
  run.wardReady = saved.wardReady;
  run.routeHistory = saved.routeHistory;
  run.player = saved.player;
  startWave(run, saved.wave);
  run.message = `消耗一枚誓火，从第 ${run.wave + 1} 波开场重试。剩余 ${run.lives} 枚。`;
  return true;
}

export function tick(run, seconds) {
  if (run.phase !== "play" || !Number.isFinite(seconds) || seconds <= 0) return run;
  let remaining = Math.min(seconds, 30);
  while (remaining > 0 && run.phase === "play") {
    const dt = Math.min(remaining, 0.05);
    remaining -= dt;
    run.elapsed += dt;
    run.player.invulnerable = Math.max(0, run.player.invulnerable - dt);
    run.player.cooldown = Math.max(0, run.player.cooldown - dt);
    run.player.attackFlash = Math.max(0, run.player.attackFlash - dt);
    if (run.player.guard) {
      run.player.stamina = Math.max(0, run.player.stamina - dt * 23);
      if (run.player.stamina === 0) run.player.guard = false;
    } else {
      run.player.stamina = Math.min(run.player.staminaMax, run.player.stamina + dt * 21);
    }
    run.energyTimer += dt;
    const production = run.links.length
      ? Math.max(2.7, 5.4 - run.links.length * 0.38 - (run.support === "weaver" ? 0.85 : 0))
      : run.support === "weaver" ? 7.5 : 12;
    if (run.energyTimer >= production) {
      run.energyTimer -= production;
      run.energy = Math.min(run.energyMax, run.energy + 1);
      if (run.energy === run.energyMax) run.energyTimer = 0;
    }
    run.boss.stagger = Math.max(0, run.boss.stagger - dt);
    if (run.boss.mode === "tell") {
      run.boss.timer -= dt;
      if (run.boss.timer <= 0) resolveAttack(run);
    } else if (run.boss.mode === "recover") {
      run.boss.timer -= dt;
      if (run.boss.timer <= 0) {
        run.boss.cycle += 1;
        beginTell(run);
      }
    }
  }
  return run;
}

export function attackGeometry(run) {
  if (!run.boss.attack || run.boss.mode !== "tell") return null;
  if (run.boss.attack.type === "bell") return { from: run.boss.x, to: { x: 0, z: 0 }, type: "bell" };
  return { from: run.boss.x, to: { x: run.player.x, z: run.player.z }, type: run.boss.attack.type };
}

export function serialize(run) {
  const data = copy(run);
  data.player.guard = false;
  data.player.invulnerable = 0;
  data.player.cooldown = 0;
  if (data.phase === "play") data.phase = "paused";
  return data;
}

export function load(value) {
  try {
    const parsed = typeof value === "string" ? JSON.parse(value) : copy(value);
    if (!parsed || !["ready", "play", "paused", "between", "retry", "lost", "won"].includes(parsed.phase)) return null;
    if (!Number.isInteger(parsed.wave) || parsed.wave < 0 || parsed.wave >= WAVES) return null;
    if (!Array.isArray(parsed.links) || parsed.links.length > MAX_LINKS || !parsed.player || !parsed.boss) return null;
    if (parsed.links.some((e) => !Number.isInteger(e.a) || !Number.isInteger(e.b) || e.a < 0 || e.b >= ANCHORS.length || e.a === e.b)) return null;
    if (parsed.links.some((edge, i) => parsed.links.slice(i + 1).some((other) => edgeCrosses(edge.a, edge.b, other)))) return null;
    if (!Number.isFinite(parsed.core) || parsed.core < 0 || parsed.core > parsed.coreMax || !Number.isFinite(parsed.energy) || parsed.energy < 0 || parsed.energy > parsed.energyMax) return null;
    if (!Number.isFinite(parsed.player.hp) || parsed.player.hp < 0 || parsed.player.hp > parsed.player.maxHp) return null;
    parsed.player.guard = false;
    parsed.player.invulnerable = 0;
    return parsed;
  } catch {
    return null;
  }
}

