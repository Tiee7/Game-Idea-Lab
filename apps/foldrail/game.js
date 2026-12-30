// Deterministic rules for 折轨断锋. The player repairs a broken rail loop,
// diverts attackers away from the freight core, then completes a full lap.
export const CAMPAIGN = [
  {
    title: "铆线下班",
    stations: 12,
    quota: 4,
    core: 5,
    hull: 3,
    ammo: 3,
    switches: [1, 4, 7, 10],
    gaps: [1, 7],
    spawns: [
      { at: 0, gate: 1, eta: 3, dir: 1, type: "runner", hp: 1 },
      { at: 0, gate: 7, eta: 4, dir: -1, type: "runner", hp: 1 },
      { at: 2, gate: 1, eta: 4, dir: 1, type: "runner", hp: 1 },
      { at: 4, gate: 7, eta: 3, dir: -1, type: "shield", hp: 2 },
      { at: 7, gate: 1, eta: 5, dir: 1, type: "runner", hp: 1 },
      { at: 9, gate: 7, eta: 4, dir: -1, type: "shield", hp: 2 },
    ],
  },
  {
    title: "两班交接",
    stations: 14,
    quota: 6,
    core: 6,
    hull: 3,
    ammo: 4,
    switches: [1, 4, 8, 11],
    gaps: [1, 4, 8],
    spawns: [
      { at: 0, gate: 1, eta: 3, dir: 1, type: "runner", hp: 1 },
      { at: 0, gate: 8, eta: 4, dir: -1, type: "shield", hp: 2 },
      { at: 1, gate: 4, eta: 4, dir: 1, type: "runner", hp: 1 },
      { at: 3, gate: 8, eta: 4, dir: -1, type: "runner", hp: 1 },
      { at: 5, gate: 1, eta: 5, dir: 1, type: "shield", hp: 2 },
      { at: 7, gate: 4, eta: 4, dir: -1, type: "runner", hp: 1 },
      { at: 9, gate: 8, eta: 3, dir: 1, type: "shield", hp: 2 },
      { at: 11, gate: 1, eta: 5, dir: -1, type: "runner", hp: 1 },
      { at: 13, gate: 4, eta: 4, dir: 1, type: "shield", hp: 2 },
    ],
  },
  {
    title: "熔芯返程",
    stations: 16,
    quota: 8,
    core: 7,
    hull: 4,
    ammo: 5,
    switches: [1, 5, 9, 13],
    gaps: [1, 5, 9, 13],
    spawns: [
      { at: 0, gate: 1, eta: 3, dir: 1, type: "runner", hp: 1 },
      { at: 0, gate: 13, eta: 4, dir: -1, type: "shield", hp: 2 },
      { at: 1, gate: 5, eta: 4, dir: 1, type: "runner", hp: 1 },
      { at: 2, gate: 9, eta: 5, dir: -1, type: "runner", hp: 1 },
      { at: 4, gate: 1, eta: 4, dir: 1, type: "shield", hp: 2 },
      { at: 6, gate: 5, eta: 5, dir: -1, type: "runner", hp: 1 },
      { at: 8, gate: 9, eta: 4, dir: 1, type: "shield", hp: 2 },
      { at: 10, gate: 13, eta: 4, dir: -1, type: "runner", hp: 1 },
      { at: 12, gate: 1, eta: 5, dir: 1, type: "runner", hp: 1 },
      { at: 14, gate: 5, eta: 4, dir: -1, type: "shield", hp: 2 },
      { at: 16, gate: 9, eta: 5, dir: 1, type: "runner", hp: 1 },
      { at: 18, gate: 13, eta: 4, dir: -1, type: "shield", hp: 2 },
    ],
  },
];

const copy = (value) => JSON.parse(JSON.stringify(value));
const wrap = (value, length) => (value % length + length) % length;
const nextStation = (station, direction, length) => wrap(station + direction, length);
const gateAt = (run, edge) => run.gaps.includes(edge);
const raiders = (run) => run.enemies.filter((enemy) => enemy.phase === "loop");

