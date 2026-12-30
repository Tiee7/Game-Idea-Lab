import "../game-guide.js";
import { sound } from "../sound.js";
import { createScene } from "./scene.js";
import {
  beginLoop,
  chooseCaptain,
  closeLoop,
  createRun,
  pathReadyToClose,
  scanPair,
  selectPair,
  speciesInfo,
  start,
  statusFor,
  stepPath,
  undoPath,
  cancelLoop,
} from "./game.js";

const $ = (id) => document.getElementById(id);
const STORAGE_KEY = "game-idea-lab-ringweld-104";
const DIRECTIONS = ["up", "left", "right", "down"];
let scene;
let paused = false;
let state = loadRun();

function loadRun() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (stored && stored.seed && ["ready", "build", "choose-captain", "won", "lost"].includes(stored.phase)
      && Array.isArray(stored.pairs) && Array.isArray(stored.collected)) return stored;
  } catch {}
  return createRun(104);
}

function saveRun() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
}

function pairCost(pair) {
  const width = Math.max(...pair.cells.map((cell) => cell.x)) - Math.min(...pair.cells.map((cell) => cell.x)) + 1;
  const height = Math.max(...pair.cells.map((cell) => cell.y)) - Math.min(...pair.cells.map((cell) => cell.y)) + 1;
  return 2 * (width + height);
}

function captainText(species) {
  if (!species) return "队长能力待识纹";
  return species.gift;
}

function formatPair(pair) {
  const species = speciesInfo(pair.speciesId);
  const count = pair.cells.length;
  const mark = pair.revealed ? species.name.slice(0, 1) : "?";
  const name = pair.revealed ? species.name : "未识纹灵契";
  const passive = pair.revealed ? captainText(species) : "识纹后查看队长能力";
  const detail = pair.captured
    ? "双生已入册"
    : pair.escaped
      ? "本波结束时离开"
      : `${count} 只 · 估计 ${pairCost(pair)} 段`;
  return { species, mark, name, passive, detail };
}

function renderPairs() {
  const list = $("pair-list");
  list.replaceChildren();
  for (const pair of state.pairs) {
    const info = formatPair(pair);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "pair-card";
    button.dataset.pair = pair.id;
    button.setAttribute("aria-pressed", String(state.selectedPair === pair.id));
    button.disabled = paused || state.phase !== "build" || pair.captured || pair.escaped;
    if (state.selectedPair === pair.id) button.classList.add("selected");
    if (pair.captured) button.classList.add("captured");
    if (pair.escaped) button.classList.add("escaped");
    const top = document.createElement("span");
    top.className = "pair-top";
    const mark = document.createElement("span");
    mark.className = "pair-mark";
    mark.textContent = info.mark;
    const name = document.createElement("strong");
    name.textContent = info.name;
    top.append(mark, name);
    const detail = document.createElement("span");
    detail.textContent = info.detail;
    const passive = document.createElement("small");
    passive.textContent = info.passive;
    button.append(top, detail, passive);
    button.addEventListener("click", () => update(selectPair(state, pair.id), "select"));
    list.append(button);
  }
}

function renderCaptains() {
  const list = $("captain-list");
  list.replaceChildren();
  for (const pair of state.collected) {
    const species = speciesInfo(pair.speciesId);
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.captainPair = pair.pairId;
    button.innerHTML = "";
    const title = document.createElement("strong");
    title.textContent = `领队 · ${species.name}`;
    const passive = document.createElement("span");
    passive.textContent = species.gift;
    button.append(title, passive);
    button.addEventListener("click", () => update(chooseCaptain(state, pair.pairId), "rune"));
    list.append(button);
  }
}

function routeLength() {
  if (!state.path.length) {
    const target = state.pairs.find((pair) => pair.id === state.selectedPair);
    return target ? pairCost(target) : null;
  }
  if (pathReadyToClose(state)) return state.path.length;
  const tip = state.path.at(-1);
  return state.path.length + Math.max(0, Math.abs(tip.x - state.path[0].x) + Math.abs(tip.y - state.path[0].y) - 1);
}

