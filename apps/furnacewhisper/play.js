import { sound } from "../sound.js";
import {
  CHAPTERS,
  ROSTER,
  SIZES,
  accuse,
  activeCrew,
  braceSegment,
  claimNames,
  createRun,
  inferCandidates,
  interrogate,
  nextChapter,
  repairSegment,
  startRun,
  statusText,
  togglePause,
  validBatch,
  weldBatch,
} from "./game.js";

const $ = (id) => document.getElementById(id);
const world = $("world");
const fallback = $("fallback");
const stage = $("stage");
const randomSeed = () => Math.floor(Math.random() * 0x7ffffffe) + 1;
let run = createRun(randomSeed());
let selectedEdges = [];
let selectedCrew = [];
let view = null;
let fallbackContext = null;
let best = 0;
try { best = Number(localStorage.getItem("gil-furnacewhisper-best")) || 0; } catch {}

function canInteract() {
  return !run.paused && ["active", "chapter-complete", "decision"].includes(run.phase);
}

function canWork() {
  return !run.paused && run.phase === "active";
}

function toggleEdge(index) {
  if (run.phase === "ready" || run.phase === "won" || run.phase === "lost") return;
  if (selectedEdges.includes(index)) selectedEdges = selectedEdges.filter((edge) => edge !== index);
  else selectedEdges = selectedEdges.length >= 2 ? [index] : [...selectedEdges, index];
  render();
}

function toggleWorker(id) {
  if (!activeCrew(run).includes(id) || ["ready", "won", "lost"].includes(run.phase)) return;
  if (selectedCrew.includes(id)) selectedCrew = selectedCrew.filter((worker) => worker !== id);
  else selectedCrew = selectedCrew.length >= 2 ? [id] : [...selectedCrew, id];
  render();
}

function setRun(next, effect = "select") {
  if (next === run) return false;
  const previous = run;
  run = next;
  selectedCrew = selectedCrew.filter((id) => activeCrew(run).includes(id));
  if (previous.phase !== run.phase && run.phase === "won") effect = "win";
  else if (previous.mistakes !== run.mistakes || previous.chapter.pressure < run.chapter.pressure && run.chapter.pressure >= run.chapter.pressureLimit) effect = "hurt";
  sound(effect);
  render();
  return true;
}

function crewCard(member) {
  const claim = run.chapter.claims.find((item) => item.speaker === member.id);
  const selected = selectedCrew.includes(member.id);
  const candidates = claim?.revealed ? claimNames(run, claim).join("、") : "证词尚未核对";
  const card = document.createElement("article");
  card.className = `crew-card${selected ? " is-selected" : ""}${member.active ? "" : " is-inactive"}`;
  card.style.setProperty("--member", member.color);
  card.innerHTML = `
    <button class="crew-select" type="button" data-select-worker="${member.id}" aria-pressed="${selected}" ${member.active ? "" : "disabled"}>
      <span class="crew-mark">${member.name.slice(0, 1)}</span>
      <span class="crew-name"><strong>${member.name}</strong><small>${member.role}</small></span>
      <span class="crew-state">${member.active ? (selected ? "派遣" : "在岗") : "离岗"}</span>
    </button>
    <div class="crew-tools">
      <button type="button" data-ask="${member.id}" ${!member.active || !canInteract() || claim?.revealed ? "disabled" : ""}>查问</button>
      <button type="button" data-accuse="${member.id}" ${!member.active || !canInteract() || run.caught ? "disabled" : ""}>指认</button>
    </div>
    ${claim?.revealed ? `<div class="crew-claim">暗线可能在：${candidates}</div>` : ""}`;
  card.querySelector("[data-select-worker]").addEventListener("click", () => toggleWorker(member.id));
  card.querySelector("[data-ask]").addEventListener("click", () => {
    const next = interrogate(run, member.id);
    if (next !== run) setRun(next);
  });
  card.querySelector("[data-accuse]").addEventListener("click", () => {
    const next = accuse(run, member.id);
    if (next !== run) {
      selectedCrew = selectedCrew.filter((id) => id !== member.id);
      setRun(next, next.mistakes > run.mistakes ? "hurt" : "kill");
    }
  });
  return card;
}

