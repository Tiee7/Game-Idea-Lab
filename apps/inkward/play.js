import "../game-guide.js";
import { sound } from "../sound.js";
import { DIRECTIONS, ISLAND_NAMES, UPGRADES, act, chooseUpgrade, createRun, nextWave, restart, start, validateRun } from "./game.js";
import { createArenaView } from "./scene.js";

const $ = (id) => document.getElementById(id);
const SAVE_KEY = "gil-inkward-run-v1";
const BEST_KEY = "gil-inkward-best-v1";
let run = loadRun() || createRun();
let paused = run.phase === "play";
let soundsOn = false;
let view;
let pointerStart = null;
let previewDir = null;

function loadRun() {
  try {
    const value = JSON.parse(localStorage.getItem(SAVE_KEY));
    return validateRun(value) ? value : null;
  } catch {
    return null;
  }
}

function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(run)); } catch { /* Play continues if storage is unavailable. */ }
}

function recordBest() {
  try {
    const old = Number(localStorage.getItem(BEST_KEY)) || 0;
    if (run.phase === "won" && run.score > old) localStorage.setItem(BEST_KEY, String(run.score));
  } catch { /* The local record is optional. */ }
}

function phaseLabel() {
  if (paused) return "已暂停";
  return ({ ready: "待开航", play: "回合进行中", "wave-clear": "本波已守", upgrade: "岛间整备", won: "六岛守成", lost: "防线中断" })[run.phase];
}

function overlayText() {
  if (paused) return { kicker: "ROUTE PAUSED", title: "岛战已暂停", copy: "继续后从当前回合接着走，页面刷新也会保留进度。", button: "继续守岛　→" };
  if (run.phase === "ready") return { kicker: "ISLAND 01 / INK GATE", title: "信标待守", copy: "拖出方向，沿直线滑行。撞开敌人，把它推过反相砖，再借地形完成击倒。", button: "开始守岛　→" };
  if (run.phase === "wave-clear") return { kicker: `${ISLAND_NAMES[run.chapter].toUpperCase()} / WAVE ${run.wave + 1} CLEAR`, title: "这一波守住了", copy: `${run.message} 下一波敌序会先显示在右侧。`, button: "进入下一波　→" };
  if (run.phase === "upgrade") return { kicker: `${ISLAND_NAMES[run.chapter].toUpperCase()} SECURED`, title: "选择岛间整备", copy: `${run.message} 三种整备会改变后续路线。`, button: "选择一项整备" };
  if (run.phase === "won") return { kicker: "SIX ISLANDS / ROUTE SECURED", title: "墨潮已退", copy: `${run.result} 最高纪录 ${Math.max(run.score, readBest())}。`, button: "再航一次　↻" };
  return { kicker: "ROUTE LOST / REASSESS", title: "信标沉入墨潮", copy: `${run.result} 重开会从第一座岛开始；试着先打断逼近信标的突袭者。`, button: "重新开航　↻" };
}

function readBest() {
  try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch { return 0; }
}

function renderOverlay() {
  const visible = paused || ["ready", "wave-clear", "upgrade", "won", "lost"].includes(run.phase);
  const dialog = $("overlay");
  if (visible && !dialog.open) dialog.showModal();
  if (!visible && dialog.open) dialog.close();
  if (!visible) return;
  const copy = overlayText();
  $("overlay-kicker").textContent = copy.kicker;
  $("overlay-title").textContent = copy.title;
  $("overlay-copy").textContent = copy.copy;
  $("primary").textContent = copy.button;
  const upgrade = run.phase === "upgrade" && !paused;
  $("upgrade-options").hidden = !upgrade;
  $("primary").hidden = upgrade;
}

function renderOrders() {
  const host = $("orders");
  host.replaceChildren();
  if (!run.enemies.length) {
    const empty = document.createElement("p");
    empty.className = "order-empty";
    empty.textContent = run.phase === "wave-clear" ? "敌序已清空" : "暂无敌人";
    host.append(empty);
    return;
  }
  for (const enemy of [...run.enemies].sort((a, b) => a.order - b.order)) {
    const row = document.createElement("div");
    row.className = "order-row";
    const phase = document.createElement("i");
    phase.className = `phase-swatch ${enemy.shield}`;
    const text = document.createElement("span");
    text.textContent = `${String(enemy.order).padStart(2, "0")} · ${enemy.name}`;
    const intent = document.createElement("b");
    intent.textContent = enemy.stunned ? "失衡" : enemy.role === "raider" ? "→ 信标" : "→ 守岛者";
    row.append(phase, text, intent);
    host.append(row);
  }
}

