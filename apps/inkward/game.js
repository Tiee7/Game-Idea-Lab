export const ISLANDS = 6;
export const WAVES_PER_ISLAND = 3;
export const MAX_CORE = 3;
export const MAX_HEARTS = 3;
export const START_GLIDE = 3;
export const DIRECTIONS = {
  N: { x: 0, y: -1, label: "北" },
  E: { x: 1, y: 0, label: "东" },
  S: { x: 0, y: 1, label: "南" },
  W: { x: -1, y: 0, label: "西" },
};
export const ISLAND_NAMES = ["墨门礁", "双湾砚", "回针岛", "白鳞环", "折帆洲", "灯心群岛"];
export const UPGRADES = {
  sail: "延长滑行",
  mend: "修复信标",
  insight: "补充洞察",
};

const clone = (value) => structuredClone(value);
const inside = (size, x, y) => x >= 0 && y >= 0 && x < size && y < size;
const key = (x, y) => `${x},${y}`;
const distance = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

function phaseAt(x, y, chapter) {
  return (x + Math.floor(y / 2) + chapter) % 2 === 0 ? "white" : "black";
}

function rocksFor(chapter, size) {
  const c = Math.floor(size / 2);
  const templates = [
    [],
    [[c - 1, c - 2], [c + 1, c + 2]],
    [[c - 2, c - 1], [c + 2, c + 1], [c - 1, c + 2], [c + 1, c - 2]],
    [[c - 2, c - 2], [c + 2, c + 2], [c - 2, c + 2], [c + 2, c - 2]],
    [[c - 1, c - 2], [c + 1, c - 2], [c - 1, c + 2], [c + 1, c + 2], [c - 3, c], [c + 3, c]],
    [[c - 2, c - 2], [c + 2, c + 2], [c - 2, c + 2], [c + 2, c - 2], [c, c - 3], [c, c + 3]],
  ];
  return (templates[chapter] ?? []).map(([x, y]) => ({ x, y }));
}

function waveEnemies(chapter, wave, size, seed) {
  const center = Math.floor(size / 2);
  const count = wave === 1 ? 2 : 1;
  const offsets = wave === 1 ? [-1, 1] : [1];
  const variation = (seed + chapter * 7 + wave * 3) % 2 ? 1 : -1;
  return Array.from({ length: count }, (_, i) => {
    const x = size - 1;
    const y = Math.max(1, Math.min(size - 2, center + offsets[i] * variation));
    const captain = wave === 2;
    const role = captain || i === 0 ? "raider" : "duelist";
    return {
      id: `${chapter}-${wave}-${i}`,
      name: captain ? "岛主" : role === "raider" ? "突袭者" : "巡刃者",
      role,
      x,
      y,
      hp: captain ? 3 : 2,
      armored: true,
      shield: phaseAt(x, y, chapter),
      stunned: false,
      order: i + 1,
    };
  });
}

function setupWave(run, chapter, wave) {
  const size = 7 + Math.floor(chapter / 2);
  const center = Math.floor(size / 2);
  run.chapter = chapter;
  run.wave = wave;
  run.size = size;
  run.coreAt = { x: center, y: center };
  run.player = { x: 1, y: center, hearts: run.player?.hearts ?? MAX_HEARTS };
  run.rocks = rocksFor(chapter, size);
  run.enemies = waveEnemies(chapter, wave, size, run.seed);
  run.budget = Math.max(9, 10 - Math.floor(chapter / 3));
  run.forecast = [];
  run.message = `${ISLAND_NAMES[chapter]} · 第 ${wave + 1} 波：先护住信标，再拆开敌人的黑白护色。`;
}