function render() {
  $("wave").textContent = statusFor(state);
  $("wire").textContent = `${state.wire} / ${state.maxWire}`;
  $("collected-count").textContent = `${state.collected.length} / 6`;
  $("message").textContent = state.message;
  $("start-layer").hidden = state.phase !== "ready";
  $("pause-layer").hidden = !paused;
  const terminal = state.phase === "won" || state.phase === "lost";
  $("result-layer").hidden = !terminal;
  $("captain-panel").hidden = state.phase !== "choose-captain";
  $("captain-panel").setAttribute("aria-hidden", String(state.phase !== "choose-captain"));
  $("pause").disabled = state.phase === "ready" || terminal;
  $("pause").setAttribute("aria-pressed", String(paused));
  $("pause").textContent = paused ? "继续" : "暂停";
  const interactive = state.phase === "build" && !paused;
  $("scan").disabled = !interactive || state.scansLeft <= 0 || !state.selectedPair || state.path.length > 0
    || state.pairs.find((pair) => pair.id === state.selectedPair)?.revealed !== false;
  $("scan").textContent = state.scansLeft > 0 ? `识纹 ${state.scansLeft} / 波` : "本波已识纹";
  $("build-loop").disabled = !interactive || !state.selectedPair || state.path.length > 0;
  $("undo").disabled = !interactive || state.path.length <= 1;
  $("cancel-loop").disabled = !interactive || state.path.length === 0;
  $("close-loop").disabled = !interactive || !pathReadyToClose(state);
  for (const direction of DIRECTIONS) $(`move-${direction}`).disabled = !interactive || !state.path.length;
  const target = state.pairs.find((pair) => pair.id === state.selectedPair);
  $("route-label").textContent = target
    ? `目标：${target.revealed ? speciesInfo(target.speciesId).name : "未识纹灵契"} · 围住两只，别夹入其他对象。`
    : "选择谱系，再开始搭线。";
  const length = routeLength();
  $("route-cost").textContent = length === null ? "闭环所需线材：—" : `闭环估计 ${length} 段 · 当前线轴 ${state.wire} 段`;
  if (terminal) {
    $("result-kicker").textContent = state.phase === "won" ? "栖境记录 · 三波完成" : "栖境记录 · 远征中止";
    $("result-title").textContent = state.phase === "won" ? "灵境已安置" : "热口突破围场";
    $("result-copy").textContent = state.phase === "won"
      ? `你收录了 ${state.collected.length} 组双生灵兽，带回 ${state.score} 点栖境记录。新种子会改变异兽、铜炉和热口的位置。`
      : `本次带回 ${state.collected.length} 组灵契。重新远征会更换种子，并改变围捕顺序。`;
  }
  renderPairs();
  renderCaptains();
  if (scene) scene.draw(state, paused);
}

function update(next, event = "select") {
  if (next === state) return;
  const priorPhase = state.phase;
  const priorCount = state.collected.length;
  state = next;
  saveRun();
  if (state.phase === "lost") sound("loss");
  else if (state.phase === "won") sound("win");
  else if (state.phase !== priorPhase && state.phase === "choose-captain") sound("rune");
  else if (state.collected.length > priorCount) sound("rune");
  else sound(event);
  render();
}

function begin() {
  paused = false;
  update(start(state), "rune");
}

function reset() {
  if (state.phase !== "ready" && state.phase !== "won" && state.phase !== "lost") {
    if (!window.confirm("换种子会结束当前远征，确定重开吗？")) return;
  }
  paused = false;
  state = createRun(state.seed + 1);
  saveRun();
  render();
}

function doStep(direction) {
  if (paused || state.phase !== "build") return;
  if (!state.path.length) {
    const begun = beginLoop(state);
    if (begun === state) return;
    update(stepPath(begun, direction), "select");
  } else {
    update(stepPath(state, direction), "select");
  }
}

function doClose() {
  if (paused) return;
  update(closeLoop(state), "rune");
}

function togglePause() {
  if (state.phase === "ready" || state.phase === "won" || state.phase === "lost") return;
  paused = !paused;
  if (!paused) saveRun();
  render();
}

$("start").addEventListener("click", begin);
$("reset").addEventListener("click", reset);
$("result-retry").addEventListener("click", reset);
$("pause").addEventListener("click", togglePause);
$("resume").addEventListener("click", togglePause);
$("scan").addEventListener("click", () => update(scanPair(state), "rune"));
$("build-loop").addEventListener("click", () => update(beginLoop(state), "select"));
$("close-loop").addEventListener("click", doClose);
$("undo").addEventListener("click", () => update(undoPath(state), "select"));
$("cancel-loop").addEventListener("click", () => update(cancelLoop(state), "select"));
for (const direction of DIRECTIONS) $(`move-${direction}`).addEventListener("click", () => doStep(direction));

document.addEventListener("keydown", (event) => {
  if (event.target instanceof Element && event.target.closest("input,textarea,select,[contenteditable=true]")) return;
  const key = event.key.toLowerCase();
  const keys = { arrowup: "up", w: "up", arrowdown: "down", s: "down", arrowleft: "left", a: "left", arrowright: "right", d: "right" };
  if (key === "p") { event.preventDefault(); togglePause(); return; }
  if (key === "escape") {
    if (state.path.length) update(cancelLoop(state), "select");
    else if (paused) togglePause();
    return;
  }
  if (key === "backspace") { event.preventDefault(); update(undoPath(state), "select"); return; }
  if (key === "enter") {
    event.preventDefault();
    if (state.phase === "ready") begin();
    else if (pathReadyToClose(state)) doClose();
    else if (state.phase === "build" && !state.path.length && state.selectedPair) update(beginLoop(state), "select");
    return;
  }
  if (keys[key]) { event.preventDefault(); doStep(keys[key]); }
  if (key === "r" && (state.phase === "won" || state.phase === "lost")) reset();
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden && state.phase === "build" && !paused) {
    paused = true;
    saveRun();
    render();
  }
});

try {
  scene = createScene($("arena"));
  $("arena").dataset.engine = "three";
  $("start").disabled = false;
  $("start").textContent = "开始远征";
  render();
} catch (error) {
  console.error(error);
  $("message").textContent = "立体围场无法启动。请换用支持 WebGL 2 的现代浏览器后重试。";
  $("start").disabled = true;
}

if (state.phase === "build" || state.phase === "choose-captain") paused = true;
saveRun();
render();
window.addEventListener("pagehide", saveRun);

export { state };
