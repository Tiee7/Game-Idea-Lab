export const courses = [
  {
    name: "海湾",
    keeper: 1.05,
    targets: [1, 0, 2],
    posts: [],
    mines: [
      [-3.8, 2.36],
      [3.8, 2.36],
    ],
    shots: 5,
  },
  {
    name: "长桥",
    keeper: 1.22,
    targets: [0, 2, 1],
    posts: [
      [-1.44, -0.32],
      [1.44, -0.32],
    ],
    mines: [
      [-2.76, 1.76],
      [2.76, 1.76],
    ],
    shots: 5,
  },
  {
    name: "狮城",
    keeper: 1.31,
    targets: [2, 1, 0, 1],
    posts: [[0, -0.45]],
    mines: [
      [-2.11, 2.43],
      [2.11, 2.43],
      [0, 0.9],
    ],
    shots: 6,
  },
  {
    name: "天穹",
    keeper: 1.47,
    targets: [1, 2, 0, 2, 1],
    posts: [
      [-1.71, -0.51],
      [0.74, -0.21],
    ],
    mines: [
      [-3, 1.65],
      [0.65, 2.68],
      [3.57, 1.91],
    ],
    shots: 6,
  },
  {
    name: "王冠",
    keeper: 1.61,
    targets: [0, 1, 2, 1, 0, 2],
    posts: [
      [-2.32, -0.36],
      [0, -0.39],
      [2.32, -0.36],
    ],
    mines: [
      [-4.24, 1.29],
      [-1.36, 2.25],
      [1.36, 2.25],
      [4.24, 1.29],
    ],
    shots: 7,
  },
];
export const goal = (index) => [(index - 1) * 3.69, -4.04];
export const target = (s) =>
  goal(courses[s.level].targets[Math.min(s.points, courses[s.level].targets.length - 1)]);
export const keeper = (s) => [4.46 * Math.cos(s.time * courses[s.level].keeper + s.level * 1.12), -1.94];
export const output = (s) => s.level * 2 + s.points + 1;
export function create(level = 0) {
  return {
    level,
    x: 0,
    z: 3.92,
    time: 0,
    status: "ready",
    shots: courses[level].shots,
    points: 0,
    feedback: "",
    ball: null,
  };
}
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
// First segment / disc intersection. The preview and launched orb share the same collision routine.
export function contact(a, b, c, radius) {
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    x = a[0] - c[0],
    z = a[1] - c[1];
  const D = dx * dx + dz * dz;
  const k = x * dx + z * dz,
    r = x * x + z * z - radius * radius;
  if (r <= 0) return 0;
  const disc = k * k - D * r;
  if (!D || disc < 0) return null;
  const f = (-k - Math.sqrt(disc)) / D;
  return f >= 0 && f <= 1 ? f : null;
}
export function sight(s) {
  const from = [s.x, s.z],
    to = target(s);
  let ratio = 1,
    reason = "score";
  const obstacles = [
    ...courses[s.level].posts.map((p) => [p, 0.573, "post"]),
    [keeper(s), 1.05, "keeper"],
  ];
  for (const [point, r, cause] of obstacles) {
    const hit = contact(from, to, point, r);
    if (hit !== null && hit < ratio) {
      ratio = hit;
      reason = cause;
    }
  }
  return { x: s.x + ratio * (to[0] - s.x), z: s.z + ratio * (to[1] - s.z), reason };
}
export function start(s) {
  if (s.status === "ready") s.status = "play";
}
export function pause(s) {
  if (s.status === "play") s.status = "paused";
  else if (s.status === "paused") s.status = "play";
}
export function fire(s) {
  start(s);
  if (s.status !== "play" || s.ball || !s.shots) return false;
  const aim = sight(s);
  s.shots--;
  s.feedback = "";
  s.ball = { ...aim, progress: 0, duration: 0.22 + Math.hypot(aim.x - s.x, aim.z - s.z) / 17 };
  return true;
}
export function step(s, dt, point) {
  if (s.status !== "play" || !Number.isFinite(dt) || dt <= 0) return;
  if (s.ball) {
    s.ball.progress += dt / s.ball.duration;
    if (s.ball.progress >= 1) {
      s.feedback = s.ball.reason;
      if (s.feedback === "score") s.points++;
      s.ball = null;
      if (s.points === courses[s.level].targets.length) s.status = "won";
      else if (!s.shots) s.status = "lost";
    }
    return;
  }
  s.time += dt;
  if (!point || !point.every(Number.isFinite)) return;
  const dx = clamp(point[0], -5.26, 5.26) - s.x,
    dz = clamp(point[1], 0.58, 4.31) - s.z;
  const step = Math.min(1, (dt * (6 + 0.25 * output(s))) / (Math.hypot(dx, dz) || 1));
  const dest = [s.x + dx * step, s.z + dz * step];
  for (const mine of courses[s.level].mines) {
    if (contact([s.x, s.z], dest, mine, 0.691) !== null) {
      s.feedback = "mine";
      s.status = "lost";
      return;
    }
  }
  [s.x, s.z] = dest;
}