export function createRun(chapter = 0) {
  const setup = CAMPAIGN[chapter] ?? CAMPAIGN[0];
  return {
    chapter: CAMPAIGN[chapter] ? chapter : 0,
    stations: setup.stations,
    quota: setup.quota,
    turn: 0,
    score: 0,
    status: "ready",
    player: { pos: 0, facing: 1, hull: setup.hull, maxHull: setup.hull, guard: 0 },
    core: setup.core,
    maxCore: setup.core,
    ammo: setup.ammo,
    maxAmmo: setup.ammo,
    kills: 0,
    gaps: [...setup.gaps],
    lapStart: null,
    lapVisited: [],
    lapSteps: 0,
    lapComplete: false,
    spawnIndex: setup.spawns.filter((spawn) => spawn.at === 0).length,
    enemies: setup.spawns.filter((spawn) => spawn.at === 0).map((spawn, index) => ({
      id: `c${chapter}-e${index + 1}`,
      phase: "incoming",
      name: spawn.type === "shield" ? "盾牌巡检机" : "白面闯线机",
      type: spawn.type,
      hp: spawn.hp,
      maxHp: spawn.hp,
      gate: spawn.gate,
      eta: spawn.eta,
      dir: spawn.dir,
      stun: 0,
    })),
    event: "先看红色进炉线。修复道岔会把来袭者导回外圈，但每个动作后敌人都会前进一步。",
  };
}

export function startRun(run) {
  if (run.status !== "ready") return false;
  run.status = "playing";
  run.event = `第 ${run.chapter + 1} 章：关掉 ${run.gaps.length} 条进炉线，斩杀 ${run.quota} 台机器，再驾车绕线回到起点。`;
  return true;
}

export function edgeFor(run, direction) {
  return direction > 0 ? run.player.pos : wrap(run.player.pos - 1, run.stations);
}

export function canMove(run, direction) {
  if (![-1, 1].includes(direction) || run.status !== "playing") return false;
  return !gateAt(run, edgeFor(run, direction));
}

export function reachableGaps(run) {
  return run.gaps.filter((edge) => run.player.pos === edge || run.player.pos === wrap(edge + 1, run.stations));
}

export function canSlash(run) {
  if (run.status !== "playing") return false;
  return raiders(run).some((enemy) => {
    const delta = wrap((enemy.pos - run.player.pos) * run.player.facing, run.stations);
    return delta === 0 || delta === 1 || delta === 2;
  });
}

export function targetInRange(run, enemy) {
  if (enemy.phase === "incoming") return enemy.eta <= 3;
  const clockwise = wrap(enemy.pos - run.player.pos, run.stations);
  const distance = Math.min(clockwise, run.stations - clockwise);
  return distance <= 3;
}

export function canBrace(run) {
  if (run.status !== "playing" || run.player.guard) return false;
  return run.enemies.some((enemy) =>
    (enemy.phase === "incoming" && enemy.eta <= 1) ||
    (enemy.phase === "loop" && Math.min(wrap(enemy.pos - run.player.pos, run.stations), wrap(run.player.pos - enemy.pos, run.stations)) <= 1),
  );
}

function hitEnemy(run, enemy, damage, fromRear = false) {
  enemy.hp -= damage;
  enemy.stun = Math.max(enemy.stun, 1);
  if (enemy.hp > 0) return false;
  run.enemies = run.enemies.filter((candidate) => candidate !== enemy);
  run.kills += 1;
  run.score += enemy.type === "shield" ? 320 : 220;
  if (fromRear && run.ammo < run.maxAmmo) run.ammo += 1;
  return true;
}

