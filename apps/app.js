import { createStudio } from "./studio.js";
import { fromValues, pitch } from "./reel-engine.js";
import {asset} from "./assets.js";
import { picker } from "./picker.js";
import { metrics, defaults, weightKey } from "./feedback.js";
import { draft, sections } from "./design.js";
import {
  explore,
  inspect,
  review,
  average,
  signature,
  toIdea,
} from "./engine.js";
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
  "ideas/designs",
  "taxonomy/reels",
];
const [dims, genes, cases, sources, examples, designs, reels] = await Promise.all(
  paths.map(async (p) => {
    const r = await fetch("../" + p + ".json");
    if (!r.ok) throw Error(p);
    return (await r.json()).filter((x) => x.status !== "archived");
  }),
).catch((e) => {
  $("#genreBox").hidden = true;
  $("#mix").hidden = false;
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
const menu = picker(index, cases);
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
let preference = defaults;
try {
  const stored = JSON.parse(localStorage.getItem(weightKey));
  if (stored) {
    average(defaults, stored);
    preference = stored;
  }
} catch {
  say("权重不可读，使用默认值");
}
$("#weights").innerHTML = metrics
  .map(
    (m, i) =>
      `<label>${m} <input type="number" inputmode="decimal" min="0" max="100" step="any" value="${preference[i]}"></label>`,
  )
  .join("");
const weights = () =>
  Array.from(
    document.querySelectorAll("#weights input"),
    (x) => x.valueAsNumber,
  );
const all = () => [...saved, ...examples];
const lookup = (id) => all().find((i) => i.id === id);
let parents = [],
  batchParents = [],
  batchLocks = [];
let values = Object.fromEntries(dims.map((d) => [d.id, pools[d.id][0]])),
  locks = [],
  history = [],
  batch = [];
function update(next, newLocks = locks, nextParents = parents) {
  history.push({ values, locks, parents });
  parents = nextParents;
  if (history.length > 80) history.shift();
  values = next;
  locks = newLocks;
  render();
}
function dimension({ id, title }) {
  const v = values[id],
    locked = locks.includes(id);
  return `<div class="row">
      <label><input type="checkbox" data-op="on" ${v ? "checked" : ""}>${title}${id === "genre" ? " · " + pools.genre.length : ""}</label>
      <label><input type="checkbox" data-op="lock" ${locked ? "checked" : ""} ${!v ? "disabled" : ""}>锁定</label>
      <button data-op="again" ${locked || !v ? "disabled" : ""}>重抽</button></div>
      ${
        v
          ? `<select aria-label="${title}" data-op="pick">
      ${pools[id].map((x) => `<option value="${x}" ${x === v ? "selected" : ""}>${label(x)}</option>`).join("")}
      <option value="+" ${v.startsWith("+") ? "selected" : ""}>自定义…</option></select>
      ${v.startsWith("+") ? `<input data-op="custom" type="text" maxlength="80" aria-label="自定义${title}" value="${esc(label(v))}">` : `<p>${esc(index[v].description)}</p>`}`
          : "<p>已停用</p>"
      }
      `;
}

function chooseGenre(value) {
  update({ ...values, genre: value }, [...new Set([...locks, "genre"])]);
  if (value.startsWith("+")) $("#genreBox input[type=text]").select();
}

// Load a whole archived build explicitly. Ordinary genre changes keep the other fields.
const presets = new Map();
for (const design of designs) {
  if (!design.prototype) continue;
  const slug = design.prototype.split("/")[0];
  const idea = examples.find((i) => i.id === "idea." + slug);
  if (!idea) continue;
  const game = design;
  if (game.idea_id !== idea.id || game.idea_version !== idea.version) continue;
  const build = restore(idea);
  if (Object.keys(build).length !== dims.length) continue;
  presets.set(slug, { idea, build });
  const genre = label(build.genre);
  $("#presetSelect").add(new Option(idea.title+" · "+genre,slug));
  $("#presetList").insertAdjacentHTML(
    "beforeend",
    `<div class="preset" ${presets.size>3?"hidden":""}>
      <button data-preset="${slug}" aria-label="载入${esc(genre)}组合 · ${esc(idea.title)}">
        <img loading="lazy" src="${esc(asset(game.arcade.screens[0].file))}" alt="">
        <span><strong>${esc(genre)}</strong><span>${esc(label(build.mechanism))} · ${esc(label(build.action))}</span></span>
      </button>
      <a href="${esc(game.prototype)}" aria-label="试玩${esc(idea.title)}">试玩</a>
    </div>`,
  );
}
$("#presets").hidden = !presets.size;
$("#presetSelect").onchange=event=>{
  if(event.target.value)loadPreset(event.target.value);
};
// A full roll cannot recreate handwritten rules from a gene pool.
function protectedFields(build) {
  return Object.keys(build).filter(key => key === "genre" || build[key]?.startsWith("+"));
}
function loadPreset(slug) {
  const preset = presets.get(slug);
  if (!preset) return say("找不到这套组合");
  update(preset.build, protectedFields(preset.build), [preset.idea.id]);
}
$("#presetList").onclick = (event) => {
  const button = event.target.closest("[data-preset]");
  if (button) loadPreset(button.dataset.preset);
};

function renderGenre() {
  const g = index[values.genre];
  const example =
    g &&
    cases.find(
      (c) =>
        c.gene_refs.includes(g.id) &&
        c.gene_refs.some((id) => index[id].dimension !== "genre"),
    );
  const suggestion = {};
  for (const id of example?.gene_refs || []) {
    const key = index[id].dimension;
    if (
      key !== "genre" &&
      values[key] &&
      values[key] !== id &&
      !values[key].startsWith("+") &&
      !locks.includes(key) &&
      !suggestion[key]
    )
      suggestion[key] = id;
  }
  const quick = ["fps", "tps", "rpg", "moba", "rts", "extraction"]
    .map((id) => index["gene." + id])
    .filter((x) => x && x !== g)
    .slice(0, 5);
  $("#genreBox").innerHTML =
    `<div>${dimension(dims.find((d) => d.id === "genre"))}</div><div>
 <div class="row"><strong>${g ? esc(g.tags[1]) : "选择类型"}</strong>
 ${g ? `<button data-evidence="${g.id}">查看案例 ↗</button>` : ""}
 ${Object.keys(suggestion).length ? `<button id="applyCase">采用「${esc(example.title)}」搭配</button>` : ""}</div>
 <p>${Object.keys(suggestion).length ? Object.values(suggestion).map(label).map(esc).join(" · ") : "从类型开始，手选后自动锁定，可随时改选。"}</p>
 <div id="shortcuts" class="row">${quick.map((x) => `<button data-genre="${x.id}" title="${esc(x.title)}">${esc(x.tags.slice(2).find((t) => /^[A-Z]{3,5}$/.test(t)) || x.title)}</button>`).join("")}</div>
 </div>`;
  if ($("#applyCase"))
    $("#applyCase").onclick = () => {
      update({ ...values, ...suggestion });
      say("已采用案例搭配，可撤销");
    };
}
function render() {
  let presetStatus = "选一套填入全部 16 维，可撤销";
  let selected="";
  const buttons=[...$("#presetList").querySelectorAll("button")];
  for (const button of buttons) {
    const preset = presets.get(button.dataset.preset);
    const current =
      parents.length === 1 &&
      parents[0] === preset.idea.id &&
      signature(values) === signature(preset.build);
    button.setAttribute("aria-current", String(current));
    if (current) selected=button.dataset.preset;
    if (current) presetStatus = `已载入《${preset.idea.title}》· 已锁定 ${locks.length} 项`;
  }
  $("#presetSelect").value=selected;
  const start=Math.max(0,Math.floor(buttons.findIndex(b=>b.dataset.preset===selected)/3)*3);
  buttons.forEach((b,i)=>{ b.closest('.preset').hidden=i<start||i>=start+3; });
  $("#presetStatus").textContent = presetStatus;
  $("#lineage").textContent = parents.length
    ? "来自 " + parents.map((id) => lookup(id).title).join(" × ")
    : "独立草案 · 从档案恢复后可创建分支";
  const old = $("#partner").value;
  $("#partner").innerHTML =
    '<option value="">选择杂交来源</option>' +
    all()
      .filter((x) => !parents.includes(x.id))
      .map((i) => `<option value="${esc(i.id)}">${esc(i.title)}</option>`)
      .join("");
  $("#partner").value = old;
  $("#rules").innerHTML =
    inspect(values, index)
      .map(
        (r) =>
          `<p>${r.type === "fits" ? "适配" : "潜在冲突"} · ${esc(label(r.from))} × ${esc(label(r.target_id))} — ${esc(r.evidence)}</p>`,
      )
      .join("") || "暂无已知关系，仍需检查自定义项和未覆盖的冲突。";

  $("#summary").textContent = describe(values) || "请至少启用一个维度";
  $("#undo").disabled = !history.length;
  $("#board").innerHTML = [...new Set(dims.map((d) => d.layer))]
    .map(
      (layer, i) => `
    <h2>${layer}</h2><div class="grid" style="--accent:${["#70b99b", "#e8b460", "#a399d7", "#7eaed1"][i]}">
    ${dims
      .filter((d) => d.layer === layer)
      .filter((d) => d.id !== "genre")
      .map((d) => `<article data-id="${d.id}">${dimension(d)}</article>`)
      .join("")}</div>`,
    )
    .join("");
  renderGenre();
  menu.sync();
}
$("#mode").onchange = () => menu.sync();
$("#max").onchange = $("#partner").onchange = () => menu.sync();
function roll(count, only) {
  const seed = $("#seed").value || String(Math.random());
  const mode = $("#mode").value;
  const over = locks.find(
    (k) => index[values[k]]?.difficulty > +$("#max").value,
  );
  if (over)
    return say(label(values[over]) + " 已锁定且超出实现成本上限，请解锁或调整上限");
  const missing = dims.filter(({id}) => values[id] && !locks.includes(id) &&
    (!only || id === only) && !pools[id].some(x => index[x].difficulty <= +$("#max").value));
  if (missing.length && (only || ["random", "direct", "mix", "limit"].includes(mode)))
    return say(missing.map(d => d.title).join("、") + "没有符合成本的选项，请停用这些维度或调高上限");
  const other = lookup($("#partner").value);
  let results;
  try {
    if (
      mode === "hybrid" &&
      !only &&
      (parents.length !== 1 ||
        signature(restore(lookup(parents[0]))) !== signature(values))
    )
      throw Error("请先从档案恢复未修改的第一份创意");
    results = explore({
      mode,
      values,
      locks,
      pools,
      seed,
      count,
      only,
      index,
      max: +$("#max").value,
      strict: $("#strict").checked,
      partner: other && restore(other),
    });
  } catch (e) {
    return say(e.message);
  }
  batchParents =
    mode === "hybrid" && !only && other ? [...parents, other.id] : parents;
  if (!results.length) return say("没有可用组合，请调整条件");
  batchLocks = locks;
  batch = count > 1 ? results : [];
  $("#results").innerHTML = batch
    .map(
      (v, i) =>
        `<article><button data-batch="${i}">采用 #${i + 1}</button> ${esc(describe(v))}</article>`,
    )
    .join("");
  update(results[0], locks, batchParents);
  if (batch.length) {
    $("#results").scrollIntoView();
    say("已生成 " + batch.length + " 个不重复组合");
  }
}
$("#genreBox").onchange = $("#board").onchange = (e) => {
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
      if (k === "genre") return chooseGenre(next[k]);
      break;
    default:
      return;
  }
  update(next);
  if (t.value === "+") $(`[data-id="${k}"] input[type=text]`).select();
};
$("#genreBox").onclick = $("#board").onclick = (e) => {
  const { genre, evidence } = e.target.dataset;
  if (genre) return chooseGenre(genre);
  if (evidence) {
    $("#find").value = evidence;
    location.hash = "library";
    return;
  }
  if (e.target.dataset.op === "again")
    roll(1, e.target.closest("article").dataset.id);
};
$("#results").onclick = (e) => {
  if (e.target.dataset.batch !== undefined) {
    update(batch[e.target.dataset.batch], batchLocks, batchParents);
    if (innerWidth <= 700) $("#controls").scrollIntoView();
    else scrollTo(0, 0);
  }
};
$("#roll").onclick = () => roll(1);
$("#batch").onclick = () =>
  $("#count").reportValidity() && roll(Number($("#count").value) || 1);
$("#undo").onclick = () => {
  ({ values, locks, parents } = history.pop());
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
function findSaved(build) {
  const key = signature(build);
  return saved.find(i => signature(restore(i)) === key);
}
function collect(build, title, parentIds, summary) {
  if (findSaved(build)) return say("组合已收藏");
  const item = toIdea(build, title, "idea.local-" + Date.now());
  item.parent_ids = parentIds;
  if (summary) item.description = summary;
  if (!persist([item, ...saved])) return;
  say("已保存到创意档案");
  return item.id;
}
$("#save").onclick = () => {
  if (!Object.keys(values).length) return say("请启用维度");
  const title = $("#title").value.trim() || describe(values).slice(0, 26);
  const id = collect(values, title, parents);
  if (id) {
    parents = [id];
    render();
    $("#title").value = "";
  }
};
const studio = createStudio(reels, {
  say,
  saved: findSaved,
  save: (idea, parent) => collect(idea.values, idea.title, parent ? [parent] : [], idea.summary),
  edit(idea, held, parent) {
    const build = idea.values;
    const source = findSaved(build)?.id || parent;
    const keep = protectedFields(build);
    if (held.includes("action")) keep.push("pace");
    update(build, keep, source ? [source] : []);
    $("#title").value = idea.title;
    location.hash = "mix";
  },
});
function designDraft(i) {
  const build = restore(i);
  const doc = draft(i, build, label, index);
  const state = fromValues(reels, build);
  if (state) {
    const idea = pitch(reels, state);
    doc.core = idea.summary;
    doc.loop = idea.choice + " " + idea.recovery;
    doc.rules = label(build.mechanism) + "。" + label(build.constraint) + "。";
    doc.resources = idea.growth + "。记录初始数量、消耗和上限。";
    doc.scope = "单人短局，支持手机竖屏触控。场景为" + idea.scenery + "。" + idea.mood + "。";
    doc.outcome = label(build.goal) + "。" + idea.loss + "。";
    doc.acceptance.push("演示一次错误判断，再主动补救并继续本局");
  }
  return doc;
}
function evaluation(i) {
  const ev = i.evaluation;
  let current = "权重无效";
  if (ev)
    try {
      current = average(ev.scores, weights());
    } catch {}
  const template = {
    author: "human",
    scores: Array(6).fill(null),
    reasons: Array(6).fill(""),
    evidence: i.gene_refs.slice(0, 1),
  };
  return ev
    ? `<details><summary>${ev.author === "ai" ? "AI 预测" : "人工预评"} · 原始 ${ev.total} / 当前 ${current}</summary>
  ${metrics.map((m, k) => `<p>${m} ${ev.scores[k]} · ${esc(ev.reasons[k])}</p>`).join("")}
  <p>依据 · ${esc(ev.evidence.join(", "))}</p></details>`
    : `<details><summary>录入评估</summary><p>${esc(i.gene_refs.join(" "))}</p>
  <textarea rows="6" aria-label="评估 JSON">${esc(JSON.stringify(template))}</textarea>
  <button data-review="${i.id}">验证并保存评估</button></details>`;
}
function designPanel(i) {
  const published = designs.find(
    (d) => d.idea_id === i.id && d.idea_version === i.version,
  );
  const doc = published ?? designDraft(i);
  return `<details class="gdd"><summary>策划文档 · ${published ? "v" + doc.version : "可编辑草案"}</summary>
 ${Object.entries(sections)
   .map(
     ([k, title]) =>
       `<label>${title}<textarea data-field="${k}" rows="2" required ${published ? "readonly" : ""}>${esc(doc[k])}</textarea></label>`,
   )
   .join("")}
 <p>验收 · ${esc(doc.acceptance.join(" / "))}</p>
 <button data-gdd="${i.id}">导出策划与开发交接包</button> ${published ? "" : "编辑仅本次有效，请先导出再离开。"}</details>
 ${published?.prototype ? `<p><a class="play" href="${esc(doc.prototype)}">试玩《${esc(doc.title)}》 v${doc.version} →</a></p>` : ""}`;
}
function archive() {
  const q = $("#query").value.toLowerCase();
  $("#saved").innerHTML =
    all()
      .filter((i) =>
        (i.id + i.title + describe(restore(i))).toLowerCase().includes(q),
      )
      .map((i) => {
        const current = restore(i);
        const edges = i.parent_ids
          .map((id) => {
            const parent = lookup(id),
              before = restore(parent);
            const diff = dims
              .filter((d) => before[d.id] !== current[d.id])
              .map((d) => d.title)
              .join("、");
            return `<p><button data-open="${id}">${esc(parent.title)}</button> → ${esc(i.title)} · 改动 ${diff}</p>`;
          })
          .join("");
        return `<article><div class="row"><strong>${esc(i.title)}</strong><button data-open="${i.id}">恢复</button></div>
    <p>${i.id} · ${esc(describe(current))}</p>${edges}${evaluation(i)}${designPanel(i)}</article>`;
      })
      .join("") || "<p>暂无匹配创意</p>";
}
$("#weights").onchange = archive;
$("#saved").onclick = (e) => {
  const selected = lookup(e.target.dataset.gdd);
  if (selected) {
    const doc = {
      ...(designs.find((d) => d.idea_id === selected.id) ??
        designDraft(selected)),
    };
    for (const field of e.target
      .closest("details")
      .querySelectorAll("textarea")) {
      if (!field.value.trim()) return say("请补齐策划字段");
      doc[field.dataset.field] = field.value.trim();
    }
    return download(doc.id + ".json", {
      idea: selected,
      design: doc,
      skill: "skills/write-gdd/SKILL.md",
    });
  }
  const item = lookup(e.target.dataset.open);
  if (item) {
    const build = restore(item);
    const state = fromValues(reels, build);
    if (state) {
      studio.restore(state, item.id);
      location.hash = "studio";
    } else {
      update(build, protectedFields(build), [item.id]);
      location.hash = "mix";
    }
  }
  const target = lookup(e.target.dataset.review);
  if (target) {
    try {
      const raw = JSON.parse(e.target.previousElementSibling.value);
      const evaluation = review(raw, weights(), index, restore(target));
      if (
        persist(
          saved.map((i) =>
            i === target ? { ...i, evaluation, version: i.version + 1 } : i,
          ),
        )
      )
        archive();
    } catch (err) {
      say(err.message);
    }
  }
};
$("#export").onclick = () => download("ideas.json", saved);
function library() {
  const q = $("#find").value.toLowerCase();
  const match = (x) => JSON.stringify(x).toLowerCase().includes(q);
  const matchingGenes = genes.filter(match);
  const matchingCases = cases.filter(match);
  const cards = (items, detail) =>
    items
      .map(
        (x) => `<details><summary>${esc(x.title)} · ${x.id}</summary>
  ${detail(x)}</details>`,
      )
      .join("");
  $("#catalog").innerHTML =
    `<h2 id="genes">基因 · ${matchingGenes.length}</h2>` +
    cards(
      matchingGenes,
      (g) => `
    ${g.dimension === "genre" ? `<button data-use="${g.id}">用于组合</button>` : ""}
    <p>${g.tags.join(" / ")} · 实现难度 ${g.difficulty}/3 · ${g.description}</p>
    <p>实验建议 · ${g.implementation_notes}</p>
    ${g.relations.map((r) => `<p>${r.type === "fits" ? "适配" : "冲突"} · ${label(r.target_id)} · ${r.evidence}</p>`).join("")}
    ${cases
      .filter((c) => c.gene_refs.includes(g.id))
      .map((c) => `<button data-ref="${c.id}">${c.title}</button>`)
      .join(" ")}`,
    ) +
    `<h2 id="cases">案例 · ${matchingCases.length}<button class="jump" data-jump="genes">基因 ↑</button></h2>` +
    cards(
      matchingCases,
      (c) => `
    <p>事实 · ${c.observations.join(" ")}</p><p>推断 · ${c.description}</p>
    ${c.gene_refs.map((g) => `<button data-ref="${g}">${label(g)}</button>`).join(" ")}
    ${c.sources.map((s) => `<p><a href="${index[s].url}">原始来源</a> · <a href="${index[s].license_url}">${index[s].rights}</a></p>`).join("")}`,
    );
}
// Keep the first match below the search bar even after scrolling a long list.
for (const [selector, renderList] of [["#find", library], ["#query", archive]]) {
  $(selector).oninput = () => {
    renderList();
    if (innerWidth <= 700) $(selector === "#query" ? "#saved" : "#genes").scrollIntoView();
  };
}
$("main").addEventListener("click", (event) => {
  const target = event.target.dataset.jump;
  if (target) document.getElementById(target).scrollIntoView();
});
$("#catalog").onclick = (e) => {
  if (e.target.dataset.use) {
    chooseGenre(e.target.dataset.use);
    location.hash = "mix";
    return;
  }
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
    )?.id || (request.has("preset") || request.has("genre") ? "mix" : "studio");
  for (const s of document.querySelectorAll("section"))
    s.hidden = s.id !== page;
  for (const a of document.querySelectorAll("nav a")) {
    const active = a.hash === "#" + page;
    a.classList.toggle("active", active);
    if (active) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
  document.body.classList.toggle("in-studio", page === "studio");
  if (page === "studio") studio.render();
  else studio.leave();
  if (page === "archive") archive();
  if (page === "library") {
    library();
    const target = $("#find").value;
    if (index[target])
      [...document.querySelectorAll("#catalog details")]
        .find((x) =>
          x.querySelector("summary").textContent.endsWith(" · " + target),
        )
        ?.setAttribute("open", "");
  }
  scrollTo(0, 0);
}
window.onhashchange = route;
const request = new URLSearchParams(globalThis.gamePreset ? {preset:globalThis.gamePreset} : location.search);
render();
route();
if (request.has("preset") && !$("#mix").hidden) {
  loadPreset(request.get("preset"));
} else if (request.has("genre") && !$("#mix").hidden) {
  const q = request.get("genre").trim().toLowerCase();
  if (pools.genre.includes("gene." + q)) chooseGenre("gene." + q);
  else menu.search(q);
}
