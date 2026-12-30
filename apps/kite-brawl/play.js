import { sound } from "../sound.js";
import {
  BASE_CHARGE,
  CORE_MAX,
  DUELS,
  LANES,
  PILOT_MAX,
  arenaFor,
  chargedStrike,
  chooseRoute,
  continueRun,
  createRun,
  forge,
  guardLane,
  holdPosition,
  movePilot,
  observe,
  pauseRun,
  previewPath,
  quickStrike,
  startRun,
  statusText,
  toggleBrake,
  weave,
} from "./game.js";

const $ = (id) => document.getElementById(id);
const world = $("world"), fallback = $("fallback"), stage = $("stage");
const SAVE_KEY = "gil-kite-brawl-save-v1";
let run = createRun();
let saved = null;
let view = null;
let ctx = null;
let preview = null;
let lastStatus = run.status;

try {
  const candidate = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
  if (candidate && Number.isInteger(candidate.duel) && candidate.duel >= 0 && candidate.duel < DUELS && candidate.pilot && candidate.enemy && Array.isArray(candidate.links)) saved = candidate;
} catch {}

function save() {
  try {
    if (["won", "lost"].includes(run.status)) localStorage.removeItem(SAVE_KEY);
    else localStorage.setItem(SAVE_KEY, JSON.stringify(run));
  } catch {}
}

function laneName(lane) { return ["北线", "中线", "南线"][lane] || "中线"; }

function paintFallback() {
  if (!ctx) return;
  const box = fallback.getBoundingClientRect();
  const ratio = Math.min(devicePixelRatio || 1, 1.5);
  const width = Math.max(1, box.width), height = Math.max(1, box.height);
  if (fallback.width !== Math.round(width * ratio) || fallback.height !== Math.round(height * ratio)) {
    fallback.width = Math.round(width * ratio); fallback.height = Math.round(height * ratio);
  }
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "#101320"; ctx.fillRect(0, 0, width, height);
  const cell = Math.min((width - 56) / 7, (height - 80) / 3);
  const ox = (width - cell * 7) / 2, oy = (height - cell * 3) / 2;
  ctx.fillStyle = "#252a39"; ctx.fillRect(ox - 12, oy - 12, cell * 7 + 24, cell * 3 + 24);
  const arena = arenaFor(run);
  for (let lane = 0; lane < LANES; lane++) for (let x = 0; x < 7; x++) {
    const px = ox + x * cell, py = oy + lane * cell;
    ctx.fillStyle = (lane + x) % 2 ? "#303746" : "#39414d";
    ctx.fillRect(px + 2, py + 2, cell - 4, cell - 4);
    if (arena.hazards.some(([hx, hy]) => hx === x && hy === lane)) {
      ctx.fillStyle = "#ec594a"; ctx.fillRect(px + 5, py + 5, cell - 10, cell - 10);
    }
    if (arena.walls.some(([wx, wy]) => wx === x && wy === lane)) {
      ctx.fillStyle = "#9aa6b5"; ctx.fillRect(px + 5, py + 5, cell - 10, cell - 10);
    }
  }
  for (const link of run.links.filter((x) => x.integrity > 0)) {
    ctx.strokeStyle = "#69f5e2"; ctx.lineWidth = 5; ctx.beginPath();
    ctx.moveTo(ox, oy + (link.from + .5) * cell); ctx.lineTo(ox + cell * 7, oy + (link.to + .5) * cell); ctx.stroke();
  }
    if (run.intent && ["playing", "paused"].includes(run.status)) {
    ctx.fillStyle = "rgba(251,76,67,.22)";
    ctx.fillRect(ox, oy + run.intent.lane * cell, cell * 7, cell);
  }
  ctx.fillStyle = "#68e9dc"; ctx.beginPath();
  ctx.arc(ox + (run.pilot.x + .5) * cell, oy + (run.pilot.lane + .5) * cell, cell * .28, 0, Math.PI * 2); ctx.fill();
  if (run.enemy.hp > 0) {
    ctx.fillStyle = "#efa35d"; ctx.beginPath();
    ctx.arc(ox + (run.enemy.x + .5) * cell, oy + (run.enemy.lane + .5) * cell, cell * .3, 0, Math.PI * 2); ctx.fill();
  }
  if (preview?.dx !== undefined) {
    for (const cellPath of previewPath(run, preview.dx, preview.dy)) {
      ctx.strokeStyle = cellPath.hazard ? "#ff655b" : "#b2fff0"; ctx.lineWidth = 3;
      ctx.strokeRect(ox + cellPath.x * cell + 8, oy + cellPath.lane * cell + 8, cell - 16, cell - 16);
    }
  }
}

