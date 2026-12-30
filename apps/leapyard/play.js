import { sound } from "../sound.js";
import {
  chapterNames,
  chooseUpgrade,
  create,
  legalMoves,
  order,
  retryChapter,
  safeLoad,
  start,
  togglePause,
  levels,
} from "./game.js";

const $ = (id) => document.getElementById(id);
const board = $("board");
const rails = $("rails");
const stations = $("stations");
const cargo = $("cargo");
const train = $("train");
const moveHints = $("move-hints");
const saveKey = "leapyard-campaign-v1";
const bestKey = "leapyard-best-v1";
const stride = 104;
const margin = 72;
let s = restore() || create();
let selected = false;
let surveyMode = false;
let keyboardTarget = null;
let pointer = null;
let pendingBoardClick = null;
let best = readBest();

function restore() {
  try { return safeLoad(localStorage.getItem(saveKey) || ""); } catch { return null; }
}
function readBest() {
  try { return Number(localStorage.getItem(bestKey)) || 0; } catch { return 0; }
}
function persist() {
  try { localStorage.setItem(saveKey, JSON.stringify(s)); } catch {}
}
function position(pos) {
  return { x: margin + (pos % 5) * stride, y: margin + Math.floor(pos / 5) * stride };
}
function stationName(pos) {
  return `${String.fromCharCode(65 + pos % 5)}${Math.floor(pos / 5) + 1}`;
}
function renderRails() {
  const lines = [];
  for (let row = 0; row < 5; row++) for (let col = 0; col < 4; col++) {
    const a = position(row * 5 + col), b = position(row * 5 + col + 1);
    lines.push(`<line class="rail-tie" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/><line class="rail" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/>`);
  }
  for (let row = 0; row < 4; row++) for (let col = 0; col < 5; col++) {
    const a = position(row * 5 + col), b = position((row + 1) * 5 + col);
    lines.push(`<line class="rail-tie" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/><line class="rail" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/>`);
  }
  rails.innerHTML = lines.join("");
}
function stationMarkup(pos) {
  const p = position(pos);
  const shade = (pos % 5 + Math.floor(pos / 5)) % 2 ? "bay-dark" : "bay-light";
  const suspect = s.suspects.includes(pos);
  const known = s.revealed.includes(pos);
  const isFault = known && pos === s.fault;
  const state = suspect
    ? isFault ? (s.repaired ? "repaired" : "fault") : known ? "safe" : "suspect"
    : pos === s.exit ? "exit" : "";
  const klass = ["station", shade, state, selected && s.train === pos ? "active" : ""].filter(Boolean).join(" ");
  const label = stationName(pos);
  const marker = suspect
    ? known ? (isFault ? (s.repaired ? "✓" : "×") : "·") : "?"
    : pos === s.exit ? "OUT" : label;
  const markClass = suspect ? "suspect-mark" : pos === s.exit ? "exit-mark" : "station-label";
  const special = pos === s.exit ? `<circle class="exit-mark" cx="${p.x}" cy="${p.y}" r="27"/>` : "";
  return `<g><rect class="${klass}" data-cell="${pos}" x="${p.x - 36}" y="${p.y - 36}" width="72" height="72" rx="12"/><text class="${markClass}" x="${p.x}" y="${p.y}">${marker}</text>${special}</g>`;
}
function cargoMarkup(pos, index) {
  const p = position(pos);
  return `<g class="cargo-car" transform="translate(${p.x} ${p.y})" aria-label="货车 ${stationName(pos)}"><rect class="cargo-shell" x="-24" y="-20" width="48" height="40" rx="6"/><path class="cargo-rib" d="M-11-16v32M0-16v32M11-16v32"/><text class="cargo-tag" y="1">${String(index + 1).padStart(2, "0")}</text><circle cx="-14" cy="23" r="4" fill="#131a1e"/><circle cx="14" cy="23" r="4" fill="#131a1e"/></g>`;
}
function trainMarkup() {
  const p = position(s.train);
  return `<g class="train-icon" data-train="true" transform="translate(${p.x} ${p.y})" aria-label="机车 ${stationName(s.train)}"><path class="train-body" d="M-28 15V-3l10-12h28l18 12v18z"/><path class="train-window" d="M-11-9h13v12h-13zM6-9h8l8 7v5H6z"/><circle class="train-wheel" cx="-15" cy="17" r="6"/><circle class="train-wheel" cx="15" cy="17" r="6"/><text class="train-label" x="0" y="10">YD</text></g>`;
}
function renderBoard() {
  stations.innerHTML = Array.from({ length: 25 }, (_, pos) => stationMarkup(pos)).join("");
  cargo.innerHTML = s.cargo.map(cargoMarkup).join("");
  train.innerHTML = trainMarkup();
  const choices = legalMoves(s);
  moveHints.innerHTML = choices.map((move) => {
    const p = position(move.to);
    return `<circle class="move-ring ${keyboardTarget === move.to ? "keyboard-target" : ""}" data-cell="${move.to}" cx="${p.x}" cy="${p.y}" r="30"/>`;
  }).join("");
}
function upgradeChoices() {
  const box = $("upgrades");
  box.replaceChildren();
  for (const [id, title, description] of [
    ["capacity", "扩容班表", "后续每章多一班，容错更大。"],
    ["scanner", "校准扫描器", "后续每章第一次探测不占班次。"],
  ]) {
    const button = document.createElement("button");
    button.dataset.upgrade = id;
    button.innerHTML = `<b>${title}</b><span>${description}</span>`;
    box.append(button);
  }
}
function refresh() {
  const yard = $("yard");
  yard.dataset.phase = s.phase;
  yard.dataset.turn = String(s.turn);
  yard.dataset.cargo = String(s.cargo.length);
  yard.dataset.trainPos = String(s.train);
  yard.dataset.revealed = String(s.revealed.length);
  yard.dataset.repaired = String(s.repaired);
  yard.dataset.shifts = String(s.shifts);
  yard.dataset.chapter = String(s.chapter);
  const level = levels[s.chapter];
  const operator = s.turn ? "调度员 B" : "调度员 A";
  $("chapter-no").textContent = `${String(s.chapter + 1).padStart(2, "0")} / 04`;
  $("chapter-title").textContent = chapterNames[s.chapter];
  $("hud-chapter").textContent = chapterNames[s.chapter];
  $("hud-phase").textContent = s.phase === "live" ? "正在调度" : s.phase === "paused" ? "已暂停" : "待开班";
  $("round-title").textContent = operator;
  $("operator").textContent = operator;
  $("operator-copy").textContent = surveyMode
    ? "选一处黄纹候选站，查看断轨报告。"
    : "越过相邻货车，落到两格外的空站并清货。";
  $("cargo-count").textContent = String(s.cargo.length).padStart(2, "0");
  $("score").textContent = String(s.score).padStart(4, "0");
  $("best").textContent = best ? String(best).padStart(4, "0") : "—";
  $("shifts-used").textContent = String(s.shifts);
  $("shifts-limit").textContent = String(s.shiftLimit);
  $("shift-fill").style.width = `${Math.min(100, s.shifts / s.shiftLimit * 100)}%`;
  $("upgrade-title").textContent = s.freeSurvey ? `免费探测 · ${s.extraShifts ? "+" + s.extraShifts + " 班" : "基础班表"}` : s.extraShifts ? `扩容 +${s.extraShifts} 班` : "基础班表";
  const suspectBox = $("suspects");
  suspectBox.replaceChildren(...s.suspects.map((pos) => {
    const card = document.createElement("div");
    card.className = "suspect-card";
    const icon = document.createElement("i");
    const text = document.createElement("span");
    text.textContent = stationName(pos);
    if (s.revealed.includes(pos)) {
      if (pos === s.fault) {
        card.classList.add(s.repaired ? "safe" : "fault");
        icon.textContent = s.repaired ? "✓" : "×";
        text.textContent += s.repaired ? " · 已检修" : " · 断轨";
      } else {
        card.classList.add("safe");
        icon.textContent = "·";
        text.textContent += " · 正常";
      }
    } else icon.textContent = "?";
    card.append(icon, text);
    return card;
  }));
  $("signal-hint").textContent = !s.revealed.length
    ? "未探测：落入故障站会立即停运。"
    : s.repaired ? "断轨已检修，可以放心通过。" : `已定位 ${stationName(s.fault)} 断轨，检修后再落点。`;
  $("repair").disabled = s.phase !== "live" || !s.revealed.includes(s.fault) || s.repaired;
  $("survey").disabled = s.phase !== "live" || s.revealed.length > 0;
  $("survey").classList.toggle("active", surveyMode);
  $("pause").disabled = !["live", "paused"].includes(s.phase);
  $("pause").textContent = s.phase === "paused" ? "继续" : "暂停";
  const veil = $("veil");
  veil.hidden = s.phase === "live";
  const ready = s.phase === "ready";
  const paused = s.phase === "paused";
  const interlude = s.phase === "interlude";
  const won = s.phase === "won";
  const lost = s.phase === "lost";
  $("state-code").textContent = won ? "CAMPAIGN · COMPLETE" : lost ? `SHIFT ${String(s.chapter + 1).padStart(2, "0")} · STOPPED` : interlude ? `CHAPTER ${String(s.chapter + 1).padStart(2, "0")} · EXPANSION` : "YARD 054 · INTAKE";
  $("state-title").textContent = ready ? "接下第一班货单" : paused ? "调度暂存" : interlude ? `${chapterNames[s.chapter]}已清场` : won ? "四座货场全部交付" : lost ? (s.reason === "hazard" ? "断轨导致停运" : s.reason === "exit" ? "机车错过出库线" : "班次没有清完货场") : "";
  $("state-message").textContent = ready ? "两处候选站中藏着一处断轨。留两班给探测和检修。" : paused ? "工场与货单已冻结，可以从这里继续。" : interlude ? `余班折算成 ${Math.max(0, s.shiftLimit - s.shifts)} 点维护资金。选择一项扩建后进入下一座货场。` : won ? `四章线路稳定交付。最终得分 ${s.score}，纪录保存在本机。` : lost ? s.message : "";
  $("launch").hidden = interlude;
  $("launch").textContent = ready ? "开始调度" : paused ? "继续调度" : won ? "新开战役" : "重试本章";
  $("launch").disabled = false;
  $("upgrades").hidden = !interlude;
  if (interlude) upgradeChoices();
  const active = s.phase === "live";
  if (active) $("log").textContent = surveyMode ? "点选带黄纹的候选站探测信号。" : s.message;
  else $("log").textContent = s.message;
  renderBoard();
}