function edgeButton(edge) {
  const button = document.createElement("button");
  const selected = selectedEdges.includes(edge.index);
  const stateName = edge.faulty ? "逆流" : edge.built ? "闭合" : "空段";
  button.type = "button";
  button.className = `edge-button${selected ? " is-selected" : ""}${edge.built ? " is-built" : ""}${edge.faulty ? " is-faulty" : ""}`;
  button.dataset.edge = String(edge.index);
  button.setAttribute("aria-pressed", String(selected));
  button.setAttribute("aria-label", `第 ${edge.index + 1} 段，${stateName}${selected ? "，已选择" : ""}`);
  button.title = `第 ${edge.index + 1} 段 · ${stateName}`;
  button.textContent = `${String(edge.index + 1).padStart(2, "0")} ${edge.faulty ? "逆" : edge.built ? "闭" : "·"}`;
  button.addEventListener("click", () => toggleEdge(edge.index));
  return button;
}

function renderEvidence() {
  const target = $("evidenceList");
  target.replaceChildren();
  for (const claim of run.chapter.claims) {
    const member = run.crew.find((person) => person.id === claim.speaker);
    const row = document.createElement("div");
    row.className = `evidence-row${claim.revealed ? " is-revealed" : " is-unknown"}`;
    row.style.setProperty("--member", member.color);
    row.innerHTML = `<span class="evidence-mark">${member.name.slice(0, 1)}</span><p>${claim.revealed
      ? `<strong>${member.name}</strong>：暗线在 ${claimNames(run, claim).join(" / ")} 之中。`
      : `<strong>${member.name}</strong>：证词未核实。`}</p>`;
    target.append(row);
  }
  const candidates = inferCandidates(run);
  $("candidateCount").textContent = run.caught ? "暗线已移除" : candidates.length ? `${candidates.length} 名候选` : "线索待核";
  const inference = $("inference");
  if (candidates.length && !run.caught) {
    inference.hidden = false;
    inference.textContent = `按“恰有一人说谎”推演：目前候选为 ${candidates.map((id) => run.crew.find((person) => person.id === id)?.name ?? id).join("、")}。`;
  } else if (run.caught) {
    inference.hidden = false;
    inference.textContent = "暗线已离开工位。后续施工不会再遭到蓄意改线。";
  } else {
    inference.hidden = true;
    inference.textContent = "";
  }
}

function updateFallback() {
  if (!fallbackContext) return;
  const rect = fallback.getBoundingClientRect();
  const ratio = Math.min(window.devicePixelRatio || 1, 1.4);
  if (fallback.width !== Math.round(rect.width * ratio) || fallback.height !== Math.round(rect.height * ratio)) {
    fallback.width = Math.round(rect.width * ratio);
    fallback.height = Math.round(rect.height * ratio);
  }
  const ctx = fallbackContext;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, rect.width, rect.height);
  ctx.fillStyle = "#101718";
  ctx.fillRect(0, 0, rect.width, rect.height);
  const cx = rect.width / 2, cy = rect.height / 2, outer = Math.min(rect.width, rect.height) * .39;
  const inner = outer * .43, size = run.chapter.size;
  for (let i = 0; i < size; i++) {
    const start = i / size * Math.PI * 2 - Math.PI / 2 + .015;
    const end = (i + 1) / size * Math.PI * 2 - Math.PI / 2 - .015;
    const edge = run.chapter.edges[i];
    ctx.beginPath(); ctx.arc(cx, cy, outer, start, end); ctx.arc(cx, cy, inner, end, start, true); ctx.closePath();
    ctx.fillStyle = edge.faulty ? "#873b2a" : selectedEdges.includes(i) ? "#316d5f" : edge.built ? "#275348" : "#26332f"; ctx.fill();
    ctx.strokeStyle = edge.faulty ? "#ff8356" : edge.built ? "#72d8c3" : "#54615c"; ctx.lineWidth = edge.faulty || edge.built ? 4 : 2; ctx.stroke();
    const angle = (i + .5) / size * Math.PI * 2 - Math.PI / 2;
    ctx.fillStyle = edge.faulty ? "#ffad85" : edge.built ? "#a5f3df" : "#a5b1aa";
    ctx.font = "10px monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(String(i + 1).padStart(2, "0"), cx + Math.cos(angle) * (inner + outer) * .5, cy + Math.sin(angle) * (inner + outer) * .5);
  }
  ctx.beginPath(); ctx.arc(cx, cy, inner * .69, 0, Math.PI * 2); ctx.fillStyle = "#b17447"; ctx.fill();
  ctx.beginPath(); ctx.arc(cx, cy, inner * .48, 0, Math.PI * 2); ctx.fillStyle = run.caught ? "#63dfca" : "#eb7951"; ctx.fill();
}

