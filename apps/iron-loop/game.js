// Deterministic rules for 锈环回声. Positions use eight stations around one
// oval rail; the renderer is deliberately kept out of this module.
export const STATIONS = 8;
export const ZONES = {
  harbor: { title: "环港", anchors: [2, 6], speed: 1.34, interval: 7.2 },
  foundry: { title: "铸造区", anchors: [2, 6], speed: 1.22, interval: 6.6 },
  reactor: { title: "反应堆", anchors: [1, 3, 5], speed: 1.15, interval: 5.9 },
};

const cap = (value, max) => Math.max(0, Math.min(max, value));
const wrap = (position) => (position % STATIONS + STATIONS) % STATIONS;
const distance = (a, b) => {
  const gap = Math.abs(wrap(a) - wrap(b));
  return Math.min(gap, STATIONS - gap);
};
const has = (run, zone, station) => run.relays[zone].includes(station);
const listTargets = (run) => {
  const installed = run.relays[run.zone];
  return installed.length ? installed : ZONES[run.zone].anchors;
};

export function createRun() {
  return {
    phase: "ready",
    zone: "harbor",
    position: 1.72,
    facing: 1,
    core: 6,
    maxCore: 6,
    charge: 7,
    maxCharge: 12,
    parts: 4,
    guards: 2,
    score: 0,
    time: 0,
    nextAttack: 7.2,
    pulse: null,
    pulseCount: 0,
    relays: { harbor: [0, 4], foundry: [], reactor: [] },
    visits: { foundry: false, reactor: false },
    coupler: false,
    event: "沿着椭圆环轨驾驶。先把环港的继电器接到 2 号位。",
    flash: 0,
  };
}

export function startRun(run) {
  if (run.phase === "ready") {
    run.phase = "playing";
    run.event = "环港继电器：2 / 6。驶到空接口，按 E 安装。红色脉冲靠近时踩空格弹反。";
  }
  return run;
}

export function nearestStation(run) {
  const rounded = Math.round(wrap(run.position));
  return distance(run.position, rounded) <= 0.34 ? rounded : null;
}

function enterZone(run, zone) {
  run.zone = zone;
  run.position = zone === "foundry" ? 7.35 : zone === "reactor" ? 0.1 : 0.15;
  run.pulse = null;
  run.nextAttack = ZONES[zone].interval;
  if (zone === "foundry" && !run.visits.foundry) {
    run.visits.foundry = true;
    run.charge = cap(run.charge + 5, run.maxCharge);
    run.parts += 2;
    run.event = "铸造区补给：+5 电荷、+2 合金。接好 2 / 6 两个接口，激活相位耦合器。";
  } else if (zone === "reactor" && !run.visits.reactor) {
    run.visits.reactor = true;
    run.charge = cap(run.charge + 3, run.maxCharge);
    run.parts += 2;
    run.event = "反应堆补给：+3 电荷、+2 合金。接通 1 / 3 / 5，关停脉冲源。";
  } else if (zone === "harbor") {
    run.event = "回到环港。相位耦合器已启动，最后一处冷却接口在 6 号位。";
  } else {
    run.event = "离开反应堆。找到环港 7 号闸门，继续推进。";
  }
}

export function interact(run) {
  if (run.phase !== "playing") return run;
  const station = nearestStation(run);
  if (run.zone === "harbor" && station === 3) {
    if (!has(run, "harbor", 2)) {
      run.event = "先接通环港 2 号位，铸造门才会通电。";
    } else {
      enterZone(run, "foundry");
    }
    return run;
  }
  if (run.zone === "foundry" && station === 0) {
    enterZone(run, "harbor");
    return run;
  }
  if (run.zone === "harbor" && station === 7) {
    if (!run.coupler || !has(run, "harbor", 6)) {
      run.event = "反应堆闸门断电。先取得相位耦合器，再接通环港 6 号位。";
    } else {
      enterZone(run, "reactor");
    }
    return run;
  }
  if (run.zone === "reactor" && station === 7) {
    enterZone(run, "harbor");
    return run;
  }

  if (station === null || !ZONES[run.zone].anchors.includes(station)) {
    run.event = "接口在亮起的铆钉标记旁。靠近一个空接口再安装继电器。";
    return run;
  }
  if (has(run, run.zone, station)) {
    run.event = `节点 ${station} 已接通。${run.pulse ? "当前优先处理红色脉冲。" : "沿环轨前往下一个接口。"}`;
    return run;
  }
  if (run.charge < 2 || run.parts < 1) {
    run.event = `安装需要 2 电荷和 1 合金；现有 ${run.charge} 电荷、${run.parts} 合金。`;
    return run;
  }
  run.charge -= 2;
  run.parts -= 1;
  run.relays[run.zone].push(station);
  run.relays[run.zone].sort((a, b) => a - b);
  run.score += 250;
  run.flash = 0.65;
  run.event = `节点 ${station} 接通。继电器咬合，冷却线路开始导流。`;

  if (run.zone === "foundry" && ZONES.foundry.anchors.every((node) => has(run, "foundry", node))) {
    run.coupler = true;
    run.charge = cap(run.charge + 2, run.maxCharge);
    run.parts += 1;
    run.score += 700;
    run.event = "铸造回路闭合！相位耦合器上线，补充 +2 电荷、+1 合金。现在回到环港。";
  } else if (run.zone === "harbor" && run.coupler && has(run, "harbor", 6)) {
    run.score += 450;
    run.event = "环港冷却回路闭合。7 号闸门已连接反应堆。";
  } else if (run.zone === "reactor" && ZONES.reactor.anchors.every((node) => has(run, "reactor", node))) {
    run.phase = "won";
    run.score += 1500 + Math.max(0, run.core) * 150;
    run.event = `反应堆脉冲停止。核心完整度 ${run.core}/${run.maxCore}，线路总分 ${run.score}。`;
  }
  return run;
}