function render() {
  const state = run.status;
  $("status").textContent = statusText(run);
  $("score").textContent = String(run.score);
  $("stageCount").textContent = `${Math.min(run.duel + 1, DUELS)} / ${DUELS}`;
  $("enemyHp").textContent = `${run.enemy.hp} / ${run.enemy.maxHp}`;
  $("pilotHp").textContent = `${run.pilot.hp} / ${PILOT_MAX}`;
  $("coreHp").textContent = `${run.core} / ${CORE_MAX}`;
  $("charge").textContent = `${run.charge} / ${run.maxCharge}`;
  const coverage = run.links.filter((link) => link.integrity > 0).map((link) => link.to);
  $("coverage").textContent = `${new Set(coverage).size} / 3`;
  $("arenaName").textContent = run.arenaName;
  $("event").textContent = run.event;
  $("position").textContent = `车手 · 第 ${run.pilot.x + 1} 格 / ${laneName(run.pilot.lane)}`;
  $("objective").textContent = state === "intermission"
    ? `已胜 ${run.duel + 1} 场 · 风屑 ${run.scrap} · 选择路线后可制造一次升级`
    : state === "sealing"
      ? `终擂封闭中 · 结界覆盖 ${new Set(coverage).size} / 3 条入口`
      : `第 ${Math.min(run.duel + 1, DUELS)} / ${DUELS} 场 · ${run.enemy.name} ${run.enemy.hp}/${run.enemy.maxHp} · 核心 ${run.core}/${CORE_MAX}`;
  $("intent").textContent = run.intent && ["playing", "paused"].includes(state)
    ? `${run.intent.name} · 锁定${laneName(run.intent.lane)}`
    : state === "intermission" ? "路口已打开"
      : state === "sealing" ? "全域结界未完成"
        : state === "won" ? "三条入口已守住" : state === "lost" ? "本场结束" : "首招预告";

  const playing = state === "playing";
  const sealing = state === "sealing";
  for (const button of document.querySelectorAll("[data-action]")) button.disabled = !playing || run.pilotUsed;
  $("brake").disabled = !playing || run.pilotUsed;
  $("brake").textContent = run.brake ? "刹车：合" : "刹车：松";
  $("brake").setAttribute("aria-pressed", String(run.brake));
  $("jab").disabled = !playing || run.pilotUsed;
  $("lance").disabled = !playing || run.pilotUsed || run.charge <= 0;
  $("guard").disabled = !(playing || sealing) || run.wardenUsed || run.guardCharges <= 0;
  $("observe").disabled = !playing || run.wardenUsed;
  $("weave").disabled = !(playing || sealing) || run.wardenUsed || run.charge <= 0;
  $("hold").hidden = !sealing;
  $("hold").disabled = !sealing || run.pilotUsed;
  $("fromAnchor").disabled = !(playing || sealing) || run.wardenUsed;
  $("toAnchor").disabled = !(playing || sealing) || run.wardenUsed;
  $("intermission").hidden = state !== "intermission";
  $("safeRoute").disabled = run.routePicked;
  $("stormRoute").disabled = run.routePicked;
  $("forgeBattery").disabled = !run.routePicked || run.forged || run.scrap < 2;
  $("forgeGuard").disabled = !run.routePicked || run.forged || run.scrap < 2;
  $("continue").disabled = !run.routePicked;
  $("pause").disabled = !["playing", "paused"].includes(state);
  $("pause").textContent = state === "paused" ? "继续" : "暂停";
  $("pause").setAttribute("aria-pressed", String(state === "paused"));
  document.querySelector(".hud-title").dataset.live = String(playing);
  document.querySelector(".hud-title").dataset.danger = String(run.core <= 1 && playing);

  const overlay = $("startLayer");
  overlay.hidden = !["ready", "paused", "won", "lost"].includes(state);
  if (state === "ready") {
    $("overlayTitle").textContent = "守住三条风轨";
    $("overlayText").textContent = saved ? "本机保存了一场未完成的赛程。可以继续，也可以重开首场。" : "滑到合适距离出拳，让护阵者挡下通往核心的下一击。";
    $("start").textContent = "开始首场　▶";
    $("resume").hidden = !saved;
  } else if (state === "paused") {
    $("overlayTitle").textContent = "风轨静止";
    $("overlayText").textContent = "当前攻击预告保持不变。准备好后继续下达两名队员的命令。";
    $("start").textContent = "继续交锋　▶";
    $("resume").hidden = true;
  } else {
    $("overlayTitle").textContent = state === "won" ? "风楔守成" : "斗界失守";
    $("overlayText").textContent = state === "won" ? `五场决斗结束 · 得分 ${run.score}` : `${run.event} 可以重开并换一条路线。`;
    $("start").textContent = "重开赛程　↻";
    $("resume").hidden = true;
  }
  if (view) view.render(run, preview);
  else paintFallback();
}

