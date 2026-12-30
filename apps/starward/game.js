// Starward's simulation is deliberately independent from Phaser rendering.
// Positions use a fixed 920×600 arena and 60 Hz steps.
export const width = 920;
export const height = 600;
export const dt = 1 / 60;
export const beatLength = 0.72;
export const chapters = ["残冠庭", "镜潮回廊", "深星圣所"];
export const maxWaves = 6;
export const runes = {
  reach: ["长弧", "连线长度 +54；更远的阵位也能闭合。"],
  cadence: ["沉拍", "完美窗口 +0.045 秒；普通命中不变。"],
  bloom: ["星爆", "完美斩击会再震开相邻敌人。"],
  aegis: ["回庭", "完美命中为星炉恢复 1 点护幕，上限 3。"],
  mend: ["余辉", "每击破 4 个敌人，为星炉恢复 1 点耐久。"],
  tandem: ["并肩", "小队换位可在每拍执行两次。"],
};

const cx = width / 2;
const cy = height / 2;
const tau = Math.PI * 2;
const basePerfect = 0.105;
const goodWindow = 0.235;
const waveSizes = [4, 5, 5, 6, 6, 7];
const enemyStats = {
  shard: { hp: 1, speed: 31, radius: 10, damage: 1 },
  veil: { hp: 2, speed: 23, radius: 13, damage: 1 },
  brute: { hp: 3, speed: 18, radius: 17, damage: 2 },
  nullstar: { hp: 15, speed: 13, radius: 25, damage: 2 },
};
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const normalize = (x, y) => {
  const length = Math.hypot(x, y);
  return length > 1 ? [x / length, y / length] : [x, y];
};

function random(s) {
  s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0;
  return s.seed / 4294967296;
}

function nodePoint(index) {
  const angle = -Math.PI / 2 + (index * tau) / 8;
  return { x: cx + Math.cos(angle) * 158, y: cy + Math.sin(angle) * 158 };
}

function placePartner(s) {
  Object.assign(s.partner, nodePoint(s.partner.node));
}

export function create(seed = Date.now()) {
  const s = {
    seed: seed >>> 0,
    phase: "ready",
    wave: 1,
    chapter: 1,
    elapsed: 0,
    waveElapsed: 0,
    beatIndex: 0,
    beatPhase: 0,
    lastPartnerBeat: -1,
    partnerStepsThisBeat: 0,
    pulseBeat: -1,
    player: { x: cx, y: cy + 145, radius: 12, invulnerable: 0, facing: -Math.PI / 2 },
    partner: { node: 0, ...nodePoint(0) },
    core: { hp: 9, maxHp: 9, shield: 1, maxShield: 3 },
    embers: 3,
    discord: 0,
    enemies: [],
    effects: [],
    spawnClock: 0.45,
    spawned: 0,
    kills: 0,
    build: [],
    offers: [],
    clearCount: 0,
    lastPulse: null,
    notice: "连线穿过敌阵时，于金拍按下共鸣。",
    saveTick: 0,
  };
  return s;
}

export function start(s) {
  if (s.phase !== "ready") return false;
  s.phase = "live";
  s.notice = "引星人守住内环；沿金色节拍，让织出的连线穿过威胁。";
  return true;
}

export function clearSaveState(s) {
  return JSON.parse(JSON.stringify(s));
}

export function safeLoad(raw) {
  try {
    const s = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (!s || !["ready", "live", "paused", "draft", "won", "lost"].includes(s.phase)) return null;
    if (!Number.isInteger(s.wave) || s.wave < 1 || s.wave > maxWaves) return null;
    if (!Number.isInteger(s.chapter) || s.chapter < 1 || s.chapter > chapters.length) return null;
    if (![s.player?.x, s.player?.y, s.partner?.x, s.partner?.y, s.elapsed].every(Number.isFinite)) return null;
    if (!Number.isInteger(s.partner?.node) || s.partner.node < 0 || s.partner.node > 7) return null;
    if (!Number.isInteger(s.embers) || s.embers < 0 || s.embers > 3) return null;
    if (!Number.isInteger(s.core?.hp) || s.core.hp < 0 || s.core.hp > s.core.maxHp) return null;
    if (!Array.isArray(s.enemies) || !Array.isArray(s.build) || !Array.isArray(s.offers)) return null;
    if (s.enemies.some((e) => !["shard", "veil", "brute", "nullstar"].includes(e.type) || ![e.x, e.y, e.hp].every(Number.isFinite))) return null;
    return s;
  } catch {
    return null;
  }
}

