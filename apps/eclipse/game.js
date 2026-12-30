// One deterministic simulation drives the dotted aiming guide and the flight.
// Distances are in 960×640 board units; the ship is a point with a 6-unit hull.
export const width = 960,
  height = 640;
export const ports = [
  [88, 398],
  [872, 398],
];
export const minAngle = -18,
  maxAngle = 60;
export const pilots = ["白鹤", "玄鸦"];
const speed = 318,
  dt = 1 / 120;
export const radius = (count) => Math.min(46, 24 + count * 4);
export const levels = [
  {
    name: "初弦",
    turns: 3,
    pitch: [35, 10],
    moons: [[480, 282, 80]],
    eyes: [],
    stars: [
      [277, 274],
      [650, 186],
      [568, 446],
      [255, 357],
    ],
  },
  {
    name: "星眼",
    turns: 3,
    pitch: [35, 12],
    moons: [[513, 283, 82]],
    eyes: [[385, 78, 573]],
    stars: [
      [268, 277],
      [628, 151],
      [694, 423],
      [314, 372],
      [150, 310],
    ],
  },
  {
    name: "潮汐",
    turns: 4,
    pitch: [-6, 7],
    moons: [
      [367, 243, 55],
      [643, 318, 50],
    ],
    eyes: [[606, 72, 746]],
    stars: [
      [191, 379],
      [450, 293],
      [761, 108],
      [638, 422],
      [212, 170],
      [850, 240],
    ],
  },
  {
    name: "双蚀",
    turns: 4,
    pitch: [14, 20],
    moons: [
      [335, 306, 55],
      [632, 225, 57],
    ],
    eyes: [
      [232, 82, 516],
      [729, 92, 538],
    ],
    stars: [
      [220, 415],
      [572, 360],
      [833, 123],
      [691, 365],
      [332, 100],
      [235, 230],
      [496, 147],
    ],
  },
  {
    name: "归墟",
    turns: 5,
    pitch: [54, 47],
    moons: [
      [278, 268, 44],
      [480, 364, 61],
      [681, 268, 44],
    ],
    eyes: [
      [391, 67, 531],
      [572, 67, 429],
    ],
    stars: [
      [357, 451],
      [695, 344],
      [766, 244],
      [583, 171],
      [855, 154],
      [569, 439],
      [238, 206],
      [389, 155],
      [797, 383],
    ],
  },
];

export function begin(level = 0) {
  return { level, round: 0, stars: [], charge: 1, state: "aim" };
}

// Ray on a finite segment. The same clipped endpoint is used for drawing and hits.
export function beams(board) {
  return board.eyes.map(([x, y, tx]) => {
    const vx = tx - x,
      vy = 527 - y;
    const length = Math.hypot(vx, vy),
      nx = vx / length,
      ny = vy / length;
    let distance = length;
    for (const [cx, cy, radius] of board.moons) {
      const dx = cx - x,
        dy = cy - y,
        along = dx * nx + dy * ny;
      const side = dx * ny - dy * nx;
      if (along > 0 && Math.abs(side) < radius)
        distance = Math.min(distance, along - Math.sqrt(radius * radius - side * side));
    }
    return { x, y, nx, ny, distance };
  });
}

function catches(ray, x, y) {
  const dx = x - ray.x,
    dy = y - ray.y;
  const along = dx * ray.nx + dy * ray.ny;
  if (along < 0 || along > ray.distance) return false;
  return Math.abs(dx * ray.ny - dy * ray.nx) < 8;
}

export function project(run, pitch, dodge = false) {
  if (run.state !== "aim") return null;
  const board = levels[run.level],
    hazards = beams(board),
    pilot = run.round % 2;
  const angle = (Math.max(minAngle, Math.min(maxAngle, pitch)) * Math.PI) / 180;
  let [x, y] = ports[pilot],
    vx = Math.cos(angle) * speed * (pilot ? -1 : 1),
    vy = -Math.sin(angle) * speed;
  const points = [{ x, y }],
    hits = [],
    stars = new Set(run.stars);
  let spent = null,
    end = "return";
  for (let i = 1; i <= 5 / dt; i++) {
    for (const [mx, my, r] of board.moons) {
      const dx = mx - x,
        dy = my - y;
      const force = (r * 70000) / (dx * dx + dy * dy + 900) ** 1.5;
      vx += force * dx * dt;
      vy += force * dy * dt;
    }
    x += vx * dt;
    y += vy * dt;
    if (x < 8 || y < 10 || x > 952 || y > 527) break;
    points.push({ x, y });
    if (board.moons.some(([mx, my, r]) => Math.hypot(x - mx, y - my) < r + 6)) {
      end = "moon";
      break;
    }
    if (hazards.some((ray) => catches(ray, x, y)) && (spent == null || i - spent > 36)) {
      if (dodge && run.charge && spent == null) spent = i;
      else {
        end = "caught";
        break;
      }
    }
    board.stars.forEach(([tx, ty], index) => {
      if (!stars.has(index) && Math.hypot(tx - x, ty - y) <= radius(stars.size)) {
        stars.add(index);
        hits.push({ index, frame: i });
      }
    });
    if (board.stars.length && stars.size === board.stars.length) {
      end = "lit";
      break;
    }
  }
  return { points, hits, spent, end };
}

export function resolve(run, flight) {
  if (run.state !== "aim" || !flight) return run;
  const round = run.round + 1;
  const board = levels[run.level];
  const stars = run.stars.concat(flight.hits.map((h) => h.index));
  return {
    level: run.level,
    round,
    stars,
    charge: run.charge - Number(flight.spent !== null),
    state: stars.length === board.stars.length ? "won" : round === board.turns ? "lost" : "aim",
  };
}
