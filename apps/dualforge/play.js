import {
  chooseUpgrade,
  createRun,
  guard,
  move,
  previewMove,
  rescue,
  restart,
  rotatePlate,
  safeLoad,
  serializable,
  start,
  strike,
  switchUnit,
  togglePause,
  workerPosition,
} from "./game.js";
import { boot } from "./scene.js";

const $ = (id) => document.getElementById(id);
const STORE = "game-idea-lab.dualforge.v1";
const saved = safeLoad(localStorage.getItem(STORE));
let run = saved || createRun();
if (run.status === "playing") run.status = "paused";
let view = boot($("world"));
let heldMove = null;
let lastMoveAt = 0;
let pendingRotate = false;
let lastSaved = "";

const unitDots = (value) => `${"● ".repeat(Math.max(0, value)).trimEnd()}${value < 3 ? `${value ? " " : ""}${"○ ".repeat(3 - Math.max(0, value)).trimEnd()}` : ""}`;
const namePolarity = (value) => value === "black" ? "黑" : "白";

function persist() {
  if (["ready", "lost", "won"].includes(run.status)) {
    if (run.status === "ready") {
      localStorage.removeItem(STORE);
      lastSaved = "";
      return;
    }
  }
  const value = serializable(run);
  if (value !== lastSaved) {
    localStorage.setItem(STORE, value);
    lastSaved = value;
  }
}

function setOverlay() {
  const veil = $("veil"), draft = $("draft");
  draft.hidden = run.status !== "intermission";
  veil.hidden = !["ready", "paused", "lost", "won"].includes(run.status);
  const content = {
    ready: ["炉区还没熄火", "黑手克制黑甲，白手克制白甲。每次动作都会让守卫靠近炉工；热口会致命，旋转前先看清 3×3 预览。", "开始第一段出勤　▶"],
    paused: ["行动已暂停", "敌群、炉工和攻击预告都停在当前拍。准备好后继续。", "继续出勤　▶"],
    lost: ["这段炉线断了", run.event, "重新部署　↺"],
    won: ["三段出勤完成", "炉工与两名队员都已越过外墙。下一局可以换一条升级路线。", "再跑一局　↺"],
  }[run.status];
  if (content) {
    $("veil-title").textContent = content[0];
    $("veil-copy").textContent = content[1];
    $("start").textContent = content[2];
  }
}

function sync() {
  $("arena").dataset.phase = run.status;
  $("arena").dataset.stage = String(run.stage);
  $("arena").dataset.turn = String(run.turn);
  $("arena").dataset.active = run.units[run.active].id;
  $("arena").dataset.units = JSON.stringify(run.units.map(({ id, x, y, hp, facing }) => ({ id, x, y, hp, facing })));
  $("arena").dataset.worker = JSON.stringify({ ...workerPosition(run), rescued: run.worker.rescued, carrierId: run.worker.carrierId, hp: run.worker.hp });
  $("arena").dataset.enemies = JSON.stringify(run.enemies.map(({ id, x, y, hp, polarity, focus, intent }) => ({ id, x, y, hp, polarity, focus, intent })));
  $("arena").dataset.walls = JSON.stringify(run.walls);
  $("arena").dataset.vents = JSON.stringify(run.vents);
  $("arena").dataset.rotor = String(run.rotor);
  $("arena").dataset.guard = JSON.stringify(run.guard);
  $("arena").dataset.exit = JSON.stringify(run.exit);
  $("phase-status").textContent = ({ ready: "队伍待命", playing: "炉区交锋", paused: "行动暂停", intermission: "整备下一段", lost: "出勤失败", won: "战役完成" })[run.status];
  $("stage-status").textContent = `出勤 ${String(run.stage + 1).padStart(2, "0")} / 03`;
  $("turn-label").textContent = String(run.turn).padStart(2, "0");
  $("grid-label").textContent = `${run.cols} × ${run.rows}`;
  $("enemy-label").textContent = String(run.enemies.length).padStart(2, "0");
  $("rotor-label").textContent = `${"◇ ".repeat(run.rotor).trimEnd() || "—"}`;
  $("black-hp").textContent = unitDots(run.units[0].hp);
  $("white-hp").textContent = unitDots(run.units[1].hp);
  $("worker-hp").textContent = unitDots(run.worker.hp);
  $("active-name").textContent = run.units[run.active].name;
  $("guard-label").textContent = run.guard ? `已护卫${run.guard.type === "worker" ? "炉工" : run.units.find((member) => member.id === run.guard.id)?.name}` : "护架未设";
  $("event").textContent = run.event;
  $("status-title").textContent = ({
    ready: "先看外甲纹样，再让队员靠近出击",
    playing: run.worker.rescued ? "炉工跟队；清场后两名队员一起撤离" : "守卫正向炉工推进；救援前可用一人护架",
    paused: "当前敌群节拍已冻结",
    intermission: "下一段厂区面积增加，选择一项整备",
    lost: "热口、队员护甲和炉工生命都不可逆",
    won: "黑手、白手与炉工都已安全撤出",
  })[run.status];
  const opened = run.enemies.length === 0 && run.worker.rescued;
  $("exit-label").textContent = opened ? "守卫已清空 · 两名队员进入黄框撤离" : `守卫 ${run.enemies.length} 名 · ${run.worker.rescued ? "炉工已救援" : "炉工待救援"}`;
  $("exit-label").parentElement.dataset.open = String(opened);
  const intents = run.enemies.filter((enemy) => enemy.intent).map((enemy) => {
    const target = enemy.intent.type === "worker" ? "炉工" : run.units.find((member) => member.id === enemy.intent.id)?.name || "队员";
    return `${enemy.name} → ${target}（${enemy.intent.x + 1},${enemy.intent.y + 1}）`;
  });
  $("enemy-intent").textContent = intents.length ? `下一击已锁定：${intents.join("；")}` : "守卫正在靠近。红色细线出现时，下一格目标已经锁定。";
  document.querySelectorAll(".member-card").forEach((card) => {
    card.dataset.active = String(card.dataset.member === run.units[run.active].id);
  });
  const active = run.status === "playing";
  document.querySelectorAll(".touch-actions button, .move-control").forEach((button) => {
    button.disabled = !active || pendingRotate;
  });
  $("pause").disabled = !["playing", "paused"].includes(run.status);
  setOverlay();
  persist();
  view.render(run);
}