export function createRun(seed = 118) {
  const run = {
    seed: Number(seed) >>> 0 || 118,
    phase: "ready",
    chapter: 0,
    wave: 0,
    size: 7,
    player: { x: 1, y: 3, hearts: MAX_HEARTS },
    coreAt: { x: 3, y: 3 },
    core: MAX_CORE,
    rocks: [],
    enemies: [],
    budget: 9,
    glide: START_GLIDE,
    focus: 1,
    score: 0,
    upgrades: [],
    forecast: [],
    message: "拖出方向，沿直线滑行；撞开敌人，把它推过相反护色的地砖。",
    result: "",
  };
  setupWave(run, 0, 0);
  run.phase = "ready";
  run.message = "准备进入墨门礁。拖出方向，滑行撞开逼近信标的敌人。";
  return run;
}

export function start(run) {
  if (run.phase !== "ready") return run;
  const next = clone(run);
  next.phase = "play";
  next.message = `${ISLAND_NAMES[next.chapter]} · 第 ${next.wave + 1} 波。敌序已公开。`;
  return next;
}

function enemyAt(run, x, y, exceptId = null) {
  return run.enemies.find((enemy) => enemy.id !== exceptId && enemy.x === x && enemy.y === y);
}

export function previewSlide(run, dir) {
  const d = DIRECTIONS[dir];
  if (!d) return { x: run.player.x, y: run.player.y, steps: 0, collision: false, blocked: true };
  let x = run.player.x;
  let y = run.player.y;
  let steps = 0;
  for (let i = 0; i < run.glide; i++) {
    const nx = x + d.x;
    const ny = y + d.y;
    if (!inside(run.size, nx, ny) || run.rocks.some((rock) => rock.x === nx && rock.y === ny)
        || (run.coreAt.x === nx && run.coreAt.y === ny)) break;
    const enemy = enemyAt(run, nx, ny);
    if (enemy) {
      const pushX = enemy.x + d.x;
      const pushY = enemy.y + d.y;
      const blocked = !inside(run.size, pushX, pushY)
        || (run.coreAt.x === pushX && run.coreAt.y === pushY)
        || run.rocks.some((rock) => rock.x === pushX && rock.y === pushY)
        || Boolean(enemyAt(run, pushX, pushY, enemy.id));
      return { x: blocked ? x : nx, y: blocked ? y : ny, impact: { x: nx, y: ny }, steps: steps + 1, collision: true, blocked: false, pushBlocked: blocked };
    }
    x = nx;
    y = ny;
    steps += 1;
  }
  return { x, y, impact: null, steps, collision: false, blocked: steps === 0, pushBlocked: false };
}

export function legalDirections(run) {
  if (run.phase !== "play") return [];
  return Object.entries(DIRECTIONS)
    .filter(([dir]) => !previewSlide(run, dir).blocked)
    .map(([dir]) => dir);
}

function pushEnemy(run, enemy, dx, dy) {
  const x = enemy.x + dx;
  const y = enemy.y + dy;
  const blocked = !inside(run.size, x, y)
    || (run.coreAt.x === x && run.coreAt.y === y)
    || run.rocks.some((rock) => rock.x === x && rock.y === y)
    || Boolean(enemyAt(run, x, y, enemy.id));
  if (blocked) {
    enemy.hp -= 1;
    enemy.stunned = true;
    return { moved: false, message: enemy.hp <= 0 ? `${enemy.name} 被压在边界上，倒地。` : `前路被封；${enemy.name} 撞上地形，护甲受损。` };
  }
  enemy.x = x;
  enemy.y = y;
  if (enemy.armored && phaseAt(x, y, run.chapter) !== enemy.shield) {
    enemy.armored = false;
    enemy.stunned = true;
    return { moved: true, message: `${enemy.name} 被推过反相砖，护甲崩开。` };
  }
  if (!enemy.armored) {
    enemy.hp -= 1;
    enemy.stunned = true;
    return { moved: true, message: enemy.hp <= 0 ? `${enemy.name} 被撞倒。` : `${enemy.name} 失去一格耐久。` };
  }
  return { moved: true, message: `${enemy.name} 被推开，但同色护甲仍在。` };
}

