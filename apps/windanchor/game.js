export const dt = 1 / 60;
export const beatPeriod = 3.2;
export const beatWindow = [2.35, 2.82];
export const islandNames = ["雾灯岛", "风脊岛", "铸潮岛"];
export const waveCounts = [4, 5, 6, 5, 6, 7, 6, 7, 8];
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const finite = (n, lo, hi) => Number.isFinite(n) && n >= lo && n <= hi;

function hero() {
  return { x: 0, z: 10, vx: 0, vz: 0, yaw: Math.PI, armor: 3, invuln: 0, heat: 0, jam: 0, shotCD: 0, shotFlash: 0 };
}
function wing(offset) {
  return { side: offset, x: offset, z: 0, cooldown: 2.5, flash: 0 };
}
function setHazard(s) {
  s.hazard = {
    axis: s.wave % 2 ? "z" : "x",
    offset: [-5, 0, 5][s.wave % 3],
    stage: "idle",
  };
}

export function create(seed = 55) {
  return {
    seed: seed >>> 0,
    phase: "ready",
    wave: 0,
    island: 0,
    time: 0,
    waveTime: 0,
    spawned: 0,
    spawnCD: 0.7,
    score: 0,
    best: 0,
    kills: 0,
    perfects: 0,
    hp: 5,
    hpMax: 5,
    actor: hero(),
    mode: "guard",
    hazard: { axis: "x", offset: -5, stage: "idle" },
    targetId: null,
    orderCD: 0,
    volley: 0,
    wings: [wing(-2.3), wing(2.3)],
    wingLevel: 0,
    weaponLevel: 0,
    heatLimit: 1,
    enemies: [],
    drops: [],
    bag: [],
    nextId: 1,
    message: "",
    messageTime: 0,
    reason: "",
  };
}

export function start(s) {
  if (s.phase === "ready") {
    s.phase = "live";
    s.waveTime = 0;
    s.spawnCD = 0.5;
    setHazard(s);
    s.message = `${islandNames[s.island]} · 第 ${s.wave + 1} 波`;
    return true;
  }
  if (s.phase === "intermission") {
    s.wave++;
    s.island = Math.floor(s.wave / 3);
    s.phase = "live";
    s.waveTime = 0;
    s.spawned = 0;
    s.spawnCD = 0.5;
    setHazard(s);
    s.enemies = [];
    s.drops = [];
    s.actor.x = 0;
    s.actor.z = 10;
    s.actor.vx = 0;
    s.actor.vz = 0;
    s.message = `${islandNames[s.island]} · 第 ${s.wave + 1} 波`;
    return true;
  }
  if (s.phase === "paused") {
    s.phase = "live";
    return true;
  }
  return false;
}

export function togglePause(s) {
  if (s.phase === "live") s.phase = "paused";
  else if (s.phase === "paused") s.phase = "live";
  else return false;
  return true;
}

export function isBeat(s) {
  const phase = s.time % beatPeriod;
  return phase >= beatWindow[0] && phase <= beatWindow[1];
}

function spawn(s) {
  const n = s.spawned++;
  const kind = (n + s.wave) % 4 === 3 ? "bulwark" : (n + s.wave) % 3 === 2 ? "glider" : "scout";
  const lane = [-3.6, 0, 3.6][(n + s.wave) % 3];
  const x = lane + ((s.seed % 7) - 3) * 0.08;
  const z = kind === "bulwark" ? 6.7 : 7.5 - (n % 2) * 0.55;
  const hp = kind === "bulwark" ? 4 + s.wave / 3 | 0 : kind === "glider" ? 2 + s.wave / 5 | 0 : 2;
  s.enemies.push({
    id: s.nextId++, kind,
    x, z,
    hp, maxHp: hp,
    speed: kind === "bulwark" ? 1.6 : kind === "glider" ? 2.35 : 2.05,
    windup: 0,
    attackCD: 0,
    flash: 0,
    knock: 0,
    vx: 0,
    vz: 0,
  });
}

function drop(s, enemy) {
  // The authored sequence gives both materials a predictable minimum supply.
  const kind = (enemy.id + s.wave) % 3 === 0 ? "glass" : "alloy";
  s.drops.push({ id: s.nextId++, kind, x: enemy.x, z: enemy.z });
}

