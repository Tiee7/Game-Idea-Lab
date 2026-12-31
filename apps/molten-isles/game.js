// Deterministic flight rules. Rendering and DOM stay in play.js / scene.js.
export const STAGES = 3;
export const STAGE_LENGTH = 300;
export const COURSE_LENGTH = STAGES * STAGE_LENGTH;
export const MAX_OFFSET = 3.15;
export const MODULES = Object.freeze({
  coil: { name: "磁脉线圈", mount: "prow", effect: "过载推进延长至 2.5 秒" },
  ward: { name: "相位护网", mount: "port", effect: "每段可主动挡下一次热浪" },
  tow: { name: "引锻牵头", mount: "stern", effect: "更远收集锻芯，每枚额外充电" },
});
export const MOUNTS = Object.freeze({
  prow: { name: "船首", effect: "巡航速度 +0.7" },
  port: { name: "左舷", effect: "舰核上限 +1，并修复 1 格" },
  stern: { name: "尾机", effect: "每次启航补充 1 枚电芯" },
});

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const smooth = (x) => {
  const v = clamp(x, 0, 1);
  return v * v * (3 - 2 * v);
};

// Each alternative leaves a common island hub, separates, and returns to the
// next shared hub. The mirrored curves never cross inside a flight segment.
export function pathX(route, progress, length = STAGE_LENGTH) {
  const lane = route === "outer" ? -4.8 : 4.8;
  const depart = smooth(progress / 26);
  const arrive = smooth((length - progress) / 26);
  return lane * depart * arrive;
}

export function routesAreNonCrossing(length = STAGE_LENGTH, samples = 240) {
  for (let i = 1; i < samples; i++) {
    const p = (length * i) / samples;
    if (pathX("outer", p, length) * pathX("inner", p, length) >= 0) return false;
  }
  return true;
}

export function hazardsFor(seed, stage, route) {
  let n = (seed ^ Math.imul(stage + 1, 0x9e3779b1) ^ (route === "inner" ? 0x85ebca6b : 0xc2b2ae35)) >>> 0;
  const rand = () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return n / 4294967296;
  };
  const marks = route === "outer" ? [156] : [70, 158, 245];
  return marks.map((base, i) => ({
    id: `${stage}-${route}-${i}`,
    at: base + Math.round((rand() - 0.5) * 18),
    center: Math.round((rand() * 2 - 1) * 12) / 10,
    width: route === "outer" ? 0.88 : 0.94,
    kind: (i + stage) % 2 ? "arm" : "vent",
    hit: false,
  }));
}

export function create(seed = 113, bestTime = 0) {
  return {
    seed: Number.isInteger(seed) ? seed : 113,
    bestTime: Number.isFinite(bestTime) && bestTime > 0 ? bestTime : 0,
    phase: "dock",
    stage: 0,
    route: "outer",
    selectedModule: "coil",
    selectedMount: "prow",
    module: null,
    mount: null,
    hull: 3,
    maxHull: 3,
    coreIntegrity: 3,
    energy: 1,
    cores: 0,
    stageProgress: 0,
    totalProgress: 0,
    speed: 0,
    rivalDistance: 0,
    time: 0,
    stageElapsed: 0,
    laneOffset: 0,
    laneVelocity: 0,
    boostTimer: 0,
    shieldTimer: 0,
    shieldCharges: 0,
    hazards: [],
    pickups: [],
    report: "先选航线与模块，再离开熔炉泊位。",
    lastEvent: "",
    eventTimer: 0,
    result: "",
    splits: [],
  };
}

export function selectRoute(state, route) {
  if (state.phase !== "dock" || !["outer", "inner"].includes(route)) return false;
  state.route = route;
  return true;
}

export function selectModule(state, module) {
  if (state.phase !== "dock" || !MODULES[module]) return false;
  state.selectedModule = module;
  return true;
}

export function selectMount(state, mount) {
  if (state.phase !== "dock" || !MOUNTS[mount]) return false;
  state.selectedMount = mount;
  return true;
}

