export const STAGES = 3;
export const ROUNDS_PER_STAGE = 3;
export const STAGE_QUOTA = 2;
export const AIM_LIMIT = 30;
export const HIT_TOLERANCE = 8;
export const CREW = ["navigator", "gunner", "warden"];

const SLOT_DEGREES = [0, 45, 90, 135, 180, 225, 270, 315];
const SLOT_NAMES = ["雾鸢", "星鳐", "夜鹞", "铜翼", "灯鲸", "霜梭", "云鲛", "砂雀"];
const ISLANDS = [
  { id: "west", name: "西弦岛", x: -3.2, z: 0 },
  { id: "north", name: "北脊岛", x: 0, z: -3.2 },
  { id: "east", name: "东砧岛", x: 3.2, z: 0 },
  { id: "south", name: "南汐岛", x: 0, z: 3.2 },
  { id: "northwest", name: "上岬岛", x: -2.8, z: -2.8 },
  { id: "southeast", name: "沉铜岛", x: 2.8, z: 2.8 },
  { id: "northeast", name: "琥珀岛", x: 2.8, z: -2.8 },
  { id: "southwest", name: "雾根岛", x: -2.8, z: 2.8 },
];

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function hash(seed, stage, index) {
  let value = (seed ^ (stage * 0x45d9f3b) ^ (index * 0x119de1f3)) >>> 0;
  value = Math.imul(value ^ (value >>> 16), 0x45d9f3b) >>> 0;
  value = Math.imul(value ^ (value >>> 16), 0x45d9f3b) >>> 0;
  return (value ^ (value >>> 16)) >>> 0;
}

const wrapDegrees = (degrees) => ((degrees + 540) % 360) - 180;
const angularDistance = (a, b) => Math.abs(wrapDegrees(a - b));

function makeIslands(seed, stage) {
  const count = 4 + (stage - 1) * 2;
  return ISLANDS.slice(0, count).map((island, index) => ({
    ...island,
    rotation: hash(seed, stage, index) % 8,
    height: 0.3 + (hash(seed, stage + 4, index) % 13) / 100,
    cover: index % 3 === stage % 3,
  }));
}

function makeEnemies(seed, stage) {
  const start = hash(seed, stage, 9) % SLOT_DEGREES.length;
  const radius = 7.1 + (stage - 1) * 0.6;
  return [0, 1, 2].map((index) => {
    const bearing = SLOT_DEGREES[(start + index * 3 + stage) % SLOT_DEGREES.length];
    const radians = (bearing * Math.PI) / 180;
    return {
      id: `s${stage}-enemy-${index}`,
      name: SLOT_NAMES[(hash(seed, stage, index + 21) % SLOT_NAMES.length)],
      bearing,
      x: Math.cos(radians) * radius,
      z: Math.sin(radians) * radius,
      eta: index + 1,
      hp: stage === STAGES && index === 2 ? 2 : 1,
      damage: index === 2 ? 2 : 1,
      shield: stage > 1 && index === 1,
      alive: true,
    };
  });
}

function freshCrew() {
  return {
    navigator: { name: "舵星师", spent: false },
    gunner: { name: "弦炮手", spent: false },
    warden: { name: "守钟人", spent: false },
  };
}

export function createRun(seed = 105) {
  const safeSeed = Number.isInteger(seed) ? Math.abs(seed) : 105;
  return {
    seed: safeSeed,
    phase: "ready",
    stage: 1,
    round: 1,
    roundLimit: ROUNDS_PER_STAGE,
    quota: STAGE_QUOTA,
    kills: 0,
    stageKills: 0,
    score: 0,
    core: 5,
    maxCore: 5,
    ammo: 3,
    maxAmmo: 3,
    wards: 2,
    relayCharges: 1,
    precision: HIT_TOLERANCE,
    crew: freshCrew(),
    orders: 0,
    selectedIsland: "west",
    selectedTarget: null,
    aimOffset: 0,
    islands: makeIslands(safeSeed, 1),
    enemies: makeEnemies(safeSeed, 1),
    guardActive: false,
    relay: null,
    upgrades: [],
    message: "三名队员各有一道命令。先转岛、瞄准，或守住天文台。",
  };
}

export function start(state) {
  if (state.phase !== "ready") return state;
  return { ...state, phase: "command", message: "第一轮开始。红色航迹会显示敌舰的到达顺序。" };
}

export function selectIsland(state, islandId) {
  if (state.phase !== "command" || !state.islands.some((island) => island.id === islandId)) return state;
  return { ...state, selectedIsland: islandId, aimOffset: 0 };
}

export function selectTarget(state, targetId) {
  if (state.phase !== "command" || !state.enemies.some((enemy) => enemy.id === targetId && enemy.alive)) return state;
  return { ...state, selectedTarget: targetId };
}

export function setAim(state, aimOffset) {
  if (state.phase !== "command" || !Number.isFinite(aimOffset)) return state;
  const value = Math.max(-AIM_LIMIT, Math.min(AIM_LIMIT, Math.round(aimOffset)));
  return { ...state, aimOffset: value };
}

