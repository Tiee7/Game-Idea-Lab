import { OPERATORS, PHASES, UPGRADES, advance, chooseUpgrade, createRun, pause, restart, selectOperator, start, validateRun } from "./game.js";
import { createArenaView } from "./scene.js";

const $ = (id) => document.getElementById(id);
const SAVE_KEY = "gil-ringblade-run-v1";
const BEST_KEY = "gil-ringblade-best-v1";
const directions = { w: [0, -1], arrowup: [0, -1], s: [0, 1], arrowdown: [0, 1], a: [-1, 0], arrowleft: [-1, 0], d: [1, 0], arrowright: [1, 0] };
const savedRun = readRun();
let run = savedRun ?? createRun();
if (savedRun?.phase === "play") run = { ...savedRun, paused: true };
let angle = -Math.PI / 2;
let view = null;
let attackHeld = false;
let attackRequested = false;
let switchRequested = false;
let polarityRequested = false;
let movementPointer = null;
let stagePointer = null;
let lastFrame = performance.now();
let lastSave = 0;
const keys = new Set();
const heldButtons = new Set();

function readRun() {
  try {
    const value = JSON.parse(localStorage.getItem(SAVE_KEY));
    return validateRun(value) ? value : null;
  } catch { return null; }
}

function readBest() {
  try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch { return 0; }
}

function save(force = false) {
  if (!force && performance.now() - lastSave < 500) return;
  lastSave = performance.now();
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(run)); } catch { /* Save is local and optional. */ }
}

function phaseText() {
  if (run.paused) return "已暂停";
  return ({ ready: "待机", play: "交战中", upgrade: "锻造整备", won: "环炉守成", lost: "防线中断" })[run.phase];
}

function overlayCopy() {
  if (run.paused) return { kicker: "TACTICAL HOLD / PAUSE", title: "火线暂缓", copy: "继续后从当前波接战；进度已保存在此浏览器。", button: "继续作战　→" };
  if (run.phase === "ready") return { kicker: "RINGBLADE / 119 · FOUNDRY SECTOR", title: "炉芯待命", copy: "三条外环导轨已亮。追猎者扑向小队，破炉者直冲炉芯。移动并瞄准，选对操作员与相位再出手。", button: "启动第一波　→" };
  if (run.phase === "upgrade") return { kicker: `WAVE ${String(run.wave + 1).padStart(2, "0")} CLEAR / FORGE WINDOW`, title: "挑一项锻造", copy: `回收 ${run.salvage} 枚熔屑。能量、攻击距离与炉芯修复会改变下一波的处置顺序。`, button: "选择改装" };
  if (run.phase === "won") return { kicker: "THREE WAVES / CORE SECURED", title: "环炉重燃", copy: `${run.result} 最佳纪录 ${Math.max(readBest(), run.score)}。`, button: "再守一轮　↻" };
  return { kicker: "SIGNAL LOST / CORE BREACH", title: "炉芯失守", copy: `${run.result} 重开会恢复第一波与完整队伍。`, button: "重开战役　↻" };
}

function renderOverlay() {
  const show = run.paused || ["ready", "upgrade", "won", "lost"].includes(run.phase);
  const dialog = $("overlay");
  dialog.hidden = !show;
  if (!show) return;
  const copy = overlayCopy();
  $("overlay-kicker").textContent = copy.kicker;
  $("overlay-title").textContent = copy.title;
  $("overlay-copy").textContent = copy.copy;
  $("primary").textContent = copy.button;
  const optionsVisible = run.phase === "upgrade" && !run.paused;
  $("upgrade-options").hidden = !optionsVisible;
  $("primary").hidden = optionsVisible;
  document.querySelectorAll("[data-upgrade]").forEach((button) => {
    const id = button.dataset.upgrade;
    button.disabled = run.salvage < UPGRADES[id].cost || (id === "core" && run.core >= run.maxCore);
  });
}