function render() {
  const chapter = run.chapter;
  const active = activeCrew(run);
  const activePhase = run.phase === "active" && !run.paused;
  const selectedEdgeObjects = selectedEdges.map((index) => chapter.edges[index]).filter(Boolean);
  const selectedWorkersActive = selectedCrew.length === 2 && selectedCrew.every((id) => active.includes(id));
  const canWeld = activePhase && selectedEdges.length === 2 && selectedWorkersActive && validBatch(run, selectedEdges, selectedCrew);
  const canBrace = activePhase && selectedEdges.length > 0 && !chapter.protectedEdge && !selectedEdgeObjects[0]?.built;
  const canRepair = activePhase && selectedEdgeObjects[0]?.faulty && selectedWorkersActive;

  $("status").textContent = run.paused ? "班次暂停" : statusText(run);
  $("statusLamp").dataset.live = String(run.phase === "active" && !run.paused);
  $("statusLamp").dataset.danger = String(run.phase === "active" && chapter.pressure >= chapter.pressureLimit - 1);
  $("shiftLabel").textContent = `夜班 · 第 ${String(chapter.chapter + 1).padStart(2, "0")} 炉区`;
  $("chapterMetric").innerHTML = `${String(chapter.chapter + 1).padStart(2, "0")} <small>/ ${String(CHAPTERS).padStart(2, "0")}</small>`;
  $("ringMetric").innerHTML = `${String(chapter.edges.filter((edge) => edge.built && !edge.faulty).length).padStart(2, "0")} <small>/ ${String(chapter.size).padStart(2, "0")}</small>`;
  $("pressureMetric").innerHTML = `${String(chapter.pressure).padStart(2, "0")} <small>/ ${String(chapter.pressureLimit).padStart(2, "0")}</small>`;
  $("pressureFill").style.width = `${Math.min(100, chapter.pressure / chapter.pressureLimit * 100)}%`;
  $("score").textContent = String(run.score).padStart(4, "0");
  $("message").textContent = run.message;
  $("crewCount").textContent = `${String(active.length).padStart(2, "0")} 在岗`;
  $("edgeCount").textContent = `${chapter.edges.filter((edge) => edge.built && !edge.faulty).length} / ${chapter.size} 闭合`;
  $("selectionSummary").textContent = `管段 ${selectedEdges.length} / 操作员 ${selectedCrew.length}`;
  $("sceneHint").textContent = selectedEdges.length === 0 ? "选择两个空管段，再派遣两人同步施工"
    : selectedEdges.length === 1 ? `已选第 ${selectedEdges[0] + 1} 段 · 再选一段或封护 / 校正`
      : `已选第 ${selectedEdges[0] + 1}、${selectedEdges[1] + 1} 段 · 选择两名操作员`;

  const crewList = $("crewList");
  crewList.replaceChildren(...run.crew.map(crewCard));
  const edgeGrid = $("edgeGrid");
  edgeGrid.replaceChildren(...chapter.edges.map(edgeButton));
  renderEvidence();

  $("weld").disabled = !canWeld;
  $("brace").disabled = !canBrace;
  $("repair").disabled = !canRepair;
  $("nextChapter").hidden = run.phase !== "chapter-complete";
  $("nextChapter").disabled = run.paused;
  $("pause").disabled = !["active", "chapter-complete", "decision"].includes(run.phase);
  $("pause").textContent = run.paused ? "继续" : "暂停";
  $("pause").setAttribute("aria-pressed", String(run.paused));

  const overlay = $("startLayer");
  const needsOverlay = run.phase === "ready" || run.phase === "won" || run.phase === "lost" || run.paused;
  overlay.hidden = !needsOverlay;
  if (run.phase === "ready") {
    $("overlayTitle").textContent = "冷却环失压";
    $("overlayText").textContent = "三座炉区逐步扩建。四名操作员都带着一份说法，只有一人能被所有证据锁定。";
    $("start").textContent = "进入夜班　→";
  } else if (run.paused) {
    $("overlayTitle").textContent = "工位静默";
    $("overlayText").textContent = "当前熔压和证词被冻结。准备好后继续本班。";
    $("start").textContent = "恢复夜班　→";
  } else if (run.phase === "won") {
    $("overlayTitle").textContent = "冷却环复产";
    $("overlayText").textContent = `三座炉区已闭环，暗线已移出工位。${best ? `最佳产线积分 ${String(best).padStart(4, "0")}。` : ""}`;
    $("start").textContent = "开启新班　↻";
  } else if (run.phase === "lost") {
    $("overlayTitle").textContent = "熔室停机";
    $("overlayText").textContent = "压力、施工组或证据判断导致本班结束。重新排班，试着让冷却环稳定复产。";
    $("start").textContent = "重新值守　↻";
  }
  if (run.phase === "won" && run.score > best) {
    best = run.score;
    try { localStorage.setItem("gil-furnacewhisper-best", String(best)); } catch {}
  }
  if (view) view.update(run, selectedEdges, selectedCrew);
  updateFallback();
}

