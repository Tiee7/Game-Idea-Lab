// Clockwise from the near face of the ring. 0 = solar, 1 = lunar.
export const patterns = [
  "001101001101",
  "110100110010",
  "011001011001",
  "100110010110",
  "010011011001",
  "101100100110",
  "011010011001",
  "101001101100",
];
export const count = 12,
  turns = patterns.length;
export const wrap = (i) => ((i % count) + count) % count;
export const tint = (s) => Number(patterns[s.turn][s.sector]);
export const matched = (s) => tint(s) === s.paint;
export const hp = 6;
export const range = (s) => (s.expanded ? 2 : 1);
export const radius = (s) => (s.expanded ? 4.7 : 4.02);
export const charge = (s) => (s.turn < 3 ? 2.45 : s.turn < 6 ? 2.17 : 1.94);
export const windowSize = (s) => (s.turn < 3 ? 1.03 : s.turn < 6 ? 0.82 : 0.67);
export const canFire = (s) =>
  s.status === "cast" && !s.hit && !s.cooldown && s.left <= windowSize(s) && s.left > 0;
export const exposed = [1, 11, 2, 8, 6, 4, 10, 0];
export const bonus = (s) => exposed[s.turn] === s.sector;
export const direction = (s) => (s.turn % 2 === 0 ? 1 : -1);

export function begin() {
  return {
    status: "plan",
    turn: 0,
    sector: 0,
    home: 0,
    offset: 0,
    ink: 2,
    paint: 0,
    original: 0,
    health: hp,
    expanded: false,
    left: 0,
    hit: false,
    cooldown: 0,
    feedback: "",
    reflected: 0,
    elapsed: 0,
  };
}
export function rotate(s, step) {
  if (s.status !== "plan" || ![-1, 1].includes(step) || Math.abs(s.offset + step) > range(s))
    return false;
  s.offset += step;
  s.sector = wrap(s.home + s.offset);
  s.feedback = "";
  return true;
}
export function color(s) {
  if (s.status !== "plan" || !s.ink) return false;
  s.paint = 1 - s.paint;
  s.feedback = "";
  return true;
}
export function cast(s) {
  if (s.status !== "plan") return false;
  if (s.paint !== s.original) s.ink--;
  s.status = "cast";
  s.left = charge(s);
  s.hit = false;
  s.cooldown = 0;
  s.feedback = "";
  return true;
}
export function shoot(s) {
  if (s.status !== "cast" || s.hit || s.cooldown) return false;
  if (!canFire(s)) {
    s.cooldown = 0.56;
    s.feedback = "early";
    return false;
  }
  s.hit = true;
  s.feedback = "armed";
  return true;
}
export function pause(s) {
  if (s.status === "cast") s.status = "pause";
  else if (s.status === "pause") s.status = "cast";
}
export function advance(s, seconds) {
  if ((s.status !== "cast" && s.status !== "return") || !Number.isFinite(seconds) || seconds <= 0)
    return;
  const dt = Math.min(seconds, s.left);
  s.elapsed += dt;
  s.left = Math.max(0, s.left - dt);
  s.cooldown = Math.max(0, s.cooldown - dt);
  if (s.left > 0) return;
  if (s.status === "cast") {
    if (!matched(s)) {
      s.status = "lost";
      s.feedback = "broken";
      return;
    }
    s.status = "return";
    s.feedback = s.hit ? "reflect" : "miss";
    s.left = s.hit ? 0.64 : 0.38;
    return;
  }
  if (s.hit) {
    s.health = Math.max(0, s.health - (bonus(s) ? 2 : 1));
    s.reflected++;
    s.expanded = s.reflected >= 2;
    if (s.reflected === 2) s.feedback = "expand";
    else s.feedback = bonus(s) ? "double" : "hit";
    if (s.health === 0) {
      s.status = "won";
      return;
    }
  }
  if (s.turn + 1 === turns) {
    s.status = "lost";
    s.feedback = "exhaust";
    return;
  }
  s.status = "plan";
  s.turn++;
  s.hit = false;
  s.home = s.sector;
  s.offset = 0;
  s.original = s.paint;
}