function commit(command) {
  if (!order(s, command)) {
    $("log").textContent = "这条线路不成立：落点须为空，且中间必须有一节货车。";
    return false;
  }
  if (s.phase === "won" && s.score > best) {
    best = s.score;
    try { localStorage.setItem(bestKey, String(best)); } catch {}
  }
  if (command.type === "survey") sound("cast");
  else if (command.type === "repair") sound("lock");
  else sound(s.phase === "lost" ? "loss" : "hit");
  selected = false;
  surveyMode = false;
  keyboardTarget = null;
  persist();
  refresh();
  return true;
}

function handleCell(pos, fromTrain = false) {
  if (s.phase !== "live") return;
  if (surveyMode) {
    if (!s.suspects.includes(pos)) {
      $("log").textContent = "探测目标须是两处黄纹候选站之一。";
      return;
    }
    commit({ type: "survey", pos });
    return;
  }
  if (fromTrain || pos === s.train) {
    selected = true;
    keyboardTarget = null;
    refresh();
    return;
  }
  if (!selected) {
    $("log").textContent = "先选机车，或直接拖动机车到高亮落点。";
    return;
  }
  const move = legalMoves(s).find((candidate) => candidate.to === pos);
  if (move) commit(move);
  else $("log").textContent = "不是合法落点。机车须越过一节货车，落在两格外的空站。";
}