function operate(kind) {
  let next = run;
  if (kind === "weld") next = weldBatch(run, selectedEdges, selectedCrew);
  if (kind === "brace") next = braceSegment(run, selectedEdges[0]);
  if (kind === "repair") next = repairSegment(run, selectedEdges[0], selectedCrew);
  if (next !== run) {
    selectedEdges = [];
    selectedCrew = [];
    setRun(next, "select");
  }
}

$("start").addEventListener("click", () => {
  if (run.paused) setRun(togglePause(run));
  else if (["won", "lost"].includes(run.phase)) {
    run = startRun(createRun(randomSeed()));
    selectedEdges = [];
    selectedCrew = [];
    sound("select");
    render();
  } else setRun(startRun(run));
});
$("pause").addEventListener("click", () => setRun(togglePause(run)));
$("reset").addEventListener("click", () => {
  run = createRun(randomSeed());
  selectedEdges = [];
  selectedCrew = [];
  sound("select");
  render();
});
$("weld").addEventListener("click", () => operate("weld"));
$("brace").addEventListener("click", () => operate("brace"));
$("repair").addEventListener("click", () => operate("repair"));
$("nextChapter").addEventListener("click", () => {
  const next = nextChapter(run);
  if (next !== run) {
    selectedEdges = [];
    selectedCrew = [];
    setRun(next);
  }
});

window.addEventListener("keydown", (event) => {
  if (event.target instanceof Element && event.target.closest("input,textarea,select,summary,[contenteditable=true]")) return;
  if (event.code === "KeyP") { event.preventDefault(); $("pause").click(); return; }
  if (event.code === "KeyR") { event.preventDefault(); $("reset").click(); return; }
  if (event.code === "Escape") { selectedEdges = []; selectedCrew = []; render(); return; }
  if (/^Digit[0-9]$/.test(event.code) && run.chapter) {
    const digit = event.code.slice(-1);
    const index = digit === "0" ? 9 : Number(digit) - 1;
    if (index >= 0 && index < run.chapter.size) {
      event.preventDefault();
      toggleEdge(index);
    }
  }
});
window.addEventListener("blur", () => {
  if (!run.paused && ["active", "chapter-complete", "decision"].includes(run.phase)) setRun(togglePause(run));
});
stage.addEventListener("contextmenu", (event) => event.preventDefault());
stage.addEventListener("selectstart", (event) => event.preventDefault());

try {
  const module = await import("./scene.js");
  view = module.createView(world, toggleEdge);
  fallback.hidden = true;
} catch (error) {
  console.warn("Three.js view unavailable; using tactical plan", error);
  world.hidden = true;
  fallback.hidden = false;
  fallbackContext = fallback.getContext("2d");
  if (!fallbackContext) $("message").textContent = "当前设备无法绘制图像。可使用下方管段按钮和操作员卡片继续游戏。";
}
render();
window.addEventListener("resize", updateFallback);
window.addEventListener("beforeunload", () => view?.destroy(), { once: true });