export function beatOffset(s) {
  const phase = s.elapsed % beatLength;
  return Math.min(phase, beatLength - phase);
}

export function perfectWindow(s) {
  return basePerfect + (s.build.includes("cadence") ? 0.045 : 0);
}

export function partnerStepReady(s) {
  if (s.phase !== "live") return false;
  const beat = Math.floor(s.elapsed / beatLength);
  const maxSteps = s.build.includes("tandem") ? 2 : 1;
  return beat !== s.lastPartnerBeat || s.partnerStepsThisBeat < maxSteps;
}

export function stepPartner(s, direction) {
  if (![-1, 1].includes(direction) || !partnerStepReady(s)) return false;
  const beat = Math.floor(s.elapsed / beatLength);
  if (beat !== s.lastPartnerBeat) {
    s.lastPartnerBeat = beat;
    s.partnerStepsThisBeat = 0;
  }
  s.partnerStepsThisBeat++;
  s.partner.node = (s.partner.node + direction + 8) % 8;
  placePartner(s);
  s.notice = `${direction > 0 ? "顺" : "逆"}环一步；先确认引星人和守庭者之间的线仍闭合。`;
  return true;
}

function tetherLimit(s) {
  return s.build.includes("reach") ? 360 : 306;
}

export function tetherActive(s) {
  return dist(s.player, s.partner) <= tetherLimit(s);
}

function distanceToSegment(p, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const denominator = dx * dx + dy * dy || 1;
  const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / denominator, 0, 1);
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function burst(s, x, y, kind, size = 52) {
  s.effects.push({ x, y, kind, size, age: 0, life: 0.38 });
}

function damage(s, enemy, amount, quality) {
  if (enemy.hp <= 0) return false;
  if (enemy.type === "nullstar" && enemy.shell > 0) {
    if (quality !== "perfect") return false;
    enemy.shell--;
    s.notice = `空棱兽的棱壳裂开一面 · 还剩 ${enemy.shell} 面。`;
    burst(s, enemy.x, enemy.y, "shell", 68);
    return true;
  }
  enemy.hp -= amount;
  enemy.flash = 0.13;
  if (enemy.hp <= 0) {
    s.kills++;
    s.clearCount++;
    if (s.build.includes("mend") && s.clearCount % 4 === 0) {
      s.core.hp = Math.min(s.core.maxHp, s.core.hp + 1);
      s.notice = "余辉回流：星炉修复 1 点。";
    }
    burst(s, enemy.x, enemy.y, "shatter", enemy.radius * 4);
  }
  return true;
}

