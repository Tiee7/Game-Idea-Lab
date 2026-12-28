import { replay } from "./game.js";
import { metrics, record, compare, weightKey } from "../feedback.js";
const $ = (s) => document.querySelector(s);
export async function feedback() {
  async function load(path) {
    const response = await fetch("../../" + path + ".json");
    if (!response.ok) throw Error(path);
    return response.json();
  }
  const [ideas, designs, genes, cases] = await Promise.all([
    load("ideas/catalog"),
    load("ideas/designs"),
    load("genes/catalog").catch(() => []),
    load("cases/catalog").catch(() => []),
  ]);
  const titles = new Map(
    [...genes, ...cases].map(({ id, title }) => [id, title]),
  );
  const design = designs.find((x) => x.prototype === "tide/index.html");
  const idea = ideas.find((x) => x.id === design.idea_id);
  const key = "gil-feedback-" + design.id + "-v" + design.version;
  // Keep earlier consent scopes independent. Never merge predictions across versions.
  const legacyKey = "gil-feedback-gdd.tide-v1";
  try {
    if (key !== legacyKey && localStorage.getItem(legacyKey)) {
      const legacy = document.createElement("div");
      legacy.className = "row";
      legacy.innerHTML =
        '<span>本机保留了第一版的试玩反馈</span><button class="chip">导出旧版记录</button><button class="chip">删除旧版记录</button>';
      legacy.querySelector("button").onclick = () =>
        exportData(JSON.parse(localStorage.getItem(legacyKey)));
      legacy.lastElementChild.onclick = () => {
        if (confirm("删除第一版的试玩记录？")) {
          localStorage.removeItem(legacyKey);
          legacy.remove();
        }
      };
      document.querySelector("main").append(legacy);
    }
  } catch {
    /* The current version handles unavailable storage below. */
  }
  const form = $("#response");
  const message = (t) => ($("#notice").textContent = t);
  let state,
    route,
    submitted = false,
    rows = [];
  $("#ratings").innerHTML = metrics
    .map(
      (m, i) =>
        `<label>${m} <input required id="score${i}" type="number" min="0" max="100"></label>`,
    )
    .join("");
  function targets() {
    const ids = $("#kind").value === "case"
      ? idea.evaluation.evidence.filter((id) => id.startsWith("case."))
      : idea.gene_refs;
    $("#target").replaceChildren(
      ...ids.map((id) => new Option(titles.get(id) ?? id, id)),
    );
  }
  $("#kind").onchange = targets;
  targets();
  function refresh() {
    rows = JSON.parse(localStorage.getItem(key) ?? "[]");
    if (!Array.isArray(rows)) throw Error("本地格式错误");
    for (const row of rows)
      if (
        replay(row.path) !== row.outcome ||
        row.design_id !== design.id ||
        row.design_version !== design.version ||
        row.idea_version !== idea.version ||
        row.idea_id !== idea.id
      )
        throw Error("路线或版本与终局不符");
    const summary = compare(rows);
    $("#report").hidden = !summary;
    if (!summary) return;
    const stats = $("#stats");
    const lines = metrics.map(
      (m, i) =>
        `${m} · ${rows[0].prediction[i]} / ${summary.observed[i].toFixed(1)} / ${summary.errors[i].toFixed(1)} / ${summary.weights[i]}%`,
    );
    stats.textContent = [
      `本机共 ${rows.length} 局，获胜 ${summary.wins} 局。AI 原分 ${rows[0].total}，人工均分 ${summary.score}。`,
      "各项依次为预测 / 人工均值 / 平均绝对误差 / 建议权重",
      ...lines,
      "同一玩家可提交多局，建议仅供本地实验。",
      ...rows.map(
        (r) =>
          `${r.id} · ${r.proposal.kind} → ${r.proposal.target} · ${r.proposal.text}`,
      ),
    ].join("\n");
  }
  try {
    refresh();
  } catch {
    message("无法读取本地记录，已暂停提交。");
    return () => {};
  }
  form.onsubmit = (e) => {
    e.preventDefault();
    try {
      if (submitted || state.status === "playing") return;
      const r = record({
        id: "feedback.tide-" + Date.now(),
        consent: $("#consent").checked,
        design,
        idea,
        scores: metrics.map((_, i) => $("#score" + i).valueAsNumber),
        proposal: {
          kind: $("#kind").value,
          target: $("#target").value,
          text: $("#note").value.trim(),
        },
        path: [...route],
        outcome: state.status,
      });
      refresh();
      localStorage.setItem(key, JSON.stringify([...rows, r]));
      submitted = true;
      form.hidden = true;
      form.reset();
      targets();
      refresh();
      message("已保存在本机。");
    } catch (err) {
      message("未能完成保存 · " + err.message);
    }
  };
  $("#apply").onclick = () => {
    try {
      refresh();
      localStorage.setItem(weightKey, JSON.stringify(compare(rows).weights));
      message("已应用于本机档案比较，重新打开档案查看。");
    } catch {
      message("无法应用权重");
    }
  };
  $("#clear").onclick = () => {
    if (!confirm("删除本站当前版本的全部试玩记录并恢复默认权重？")) return;
    try {
      localStorage.removeItem(key);
      localStorage.removeItem(weightKey);
      refresh();
      $("#stats").textContent = "";
      message("本机记录已删除，已恢复默认权重。");
    } catch {
      message("无法清除本地数据");
    }
  };
  $("#feedback-export").onclick = () => {
    refresh();
    exportData(rows);
  };
  function exportData(records) {
    const a = document.createElement("a");
    a.download = "feedback-local.json";
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(records, null, 2)], {
        type: "application/json",
      }),
    );
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  return (s, path) => {
    state = s;
    route = path;
    if (state.status === "playing") {
      submitted = false;
      form.reset();
      targets();
      message("");
    }
    form.hidden = submitted || state.status === "playing";
    $("#consent").checked = false;
  };
}
