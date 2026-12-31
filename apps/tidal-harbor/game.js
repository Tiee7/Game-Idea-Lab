// Pure deterministic rules module — no DOM, timers, or global randomness.
export const MAX_STEPS = 5;

export function create() {
  return { score: 0, energy: 2, steps: 0, over: false, won: false, message: "选择稳妥推进或冒险搏分。" };
}

export function step(state, action) {
  if (state.over || state.won) return state;
  if (action !== "safe" && action !== "risk") {
    throw new Error(`Invalid action: ${action}`);
  }
  const next = { ...state, steps: state.steps + 1 };
  if (action === "safe") {
    next.score += 10;
    next.energy = Math.min(3, next.energy + 1);
    next.message = "稳妥拿下 +10 分，恢复 1 点余量。";
  } else if (next.energy > 0) {
    next.score += 30;
    next.energy -= 1;
    next.message = "冒险成功 +30 分，消耗 1 点余量。";
  } else {
    next.over = true;
    next.message = "余量耗尽，冒险失败。可重开换一条策略。";
    return next;
  }
  if (next.steps >= MAX_STEPS) {
    next.won = true;
    next.message = `完成 ${MAX_STEPS} 回合，最终得分 ${next.score}。`;
  }
  return next;
}
