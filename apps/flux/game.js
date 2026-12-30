// Witness paths are used only for layout construction and optional route advice.
// The validator accepts any non-intersecting, fully covering solution.
export const layouts = [
  [
    [12, 8, 9, 10, 6, 5],
    [4, 0, 1, 2, 3],
    [7, 11, 15, 14, 13],
  ],
  [
    [22, 21, 20, 15, 10, 5, 0],
    [1, 2, 7, 6, 11, 12],
    [13, 8, 3, 4, 9, 14, 19],
    [24, 23, 18, 17, 16],
  ],
  [
    [3, 2, 1, 0, 6, 12, 13, 7],
    [8, 9, 10, 4, 5, 11],
    [17, 23, 29, 35, 34, 28, 27, 21, 22],
    [16, 15, 14, 20, 26, 25, 19],
    [18, 24, 30, 31, 32, 33],
  ],
];
export const zones = ["起动井", "高压舱", "聚变核心"];
export const colors = ["#55f5fc", "#ffb35f", "#da92ff", "#a2fe75", "#ff8da4"];
export const labels = ["A", "B", "C", "D", "E"];
export const gear = [
  ["超频线圈", "每次拦截多 0.55 秒"],
  ["绝缘装甲", "吸收一次碰撞"],
  ["备用电容", "立即补 3 步"],
  ["扩束镜", "射击范围扩大 40%"],
  ["自律炮组", "自动拦截下两架无人机"],
];
function roll(state) {
  return (Math.imul(state, 1664525) + 1013904223) >>> 0;
}
export function path(zone, seed) {
  const n = 4 + zone;
  return layouts[zone].map((line) =>
    line.map((id) => {
      let x = id % n,
        y = Math.floor(id / n);
      if (seed % 8 >= 4) x = n - 1 - x;
      for (let j = 0; j < seed % 4; j++) [x, y] = [n - 1 - y, x];
      return y * n + x;
    }),
  );
}
export function begin(zone = 0, seed = 0) {
  const n = zone + 4,
    solution = path(zone, seed);
  const budget = n * n - solution.length + 4;
  return {
    zone,
    seed,
    n,
    terminals: solution.map((q) => [q[0], q.at(-1)]),
    wires: [[solution[0][0]]],
    budget,
    phase: "drive",
    turn: 0,
    gear: [0, 0, 0, 0, 0],
    kills: 0,
    queue: [],
    message: "沿亮起的邻格行驶。红色准星处有无人机，进入后立即射击。",
  };
}
export function coverage(s) {
  return s.wires.flat().length;
}
export function position(s) {
  return s.wires.at(-1).at(-1);
}
export function adjacent(n, a, b) {
  return Math.abs((a % n) - (b % n)) + Math.abs(Math.floor(a / n) - Math.floor(b / n)) === 1;
}
export function legal(s) {
  if (s.phase !== "drive") return [];
  const current = s.wires.length - 1,
    goal = s.terminals[current][1];
  const busy = new Set([...s.wires.flat(), ...s.terminals.flat().filter((t) => t !== goal)]);
  return Array.from({ length: s.n * s.n }, (_, k) => k).filter(
    (k) => !busy.has(k) && adjacent(s.n, position(s), k),
  );
}
export function traps(s) {
  // The sentry advances after a player step, never during route planning.
  if ((s.turn + s.zone) % 3 === 2) return [];
  const free = legal(s);
  if (!free.length) return [];
  const i = roll(s.seed + s.turn * 191 + s.zone * 357) % free.length;
  return s.zone > 0 && s.turn % 4 === 1 ? free : [free[i]];
}
export function defenseTime(s) {
  return 1.87 - s.zone * 0.23 + Math.min(2, s.gear[0]) * 0.55;
}
function stop(s, why) {
  s.phase = "lost";
  s.message = why;
}
function canProceed(s) {
  if (s.budget <= 0) stop(s, "步数耗尽。撤回一步，或更换线路。");
  else if (!legal(s).length) stop(s, "前方无路。撤回并重新布线。");
}
function offer(s) {
  let v = roll((s.seed + 28) * 947 + s.turn * 971 + s.zone);
  const pool = gear.map((_, i) => i).filter((i) => !([0, 3].includes(i) && s.gear[i] >= 2));
  s.queue = [];
  while (s.queue.length < 3) {
    v = roll(v);
    s.queue.push(pool.splice(v % pool.length, 1)[0]);
  }
}
function settle(s) {
  s.phase = "drive";
  delete s.timer;
  const id = s.wires.length - 1;
  if (position(s) === s.terminals[id][1]) {
    if (id === s.terminals.length - 1) {
      if (coverage(s) === s.n * s.n) {
        s.phase = "clear";
        s.message = "全舱通电，所有端口匹配完成。";
      } else stop(s, "端口已连通，却有遗漏的格子。撤回到岔路重新布线。");
      return;
    }
    if (s.budget <= 0) {
      stop(s, "电量耗尽。");
      return;
    }
    s.phase = "draft";
    offer(s);
    s.message = labels[id] + " 线已通电，选择机车改装。";
  } else canProceed(s);
}
export function drive(s, k) {
  if (!legal(s).includes(k)) return false;
  const danger = traps(s).includes(k);
  s.wires.at(-1).push(k);
  s.budget--;
  s.turn++;
  if (danger && !s.gear[4]) {
    s.phase = "attack";
    s.timer = 0;
    s.message = "敌方回合，点红色无人机或按空格开火！";
  } else {
    if (danger) {
      s.gear[4]--;
      s.kills++;
      s.message = "自律炮组截获无人机。";
    } else s.message = "电缆已铺设，无人机重新部署。";
    settle(s);
  }
  return true;
}
export function fire(s) {
  if (s.phase !== "attack") return false;
  s.kills++;
  s.message = "已击落来袭无人机。";
  settle(s);
  return true;
}
export function tick(s, dt) {
  if (s.phase !== "attack" || !Number.isFinite(dt) || dt <= 0) return;
  s.timer += dt;
  if (s.timer >= defenseTime(s)) {
    if (s.gear[1]) {
      s.gear[1]--;
      s.message = "装甲挡下一次碰撞。";
    } else {
      s.budget = Math.max(0, s.budget - 2);
      s.message = "发生碰撞，损失 2 步。";
    }
    settle(s);
  }
}
export function select(s, i) {
  if (s.phase !== "draft" || !s.queue.includes(i)) return false;
  s.gear[i] += i === 4 ? 2 : 1;
  if (i === 2) s.budget += 3;
  s.wires.push([s.terminals[s.wires.length][0]]);
  s.phase = "drive";
  s.queue = [];
  s.message = gear[i][0] + "已安装。接通 " + labels[s.wires.length - 1] + " 号端口。";
  canProceed(s);
  return true;
}
export function suggest(s) {
  if (s.phase !== "drive") return null;
  const route = path(s.zone, s.seed);
  for (let i = 0; i < s.wires.length; i++) {
    if (s.wires[i].some((q, j) => route[i][j] !== q)) return null;
  }
  return route[s.wires.length - 1][s.wires.at(-1).length];
}
export function snapshot(s) {
  const save = structuredClone(s);
  if (save.phase === "attack") save.timer = 0;
  return save;
}
export function restore(raw) {
  if (
    !raw ||
    !Number.isInteger(raw.zone) ||
    !layouts[raw.zone] ||
    !Number.isInteger(raw.seed) ||
    raw.seed < 0 ||
    raw.seed > 9999
  )
    return null;
  const base = begin(raw.zone, raw.seed);
  if (
    !["drive", "attack", "clear", "draft", "lost"].includes(raw.phase) ||
    raw.n !== base.n ||
    !Number.isInteger(raw.budget) ||
    raw.budget < 0 ||
    raw.budget > 60
  )
    return null;
  if (
    !Array.isArray(raw.wires) ||
    !raw.wires.length ||
    raw.wires.length > base.terminals.length ||
    !Array.isArray(raw.gear) ||
    raw.gear.length !== gear.length ||
    raw.gear.some((v) => !Number.isInteger(v) || v < 0 || v > 10)
  )
    return null;
  if (
    !Array.isArray(raw.queue) ||
    raw.queue.some((i) => !Number.isInteger(i) || !gear[i]) ||
    (raw.phase === "draft" && raw.queue.length !== 3)
  )
    return null;
  let valid = true;
  const used = new Set();
  raw.wires.forEach((q, i) => {
    if (!Array.isArray(q) || q[0] !== base.terminals[i][0]) {
      valid = false;
      return;
    }
    q.forEach((v, j) => {
      if (
        !Number.isInteger(v) ||
        v < 0 ||
        v >= raw.n * raw.n ||
        used.has(v) ||
        (j && !adjacent(raw.n, q[j - 1], v))
      )
        valid = false;
      used.add(v);
    });
    if (i < raw.wires.length - 1 && q.at(-1) !== base.terminals[i][1]) valid = false;
  });
  if (!valid || !Number.isInteger(raw.turn) || raw.turn !== used.size - raw.wires.length) return null;
  return snapshot({ ...raw, terminals: base.terminals });
}
