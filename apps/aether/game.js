export const units = [
  ["翼骑", 2, 0.158],
  ["枪阵", 3, 0.109],
  ["弩车", 4, 0.081],
];
export const campaigns = [
  ["白塔外围", 2.8, 13],
  ["山口竞逐", 2.45, 15],
  ["王城前夜", 2.15, 16],
];
export function begin(i = 0) {
  const [name, tempo, rounds] = campaigns[i];
  return {
    i,
    name,
    tempo,
    rounds,
    time: 0,
    turn: 0,
    energy: 5,
    level: 1,
    stock: 0,
    score: 0,
    enemy: 0,
    guards: 4,
    phase: "ready",
    army: [],
    events: [],
    next: 0,
    crates: [0.39, 0.47, 0.54],
    spent: false,
    pending: [],
    aid: 0,
  };
}
export function order(s, k = s.turn) {
  return { lane: (k * k + 2 * Math.floor(k / 3) + s.i) % 3, type: (k + 2 * Math.floor(k / 4) + s.i * 2) % 3 };
}
export function summon(s, type, lane) {
  if (
    !["ready", "run"].includes(s.phase) ||
    s.spent ||
    !Number.isInteger(type) ||
    !units[type] ||
    !Number.isInteger(lane) ||
    lane < 0 ||
    lane > 2 ||
    s.energy < units[type][1]
  )
    return false;
  s.energy -= units[type][1];
  s.spent = true;
  s.phase = "run";
  s.army.push({ type, lane, x: 0, side: 1 });
  return true;
}
export function upgrade(s) {
  if (s.phase !== "run" || s.level >= 3 || s.stock < 2) return false;
  s.stock -= 2;
  s.level++;
  return true;
}
export function reinforce(s) {
  if (!["ready", "run"].includes(s.phase) || s.aid >= 6) return false;
  s.aid++;
  s.energy = Math.min(12, s.energy + 1);
  return true;
}
function note(s, lane, x, text) {
  s.events.push({ lane, x, text, age: 0 });
}
function advance(s, dt) {
  const old = s.time;
  s.time += dt;
  for (const b of s.events) b.age += dt;
  s.events = s.events.filter((b) => b.age < 0.65);
  const base = s.tempo * s.turn;
  if (old < base + s.tempo * 0.56 && s.time >= base + s.tempo * 0.56 && s.turn < s.rounds) {
    const { lane, type } = order(s);
    s.army.push({ type, lane, x: 1, side: -1 });
  }
  if (s.time >= base + s.tempo) {
    s.turn++;
    s.spent = s.turn >= s.rounds;
    s.energy = Math.min(12, s.energy + 1 + s.level);
    if (s.turn % 3 === 0 && s.turn < s.rounds)
      s.crates = s.crates.map((v, i) => v ?? 0.33 + 0.08 * ((s.turn + i * 2) % 5));
  }
  for (const a of s.army) {
    a.x += dt * units[a.type][2] * a.side;
    if (s.crates[a.lane] !== null && Math.abs(a.x - s.crates[a.lane]) < 0.024) {
      s.crates[a.lane] = null;
      if (a.side === 1) {
        s.stock++;
        s.score++;
        s.pending.push("loot");
        note(s, a.lane, a.x, "战利品 +1");
      }
    }
  }
  for (const a of s.army) {
    if (a.side !== 1 || a.dead) continue;
    const b = s.army.find(
      (b) => !b.dead && b.side === -1 && b.lane === a.lane && b.x >= a.x - 0.012 && b.x - a.x < 0.055,
    );
    if (b) {
      const diff = (a.type - b.type + 3) % 3;
      a.dead = diff !== 1;
      b.dead = diff !== 2;
      if (diff === 1) {
        a.x = b.x + 0.046;
        s.score += 2;
        note(s, a.lane, a.x, "跃击 +2");
      } else if (diff === 2) {
        b.x = a.x - 0.046;
        note(s, a.lane, a.x, "失守");
      } else note(s, a.lane, a.x, "相抵");
      s.pending.push("clash");
    }
  }
  for (const a of s.army) {
    if (a.dead) continue;
    if (a.side === 1 && a.x >= 1) {
      s.score += 4;
      a.dead = true;
      note(s, a.lane, 0.93, "抵达 +4");
      s.pending.push("arrive");
    }
    if (a.side === -1 && a.x <= 0) {
      s.guards--;
      s.enemy++;
      a.dead = true;
      s.pending.push("hurt");
    }
  }
  s.army = s.army.filter((a) => !a.dead);
  if (s.guards <= 0) s.phase = "lost";
  else if (s.turn >= s.rounds && !s.army.length) s.phase = s.score >= 12 ? "won" : "lost";
}
export function tick(s, seconds) {
  if (s.phase !== "run" || !Number.isFinite(seconds)) return;
  while (seconds > 1e-7 && s.phase === "run") {
    let dt = Math.min(1 / 90, seconds);
    advance(s, dt);
    seconds -= dt;
  }
}
