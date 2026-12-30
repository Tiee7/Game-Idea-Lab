export const stages = [
  ["冲床", 78, 5, 4],
  ["磨坊", 88, 5, 4],
  ["冷库", 100, 5, 4],
  ["焊塔", 108, 5, 3],
  ["转炉", 118, 5, 3],
  ["心轴", 132, 4, 3],
];
const phrases = [
  [0, 1, 2, 3],
  [3, 1, 0, 2],
  [2, 0, 3, 1],
  [1, 3, 2, 0],
  [1, 2, 0, 3],
  [3, 0, 2, 1],
  [2, 3, 1, 0],
  [0, 3, 1, 2],
  [1, 0, 3, 2],
  [2, 1, 0, 3],
  [3, 2, 0, 1],
  [0, 2, 1, 3],
];
export const sum = (s) => s.stacks.reduce((a, v) => a + v, 0);
export const windowMs = (s) => Math.round(179 - 10 * s.i);
export function start(i = 0) {
  const [title, bpm, max, hp] = stages[i];
  const s = {
    i,
    title,
    hp,
    max,
    bpm,
    period: 60000 / bpm,
    stacks: [0, 0, 0, 0],
    bar: 0,
    chain: 0,
    perfect: 0,
    cool: 0,
    shield: false,
  };
  prepare(s);
  return s;
}
function prepare(s) {
  const group = phrases[(s.bar * 5 + s.i * 7) % phrases.length];
  s.notes = group.map((lane, j) => ({
    lane,
    at: (4 + j + (s.i > 1 && j === 2 ? 0.5 : 0)) * s.period,
    strong: j === (s.bar + 2 + s.i) % 4,
  }));
  s.phase = "plan";
  s.time = 0;
  s.index = 0;
  s.flash = null;
}
export function push(s, d) {
  if (s.phase !== "plan" || Math.abs(d) !== 1) return;
  if (d > 0) s.stacks.unshift(s.stacks.pop());
  else s.stacks.push(s.stacks.shift());
}
export function shield(s) {
  if (s.phase !== "plan" || s.cool < 2) return;
  s.shield = !s.shield;
}
export function play(s) {
  if (s.phase !== "plan") return;
  if (s.shield) s.cool -= 2;
  s.phase = "play";
}
function settle(s, grade) {
  const n = s.notes[s.index++];
  n.grade = grade;
  if (grade === "miss") {
    s.chain = 0;
    if (s.shield) {
      s.shield = false;
      n.grade = "block";
    } else s.hp -= n.strong ? 2 : 1;
  } else {
    s.chain++;
    s.stacks[n.lane] = Math.min(4, s.stacks[n.lane] + (n.strong ? 2 : 1));
    if (grade === "perfect") {
      s.perfect++;
      s.cool = Math.min(4, s.cool + 1);
    }
  }
  s.flash = { ...n, time: s.time };
  if (sum(s) === 16) s.phase = "won";
  else if (s.hp <= 0) {
    s.hp = 0;
    s.phase = "lost";
  } else if (s.index === s.notes.length) s.phase = "tail";
}
export function step(s, dt) {
  if (!["play", "tail"].includes(s.phase) || !(dt >= 0) || !Number.isFinite(dt)) return;
  s.time += dt;
  while (s.phase === "play" && s.time > s.notes[s.index].at + windowMs(s)) settle(s, "miss");
  if (s.phase === "tail" && s.time >= s.period * 8) {
    if (s.bar + 1 >= s.max) s.phase = "lost";
    else {
      s.bar++;
      prepare(s);
    }
  }
}
export function strike(s, lane) {
  if (s.phase !== "play" || !Number.isInteger(lane) || lane < 0 || lane > 3) return;
  const n = s.notes[s.index],
    dt = s.time - n.at;
  if (dt < -windowMs(s)) return;
  settle(s, lane === n.lane ? (Math.abs(dt) <= 66 ? "perfect" : "hit") : "miss");
}
