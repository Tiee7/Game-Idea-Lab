// Foghold Oath: deterministic rules, independent of Three.js and the browser.
export const SIZE = 9;
export const CORE = Object.freeze({ x: 4, y: 4 });
export const WAVES = Object.freeze([
  { name: "雾门初响", count: 5, spawnEvery: 8, interval: 8 },
  { name: "灰烬巡礼", count: 7, spawnEvery: 7, interval: 7 },
  { name: "誓约终战", count: 8, spawnEvery: 6, interval: 6 },
]);

export const HEROES = Object.freeze([
  { id: "rune", name: "符文枪卫", title: "守门人", mark: "盾", color: "#d7ae70", range: 2, interval: 18, damage: 1, trait: "每波第一次核心受击减免 1 点。" },
  { id: "lysa", name: "璃莎·远灯", title: "巡夜弓手", mark: "弓", color: "#77d3c3", range: 4, interval: 22, damage: 1, trait: "远距覆盖；命中蓄力敌人额外造成 1 点。" },
  { id: "morrow", name: "莫罗·灰钟", title: "钟誓医师", mark: "钟", color: "#b8a7e7", range: 3, interval: 18, damage: 1, trait: "每 24 秒为核心恢复 1 点耐久。" },
  { id: "vesper", name: "维斯珀·缚影", title: "缚雾术士", mark: "链", color: "#87a9e2", range: 3, interval: 22, damage: 1, trait: "命中后拖慢目标，给近身战留出时间。" },
  { id: "kael", name: "凯尔·断冠", title: "逐锋骑士", mark: "锋", color: "#df8d78", range: 2, interval: 14, damage: 1, trait: "近身迅击；对首领伤害翻倍。" },
]);

export const BUILDS = Object.freeze([
  { id: "spire", name: "星炬塔", symbol: "✦", color: "#84e2cf", detail: "射程 3 格，每 1.2 秒灼伤最近的敌人。" },
  { id: "root", name: "缚雾根", symbol: "⌁", color: "#a7a2e5", detail: "周围 2 格敌人的推进速度减半。" },
  { id: "well", name: "回响井", symbol: "◇", color: "#efc47f", detail: "每 8 秒修复核心 1 点耐久，最多回到上限。" },
]);

const GATES = Object.freeze([[0, 4], [8, 4], [4, 0], [4, 8], [1, 1], [7, 1], [1, 7], [7, 7]]);
const FORMATION = Object.freeze([[3, 3], [5, 3], [3, 5], [5, 5], [4, 2]]);
const copy = (s) => ({
  ...s,
  player: { ...s.player },
  party: s.party.map((h) => ({ ...h })),
  enemies: s.enemies.map((e) => ({ ...e })),
  builds: s.builds.map((b) => ({ ...b })),
  options: [...s.options],
});
const distance = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const cellKey = (p) => `${p.x},${p.y}`;
const inside = ({ x, y }) => x >= 0 && y >= 0 && x < SIZE && y < SIZE;

export function create() {
  return {
    phase: "draft", wave: 0, tick: 0, score: 0, kills: 0,
    core: 10, coreMax: 10, player: { x: 4, y: 1, facing: "down", hp: 5, hpMax: 5, moveCd: 0, attackCd: 0 },
    party: [], enemies: [], builds: [], options: [], pendingBuild: null,
    spawnIndex: 0, spawnClock: 0, coreGuard: false, message: "先选两名誓约同伴，再部署到雾砦。",
  };
}

export function selectHero(state, id) {
  if (state.phase !== "draft") return state;
  if (state.party.some((hero) => hero.id === id) || state.party.length >= 2) return state;
  const hero = HEROES.find((item) => item.id === id);
  if (!hero) throw new Error(`Unknown companion: ${id}`);
  const next = copy(state);
  next.party.push({ ...hero, x: FORMATION[next.party.length][0], y: FORMATION[next.party.length][1], cooldown: 0 });
  next.message = next.party.length === 2 ? "编队齐备。部署后雾门会持续放出敌军。" : "再选择一名同伴，组合两种射程与专长。";
  return next;
}

export function removeHero(state, id) {
  if (state.phase !== "draft") return state;
  const next = copy(state);
  const index = next.party.findIndex((hero) => hero.id === id);
  if (index >= 0) next.party.splice(index, 1);
  next.party.forEach((hero, i) => { hero.x = FORMATION[i][0]; hero.y = FORMATION[i][1]; });
  return next;
}

export function start(state) {
  if (state.phase !== "draft" || state.party.length !== 2) return state;
  const next = copy(state);
  next.phase = "live";
  next.sentinelUsed = false;
  next.wave = 0;
  next.message = `第 1 轮 · ${WAVES[0].name}。别让敌人走到核心旁。`;
  return next;
}