export function pulse(s) {
  if (s.phase !== "live") return { ok: false, quality: "none", hits: 0 };
  const beat = Math.floor(s.elapsed / beatLength);
  if (s.pulseBeat === beat) return { ok: false, quality: "repeat", hits: 0 };
  s.pulseBeat = beat;
  const offset = beatOffset(s);
  const quality = offset <= perfectWindow(s) ? "perfect" : offset <= goodWindow ? "good" : (s.elapsed % beatLength < beatLength / 2 ? "early" : "late");
  const activeLink = tetherActive(s);
  const lineRadius = 18 + (s.build.includes("reach") ? 5 : 0);
  let hits = 0;
  let bossHit = false;
  if (quality === "perfect" || quality === "good") {
    const amount = quality === "perfect" ? 2 : 1;
    for (const enemy of s.enemies) {
      if (enemy.hp <= 0) continue;
      const linked = activeLink && distanceToSegment(enemy, s.player, s.partner) <= lineRadius + enemy.radius * 0.5;
      const close = dist(enemy, s.player) <= 58 + enemy.radius;
      if (!linked && !close) continue;
      const landed = damage(s, enemy, amount, quality);
      if (landed) {
        hits++;
        bossHit ||= enemy.type === "nullstar";
        burst(s, enemy.x, enemy.y, quality === "perfect" ? "gold" : "blue", 44);
      }
    }
    if (quality === "perfect") {
      s.discord = Math.max(0, s.discord - 1);
      if (s.build.includes("aegis")) s.core.shield = Math.min(s.core.maxShield, s.core.shield + 1);
      if (s.build.includes("bloom") && hits > 0) {
        for (const enemy of s.enemies) {
          if (enemy.hp <= 0 || dist(enemy, s.player) > 115) continue;
          if (damage(s, enemy, 1, "perfect")) hits++;
        }
      }
      s.notice = hits ? `正拍 · 连线命中 ${hits} 个目标${bossHit ? " · 棱壳响应" : ""}` : "正拍落下；连线没有穿过敌人，换个阵位试试。";
    } else {
      s.discord = Math.max(0, s.discord - 1);
      s.notice = hits ? `稳拍 · ${hits} 次命中；精确金拍能打穿棱壳。` : "稳拍，但连线扑空。";
    }
  } else {
    s.discord++;
    s.notice = quality === "early" ? "偏早：钟摆尚未落金。" : "偏晚：节拍已越过中心线。";
    if (s.discord >= 3) {
      s.discord = 0;
      loseEmber(s, "三次错拍积成一枚裂印");
    }
  }
  s.lastPulse = { quality, hits, time: s.elapsed, activeLink };
  burst(s, (s.player.x + s.partner.x) / 2, (s.player.y + s.partner.y) / 2, quality, quality === "perfect" ? 76 : 54);
  return { ok: true, quality, hits, activeLink };
}

function loseEmber(s, reason) {
  s.embers = Math.max(0, s.embers - 1);
  s.player.invulnerable = 1.5;
  s.player.x = cx;
  s.player.y = cy + 145;
  burst(s, s.player.x, s.player.y, "ember", 96);
  s.notice = `${reason}；余烬 ${s.embers}/3。`;
  if (s.embers === 0) s.phase = "lost";
}

function spawn(s) {
  const next = s.spawned;
  const wave = s.wave;
  let type = "shard";
  if (wave === 6 && next === waveSizes[5] - 1) type = "nullstar";
  else if (wave >= 3 && next % 4 === 3) type = "brute";
  else if (wave >= 2 && next % 3 === 2) type = "veil";
  const a = -Math.PI / 2 + random(s) * tau;
  const radius = 255 + random(s) * 25;
  const stats = enemyStats[type];
  s.enemies.push({
    type,
    x: cx + Math.cos(a) * radius,
    y: cy + Math.sin(a) * radius * 0.77,
    hp: stats.hp,
    max: stats.hp,
    radius: stats.radius,
    speed: stats.speed + Math.min(5, wave * 0.45),
    shell: type === "nullstar" ? 3 : 0,
    flash: 0,
    angle: a,
  });
  s.spawned++;
}

function breach(s, enemy) {
  const amount = enemyStats[enemy.type].damage;
  const absorbed = Math.min(s.core.shield, amount);
  s.core.shield -= absorbed;
  s.core.hp = Math.max(0, s.core.hp - (amount - absorbed));
  burst(s, cx, cy, "breach", 90 + amount * 18);
  s.notice = absorbed ? `敌影撞入星炉；护幕吸收 ${absorbed} 点，耐久 ${s.core.hp}/${s.core.maxHp}。` : `敌影撞入星炉；耐久 ${s.core.hp}/${s.core.maxHp}。`;
  if (s.core.hp <= 0) s.phase = "lost";
}

function waveComplete(s) {
  if (s.spawned < waveSizes[s.wave - 1] || s.enemies.length) return;
  if (s.wave >= maxWaves) {
    s.phase = "won";
    s.notice = `空棱兽退散，星炉仍亮着。六段战役共击破 ${s.kills} 个敌影。`;
    return;
  }
  const pool = Object.keys(runes).filter((id) => !s.build.includes(id));
  s.offers = [];
  while (s.offers.length < 3 && pool.length) {
    const index = Math.floor(random(s) * pool.length);
    s.offers.push(pool.splice(index, 1)[0]);
  }
  s.phase = "draft";
  s.notice = `${chapters[Math.ceil(s.wave / 2) - 1]}暂时安静；在下一段启程前挑一枚星印。`;
}