export function parry(run) {
  if (run.phase !== "playing") return run;
  const pulse = run.pulse;
  if (!pulse) {
    run.event = "弹反已就绪。等红色脉冲出现，再驶到它标记的节点。";
    return run;
  }
  if (distance(run.position, pulse.target) > 0.48) {
    run.event = `脉冲锁定节点 ${pulse.target}。先沿环轨驶到红色标记处。`;
    return run;
  }
  if (pulse.remaining > 0.58) {
    run.event = "过早！等脉冲压进最后半秒再弹反。";
    return run;
  }
  if (pulse.remaining < -0.06) {
    run.event = "冲击已穿过节点。下一次红光亮起时留意最后半秒。";
    return run;
  }
  run.pulse = null;
  run.charge = cap(run.charge + 1, run.maxCharge);
  run.score += 180;
  run.flash = 0.7;
  run.event = "时机正好。脉冲弹回管线，核心无损并返还 1 电荷。";
  return run;
}

export function guard(run) {
  if (run.phase !== "playing") return run;
  if (!run.pulse) {
    run.event = "护卫只在红色脉冲飞行时待命。按 Q 可以拦下一次漏掉的冲击。";
  } else if (run.guards <= 0) {
    run.event = "护卫次数已经用完。把握弹反窗口，或寻找更短的行驶路线。";
  } else {
    run.pulse.guarded = true;
    run.event = `护卫已部署。它会拦下节点 ${run.pulse.target} 的一次冲击。`;
  }
  return run;
}

function resolvePulse(run) {
  const pulse = run.pulse;
  if (!pulse) return;
  if (pulse.guarded && run.guards > 0) {
    run.guards -= 1;
    run.score += 60;
    run.event = `护卫拦下节点 ${pulse.target} 的冲击。剩余护卫 ${run.guards}。`;
  } else {
    run.core -= 1;
    run.event = `冲击穿过节点 ${pulse.target}！核心 -1。再承受 ${Math.max(0, run.core)} 次就会熄灭。`;
    if (run.core <= 0) {
      run.phase = "lost";
      run.event = `核心熄灭，线路中断。最终得分 ${run.score}。重开后可以更早转向目标节点。`;
    }
  }
  run.pulse = null;
  run.flash = 0.35;
}

export function tick(run, input = {}, seconds = 0) {
  if (run.phase !== "playing" || seconds <= 0) return run;
  const dt = Math.min(0.1, seconds);
  const move = Math.sign(Number(input.move) || 0);
  if (move) {
    run.facing = move;
    run.position = wrap(run.position + move * ZONES[run.zone].speed * dt);
  }
  run.time += dt;
  run.flash = Math.max(0, run.flash - dt);
  if (run.pulse) {
    run.pulse.remaining -= dt;
    if (run.pulse.remaining <= 0) resolvePulse(run);
  } else {
    run.nextAttack -= dt;
    if (run.nextAttack <= 0 && run.phase === "playing") {
      const targets = listTargets(run);
      const target = targets[run.pulseCount % targets.length];
      run.pulseCount += 1;
      run.pulse = { target, remaining: 2.15, guarded: false };
      run.nextAttack = ZONES[run.zone].interval;
      run.event = `红色脉冲锁定节点 ${target}！驶过去，在最后半秒按空格弹反。`;
    }
  }
  return run;
}

export function objective(run) {
  if (run.phase === "ready") return "沿环轨驾驶，连接节点并关停反应堆。";
  if (run.phase === "lost") return "核心熄灭 · 按 R 重开";
  if (run.phase === "won") return "回路已闭合 · 反应堆静默";
  if (run.zone === "harbor") {
    if (!has(run, "harbor", 2)) return "环港：接通 2 号接口 → 驶向 3 号铸造门";
    if (!run.coupler) return "环港：驶向 3 号铸造门，寻找相位耦合器";
    if (!has(run, "harbor", 6)) return "环港：返回 6 号接口 → 驶向 7 号反应堆闸门";
    return "环港冷却回路已通 · 前往 7 号反应堆闸门";
  }
  if (run.zone === "foundry") {
    if (!run.coupler) return "铸造区：接通 2 / 6 接口，制造相位耦合器";
    return "相位耦合器已上线 · 驶向 0 号返程门";
  }
  return "反应堆：接通 1 / 3 / 5 接口，停止脉冲源";
}

export function actionLabel(run) {
  if (run.phase !== "playing") return "交互";
  const station = nearestStation(run);
  if (run.zone === "harbor" && station === 3 && has(run, "harbor", 2)) return "进入铸造区";
  if (run.zone === "foundry" && station === 0) return "返回环港";
  if (run.zone === "harbor" && station === 7 && run.coupler && has(run, "harbor", 6)) return "进入反应堆";
  if (run.zone === "reactor" && station === 7) return "返回环港";
  if (station !== null && ZONES[run.zone].anchors.includes(station) && !has(run, run.zone, station)) return "安装继电器";
  return "靠近接口";
}