function spawn(state) {
  const n = state.spawnIndex++;
  const [x, y] = GATES[(n + state.wave * 3) % GATES.length];
  let kind = "raider";
  if (state.wave === 1 && n % 3 === 2) kind = "sapper";
  if (state.wave === 2 && n === WAVES[2].count - 1) kind = "oathbreaker";
  else if (state.wave === 2 && n % 3 === 1) kind = "warden";
  const data = {
    raider: { hp: state.wave === 0 ? 1 : 2, maxHp: state.wave === 0 ? 1 : 2, speed: 8, damage: 1, score: 100 },
    sapper: { hp: 3, maxHp: 3, speed: 9, damage: 2, score: 160 },
    warden: { hp: 3, maxHp: 3, speed: 10, damage: 2, score: 170 },
    oathbreaker: { hp: 10, maxHp: 10, speed: 8, damage: 3, score: 1000 },
  }[kind];
  state.enemies.push({ id: `w${state.wave}-e${n}`, kind, x, y, ...data, moveCd: 1, windup: 0, snared: 0 });
  state.message = kind === "oathbreaker" ? "雾门深处现身：誓约破坏者正在逼近。" : "敌影穿过雾门。";
}

export function deploy(state) {
  if (state.phase !== "brief") return state;
  const next = copy(state);
  next.phase = "live";
  next.player.x = 4; next.player.y = 1; next.player.facing = "down";
  next.player.hp = Math.min(next.player.hpMax, next.player.hp + 1);
  next.spawnIndex = 0; next.spawnClock = 0; next.sentinelUsed = false;
  next.party.forEach((hero, i) => { hero.x = FORMATION[i][0]; hero.y = FORMATION[i][1]; hero.cooldown = 0; });
  next.message = `第 ${next.wave + 1} 轮 · ${WAVES[next.wave].name}。完成整备后再次部署。`;
  return next;
}

export function chooseBuild(state, id) {
  if (state.phase !== "buildPick" || !state.options.includes(id)) return state;
  const next = copy(state);
  next.phase = "place";
  next.pendingBuild = id;
  const build = BUILDS.find((item) => item.id === id);
  next.message = `已选 ${build.name}。点击离核心至少两格的空地落位。`;
  return next;
}

export function placeBuild(state, x, y) {
  if (state.phase !== "place") return state;
  const pos = { x, y };
  const occupied = new Set(state.builds.map(cellKey));
  if (!inside(pos) || distance(pos, CORE) < 2 || occupied.has(cellKey(pos))) return state;
  const definition = BUILDS.find((item) => item.id === state.pendingBuild);
  if (!definition) return state;
  const next = copy(state);
  next.builds.push({ ...definition, x, y, cooldown: 0, pulse: 80 });
  next.pendingBuild = null;
  next.wave += 1;
  next.phase = "brief";
  next.message = `${definition.name}已落位。下一轮敌军会增加并改变编成。`;
  return next;
}

function damageEnemy(state, enemy, damage, from = "player") {
  enemy.hp -= damage;
  enemy.flash = 2;
  if (enemy.hp > 0) return false;
  state.enemies = state.enemies.filter((item) => item.id !== enemy.id);
  state.kills += 1;
  state.score += enemy.score;
  if (from === "player") state.message = enemy.kind === "oathbreaker" ? "誓约破坏者倒下，雾门封印正在稳定。" : "正面迎击命中。敌影消散。";
  return true;
}

function tryMove(state, vector) {
  if (!vector || (vector.x === 0 && vector.y === 0)) return;
  const p = state.player;
  p.facing = vector.x ? (vector.x > 0 ? "right" : "left") : (vector.y > 0 ? "down" : "up");
  const target = { x: p.x + vector.x, y: p.y + vector.y };
  if (!inside(target)) return;
  if (state.enemies.some((enemy) => enemy.x === target.x && enemy.y === target.y)) {
    p.hp -= 1;
    state.message = "冲撞敌影：操作员受伤。用攻击键清出路径。";
    if (p.hp <= 0) state.phase = "lost";
    return;
  }
  p.x = target.x; p.y = target.y;
  p.moveCd = 2;
}

function attack(state) {
  const p = state.player;
  const vector = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[p.facing];
  for (let range = 1; range <= 3; range++) {
    const x = p.x + vector[0] * range;
    const y = p.y + vector[1] * range;
    const enemy = state.enemies.find((item) => item.x === x && item.y === y);
    if (enemy) {
      damageEnemy(state, enemy, 2);
      p.attackCd = 7;
      return;
    }
  }
  p.attackCd = 4;
  state.message = "长矛刺空。转向雾门或等敌人进入直线。";
}

