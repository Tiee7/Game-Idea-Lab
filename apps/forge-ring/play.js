import { sound } from "../sound.js";
import { createPeer } from "../partner.js";
import { STAGE_DISTANCE, currentMold, create, launch, pause, reset, resume, reveal, rotate, snapshot, step, validateSnapshot } from "./game.js";
import { drawMap } from "./map.js";

const $ = (id) => document.getElementById(id);
const arena = $("arena");
const canvas = $("world");
const fallback = $("fallback");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const bestKey = "gil-forge-ring-best-v1";

function readBest() {
  try {
    const value = Number(localStorage.getItem(bestKey));
    return Number.isFinite(value) && value > 0 ? value : 0;
  } catch {
    return 0;
  }
}

function fmtTime(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return "—";
  const minutes = Math.floor(seconds / 60);
  return String(minutes).padStart(2, "0") + ":" + (seconds % 60).toFixed(1).padStart(4, "0");
}

let state = create(114, readBest());
let world = null;
let ready = false;
let engine = "loading";
let role = "solo";
let animationTime = 0;
let lastFrame = performance.now();
let lastUi = 0;
let lastSync = 0;
let syncSequence = 0;
let soundsFor = "";
const held = new Set();
const pointerHeld = new Map();
let jumpQueued = false;

function localPilot() {
  return !peer.connected || peer.host;
}

function localNavigator() {
  return !peer.connected || !peer.host;
}

function clearInput() {
  held.clear();
  pointerHeld.clear();
  jumpQueued = false;
  for (const button of document.querySelectorAll("[data-held=true]")) button.dataset.held = "false";
}

function controls() {
  const left = held.has("left") ? 1 : 0;
  const right = held.has("right") ? 1 : 0;
  const gas = held.has("gas") ? 1 : 0;
  const brake = held.has("brake") ? 1 : 0;
  return {
    steer: right - left,
    throttle: gas - brake,
    jump: false,
  };
}

function isEnd() {
  return state.phase === "won" || state.phase === "failed";
}

function saveRecord() {
  if (!localPilot() || state.phase !== "won" || !state.bestTime) return;
  const old = readBest();
  if (old && old <= state.bestTime) return;
  try {
    localStorage.setItem(bestKey, String(state.bestTime));
  } catch {
    // Storage is optional; the run itself remains playable.
  }
}

function broadcast(force = false) {
  if (!peer.connected || !peer.host) return;
  const now = performance.now();
  if (!force && now - lastSync < 90) return;
  lastSync = now;
  peer.send({ type: "state", n: ++syncSequence, state: snapshot(state) });
}

function setMessage(text) {
  if (typeof text === "string" && text) $("message").textContent = text;
}

function handleAction(action) {
  if (peer.connected && !peer.host) {
    if (action === "rotate" || action === "reveal" || action === "pause") peer.send({ action });
    return;
  }
  if (action === "rotate") {
    if (rotate(state)) sound("select");
  } else if (action === "reveal") {
    if (reveal(state)) sound("select");
  } else if (action === "pause") {
    if (state.phase === "running") pause(state);
    else if (state.phase === "paused") resume(state);
  }
  refresh();
  broadcast(true);
}

function primaryAction() {
  if (!localPilot()) return;
  if (state.phase === "running") {
    pause(state);
  } else if (state.phase === "paused") {
    resume(state);
  } else if (state.phase === "won") {
    state = reset(114, readBest());
    launch(state);
  } else {
    launch(state);
  }
  clearInput();
  refresh();
  broadcast(true);
  sound("select");
}

function restart() {
  if (!localPilot()) return;
  if (state.phase === "failed") {
    launch(state);
  } else {
    state = reset(114, readBest());
  }
  clearInput();
  refresh();
  broadcast(true);
}

function phaseLabel() {
  return {
    bay: "铸台待命",
    running: "环炉运行",
    paused: "检修暂停",
    failed: "本段中止",
    won: "产线清空",
  }[state.phase] || "铸台待命";
}

