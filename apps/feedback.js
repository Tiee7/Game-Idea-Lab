import { average } from "./engine.js";
export const metrics = [
  "趣味性",
  "创新性",
  "融合度",
  "可行性",
  "传播潜力",
  "扩展潜力",
];
export const defaults = [25, 25, 20, 15, 10, 5];
export const weightKey = "gil-comparison-v1";

export function record({
  consent,
  design,
  idea,
  scores,
  proposal,
  path,
  outcome,
  id,
}) {
  if (consent !== true) throw Error("未授权保存");
  if (
    design.idea_id !== idea.id ||
    design.idea_version !== idea.version ||
    idea.evaluation?.author !== "ai"
  )
    throw Error("缺少对应版本预测");
  if (!["won", "lost"].includes(outcome) || !path.length)
    throw Error("需要终局");
  if (
    !proposal.text.trim() ||
    !["gene", "case", "relation", "rule"].includes(proposal.kind)
  )
    throw Error("请填写建议");
  const refs =
    proposal.kind === "case"
      ? idea.evaluation.evidence.filter((x) => x.startsWith("case."))
      : idea.gene_refs;
  if (!refs.includes(proposal.target)) throw Error("修订对象不在证据链中");
  const { weights, scores: prediction, total } = idea.evaluation;
  return {
    schema_version: 1,
    id,
    consent,
    idea_id: idea.id,
    idea_version: idea.version,
    design_id: design.id,
    design_version: design.version,
    scores,
    prediction,
    weights,
    total,
    observed: average(scores, weights),
    proposal,
    path,
    outcome,
  };
}

// Shrink the confidence adjustment toward the original weights for small samples.
export function compare(rows) {
  if (!rows.length) return null;
  const first = rows[0];
  for (const r of rows) {
    if (
      !r.consent ||
      r.design_id !== first.design_id ||
      r.design_version !== first.design_version ||
      r.idea_id !== first.idea_id ||
      r.idea_version !== first.idea_version ||
      String(r.prediction) !== String(first.prediction) ||
      String(r.weights) !== String(first.weights) ||
      average(r.prediction, r.weights) !== r.total ||
      average(r.scores, r.weights) !== r.observed
    )
      throw Error("版本或评分记录不符");
  }
  const mean = (fn) => rows.reduce((n, r) => n + fn(r), 0) / rows.length;
  const observed = metrics.map((_, i) => mean((r) => r.scores[i]));
  const errors = metrics.map((_, i) =>
    mean((r) => Math.abs(r.scores[i] - r.prediction[i])),
  );
  const adjustment = rows.length / (rows.length + 5);
  const raw = first.weights.map(
    (w, i) => w * (1 - (adjustment * errors[i]) / 100),
  );
  const sum = raw.reduce((a, b) => a + b, 0);
  return {
    observed,
    errors,
    weights: raw.map((x) => Math.round((1000 * x) / sum) / 10),
    score: average(observed, first.weights),
    wins: rows.filter((r) => r.outcome === "won").length,
  };
}
