import { sound } from "../sound.js";
import {
  MODULES,
  MOUNTS,
  create,
  step,
  selectRoute,
  selectModule,
  selectMount,
  install,
  launch,
  requestBoost,
  activateShield,
  pause,
  resume,
  reset,
} from "./game.js";
import { createScene } from "./scene.js";

const $ = (id) => document.getElementById(id);
const STORAGE = "game-idea-lab.molten-isles.record.v1";
const names = ["炉门群", "折火湾", "灰铜脊"];
let bestTime = 0;
try {
  const saved = JSON.parse(localStorage.getItem(STORAGE) || "null");
  if (Number.isFinite(saved?.bestTime) && saved.bestTime > 0) bestTime = saved.bestTime;
} catch {}

let state = create(113, bestTime);
let scene;
let frame = 0;
let previousTime = 0;
let boostRequest = false;
let shieldRequest = false;
let lastPhase = state.phase;
let lastEvent = "";
const held = new Set();
const keyCodes = new Set(["KeyA", "KeyD", "ArrowLeft", "ArrowRight", "KeyW", "ArrowUp", "KeyS", "ArrowDown"]);

function cleanInput() {
  held.clear();
  boostRequest = false;
  shieldRequest = false;
  document.querySelectorAll("[data-held='true']").forEach((el) => el.removeAttribute("data-held"));
}

function soundEvent(name) {
  if (name) sound(name);
}

function formatTime(seconds) {
  if (!seconds) return "—";
  const whole = Math.floor(seconds);
  return `${String(Math.floor(whole / 60)).padStart(2, "0")}:${String(whole % 60).padStart(2, "0")}`;
}

function updateLists() {
  const list = $("islandList");
  list.replaceChildren();
  for (let i = 0; i < 3; i++) {
    const item = document.createElement("li");
    if (i === state.stage && state.phase !== "won") item.classList.add("is-current");
    const split = state.splits.find((entry) => entry.island === i + 1);
    if (split && !split.rivalCleared) item.classList.add("is-safe");
    const number = document.createElement("span"); number.textContent = String(i + 1).padStart(2, "0");
    const title = document.createElement("b"); title.textContent = names[i];
    const status = document.createElement("i");
    status.textContent = split ? (split.rivalCleared ? "炉心受损" : "炉心守住") : i < state.stage ? "已抵达" : i === state.stage ? (state.phase === "flight" ? "正在飞行" : "泊位待命") : "未抵达";
    item.append(number, title, status); list.append(item);
  }
}

function updateButtons() {
  document.querySelectorAll("[data-route]").forEach((button) => {
    const active = button.dataset.route === state.route;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
    button.disabled = state.phase !== "dock";
  });
  document.querySelectorAll("[data-module]").forEach((button) => {
    const active = button.dataset.module === state.selectedModule;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
    button.disabled = state.phase !== "dock";
  });
  document.querySelectorAll("[data-mount]").forEach((button) => {
    const active = button.dataset.mount === state.selectedMount;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
    button.disabled = state.phase !== "dock";
  });
  $("mountEffect").textContent = MOUNTS[state.selectedMount].effect;
  $("launch").disabled = state.phase !== "dock";
  $("pause").disabled = !["flight", "paused"].includes(state.phase);
  $("pause").textContent = state.phase === "paused" ? "继续" : "暂停";
  $("boost").disabled = state.phase !== "flight" || state.energy < 1 || state.boostTimer > 0;
  $("shield").disabled = state.phase !== "flight" || state.module !== "ward" || state.shieldCharges < 1;
  document.querySelectorAll("[data-drive]").forEach((button) => { button.disabled = state.phase !== "flight"; });
}

function updateWarning() {
  const strip = $("warningStrip");
  const next = state.hazards.find((h) => !h.hit && h.at >= state.stageProgress);
  if (!next || state.phase !== "flight") {
    strip.dataset.danger = "false";
    $("warningText").textContent = state.phase === "flight" ? "航道稳定 · 前方无预警" : "泊位静稳 · 读取下一段航线";
    return;
  }
  const remaining = Math.max(0, Math.ceil(next.at - state.stageProgress));
  const danger = remaining <= 36;
  strip.dataset.danger = String(danger);
  const away = state.laneOffset <= next.center ? "左" : "右";
  const hazardName = next.kind === "arm" ? "机械臂扫掠" : "热风墙喷发";
  $("warningText").textContent = `${hazardName} · ${remaining} 米 · 向${away}切线`;
}

