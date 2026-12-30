export const crops = ["麦穗", "苹果", "萝卜"];
export const modes = ["收割", "巡田", "改种"];
// Lowercase crops have ripened. Capital letters need two more dawns.
const charts = [
  ["东篱", 6, ["wwaaa", "wwwaa", "wwcaa", "cccca", "ccccc"], [0, 4, 20, 24]],
  ["雾田", 7, ["wwwaa", "wCAaa", "ccwwa", "cCwaa", "wwwaa"], [0, 1, 4, 20, 23, 24]],
  ["石堰", 7, ["aaaww", "aWWWw", "cCaac", "ccAcc", "ccaaa"], [0, 4, 9, 20, 21, 24]],
  ["涧口", 9, ["ccaaa", "ccaaw", "wWWWw", "wacCc", "aaccc"], [0, 1, 3, 4, 9, 15, 19, 20, 21, 23, 24]],
  [
    "霜降",
    10,
    ["wwACC", "awcCc", "accwa", "aAwwa", "cCaaw"],
    [0, 1, 3, 4, 5, 9, 15, 19, 20, 21, 23, 24],
  ],
];
export const levels = charts.map(([name, days, rows, fog]) => ({ name, days, rows, fog }));
export const coord = (i) => "ABCDE"[i % 5] + (Math.floor(i / 5) + 1);
const all = Array.from({ length: 25 }, (_, i) => i);
const squares = all.map((i) =>
  all.filter((j) => Math.max(Math.abs((j % 5) - (i % 5)), Math.abs(((j / 5) | 0) - ((i / 5) | 0))) <= 1),
);
const around = (i) => squares[i];
const contacts = all.map((i) => around(i).filter((j) => Math.abs(j - i) === 1 || Math.abs(j - i) === 5));
function near(i) {
  return contacts[i];
}
export function start(level = 0) {
  const board = levels[level],
    tiles = board.rows.join("");
  return {
    level,
    phase: "play",
    day: 0,
    stolen: [],
    used: false,
    tiles: all.map((i) => ({
      crop: "wac".indexOf(tiles[i].toLowerCase()),
      seen: !board.fog.includes(i),
      ready: tiles[i] === tiles[i].toLowerCase() ? 0 : 2,
    })),
  };
}
export const ripe = (s, i) => s.tiles[i].seen && s.tiles[i].crop >= 0 && s.tiles[i].ready <= s.day;
export const remaining = (s) => s.tiles.filter((t) => t.crop >= 0).length;
export function flock(s, i) {
  if (!ripe(s, i)) return [];
  const group = [i];
  for (const j of group) {
    for (const n of near(j))
      if (ripe(s, n) && s.tiles[n].crop === s.tiles[i].crop && !group.includes(n)) group.push(n);
  }
  return group;
}

// The raven looks for an exposed singleton before pecking at larger fields.
// Break ties with the day's wind direction, so planning never consumes RNG.
export function threat(s) {
  if (s.phase !== "play") return -1;
  const sizes = all.map(() => 0);
  for (const i of all) {
    if (sizes[i] || !ripe(s, i)) continue;
    const group = flock(s, i);
    for (const j of group) sizes[j] = group.length;
  }
  const wind = (s.day * 7 + 13 * s.level + 5) % 25;
  return (
    all
      .filter((i) => sizes[i])
      .sort((a, b) => sizes[a] - sizes[b] || ((a + wind) % 25) - ((b + wind) % 25))[0] ?? -1
  );
}
export function plan(s, mode, at, seed = 0) {
  if (s.phase !== "play" || !all.includes(at)) return null;
  const tile = s.tiles[at],
    bird = threat(s);
  let group = [],
    reveal = [];
  if (mode === 0) {
    group = flock(s, at);
    if (!group.length) return null;
    reveal = Array.from(new Set(group.flatMap(around))).filter((i) => !s.tiles[i].seen);
  } else if (mode === 1) {
    group = around(at);
    reveal = group.filter((i) => !s.tiles[i].seen);
    if (!reveal.length && !group.some((i) => s.tiles[i].ready > s.day && s.tiles[i].crop >= 0))
      return null;
  } else if (mode === 2) {
    if (s.used || !tile.seen || tile.crop < 0 || ![0, 1, 2].includes(seed) || tile.crop === seed)
      return null;
    group = [at];
    reveal = near(at).filter((i) => !s.tiles[i].seen);
  } else return null;
  return { mode, at, seed, group, reveal, loss: mode === 0 && !group.includes(bird) ? bird : -1 };
}
export function command(s, mode, at, seed = 0) {
  const action = plan(s, mode, at, seed);
  if (!action) return false;
  const { group, reveal, loss } = action;
  if (mode === 0) {
    for (const i of group) s.tiles[i].crop = -1;
    if (loss >= 0) {
      s.stolen.push(loss);
      s.tiles[loss].crop = -1;
      for (const j of near(loss)) s.tiles[j].seen = true;
    }
  } else if (mode === 1) {
    for (const i of group) s.tiles[i].ready = Math.min(s.tiles[i].ready, s.day + 1);
  } else {
    s.tiles[at].crop = seed;
    s.tiles[at].ready = s.day + 1;
    s.used = true;
  }
  for (const i of reveal) s.tiles[i].seen = true;
  s.day++;
  if (s.stolen.length >= 3) s.phase = "raided";
  else if (!remaining(s)) s.phase = "won";
  else if (s.day >= levels[s.level].days) s.phase = "expired";
  return true;
}