export function choose(s, id) {
  if (s.phase !== "draft" || !s.offers.includes(id)) return false;
  s.build.push(id);
  if (id === "aegis") s.core.shield = Math.min(s.core.maxShield, s.core.shield + 1);
  if (id === "mend") s.core.hp = Math.min(s.core.maxHp, s.core.hp + 1);
  s.wave++;
  s.chapter = Math.ceil(s.wave / 2);
  s.spawned = 0;
  s.waveElapsed = 0;
  s.spawnClock = 0.55;
  s.enemies = [];
  s.offers = [];
  s.phase = "live";
  s.notice = `${chapters[s.chapter - 1]} · 第 ${s.wave} 段。新星印已织入队形。`;
  return true;
}

export function pause(s) {
  if (s.phase === "live") s.phase = "paused";
  else if (s.phase === "paused") s.phase = "live";
  else return false;
  return true;
}

function movePlayer(s, dx, dy, seconds) {
  const [x, y] = normalize(dx, dy);
  if (!x && !y) return;
  s.player.facing = Math.atan2(y, x);
  s.player.x += x * 182 * seconds;
  s.player.y += y * 182 * seconds;
  const ex = s.player.x - cx;
  const ey = (s.player.y - cy) * 1.3;
  const length = Math.hypot(ex, ey);
  if (length > 260) {
    s.player.x = cx + (ex / length) * 260;
    s.player.y = cy + (ey / length) * 260 / 1.3;
  }
  if (length < 68) {
    s.player.x = cx + (ex / (length || 1)) * 68;
    s.player.y = cy + (ey / (length || 1)) * 68 / 1.3;
  }
}

export function step(s, input = {}, seconds = dt) {
  if (s.phase !== "live" || !Number.isFinite(seconds) || seconds <= 0) return;
  const span = Math.min(seconds, 0.08);
  s.elapsed += span;
  s.waveElapsed += span;
  const beat = Math.floor(s.elapsed / beatLength);
  if (beat !== s.beatIndex) {
    s.beatIndex = beat;
    s.partnerStepsThisBeat = 0;
  }
  s.beatPhase = (s.elapsed % beatLength) / beatLength;
  s.player.invulnerable = Math.max(0, s.player.invulnerable - span);
  movePlayer(s, Number(input.x) || 0, Number(input.y) || 0, span);
  if (input.pulse) pulse(s);
  if (input.partner) stepPartner(s, input.partner);
  s.effects = s.effects.filter((fx) => (fx.age += span) < fx.life);

  s.spawnClock -= span;
  if (s.spawned < waveSizes[s.wave - 1] && s.spawnClock <= 0) {
    spawn(s);
    s.spawnClock = s.wave === 6 ? 1.8 : 1.38 - Math.min(0.18, s.wave * 0.025);
  }

  const keep = [];
  for (const enemy of s.enemies) {
    enemy.flash = Math.max(0, enemy.flash - span);
    const dx = cx - enemy.x;
    const dy = cy - enemy.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d <= 35 + enemy.radius * 0.25) {
      breach(s, enemy);
      if (s.phase === "lost") break;
      continue;
    }
    enemy.x += (dx / d) * enemy.speed * span;
    enemy.y += (dy / d) * enemy.speed * span;
    if (!s.player.invulnerable && dist(enemy, s.player) < enemy.radius + s.player.radius - 2) {
      loseEmber(s, `${enemy.type === "nullstar" ? "空棱兽" : "敌影"}切中守庭者`);
      if (s.phase === "lost") break;
    }
    keep.push(enemy);
  }
  s.enemies = keep.filter((enemy) => enemy.hp > 0);
  if (s.phase === "live") waveComplete(s);
}

export function reset(seed) {
  return create(seed);
}

export function segmentDistanceForTest(p, a, b) {
  return distanceToSegment(p, a, b);
}