function slide(run, dir) {
  const d = DIRECTIONS[dir];
  const messages = [];
  let moved = 0;
  for (let i = 0; i < run.glide; i++) {
    const x = run.player.x + d.x;
    const y = run.player.y + d.y;
    if (!inside(run.size, x, y) || run.rocks.some((rock) => rock.x === x && rock.y === y)
        || (run.coreAt.x === x && run.coreAt.y === y)) break;
    const enemy = enemyAt(run, x, y);
    if (enemy) {
      const hit = pushEnemy(run, enemy, d.x, d.y);
      messages.push(hit.message);
      if (enemy.hp <= 0) run.enemies = run.enemies.filter((item) => item.id !== enemy.id);
      if (hit.moved || enemy.hp <= 0) {
        run.player.x = x;
        run.player.y = y;
        moved += 1;
      }
      break;
    }
    run.player.x = x;
    run.player.y = y;
    moved += 1;
  }
  return moved ? `滑行${DIRECTIONS[dir].label}进 ${moved} 格。 ${messages.join(" ")}`.trim()
    : `${messages.join(" ") || "前方封住，未能起滑。"}`;
}

function stepToward(run, enemy, target) {
  const occupied = new Set(run.enemies.filter((other) => other.id !== enemy.id).map((other) => key(other.x, other.y)));
  const options = Object.entries(DIRECTIONS)
    .map(([dir, d]) => ({ dir, x: enemy.x + d.x, y: enemy.y + d.y }))
    .filter((cell) => inside(run.size, cell.x, cell.y)
      && !occupied.has(key(cell.x, cell.y))
      && !run.rocks.some((rock) => rock.x === cell.x && rock.y === cell.y)
      && !(cell.x === run.coreAt.x && cell.y === run.coreAt.y)
      && !(cell.x === run.player.x && cell.y === run.player.y))
    .sort((a, b) => distance(a, target) - distance(b, target));
  return options[0] && distance(options[0], target) < distance(enemy, target) ? options[0] : null;
}

function enemyTurn(run) {
  const messages = [];
  for (const enemy of [...run.enemies].sort((a, b) => a.order - b.order)) {
    if (!run.enemies.some((item) => item.id === enemy.id)) continue;
    if (enemy.stunned) {
      enemy.stunned = false;
      messages.push(`${enemy.name} 暂时失衡。`);
      continue;
    }
    const target = enemy.role === "raider" ? run.coreAt : run.player;
    if (distance(enemy, target) === 1) {
      if (enemy.role === "raider") {
        run.core -= 1;
        messages.push(`${enemy.name} 撞击信标，耐久 ${run.core}/${MAX_CORE}。`);
      } else {
        run.player.hearts -= 1;
        messages.push(`${enemy.name} 逼近守岛者，耐久 ${run.player.hearts}/${MAX_HEARTS}。`);
      }
      continue;
    }
    const step = stepToward(run, enemy, target);
    if (step) {
      enemy.x = step.x;
      enemy.y = step.y;
      messages.push(`${enemy.name} 按序移至 ${step.x + 1},${step.y + 1}。`);
    }
  }
  return messages;
}

function lose(run, reason) {
  run.phase = "lost";
  run.result = reason;
  run.message = `${reason} 本岛可从头重试。`;
}

function resolveEnd(run, messages) {
  run.score += messages.filter((message) => /护甲崩开|护甲受损|耐久受损|撞倒|倒地/.test(message)).length * 20;
  if (run.core <= 0) {
    lose(run, "信标被毁，岛链中断。");
  } else if (run.player.hearts <= 0) {
    lose(run, "守岛者耐久耗尽。");
  } else if (!run.enemies.length) {
    run.phase = "wave-clear";
    run.message = `${ISLAND_NAMES[run.chapter]} 第 ${run.wave + 1} 波已清。信标守住了。`;
    run.score += 100;
  } else if (run.budget <= 0) {
    lose(run, "行动步数耗尽，敌人仍在逼近信标。");
  } else if (!legalDirections(run).length) {
    lose(run, "没有可用滑行路线，守岛者被困。");
  } else {
    run.message = messages.filter(Boolean).join(" ") || "滑行落定；敌人按公开顺序行动。";
  }
}