function render() {
  const flying = state.phase === "flight";
  const paused = state.phase === "paused";
  const complete = state.phase === "won";
  const ended = state.phase === "won" || state.phase === "lost";
  const dock = state.phase === "dock";
  $("status").textContent = flying ? "熔线竞速" : paused ? "航行暂停" : dock ? "岛坞装配" : complete ? "炉心守住" : "航线中断";
  $("statusLamp").dataset.live = String(flying);
  $("statusLamp").dataset.danger = String(state.phase === "lost");
  $("stageLabel").textContent = `${String(Math.min(3, state.stage + 1)).padStart(2, "0")} · ${names[Math.min(2, state.stage)]}`;
  $("dockBadge").textContent = state.stage === 0 && dock && !state.module ? "初次装配" : `泊位 ${String(state.stage + 1).padStart(2, "0")}`;
  $("modeBadge").textContent = flying ? "飞行中" : paused ? "暂停" : "待命";
  $("modeBadge").dataset.live = String(flying);
  $("routeReadout").textContent = state.route === "inner" ? "内航" : "外环";
  $("distanceReadout").textContent = String(Math.floor(state.totalProgress)).padStart(3, "0");
  $("speedReadout").textContent = String(Math.round(state.speed * 7.6)).padStart(2, "0");
  $("hullReadout").textContent = "●".repeat(Math.max(0, state.hull)) + "○".repeat(Math.max(0, state.maxHull - state.hull));
  $("energyReadout").textContent = `◆ ${String(state.energy).padStart(2, "0")}`;
  $("coreReadout").innerHTML = `${String(Math.max(0, state.coreIntegrity)).padStart(2, "0")} <small>/ 03</small>`;
  $("coreCount").textContent = String(state.cores).padStart(2, "0");
  $("moduleReadout").textContent = state.module ? MODULES[state.module].name : "未安装";
  const lead = Math.round(state.totalProgress - state.rivalDistance);
  $("rivalLead").innerHTML = `${lead < 0 ? "−" : "+"}${String(Math.abs(lead)).padStart(2, "0")} <small>米</small>`;
  $("playerRace").style.left = `${Math.min(100, Math.max(0, (state.totalProgress / 900) * 100))}%`;
  $("rivalRace").style.left = `${Math.min(100, Math.max(0, (state.rivalDistance / 900) * 100))}%`;
  $("recordBadge").textContent = `${Math.min(3, state.splits.length)} / 3 炉岛`;
  $("bestReadout").textContent = formatTime(state.bestTime);
  $("saveStatus").textContent = state.bestTime ? `个人最佳 ${formatTime(state.bestTime)} · 固定熔线编号 ${state.seed}` : `还没有完赛记录 · 固定熔线编号 ${state.seed}`;
  $("message").textContent = state.eventTimer > 0 && state.lastEvent ? state.lastEvent : state.report;
  $("dockPanel").hidden = !dock;
  $("flightPanel").hidden = !flying && !paused;
  $("coverLayer").hidden = flying;

  if (dock) {
    $("coverTitle").textContent = state.stage === 0 ? "熔炉泊位" : `${names[state.stage]} · 岛坞停靠`;
    $("coverText").textContent = state.stage === 0
      ? "先选外环或内航，挑一件模块并选安装硬点。启航后持续侧移躲开红色预警，按 Space 过载追上巡检艇。"
      : `第 ${state.stage + 1} 座炉岛已抵达。更换模块、改变航线，决定接下来优先保住炉心还是缩短赛程。`;
    $("coverAction").textContent = state.stage === 0 ? "安装模块并起航　→" : "装配后继续　→";
  } else if (paused) {
    $("coverTitle").textContent = "飞行暂挂";
    $("coverText").textContent = `第 ${state.stage + 1} 座炉岛 · 已飞 ${Math.floor(state.stageProgress)} 米。继续时保留船核、锻芯与当前危险预告。`;
    $("coverAction").textContent = "继续飞行　→";
  } else if (ended) {
    $("coverTitle").textContent = state.phase === "won" ? "炉火重新点亮" : "熔线中断";
    $("coverText").textContent = `${state.result} · 本次飞行 ${formatTime(state.time)}。${state.phase === "won" ? "尝试更少碰撞或换一条岛间航线，刷新个人纪录。" : "读红色预告带，留出侧移空间；或用过载追回巡检艇。"}`;
    $("coverAction").textContent = "重新起航　↻";
  }
  updateWarning();
  updateLists();
  updateButtons();
  scene?.render(state);
}

function startFlight() {
  if (state.phase === "paused") {
    resume(state);
    previousTime = performance.now();
    soundEvent("select");
    render();
    frame = requestAnimationFrame(tick);
    return;
  }
  if (state.phase === "won" || state.phase === "lost") {
    resetGame();
    return;
  }
  if (state.phase !== "dock") return;
  selectModule(state, state.selectedModule);
  selectMount(state, state.selectedMount);
  install(state, state.selectedModule, state.selectedMount);
  launch(state);
  cleanInput();
  soundEvent("select");
  previousTime = performance.now();
  render();
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(tick);
}

function resetGame() {
  cancelAnimationFrame(frame);
  cleanInput();
  state = reset(113, bestTime);
  lastEvent = "";
  previousTime = 0;
  render();
}