function canCommand(state, role) {
  return state.phase === "command" && state.crew[role] && !state.crew[role].spent;
}

function completeCommand(state, role, message) {
  const next = clone(state);
  next.crew[role].spent = true;
  next.orders += 1;
  next.message = message;
  return next;
}

export function rotateIsland(state, islandId, direction = 1) {
  if (!canCommand(state, "navigator") || ![-1, 1].includes(direction)) return state;
  const island = state.islands.find((item) => item.id === islandId);
  if (!island) return state;
  const next = completeCommand(state, "navigator", `${island.name}转向${direction > 0 ? "东" : "西"}四十五度，火炮射界已更新。`);
  const target = next.islands.find((item) => item.id === islandId);
  target.rotation = (target.rotation + direction + 8) % 8;
  next.relay = null;
  return next;
}

export function establishRelay(state, islandId) {
  if (!canCommand(state, "navigator") || state.relayCharges < 1 || islandId === state.selectedIsland) return state;
  const from = state.islands.find((item) => item.id === state.selectedIsland);
  const to = state.islands.find((item) => item.id === islandId);
  if (!from || !to || Math.hypot(from.x - to.x, from.z - to.z) > 7) return state;
  const shot = previewShot(state);
  if (!shot?.blocked) return { ...state, message: "先选一艘被炮岛遮住的敌舰，再搭星链。" };
  if (!shot.inArc) return { ...state, message: "目标还在炮口射界外；先转岛把火线对准，再搭星链。" };
  if (shot.blocker !== islandId) {
    const blocker = state.islands.find((item) => item.id === shot.blocker);
    return { ...state, message: `火线被${blocker?.name ?? "炮岛"}遮住；星链需要连到这座岛。` };
  }
  const next = completeCommand(state, "navigator", `以${from.name}和${to.name}搭起一轮星链，可绕过一处遮挡。`);
  next.relayCharges -= 1;
  next.relay = { from: from.id, to: to.id, round: state.round };
  return next;
}

export function previewShot(state, targetId = state.selectedTarget) {
  const target = state.enemies.find((enemy) => enemy.id === targetId && enemy.alive);
  const island = state.islands.find((item) => item.id === state.selectedIsland);
  if (!target || !island) return null;
  const targetBearing = (Math.atan2(target.z - island.z, target.x - island.x) * 180) / Math.PI;
  const cannonBearing = island.rotation * 45;
  const relative = wrapDegrees(targetBearing - cannonBearing);
  const error = angularDistance(relative, state.aimOffset);
  const inArc = Math.abs(relative) <= AIM_LIMIT;
  const blockers = state.islands.filter((candidate) => {
    if (candidate.id === island.id || candidate.id === "core") return false;
    const dx = target.x - island.x;
    const dz = target.z - island.z;
    const length2 = dx * dx + dz * dz;
    const t = ((candidate.x - island.x) * dx + (candidate.z - island.z) * dz) / length2;
    if (t <= 0.08 || t >= 0.92) return false;
    const px = island.x + dx * t;
    const pz = island.z + dz * t;
    return Math.hypot(candidate.x - px, candidate.z - pz) < 0.78;
  });
  const relayed = blockers.length > 0 && state.relay?.from === island.id
    && state.relay?.to === blockers[0].id && state.relay.round === state.round;
  return {
    targetBearing,
    cannonBearing,
    relative,
    error,
    inArc,
    blocked: blockers.length > 0 && !relayed,
    blocker: blockers[0]?.id ?? null,
    relayed,
    accurate: inArc && error <= state.precision && (blockers.length === 0 || relayed),
  };
}

export function fireAt(state, targetId = state.selectedTarget) {
  if (!canCommand(state, "gunner") || state.ammo < 1) return state;
  const target = state.enemies.find((enemy) => enemy.id === targetId && enemy.alive);
  const preview = previewShot(state, targetId);
  if (!target || !preview) return state;
  const next = completeCommand(state, "gunner", "");
  next.ammo -= 1;
  next.selectedTarget = targetId;
  if (preview.accurate) {
    const hit = next.enemies.find((enemy) => enemy.id === targetId);
    if (hit.shield) {
      hit.shield = false;
      next.message = `${hit.name}的护幕被击碎；再一次命中就能击退它。`;
    } else {
      hit.hp -= 1;
      if (hit.hp <= 0) {
        hit.alive = false;
        next.kills += 1;
        next.stageKills += 1;
        next.score += 100;
        next.message = `命中弱点，${hit.name}被击退。配额 ${next.stageKills}/${next.quota}。`;
      } else next.message = `${hit.name}受到命中，仍需再击一次。`;
    }
    if (preview.relayed) {
      const chained = next.enemies.find((enemy) => enemy.alive && enemy.id !== targetId && angularDistance(enemy.bearing, target.bearing) <= 20);
      if (chained) {
        chained.hp -= 1;
        if (chained.hp <= 0 && !chained.shield) {
          chained.alive = false;
          next.kills += 1;
          next.stageKills += 1;
          next.score += 60;
          next.message += ` 星链余波也击退了${chained.name}。`;
        }
      }
      next.relay = null;
    }
  } else {
    next.message = preview.blocked
      ? "炮岛遮住了这条火线；旋转炮岛或搭起星链再射。"
      : !preview.inArc
        ? "目标在炮口射界外；舵星师可以转动这座炮岛。"
        : `炮弹偏离 ${Math.round(preview.error)}°。敌舰仍按预告推进。`;
  }
  return next;
}

