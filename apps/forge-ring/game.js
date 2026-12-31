export const STAGES = 3;
export const STAGE_DISTANCE = 252;
export const COURSE_DISTANCE = STAGES * STAGE_DISTANCE;
export const LANES = Object.freeze({ outer: -2.45, inner: 2.45 });
export const MOLDS = Object.freeze([
  { id: "copper", name: "紫铜导芯", symbol: "◇", effect: "铸出加宽落台" },
  { id: "ceramic", name: "白瓷轴套", symbol: "○", effect: "追加一格揭示电量" },
  { id: "titanium", name: "钛钢棘轮", symbol: "△", effect: "铸出终端桥" },
]);

const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const stable = (state) => state && typeof state === "object" && !Array.isArray(state);

function stagePlan(stage) {
  const heat = stage * 7;
  return {
    moldAt: 126 - stage * 4,
    outer: [
      { id: `press-o-${stage}`, at: 91 - heat, lane: LANES.outer, type: "press", hidden: false },
      { id: `gap-o-${stage}`, at: 191 - heat, lane: LANES.outer, type: "gap", hidden: false },
    ],
    inner: [
      { id: `arm-i-${stage}`, at: 82 - heat, lane: LANES.inner, type: "arm", hidden: stage > 0 },
      { id: `gap-i-${stage}`, at: 150 - heat, lane: LANES.inner, type: "gap", hidden: true },
      { id: `press-i-${stage}`, at: 204 - heat, lane: LANES.inner, type: "press", hidden: false },
    ],
  };
}

export function layoutFor(stage) {
  const plan = stagePlan(clamp(Number(stage) || 0, 0, STAGES - 1));
  return {
    moldAt: plan.moldAt,
    outer: plan.outer.map((event) => ({ ...event })),
    inner: plan.inner.map((event) => ({ ...event })),
  };
}

export function create(seed = 114, bestTime = 0) {
  return {
    version: 1,
    seed: Number.isInteger(seed) ? seed : 114,
    bestTime: Number.isFinite(bestTime) && bestTime > 0 ? bestTime : 0,
    phase: "bay",
    stage: 0,
    stageDistance: 0,
    totalDistance: 0,
    elapsed: 0,
    speed: 0,
    x: 0,
    xVelocity: 0,
    alignTime: 0,
    jumpTime: 0,
    rotation: 0,
    route: "",
    gatePassed: false,
    charges: 1,
    revealTime: 0,
    molds: [],
    produced: [],
    cleared: [],
    events: stagePlan(0).outer.concat(stagePlan(0).inner).map((event) => ({ ...event, resolved: false })),
    warning: null,
    message: "领航员可旋转前方转盘；车手转向连接轨并起跳。",
    notice: "",
    noticeTime: 0,
    result: "",
    failReason: "",
  };
}

export function currentMold(state) {
  return MOLDS[state.stage] ?? null;
}

export function rotate(state) {
  if (state.phase !== "bay" && (state.phase !== "running" || state.gatePassed)) return false;
  state.rotation = 1 - state.rotation;
  state.notice = state.rotation ? "转盘已旋至 90° · 内侧捷轨接通" : "转盘回到 0° · 外侧宽轨接通";
  state.noticeTime = 1.2;
  return true;
}

export function reveal(state) {
  if (state.phase !== "running" || state.charges < 1 || !state.events.some((event) => event.hidden && !event.resolved)) return false;
  state.charges--;
  state.revealTime = 3.8;
  state.notice = "脉冲展开 · 隐藏落台与危险已标出";
  state.noticeTime = 1.8;
  return true;
}

export function launch(state) {
  if (state.phase === "failed") retryStage(state);
  if (state.phase !== "bay") return false;
  const plan = stagePlan(state.stage);
  state.events = (state.rotation ? plan.inner : plan.outer).map((event) => ({ ...event, resolved: false }));
  state.phase = "running";
  state.stageDistance = 0;
  state.x = 0;
  state.xVelocity = 0;
  state.alignTime = 0;
  state.jumpTime = 0;
  state.route = "";
  state.gatePassed = false;
  state.revealTime = 0;
  state.warning = null;
  state.message = "靠近转盘前选好朝向，并把车身带到对应连接轨。";
  return true;
}

export function retryStage(state) {
  if (state.phase !== "failed") return false;
  state.phase = "bay";
  state.stageDistance = 0;
  state.x = 0;
  state.xVelocity = 0;
  state.alignTime = 0;
  state.jumpTime = 0;
  state.rotation = 0;
  state.route = "";
  state.gatePassed = false;
  state.revealTime = 0;
  state.warning = null;
  state.events = [];
  state.failReason = "";
  state.message = `回到第 ${state.stage + 1} 座铸台。已生产的模具保留。`;
  return true;
}

export function pause(state) {
  if (state.phase !== "running") return false;
  state.phase = "paused";
  state.message = "炉环暂停。";
  return true;
}