function refresh() {
  const running = state.phase === "running";
  const paused = state.phase === "paused";
  const failed = state.phase === "failed";
  const won = state.phase === "won";
  const canDrive = localPilot();
  const canNavigate = localNavigator();
  const moldNames = { copper: "紫铜导芯", ceramic: "白瓷轴套", titanium: "钛钢棘轮" };
  $("phaseText").textContent = phaseLabel();
  $("statusLamp").dataset.live = String(running);
  $("statusLamp").dataset.danger = String(failed || !!state.warning);
  $("stageText").textContent = won ? "终端桥已接通" : "第 " + String(Math.min(3, state.stage + 1)).padStart(2, "0") + " 座炉环";
  $("roleText").textContent = peer.connected ? (peer.host ? "车手 · 房主" : "领航员 · 同伴") : "单人驾驶";
  $("modeBadge").textContent = peer.connected ? (peer.host ? "车手" : "领航员") : "车手 + 领航";
  $("connectionText").textContent = peer.connected ? "双人已连接" : "单机";
  $("connectionText").dataset.connected = String(peer.connected);
  $("routeText").textContent = state.route ? (state.route === "outer" ? "外侧宽轨" : "内侧捷轨") : (state.rotation ? "90° · 准备接内轨" : "0° · 准备接外轨");
  $("distanceText").textContent = String(Math.floor(state.totalDistance)).padStart(3, "0");
  $("speedText").textContent = String(Math.round(state.speed * 5.3)).padStart(2, "0");
  $("moldText").textContent = state.molds.length + " / 3";
  $("progressText").textContent = won ? "终端桥 · 产线已清空" : (failed ? "铸台检查点 · 可重试" : "铸台 · 第 " + (state.stage + 1) + " 段");
  $("progressValue").textContent = String(Math.floor(state.stageDistance)).padStart(3, "0") + " / " + STAGE_DISTANCE + " M";
  $("progressFill").style.width = Math.min(100, state.stageDistance / STAGE_DISTANCE * 100) + "%";
  [...$("stageMarkers").children].forEach((marker, index) => marker.dataset.done = String(state.cleared.includes(index)));
  $("clearedText").textContent = state.cleared.length + " / 3";
  $("angleText").textContent = state.rotation ? "90° · 内轨" : "0° · 外轨";
  $("chargeText").textContent = "◆ " + String(state.charges).padStart(2, "0");
  $("outputText").textContent = state.produced.length ? moldNames[state.produced.at(-1)] : "等待回收";
  $("warning").dataset.danger = String(!!state.warning);
  $("warningText").textContent = state.warning
    ? (state.warning.type === "gap" ? "断轨在前 · " : "冲床预警 · ") + state.warning.remaining.toFixed(0) + " 米"
    : (state.revealTime > 0 ? "揭示脉冲有效 · 隐藏轨面已显现" : "轨面稳定 · 下一处危险尚未显现");
  $("callout").textContent = state.noticeTime > 0 ? state.notice : state.message;
  setMessage(state.message);
  $("bestText").textContent = fmtTime(readBest() || state.bestTime);
  $("moldList").querySelectorAll("[data-mold]").forEach((row) => {
    const done = state.molds.includes(row.dataset.mold);
    row.dataset.done = String(done);
    row.querySelector("em").textContent = done ? "已投产" : "未回收";
  });
  $("coverLayer").hidden = running;
  $("coverTitle").textContent = won ? "终端桥已铸成" : failed ? state.failReason : paused ? "炉环暂停" : state.stage === 0 ? "炉环尚未接通" : "第 " + (state.stage + 1) + " 座铸台";
  $("coverBody").textContent = won
    ? "三种独特模具都已投入产线。最佳成绩已保存在本机。"
    : failed
      ? state.message
      : paused
        ? "车手与领航员的操作已暂停。继续后从当前距离接着跑。"
        : state.stage === 0
          ? "A / D 转向，W 加速，S 制动，Space 起跳。E 旋转连接环，F 发出揭示脉冲。红色危险区出现时，换轨或及时跃过。"
          : state.message;
  $("coverAction").textContent = !canDrive && peer.connected
    ? "等待车手开始"
    : paused ? "继续驾驶"
      : failed ? "从铸台重试"
        : won ? "再跑一局"
          : state.stage === 0 ? "启动检修车" : "进入下一座炉环";
  $("coverAction").disabled = !ready || (!canDrive && peer.connected);
  $("launch").textContent = !canDrive && peer.connected
    ? "等待车手驾驶"
    : running ? "暂停" : paused ? "继续驾驶" : failed ? "重试本段" : won ? "重新开始" : state.stage === 0 ? "启动第 01 座炉环" : "接通下一座炉环";
  $("launch").disabled = !ready || (!canDrive && peer.connected);
  $("pause").disabled = !running && !paused || (!canDrive && peer.connected);
  $("pause").textContent = paused ? "继续" : "暂停";
  $("reset").disabled = !ready || (!canDrive && peer.connected);
  $("rotate").disabled = (!running && state.phase !== "bay") || (!canNavigate && peer.connected) || (running && state.gatePassed);
  $("reveal").disabled = !running || state.charges < 1 || !state.events.some((event) => event.hidden && !event.resolved) || (!canNavigate && peer.connected);
  $("rotate").dataset.ready = String(running && !state.gatePassed);
  $("reveal").dataset.ready = String(running && state.charges > 0 && state.events.some((event) => event.hidden && !event.resolved));
  document.querySelectorAll("[data-drive]").forEach((button) => {
    button.disabled = !running || (!canDrive && peer.connected);
    button.dataset.held = String([...pointerHeld.values()].includes(button.dataset.drive) || held.has(button.dataset.drive));
  });
  arena.dataset.status = state.phase;
  arena.dataset.engine = engine;
  arena.dataset.stage = String(state.stage);
  arena.dataset.distance = state.stageDistance.toFixed(2);
  arena.dataset.totalDistance = state.totalDistance.toFixed(2);
  arena.dataset.route = state.route || "";
  arena.dataset.rotation = String(state.rotation);
  arena.dataset.x = state.x.toFixed(2);
  arena.dataset.xVelocity = state.xVelocity.toFixed(2);
  arena.dataset.speed = state.speed.toFixed(2);
  arena.dataset.molds = String(state.molds.length);
  arena.dataset.gate = String(state.gatePassed);
  arena.dataset.warning = String(!!state.warning);
  arena.dataset.jump = String(state.jumpTime > 0);
  arena.dataset.peer = String(peer.connected);
}

