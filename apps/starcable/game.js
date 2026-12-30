// Pure, seeded rules for a compact squad tactics game on a branching star cable.
export const NODE_LAYOUT = {
  core: { x: 500, y: 310, name: "归灯塔", neighbors: ["a", "b", "c", "d", "e", "f"] },
  a: { x: 500, y: 190, name: "北环", neighbors: ["core", "b", "f", "g"] },
  b: { x: 610, y: 250, name: "东偏北", neighbors: ["core", "a", "c"] },
  c: { x: 610, y: 370, name: "东偏南", neighbors: ["core", "b", "d", "h"] },
  d: { x: 500, y: 430, name: "南环", neighbors: ["core", "c", "e"] },
  e: { x: 390, y: 370, name: "西偏南", neighbors: ["core", "d", "f", "i"] },
  f: { x: 390, y: 250, name: "西偏北", neighbors: ["core", "e", "a"] },
  g: { x: 500, y: 72, name: "北哨", neighbors: ["a"] },
  h: { x: 742, y: 440, name: "东哨", neighbors: ["c"] },
  i: { x: 258, y: 440, name: "西哨", neighbors: ["e"] },
};

export const ROLES = [
  { id: "pilot", name: "舟手", title: "驾驶 · 唐遥", mark: "航", color: "amber" },
  { id: "scout", name: "测绘师", title: "侦察 · 纪澜", mark: "测", color: "cyan" },
  { id: "warden", name: "守夜人", title: "护卫 · 叶岑", mark: "守", color: "rose" },
];

export const UPGRADES = [
  { id: "overdrive", mark: "I / 推进", name: "折跃桨", copy: "舟手每次可沿安全航路跨越两条缆线。" },
  { id: "deep-scan", mark: "II / 侦测", name: "回声阵列", copy: "扫描不再消耗辉流，最远可探三段航路。" },
  { id: "hull", mark: "III / 守备", name: "双层穹顶", copy: "归灯塔完整度上限加一，并修复一点。" },
  { id: "lance", mark: "IV / 打击", name: "棱光长枪", copy: "守夜人的近距攻击额外造成一点伤害。" },
  { id: "capacitor", mark: "V / 储备", name: "潮汐电容", copy: "辉流储量上限加二，立即补充两点。" },
  { id: "foundry", mark: "VI / 生产", name: "星铸增压", copy: "停靠星铸台时，每轮额外产生一点辉流。" },
];

const GATES = ["g", "h", "i"];
const RING = ["a", "b", "c", "d", "e", "f"];
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

export function random(seed) {
  let value = Number(seed) >>> 0 || 1;
  return () => (value = (Math.imul(1664525, value) + 1013904223) >>> 0) / 4294967296;
}

