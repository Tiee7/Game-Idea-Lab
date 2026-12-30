export const LANES = 3;
export const COLUMNS = 7;
export const DUELS = 5;
export const CORE_MAX = 3;
export const PILOT_MAX = 3;
export const BASE_CHARGE = 3;

const ATTACK_NAMES = { jab: "逐风突刺", storm: "裂云横扫", core: "坠星冲门" };
const wrapLane = (lane) => (lane % LANES + LANES) % LANES;
const distance = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.lane - b.lane);

const ARENAS = [
  { name: "云骨初庭", walls: [[3, 0], [3, 2]], baseHazard: [4, 0], enemy: "铜翼客" },
  { name: "断桥风口", walls: [[2, 1], [5, 0]], baseHazard: [3, 2], enemy: "裂帆守" },
  { name: "浮炉回廊", walls: [[2, 0], [4, 2]], baseHazard: [3, 0], enemy: "炉星拳师" },
  { name: "云母王庭", walls: [[3, 1], [5, 2]], baseHazard: [4, 0], enemy: "银面行者" },
  { name: "风楔终擂", walls: [[2, 1], [5, 0]], baseHazard: [3, 2], enemy: "裂界武尊" },
];

export function arenaFor(run) {
  const arena = ARENAS[Math.min(run.duel, DUELS - 1)];
  const hazards = [arena.baseHazard];
  if (run.routeHazard) hazards.push(run.routeHazard);
  return { ...arena, hazards };
}

function point(side, lane) {
  return { x: side === "west" ? 0 : COLUMNS - 1, y: lane };
}

