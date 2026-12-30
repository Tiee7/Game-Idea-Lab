import { sound } from "../sound.js";
import {
  ATTACK_NAMES,
  ARMOR_PER_WAVE,
  CORE,
  coverSectors,
  createRun,
  dodge,
  forecast,
  laneCount,
  move,
  objective,
  pause,
  rotateCover,
  startRun,
  statusText,
  strike,
  vent,
} from "./game.js";

const $ = (id) => document.getElementById(id);
const world = $("world");
const fallback = $("fallback");
const stage = $("stage");
let run = createRun();
let view = null;
let chart = null;
let scanTimer = 0;
let lastStatus = run.status;
let lastCore = run.core;
let lastHits = run.hits;
let best = 0;
try { best = Number(localStorage.getItem("gil-kiln-oath-best")) || 0; } catch {}

function attackText() {
  if (run.exposed) return "散热核开放 · 反击窗口";
  if (!run.intent) return "炉卫未锁定";
  return `${ATTACK_NAMES[run.intent.type]} · ${run.intent.sector + 1} 号扇区`;
}

function paintChart() {
  if (!chart) return;
  const box = fallback.getBoundingClientRect();
  const ratio = Math.min(devicePixelRatio || 1, 1.5);
  const width = Math.max(1, box.width), height = Math.max(1, box.height);
  if (fallback.width !== Math.round(width * ratio) || fallback.height !== Math.round(height * ratio)) {
    fallback.width = Math.round(width * ratio);
    fallback.height = Math.round(height * ratio);
  }
  const c = chart;
  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  c.clearRect(0, 0, width, height);
  c.fillStyle = "#091116";
  c.fillRect(0, 0, width, height);
  const radius = Math.min(width, height) * 0.39;
  const cx = width * 0.5, cy = height * 0.54;
  const gap = radius / 4;
  for (let lane = 1; lane <= laneCount(run); lane++) {
    c.beginPath();
    c.arc(cx, cy, gap * lane, 0, Math.PI * 2);
    c.strokeStyle = lane === laneCount(run) ? "#bb7845" : "#435156";
    c.lineWidth = lane === laneCount(run) ? 4 : 2;
    c.stroke();
  }
  for (let s = 0; s < 8; s++) {
    const a = (s / 8) * Math.PI * 2;
    c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
    c.strokeStyle = "#28353a"; c.lineWidth = 1; c.stroke();
  }
  const covers = coverSectors(run);
  for (const sector of covers) {
    const a = (sector / 8) * Math.PI * 2;
    c.beginPath(); c.arc(cx, cy, gap * 1.45, a - .19, a + .19);
    c.strokeStyle = run.intent?.sector === sector ? "#8deee2" : "#d2a15b";
    c.lineWidth = 9; c.lineCap = "round"; c.stroke();
  }
  if (run.intent && !run.exposed) {
    const a = (run.intent.sector / 8) * Math.PI * 2;
    c.strokeStyle = "#ef5747"; c.lineWidth = run.intent.type === "fan" ? 7 : 3;
    c.beginPath();
    if (run.intent.type === "crush") c.arc(cx, cy, gap * 1.12, 0, Math.PI * 2);
    else { c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius); }
    c.stroke();
  }
  c.beginPath(); c.arc(cx, cy, gap * .52, 0, Math.PI * 2); c.fillStyle = run.exposed ? "#62e8d7" : "#ec6942"; c.fill();
  c.beginPath(); c.arc(cx, cy, gap * .25, 0, Math.PI * 2); c.fillStyle = "#ffdda1"; c.fill();
  const p = run.player, angle = (p.sector / 8) * Math.PI * 2, pr = gap * p.lane;
  c.save(); c.translate(cx + Math.cos(angle) * pr, cy + Math.sin(angle) * pr); c.rotate(angle + Math.PI / 2);
  c.fillStyle = "#b7f2e8"; c.strokeStyle = "#15282c"; c.lineWidth = 2;
  c.beginPath(); c.roundRect(-10, -18, 20, 36, 5); c.fill(); c.stroke();
  c.fillStyle = "#db9560"; c.fillRect(-4, -14, 8, 9); c.restore();
}

function persistBest() {
  if (run.status !== "won") return;
  const value = run.score;
  if (value <= best) return;
  best = value;
  try { localStorage.setItem("gil-kiln-oath-best", String(best)); } catch {}
}