function cellFromPointer(event) {
  const point = board.createSVGPoint();
  point.x = event.clientX;
  point.y = event.clientY;
  const p = point.matrixTransform(board.getScreenCTM().inverse());
  const x = Math.round((p.x - margin) / stride);
  const y = Math.round((p.y - margin) / stride);
  return x >= 0 && x < 5 && y >= 0 && y < 5 ? y * 5 + x : -1;
}
board.addEventListener("pointerdown", (event) => {
  if (s.phase !== "live") return;
  event.preventDefault();
  const unit = event.target.closest?.("[data-train]");
  const cell = event.target.closest?.("[data-cell]");
  pointer = { id: event.pointerId, train: !!unit, cell: cell ? Number(cell.dataset.cell) : -1, x: event.clientX, y: event.clientY, moved: false };
  board.setPointerCapture(event.pointerId);
});
board.addEventListener("pointermove", (event) => {
  if (pointer?.id === event.pointerId && pointer.train)
    pointer.moved ||= Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) > 9;
});
board.addEventListener("pointerup", (event) => {
  event.preventDefault();
  if (!pointer || pointer.id !== event.pointerId) return;
  pendingBoardClick = { x: event.clientX, y: event.clientY, at: performance.now() };
  const gesture = pointer;
  pointer = null;
  const target = gesture.moved ? cellFromPointer(event) : (gesture.cell >= 0 ? gesture.cell : cellFromPointer(event));
  if (gesture.moved && gesture.train && !surveyMode) {
    const move = legalMoves(s).find((candidate) => candidate.to === target);
    if (move) commit(move);
    else $("log").textContent = "拖动没有命中合法落点。可以先点机车，再点高亮站。";
  } else handleCell(target, gesture.train);
});
board.addEventListener("pointercancel", () => { pointer = null; });
document.addEventListener("click", (event) => {
  if (!pendingBoardClick || event.detail === 0) return;
  const sameGesture = performance.now() - pendingBoardClick.at < 900
    && Math.hypot(event.clientX - pendingBoardClick.x, event.clientY - pendingBoardClick.y) < 8;
  pendingBoardClick = null;
  if (sameGesture) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }
}, true);