export function install(state, module = state.selectedModule, mount = state.selectedMount) {
  if (state.phase !== "dock" || !MODULES[module] || !MOUNTS[mount]) return false;
  state.module = module;
  state.mount = mount;
  state.selectedModule = module;
  state.selectedMount = mount;
  state.maxHull = mount === "port" ? 4 : 3;
  state.hull = clamp(state.hull + (mount === "port" ? 1 : 0), 1, state.maxHull);
  state.report = `${MODULES[module].name}已装入${MOUNTS[mount].name}硬点。`;
  return true;
}

export function launch(state) {
  if (state.phase !== "dock") return false;
  state.phase = "flight";
  state.stageProgress = 0;
  state.totalProgress = state.stage * STAGE_LENGTH;
  state.stageElapsed = 0;
  state.laneOffset = 0;
  state.laneVelocity = 0;
  state.hazards = hazardsFor(state.seed, state.stage, state.route);
  state.pickups = state.route === "outer"
    ? [
        { at: 82, offset: -1.55, taken: false },
        { at: 217, offset: 1.55, taken: false },
      ]
    : [];
  state.shieldCharges = state.module === "ward" ? 1 : 0;
  state.shieldTimer = 0;
  if (state.route === "outer") state.energy = Math.min(7, state.energy + 1);
  if (state.mount === "stern") state.energy = Math.min(7, state.energy + 1);
  state.report = state.route === "inner"
    ? "内航线已锁定。三处机械臂交错，贴着预告标沿边缘切线。"
    : "外环航线已锁定。速度较慢，但两枚散落锻芯可补充过载。";
  state.lastEvent = "启航";
  state.eventTimer = 0.8;
  return true;
}

export function activateShield(state) {
  if (state.phase !== "flight" || state.module !== "ward" || state.shieldCharges < 1) return false;
  state.shieldCharges--;
  state.shieldTimer = 1.65;
  state.lastEvent = "相位护网展开";
  state.eventTimer = 1.1;
  return true;
}

export function requestBoost(state) {
  if (state.phase !== "flight" || state.energy < 1 || state.boostTimer > 0) return false;
  state.energy--;
  state.boostTimer = state.module === "coil" ? 2.5 : 1.65;
  state.lastEvent = "过载推进";
  state.eventTimer = 0.8;
  return true;
}

function finishStage(state) {
  const island = state.stage + 1;
  const rivalCleared = state.rivalDistance >= island * STAGE_LENGTH;
  state.splits.push({ island, time: Number(state.stageElapsed.toFixed(2)), rivalCleared });
  if (rivalCleared) {
    state.coreIntegrity--;
    state.lastEvent = "对手先抵岛 · 炉心失稳";
    state.eventTimer = 1.5;
  } else {
    state.lastEvent = "抢先抵达 · 炉心守住";
    state.eventTimer = 1.5;
  }
  if (state.stage === STAGES - 1) {
    if (state.coreIntegrity > 0 && state.rivalDistance < COURSE_LENGTH) {
      state.phase = "won";
      state.result = "三座炉岛全部守住";
      state.bestTime = state.bestTime ? Math.min(state.bestTime, state.time) : state.time;
    } else {
      state.phase = "lost";
      state.result = state.coreIntegrity <= 0 ? "炉心失稳，群岛熔线中断" : "巡检艇先一步抵达终点";
    }
    state.report = state.phase === "won"
      ? "最后一座浮炉已点亮。三岛赛程结束，飞行记录已更新。"
      : state.coreIntegrity <= 0
        ? "对手抢先抵达太多次。下次用内航线追回时间，或装上护网守住舰核。"
        : "巡检艇抢先冲过终点。多用锻芯过载，或在危险窗口前少踩一段油门。";
    return;
  }
  state.stage++;
  state.phase = "dock";
  state.totalProgress = state.stage * STAGE_LENGTH;
  state.stageProgress = 0;
  state.laneOffset = 0;
  state.report = `第 ${state.stage} 座炉岛已抵达。更换模块与航线后继续竞速。`;
}

