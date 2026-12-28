// Each column is one length of rail, rows from north to south.
export const levels = [
  ["桥头", 2.5, 3, 4, ["1+2", "12#", "2#1", "11+", "GGG"]],
  ["石窟", 2.2, 3, 6, ["12#", "2#1", "#12", "++1", "2#1", "G#G"]],
  ["回风", 2.05, 3, 7, ["21#", "#1+", "2##", "#21", "1#2", "+11", "#GG"]],
  ["月台", 1.9, 2, 8, ["1#2", "2#+", "#12", "1#1", "##2", "11+", "GG#"]],
  ["北境", 1.75, 2, 10, ["2+1", "1#2", "2##", "#21", "+1#", "##2", "2#1", "1#+", "#G#"]],
].map(([name, time, hull, need, columns]) => ({ name, time, hull, need, columns }));
export const titles = { 1: "单煤", 2: "双煤", "+": "修甲", "#": "断轨", G: "城门" };
export const tick = 1 / 120;
export function start(level = 0) {
  const { columns, hull } = levels[level];
  const s = {
    level,
    hp: hull,
    phase: "ready",
    train: 1,
    row: 1,
    columns: columns.slice(),
    fuel: 0,
    offset: 0,
    shift: 0,
    beat: 0,
    result: "",
    defenses: 0,
    elapsed: 0,
    accumulator: 0,
  };
  auto(s);
  return s;
}
const nextColumn = (s) => s.columns[s.offset];
export function rotated(str, n) {
  const turns = ((n % 3) + 3) % 3;
  return str.slice(3 - turns) + str.slice(0, 3 - turns);
}
export function allowed(s, row, turn = 0) {
  if (
    s.offset >= s.columns.length ||
    ![0, 1, 2].includes(row) ||
    Math.abs(row - s.train) > 1 ||
    Math.abs(turn) > 1
  )
    return false;
  if (turn && (s.fuel < 1 || s.shift)) return false;
  const tile = rotated(nextColumn(s), turn)[row];
  return tile !== "#" && (tile !== "G" || s.fuel - Math.abs(turn) >= levels[s.level].need);
}
export function options(s) {
  return [-1, 0, 1].flatMap((turn) =>
    [0, 1, 2].filter((row) => allowed(s, row, turn)).map((row) => ({ turn, row })),
  );
}
export function select(s, row) {
  if (!["ready", "attack", "rest"].includes(s.phase) || !allowed(s, row)) return false;
  s.row = row;
  return true;
}
function auto(s) {
  const moves = options(s);
  if (!moves.length) {
    s.phase = "lost";
    return;
  }
  s.row = moves.find((m) => !m.turn && m.row === s.train)?.row ?? moves.find((m) => !m.turn)?.row ?? -1;
}
export function shift(s, turn) {
  if (
    !["attack", "rest"].includes(s.phase) ||
    ![-1, 1].includes(turn) ||
    ![0, 1, 2].some((r) => allowed(s, r, turn))
  )
    return false;
  s.columns[s.offset] = rotated(nextColumn(s), turn);
  s.shift = turn;
  s.fuel--;
  auto(s);
  return true;
}
export function launch(s) {
  if (s.phase !== "ready") return false;
  s.phase = "attack";
  return true;
}
export function duration(s) {
  const base = levels[s.level].time;
  const modifier = [1, 0.91, 1.13, 1.04, 0.96, 1.1, 0.95];
  return base * modifier[s.offset % modifier.length];
}
export const progress = (s) => s.beat / duration(s);
export function windowState(s) {
  const fraction = progress(s);
  return s.phase !== "attack" ? "idle" : fraction < 0.68 ? "early" : fraction <= 0.91 ? "live" : "late";
}
export function parry(s) {
  if (s.phase !== "attack") return false;
  const window = windowState(s);
  s.result = window === "live" ? (allowed(s, s.row) ? "block" : "wall") : window;
  s.phase = "rest";
  s.beat = 0;
  if (s.result === "block") {
    s.train = s.row;
    const tile = nextColumn(s)[s.train];
    if (tile === "+") s.hp = Math.min(s.hp + 1, levels[s.level].hull);
    if ("12".includes(tile)) s.fuel += Number(tile);
    s.offset++;
    s.shift = 0;
    s.defenses++;
    if (tile === "G") {
      s.phase = "won";
      return true;
    }
    auto(s);
  } else {
    if (!--s.hp) s.phase = "lost";
  }
  return true;
}
export function advance(s, dt) {
  if (!Number.isFinite(dt) || dt < 0) return;
  s.accumulator += dt;
  while (s.accumulator >= tick) {
    s.accumulator -= tick;
    if (s.phase !== "attack" && s.phase !== "rest") {
      s.accumulator = 0;
      break;
    }
    s.elapsed += tick;
    s.beat += tick;
    if (s.phase === "attack" && progress(s) >= 1) parry(s);
    else if (s.phase === "rest" && s.beat >= 0.83) {
      s.phase = "attack";
      s.beat = 0;
    }
  }
}