export function act(run, action) {
  if (run.phase !== "play" || !action || typeof action !== "object") return run;
  if (action.type === "scan") {
    if (run.focus <= 0) return run;
    const next = clone(run);
    next.focus -= 1;
    next.forecast = next.enemies.map((enemy) =>
      `${enemy.order}. ${enemy.name}：${enemy.role === "raider" ? "压向信标" : "追逼守岛者"}`,
    );
    next.message = `洞察揭开敌序：${next.forecast.join("；")}。`;
    return next;
  }
  if (action.type !== "slide" || !DIRECTIONS[action.dir] || !legalDirections(run).includes(action.dir)) return run;
  const next = clone(run);
  next.forecast = [];
  next.budget -= 1;
  const messages = [slide(next, action.dir), ...enemyTurn(next)];
  resolveEnd(next, messages);
  return next;
}

export function nextWave(run) {
  if (run.phase !== "wave-clear") return run;
  const next = clone(run);
  if (next.wave < WAVES_PER_ISLAND - 1) {
    setupWave(next, next.chapter, next.wave + 1);
    next.phase = "play";
    next.message = `${ISLAND_NAMES[next.chapter]} · 第 ${next.wave + 1} 波开始。信标耐久 ${next.core}/${MAX_CORE}。`;
  } else if (next.chapter === ISLANDS - 1) {
    next.phase = "won";
    next.result = `六岛信标全部守住，累计 ${next.score} 分。`;
    next.message = next.result;
  } else {
    next.phase = "upgrade";
    next.message = `${ISLAND_NAMES[next.chapter]} 已守住。选择一项整备，再驶向下一座岛。`;
  }
  return next;
}

export function chooseUpgrade(run, type) {
  if (run.phase !== "upgrade" || !UPGRADES[type]) return run;
  const next = clone(run);
  next.upgrades.push(type);
  if (type === "sail") next.glide = Math.min(4, next.glide + 1);
  if (type === "mend") next.core = Math.min(MAX_CORE, next.core + 1);
  if (type === "insight") next.focus = Math.min(3, next.focus + 1);
  setupWave(next, next.chapter + 1, 0);
  next.phase = "play";
  next.message = `${ISLAND_NAMES[next.chapter]} 开航；已整备：${UPGRADES[type]}。`;
  return next;
}

export function restart(seed = 118) {
  return createRun(seed);
}

export function snapshot(run) {
  return clone(run);
}

export function validateRun(value) {
  if (!value || typeof value !== "object") return false;
  if (!['ready', 'play', 'wave-clear', 'upgrade', 'won', 'lost'].includes(value.phase)) return false;
  if (!Number.isInteger(value.chapter) || value.chapter < 0 || value.chapter >= ISLANDS) return false;
  if (!Number.isInteger(value.wave) || value.wave < 0 || value.wave >= WAVES_PER_ISLAND) return false;
  if (!Number.isInteger(value.size) || value.size < 7 || value.size > 9) return false;
  if (!value.player || !inside(value.size, value.player.x, value.player.y)
      || !Number.isInteger(value.player.hearts) || value.player.hearts < 0 || value.player.hearts > MAX_HEARTS) return false;
  if (!Number.isInteger(value.core) || value.core < 0 || value.core > MAX_CORE) return false;
  if (!Array.isArray(value.enemies) || !Array.isArray(value.rocks) || !Array.isArray(value.upgrades)) return false;
  if (!Number.isInteger(value.budget) || value.budget < 0 || value.budget > 10) return false;
  if (!Number.isInteger(value.glide) || value.glide < START_GLIDE || value.glide > 4) return false;
  return true;
}

export function tilePhase(x, y, chapter) {
  return phaseAt(x, y, chapter);
}
