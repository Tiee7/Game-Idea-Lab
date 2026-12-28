export const names = ["零号闸", "装卸舱", "海床井", "动压站", "回声井", "缆线沟", "灰鲸号", "永眠舱"];
export function near(k) {
  return [k - 4, k + 4, k % 4 ? k - 1 : -1, k % 4 === 3 ? -1 : k + 1].filter((x) => x >= 0 && x < 12);
}
export function start(i = 0) {
  const traps = [
    [1, 6, 8],
    [4, 2, 11],
    [1, 7, 9, 10],
    [4, 5, 7, 9],
    [2, 4, 6, 8],
    [1, 3, 5, 8, 11],
    [2, 5, 6, 9, 11],
    [1, 3, 4, 7, 9, 10],
  ][i];
  return {
    i,
    traps,
    seen: [0],
    hp: 3,
    steps: 14,
    delay: 65 - 3 * i,
    progress: 0,
    state: "plan",
    marked: false,
    returns: 0,
    parries: 0,
    signal: [],
    note: "从 01 号舱出发，检查相邻舱门",
  };
}
export const can = (s, k) =>
  Number.isInteger(k) &&
  k >= 0 &&
  k < 12 &&
  ["plan", "run"].includes(s.state) &&
  !s.seen.includes(k) &&
  near(k).some((j) => s.seen.includes(j));
export const count = (s, k) => near(k).filter((n) => s.traps.includes(n)).length;
export const inBand = (s) => s.state === "attack" && s.progress >= 0.66 && s.progress <= 0.88;
function decide(s) {
  s.state = s.hp <= 0 ? "lost" : s.seen.length === 12 ? "won" : s.steps <= 0 || s.delay <= 0 ? "lost" : "run";
}
export function enter(s, k) {
  if (!can(s, k) || s.steps < (s.marked ? 2 : 1)) return false;
  s.steps -= s.marked ? 2 : 1;
  s.seen.push(k);
  s.state = "run";
  const danger = s.traps.includes(k);
  if (s.marked) {
    s.marked = false;
    if (danger) s.note = "已封死寄生通道";
    else {
      s.note = "误封 · 舱压受损";
      s.hp--;
    }
  } else if (danger) {
    s.state = "attack";
    s.progress = 0;
    s.note = "有东西在靠近 · 准备反震";
    return true;
  } else s.note = count(s, k) + " 条相邻通道检测到寄生";
  if (!danger && ++s.returns % 3 === 0) {
    s.steps++;
    s.note += " · 步数 +1";
  }
  decide(s);
  return true;
}
export function parry(s) {
  if (s.state !== "attack") return false;
  const good = inBand(s);
  if (good) {
    s.parries++;
    s.note = "反震成功 · 信号已切断";
  } else {
    s.hp--;
    s.note = "外壳开裂 · 耐压 −1";
  }
  decide(s);
  return good;
}
export function tick(s, dt) {
  if (!(dt > 0 && Number.isFinite(dt))) return;
  if (s.state === "run") {
    s.delay = Math.max(0, s.delay - dt);
    decide(s);
  } else if (s.state === "attack") {
    s.progress += dt / (2.05 - s.i * 0.095);
    if (s.progress >= 1) parry(s);
  }
}
export function sonar(s) {
  if (s.signal.length >= 3 || !["plan", "run"].includes(s.state)) return false;
  const k = s.traps.find((k) => !s.seen.includes(k) && !s.signal.includes(k));
  if (k === undefined) return false;
  s.signal.push(k);
  s.note = "同伴定位 " + (k + 1) + " 号寄生舱";
  return true;
}
