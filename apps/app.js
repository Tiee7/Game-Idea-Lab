import { generate, signature, toIdea } from "./engine.js";
const $ = (s) => document.querySelector(s);
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
let timeout;
function say(msg) {
  $("output").textContent = msg;
  clearTimeout(timeout);
  timeout = setTimeout(() => ($("output").textContent = ""), 4000);
}
const paths = [
  "taxonomy/dimensions",
  "genes/catalog",
  "cases/catalog",
  "cases/sources",
  "ideas/catalog",
];
const [dims, genes, cases, sources, examples] = await Promise.all(
  paths.map(async (p) => {
    const r = await fetch("../" + p + ".json");
    if (!r.ok) throw Error(p);
    return (await r.json()).filter((x) => x.status !== "archived");
  }),
).catch((e) => {
  $("#summary").textContent = "知识库加载失败，请从仓库根目录启动 HTTP 服务。";
  throw e;
});
const index = Object.fromEntries(
  [...genes, ...sources, ...cases].map((x) => [x.id, x]),
);
const pools = Object.fromEntries(
  dims.map((d) => [
    d.id,
    genes.filter((g) => g.dimension === d.id).map((g) => g.id),
  ]),
);
const label = (v) => index[v]?.title ?? (v.startsWith("+") ? v.slice(1) : v);
const describe = (values) =>
  dims
    .filter((d) => values[d.id])
    .map((d) => label(values[d.id]))
    .join(" · ");
const restore = (i) =>
  Object.fromEntries([
    ...i.gene_refs.map((v) => [index[v]?.dimension, v]),
    ...Object.entries(i.custom).map(([k, v]) => [k, "+" + v]),
  ]);
const key = "game-idea-lab-v1";
let saved = [],
  broken = false;
try {
  saved = JSON.parse(localStorage.getItem(key) ?? "[]");
  if (!Array.isArray(saved)) throw Error();
} catch {
  broken = true;
  saved = [];
  say("本地档案不可读，已暂停写入");
}
function persist(next) {
  try {
    if (broken) throw Error();
    localStorage.setItem(key, JSON.stringify(next));
    saved = next;
    return true;
  } catch {
    say("无法保存，请检查浏览器存储权限或容量");
    return false;
  }
}
function download(name, data) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
let values = Object.fromEntries(dims.map((d) => [d.id, pools[d.id][0]])),
  locks = [],
  history = [],
  batch = [];
function update(next, newLocks = locks) {
  history.push({ values, locks });
  if (history.length > 80) history.shift();
  values = next;
  locks = newLocks;
  render();
}
function render() {
  $("#summary").textContent = describe(values) || "请至少启用一个维度";
  $("#undo").disabled = !history.length;
  $("#board").innerHTML = [...new Set(dims.map((d) => d.layer))]
    .map(
      (layer, i) => `
    <h2>${layer}</h2><div class="grid" style="--accent:${["#70b99b", "#e8b460", "#a399d7", "#7eaed1"][i]}">
    ${dims
      .filter((d) => d.layer === layer)
      .map(({ id, title }) => {
        const v = values[id],
          locked = locks.includes(id);
        return `<article data-id="${id}"><div class="row">
      <label><input type="checkbox" data-op="on" ${v ? "checked" : ""}>${title}</label>
      <label><input type="checkbox" data-op="lock" ${locked ? "checked" : ""} ${!v ? "disabled" : ""}>锁定</label>
      <button data-op="again" ${locked || !v ? "disabled" : ""}>重抽</button></div>
      ${
        v
          ? `<select aria-label="${title}" data-op="pick" ${locked ? "disabled" : ""}>
      ${pools[id].map((x) => `<option value="${x}" ${x === v ? "selected" : ""}>${label(x)}</option>`).join("")}
      <option value="+" ${v.startsWith("+") ? "selected" : ""}>自定义…</option></select>
      ${v.startsWith("+") ? `<input data-op="custom" type="text" maxlength="80" aria-label="自定义${title}" value="${esc(label(v))}" ${locked ? "disabled" : ""}>` : `<p>${esc(index[v].description)}</p>`}`
          : "<p>已停用</p>"
      }
      </article>`;
      })
      .join("")}</div>`,
    )
    .join("");
}
function roll(count, only) {
  const seed = $("#seed").value || String(Math.random());
  const results = generate({ values, locks, pools, seed, count, only });
  if (!results.length) return say("没有可用组合，请调整条件");
  batch = count > 1 ? results : [];
  $("#results").innerHTML = batch
    .map(
      (v, i) =>
        `<article><button data-batch="${i}">采用 #${i + 1}</button> ${esc(describe(v))}</article>`,
    )
    .join("");
  update(results[0]);
  if (batch.length) {
    $("#results").scrollIntoView();
    say("已生成 " + batch.length + " 个不重复组合");
  }
}
$("#board").onchange = (e) => {
  const k = e.target.closest("article").dataset.id,
    t = e.target,
    next = { ...values };
  switch (t.dataset.op) {
    case "on":
      if (t.checked) next[k] = pools[k][0];
      else delete next[k];
      return update(
        next,
        locks.filter((x) => x !== k),
      );
    case "lock":
      return update(
        next,
        t.checked ? [...locks, k] : locks.filter((x) => x !== k),
      );
    case "custom":
      if (t.value.trim()) next[k] = "+" + t.value.trim();
      break;
    case "pick":
      next[k] = t.value === "+" ? "+自定义内容" : t.value;
      break;
    default:
      return;
  }
  update(next);
  if (t.value === "+") $(`[data-id="${k}"] input[type=text]`).select();
};
$("#board").onclick = (e) => {
  if (e.target.dataset.op === "again")
    roll(1, e.target.closest("article").dataset.id);
};
$("#results").onclick = (e) => {
  if (e.target.dataset.batch !== undefined) {
    update(batch[e.target.dataset.batch]);
    scrollTo(0, 0);
  }
};
$("#roll").onclick = () => roll(1);
$("#batch").onclick = () =>
  $("#count").reportValidity() && roll(Number($("#count").value) || 1);