function orient(a, b, c) {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

function properCross(a, b, c, d) {
  return orient(a, b, c) * orient(a, b, d) < 0 && orient(c, d, a) * orient(c, d, b) < 0;
}

export function lineCrosses(run, fromLane, toLane) {
  const a = point("west", fromLane), b = point("east", toLane);
  return run.links.some((link) => link.integrity > 0 && properCross(a, b, point("west", link.from), point("east", link.to)));
}

export function coveredLanes(run) {
  return [...new Set(run.links.filter((link) => link.integrity > 0).map((link) => link.to))].sort();
}

function intentAt(run) {
  const patterns = [
    ["jab", "core", "storm"],
    ["core", "storm", "jab"],
    ["storm", "jab", "core"],
    ["jab", "storm", "core"],
    ["core", "jab", "storm"],
  ];
  const type = patterns[run.duel][run.round % 3];
  return { type, lane: wrapLane(run.duel + run.round), x: 3 + (run.round % 2), name: ATTACK_NAMES[type] };
}

function makeArena(run) {
  const arena = arenaFor(run);
  run.arenaName = arena.name;
  run.walls = arena.walls.map(([x, lane]) => ({ x, lane }));
  run.hazards = arena.hazards.map(([x, lane]) => ({ x, lane }));
}

export function createRun() {
  const run = {
    status: "ready",
    duel: 0,
    round: 0,
    pilot: { x: 1, lane: 1, hp: PILOT_MAX },
    enemy: { x: 5, lane: 1, hp: 3, maxHp: 3, name: ARENAS[0].enemy, staggered: false },
    core: CORE_MAX,
    charge: BASE_CHARGE,
    maxCharge: BASE_CHARGE,
    guardBonus: 0,
    guardCharges: 2,
    scrap: 0,
    links: [],
    guardLane: null,
    pilotUsed: false,
    wardenUsed: false,
    brake: false,
    routeHazard: null,
    routePicked: false,
    forged: false,
    score: 0,
    intent: null,
    event: "风灵将从三条入口之一进攻。滑车沿格线滑到阻挡处；刹车可提前停一格。",
  };
  makeArena(run);
  run.intent = intentAt(run);
  return run;
}

export function startRun(run) {
  if (run.status === "ready") {
    run.status = "playing";
    run.event = `${run.arenaName}开擂。先看对手预告，再分别下达车手和护阵者的命令。`;
  }
  return run;
}

function live(run) {
  return run.status === "playing" || run.status === "sealing";
}

function blocked(run, x, lane, ignoreEnemy = false) {
  if (x < 0 || x >= COLUMNS || lane < 0 || lane >= LANES) return true;
  if (run.walls.some((wall) => wall.x === x && wall.lane === lane)) return true;
  if (!ignoreEnemy && run.enemy.hp > 0 && run.enemy.x === x && run.enemy.lane === lane) return true;
  return false;
}

export function previewPath(run, dx, dy, brake = run.brake) {
  if (!live(run) || Math.abs(dx) + Math.abs(dy) !== 1) return [];
  const path = [];
  let x = run.pilot.x, lane = run.pilot.lane;
  const stepX = Math.sign(dx), stepY = Math.sign(dy);
  for (let i = 0; i < (brake ? 1 : COLUMNS); i++) {
    const nx = x + stepX, ny = lane + stepY;
    if (blocked(run, nx, ny)) break;
    x = nx; lane = ny;
    path.push({ x, lane, hazard: run.hazards.some((hazard) => hazard.x === x && hazard.lane === lane) });
    if (brake || path.at(-1).hazard) break;
  }
  return path;
}

export function toggleBrake(run) {
  if (run.status !== "playing") return run;
  run.brake = !run.brake;
  run.event = run.brake ? "刹车已接合：方向命令只滑一格。" : "刹车已松开：方向命令持续滑到阻挡处。";
  return run;
}

function pathBlocked(run, from, to) {
  return run.walls.some((wall) => {
    const crossRow = (from.lane - wall.lane) * (to.lane - wall.lane) <= 0;
    const crossColumn = (from.x - wall.x) * (to.x - wall.x) <= 0;
    return crossRow && crossColumn && wall.x > Math.min(from.x, to.x) && wall.x < Math.max(from.x, to.x);
  });
}

function closeDuel(run) {
  run.score += 500 + run.core * 100;
  run.scrap += 2;
  if (run.duel === DUELS - 1) {
    if (coveredLanes(run).length === LANES) {
      run.status = "won";
      run.event = `三条入口全被结界覆盖，五场风灵决斗全部取胜。核心 ${run.core}/${CORE_MAX}。`;
    } else {
      run.status = "sealing";
      run.pilotUsed = false;
      run.wardenUsed = false;
      run.event = `最后一名风灵已败。终擂仍需补齐三条结界，目前覆盖 ${coveredLanes(run).length}/3 条入口。`;
    }
    return run;
  }
  run.status = "intermission";
  run.routePicked = false;
  run.forged = false;
  run.routeHazard = null;
  run.event = `${ARENAS[run.duel].name}落幕。选安全旧路或风暴捷径，再决定把风屑投入哪种工坊升级。`;
  return run;
}

function finishEnemyAction(run) {
  if (run.status === "sealing") {
    if (coveredLanes(run).length === LANES) {
      run.status = "won";
      run.score += 1500;
      run.event = "三条入口全部接入结界。风楔斗界守住了整座浮城。";
    } else {
      run.pilotUsed = false;
      run.wardenUsed = false;
      run.event = `结界还差入口。当前覆盖 ${coveredLanes(run).length}/3 条；车手可以刹停，护阵者继续织线。`;
    }
    return run;
  }
  if (run.enemy.hp <= 0) return closeDuel(run);

  const intent = run.intent;
  const linked = run.links.find((link) => link.integrity > 0 && link.to === intent.lane);
  const guarded = run.guardLane === intent.lane;
  let result;
  if (run.enemy.staggered) {
    run.enemy.staggered = false;
    result = `${run.enemy.name}被打断，预告招式没有结算。`;
  } else if (intent.type === "core") {
    if (linked) {
      linked.integrity = 0;
      result = `结界截住坠星冲门。${intent.lane + 1} 号线的护壁消散。`;
    } else if (guarded) result = `护阵者稳住 ${intent.lane + 1} 号入口，核心未受损。`;
    else {
      run.core = Math.max(0, run.core - 1);
      result = `坠星冲门击中核心。完整度 ${run.core}/${CORE_MAX}。`;
    }
  } else if (intent.type === "jab") {
    if (guarded) result = "护阵者替车手接下逐风突刺。";
    else if (run.pilot.lane === intent.lane && Math.abs(run.pilot.x - intent.x) <= 1) {
      run.pilot.hp = Math.max(0, run.pilot.hp - 1);
      result = `逐风突刺命中车手。装甲 ${run.pilot.hp}/${PILOT_MAX}。`;
    } else result = "逐风突刺擦过空位。";
  } else {
    const threatened = run.pilot.lane >= Math.max(0, intent.lane - 1) && run.pilot.lane <= Math.min(LANES - 1, intent.lane + 1);
    if (guarded) result = `护阵者把裂云横扫引向护壁。`;
    else if (threatened && Math.abs(run.pilot.x - intent.x) <= 2) {
      run.pilot.hp = Math.max(0, run.pilot.hp - 1);
      result = `裂云横扫擦中车手。装甲 ${run.pilot.hp}/${PILOT_MAX}。`;
    } else result = "裂云横扫落在空场。";
  }
  run.links = run.links.filter((link) => link.integrity > 0);
  run.guardLane = null;
  if (!run.core || !run.pilot.hp) {
    run.status = "lost";
    run.event = !run.core ? "核心完整度归零，浮城失守。" : "车手装甲耗尽，滑车失控坠出斗界。";
    return run;
  }
  run.round += 1;
  run.intent = intentAt(run);
  run.pilotUsed = false;
  run.wardenUsed = false;
  run.event = `${result} 第 ${run.round + 1} 回合：${run.intent.name}锁定 ${run.intent.lane + 1} 号线。`;
  return run;
}

function endCommand(run, actor) {
  if (actor === "pilot") run.pilotUsed = true;
  else run.wardenUsed = true;
  if (run.pilotUsed && run.wardenUsed) finishEnemyAction(run);
  return run;
}

export function movePilot(run, dx, dy, brake = run.brake) {
  if (!live(run) || run.status === "sealing") return run;
  if (run.pilotUsed || Math.abs(dx) + Math.abs(dy) !== 1) return run;
  const path = previewPath(run, dx, dy, brake);
  if (!path.length) {
    run.event = "前方是护墙或擂台边。换一条风轨，或刹车保留一格控制。";
    return run;
  }
  const { x, lane } = path.at(-1);
  run.pilot = { ...run.pilot, x, lane };
  if (path.some((cell) => cell.hazard)) {
    run.status = "lost";
    run.event = "滑车轨迹压进了熔风格。红色地面会立即结束本场；重开前先用刹车预判停点。";
    return run;
  }
  run.event = brake ? `刹车停在第 ${x + 1} 格、${lane + 1} 号线。` : `滑车沿风轨停在第 ${x + 1} 格、${lane + 1} 号线。`;
  return endCommand(run, "pilot");
}

function hitEnemy(run, damage, label) {
  run.enemy.hp = Math.max(0, run.enemy.hp - damage);
  run.score += damage * 140;
  run.enemy.staggered = true;
  run.event = `${label}命中 ${run.enemy.name}，造成 ${damage} 点伤害；对手被打断。`;
}

export function quickStrike(run) {
  if (!live(run) || run.status === "sealing" || run.pilotUsed) return run;
  if (run.pilot.lane !== run.enemy.lane || distance(run.pilot, run.enemy) !== 1 || pathBlocked(run, run.pilot, run.enemy)) {
    run.event = "快拳只打同一条线上相邻的对手。滑近一格，或改用蓄力枪。";
    return run;
  }
  hitEnemy(run, 1, "近身快拳");
  return endCommand(run, "pilot");
}

export function chargedStrike(run) {
  if (!live(run) || run.status === "sealing" || run.pilotUsed) return run;
  const range = Math.abs(run.pilot.x - run.enemy.x);
  if (run.pilot.lane !== run.enemy.lane || range < 2 || range > 3 || pathBlocked(run, run.pilot, run.enemy)) {
    run.event = "蓄力枪要求同一条线上相隔 2–3 格，且射线不能穿过掩体。";
    return run;
  }
  if (run.charge <= 0) {
    run.event = "风芯耗尽。近身快拳不耗风芯；击败对手或选择工坊升级可补充。";
    return run;
  }
  run.charge -= 1;
  hitEnemy(run, 2, "蓄力枪");
  return endCommand(run, "pilot");
}

export function guardLane(run, lane = run.intent?.lane ?? 1) {
  if (!live(run) || run.wardenUsed || !Number.isInteger(lane) || lane < 0 || lane >= LANES) return run;
  if (run.guardCharges <= 0) {
    run.event = "护阵者的护阵扣已耗尽。本场剩余入口可用结界线拦截。";
    return run;
  }
  run.guardCharges -= 1;
  run.guardLane = lane;
  run.event = `护阵者封住 ${lane + 1} 号入口，本回合可挡一次对应方向的攻击。`;
  return endCommand(run, "warden");
}

export function observe(run) {
  if (!live(run) || run.status !== "playing" || run.wardenUsed) return run;
  run.event = "护阵者读过招势后保留风芯；本回合预告招式将自行结算。";
  return endCommand(run, "warden");
}

export function weave(run, fromLane, toLane) {
  if (!live(run) || run.wardenUsed || !Number.isInteger(fromLane) || !Number.isInteger(toLane) || fromLane < 0 || fromLane >= LANES || toLane < 0 || toLane >= LANES) return run;
  if (run.charge <= 0) {
    run.event = "风芯不足，无法织结界。";
    return run;
  }
  if (run.links.some((link) => link.integrity > 0 && link.from === fromLane && link.to === toLane)) {
    run.event = "这两根锚桩已经相连。选择别的锚点，或先守住当前入口。";
    return run;
  }
  if (lineCrosses(run, fromLane, toLane)) {
    run.event = "结界线会与现有线段交叉。锚点可以共用，但线段内部不能相交。";
    return run;
  }
  run.charge -= 1;
  run.links.push({ from: fromLane, to: toLane, integrity: 1 });
  run.event = `结界连通 ${fromLane + 1} 号与 ${toLane + 1} 号锚桩；可挡下一次冲门。`;
  return endCommand(run, "warden");
}

export function holdPosition(run) {
  if (run.status !== "sealing" || run.pilotUsed) return run;
  run.pilotUsed = true;
  run.event = "车手稳住滑车，护阵者继续补齐终擂结界。";
  if (run.wardenUsed) finishEnemyAction(run);
  return run;
}

export function chooseRoute(run, kind) {
  if (run.status !== "intermission" || run.routePicked || !["safe", "storm"].includes(kind)) return run;
  run.routePicked = true;
  if (kind === "safe") {
    run.scrap += 1;
    run.routeHazard = null;
    run.route = "旧栈桥";
    run.event = "沿旧栈桥绕行，路口线索揭示了下一名斗士的首招。获得 1 风屑。";
  } else {
    run.scrap += 3;
    run.routeHazard = [3, (run.duel + 1) % LANES];
    run.route = "风暴捷径";
    run.event = "风暴捷径多带回 3 风屑；下一座斗场会出现一块可见的熔风地面。";
  }
  return run;
}

export function forge(run, upgrade) {
  if (run.status !== "intermission" || !run.routePicked || run.forged || run.scrap < 2 || !["battery", "guard"].includes(upgrade)) return run;
  run.scrap -= 2;
  run.forged = true;
  if (upgrade === "battery") {
    run.maxCharge += 1;
    run.charge = Math.min(run.maxCharge, run.charge + 1);
    run.event = "工坊扩容风芯：以后蓄力枪和织结界多一份余量。";
  } else {
    run.guardBonus += 1;
    run.guardCharges += 1;
    run.event = "工坊加固护阵扣：后续每场多挡一次攻击。";
  }
  return run;
}

export function continueRun(run) {
  if (run.status !== "intermission" || !run.routePicked || run.duel >= DUELS - 1) return run;
  run.duel += 1;
  run.round = 0;
  run.pilot = { ...run.pilot, x: 1, lane: 1, hp: Math.min(PILOT_MAX, run.pilot.hp + 1) };
  run.enemy = { x: 5, lane: 1, hp: Math.min(5, 3 + Math.floor(run.duel / 2)), maxHp: Math.min(5, 3 + Math.floor(run.duel / 2)), name: ARENAS[run.duel].enemy, staggered: false };
  run.charge = Math.min(run.maxCharge, run.charge + 1);
  run.guardCharges = 2 + run.guardBonus;
  run.guardLane = null;
  run.pilotUsed = false;
  run.wardenUsed = false;
  run.status = "playing";
  makeArena(run);
  run.intent = intentAt(run);
  run.event = `${run.arenaName}开擂。对手首招：${run.intent.name}，锁定 ${run.intent.lane + 1} 号线。`;
  return run;
}

export function pauseRun(run) {
  if (run.status === "playing") run.status = "paused";
  else if (run.status === "paused") run.status = "playing";
  return run;
}

export function statusText(run) {
  return ({ ready: "待启动", playing: "交锋中", paused: "已暂停", intermission: "路线选择", sealing: "封闭三条入口", won: "风楔守成", lost: "斗界失守" })[run.status];
}

