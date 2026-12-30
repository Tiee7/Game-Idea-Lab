import "../fullscreen.js";
import {
  LEVELS, createRun, currentScan, deployDecoy, legalMoves, move, nextWave, reset,
  rotateShutter, start, validate,
} from "./game.js";
import { createView } from "./scene.js";
import { sound } from "../sound.js";

const $ = (selector) => document.querySelector(selector);
const SAVE_KEY = "game-idea-lab.blindshift.v1";
const stage = $("#stage");
const canvas = $("#world");
const fallback = $("#fallback");
let run = load();
let paused = run.status === "playing";
let decoyMode = false;
let view;

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (validate(saved)) return saved;
  } catch {}
  return createRun();
}

function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(run)); } catch {}
}

function delta(a, b) {
  const [ax, ay] = a.split(",").map(Number);
  const [bx, by] = b.split(",").map(Number);
  return { x: bx - ax, y: by - ay, distance: Math.abs(ax - bx) + Math.abs(ay - by) };
}

function neighborName(cell) {
  const moveBy = delta(run.position, cell);
  if (moveBy.x > 0) return "东向工段";
  if (moveBy.x < 0) return "西向工段";
  if (moveBy.y > 0) return "南向工段";
  return "北向工段";
}

function legalDecoyCells() {
  const level = LEVELS[run.wave];
  const pos = run.position.split(",").map(Number);
  const cells = [];
  for (let y = 0; y < level.height; y++) for (let x = 0; x < level.width; x++) {
    const cell = `${x},${y}`;
    const distance = Math.abs(pos[0] - x) + Math.abs(pos[1] - y);
    if (cell !== run.position && distance <= 3 && !level.walls.includes(cell)) cells.push(cell);
  }
  return cells;
}

function updateRelays() {
  const list = $("#relay-list");
  const level = LEVELS[run.wave];
  list.replaceChildren();
  level.relays.forEach((cell, index) => {
    const item = document.createElement("span");
    item.className = "relay-chip";
    item.dataset.found = String(run.found.includes(cell));
    const icon = document.createElement("i");
    icon.textContent = run.found.includes(cell) ? "✓" : String(index + 1).padStart(2, "0");
    const label = document.createElement("b");
    label.textContent = `黑匣 ${cell}`;
    item.append(icon, label);
    list.append(item);
  });
}

function updateMoves() {
  const list = $("#move-list");
  list.replaceChildren();
  if (run.status !== "playing" || paused) return;
  const destinations = decoyMode ? legalDecoyCells() : legalMoves(run);
  for (const cell of destinations) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.cell = cell;
    button.textContent = decoyMode ? `诱饵落点 ${cell}` : `${neighborName(cell)} · ${cell}`;
    button.addEventListener("click", () => actAt(cell));
    list.append(button);
  }
  if (!destinations.length) {
    const empty = document.createElement("span");
    empty.className = "tool-status";
    empty.textContent = decoyMode ? "没有可投放的落点。" : "没有可行的相邻工段。";
    list.append(empty);
  }
}

function showOverlay() {
  const overlay = $("#overlay");
  const title = $("#overlay-title");
  const copy = $("#overlay-copy");
  const startButton = $("#start");
  const nextButton = $("#next");
  overlay.hidden = run.status === "playing" && !paused;
  startButton.hidden = run.status === "cleared";
  nextButton.hidden = run.status !== "cleared";

  if (paused) {
    title.textContent = "暂停扫描";
    copy.textContent = "扫描停在当前提示格；继续后再执行下一步。";
    startButton.textContent = "继续行动　→";
  } else if (run.status === "ready") {
    title.textContent = run.wave === 0 ? "带回工厂黑匣" : "整备完成，继续潜入";
    copy.textContent = LEVELS[run.wave].intro;
    startButton.textContent = run.wave === 0 ? "部署操作员　→" : "进入本班　→";
  } else if (run.status === "caught") {
    title.textContent = "巡灯合围";
    copy.textContent = run.message;
    startButton.textContent = "重开当前班　↻";
  } else if (run.status === "stuck") {
    title.textContent = "路线中断";
    copy.textContent = run.message;
    startButton.textContent = "重开当前班　↻";
  } else if (run.status === "cleared") {
    title.textContent = `${LEVELS[run.wave].title} 已撤出`;
    copy.textContent = run.message;
    nextButton.textContent = "进入扩建工段　→";
  } else if (run.status === "won") {
    title.textContent = "三班黑匣全部送出";
    copy.textContent = run.message;
    startButton.textContent = "重新开始战役　↻";
  }
}