function render() {
  $("phase").textContent = phaseLabel();
  $("island").textContent = ISLAND_NAMES[run.chapter];
  $("wave").textContent = `${String(run.wave + 1).padStart(2, "0")} / 03`;
  $("chapter-count").textContent = `${String(run.chapter + 1).padStart(2, "0")} / 06 岛`;
  $("core").textContent = `${"● ".repeat(run.core)}${"○ ".repeat(Math.max(0, 3 - run.core))}`.trim();
  $("core").setAttribute("aria-label", `信标耐久 ${run.core}/3`);
  $("budget").textContent = String(run.budget).padStart(2, "0");
  $("glide").textContent = String(run.glide).padStart(2, "0");
  $("operator-health").textContent = `守岛者 ${"● ".repeat(run.player.hearts)}${"○ ".repeat(Math.max(0, 3 - run.player.hearts))}`.trim();
  $("focus").textContent = `洞察 ${run.focus}`;
  $("message").textContent = paused ? "岛战已暂停。继续后从当前回合接着走。" : run.message;
  $("order-count").textContent = run.forecast.length ? "预读已展开" : `${run.enemies.length} 个行动序列`;
  renderOrders();
  const active = run.phase === "play" && !paused;
  document.querySelectorAll("[data-dir]").forEach((button) => { button.disabled = !active; });
  $("scan").disabled = !active || run.focus <= 0;
  $("pause").disabled = !["play"].includes(run.phase);
  $("pause").textContent = paused ? "继续" : "暂停";
  renderOverlay();
  view?.update({ ...run, paused, preview: previewDir });
}

function playCue(before, after) {
  if (!soundsOn || before.message === after.message) return;
  if (after.phase === "lost") sound("hurt");
  else if (after.phase === "wave-clear" || after.phase === "won") sound("kill");
  else if (after.message.includes("护甲崩开")) sound("parry");
  else sound("select");
}

function apply(next) {
  if (next === run) return false;
  const before = run;
  run = next;
  playCue(before, run);
  recordBest();
  save();
  render();
  return true;
}

function slide(dir) {
  previewDir = null;
  apply(act(run, { type: "slide", dir }));
}

function startOrContinue() {
  if (paused) {
    paused = false;
    render();
    return;
  }
  if (run.phase === "ready") apply(start(run));
  else if (run.phase === "wave-clear") apply(nextWave(run));
  else if (run.phase === "won" || run.phase === "lost") reset();
}

function reset() {
  run = restart();
  paused = false;
  save();
  render();
}

function togglePause() {
  if (run.phase !== "play") return;
  paused = !paused;
  save();
  render();
}

$("primary").addEventListener("click", startOrContinue);
document.querySelectorAll("[data-dir]").forEach((button) => button.addEventListener("click", () => slide(button.dataset.dir)));
$("scan").addEventListener("click", () => apply(act(run, { type: "scan" })));
$("pause").addEventListener("click", togglePause);
$("restart").addEventListener("click", reset);
document.querySelectorAll("[data-upgrade]").forEach((button) => button.addEventListener("click", () => apply(chooseUpgrade(run, button.dataset.upgrade))));
$("sound").addEventListener("click", () => {
  soundsOn = !soundsOn;
  $("sound").textContent = `音效 ${soundsOn ? "开" : "关"}`;
  $("sound").setAttribute("aria-pressed", String(soundsOn));
});

$("board").addEventListener("pointerdown", (event) => {
  if (run.phase !== "play" || paused) return;
  pointerStart = { x: event.clientX, y: event.clientY, pointerId: event.pointerId };
  $("board").setPointerCapture(event.pointerId);
});
$("board").addEventListener("pointermove", (event) => {
  if (!pointerStart || pointerStart.pointerId !== event.pointerId) return;
  const dx = event.clientX - pointerStart.x;
  const dy = event.clientY - pointerStart.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 12) return;
  previewDir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "E" : "W") : (dy > 0 ? "S" : "N");
  view?.update({ ...run, paused, preview: previewDir });
});
$("board").addEventListener("pointerup", (event) => {
  if (!pointerStart || pointerStart.pointerId !== event.pointerId) return;
  const dx = event.clientX - pointerStart.x;
  const dy = event.clientY - pointerStart.y;
  pointerStart = null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) {
    previewDir = null;
    view?.update({ ...run, paused, preview: previewDir });
    return;
  }
  slide(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "E" : "W") : (dy > 0 ? "S" : "N"));
});

window.addEventListener("keydown", (event) => {
  if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
  const key = event.key.toLowerCase();
  const keys = { w: "N", arrowup: "N", d: "E", arrowright: "E", s: "S", arrowdown: "S", a: "W", arrowleft: "W" };
  if (keys[key]) {
    event.preventDefault();
    slide(keys[key]);
  } else if (key === "p" || key === "escape") {
    event.preventDefault();
    togglePause();
  } else if (key === "i") {
    event.preventDefault();
    apply(act(run, { type: "scan" }));
  }
});

view = createArenaView($("board"));
render();
