// Positions are on the XZ plane. A fixed step keeps the hit windows independent
// of display refresh rate. Enemy attacks commit to a heading on wind-up.
export const guards = [
  { name: "赤松", hp: 5, tempo: [1.1, 0.9], speed: 1.8 },
  { name: "暮鸦", hp: 7, tempo: [0.85, 0.65, 1.05], speed: 2.1 },
  { name: "月蚀", hp: 9, tempo: [0.6, 1, 0.75, 0.6], speed: 2.6 },
];
export const step = 1 / 120;
export const danger = 0.28;
export const reach = 2.45;
export const arena = 6;
export const strikeRadius = 3.5;
export const angle = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
export const dist = (a, b) => Math.hypot(b.x - a.x, b.z - a.z);

function opponent(round) {
  return { x: 0, z: 2.5, hp: guards[round].hp, phase: "approach", timer: 0, turn: 0 };
}

export function begin() {
  return {
    status: "playing",
    hero: { x: 0, z: -2.5, hp: 5 },
    foe: opponent(0),
    round: 0, action: "", remaining: 0, duration: 0,
    dodge: 0, parry: 0, hits: 0, deflects: 0,
    clock: 0, flash: 0, message: "靠近对手，留意红色剑路", effect: "",
  };
}

function move(unit, heading, delta) {
  unit.x += Math.sin(heading) * delta;
  unit.z += Math.cos(heading) * delta;
  const scale = Math.max(1, Math.hypot(unit.x, unit.z) / arena);
  unit.x /= scale;
  unit.z /= scale;
}

function cue(s, text, type) {
  s.message = text;
  s.effect = type;
  s.flash = 0.32;
}

function transition(foe, phase, seconds) {
  foe.phase = phase;
  foe.timer = seconds;
  foe.duration = seconds;
}

export function action(s, key, x = 0, z = 0) {
  if (s.status !== "playing" || s.remaining > 0 || s.foe.phase === "defeated") return false;
  if (key === "slash") {
    s.duration = 0.39;
    s.swing = !s.swing;
  } else if (key === "parry" && s.parry <= 0) {
    s.duration = 0.48;
    s.parry = 0.85;
  } else if (key === "dodge" && s.dodge <= 0) {
    s.duration = 0.29;
    s.dodge = 0.78;
    s.direction = angle(s.hero, s.foe) + (x || z ? Math.atan2(x, z) : Math.PI / 2);
  } else return false;
  s.action = key;
  s.remaining = s.duration;
  return true;
}

function slash(s) {
  const f = s.foe;
  if (dist(s.hero, f) > reach) {
    cue(s, "距离太远，向前靠近", "miss");
    return;
  }
  if (f.phase === "windup" && f.timer <= danger) {
    cue(s, "金光护体，改用弹反或闪避", "miss");
    return;
  }
  const damage = f.phase === "stunned" ? 3 : 1;
  f.hp = Math.max(0, f.hp - damage);
  s.hits++;
  cue(s, damage === 3 ? "破防追击  −3" : "命中  −1", "hit");
  if (f.hp > 0) return;
  transition(f, "defeated", 1.15);
  if (s.round === guards.length - 1) {
    s.status = "won";
    cue(s, "三关尽破，剑庭已平", "hit");
  } else cue(s, "击退" + guards[s.round].name + " · 回复一点体力", "hit");
}

function strike(s) {
  const { hero, foe } = s;
  const facing = Math.cos(angle(foe, hero) - foe.heading);
  transition(foe, "rest", 0.82 - s.round * 0.1);
  if (s.action === "dodge" || dist(foe, hero) > strikeRadius || facing < Math.cos(foe.arc)) {
    cue(s, "避开剑锋，可以反击", "evade");
  } else if (s.action === "parry" && s.duration - s.remaining <= danger + step) {
    s.deflects++;
    s.remaining = 0;
    s.action = "";
    transition(foe, "stunned", 0.84);
    cue(s, "弹反成功！立即挥斩", "counter");
  } else {
    hero.hp--;
    move(hero, angle(foe, hero), 0.9);
    cue(s, "受击  −1", "hurt");
    if (!hero.hp) s.status = "lost";
  }
}

export function tick(s, x = 0, z = 0) {
  if (s.status !== "playing") return;
  const f = s.foe, h = s.hero, guard = guards[s.round];
  s.clock += step;
  for (const k of ["flash", "parry", "dodge"]) s[k] = Math.max(0, s[k] - step);
  const a = angle(h, f);
  const previous = s.remaining;
  s.remaining = Math.max(0, s.remaining - step);
  if (s.action === "dodge") {
    move(h, s.direction, 9 * step);
  } else {
    if (x || z) move(h, a + Math.atan2(x, z), step * (s.remaining ? 0.9 : 2.8));
    if (s.action === "slash" && previous > 0.26 && s.remaining <= 0.26) slash(s);
  }
  if (!s.remaining) s.action = "";
  if (s.status !== "playing") return;
  f.timer -= step;
  if (f.phase === "approach") {
    if (dist(f, h) > 2.1) {
      move(f, angle(f, h), guard.speed * step);
    } else {
      f.heading = angle(f, h);
      f.arc = f.turn % 2 ? 1.38 : 0.86;
      transition(f, "windup", guard.tempo[f.turn++ % guard.tempo.length]);
      s.message = "红区将受击，闪避或等金光弹反";
    }
  } else if (f.timer <= 0) {
    if (f.phase === "windup") strike(s);
    else if (f.phase === "defeated") {
      s.round++;
      s.foe = opponent(s.round);
      Object.assign(h, { x: 0, z: -2.5, hp: Math.min(5, h.hp + 1) });
      s.message = guards[s.round].name + " 入场";
    } else transition(f, "approach", 0);
  }
  // Maintain collision separation even while dodging against the boundary.
  if (dist(f, h) < 1.35) {
    move(h, angle(f, h), 1.35 - dist(f, h));
    move(f, angle(h, f), 1.35 - dist(f, h));
  }
}
