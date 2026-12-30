// Deterministic tactical rules for 黑炉白轨. Track geometry and combat state
// stay separate from the Phaser renderer and browser storage.
export const ACTION_ORDER = ["vanguard", "guardian", "driver"];
export const TRACK_NAMES = ["白轨", "黑轨"];
export const SWITCHES = [2, 5, 7];

export const CREW = [
  { id: "vanguard", name: "岚", role: "破轨者", mark: "岚", color: "#e7b879", copy: "一步踏位；跳过相邻敌人并将其清除。" },
  { id: "guardian", name: "澄", role: "守炉者", mark: "澄", color: "#83cbbb", copy: "靠近机车时架起炉盾；也能在岔站为锅炉补压。" },
  { id: "driver", name: "律", role: "机车师", mark: "律", color: "#c7d6d0", copy: "沿固定轨道推进机车；仅在岔站选择另一条轨。" },
];

export const CHAPTERS = [
  {
    title: "白炉初鸣", subtitle: "一号工业前线 · 石灰关",
    length: 8, fuel: 10, switches: [2, 5],
    prologue: "旧厂区的疏散列车停在白炉边。前方的拆轨手正沿黑轨逼近。",
    clue: "岚先清掉贴近的敌人，澄再护炉，律最后推进。固定岔口会显示两条线路的补给。",
    enemies: [
      { id: "c1-e1", kind: "raider", lane: 0, x: 6, speed: 1 },
      { id: "c1-e2", kind: "runner", lane: 1, x: 7, speed: 2 },
      { id: "c1-e3", kind: "raider", lane: 0, x: 8, speed: 1 },
    ],
    pickups: [
      { id: "c1-p1", kind: "coal", lane: 1, x: 3, value: 2 },
      { id: "c1-p2", kind: "patch", lane: 0, x: 4, value: 1 },
      { id: "c1-p3", kind: "scrap", lane: 1, x: 6, value: 1 },
    ],
  },
  {
    title: "灰弯伏兵", subtitle: "二号工业前线 · 铆钉峡",
    length: 9, fuel: 11, switches: [2, 5, 7],
    prologue: "峡谷里的传送带把拆轨手送向列车。白轨设有冷却补片，黑轨储着煤箱和合金。",
    clue: "快攻手每次敌方行动移动两格；靠近后红色折线会标出它的下一步。",
    enemies: [
      { id: "c2-e1", kind: "raider", lane: 1, x: 6, speed: 1 },
      { id: "c2-e2", kind: "runner", lane: 0, x: 8, speed: 2 },
      { id: "c2-e3", kind: "raider", lane: 1, x: 9, speed: 1 },
      { id: "c2-e4", kind: "raider", lane: 0, x: 9, speed: 1 },
    ],
    pickups: [
      { id: "c2-p1", kind: "coal", lane: 1, x: 3, value: 2 },
      { id: "c2-p2", kind: "scrap", lane: 1, x: 5, value: 2 },
      { id: "c2-p3", kind: "patch", lane: 0, x: 7, value: 1 },
    ],
  },
  {
    title: "黑潮裂网", subtitle: "三号工业前线 · 冷却厂",
    length: 10, fuel: 12, switches: [2, 5, 8],
    prologue: "冷却塔切断了南北轨道。沿白轨修复炉心，或冒险抢黑轨的储煤。",
    clue: "每轮列车行进一格，敌群会同时靠近。岚若踩准一格距离，可以越过并清除。",
    enemies: [
      { id: "c3-e1", kind: "raider", lane: 0, x: 6, speed: 1 },
      { id: "c3-e2", kind: "runner", lane: 1, x: 7, speed: 2 },
      { id: "c3-e3", kind: "raider", lane: 0, x: 8, speed: 1 },
      { id: "c3-e4", kind: "runner", lane: 1, x: 10, speed: 2 },
    ],
    pickups: [
      { id: "c3-p1", kind: "patch", lane: 0, x: 3, value: 1 },
      { id: "c3-p2", kind: "coal", lane: 1, x: 5, value: 2 },
      { id: "c3-p3", kind: "scrap", lane: 1, x: 8, value: 2 },
    ],
  },
  {
    title: "終站爐城", subtitle: "終局工業前線 · 零号炉心",
    length: 10, fuel: 12, switches: [3, 6, 8],
    prologue: "终站仍在运转。四批拆轨手已封住两条入口，炉心完整度决定撤离人数。",
    clue: "终章有两处岔口。保存一枚炉盾，留给靠近终站的快攻手。",
    enemies: [
      { id: "c4-e1", kind: "runner", lane: 0, x: 6, speed: 2 },
      { id: "c4-e2", kind: "raider", lane: 1, x: 7, speed: 1 },
      { id: "c4-e3", kind: "raider", lane: 0, x: 8, speed: 1 },
      { id: "c4-e4", kind: "runner", lane: 1, x: 9, speed: 2 },
      { id: "c4-e5", kind: "raider", lane: 0, x: 10, speed: 1 },
    ],
    pickups: [
      { id: "c4-p1", kind: "coal", lane: 1, x: 4, value: 2 },
      { id: "c4-p2", kind: "patch", lane: 0, x: 6, value: 1 },
      { id: "c4-p3", kind: "scrap", lane: 1, x: 8, value: 2 },
    ],
  },
];