export function resume(state) {
  if (state.phase !== "paused") return false;
  state.phase = "running";
  state.message = "继续穿越炉环。";
  return true;
}

export function reset(seed = 114, bestTime = 0) {
  return create(seed, bestTime);
}

export function fail(state, reason) {
  if (state.phase !== "running") return false;
  state.phase = "failed";
  state.failReason = reason;
  state.message = `${reason} · 回到最近铸台，可立即重试本段。`;
  state.result = "本段中止";
  return true;
}

function collectMold(state) {
  const mold = currentMold(state);
  if (!mold || state.molds.includes(mold.id)) return;
  state.molds.push(mold.id);
  state.produced.push(mold.id);
  if (mold.id === "ceramic") state.charges = Math.min(3, state.charges + 1);
  state.notice = `${mold.name}入炉 · ${mold.effect}`;
  state.noticeTime = 2.4;
}

function finishStage(state) {
  if (!state.molds.includes(currentMold(state).id)) {
    fail(state, "本段模具未回收");
    return;
  }
  if (!state.cleared.includes(state.stage)) state.cleared.push(state.stage);
  if (state.stage === STAGES - 1) {
    state.phase = "won";
    state.result = "三种异形模具已全部投产 · 终端桥接通";
    state.bestTime = state.bestTime ? Math.min(state.bestTime, state.elapsed) : state.elapsed;
    state.message = "产线清空，驶上刚铸出的终端桥。";
    return;
  }
  state.stage++;
  state.phase = "bay";
  state.stageDistance = 0;
  state.totalDistance = state.stage * STAGE_DISTANCE;
  state.speed = 0;
  state.x = 0;
  state.xVelocity = 0;
  state.alignTime = 0;
  state.jumpTime = 0;
  state.rotation = 0;
  state.route = "";
  state.gatePassed = false;
  state.revealTime = 0;
  state.warning = null;
  state.events = [];
  state.message = `${currentMold(state).name}完成投产。更快的下一座炉环已展开。`;
  state.notice = state.produced.at(-1) === "copper" ? "产线扩宽 · 落台容错增加" : "新工段已接通";
  state.noticeTime = 2;
}

function resolveEvent(state, event) {
  if (event.resolved) return;
  event.resolved = true;
  const distanceFromLane = Math.abs(state.x - event.lane);
  if (event.type === "gap") {
    const landingWidth = state.produced.includes("copper") ? 1.18 : 0.82;
    if (distanceFromLane > landingWidth) fail(state, "断轨落点偏出轨面");
    else if (state.jumpTime <= 0.08) fail(state, "断轨未跃过");
    else {
      state.notice = "落台成功";
      state.noticeTime = 0.7;
    }
    return;
  }
  const onLane = distanceFromLane < 0.82;
  if (!onLane) return;
  if (state.jumpTime <= 0.08) {
    fail(state, event.type === "arm" ? "机械臂压入赛道" : "冲床已落下");
  }
}

