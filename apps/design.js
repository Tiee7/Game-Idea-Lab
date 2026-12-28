export const sections = {
  core: "核心玩法",
  loop: "游戏循环",
  rules: "规则",
  resources: "资源",
  outcome: "胜负",
  input: "交互",
  scope: "技术范围",
  risks: "风险",
};
export function draft(idea, values, label, index) {
  const get = (key, fallback) => (values[key] ? label(values[key]) : fallback);
  const action = get("action", "选择目标");
  return {
    id: "gdd." + idea.id.slice(5),
    schema_version: 1,
    version: 1,
    idea_id: idea.id,
    idea_version: idea.version,
    title: idea.title,
    core: `扮演${get("role", "行动者")}，在${get("scene", "单屏场景")}通过${action}尝试${get("goal", "达成任务")}。`,
    loop: `观察 → ${action} → 结算${get("mechanism", "状态")} → 显示${get("growth", "进展")} → 再选择。`,
    rules:
      [values.mechanism, values.constraint]
        .filter(Boolean)
        .map((g) => index[g]?.description ?? label(g))
        .join("。") || "待定义行动限制",
    resources: `追踪${get("constraint", "操作次数")}与${get("growth", "完成进度")}。待明确初值、消耗和上限。`,
    outcome: `优先检查${get("goal", "成功条件")}，再检查${get("failure", "失败条件")}。`,
    input: `${get("interaction", "单人")} · ${action}；提供操作反馈与重置。`,
    scope: "单屏网页实验。先实现一轮可重复的核心规则。",
    risks:
      "待验证：" +
      (idea.evaluation?.reasons[0] ?? "玩家能否解释选择与结果的关系？"),
    acceptance: ["完成一轮胜利路径", "触发失败并重置"],
    prototype: null,
  };
}