function onPeerMessage(message) {
  if (peer.host) {
    if (message?.action === "rotate") rotate(state);
    else if (message?.action === "reveal") reveal(state);
    else if (message?.action === "pause") {
      if (state.phase === "running") pause(state);
      else if (state.phase === "paused") resume(state);
    }
    refresh();
    broadcast(true);
    return;
  }
  if (message?.type !== "state" || !Number.isSafeInteger(message.n) || message.n <= syncSequence || !validateSnapshot(message.state)) return;
  syncSequence = message.n;
  state = message.state;
  saveRecord();
  refresh();
}

const peer = createPeer({
  id: "forge-ring",
  tip: "车手驾驶跃行检修车。领航员只旋转连接环与发出揭示脉冲；两端画面共享车速、危险、模具与检查点。房主负责启停。",
  open(host) {
    clearInput();
    role = host ? "driver" : "navigator";
    if (host) state = create(114, readBest());
    else state = create(114, readBest());
    refresh();
    broadcast(true);
    document.activeElement?.blur?.();
  },
  close() {
    clearInput();
    role = "solo";
    refresh();
  },
  receive: onPeerMessage,
});

function captureInput(button, action, event) {
  if (button.disabled || state.phase !== "running" || !localPilot()) return;
  event.preventDefault();
  button.setPointerCapture(event.pointerId);
  pointerHeld.set(event.pointerId, action);
  if (action === "jump") jumpQueued = true;
  else held.add(action);
  button.dataset.held = "true";
}

for (const button of document.querySelectorAll("[data-drive]")) {
  button.addEventListener("pointerdown", (event) => captureInput(button, button.dataset.drive, event));
  const release = (event) => {
    const action = pointerHeld.get(event.pointerId);
    if (!action) return;
    pointerHeld.delete(event.pointerId);
    if (![...pointerHeld.values()].includes(action)) held.delete(action);
    button.dataset.held = "false";
  };
  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("lostpointercapture", release);
  button.addEventListener("contextmenu", (event) => event.preventDefault());
}

$("rotate").addEventListener("click", () => handleAction("rotate"));
$("reveal").addEventListener("click", () => handleAction("reveal"));
$("launch").addEventListener("click", primaryAction);
$("coverAction").addEventListener("click", primaryAction);
$("pause").addEventListener("click", () => handleAction("pause"));
$("reset").addEventListener("click", restart);
$("together").addEventListener("click", () => {
  const panel = document.querySelector(".partner");
  if (state.phase === "running" && localPilot()) handleAction("pause");
  if (panel) {
    panel.open = true;
    panel.scrollIntoView({ block: "center", behavior: reduceMotion ? "instant" : "smooth" });
  }
});
$("togetherPanel").addEventListener("click", () => {
  const panel = document.querySelector(".partner");
  if (panel) {
    panel.open = !panel.open;
    panel.scrollIntoView({ block: "center", behavior: reduceMotion ? "instant" : "smooth" });
  }
});