function shuffled(values, rng) {
  const out = values.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function distanceMap(start, blocked = new Set()) {
  const distances = { [start]: 0 };
  const queue = [start];
  for (let index = 0; index < queue.length; index++) {
    const current = queue[index];
    for (const next of NODE_LAYOUT[current].neighbors) {
      if (blocked.has(next) || distances[next] !== undefined) continue;
      distances[next] = distances[current] + 1;
      queue.push(next);
    }
  }
  return distances;
}

export function distance(from, to, blocked = new Set()) {
  return distanceMap(from, blocked)[to] ?? Infinity;
}

function makeMap(seed) {
  const rng = random(seed ^ 0x5a17c9e3);
  // Keep the fracture off the three outer gate hinges so no seeded cargo can
  // become unreachable. The warning is public; what lies at safe nodes is not.
  const rift = shuffled(["b", "d", "f"], rng)[0];
  const available = shuffled([...RING, ...GATES].filter((id) => id !== rift), rng);
  const fragments = new Set(available.slice(0, 3));
  const forge = available[3];
  const nodes = {};
  for (const [id, layout] of Object.entries(NODE_LAYOUT)) {
    let content = "empty";
    if (id === "core") content = "core";
    else if (fragments.has(id)) content = "fragment";
    else if (id === rift) content = "rift";
    else if (id === forge) content = "forge";
    nodes[id] = {
      id,
      name: layout.name,
      neighbors: layout.neighbors.slice(),
      content,
      known: id === "core" || id === rift,
      collected: false,
    };
  }
  return nodes;
}

export function createRun(seed = 7) {
  const normalizedSeed = Number(seed) >>> 0 || 7;
  return {
    seed: normalizedSeed,
    phase: "opening",
    wave: 1,
    round: 1,
    ship: "core",
    nodes: makeMap(normalizedSeed),
    enemies: [],
    actions: [],
    charge: 2,
    maxCharge: 4,
    core: 5,
    maxCore: 5,
    shield: 0,
    fragments: 0,
    fragmentGoal: 3,
    upgrades: [],
    offers: [],
    message: "行动顺序由你安排。先读航路，再决定要收集星芯还是处理威胁。",
    log: ["归灯塔失去外环联络。星缆小队进入待命。"],
  };
}

function clone(run) {
  return structuredClone(run);
}

function appendLog(run, line) {
  run.log.unshift(line);
  run.log.length = Math.min(run.log.length, 5);
}

function spawnWave(run) {
  const sets = {
    1: [{ node: "g", hp: 1, speed: 1 }, { node: "h", hp: 1, speed: 1 }],
    2: [{ node: "i", hp: 2, speed: 1 }],
    3: [{ node: "g", hp: 2, speed: 1 }, { node: "h", hp: 1, speed: 2 }],
  };
  const specs = sets[run.wave] ?? [];
  for (const spec of specs) {
    const candidates = [spec.node, ...GATES.filter((id) => id !== spec.node)];
    const node = candidates.find((id) => !run.enemies.some((enemy) => enemy.node === id));
    if (!node) continue;
    run.enemies.push({
      id: `w${run.wave}-${run.enemies.length + 1}`,
      node,
      hp: spec.hp,
      maxHp: spec.hp,
      speed: spec.speed,
      stalled: 0,
      kind: spec.speed > 1 ? "skimmer" : spec.hp > 1 ? "brute" : "wraith",
    });
  }
  appendLog(run, `第 ${run.wave} 波敌影抵达外哨。移动方向已标在星缆上。`);
}

export function start(run) {
  if (run.phase !== "opening") return run;
  const next = clone(run);
  next.phase = "play";
  spawnWave(next);
  next.message = "三名队员各行动一次，行动次序由你安排；随后敌影沿缆线逼近归灯塔。";
  return next;
}

function shortestSafePath(run, to, allowRiftTarget = false) {
  const occupied = new Set(run.enemies.map((enemy) => enemy.node));
  const blocked = new Set(Object.values(run.nodes)
    .filter((node) => node.content === "rift" && !(allowRiftTarget && node.id === to))
    .map((node) => node.id));
  for (const id of occupied) if (id !== to) blocked.add(id);
  const queue = [[run.ship]];
  const seen = new Set([run.ship]);
  while (queue.length) {
    const path = queue.shift();
    const current = path[path.length - 1];
    if (current === to) return path;
    for (const id of NODE_LAYOUT[current].neighbors) {
      if (blocked.has(id) || seen.has(id)) continue;
      seen.add(id);
      queue.push([...path, id]);
    }
  }
  return null;
}

function collect(run, node) {
  const cell = run.nodes[node];
  cell.known = true;
  if (cell.content === "fragment" && !cell.collected) {
    cell.collected = true;
    run.fragments++;
    appendLog(run, `星芯 ${run.fragments}/${run.fragmentGoal} 已装入飞舟。`);
    return `收回星芯 ${run.fragments}/${run.fragmentGoal}。`;
  }
  if (cell.content === "forge") return "抵达星铸台；每个完整回合可补充辉流。";
  if (cell.content === "empty") return `${cell.name}没有发现可回收物。`;
  return "飞舟已抵达航点。";
}

function damageEnemy(run, enemy, amount, source) {
  enemy.hp -= amount;
  if (enemy.hp <= 0) {
    run.enemies = run.enemies.filter((item) => item.id !== enemy.id);
    appendLog(run, `${source}击散了${enemy.kind === "brute" ? "重甲影" : enemy.kind === "skimmer" ? "掠影" : "敌影"}。`);
    return true;
  }
  appendLog(run, `${source}命中敌影，剩余 ${enemy.hp} 点护甲。`);
  return false;
}

function applyUpgrade(run, id) {
  if (id === "hull") {
    run.maxCore++;
    run.core = Math.min(run.maxCore, run.core + 1);
  } else if (id === "capacitor") {
    run.maxCharge += 2;
    run.charge = Math.min(run.maxCharge, run.charge + 2);
  }
}

function offerUpgrades(run) {
  const rng = random(run.seed * 131 + run.wave * 7919 + run.fragments * 37);
  const available = shuffled(UPGRADES.filter((item) => !run.upgrades.includes(item.id)), rng);
  return available.slice(0, 3).map((item) => item.id);
}

function enemyStep(run, enemy) {
  if (enemy.stalled > 0) {
    enemy.stalled--;
    appendLog(run, "测绘脉冲截住一道敌影。它本轮无法推进。");
    return false;
  }
  let current = enemy.node;
  for (let step = 0; step < enemy.speed; step++) {
    const distances = distanceMap("core");
    const next = NODE_LAYOUT[current].neighbors.find((id) => distances[id] === distances[current] - 1);
    if (!next || next === "core") {
      if (run.shield > 0) {
        run.shield--;
        appendLog(run, "穹顶挡下归灯塔的一次冲击。护盾消耗一层。");
      } else {
        run.core--;
        appendLog(run, `敌影冲击归灯塔。完整度降至 ${run.core}/${run.maxCore}。`);
      }
      return true;
    }
    current = next;
  }
  enemy.node = current;
  return false;
}

function finishRound(run) {
  for (const enemy of [...run.enemies]) {
    if (!run.enemies.some((item) => item.id === enemy.id)) continue;
    const hitCore = enemyStep(run, enemy);
    if (hitCore) run.enemies = run.enemies.filter((item) => item.id !== enemy.id);
    if (run.core <= 0) {
      run.phase = "lost";
      run.message = "归灯塔熄灭了。下一局可以先处理接近核心的敌影，或提前架盾。";
      return;
    }
  }
  if (run.ship === Object.values(run.nodes).find((node) => node.content === "forge")?.id) {
    const production = 1 + Number(run.upgrades.includes("foundry"));
    run.charge = Math.min(run.maxCharge, run.charge + production);
    appendLog(run, `星铸台产生 ${production} 点辉流。`);
  }
  if (run.round % 3 === 0) {
    if (run.wave === 3) {
      if (run.fragments >= run.fragmentGoal) {
        run.phase = "won";
        run.message = `三枚星芯已回收，归灯塔守到最后一波。核心完整度 ${run.core}/${run.maxCore}。`;
      } else {
        run.phase = "lost";
        run.message = `终波已过，但还缺 ${run.fragmentGoal - run.fragments} 枚星芯。下一局先把探索行动排进前两波。`;
      }
      return;
    }
    run.phase = "draft";
    run.offers = offerUpgrades(run);
    run.message = `第 ${run.wave} 波结束。选一项改装，改变下一段航线的打法。`;
    appendLog(run, "敌影暂退。小队进入短暂整备窗口。");
    return;
  }
  run.round++;
  run.actions = [];
  run.message = `第 ${run.round} 轮开始。行动次序仍由你安排。`;
}

function finishAction(run, role, message) {
  run.actions.push(role);
  run.message = message;
  if (run.actions.length === ROLES.length) finishRound(run);
  return run;
}

export function act(run, role, action, target = null) {
  if (run.phase !== "play" || !ROLES.some((item) => item.id === role) || run.actions.includes(role)) return run;
  const next = clone(run);
  if (role === "pilot" && action === "move") {
    const maxDistance = next.upgrades.includes("overdrive") ? 2 : 1;
    const isRift = next.nodes[target]?.content === "rift";
    if (target === next.ship) return run;
    const path = shortestSafePath(next, target, isRift);
    if (!path || path.length - 1 > maxDistance) return run;
    if (next.nodes[target]?.content === "rift") {
      next.phase = "lost";
      next.actions.push(role);
      next.message = "飞舟驶入显眼的裂隙，星缆断开，本局立即结束。红色破纹节点不可安全通行。";
      appendLog(next, "裂隙吞没了飞舟。" );
      return next;
    }
    const enemy = next.enemies.find((item) => item.node === target);
    if (enemy) {
      const destroyed = damageEnemy(next, enemy, 1, "飞舟冲角");
      if (destroyed) {
        next.ship = target;
        const note = collect(next, target);
        return finishAction(next, role, `冲角清出航点。${note}`);
      }
      return finishAction(next, role, "冲角削弱了敌影；它仍挡住航点。守夜人可以补上攻击。" );
    }
    next.ship = target;
    const note = collect(next, target);
    return finishAction(next, role, note);
  }
  if (role === "scout" && action === "scan") {
    const range = next.upgrades.includes("deep-scan") ? 3 : 2;
    if (!next.nodes[target] || distance(next.ship, target) > range) return run;
    if (next.nodes[target].known) {
      next.charge = Math.min(next.maxCharge, next.charge + 1);
      appendLog(next, "测绘师校准已知航点，回收一缕辉流。");
      return finishAction(next, role, "已知回声完成校准，辉流恢复一点。" );
    }
    const cost = next.upgrades.includes("deep-scan") ? 0 : 1;
    if (next.charge < cost) return run;
    next.charge -= cost;
    next.nodes[target].known = true;
    const content = next.nodes[target].content;
    const clue = content === "fragment" ? "回收信号" : content === "forge" ? "星铸台" : content === "rift" ? "危险裂隙" : "空航点";
    appendLog(next, `测绘脉冲揭示${next.nodes[target].name}：${clue}。`);
    return finishAction(next, role, `${next.nodes[target].name}已揭示：${clue}。`);
  }
  if (role === "scout" && action === "jam") {
    const enemy = next.enemies.find((item) => item.id === target);
    if (!enemy || distance(next.ship, enemy.node) > 2 || next.charge < 1) return run;
    next.charge--;
    enemy.stalled = Math.max(enemy.stalled, 1);
    appendLog(next, "测绘脉冲锁住一道敌影，拖慢它的推进。" );
    return finishAction(next, role, "敌影被标记，下一次推进会被压制。" );
  }
  if (role === "warden" && action === "strike") {
    const enemy = next.enemies.find((item) => item.id === target);
    if (!enemy || distance(next.ship, enemy.node) > 1) return run;
    const damage = next.upgrades.includes("lance") ? 2 : 1;
    damageEnemy(next, enemy, damage, "棱光枪");
    return finishAction(next, role, `守夜人造成 ${damage} 点伤害。`);
  }
  if (role === "warden" && action === "brace") {
    if (next.shield < 2) {
      next.shield++;
      appendLog(next, "归灯塔外沿架起一层穹顶护盾。" );
      return finishAction(next, role, "护盾已架起，可挡下一次敌影冲击。" );
    }
    if (next.core < next.maxCore) {
      next.core++;
      appendLog(next, "穹顶稳定，守夜人修复一点归灯塔完整度。" );
      return finishAction(next, role, "护盾已满；修复一点核心完整度。" );
    }
    if (next.charge < next.maxCharge) {
      next.charge++;
      appendLog(next, "穹顶稳定，守夜人回收一缕辉流。" );
      return finishAction(next, role, "护盾已满；回收一点辉流并结束行动。" );
    }
    appendLog(next, "归灯塔暂无修复与补给需求，守夜人维持穹顶防线。" );
    return finishAction(next, role, "穹顶与补给均已充足；守夜人维持防线并结束行动。" );
  }
  return run;
}

export function chooseUpgrade(run, id) {
  if (run.phase !== "draft" || !run.offers.includes(id) || run.upgrades.includes(id)) return run;
  const next = clone(run);
  next.upgrades.push(id);
  applyUpgrade(next, id);
  next.wave++;
  next.round = (next.wave - 1) * 3 + 1;
  next.actions = [];
  next.offers = [];
  next.phase = "play";
  spawnWave(next);
  next.message = `已安装「${UPGRADES.find((item) => item.id === id)?.name}」。第 ${next.wave} 波开始。`;
  return next;
}

export function nodeDistance(run, id) {
  return distance(run.ship, id);
}

export function remainingActions(run) {
  return ROLES.filter((role) => !run.actions.includes(role.id)).map((role) => role.id);
}