export function step(state, input = {}, dt = 1 / 60) {
  if (state.phase !== "running" || !Number.isFinite(dt) || dt <= 0) return state;
  const t = Math.min(0.16, dt);
  const steer = clamp(Number(input.steer) || 0, -1, 1);
  const throttle = clamp(Number(input.throttle) || 0, -1, 1);
  if (input.reveal) reveal(state);
  if (input.jump && state.jumpTime <= 0) state.jumpTime = 0.88;

  const previous = state.stageDistance;
  state.elapsed += t;
  state.noticeTime = Math.max(0, state.noticeTime - t);
  state.revealTime = Math.max(0, state.revealTime - t);
  state.jumpTime = Math.max(0, state.jumpTime - t);
  const baseSpeed = 12.2 * (1 + state.stage * 0.05);
  const routeFactor = state.route === "inner" ? 1.16 : 0.93;
  const targetSpeed = clamp(baseSpeed * (1 + throttle * 0.25) * (state.route ? routeFactor : 1), 7, 19.5);
  state.speed += (targetSpeed - state.speed) * Math.min(1, t * 2.2);
  const targetLateralSpeed = steer * 3.2;
  state.xVelocity += (targetLateralSpeed - state.xVelocity) * Math.min(1, t * 10);
  state.x = clamp(state.x + state.xVelocity * t, -4.1, 4.1);
  state.stageDistance += state.speed * t;
  state.totalDistance = state.stage * STAGE_DISTANCE + state.stageDistance;

  if (!state.gatePassed && previous < 45 && state.stageDistance >= 45) {
    const route = state.rotation ? "inner" : "outer";
    const target = LANES[route];
    const offset = Math.abs(state.x - target);
    if (offset > 1.35) {
      fail(state, "车身没有对准转盘出口");
      return state;
    }
    state.route = route;
    state.gatePassed = true;
    const trackHalfWidth = route === "outer" ? 1.0 : 0.74;
    const projectedOffset = Math.abs(state.x + state.xVelocity * 0.4 - target);
    if (Math.max(offset, projectedOffset) > trackHalfWidth) {
      state.alignTime = 0.24;
      state.notice = "磁导轨正在校正车身 · 连接已锁定";
      state.noticeTime = 1.3;
    }
    state.events = stagePlan(state.stage)[route].map((event) => ({ ...event, resolved: false }));
    if (state.alignTime <= 0) {
      state.notice = route === "outer" ? "外侧宽轨接通 · 减速空间更大" : "内侧捷轨接通 · 速度提高，冲床更多";
      state.noticeTime = 2.1;
    }
  }

  if (state.gatePassed) {
    if (state.alignTime > 0) {
      const target = LANES[state.route];
      state.x += (target - state.x) * Math.min(1, t * 14);
      state.xVelocity = 0;
      state.alignTime = Math.max(0, state.alignTime - t);
      if (state.alignTime === 0) state.x = target;
    }
    const trackHalfWidth = state.route === "outer" ? 1.0 : 0.74;
    const upcomingGap = state.events.some((event) => event.type === "gap" && !event.resolved && Math.abs(event.at - state.stageDistance) < 8);
    const producedWidth = upcomingGap && state.produced.includes("copper") ? 0.36 : 0;
    if (state.alignTime <= 0 && Math.abs(state.x - LANES[state.route]) > trackHalfWidth + producedWidth) {
      fail(state, "车辆偏离铸轨");
      return state;
    }
  }

  const moldAt = stagePlan(state.stage).moldAt;
  if (state.gatePassed && previous < moldAt && state.stageDistance >= moldAt) {
    const targetLane = LANES[state.route];
    if (Math.abs(state.x - targetLane) < 1.15) collectMold(state);
  }

  for (const event of state.events) {
    if (event.resolved || previous >= event.at || state.stageDistance < event.at) continue;
    resolveEvent(state, event);
    if (state.phase !== "running") return state;
  }

  const next = state.events.find((event) => !event.resolved && event.at >= state.stageDistance);
  const nextVisible = next && (!next.hidden || state.revealTime > 0);
  state.warning = nextVisible && (state.revealTime > 0 || next.at - state.stageDistance < 22)
    ? { id: next.id, type: next.type, at: next.at, remaining: Math.max(0, next.at - state.stageDistance), lane: next.lane }
    : null;

  if (state.stageDistance >= STAGE_DISTANCE) finishStage(state);
  return state;
}

export function validateSnapshot(value) {
  if (!stable(value) || value.version !== 1 || !["bay", "running", "paused", "failed", "won"].includes(value.phase)) return false;
  if (!Number.isInteger(value.seed) || value.seed < 0 || !Number.isInteger(value.stage) || value.stage < 0 || value.stage >= STAGES) return false;
  if (![value.stageDistance, value.totalDistance, value.elapsed, value.speed, value.x, value.xVelocity, value.alignTime, value.jumpTime, value.rotation, value.charges].every(Number.isFinite)) return false;
  if (value.stageDistance < 0 || value.stageDistance > STAGE_DISTANCE + 20 || value.totalDistance < 0 || value.elapsed < 0 || value.speed < 0 || Math.abs(value.x) > 4.1 || value.alignTime < 0 || value.alignTime > 0.24 || value.rotation < 0 || value.rotation > 1 || value.charges < 0 || value.charges > 3) return false;
  if (!Array.isArray(value.molds) || value.molds.some((id) => !MOLDS.some((m) => m.id === id)) || new Set(value.molds).size !== value.molds.length) return false;
  if (!Array.isArray(value.produced) || value.produced.some((id) => !MOLDS.some((m) => m.id === id)) || new Set(value.produced).size !== value.produced.length) return false;
  if (!Array.isArray(value.cleared) || value.cleared.some((n) => !Number.isInteger(n) || n < 0 || n >= STAGES) || new Set(value.cleared).size !== value.cleared.length) return false;
  if (!Array.isArray(value.events) || value.events.length > 5 || value.events.some((event) => !stable(event) || typeof event.id !== "string" || !Number.isFinite(event.at) || !Number.isFinite(event.lane) || typeof event.resolved !== "boolean")) return false;
  return true;
}

export function snapshot(state) {
  return {
    version: state.version,
    seed: state.seed,
    phase: state.phase,
    stage: state.stage,
    stageDistance: state.stageDistance,
    totalDistance: state.totalDistance,
    elapsed: state.elapsed,
    speed: state.speed,
    x: state.x,
    xVelocity: state.xVelocity,
    alignTime: state.alignTime,
    jumpTime: state.jumpTime,
    rotation: state.rotation,
    route: state.route,
    gatePassed: state.gatePassed,
    charges: state.charges,
    revealTime: state.revealTime,
    molds: [...state.molds],
    produced: [...state.produced],
    cleared: [...state.cleared],
    events: state.events.map((event) => ({ ...event })),
    warning: state.warning ? { ...state.warning } : null,
    message: state.message,
    notice: state.notice,
    noticeTime: state.noticeTime,
    result: state.result,
    failReason: state.failReason,
    bestTime: state.bestTime,
  };
}