$("#undo").onclick = () => {
  ({ values, locks } = history.pop());
  render();
};
$("#copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText(describe(values));
    say("已复制");
  } catch {
    window.prompt("手动复制", describe(values));
  }
};
$("#save").onclick = () => {
  if (!Object.keys(values).length) return say("请启用维度");
  if (saved.some((i) => signature(restore(i)) === signature(values)))
    return say("组合已收藏");
  const item = toIdea(
    values,
    $("#title").value.trim() || describe(values).slice(0, 26),
    "idea.local-" + Date.now(),
  );
  if (persist([item, ...saved])) {
    say("已收藏");
    $("#title").value = "";
    archive();
  }
};
function archive() {
  const q = $("#query").value.toLowerCase();
  $("#saved").innerHTML =
    [...saved, ...examples]
      .filter((i) => (i.title + describe(restore(i))).toLowerCase().includes(q))
      .map(
        (i) =>
          `<article><div class="row"><strong>${esc(i.title)}</strong><button data-open="${esc(i.id)}">恢复</button></div><p>${esc(describe(restore(i)))}</p></article>`,
      )
      .join("") || "<p>暂无匹配创意</p>";
}
$("#saved").onclick = (e) => {
  const item = [...saved, ...examples].find(
    (i) => i.id === e.target.dataset.open,
  );
  if (item) {
    update(restore(item), []);
    location.hash = "mix";
  }
};
$("#query").oninput = archive;
$("#export").onclick = () => download("ideas.json", saved);
function library() {
  const q = $("#find").value.toLowerCase();
  const match = (x) => JSON.stringify(x).toLowerCase().includes(q);
  const cards = (items, detail) =>
    items
      .filter(match)
      .map(
        (x) => `<details><summary>${esc(x.title)} · ${x.id}</summary>
  ${detail(x)}</details>`,
      )
      .join("");
  $("#catalog").innerHTML =
    `<h2>基因 · ${genes.length}</h2>` +
    cards(
      genes,
      (g) => `
    <p>${g.tags.join(" / ")} · 实现难度 ${g.difficulty}/3 · ${g.description}</p>
    <p>实验建议 · ${g.implementation_notes}</p>
    ${g.relations.map((r) => `<p>${r.type === "fits" ? "适配" : "冲突"} · ${label(r.target_id)} · ${r.evidence}</p>`).join("")}
    ${cases
      .filter((c) => c.gene_refs.includes(g.id))
      .map((c) => `<button data-ref="${c.id}">${c.title}</button>`)
      .join(" ")}`,
    ) +
    `<h2>案例 · ${cases.length}</h2>` +
    cards(
      cases,
      (c) => `
    <p>事实 · ${c.observations.join(" ")}</p><p>推断 · ${c.description}</p>
    ${c.gene_refs.map((g) => `<button data-ref="${g}">${label(g)}</button>`).join(" ")}
    ${c.sources.map((s) => `<p><a href="${index[s].url}">原始来源</a> · <a href="${index[s].license_url}">${index[s].rights}</a></p>`).join("")}`,
    );
}
$("#find").oninput = library;
$("#catalog").onclick = (e) => {
  const ref = e.target.dataset.ref;
  if (ref) {
    $("#find").value = ref;
    library();
    const card = [...document.querySelectorAll("details")].find((x) =>
      x.querySelector("summary").textContent.endsWith(" · " + ref),
    );
    card.open = true;
    card.scrollIntoView();
  }
};
function route() {
  const page =
    [...document.querySelectorAll("section")].find(
      (s) => "#" + s.id === location.hash,
    )?.id || "mix";
  for (const s of document.querySelectorAll("section"))
    s.hidden = s.id !== page;
  for (const a of document.querySelectorAll("nav a"))
    a.classList.toggle("active", a.hash === "#" + page);
  if (page === "archive") archive();
  if (page === "library") library();
  scrollTo(0, 0);
}
window.onhashchange = route;
render();
route();