function tick(now) {
  if (state.phase !== "flight") return;
  const dt = previousTime ? Math.min(0.09, Math.max(0, (now - previousTime) / 1000)) : 0;
  previousTime = now;
  const steer = (held.has("KeyD") || held.has("ArrowRight") || held.has("touch-right") ? 1 : 0) - (held.has("KeyA") || held.has("ArrowLeft") || held.has("touch-left") ? 1 : 0);
  const throttle = (held.has("KeyW") || held.has("ArrowUp") || held.has("touch-throttle") ? 1 : 0) - (held.has("KeyS") || held.has("ArrowDown") || held.has("touch-brake") ? 1 : 0);
  const beforePhase = state.phase;
  const beforeHull = state.hull;
  const beforeEvent = state.lastEvent;
  step(state, { steer, throttle, boost: boostRequest, shield: shieldRequest }, dt);
  boostRequest = false;
  shieldRequest = false;
  if (state.lastEvent !== beforeEvent && state.lastEvent) {
    if (state.lastEvent.includes("擦撞")) soundEvent("hurt");
    else if (state.lastEvent.includes("成功") || state.lastEvent.includes("抵达") || state.lastEvent.includes("锻芯")) soundEvent("hit");
    else soundEvent("cast");
  } else if (state.hull < beforeHull) soundEvent("hurt");
  if (state.phase !== beforePhase && (state.phase === "won" || state.phase === "lost")) {
    soundEvent(state.phase === "won" ? "win" : "loss");
    if (state.phase === "won") {
      bestTime = state.bestTime;
      try { localStorage.setItem(STORAGE, JSON.stringify({ bestTime })); } catch {}
    }
    cleanInput();
  }
  render();
  if (state.phase === "flight") frame = requestAnimationFrame(tick);
}

document.querySelectorAll("[data-route]").forEach((button) => button.addEventListener("click", () => {
  if (selectRoute(state, button.dataset.route)) { soundEvent("select"); render(); }
}));
document.querySelectorAll("[data-module]").forEach((button) => button.addEventListener("click", () => {
  if (selectModule(state, button.dataset.module)) { soundEvent("select"); render(); }
}));
document.querySelectorAll("[data-mount]").forEach((button) => button.addEventListener("click", () => {
  if (selectMount(state, button.dataset.mount)) { soundEvent("select"); render(); }
}));
$("launch").addEventListener("click", startFlight);
$("coverAction").addEventListener("click", startFlight);
$("reset").addEventListener("click", resetGame);
$("pause").addEventListener("click", () => {
  if (state.phase === "flight") {
    pause(state); cleanInput(); cancelAnimationFrame(frame); render();
  } else if (state.phase === "paused") startFlight();
});
$("boost").addEventListener("click", () => {
  if (state.phase === "flight" && requestBoost(state)) { soundEvent("cast"); render(); }
});
$("shield").addEventListener("click", () => {
  if (state.phase === "flight") {
    if (activateShield(state)) { soundEvent("parry"); render(); }
  }
});
document.querySelectorAll("[data-drive]").forEach((button) => {
  button.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (state.phase !== "flight") return;
    held.add(`touch-${button.dataset.drive}`);
    button.dataset.held = "true";
    try { button.setPointerCapture(e.pointerId); } catch {}
  });
  const release = () => {
    held.delete(`touch-${button.dataset.drive}`);
    button.dataset.held = "false";
  };
  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("lostpointercapture", release);
});

addEventListener("keydown", (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (keyCodes.has(event.code)) {
    event.preventDefault();
    held.add(event.code);
  } else if (event.code === "Space") {
    event.preventDefault();
    if (!event.repeat) boostRequest = true;
  } else if (event.code === "KeyG") {
    event.preventDefault();
    if (!event.repeat) shieldRequest = true;
  } else if (event.code === "KeyP" && !event.repeat) {
    if (state.phase === "flight") { pause(state); cleanInput(); cancelAnimationFrame(frame); render(); }
    else if (state.phase === "paused") startFlight();
  } else if (event.code === "KeyR" && !event.repeat) resetGame();
  else if (event.code === "Enter" && !event.repeat) {
    if (state.phase === "dock" || state.phase === "paused") startFlight();
  }
}, { passive: false });
addEventListener("keyup", (event) => held.delete(event.code));
addEventListener("blur", cleanInput);
document.addEventListener("visibilitychange", () => {
  if (document.hidden && state.phase === "flight") {
    pause(state); cleanInput(); cancelAnimationFrame(frame); render();
  }
});

try {
  scene = createScene($("world"), state.seed);
  if (!scene.webgl) $("world").setAttribute("aria-label", "简化三维航图：三座浮岛、分离航线、危险预告和维修艇");
  const observer = new ResizeObserver(() => scene.resize());
  observer.observe($("stage"));
} catch (error) {
  console.error("Molten Isles scene could not be initialized", error);
  $("message").textContent = "三维场景初始化失败。刷新页面后可继续；如果 WebGL 不可用，将显示简化航图。";
}
render();