function damageEnemy(s, enemy, amount, source = "shot") {
  if (!enemy || enemy.hp <= 0) return false;
  enemy.hp -= amount;
  enemy.flash = 0.19;
  if (source === "shot") {
    const push = source === "shot" ? 1.1 : 0;
    const len = Math.hypot(enemy.x - s.actor.x, enemy.z - s.actor.z) || 1;
    enemy.vx += ((enemy.x - s.actor.x) / len) * push;
    enemy.vz += ((enemy.z - s.actor.z) / len) * push;
  }
  if (enemy.hp <= 0) {
    enemy.hp = 0;
    s.kills++;
    s.score += 100;
    drop(s, enemy);
    return true;
  }
  return false;
}

function pickTarget(s, aimX, aimZ) {
  const dx = aimX - s.actor.x;
  const dz = aimZ - s.actor.z;
  const length = Math.hypot(dx, dz) || 1;
  let best = null;
  let bestCost = Infinity;
  for (const enemy of s.enemies) {
    if (enemy.hp <= 0) continue;
    const ex = enemy.x - s.actor.x;
    const ez = enemy.z - s.actor.z;
    const along = (ex * dx + ez * dz) / length;
    const cross = Math.abs(dx * ez - dz * ex) / length;
    if (along < 0 || along > 20 || cross > 0.9 + along * 0.025) continue;
    const cost = cross * 2 + along * 0.035;
    if (cost < bestCost) {
      best = enemy;
      bestCost = cost;
    }
  }
  return best;
}

export function command(s, mode, targetId = null) {
  if (s.phase !== "live" || s.orderCD > 0 || !["focus", "guard"].includes(mode)) return false;
  const phase = s.time % beatPeriod;
  const perfect = phase >= beatWindow[0] && phase <= beatWindow[1];
  s.mode = mode;
  s.targetId = mode === "focus" && s.enemies.some((e) => e.id === targetId && e.hp > 0) ? targetId : null;
  s.orderCD = 2.1;
  s.volley = perfect ? 1.0 : 0;
  for (const wing of s.wings) wing.cooldown = 0;
  if (perfect) {
    s.perfects++;
    s.score += 150;
    s.message = "共鸣窗口 · 翼阵齐射";
  } else s.message = mode === "focus" ? "翼阵集火" : "翼阵守点";
  s.messageTime = 1.05;
  return true;
}

export function takeLoot(s, dropId, replaceIndex = -1) {
  if (s.phase !== "live") return false;
  const i = s.drops.findIndex((item) => item.id === dropId);
  if (i < 0) return false;
  const item = s.drops[i];
  if (s.bag.length >= 3) {
    if (!Number.isInteger(replaceIndex) || replaceIndex < 0 || replaceIndex >= s.bag.length) return false;
    s.bag.splice(replaceIndex, 1);
  }
  s.bag.push(item.kind);
  s.drops.splice(i, 1);
  s.score += 20;
  return true;
}

function collectNearby(s) {
  for (let i = 0; i < s.drops.length && s.bag.length < 3; ) {
    if (Math.hypot(s.actor.x - s.drops[i].x, s.actor.z - s.drops[i].z) <= 1.05) {
      s.bag.push(s.drops[i].kind);
      s.drops.splice(i, 1);
      s.score += 20;
    } else i++;
  }
}

function spend(s, costs) {
  const bag = [...s.bag];
  for (const kind of costs) {
    const i = bag.indexOf(kind);
    if (i < 0) return false;
    bag.splice(i, 1);
  }
  s.bag = bag;
  return true;
}

export function chooseUpgrade(s, choice) {
  if (s.phase !== "intermission") return false;
  if (choice === "wing" && s.wingLevel < 2 && spend(s, ["alloy", "alloy"])) {
    s.wingLevel++;
    s.wings.push(wing(s.wingLevel % 2 ? -3.6 : 3.6));
    s.score += 180;
  } else if (choice === "rifle" && s.weaponLevel < 2 && spend(s, ["alloy", "glass"])) {
    s.weaponLevel++;
    s.score += 180;
  } else if (choice === "beacon" && s.hp < s.hpMax && spend(s, ["glass"])) {
    s.hp++;
    s.score += 120;
  } else if (choice === "continue") {
    // Passing keeps the supplies for a later island and is a deliberate option.
  } else return false;
  s.message = choice === "continue" ? "保留物资，准备转场" : "整备完成 · 物资产能已更新";
  s.messageTime = 2;
  return true;
}