$("survey").onclick = () => {
  if (s.phase !== "live" || s.revealed.length) return;
  surveyMode = !surveyMode;
  selected = false;
  refresh();
};
$("repair").onclick = () => commit({ type: "repair" });
$("pause").onclick = () => {
  if (togglePause(s)) { selected = false; surveyMode = false; persist(); refresh(); }
};
$("launch").onclick = () => {
  if (s.phase === "won") s = create((Date.now() >>> 0));
  else if (s.phase === "lost") retryChapter(s);
  else start(s);
  selected = false;
  surveyMode = false;
  persist();
  refresh();
};
$("restart").onclick = () => {
  s = create((Date.now() >>> 0));
  selected = false;
  surveyMode = false;
  persist();
  refresh();
};
$("upgrades").addEventListener("click", (event) => {
  const upgrade = event.target.closest?.("[data-upgrade]")?.dataset.upgrade;
  if (!upgrade || !chooseUpgrade(s, upgrade)) return;
  selected = false;
  surveyMode = false;
  persist();
  refresh();
});
document.addEventListener("keydown", (event) => {
  if (document.querySelector("dialog[open]") || event.target.closest?.("button,textarea,input,summary,select")) return;
  if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "KeyR", "KeyF", "KeyP"].includes(event.code)) event.preventDefault();
  if (event.code === "KeyP") {
    if (togglePause(s)) { selected = false; surveyMode = false; persist(); refresh(); }
    return;
  }
  if (event.code === "KeyR") { $("survey").click(); return; }
  if (event.code === "KeyF") { $("repair").click(); return; }
  if (s.phase !== "live") return;
  if (event.code === "Space" && keyboardTarget !== null) {
    const move = legalMoves(s).find((candidate) => candidate.to === keyboardTarget);
    if (move) commit(move);
    return;
  }
  const delta = { ArrowUp: -10, ArrowDown: 10, ArrowLeft: -2, ArrowRight: 2 }[event.code];
  if (delta === undefined) return;
  const from = s.train;
  const to = from + delta;
  const wraps = (event.code === "ArrowLeft" && from % 5 < 2) || (event.code === "ArrowRight" && from % 5 > 2);
  if (!wraps && legalMoves(s).some((move) => move.to === to)) {
    keyboardTarget = to;
    selected = true;
    refresh();
  }
});
window.addEventListener("blur", () => {
  if (s.phase === "live") { togglePause(s); selected = false; surveyMode = false; persist(); refresh(); }
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && s.phase === "live") { togglePause(s); selected = false; surveyMode = false; persist(); refresh(); }
});

renderRails();
refresh();