export const UPGRADES = [
  { id: "boiler", name: "深炉储煤", mark: "01", copy: "后续每章多带 2 格蒸汽。" },
  { id: "patch", name: "冷铆补片", mark: "02", copy: "修复 2 点炉心完整度。" },
  { id: "ward", name: "双层炉盾", mark: "03", copy: "澄架起的护盾可挡两次冲击。" },
];

const copy = (value) => JSON.parse(JSON.stringify(value));
const inBounds = (chapter, x) => Number.isInteger(x) && x >= 0 && x <= chapter.length;
const at = (unit, x, lane) => unit.x === x && unit.lane === lane;
const occupiedByCrew = (run, x, lane, except) => Object.entries(run.crew).some(([id, unit]) => id !== except && at(unit, x, lane));
const enemyAt = (run, x, lane) => run.enemies.find((enemy) => at(enemy, x, lane));
const chapter = (run) => CHAPTERS[run.chapter];
const activeId = (run) => ACTION_ORDER[run.actionIndex];

export function createRun() {
  return {
    version: 1,
    phase: "opening",
    chapter: 0,
    engine: { x: 0, lane: 0 },
    crew: { vanguard: { x: 1, lane: 0 }, guardian: { x: 1, lane: 1 } },
    enemies: [],
    pickups: [],
    core: 6,
    maxCore: 6,
    fuel: 0,
    fuelBonus: 0,
    scrap: 0,
    shield: 0,
    shieldPower: 1,
    actionIndex: 0,
    round: 0,
    stokeUsed: false,
    upgrades: [],
    route: [],
    message: "编队待命。每轮按岚、澄、律的次序行动。",
  };
}

function loadChapter(run, index, lane = run.engine.lane) {
  const source = CHAPTERS[index];
  run.chapter = index;
  run.engine = { x: 0, lane };
  run.crew = { vanguard: { x: 1, lane }, guardian: { x: 1, lane: 1 - lane } };
  run.enemies = copy(source.enemies);
  run.pickups = copy(source.pickups);
  run.fuel = source.fuel + run.fuelBonus;
  run.actionIndex = 0;
  run.round = 0;
  run.stokeUsed = false;
  run.phase = "playing";
  run.message = `${source.prologue} 岚先行动。`;
  return run;
}

export function start(run) {
  if (run.phase !== "opening") return run;
  return loadChapter(copy(run), 0, 0);
}

function connectedStep(chapterData, from, dx, laneDelta) {
  if (laneDelta) {
    return dx === 0 && chapterData.switches.includes(from.x) ? { x: from.x, lane: 1 - from.lane } : null;
  }
  if (dx !== -1 && dx !== 1) return null;
  const x = from.x + dx;
  return inBounds(chapterData, x) ? { x, lane: from.lane } : null;
}

function hitEngine(run, enemy, source) {
  const damage = run.shield > 0 ? 0 : 1;
  if (run.shield > 0) run.shield = Math.max(0, run.shield - 1);
  else {
    run.core = Math.max(0, run.core - damage);
    run.fuel = Math.max(0, run.fuel - 1);
  }
  run.enemies = run.enemies.filter((item) => item.id !== enemy.id);
  run.message = damage ? `${source}撞上炉车：炉心 -1、蒸汽 -1。` : `${source}被澄的炉盾挡下，列车无损。`;
}