function updateEnemies(s, d, step) {
  d.flash = Math.max(0, d.flash - step);
  d.attackCD = Math.max(0, d.attackCD - step);
  d.knock = Math.max(0, d.knock - step);
  if (d.knock > 0) {
    d.x += d.vx * step;
    d.z += d.vz * step;
    d.vx *= 0.9;
    d.vz *= 0.9;
    return;
  }
  const dx = -d.x;
  const dz = -d.z;
  const r = Math.hypot(dx, dz) || 1;
  if (r > 2.9) {
    d.x += (dx / r) * d.speed * step;
    d.z += (dz / r) * d.speed * step;
    return;
  }
  if (d.windup > 0) {
    d.windup -= step;
    if (d.windup <= 0 && d.attackCD <= 0) {
      s.hp = Math.max(0, s.hp - 1);
      s.message = "风锚信标遭到冲击";
      s.messageTime = 1.2;
      d.attackCD = 2.5;
    }
  } else if (d.attackCD <= 0) d.windup = d.kind === "glider" ? 0.72 : 1.05;
}

function updateWings(s, step) {
  s.volley = Math.max(0, s.volley - step);
  for (const wing of s.wings) {
    const anchor = s.mode === "focus" ? s.actor : { x: 0, z: 0 };
    const tx = anchor.x + wing.side;
    const tz = anchor.z + (s.mode === "focus" ? 1.5 : 0);
    wing.x += (tx - wing.x) * Math.min(1, step * 3.8);
    wing.z += (tz - wing.z) * Math.min(1, step * 3.8);
    wing.cooldown = Math.max(0, wing.cooldown - step);
    wing.flash = Math.max(0, wing.flash - step);
    if (wing.cooldown > 0) continue;
    let target = s.mode === "focus"
      ? s.enemies.find((e) => e.id === s.targetId && e.hp > 0)
      : s.enemies
          .filter((e) => e.hp > 0)
          .sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0];
    if (!target) target = s.enemies
      .filter((e) => e.hp > 0)
      .sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0];
    if (!target) continue;
    const inRange = dist(wing, target) <= 19;
    if (!inRange) continue;
    damageEnemy(s, target, 1 + (s.volley > 0 ? 1 : 0), "wing");
    wing.cooldown = s.wingLevel >= 2 ? 1.55 : s.wingLevel > 0 ? 2.05 : 2.65;
    wing.flash = 0.15;
  }
}