function render() {
  $("wave").textContent = `${String(Math.min(3, run.wave + 1)).padStart(2, "0")} / 03`;
  $("wave-detail").textContent = `${run.wave === 0 ? "外环" : run.wave === 1 ? "转辙层" : "炉芯层"} · ${String(Math.min(run.spawned, run.total)).padStart(2, "0")} / ${String(run.total).padStart(2, "0")}`;
  $("core").textContent = `${"● ".repeat(Math.max(0, run.core))}${"○ ".repeat(Math.max(0, run.maxCore - run.core))}`.trim() || "○";
  $("core").setAttribute("aria-label", `炉芯完整度 ${run.core}/${run.maxCore}`);
  $("health").textContent = `${"● ".repeat(Math.max(0, run.player.health))}${"○ ".repeat(Math.max(0, 3 - run.player.health))}`.trim() || "○";
  $("energy").textContent = `${String(Math.floor(run.energy)).padStart(2, "0")} / ${String(run.maxEnergy).padStart(2, "0")}`;
  $("salvage").textContent = String(run.salvage).padStart(2, "0");
  $("score").textContent = String(run.score).padStart(5, "0");
  $("kills").textContent = String(run.kills).padStart(2, "0");
  $("best").textContent = String(readBest()).padStart(5, "0");
  $("phase-label").textContent = phaseText();
  $("message").textContent = run.message;
  $("polarity-label").textContent = PHASES[run.polarity];
  $("phase-toggle").setAttribute("aria-pressed", String(run.polarity === "black"));
  $("energy-meter").style.width = `${Math.max(0, Math.min(100, (run.energy / run.maxEnergy) * 100))}%`;
  document.querySelectorAll("[data-operator]").forEach((button) => {
    const active = Number(button.dataset.operator) === run.operator;
    button.classList.toggle("selected", active);
    button.setAttribute("aria-pressed", String(active));
  });
  const active = run.phase === "play" && !run.paused;
  $("pause").disabled = run.phase !== "play";
  $("pause").textContent = run.paused ? "继续" : "暂停";
  $("attack").disabled = !active;
  $("switch").disabled = !active;
  $("polarity-button").disabled = !active;
  $("phase-toggle").disabled = !active;
  document.querySelectorAll("[data-operator]").forEach((button) => { button.disabled = !active; });
  document.querySelectorAll("[data-move]").forEach((button) => { button.disabled = !active; });
  renderOverlay();
  view?.update(run, angle);
}

function setRun(next) {
  if (next === run) return false;
  run = next;
  if (run.phase === "won") {
    const best = readBest();
    if (run.score > best) {
      try { localStorage.setItem(BEST_KEY, String(run.score)); } catch { /* Best score is local and optional. */ }
    }
  }
  save(true);
  render();
  return true;
}

function reset() {
  run = restart();
  attackHeld = false;
  attackRequested = false;
  keys.clear();
  heldButtons.clear();
  save(true);
  render();
}

function startOrContinue() {
  switchRequested = false;
  polarityRequested = false;
  attackRequested = false;
  if (run.paused) setRun(pause(run));
  else if (run.phase === "ready") setRun(start(run));
  else if (run.phase === "won" || run.phase === "lost") reset();
}

function setAim(event) {
  const canvas = $("arena canvas");
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width, rect.height);
  const offsetX = (rect.width - scale) / 2;
  const offsetY = (rect.height - scale) / 2;
  const x = ((event.clientX - rect.left - offsetX) / scale) * 720;
  const y = ((event.clientY - rect.top - offsetY) / scale) * 720;
  angle = Math.atan2(y - run.player.y, x - run.player.x);
  view?.update(run, angle);
}

function movement() {
  let x = (keys.has("d") || keys.has("arrowright") ? 1 : 0) - (keys.has("a") || keys.has("arrowleft") ? 1 : 0);
  let y = (keys.has("s") || keys.has("arrowdown") ? 1 : 0) - (keys.has("w") || keys.has("arrowup") ? 1 : 0);
  for (const item of heldButtons) {
    if (item === "left") x -= 1;
    if (item === "right") x += 1;
    if (item === "up") y -= 1;
    if (item === "down") y += 1;
  }
  return { x, y };
}