function moveRaiders(run, activeAtStart) {
  const collisions = [];
  for (const enemy of activeAtStart) {
    if (!run.enemies.includes(enemy) || enemy.phase !== "loop") continue;
    if (enemy.stun > 0) {
      enemy.stun -= 1;
      continue;
    }
    let next = nextStation(enemy.pos, enemy.dir, run.stations);
    let edge = enemy.dir > 0 ? enemy.pos : next;
    if (gateAt(run, edge)) {
      enemy.dir *= -1;
      next = nextStation(enemy.pos, enemy.dir, run.stations);
      edge = enemy.dir > 0 ? enemy.pos : next;
    }
    if (gateAt(run, edge)) continue;
    enemy.pos = next;
    if (enemy.pos === run.player.pos) {
      if (run.player.guard) {
        run.player.guard = 0;
        collisions.push(`${enemy.name} 撞上护架，车体无损。`);
      } else {
        run.player.hull -= 1;
        collisions.push(`${enemy.name} 擦过驾驶座，车体 ${run.player.hull}/${run.player.maxHull}。`);
      }
      enemy.pos = nextStation(enemy.pos, enemy.dir, run.stations);
    }
  }
  return collisions;
}

function advanceTurn(run) {
  const setup = CAMPAIGN[run.chapter];
  const activeAtStart = raiders(run);
  run.turn += 1;

  while (run.spawnIndex < setup.spawns.length && setup.spawns[run.spawnIndex].at <= run.turn) {
    const spawn = setup.spawns[run.spawnIndex];
    run.enemies.push({
      id: `c${run.chapter}-e${run.spawnIndex + 1}`,
      phase: "incoming",
      name: spawn.type === "shield" ? "盾牌巡检机" : "白面闯线机",
      type: spawn.type,
      hp: spawn.hp,
      maxHp: spawn.hp,
      gate: spawn.gate,
      eta: spawn.eta,
      dir: spawn.dir,
      stun: 0,
    });
    run.spawnIndex += 1;
  }

  const converted = [];
  const impacts = [];
  for (const enemy of run.enemies) {
    if (enemy.phase !== "incoming") continue;
    if (enemy.stun > 0) {
      enemy.stun -= 1;
      continue;
    }
    enemy.eta -= 1;
    if (enemy.eta > 0) continue;
    if (gateAt(run, enemy.gate)) {
      run.core -= 1;
      impacts.push(`第 ${enemy.gate + 1} 号道岔仍通向炉芯，货心 ${run.core}/${run.maxCore}。`);
      run.enemies = run.enemies.filter((candidate) => candidate !== enemy);
    } else {
      enemy.phase = "loop";
      enemy.pos = enemy.gate;
      enemy.stun = 0;
      converted.push(enemy.name + " 被道岔导入外圈");
    }
  }

  const collisions = moveRaiders(run, activeAtStart);
  if (run.player.guard) run.player.guard = 0;
  const pieces = [...converted, ...impacts, ...collisions];
  if (pieces.length) run.event += " · " + pieces.join("；");
  checkEnd(run);
}

function beginLapIfClosed(run) {
  if (run.gaps.length === 0 && run.lapStart === null) {
    run.lapStart = run.player.pos;
    run.lapVisited = [run.player.pos];
    run.lapSteps = 0;
    run.event += " 线路闭合；现在绕完整圈回到检修起点。";
  }
}

export function move(run, direction) {
  if (!canMove(run, direction)) return false;
  const from = run.player.pos;
  run.player.pos = nextStation(from, direction, run.stations);
  run.player.facing = direction;
  run.event = `检修车驶到 ${run.player.pos + 1} 号轨枕。`;
  if (run.lapStart !== null && !run.lapComplete) {
    run.lapSteps += 1;
    if (!run.lapVisited.includes(run.player.pos)) run.lapVisited.push(run.player.pos);
    if (run.lapSteps >= run.stations && run.lapVisited.length === run.stations && run.player.pos === run.lapStart) {
      run.lapComplete = true;
      run.score += 500;
      run.event = "整圈闭合并回到检修起点。现在只需守住剩余车体并完成斩杀配额。";
    }
  }
  advanceTurn(run);
  return true;
}

export function rotateSwitch(run, edge) {
  if (run.status !== "playing" || !run.gaps.includes(edge)) return false;
  if (run.player.pos !== edge && run.player.pos !== wrap(edge + 1, run.stations)) return false;
  run.gaps = run.gaps.filter((item) => item !== edge);
  run.score += 80;
  run.event = `第 ${edge + 1} 号道岔转过四分之一圈：进炉线断开，外环轨接通。`;
  beginLapIfClosed(run);
  advanceTurn(run);
  return true;
}