function clearPreview() {
  run.previewMove = null;
  run.previewRotation = null;
  $("preview").textContent = "方向键可预览下一格。";
  view.render(run);
}

function showMovePreview(direction) {
  if (run.status !== "playing") return;
  const p = previewMove(run, direction);
  run.previewRotation = null;
  run.previewMove = p;
  if (p.blocked) $("preview").textContent = "下一格被挡住；这次输入不会推进敌方。";
  else if (p.hazard) $("preview").textContent = `危险：${p.x + 1} 列、${p.y + 1} 行是热口，踏入立即失败。`;
  else $("preview").textContent = `安全落点：${p.x + 1} 列、${p.y + 1} 行。`;
  view.render(run);
}

function actMove(direction) {
  showMovePreview(direction);
  const moved = move(run, direction);
  run.previewMove = null;
  if (moved) sync(); else view.render(run);
}

function rotate(direction) {
  if (run.status !== "playing" || pendingRotate) return;
  pendingRotate = true;
  run.previewMove = null;
  run.previewRotation = direction;
  $("preview").textContent = `预览${direction === "clockwise" ? "顺" : "逆"}转：墙和热口将按紫框中的位置换位。`;
  document.querySelectorAll(".touch-actions button, .move-control").forEach((button) => { button.disabled = true; });
  view.render(run);
  window.setTimeout(() => {
    run.previewRotation = null;
    rotatePlate(run, direction);
    pendingRotate = false;
    sync();
  }, 135);
}

function runAction(action) {
  if (action === "switch") switchUnit(run);
  else if (action === "strike") strike(run);
  else if (action === "guard") guard(run);
  else if (action === "rescue") rescue(run);
  else if (action === "rotate-left") rotate("counterclockwise");
  else if (action === "rotate-right") rotate("clockwise");
  else if (action === "pause") {
    if (run.status === "playing" || run.status === "paused") togglePause(run);
  } else if (action === "restart") restart(run);
  sync();
}

$("start").addEventListener("click", () => {
  if (run.status === "ready") start(run);
  else if (run.status === "paused") togglePause(run);
  else restart(run);
  sync();
});
$("upgrade-rotor").addEventListener("click", () => { chooseUpgrade(run, "rotor"); sync(); });
$("upgrade-armor").addEventListener("click", () => { chooseUpgrade(run, "armor"); sync(); });
document.querySelectorAll("[data-action]").forEach((button) => {
  button.addEventListener("click", () => runAction(button.dataset.action));
  if (button.dataset.action.startsWith("rotate-")) {
    const direction = button.dataset.action === "rotate-left" ? "counterclockwise" : "clockwise";
    button.addEventListener("pointerenter", () => {
      if (run.status !== "playing") return;
      run.previewMove = null; run.previewRotation = direction;
      $("preview").textContent = `炉台${direction === "clockwise" ? "顺" : "逆"}转预览；移开按钮可取消。`;
      view.render(run);
    });
    button.addEventListener("pointerleave", () => {
      if (!pendingRotate) clearPreview();
    });
  }
});
document.querySelectorAll("[data-move]").forEach((button) => {
  const direction = button.dataset.move;
  button.addEventListener("pointerenter", () => showMovePreview(direction));
  button.addEventListener("pointerleave", () => { if (!heldMove) clearPreview(); });
  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    showMovePreview(direction);
    heldMove = direction;
    lastMoveAt = performance.now();
    actMove(direction);
  });
  button.addEventListener("pointerup", () => { if (heldMove === direction) heldMove = null; });
  button.addEventListener("pointercancel", () => { if (heldMove === direction) heldMove = null; });
});