const keys = new Set(["KeyA", "KeyD", "KeyW", "KeyS", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space", "KeyE", "KeyF", "KeyP", "KeyR", "Enter"]);
window.addEventListener("keydown", (event) => {
  if (!keys.has(event.code) || !ready) return;
  const node = event.target;
  if (node instanceof Element && node.closest("input,textarea,.partner")) return;
  if (event.code === "KeyP") {
    event.preventDefault();
    handleAction("pause");
    return;
  }
  if (event.code === "KeyR") {
    event.preventDefault();
    restart();
    return;
  }
  if (event.code === "Enter" && state.phase !== "running") {
    event.preventDefault();
    primaryAction();
    return;
  }
  if (event.code === "KeyE") {
    event.preventDefault();
    handleAction("rotate");
    return;
  }
  if (event.code === "KeyF") {
    event.preventDefault();
    handleAction("reveal");
    return;
  }
  if (!localPilot() || state.phase !== "running") return;
  event.preventDefault();
  if (event.repeat) return;
  if (event.code === "KeyA" || event.code === "ArrowLeft") held.add("left");
  if (event.code === "KeyD" || event.code === "ArrowRight") held.add("right");
  if (event.code === "KeyW" || event.code === "ArrowUp") held.add("gas");
  if (event.code === "KeyS" || event.code === "ArrowDown") held.add("brake");
  if (event.code === "Space") jumpQueued = true;
});
window.addEventListener("keyup", (event) => {
  if (["KeyA", "ArrowLeft"].includes(event.code)) held.delete("left");
  if (["KeyD", "ArrowRight"].includes(event.code)) held.delete("right");
  if (["KeyW", "ArrowUp"].includes(event.code)) held.delete("gas");
  if (["KeyS", "ArrowDown"].includes(event.code)) held.delete("brake");
});
window.addEventListener("blur", clearInput);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) return;
  clearInput();
  if (state.phase === "running" && localPilot()) handleAction("pause");
});
canvas.addEventListener("contextmenu", (event) => event.preventDefault());
canvas.addEventListener("webglcontextlost", (event) => {
  event.preventDefault();
  world?.dispose?.();
  world = null;
  engine = "flat";
  canvas.hidden = true;
  fallback.hidden = false;
  if (state.phase === "running" && localPilot()) pause(state);
  refresh();
});

function maybeSounds(oldPhase, oldMolds, oldNotice) {
  if (state.phase === "won" && oldPhase !== "won") sound("win");
  else if (state.phase === "failed" && oldPhase !== "failed") sound("hurt");
  else if (state.molds.length > oldMolds) sound("win");
  else if (state.notice !== oldNotice && state.noticeTime > 1) sound("select");
}

function animate(now) {
  // Keep the simulation near wall-clock speed even when a software renderer
  // delivers fewer frames. Small substeps preserve collision and jump timing.
  const delta = Math.min(0.4, Math.max(0, (now - lastFrame) / 1000));
  lastFrame = now;
  animationTime += delta;
  if (state.phase === "running" && localPilot()) {
    const oldPhase = state.phase;
    const oldMolds = state.molds.length;
    const oldNotice = state.notice;
    const input = controls();
    input.jump = jumpQueued;
    jumpQueued = false;
    let remaining = delta;
    let firstStep = true;
    while (remaining > 0 && state.phase === "running") {
      const tick = Math.min(1 / 30, remaining);
      step(state, firstStep ? input : { ...input, jump: false }, tick);
      firstStep = false;
      remaining -= tick;
    }
    maybeSounds(oldPhase, oldMolds, oldNotice);
    saveRecord();
    if (state.phase !== oldPhase || state.molds.length !== oldMolds) broadcast(true);
    else broadcast(false);
  }
  if (now - lastUi > 55) {
    refresh();
    lastUi = now;
  }
  if (world) world.draw(state, reduceMotion ? 0 : animationTime);
  else if (engine === "flat") drawMap(fallback, state, animationTime);
  requestAnimationFrame(animate);
}

async function boot() {
  try {
    const gl = canvas.getContext("webgl2", { antialias: true, powerPreference: "high-performance" });
    if (gl) {
      const module = await import("./scene.js");
      world = module.createView(canvas);
      engine = "three";
    } else engine = "flat";
  } catch (error) {
    console.warn("Forge ring switched to the route map", error);
    engine = "flat";
  }
  if (engine === "flat") {
    canvas.hidden = true;
    fallback.hidden = false;
  }
  ready = true;
  refresh();
  requestAnimationFrame(animate);
}

refresh();
boot();