function approach(state, enemy) {
  if (enemy.snared > 0 && distance(enemy, CORE) > 1) {
    enemy.snared -= 1;
    enemy.moveCd = Math.max(enemy.moveCd, 1);
  }
  const dx = CORE.x - enemy.x;
  const dy = CORE.y - enemy.y;
  if (Math.abs(dx) + Math.abs(dy) <= 1) {
    if (enemy.windup <= 0) enemy.windup = enemy.kind === "oathbreaker" ? 7 : 6;
    else {
      enemy.windup -= 1;
      if (enemy.windup === 0) {
        let damage = enemy.damage;
        if (state.coreGuard) { damage = Math.max(0, damage - 1); state.coreGuard = false; }
        const sentinel = state.party.some((hero) => hero.id === "rune") && !state.sentinelUsed;
        if (sentinel) { damage = Math.max(0, damage - 1); state.sentinelUsed = true; }
        state.core = Math.max(0, state.core - damage);
        state.message = damage ? `核心遭到 ${damage} 点冲击！清除正在蓄力的敌人。` : "守门人挡下了核心冲击。";
        if (state.core <= 0) state.phase = "lost";
      }
    }
    return;
  }
  if (enemy.windup > 0) { enemy.windup = 0; }
  if (enemy.moveCd > 0) { enemy.moveCd -= 1; return; }
  const rooted = state.builds.some((build) => build.id === "root" && distance(build, enemy) <= 2);
  if (rooted && state.tick % 2) { enemy.moveCd = 1; return; }
  if (Math.abs(dx) >= Math.abs(dy) && dx !== 0) enemy.x += Math.sign(dx);
  else if (dy !== 0) enemy.y += Math.sign(dy);
  else if (dx !== 0) enemy.x += Math.sign(dx);
  enemy.moveCd = enemy.kind === "oathbreaker" ? 10 : enemy.speed;
}

function allyAct(state, hero) {
  if (hero.id === "morrow") {
    hero.healTimer = (hero.healTimer ?? 0) + 1;
    if (hero.healTimer >= 240) {
      if (state.core < state.coreMax) {
        state.core += 1;
        state.message = "灰钟回响：核心恢复 1 点耐久。";
      }
      hero.healTimer = 0;
    }
  }
  if (hero.cooldown > 0) { hero.cooldown -= 1; return; }
  const targets = state.enemies
    .filter((enemy) => distance(hero, enemy) <= hero.range)
    .sort((a, b) => distance(hero, a) - distance(hero, b) || a.hp - b.hp || a.id.localeCompare(b.id));
  const target = targets[0];
  if (!target) return;
  const bonus = hero.id === "lysa" && target.windup > 0 ? hero.damage + 1 : hero.id === "kael" && target.kind === "oathbreaker" ? 2 : hero.damage;
  damageEnemy(state, target, bonus, "ally");
  if (hero.id === "vesper" && target.hp > 0) target.snared = 2;
  hero.cooldown = hero.interval;
}

function buildAct(state, build) {
  if (build.id === "well") {
    build.pulse -= 1;
    if (build.pulse <= 0) { state.core = Math.min(state.coreMax, state.core + 1); build.pulse = 80; }
    return;
  }
  if (build.cooldown > 0) { build.cooldown -= 1; return; }
  const range = build.id === "spire" ? 3 : 1;
  const targets = state.enemies.filter((enemy) => distance(build, enemy) <= range)
    .sort((a, b) => distance(build, a) - distance(build, b) || a.hp - b.hp || a.id.localeCompare(b.id));
  if (!targets.length) return;
  damageEnemy(state, targets[0], 1, "build");
  build.cooldown = build.id === "spire" ? 12 : 7;
}

export function step(state, input = {}) {
  if (state.phase !== "live") return state;
  const next = copy(state);
  next.tick += 1;
  if (next.player.moveCd > 0) next.player.moveCd -= 1;
  if (input.move && next.player.moveCd <= 0) tryMove(next, input.move);
  if (next.player.attackCd > 0) next.player.attackCd -= 1;
  if (input.attack && next.player.attackCd <= 0 && next.phase === "live") attack(next);

  for (const hero of next.party) allyAct(next, hero);
  for (const build of next.builds) buildAct(next, build);
  for (const enemy of [...next.enemies]) approach(next, enemy);

  const wave = WAVES[next.wave];
  if (next.spawnIndex < wave.count) {
    next.spawnClock += 1;
    if (next.spawnClock >= wave.spawnEvery) { next.spawnClock = 0; spawn(next); }
  }
  if (next.phase === "live" && next.spawnIndex >= wave.count && next.enemies.length === 0) {
    if (next.wave >= WAVES.length - 1) {
      next.phase = "won";
      next.score += next.core * 50 + next.player.hp * 25;
      next.message = `三道雾门封闭。核心 ${next.core}/${next.coreMax}，击退 ${next.kills} 个敌影。`;
    } else {
      next.phase = "buildPick";
      next.options = BUILDS.map((build) => build.id);
      next.message = "这一轮守住了。挑选一座设施，再点地图上的落位。";
    }
  }
  return next;
}

export function canPlace(state, x, y) {
  return state.phase === "place" && inside({ x, y }) && distance({ x, y }, CORE) >= 2 && !state.builds.some((b) => b.x === x && b.y === y);
}

export function validate(state) {
  return Boolean(state && ["draft", "live", "buildPick", "place", "brief", "won", "lost"].includes(state.phase)
    && Number.isInteger(state.wave) && state.wave >= 0 && state.wave < WAVES.length
    && Array.isArray(state.party) && state.party.length <= 2
    && Array.isArray(state.enemies) && Array.isArray(state.builds)
    && state.core >= 0 && state.core <= state.coreMax && state.player.hp >= 0);
}