function action(fn) {
  preview = null;
  const old = { status: run.status, pilot: run.pilot.hp, core: run.core, enemy: run.enemy.hp };
  fn(run);
  if (old.pilot > run.pilot.hp || old.core > run.core) sound("hurt");
  else if (old.enemy > run.enemy.hp) sound("kill");
  else if (old.status !== run.status && run.status === "won") sound("win");
  else if (old.status !== run.status || old.enemy !== run.enemy.hp) sound("select");
  save(); render();
}

const buttons = {
  left: () => movePilot(run, -1, 0),
  right: () => movePilot(run, 1, 0),
  up: () => movePilot(run, 0, -1),
  down: () => movePilot(run, 0, 1),
};
document.querySelectorAll("[data-action]").forEach((button) => {
  button.addEventListener("click", (event) => { event.preventDefault(); action(buttons[button.dataset.action]); });
  button.addEventListener("pointerenter", () => { const key = button.dataset.action; preview = { dx: key === "left" ? -1 : key === "right" ? 1 : 0, dy: key === "up" ? -1 : key === "down" ? 1 : 0 }; if (view) view.render(run, preview); else paintFallback(); });
  button.addEventListener("pointerleave", () => { preview = null; if (view) view.render(run, null); else paintFallback(); });
  button.addEventListener("contextmenu", (event) => event.preventDefault());
});

$("brake").addEventListener("click", () => action(toggleBrake));
$("jab").addEventListener("click", () => action(quickStrike));
$("lance").addEventListener("click", () => action(chargedStrike));
$("guard").addEventListener("click", () => action((s) => guardLane(s)));
$("observe").addEventListener("click", () => action(observe));
$("weave").addEventListener("click", () => action((s) => weave(s, Number($("fromAnchor").value), Number($("toAnchor").value))));
$("hold").addEventListener("click", () => action(holdPosition));
$("safeRoute").addEventListener("click", () => action((s) => chooseRoute(s, "safe")));
$("stormRoute").addEventListener("click", () => action((s) => chooseRoute(s, "storm")));
$("forgeBattery").addEventListener("click", () => action((s) => forge(s, "battery")));
$("forgeGuard").addEventListener("click", () => action((s) => forge(s, "guard")));
$("continue").addEventListener("click", () => action(continueRun));
$("start").addEventListener("click", () => {
  if (run.status === "paused") action(pauseRun);
  else if (["won", "lost"].includes(run.status)) { run = createRun(); startRun(run); save(); render(); }
  else action(startRun);
});
$("resume").addEventListener("click", () => {
  if (!saved) return;
  run = saved; saved = null;
  if (run.status === "paused") pauseRun(run);
  save(); render();
});
$("reset").addEventListener("click", () => { run = createRun(); saved = null; save(); render(); });
$("pause").addEventListener("click", () => { if (["playing", "paused"].includes(run.status)) action(pauseRun); });
addEventListener("keydown", (event) => {
  if (event.target instanceof Element && event.target.closest("input,textarea,select,summary")) return;
  const map = { ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right", ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down", KeyJ: "jab", KeyK: "lance", KeyG: "guard", KeyH: "observe", KeyL: "weave", Space: "brake", KeyP: "pause", KeyR: "reset" };
  const key = map[event.code];
  if (!key) return;
  event.preventDefault();
  if (event.repeat) return;
  if (key in buttons) action(buttons[key]);
  else if (key === "jab") action(quickStrike);
  else if (key === "lance") action(chargedStrike);
  else if (key === "guard") action((s) => guardLane(s));
  else if (key === "observe") action(observe);
  else if (key === "weave") $("weave").click();
  else if (key === "brake") action(toggleBrake);
  else if (key === "pause") $("pause").click();
  else if (key === "reset") $("reset").click();
});
stage.addEventListener("contextmenu", (event) => event.preventDefault());
stage.addEventListener("selectstart", (event) => event.preventDefault());

try {
  view = (await import("./scene.js")).createView(world);
} catch (error) {
  console.warn("Three.js fallback active", error);
  world.dataset.renderer = "unavailable";
  world.hidden = true; fallback.hidden = false; ctx = fallback.getContext("2d");
}

let lastFrame = 0;
function frame(time) {
  const renderInterval = world.dataset.renderer === "three-software" ? 50 : 33;
  if (time - lastFrame >= renderInterval) {
    if (view) view.render(run, preview, time);
    else paintFallback();
    lastFrame = time;
  }
  requestAnimationFrame(frame);
}
render();
$("start").disabled = false;
requestAnimationFrame(frame);