export function brace(state) {
  if (!canCommand(state, "warden") || state.wards < 1) return state;
  const next = completeCommand(state, "warden", "守钟人展开护幕，抵挡本轮第一发命中天文台的弹药。 ");
  next.wards -= 1;
  next.guardActive = true;
  return next;
}

function attackPhase(state) {
  const next = clone(state);
  const survivors = [];
  let shieldSpent = false;
  for (const enemy of next.enemies) {
    if (!enemy.alive) continue;
    if (enemy.eta > 1) {
      enemy.eta -= 1;
      survivors.push(enemy);
      continue;
    }
    if (next.guardActive && !shieldSpent) {
      shieldSpent = true;
      next.message = `护幕挡住了${enemy.name}的炮火，天文台安全。`;
    } else {
      next.core = Math.max(0, next.core - enemy.damage);
      next.message = `${enemy.name}命中天文台，完整度 ${next.core}/${next.maxCore}。`;
    }
  }
  next.enemies = survivors;
  next.guardActive = false;
  return next;
}

export function finishRound(state) {
  if (state.phase !== "command" || state.orders < 1) return state;
  let next = attackPhase(state);
  if (next.core <= 0) {
    next.phase = "lost";
    next.message = "天文台失守。重开后调整炮岛方向和射击顺序。";
    return next;
  }
  if (next.round >= next.roundLimit) {
    if (next.stageKills < next.quota) {
      next.phase = "lost";
      next.message = `本段只击退 ${next.stageKills}/${next.quota} 艘，雾舰队越过防线。`;
      return next;
    }
    if (next.stage >= STAGES) {
      next.phase = "won";
      next.message = `雾冠守住了。你击退 ${next.kills} 艘敌舰，天文台完整度 ${next.core}/${next.maxCore}。`;
      return next;
    }
    next.phase = "upgrade";
    next.message = `配额达成。炮岛扩出新环，选一项改装准备第 ${next.stage + 1} 段。`;
    return next;
  }
  next.round += 1;
  next.crew = freshCrew();
  next.orders = 0;
  next.relay = null;
  next.message = `第 ${next.round} 轮。选好舵星师、炮手和守钟人的命令次序。`;
  return next;
}

export function chooseUpgrade(state, upgrade) {
  if (state.phase !== "upgrade" || !["ammo", "ward", "precision"].includes(upgrade)) return state;
  const next = clone(state);
  next.upgrades.push(upgrade);
  if (upgrade === "ammo") {
    next.maxAmmo += 2;
    next.message = "改装完成：弹舱扩容两发。";
  } else if (upgrade === "ward") {
    next.wards += 1;
    next.message = "改装完成：守钟人多带一枚护符。";
  } else {
    next.precision = Math.min(16, next.precision + 3);
    next.message = `改装完成：瞄准窗口扩大到 ${next.precision}°。`;
  }
  next.stage += 1;
  next.phase = "command";
  next.ammo = next.maxAmmo;
  next.round = 1;
  next.stageKills = 0;
  next.crew = freshCrew();
  next.orders = 0;
  next.guardActive = false;
  next.relay = null;
  next.islands = makeIslands(next.seed, next.stage);
  next.enemies = makeEnemies(next.seed, next.stage);
  next.selectedIsland = "west";
  next.selectedTarget = null;
  next.aimOffset = 0;
  return next;
}

export function statusFor(state) {
  if (state.phase === "ready") return "远征待命";
  if (state.phase === "upgrade") return `第 ${state.stage} 段完成 · 炮岛扩张`;
  if (state.phase === "won") return "远征成功";
  if (state.phase === "lost") return "防线失守";
  return `第 ${state.stage} 段 · 第 ${state.round}/${state.roundLimit} 轮`;
}

export function validateRun(state) {
  return Boolean(state && Number.isInteger(state.seed) && ["ready", "command", "upgrade", "won", "lost"].includes(state.phase)
    && state.stage >= 1 && state.stage <= STAGES && state.round >= 1 && state.round <= ROUNDS_PER_STAGE
    && state.islands?.length >= 4 && state.enemies?.length <= 3 && state.crew?.gunner && state.crew?.navigator && state.crew?.warden
    && Number.isInteger(state.core) && state.core >= 0 && state.core <= state.maxCore
    && Number.isInteger(state.ammo) && state.ammo >= 0 && Number.isInteger(state.wards) && state.wards >= 0);
}

export function targetAimOffset(state, targetId = state.selectedTarget) {
  const shot = previewShot(state, targetId);
  if (!shot) return null;
  return Math.max(-AIM_LIMIT, Math.min(AIM_LIMIT, Math.round(shot.relative)));
}

export function orientationName(rotation) {
  return ["东", "东南", "南", "西南", "西", "西北", "北", "东北"][((rotation % 8) + 8) % 8];
}
