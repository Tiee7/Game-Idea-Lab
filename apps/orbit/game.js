// All gates are defined by the ship's angular progress. One lane is always safe.
export const gap = Math.PI / 4;
export const rings = [91, 132];
export function flight(fast = false) {
  return {
    fast,
    phase: 0,
    lane: 0,
    target: 0,
    health: 3,
    combo: 0,
    charge: 0,
    score: 0,
    cleared: 0,
    wave: 0,
    flash: 0,
    passed: 0,
    status: "ready",
    gates: [1, 0, 0, 1, 0, 1, 1].map((lane, i) => ({
      lane,
      at: (i + 1) * gap,
    })),
  };
}
export function swap(s) {
  if (s.status === "running") s.target = 1 - s.target;
}
export function pulse(s) {
  if (s.status !== "running" || s.charge < 3) return;
  s.charge = 0;
  s.wave = 0.42;
  for (const g of s.gates) if (g.at - s.phase <= gap * 3) g.safe = true;
}
export function tick(s, dt, rng = Math.random) {
  if (s.status !== "running") return;
  const speed = Math.min(1.48, 0.72 + s.passed * 0.021) * (s.fast ? 1.42 : 1);
  s.phase += speed * dt;
  s.lane +=
    Math.sign(s.target - s.lane) *
    Math.min(dt * 5.5, Math.abs(s.target - s.lane));
  s.flash = Math.max(0, s.flash - dt);
  s.wave = Math.max(0, s.wave - dt);
  if (s.phase < s.gates[0].at) return;
  const g = s.gates.shift();
  s.passed++;
  if (Math.abs(s.lane - g.lane) < 0.42) {
    s.combo++;
    s.score += (s.charge === 3 ? 20 : 10) * Math.min(5, s.combo);
    s.charge = Math.min(3, s.charge + 1);
  } else if (!g.safe) {
    s.health--;
    s.flash = 0.32;
    s.combo = 0;
    if (!s.health) s.status = "lost";
  }
  s.gates.push({ lane: rng() < 0.5 ? 0 : 1, at: s.gates.at(-1).at + gap });
}