export function step(s, input = {}, delta = dt) {
  if (s.phase !== "live") return s;
  const step = clamp(Number.isFinite(delta) ? delta : dt, 0, 0.1);
  s.time += step;
  s.waveTime += step;
  s.orderCD = Math.max(0, s.orderCD - step);
  s.messageTime = Math.max(0, s.messageTime - step);
  const actor = s.actor;
  const hazardCycle = s.waveTime % 6.4;
  const previousHazard = s.hazard.stage;
  s.hazard.stage = hazardCycle >= 4.1 && hazardCycle < 5.05 ? "warning"
    : hazardCycle >= 5.05 && hazardCycle < 5.75 ? "active" : "idle";
  actor.invuln = Math.max(0, actor.invuln - step);
  actor.heat = Math.max(0, actor.heat - step * (input.fire ? 0.2 : 0.48));
  actor.jam = Math.max(0, actor.jam - step);
  actor.shotCD = Math.max(0, actor.shotCD - step);
  actor.shotFlash = Math.max(0, actor.shotFlash - step);
  const mx = clamp(Number(input.moveX) || 0, -1, 1);
  const mz = clamp(Number(input.moveZ) || 0, -1, 1);
  const ml = Math.hypot(mx, mz) || 1;
  const tx = mx / ml * 6.6;
  const tz = mz / ml * 6.6;
  actor.vx += (tx - actor.vx) * Math.min(1, step * 9);
  actor.vz += (tz - actor.vz) * Math.min(1, step * 9);
  actor.x = clamp(actor.x + actor.vx * step, -14.3, 14.3);
  actor.z = clamp(actor.z + actor.vz * step, -14.3, 14.3);
  const edge = Math.hypot(actor.x, actor.z);
  if (edge > 11.9) {
    actor.x *= 11.9 / edge;
    actor.z *= 11.9 / edge;
    const outward = actor.vx * actor.x + actor.vz * actor.z;
    if (outward > 0) {
      actor.vx -= (outward / (11.9 * 11.9)) * actor.x;
      actor.vz -= (outward / (11.9 * 11.9)) * actor.z;
    }
  }
  if (s.hazard.stage === "active" && previousHazard !== "active"
    && Math.abs(actor[s.hazard.axis] - s.hazard.offset) < 1.65) {
    if (s.hazard.axis === "x") actor.vx += actor.x < s.hazard.offset ? -5.5 : 5.5;
    else actor.vz += actor.z < s.hazard.offset ? -5.5 : 5.5;
    s.message = "侧风推离危险航道";
    s.messageTime = 1.2;
  }
  if (Math.hypot(actor.vx, actor.vz) > 0.2) actor.yaw = Math.atan2(actor.vx, actor.vz);

  if (input.order) command(s, input.order, input.targetId ?? null);
  if (s.spawned < waveCounts[s.wave]) {
    s.spawnCD -= step;
    if (s.spawnCD <= 0) {
      spawn(s);
      s.spawnCD = Math.max(0.8, 2.45 - s.wave * 0.09);
    }
  }
  if (input.fire && actor.jam <= 0 && actor.shotCD <= 0) {
    const ax = Number.isFinite(input.aimX) ? input.aimX : actor.x;
    const az = Number.isFinite(input.aimZ) ? input.aimZ : actor.z - 10;
    const enemy = pickTarget(s, ax, az);
    actor.yaw = Math.atan2(ax - actor.x, az - actor.z);
    actor.shotCD = Math.max(0.14, 0.27 - s.weaponLevel * 0.035);
    actor.shotFlash = 0.075;
    actor.heat = Math.min(s.heatLimit, actor.heat + 0.16);
    if (actor.heat >= s.heatLimit) actor.jam = Math.max(0.75, 1.2 - s.weaponLevel * 0.1);
    if (enemy) damageEnemy(s, enemy, 1 + (s.weaponLevel > 0 ? 1 : 0), "shot");
  }

  for (const enemy of s.enemies) {
    if (enemy.hp <= 0) continue;
    updateEnemies(s, enemy, step);
    if (enemy.hp > 0 && actor.invuln <= 0 && dist(enemy, actor) < 1.1) {
      actor.armor = Math.max(0, actor.armor - 1);
      actor.invuln = 0.9;
      enemy.knock = 0.3;
      enemy.vx = enemy.x - actor.x;
      enemy.vz = enemy.z - actor.z;
    }
  }
  updateWings(s, step);
  collectNearby(s);
  s.enemies = s.enemies.filter((enemy) => enemy.hp > 0);
  if (actor.armor <= 0) {
    s.phase = "lost";
    s.reason = "游侠护甲耗尽";
  } else if (s.hp <= 0) {
    s.phase = "lost";
    s.reason = "风锚信标失守";
  } else if (s.spawned >= waveCounts[s.wave] && !s.enemies.length) {
    if (s.wave === waveCounts.length - 1) {
      s.phase = "won";
      s.score += s.hp * 500 + s.bag.length * 40 + s.perfects * 90;
      s.message = "三岛九波 · 风锚仍在";
    } else {
      s.phase = "intermission";
      s.message = `${islandNames[s.island]} · 第 ${s.wave + 1} 波守住`;
    }
    s.messageTime = 3;
  }
  return s;
}

export function restart(s, seed = (Date.now() >>> 0)) {
  Object.assign(s, create(seed));
  return s;
}

export function validState(s) {
  return !!s && ["ready", "live", "paused", "intermission", "won", "lost"].includes(s.phase)
    && Number.isInteger(s.wave) && s.wave >= 0 && s.wave < waveCounts.length
    && Number.isInteger(s.island) && s.island >= 0 && s.island < 3
    && Number.isInteger(s.hp) && s.hp >= 0 && s.hp <= s.hpMax && s.hpMax === 5
    && s.actor && finite(s.actor.x, -14.3, 14.3) && finite(s.actor.z, -14.3, 14.3)
    && Number.isInteger(s.actor.armor) && s.actor.armor >= 0 && s.actor.armor <= 3
    && Array.isArray(s.enemies) && s.enemies.length <= 24
    && s.enemies.every((e) => Number.isSafeInteger(e.id) && finite(e.x, -24, 24) && finite(e.z, -24, 24) && Number.isInteger(e.hp) && e.hp >= 0)
    && Array.isArray(s.drops) && s.drops.length <= 40
    && s.drops.every((d) => Number.isSafeInteger(d.id) && ["alloy", "glass"].includes(d.kind) && finite(d.x, -24, 24) && finite(d.z, -24, 24))
    && Array.isArray(s.bag) && s.bag.length <= 3 && s.bag.every((kind) => ["alloy", "glass"].includes(kind))
    && Array.isArray(s.wings) && s.wings.length >= 2 && s.wings.length <= 4
    && ["focus", "guard"].includes(s.mode)
    && s.hazard && ["x", "z"].includes(s.hazard.axis) && finite(s.hazard.offset, -5, 5)
    && ["idle", "warning", "active"].includes(s.hazard.stage);
}

export function safeLoad(raw) {
  try {
    const data = JSON.parse(raw);
    return validState(data) ? data : null;
  } catch {
    return null;
  }
}