export function step(state, input = {}, dt = 1 / 60) {
  if (state.phase !== "flight" || !Number.isFinite(dt) || dt <= 0) return state;
  const t = Math.min(0.16, dt);
  const steer = clamp(Number(input.steer) || 0, -1, 1);
  if (input.boost) requestBoost(state);
  if (input.shield) activateShield(state);

  const priorProgress = state.stageProgress;
  state.time += t;
  state.stageElapsed += t;
  state.rivalDistance += 15.15 * t;
  state.boostTimer = Math.max(0, state.boostTimer - t);
  state.shieldTimer = Math.max(0, state.shieldTimer - t);
  state.eventTimer = Math.max(0, state.eventTimer - t);

  const routeBase = state.route === "inner" ? 15.35 : 13.85;
  const mountSpeed = state.mount === "prow" ? 0.7 : 0;
  const throttle = clamp(Number(input.throttle) || 0, -1, 1);
  const boost = state.boostTimer > 0 ? 6.9 : 0;
  const targetSpeed = clamp(routeBase + mountSpeed + throttle * 1.55 + boost, 8, 21);
  state.speed += (targetSpeed - state.speed) * Math.min(1, t * 2.5);

  state.laneVelocity = clamp((state.laneVelocity + steer * 15 * t) * Math.exp(-2.6 * t), -8.2, 8.2);
  state.laneOffset = clamp(state.laneOffset + state.laneVelocity * t, -MAX_OFFSET, MAX_OFFSET);
  state.stageProgress += state.speed * t;
  state.totalProgress = state.stage * STAGE_LENGTH + state.stageProgress;

  for (const hazard of state.hazards) {
    if (hazard.hit || priorProgress >= hazard.at || state.stageProgress < hazard.at) continue;
    hazard.hit = true;
    if (Math.abs(state.laneOffset - hazard.center) <= hazard.width) {
      if (state.shieldTimer > 0) {
        state.shieldTimer = 0;
        state.lastEvent = "护网吸收热浪";
        state.eventTimer = 1.1;
      } else {
        state.hull--;
        state.speed = Math.max(8, state.speed - 3.8);
        state.lastEvent = `擦撞${hazard.kind === "arm" ? "机械臂" : "热风墙"} · 船核受损`;
        state.eventTimer = 1.2;
        if (state.hull <= 0) {
          state.phase = "lost";
          state.result = "维修艇失去升力";
          state.report = "船核耐久耗尽。红色扇区出现时，侧移出标记线或提前开护网。";
          return state;
        }
      }
    } else {
      state.lastEvent = "切线成功";
      state.eventTimer = 0.55;
    }
  }

  for (const pickup of state.pickups) {
    if (pickup.taken || priorProgress >= pickup.at || state.stageProgress < pickup.at) continue;
    const radius = state.module === "tow" ? 2.7 : 1.05;
    if (Math.abs(state.laneOffset - pickup.offset) <= radius) {
      pickup.taken = true;
      const gain = state.module === "tow" ? 2 : 1;
      state.energy = Math.min(7, state.energy + gain);
      state.cores++;
      state.lastEvent = `回收锻芯 +${gain} 过载`;
      state.eventTimer = 1;
    }
  }

  if (state.rivalDistance >= COURSE_LENGTH && state.totalProgress < COURSE_LENGTH) {
    state.phase = "lost";
    state.result = "巡检艇先一步抵达终点";
    state.report = "对手已经冲过最后一道炉门。尝试内航线、短促过载，或先用刹车躲开预警。";
    return state;
  }
  if (state.stageProgress >= STAGE_LENGTH) finishStage(state);
  return state;
}

export function pause(state) {
  if (state.phase !== "flight") return false;
  state.phase = "paused";
  return true;
}

export function resume(state) {
  if (state.phase !== "paused") return false;
  state.phase = "flight";
  return true;
}

export function reset(seed = 113, bestTime = 0) {
  return create(seed, bestTime);
}