function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - lastFrame) / 1000));
  lastFrame = now;
  if (run.phase === "play" && !run.paused) {
    const move = movement();
    const next = advance(run, dt, {
      ...move,
      angle,
      attack: attackHeld || attackRequested,
      switch: switchRequested,
      polarity: polarityRequested,
    });
    switchRequested = false;
    polarityRequested = false;
    attackRequested = false;
    if (next !== run) {
      run = next;
      if (run.phase === "won") {
        const best = readBest();
        if (run.score > best) {
          try { localStorage.setItem(BEST_KEY, String(run.score)); } catch { /* Best score is local and optional. */ }
        }
      }
      save();
      render();
    }
  }
  requestAnimationFrame(frame);
}

$("primary").addEventListener("click", startOrContinue);
$("pause").addEventListener("click", () => setRun(pause(run)));
$("restart").addEventListener("click", reset);
$("switch").addEventListener("click", () => { switchRequested = true; });
$("polarity-button").addEventListener("click", () => { polarityRequested = true; });
$("phase-toggle").addEventListener("click", () => { polarityRequested = true; });
document.querySelectorAll("[data-upgrade]").forEach((button) => button.addEventListener("click", () => setRun(chooseUpgrade(run, button.dataset.upgrade))));
document.querySelectorAll("[data-operator]").forEach((button) => button.addEventListener("click", () => setRun(selectOperator(run, Number(button.dataset.operator)))));

$("attack").addEventListener("pointerdown", (event) => {
  event.preventDefault();
  attackHeld = true;
  attackRequested = true;
  try { $("attack").setPointerCapture(event.pointerId); } catch { /* Browser may already have captured the control. */ }
});
for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) $("attack").addEventListener(name, () => { attackHeld = false; });

document.querySelectorAll("[data-move]").forEach((button) => {
  const direction = button.dataset.move;
  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    movementPointer = event.pointerId;
    button.classList.add("is-down");
    heldButtons.add(direction);
    try { button.setPointerCapture(event.pointerId); } catch { /* Pointer capture is optional. */ }
  });
  for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) button.addEventListener(name, () => {
    button.classList.remove("is-down");
    heldButtons.delete(direction);
    movementPointer = null;
  });
});

$("arena").addEventListener("pointermove", (event) => {
  setAim(event);
  if (stagePointer === event.pointerId) attackHeld = true;
});
$("arena").addEventListener("pointerdown", (event) => {
  if (event.target.closest("#overlay")) return;
  setAim(event);
  if (event.pointerType !== "mouse") {
    stagePointer = event.pointerId;
    attackHeld = true;
    attackRequested = true;
    try { $("arena").setPointerCapture(event.pointerId); } catch { /* Pointer capture is optional. */ }
  }
});
for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) $("arena").addEventListener(name, (event) => {
  if (stagePointer === event.pointerId) {
    stagePointer = null;
    attackHeld = false;
  }
});

window.addEventListener("keydown", (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey || event.target instanceof HTMLInputElement) return;
  const key = event.key.toLowerCase();
  if (directions[key]) {
    event.preventDefault();
    keys.add(key);
  } else if (key === " " || key === "j") {
    event.preventDefault();
    attackHeld = true;
    if (!event.repeat) attackRequested = true;
  } else if (!event.repeat && key === "q") switchRequested = true;
  else if (!event.repeat && key === "e") polarityRequested = true;
  else if (!event.repeat && key === "p" || !event.repeat && key === "escape") {
    event.preventDefault();
    setRun(pause(run));
  } else if (!event.repeat && key === "r") reset();
  else if (!event.repeat && ["1", "2", "3"].includes(key)) setRun(selectOperator(run, Number(key) - 1));
});
window.addEventListener("keyup", (event) => {
  keys.delete(event.key.toLowerCase());
  if ([" ", "j"].includes(event.key.toLowerCase())) attackHeld = false;
});
window.addEventListener("blur", () => { keys.clear(); attackHeld = false; heldButtons.clear(); });
document.addEventListener("visibilitychange", () => {
  if (document.hidden && run.phase === "play" && !run.paused) setRun(pause(run));
});

view = createArenaView($("world"), render);
render();
requestAnimationFrame(frame);