function enemyTurn(run) {
  if (run.phase !== "playing" || run.engine.x >= chapter(run).length) return;
  const moved = [];
  for (const enemy of [...run.enemies]) {
    let nextX = enemy.x;
    let collided = false;
    for (let stride = 0; stride < enemy.speed; stride++) {
      const candidate = nextX - 1;
      if (candidate <= run.engine.x && enemy.lane === run.engine.lane) {
        run.enemies = run.enemies.filter((item) => item.id !== enemy.id);
        hitEngine(run, enemy, enemy.kind === "runner" ? "快攻手" : "拆轨手");
        collided = true;
        if (run.core <= 0) {
          run.phase = "lost";
          run.message = "炉心熄灭，终站仍未抵达。重开后可换线并留一枚炉盾给快攻手。";
        }
        if (run.phase !== "playing") return;
        break;
      }
      if (candidate < 0 || occupiedByCrew(run, candidate, enemy.lane, "")) break;
      nextX = candidate;
    }
    if (!collided) moved.push({ ...enemy, x: nextX });
  }
  run.enemies = moved;
  if (run.fuel <= 0 && run.engine.x < chapter(run).length && run.stokeUsed) {
    run.phase = "lost";
    run.message = "蒸汽和补压机会都已耗尽，列车停在前线。重开后优先驶过有煤箱的线路。";
  }
}

function afterAction(run) {
  const lastAction = run.message;
  run.actionIndex += 1;
  if (run.actionIndex < ACTION_ORDER.length) {
    const next = ACTION_ORDER[run.actionIndex];
    const name = CREW.find((person) => person.id === next).name;
    run.message = `${lastAction} · 下一位：${name}`;
    return;
  }
  run.actionIndex = 0;
  run.round += 1;
  enemyTurn(run);
  if (run.phase !== "playing") return;
  if (run.engine.x >= chapter(run).length) {
    if (run.chapter === CHAPTERS.length - 1) {
      run.phase = "won";
      run.message = `终站爐城已守住。列车完整度 ${run.core}/${run.maxCore}，回收材料 ${run.scrap}。`;
    } else {
      run.phase = "camp";
      run.message = `${chapter(run).title}已越过。选一项整备，再开往下一段前线。`;
    }
  } else {
    run.message = `${run.message} · 第 ${run.round + 1} 轮：岚先行动。`;
  }
}

function collectAtEngine(run) {
  const pickup = run.pickups.find((item) => item.x === run.engine.x && item.lane === run.engine.lane);
  if (!pickup) return "";
  run.pickups = run.pickups.filter((item) => item.id !== pickup.id);
  if (pickup.kind === "coal") {
    run.fuel += pickup.value;
    return `捡到煤箱，蒸汽 +${pickup.value}。`;
  }
  if (pickup.kind === "patch") {
    const restored = Math.min(pickup.value, run.maxCore - run.core);
    run.core += restored;
    return `接入冷却补片，炉心 +${restored}。`;
  }
  run.scrap += pickup.value;
  return `回收铆钉合金，材料 +${pickup.value}。`;
}

function drive(run, lane) {
  const data = chapter(run);
  if (run.fuel <= 0) {
    run.message = "蒸汽不足。让澄在岔站补压，或先完成当前炉盾防守。";
    return run;
  }
  const nextX = run.engine.x + 1;
  if (!inBounds(data, nextX)) {
    run.message = "前方已是终站。";
    return run;
  }
  const chosenLane = Number(lane ?? run.engine.lane);
  if (chosenLane !== run.engine.lane && !data.switches.includes(run.engine.x)) {
    run.message = "这里没有跨线岔口；两条轨道只在亮起的固定节点接通。";
    return run;
  }
  if (chosenLane !== 0 && chosenLane !== 1) {
    run.message = "选白轨或黑轨后再推进。";
    return run;
  }
  const previousLane = run.engine.lane;
  run.engine = { x: nextX, lane: chosenLane };
  run.fuel -= 1;
  run.route.push({ chapter: run.chapter, x: nextX, lane: chosenLane });
  const collision = enemyAt(run, nextX, chosenLane);
  let event = chosenLane === previousLane ? `列车沿${TRACK_NAMES[chosenLane]}推进一站。` : `列车转入${TRACK_NAMES[chosenLane]}，推进一站。`;
  if (collision) {
    hitEngine(run, collision, collision.kind === "runner" ? "快攻手" : "拆轨手");
    event = `${chosenLane === previousLane ? "驶入" : "转入"}${TRACK_NAMES[chosenLane]}，${run.message}`;
  }
  const pickupEvent = collectAtEngine(run);
  if (pickupEvent) event += ` ${pickupEvent}`;
  run.message = event;
  return run;
}

