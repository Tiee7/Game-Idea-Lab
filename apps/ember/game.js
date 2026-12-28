// Simulation coordinates are in pixels of the unscaled canvas. Advance at 60 Hz.
export const width = 384,
  height = 248,
  dt = 1 / 60;
export const rooms = ["余烬门廊", "幽魂祭坛", "灰烬王座"];
export const runes = {
  fork: ["裂焰", "火矢分裂，向两侧各射一支弱箭"],
  surge: ["疾弦", "射击间隔缩短三分之一"],
  blaze: ["燎原", "火矢命中时灼伤附近的敌人"],
  frost: ["凝霜", "火矢使目标减速 60%，持续 2 秒"],
  ward: ["余温", "生命上限增加两颗，回满生命"],
  step: ["雷步", "闪身冷却减半，穿敌伤害翻倍"],
};

function random(s) {
  s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0;
  return s.seed / 4294967296;
}
function draw(s, items) {
  return items.splice(Math.floor(random(s) * items.length), 1)[0];
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const angle = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
function move(a, dir, speed) {
  a.x += Math.cos(dir) * speed * dt;
  a.y += Math.sin(dir) * speed * dt;
}
function bound(a) {
  a.x = Math.max(20 + a.radius, Math.min(width - 20 - a.radius, a.x));
  a.y = Math.max(47 + a.radius, Math.min(height - 20 - a.radius, a.y));
}

export function newRun(seed = Date.now()) {
  const s = {
    seed: seed >>> 0,
    room: 0,
    build: [],
    killed: 0,
    player: { hp: 5, max: 5, radius: 8 },
    effects: [],
  };
  enter(s);
  s.state = "ready";
  return s;
}
function spawn(s, type, x, y) {
  const hp = { guard: 6, mage: 8, king: 58 }[type] + (s.room === 2 ? 2 : 0);
  s.enemies.push({
    type,
    x,
    y,
    hp,
    max: hp,
    radius: type === "king" ? 16 : 9,
    speed: type === "mage" ? 16 : 23 + s.room * 5 + random(s) * 6,
    fire: 1 + random(s),
    slow: 0,
    flash: 0,
  });
}
function enter(s) {
  s.room++;
  Object.assign(s, {
    state: "play",
    elapsed: 0,
    enemies: [],
    arrows: [],
    orbs: [],
    offers: [],
    effects: [],
  });
  Object.assign(s.player, {
    x: 192,
    y: 156,
    dir: -Math.PI / 2,
    cooldown: 0,
    dash: 0,
    shield: 0,
    fire: 0,
  });
  const points = [
    [53, 85],
    [319, 86],
    [73, 189],
    [308, 203],
    [146, 75],
    [239, 79],
    [48, 134],
    [335, 132],
  ];
  const lineup = [
    ["guard", "guard", "guard", "guard", "mage"],
    ["mage", "mage", "mage", "guard", "guard", "guard", "guard", "guard"],
    ["mage", "guard", "guard"],
  ][s.room - 1];
  for (const type of lineup) {
    const [x, y] = draw(s, points);
    spawn(s, type, x + random(s) * 12 - 6, y + random(s) * 12 - 6);
  }
  if (s.room === 3) spawn(s, "king", 192, 83);
}
function finish(s) {
  if (s.room === 3) {
    s.state = "won";
    return;
  }
  const pool = Object.keys(runes).filter((id) => !s.build.includes(id));
  // Always offer at least one attack and one survival option.
  const attack = draw(
    s,
    pool.filter((id) => ["fork", "surge", "blaze"].includes(id)),
  );
  const utility = draw(
    s,
    pool.filter((id) => ["frost", "ward", "step"].includes(id)),
  );
  s.offers = [
    attack,
    utility,
    draw(
      s,
      pool.filter((id) => id !== attack && id !== utility),
    ),
  ];
  s.state = "choose";
}
export function choose(s, id) {
  if (s.state !== "choose" || !s.offers.includes(id)) return;
  s.build.push(id);
  if (id === "ward") {
    s.player.max += 2;
    s.player.hp = s.player.max;
  }
  enter(s);
}
export function dash(s, dx, dy) {
  const p = s.player;
  if (s.state !== "play" || p.cooldown > 0) return;
  p.dashDir = dx || dy ? Math.atan2(dy, dx) : p.dir;
  p.dash = 0.16;
  p.cooldown = s.build.includes("step") ? 0.9 : 1.8;
  p.shield = Math.max(0.4, p.shield);
  for (const e of s.enemies) e.cut = false;
}

function burst(s, pos, type) {
  s.effects.push({ x: pos.x, y: pos.y, type, age: 0 });
}
function damage(s, e, n) {
  if (e.hp <= 0) return;
  e.hp -= n;
  e.flash = 0.09;
  if (e.hp <= 0) {
    burst(s, e, "shatter");
    s.killed++;
  }
}
function hurt(s) {
  const p = s.player;
  if (p.shield > 0) return;
  p.hp--;
  p.shield = 1.2;
  burst(s, p, "harm");
  if (p.hp <= 0) s.state = "lost";
}

function playerStep(s, dx, dy) {
  const p = s.player;
  for (const key of ["shield", "fire", "cooldown"])
    p[key] = Math.max(0, p[key] - dt);
  if (dx || dy) p.dir = Math.atan2(dy, dx);
  if (p.dash > 0) {
    p.dash -= dt;
    move(p, p.dashDir, 400);
    bound(p);
    burst(s, p, "trail");
    for (const e of s.enemies) {
      if (!e.cut && dist(p, e) <= 15 + e.radius) {
        damage(s, e, s.build.includes("step") ? 12 : 6);
        e.cut = true;
      }
    }
  } else if (dx || dy) {
    move(p, p.dir, 95);
    bound(p);
  }
  const target = s.enemies.reduce((a, b) => (dist(p, a) < dist(p, b) ? a : b));
  p.aim = angle(p, target);
  if (p.fire > 0) return;
  p.fire = s.build.includes("surge") ? 0.22 : 0.33;
  const spread = s.build.includes("fork") ? [-0.32, 0, 0.32] : [0];
  for (const offset of spread) {
    s.arrows.push({
      x: p.x,
      y: p.y,
      dir: p.aim + offset,
      power: offset ? 1 : 2,
    });
  }
}
function enemyStep(s, e) {
  const p = s.player,
    d = dist(e, p),
    dir = angle(e, p);
  const boss = e.type === "king";
  e.slow -= dt;
  e.fire -= dt;
  e.flash -= dt;
  const speed = e.speed * (e.slow > 0 ? 0.4 : 1);
  if (e.type === "guard") {
    move(e, dir, speed);
  } else {
    const far = boss ? 64 : 122;
    if (d > far) move(e, dir, speed);
    if (d < far - 18) move(e, dir, -speed);
    if (e.fire <= 0) {
      const n = boss ? (e.hp > e.max / 2 ? 8 : 11) : 1;
      for (let i = 0; i < n; i++) {
        s.orbs.push({
          x: e.x,
          y: e.y,
          dir: dir + (Math.PI * 2 * i) / n,
          speed: boss ? 73 : 64,
        });
      }
      e.fire = boss ? (n === 8 ? 2.3 : 1.7) : 2.25;
    }
  }
  // Separate crowded pursuers so that their silhouettes remain readable.
  for (const other of s.enemies) {
    if (other === e) continue;
    const overlap = e.radius + other.radius + 3 - dist(e, other);
    if (overlap > 0) move(e, angle(other, e), overlap * 6);
  }
  bound(e);
  if (dist(p, e) < p.radius + e.radius) hurt(s);
}
function projectiles(s) {
  const inside = (b) =>
    b.x > 16 && b.y > 42 && b.x < width - 16 && b.y < height - 15;
  s.arrows = s.arrows.filter((a) => {
    move(a, a.dir, 345);
    const hit = s.enemies.find((e) => e.hp > 0 && dist(e, a) < e.radius + 3);
    if (!hit) return inside(a);
    damage(s, hit, a.power);
    if (s.build.includes("frost")) hit.slow = 2;
    if (s.build.includes("blaze")) {
      for (const e of s.enemies)
        if (e !== hit && dist(e, hit) < 58) damage(s, e, 2);
      burst(s, hit, "blaze");
    } else burst(s, a, "spark");
    return false;
  });
  s.orbs = s.orbs.filter((b) => {
    move(b, b.dir, b.speed);
    if (dist(b, s.player) > 11) return inside(b);
    hurt(s);
    return false;
  });
}
export function step(s, dx = 0, dy = 0) {
  if (s.state !== "play") return;
  s.elapsed += dt;
  s.effects = s.effects.filter((fx) => (fx.age += dt) < 0.35);
  playerStep(s, dx, dy);
  for (const e of s.enemies) if (e.hp > 0) enemyStep(s, e);
  projectiles(s);
  s.enemies = s.enemies.filter((e) => e.hp > 0);
  if (s.state === "play" && !s.enemies.length) finish(s);
}