const keyMoves = { ArrowUp: "up", w: "up", W: "up", ArrowDown: "down", s: "down", S: "down", ArrowLeft: "left", a: "left", A: "left", ArrowRight: "right", d: "right", D: "right" };
window.addEventListener("keydown", (event) => {
  if (event.target instanceof HTMLElement && /input|textarea|select/i.test(event.target.tagName)) return;
  const key = event.key;
  if (keyMoves[key]) {
    event.preventDefault();
    if (!event.repeat) {
      heldMove = keyMoves[key];
      lastMoveAt = performance.now();
      actMove(heldMove);
    }
  } else if (key === "Tab") { event.preventDefault(); if (!event.repeat) runAction("switch"); }
  else if (key === " " || key.toLowerCase() === "j") { event.preventDefault(); if (!event.repeat) runAction("strike"); }
  else if (key.toLowerCase() === "g") { event.preventDefault(); if (!event.repeat) runAction("guard"); }
  else if (key.toLowerCase() === "f") { event.preventDefault(); if (!event.repeat) runAction("rescue"); }
  else if (key.toLowerCase() === "q") { event.preventDefault(); if (!event.repeat) runAction("rotate-left"); }
  else if (key.toLowerCase() === "e") { event.preventDefault(); if (!event.repeat) runAction("rotate-right"); }
  else if (key.toLowerCase() === "p") { event.preventDefault(); if (!event.repeat) runAction("pause"); }
  else if (key.toLowerCase() === "r") { event.preventDefault(); if (!event.repeat) runAction("restart"); }
});
window.addEventListener("keyup", (event) => {
  if (keyMoves[event.key] && heldMove === keyMoves[event.key]) heldMove = null;
});
window.addEventListener("blur", () => { heldMove = null; });
document.addEventListener("visibilitychange", () => {
  heldMove = null;
  if (document.hidden && run.status === "playing") { togglePause(run); sync(); }
});

const fullscreenButton = $("fullscreen");
let previousScrollY = 0;
const nativeFullscreen = () => document.fullscreenElement || document.webkitFullscreenElement;
function displayFullscreen(active) {
  const root = document.documentElement;
  const wasActive = root.classList.contains("play-focus");
  if (active && !wasActive) previousScrollY = window.scrollY;
  root.classList.toggle("play-focus", active);
  root.classList.toggle("page-focus", active && !nativeFullscreen());
  fullscreenButton.setAttribute("aria-pressed", String(active));
  fullscreenButton.title = active ? "退出全屏" : "全屏";
  fullscreenButton.setAttribute("aria-label", fullscreenButton.title);
  fullscreenButton.querySelector("[data-fullscreen-text]").textContent = active ? "退出" : "全屏";
  if (!active && wasActive) window.scrollTo(0, previousScrollY);
}
function syncFullscreen() {
  displayFullscreen(nativeFullscreen() === document.documentElement);
}
fullscreenButton.addEventListener("click", async () => {
  if (nativeFullscreen()) {
    const exit = document.exitFullscreen || document.webkitExitFullscreen;
    try { await exit.call(document); } catch { /* The system may already have exited. */ }
    syncFullscreen();
  } else if (document.documentElement.classList.contains("play-focus")) displayFullscreen(false);
  else {
    displayFullscreen(true);
    const enter = document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen;
    if (!enter || (document.fullscreenEnabled ?? document.webkitFullscreenEnabled) === false) return;
    try { await enter.call(document.documentElement, { navigationUI: "hide" }); if (nativeFullscreen()) syncFullscreen(); }
    catch { /* The in-page view already fills the available viewport. */ }
  }
});
document.addEventListener("fullscreenchange", syncFullscreen);
document.addEventListener("webkitfullscreenchange", syncFullscreen);
window.addEventListener("pagehide", () => displayFullscreen(false));
window.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && document.documentElement.classList.contains("page-focus") &&
      !document.querySelector("dialog[open]")) {
    event.stopImmediatePropagation();
    displayFullscreen(false);
  }
}, true);
syncFullscreen();

function repeatMoves(time) {
  if (heldMove && run.status === "playing" && time - lastMoveAt >= 165) {
    lastMoveAt = time;
    actMove(heldMove);
  }
  requestAnimationFrame(repeatMoves);
}
requestAnimationFrame(repeatMoves);
sync();