function renderHud() {
  $("status").textContent = statusText(run);
  $("score").textContent = String(run.score);
  $("phase").textContent = `${Math.min(run.wave + 1, 3)} / 3`;
  $("armor").textContent = `${run.boss} / ${ARMOR_PER_WAVE}`;
  $("dashes").textContent = `${run.dashes} / 2`;
  $("core").textContent = `${run.core} / ${CORE}`;
  $("objective").textContent = objective(run);
  $("intent").textContent = attackText();
  $("reading").textContent = run.exposed ? "青白散热核" : run.intent?.type === "crush" ? "避开内圈" : run.intent?.type === "fan" ? "横扫三格" : "红线锁定";
  $("event").textContent = run.event;
  $("position").textContent = `轨道 ${run.player.lane} · 扇区 ${run.player.sector + 1}`;
  $("pause").disabled = !["playing", "paused"].includes(run.status);
  $("pause").textContent = run.status === "paused" ? "继续" : "暂停";
  $("pause").setAttribute("aria-pressed", String(run.status === "paused"));
  const active = run.status === "playing";
  document.querySelector(".hud-title").dataset.live = String(active);
  document.querySelector(".hud-title").dataset.danger = String(run.core <= 1 && active);
  const overlay = $("startLayer");
  overlay.hidden = active;
  if (run.status === "ready") {
    $("overlayTitle").textContent = "熔室封锁";
    $("overlayText").textContent = "三道炉印、四格机舱。读准红色预告，在炉卫失衡时反击。";
    $("start").textContent = "启动熔车　▶";
  } else if (run.status === "paused") {
    $("overlayTitle").textContent = "炉膛静默";
    $("overlayText").textContent = "攻击预告仍被固定。准备好后继续交锋。";
    $("start").textContent = "继续交锋　▶";
  } else {
    $("overlayTitle").textContent = run.status === "won" ? "炉誓兑现" : "熔室失守";
    $("overlayText").textContent = run.status === "won"
      ? `三道炉印击碎 · 得分 ${run.score} · ${best ? `个人纪录 ${best}` : ""}`
      : `核心完整度 ${run.core}/${CORE}。可以重新读招再战。`;
    $("start").textContent = "再进熔室　↻";
  }
  persistBest();
}

function refreshSound(before) {
  if (before.core > run.core) sound("hurt");
  else if (before.hits < run.hits) sound("kill");
  else if (before.status !== run.status && run.status === "won") sound("win");
  else if (before.status !== run.status || before.evades < run.evades) sound("select");
}

function doAction(fn) {
  if (run.status !== "playing") return;
  const before = { status: run.status, core: run.core, hits: run.hits, evades: run.evades };
  window.clearTimeout(scanTimer);
  $("forecast").hidden = true;
  fn(run);
  refreshSound(before);
  renderHud();
  paintChart();
}

function begin() {
  if (run.status === "ready") startRun(run);
  else if (run.status === "paused") pause(run);
  else if (["won", "lost"].includes(run.status)) {
    run = createRun();
    startRun(run);
  }
  renderHud();
  sound("select");
}

function showForecast() {
  if (run.status !== "playing") return;
  const rows = forecast(run, 3);
  $("forecast").innerHTML = "之后三击：" + rows.map((x) => `${ATTACK_NAMES[x.type]} ${x.sector + 1}`).join("　›　");
  $("forecast").hidden = false;
  window.clearTimeout(scanTimer);
  scanTimer = window.setTimeout(() => { $("forecast").hidden = true; }, 3400);
}

function action(name) {
  const actions = {
    left: () => doAction((s) => move(s, -1, 0)),
    right: () => doAction((s) => move(s, 1, 0)),
    inner: () => doAction((s) => move(s, 0, -1)),
    outer: () => doAction((s) => move(s, 0, 1)),
    dodge: () => doAction(dodge),
    "turn-left": () => doAction((s) => rotateCover(s, -1)),
    "turn-right": () => doAction((s) => rotateCover(s, 1)),
    strike: () => doAction(strike),
    vent: () => doAction(vent),
    scan: showForecast,
  };
  actions[name]?.();
}

document.querySelectorAll("[data-action]").forEach((button) => {
  button.addEventListener("click", (event) => {
    event.preventDefault();
    action(button.dataset.action);
  });
  button.addEventListener("contextmenu", (event) => event.preventDefault());
});
$("start").addEventListener("click", begin);
$("reset").addEventListener("click", () => { run = createRun(); renderHud(); paintChart(); });
$("pause").addEventListener("click", () => {
  if (["playing", "paused"].includes(run.status)) pause(run);
  renderHud();
});
addEventListener("keydown", (event) => {
  if (event.target instanceof Element && event.target.closest("input,textarea,select,summary")) return;
  const map = {
    ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right",
    ArrowUp: "inner", KeyW: "inner", ArrowDown: "outer", KeyS: "outer",
    Space: "dodge", KeyQ: "turn-left", KeyE: "turn-right", KeyJ: "strike", Enter: "strike", KeyF: "vent",
    KeyP: "pause", KeyR: "reset", Tab: "scan",
  };
  const name = map[event.code];
  if (!name) return;
  event.preventDefault();
  if (event.repeat) return;
  if (name === "pause") { $("pause").click(); return; }
  if (name === "reset") { $("reset").click(); return; }
  action(name);
});
addEventListener("blur", () => {
  if (run.status === "playing") {
    pause(run);
    renderHud();
  }
});
stage.addEventListener("contextmenu", (event) => event.preventDefault());
stage.addEventListener("selectstart", (event) => event.preventDefault());

try {
  view = (await import("./scene.js")).createView(world);
} catch (error) {
  console.warn("Three.js fallback active", error);
  world.hidden = true;
  fallback.hidden = false;
  chart = fallback.getContext("2d");
  if (!chart) $("event").textContent = "当前设备无法启动三维画面或战术图，但键盘规则仍可操作。";
}

function frame(time) {
  if (view) view.render(run, time);
  else paintChart();
  requestAnimationFrame(frame);
}
world.addEventListener("webglcontextlost", (event) => {
  event.preventDefault();
  view?.dispose();
  view = null;
  world.hidden = true;
  fallback.hidden = false;
  chart = fallback.getContext("2d");
  renderHud();
});
renderHud();
requestAnimationFrame(frame);