function render() {
  const level = LEVELS[run.wave];
  const goalsDone = level.relays.every((cell) => run.found.includes(cell));
  $("#wave").textContent = `${String(run.wave + 1).padStart(2, "0")} / 03`;
  $("#relays").textContent = `${run.found.length} / ${level.relays.length}`;
  $("#alert").textContent = `${run.alert} / 3`;
  $("#alert-meter").dataset.danger = String(run.alert >= 2);
  $("#turn").textContent = String(run.turn).padStart(2, "0");
  $("#shift-title").textContent = level.title;
  $("#mission-title").textContent = level.title;
  $("#mission-copy").textContent = level.intro;
  $("#exit-readout").textContent = goalsDone ? `${level.exit} · 撤离口已开放` : `${level.exit} · 黑匣未齐，尚未开放`;
  $("#position").textContent = `工段 ${run.position}`;
  $("#route-length").textContent = String(run.route.length).padStart(2, "0");
  $("#remaining").textContent = String(level.relays.length - run.found.length);
  $("#scan-readout").textContent = `下一束扫描：${currentScan(run)}`;
  $("#event").textContent = run.message;
  $("#campaign").textContent = run.status === "won" ? "三班完成" : run.status === "cleared" ? `已清班 ${run.wave + 1} / 3` : run.status === "caught" ? "操作员被捕" : run.status === "stuck" ? "路线中断" : run.status === "ready" ? `第 ${run.wave + 1} 班待部署` : paused ? "扫描暂停" : `第 ${run.wave + 1} 班行动中`;
  const shutter = level.shutters[0];
  const shutterState = run.shutters[0];
  const consoleDistance = delta(run.position, level.console).distance;
  $("#rotate").disabled = run.status !== "playing" || paused || consoleDistance > 1;
  $("#rotate-hint").textContent = consoleDistance <= 1
    ? `当前阴影 ${shutter.shield[shutterState.orientation]}；再转后移到 ${shutter.shield[(shutterState.orientation + 1) % shutter.shield.length]}`
    : `控制台 ${level.console} · 靠近一格后操作`;
  $("#decoy").disabled = run.status !== "playing" || paused || run.decoys <= 0;
  $("#decoy").setAttribute("aria-pressed", String(decoyMode));
  $("#decoy-hint").textContent = run.decoys ? `本班 ${run.decoys} 枚；选中后点 3 格内落点` : "本班诱饵已用完";
  $("#pause").disabled = run.status !== "playing";
  $("#pause").setAttribute("aria-pressed", String(paused));
  $("#pause").textContent = paused ? "继续" : "暂停";
  $("#resume").hidden = !paused;
  $("#tool-status").textContent = decoyMode ? "诱饵已就绪：点 3 格内工段转移下一束扫描。" : run.decoys ? "百叶把阴影在两处落点间切换；诱饵可引开下一束扫描。" : "百叶仍可转动；本班诱饵已经用完。";
  stage.dataset.phase = paused ? "paused" : run.status;
  stage.dataset.engine = view?.fallback ? "flat" : "three";
  updateRelays();
  updateMoves();
  showOverlay();
  view?.render(run);
  save();
}

function actAt(cell) {
  if (run.status !== "playing" || paused) return false;
  const oldStatus = run.status;
  const success = decoyMode ? deployDecoy(run, cell) : move(run, cell);
  if (!success) {
    run.message = decoyMode ? "诱饵只能投到 3 格内的空地，且不能落在操作员脚下。" : "这段走廊无法进入，或路线不能折返。行动没有消耗。";
    sound("select");
    render();
    return false;
  }
  if (decoyMode) {
    sound("dodge");
    decoyMode = false;
  } else if (LEVELS[run.wave].relays.includes(cell)) sound("rune");
  else sound("lock");
  if (oldStatus !== run.status && ["caught", "stuck"].includes(run.status)) sound("loss");
  if (run.status === "won") sound("win");
  render();
  return true;
}

function togglePause() {
  if (run.status !== "playing") return;
  paused = !paused;
  decoyMode = false;
  render();
}

function resetCurrent() {
  run = reset(run);
  paused = false;
  decoyMode = false;
  render();
}

function begin() {
  if (paused) {
    paused = false;
  } else if (["caught", "stuck"].includes(run.status)) {
    resetCurrent();
    start(run);
  } else if (run.status === "won") {
    run = createRun(0);
    start(run);
  } else if (run.status === "ready") start(run);
  render();
}

function advanceWave() {
  const next = nextWave(run);
  if (!next) return;
  run = next;
  paused = false;
  decoyMode = false;
  render();
}

view = createView(canvas, fallback, actAt);
$("#start").disabled = false;
$("#start").addEventListener("click", begin);
$("#next").addEventListener("click", advanceWave);
$("#resume").addEventListener("click", () => { paused = false; render(); });
$("#reset").addEventListener("click", resetCurrent);
$("#pause").addEventListener("click", togglePause);
$("#rotate").addEventListener("click", () => {
  if (rotateShutter(run, LEVELS[run.wave].shutters[0].id)) {
    sound("cast"); render();
  }
});
$("#decoy").addEventListener("click", () => {
  if ($("#decoy").disabled) return;
  decoyMode = !decoyMode;
  render();
});

window.addEventListener("keydown", (event) => {
  if (event.target instanceof HTMLElement && ["INPUT", "TEXTAREA", "SELECT"].includes(event.target.tagName)) return;
  const keyName = event.key.toLowerCase();
  if (keyName === "enter") {
    if (run.status === "ready" || paused || ["caught", "stuck", "won"].includes(run.status)) begin();
    else if (run.status === "cleared") advanceWave();
    event.preventDefault(); return;
  }
  if (keyName === "p") { togglePause(); event.preventDefault(); return; }
  if (keyName === "x") { resetCurrent(); event.preventDefault(); return; }
  if (keyName === "r" && run.status === "playing" && !paused) {
    if (rotateShutter(run, LEVELS[run.wave].shutters[0].id)) { sound("cast"); render(); }
    event.preventDefault(); return;
  }
  if (keyName === "f" && run.status === "playing" && !paused) {
    decoyMode = !decoyMode; render(); event.preventDefault(); return;
  }
  const vector = { arrowright: [1, 0], d: [1, 0], arrowleft: [-1, 0], a: [-1, 0], arrowdown: [0, 1], s: [0, 1], arrowup: [0, -1], w: [0, -1] }[keyName];
  if (!vector || run.status !== "playing" || paused) return;
  const [x, y] = run.position.split(",").map(Number);
  actAt(`${x + vector[0]},${y + vector[1]}`);
  event.preventDefault();
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden && run.status === "playing" && !paused) togglePause();
});

window.addEventListener("pagehide", () => view?.dispose());
render();