export function slash(run) {
  if (!canSlash(run)) return false;
  const targets = raiders(run).filter((enemy) => {
    const delta = wrap((enemy.pos - run.player.pos) * run.player.facing, run.stations);
    return delta === 0 || delta === 1 || delta === 2;
  });
  let killed = 0;
  for (const enemy of targets) {
    const delta = wrap((enemy.pos - run.player.pos) * run.player.facing, run.stations);
    const fromRear = enemy.type === "shield" && run.player.facing === enemy.dir;
    const damage = enemy.type === "shield" ? (fromRear ? 2 : 1) : 1;
    if (hitEnemy(run, enemy, damage, fromRear)) killed += 1;
  }
  if (targets.length > 1 && run.ammo < run.maxAmmo) run.ammo += 1;
  run.event = `弧刃扫过 ${targets.length} 个轨位，${killed} 台机械报废${targets.length > 1 ? "；连斩回收一枚铆钉弹" : ""}。`;
  advanceTurn(run);
  return true;
}

export function shoot(run, enemyId) {
  if (run.status !== "playing" || run.ammo <= 0) return false;
  const enemy = run.enemies.find((candidate) => candidate.id === enemyId);
  if (!enemy || !targetInRange(run, enemy)) return false;
  run.ammo -= 1;
  const killed = hitEnemy(run, enemy, 1, false);
  if (enemy.phase === "incoming" && run.enemies.includes(enemy)) enemy.eta += 1;
  run.event = killed ? `铆钉枪命中，${enemy.name} 已拆解。` : `铆钉钉住 ${enemy.name}，它本轮停步。`;
  advanceTurn(run);
  return true;
}

export function brace(run) {
  if (!canBrace(run)) return false;
  run.player.guard = 1;
  run.event = "抬起车侧护架。下一次撞击会被挡下。";
  advanceTurn(run);
  return true;
}

export function hasLegalAction(run) {
  if (run.status !== "playing") return false;
  return canMove(run, -1) || canMove(run, 1) || reachableGaps(run).length > 0 || canSlash(run) ||
    (run.ammo > 0 && run.enemies.some((enemy) => targetInRange(run, enemy))) || canBrace(run);
}

export function checkEnd(run) {
  if (run.core <= 0) {
    run.status = "lost";
    run.event = "炉芯熄灭；来袭机群穿过未关闭的进炉线。";
    return run.status;
  }
  if (run.player.hull <= 0) {
    run.status = "lost";
    run.event = "检修车体报废；机群截停了返程。";
    return run.status;
  }
  if (run.gaps.length === 0 && run.lapComplete && run.kills >= run.quota) {
    run.status = run.chapter + 1 === CAMPAIGN.length ? "won" : "chapter-clear";
    run.event = run.status === "won"
      ? `熔芯返程完成：击毁 ${run.kills} 台，核心 ${run.core}/${run.maxCore}。三章线路已守住。`
      : `线路守住，斩杀 ${run.kills}/${run.quota}。下一班货运线已开放。`;
    return run.status;
  }
  if (!hasLegalAction(run)) {
    run.status = "lost";
    run.event = "死轨封住两端；当前没有可走线路、可用铆钉弹或可斩目标。";
    return run.status;
  }
  return run.status;
}

export function nextChapter(run) {
  if (run.status !== "chapter-clear") return null;
  return createRun(run.chapter + 1);
}

export function progress(run) {
  return {
    switchesClosed: 4 - run.gaps.length,
    switchesTotal: 4,
    circuit: run.gaps.length === 0 ? (run.lapComplete ? "complete" : "closed") : "open",
    kills: run.kills,
    quota: run.quota,
    lapVisited: run.lapVisited.length,
    stations: run.stations,
  };
}

export function saveCampaign(run) {
  if (run.status === "chapter-clear") return { unlocked: Math.max(run.chapter + 1, 1), run: copy(run) };
  if (run.status === "won") return { unlocked: CAMPAIGN.length, run: copy(run) };
  return { unlocked: run.chapter, run: copy(run) };
}