export function act(source, action, options = {}) {
  if (source.phase !== "playing") return source;
  const run = copy(source);
  const actor = activeId(run);
  const data = chapter(run);
  const unit = run.crew[actor];
  let valid = false;

  if (action === "hold") {
    run.message = `${actor === "vanguard" ? "岚" : actor === "guardian" ? "澄" : "律"}按住当前线位，观察敌影一步。`;
    valid = true;
  } else if (action === "step" && actor !== "driver") {
    const destination = connectedStep(data, unit, Number(options.dx) || 0, Number(options.laneDelta) || 0);
    if (destination && !occupiedByCrew(run, destination.x, destination.lane, actor)
      && !(destination.x === run.engine.x && destination.lane === run.engine.lane)
      && !enemyAt(run, destination.x, destination.lane)) {
      run.crew[actor] = destination;
      run.message = `${actor === "vanguard" ? "岚" : "澄"}步进一步。`;
      valid = true;
    } else {
      run.message = "前方被同伴、敌影或轨道边界挡住；选一个相邻亮点。";
    }
  } else if (action === "jump" && actor === "vanguard") {
    const direction = Number(options.direction) < 0 ? -1 : 1;
    const target = enemyAt(run, unit.x + direction, unit.lane);
    const landingX = unit.x + direction * 2;
    if (target && inBounds(data, landingX) && !enemyAt(run, landingX, unit.lane)
      && !occupiedByCrew(run, landingX, unit.lane, actor)
      && !(landingX === run.engine.x && unit.lane === run.engine.lane)) {
      run.crew.vanguard = { x: landingX, lane: unit.lane };
      run.enemies = run.enemies.filter((enemy) => enemy.id !== target.id);
      run.scrap += target.kind === "runner" ? 2 : 1;
      run.message = `岚越过${target.kind === "runner" ? "快攻手" : "拆轨手"}并将其清除。材料 +${target.kind === "runner" ? 2 : 1}。`;
      valid = true;
    } else {
      run.message = "只有前后相邻的敌影能被越过；落点必须空着。";
    }
  } else if (action === "guard" && actor === "guardian") {
    const distance = Math.abs(run.crew.guardian.x - run.engine.x)
      + (run.crew.guardian.lane === run.engine.lane ? 0 : 1);
    if (distance <= 2) {
      run.shield = Math.max(run.shield, run.shieldPower);
      run.message = `澄展开炉盾，可挡下 ${run.shield} 次冲击。`;
      valid = true;
    } else {
      run.message = "澄离机车太远，先步进到炉车旁再架盾。";
    }
  } else if (action === "stoke" && actor === "guardian") {
    if (!run.stokeUsed && (data.switches.includes(run.engine.x) || run.engine.x === 0)) {
      run.fuel += 3;
      run.stokeUsed = true;
      run.message = "澄在岔站接入备用风箱，蒸汽 +3。";
      valid = true;
    } else {
      run.message = run.stokeUsed ? "本章的备用风箱已经接过一次。" : "只能在固定岔站或出发炉台补压。";
    }
  } else if (action === "drive" && actor === "driver") {
    const previous = run.engine;
    drive(run, options.lane);
    valid = run.engine.x === previous.x + 1;
  } else {
    run.message = `${actor === "vanguard" ? "岚" : actor === "guardian" ? "澄" : "律"}当前不能执行这条命令。`;
  }

  if (valid) afterAction(run);
  return run;
}

export function chooseUpgrade(source, id) {
  if (source.phase !== "camp") return source;
  const upgrade = UPGRADES.find((item) => item.id === id);
  if (!upgrade) return source;
  const run = copy(source);
  run.upgrades.push(id);
  if (id === "boiler") run.fuelBonus = Math.min(6, run.fuelBonus + 2);
  if (id === "patch") run.core = Math.min(run.maxCore, run.core + 2);
  if (id === "ward") run.shieldPower = 2;
  if (run.chapter + 1 >= CHAPTERS.length) {
    run.phase = "won";
    run.message = `终站爐城已守住。列车完整度 ${run.core}/${run.maxCore}，回收材料 ${run.scrap}。`;
    return run;
  }
  return loadChapter(run, run.chapter + 1, run.engine.lane);
}

export function reset() {
  return createRun();
}

export function activeCrew(run) {
  return run.phase === "playing" ? activeId(run) : null;
}

export function isSwitch(run, x = run.engine.x) {
  return chapter(run).switches.includes(x);
}

export function status(run) {
  if (run.phase === "opening") return "待发车";
  if (run.phase === "playing") return `${run.chapter + 1} / ${CHAPTERS.length} · 第 ${run.round + 1} 轮`;
  if (run.phase === "camp") return "前线整备";
  if (run.phase === "won") return "终站守住";
  return "列车停运";
}
