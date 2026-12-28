export const W = 7,
  H = 5;
export const lines = [
  ["灰沼", 65, 34, 6],
  ["锈岭", 57, 48, 5],
  ["永夜", 49, 64, 4],
];
function next(s) {
  s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0;
  return (s.seed >>> 12) % 5;
}
export function groups(a) {
  const hit = new Set();
  for (let i = 0; i < a.length; i++) {
    for (const d of [1, W]) {
      if ((d === 1 && i % W > W - 3) || i + d * 2 >= a.length) continue;
      if (a[i] === a[i + d] && a[i] === a[i + d * 2]) {
        hit.add(i);
        hit.add(i + d);
        hit.add(i + d * 2);
      }
    }
  }
  return Array.from(hit);
}
export function swap(a, i, j) {
  if (![i, j].every((k) => Number.isInteger(k) && k >= 0 && k < a.length) || i === j || a[i] === a[j]) return;
  const x = Math.abs((i % W) - (j % W)),
    y = Math.abs(Math.floor(i / W) - Math.floor(j / W));
  if ((x && y) || x + y > 2) return;
  const b = a.slice();
  [b[i], b[j]] = [b[j], b[i]];
  const hit = groups(b);
  if (!hit.length) return;
  if (x + y === 2 && !hit.includes((i + j) / 2)) hit.push((i + j) / 2);
  return { b, hit };
}
export function legal(a) {
  let moves = [];
  for (let i = 0; i < a.length; i++)
    for (const delta of [1, W, 2, 2 * W]) {
      const move = swap(a, i, i + delta);
      if (move) moves.push([i, i + delta, move.hit.length]);
    }
  return moves.sort((a, b) => b[2] - a[2]);
}
function fill(s) {
  do {
    s.a = [];
    for (let i = 0; i < W * H; i++) {
      let n = next(s);
      while (
        (i % W >= 2 && s.a[i - 2] === n && s.a[i - 1] === n) ||
        (s.a[i - W] === n && s.a[i - 2 * W] === n)
      )
        n = (n + 1) % 5;
      s.a.push(n);
    }
  } while (!legal(s.a).length);
}
export function begin(i = 0, seed = 672) {
  const [name, seconds, target, tries] = lines[i];
  const s = {
    i,
    name,
    target,
    tries,
    seed: seed + i * 8831,
    time: seconds,
    fuel: 0,
    level: 1,
    runes: [],
    moves: 0,
    phase: "plan",
    log: [],
    sent: 0,
  };
  fill(s);
  return s;
}
export function act(s, i, j) {
  if (!["plan", "run"].includes(s.phase)) return false;
  if (
    !Number.isInteger(i) ||
    !Number.isInteger(j) ||
    i === j ||
    i < 0 ||
    j < 0 ||
    i >= s.a.length ||
    j >= s.a.length
  )
    return false;
  const m = swap(s.a, i, j);
  if (!m) {
    s.tries--;
    if (!s.tries) s.phase = "lost";
    s.log = [];
    return false;
  }
  s.moves++;
  s.phase = "run";
  s.log = [];
  let { b, hit } = m;
  while (hit.length) {
    const combo = s.log.length + 1;
    for (const k of hit) {
      const n = b[k];
      if (!s.runes.includes(n)) s.runes.push(n);
      if (s.runes.length === 3) {
        s.runes = [];
        s.level = Math.min(3, s.level + 1);
      }
    }
    const gain = hit.length - 2 + (combo - 1) + s.level - 1;
    s.fuel += gain;
    s.log.push({ b, hit, gain });
    s.a = b.slice();
    for (let x = 0; x < W; x++) {
      const keep = [];
      for (let y = H - 1; y >= 0; y--) {
        let k = y * W + x;
        if (!hit.includes(k)) keep.push(b[k]);
      }
      for (let y = H - 1; y >= 0; y--) s.a[y * W + x] = keep.length ? keep.shift() : next(s);
    }
    b = s.a;
    hit = groups(b);
  }
  if (!legal(s.a).length) fill(s);
  if (s.fuel >= s.target) s.phase = "won";
  return true;
}
export function tick(s, dt) {
  if (s.phase !== "run" || !(dt > 0) || !Number.isFinite(dt)) return;
  s.time = Math.max(0, s.time - dt);
  if (!s.time) s.phase = "lost";
}
export function assist(s) {
  if (!["run", "plan"].includes(s.phase) || s.fuel >= s.target - 1) return false;
  s.fuel++;
  return true;
}
