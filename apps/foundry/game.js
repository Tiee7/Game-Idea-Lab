// S = maglev truck, O = ore, B = receiving belt, # = bumper, X = slag.
// The sentinel's beam cycles along a single marked row. Stops are insulated.
export const yards = [
  { title: "炉前线", row: 1, open: 2.85, period: 4.16, layout: ["O..B.", ".#..O", "..#..", "S.O.B"] },
  {
    title: "重载线",
    row: 2,
    open: 2.52,
    period: 3.94,
    layout: ["BO.#..", ".....B", "O.#X.#", ".O.O..", "S....B"],
  },
  {
    title: "铸心线",
    row: 3,
    open: 2.17,
    period: 3.81,
    layout: ["..OB.X.", "..O...X", "#...#.#", ".OO....", "SB.#O.B"],
  },
];
export const commands = { west: [-1, 0], east: [1, 0], north: [0, -1], south: [0, 1] };
export const capacity = 2;
export const cellTime = 0.152;
export function begin(level = 0) {
  const config = yards[level],
    ore = [],
    belts = [];
  let x, y;
  for (let row = 0; row < config.layout.length; row++)
    for (let col = 0; col < config.layout[row].length; col++) {
      const glyph = config.layout[row][col];
      if (glyph === "S") {
        x = col;
        y = row;
      }
      if (glyph === "O") ore.push({ x: col, y: row });
      if (glyph === "B") belts.push({ x: col, y: row });
    }
  return {
    level,
    x,
    y,
    ore,
    belts,
    total: ore.length,
    load: 0,
    done: 0,
    inbound: [],
    queue: 0,
    work: 0,
    direction: "east",
    course: [],
    fraction: 0,
    status: "ready",
    turns: 0,
    clock: 0,
    flash: 0,
    feedback: "",
  };
}
export const windowLeft = (s) => {
  const yard = yards[s.level],
    phase = s.clock % yard.period;
  return phase < yard.open ? yard.open - phase : phase - yard.period;
};
export const isHot = (s) => windowLeft(s) < 0;
export const hazard = (s) => s.y === yards[s.level].row;
export function path(s, direction) {
  const map = yards[s.level].layout,
    delta = commands[direction];
  const course = [];
  if (!delta) return course;
  let x = s.x,
    y = s.y;
  for (;;) {
    x += delta[0];
    y += delta[1];
    const cell = map[y]?.[x];
    if (!cell || cell === "#") break;
    course.push({ x, y });
    if (cell === "X") break;
  }
  return course;
}
export function drive(s, direction) {
  if (!["ready", "active"].includes(s.status) || s.course.length || (!s.ore.length && !s.load))
    return false;
  const route = path(s, direction);
  if (!route.length) return false;
  s.status = "active";
  s.course = route;
  s.direction = direction;
  s.turns++;
  s.feedback = "";
  s.flash = 0;
  return true;
}
export function pause(s) {
  if (s.status === "active") s.status = "paused";
  else if (s.status === "paused") s.status = "active";
}
function event(s, text) {
  s.feedback = text;
  s.flash = 0.86;
}
function lose(s, text) {
  s.status = "lost";
  s.feedback = text;
  s.course = [];
  s.fraction = 0;
}
export function arrive(s) {
  const map = yards[s.level].layout,
    ore = s.ore.findIndex((o) => o.x === s.x && o.y === s.y);
  if (map[s.y][s.x] === "X") {
    lose(s, "slag");
    return;
  }
  if (ore >= 0) {
    if (s.load < capacity) {
      s.load++;
      s.ore.splice(ore, 1);
      event(s, "picked");
    } else event(s, "full");
  }
  if (s.load && map[s.y][s.x] === "B") {
    for (let n = 0; n < s.load; n++) s.inbound.push({ x: s.x, y: s.y, age: -n * 0.22 });
    s.load = 0;
    event(s, "deliver");
  }
}
export function production(s, dt) {
  for (let i = s.inbound.length - 1; i >= 0; i--) {
    const packet = s.inbound[i];
    packet.age += dt;
    if (packet.age >= 0.83) {
      s.inbound.splice(i, 1);
      s.queue++;
    }
  }
  if (s.work > 0) {
    s.work = Math.max(0, s.work - dt);
    if (!s.work) {
      s.done++;
      if (s.done === s.total) {
        s.status = s.level + 1 === yards.length ? "won" : "clear";
        s.feedback = "clear";
      }
    }
  }
  if (!s.work && s.queue > 0) {
    s.queue--;
    s.work = 0.66;
  }
}
export function step(s, seconds) {
  if (!Number.isFinite(seconds)) return;
  while (seconds > 1e-7 && s.status === "active") {
    const dt = Math.min(1 / 120, seconds);
    seconds -= dt;
    s.clock += dt;
    s.flash = Math.max(0, s.flash - dt);
    const next = s.course[0];
    if (next) {
      s.fraction += dt / cellTime;
      const row = s.y + (next.y - s.y) * Math.min(1, s.fraction);
      if (Math.abs(row - yards[s.level].row) < 0.328 && isHot(s)) {
        if (s.fraction >= 0.5) {
          s.x = next.x;
          s.y = next.y;
        }
        lose(s, "beam");
        return;
      }
      if (s.fraction >= 1 - 1e-9) {
        s.x = next.x;
        s.y = next.y;
        s.fraction = Math.max(0, s.fraction - 1);
        s.course.shift();
        if (!s.course.length) s.fraction = 0;
        arrive(s);
        if (s.status === "lost") return;
      }
    }
    production(s, dt);
  }
}
