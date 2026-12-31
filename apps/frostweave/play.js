import "../fullscreen.js";
import { sound } from "../sound.js";
import {
  ANCHORS,
  chooseRoute,
  connect,
  create,
  dodge,
  load,
  move,
  pulse,
  retry,
  selectAnchor,
  serialize,
  setGuard,
  start,
  strike,
  tick,
  WAVES,
} from "./game.js";
import { createScene } from "./scene.js";

const $ = (id) => document.getElementById(id);
const stage = $("stage");
const canvas = $("world");
const fallback = $("fallback");
const anchorLayer = $("anchors");
const SAVE_KEY = "gil-frostweave-campaign-v1";
const supportNames = { keeper: "守炉 · 预备拦截", weaver: "织光 · 增产守线", seer: "观星 · 延长预警" };
let run = create();
try { run = load(localStorage.getItem(SAVE_KEY)) || run; } catch { /* the game remains playable when storage is unavailable */ }
const scene = createScene(canvas, fallback);
let held = new Set();
let lastFrame = performance.now();
let lastSave = lastFrame;
let lastUiPaint = lastFrame;
let lastHeroHp = run.player.hp;
let lastCoreHp = run.core;
let lastPhase = run.phase;
let lastBossHp = run.boss.hp;
let anchorButtons = [];

function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(serialize(run))); } catch { /* private browsing may block storage */ }
}

function makeAnchors() {
  anchorLayer.replaceChildren();
  anchorButtons = ANCHORS.map((a) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "anchor-button";
    button.dataset.anchor = String(a.id);
    button.textContent = String(a.id + 1);
    button.title = `锚石 ${a.name}，点击后再点另一枚锚石织线`;
    button.setAttribute("aria-label", `锚石${a.id + 1} ${a.name}`);
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      if (run.phase === "play") sound("rune");
      else sound("select");
      selectAnchor(run, a.id);
      save();
      render();
    });
    anchorLayer.append(button);
    return button;
  });
  placeAnchors();
}

function placeAnchors() {
  const points = scene.projectedAnchors();
  anchorButtons.forEach((button, i) => {
    button.style.left = `${points[i].x}px`;
    button.style.top = `${points[i].y}px`;
  });
}

function text(id, value) { $(id).textContent = String(value); }
function percent(value, max) { return `${Math.max(0, Math.min(100, value / Math.max(1, max) * 100))}%`; }

function attackLabel() {
  if (run.phase === "ready") return "敌势未起";
  if (run.phase === "between") return "岔路整备 · 派遣守庭灵";
  if (run.phase === "won") return "守庭完成";
  if (run.phase === "lost") return "誓火耗尽";
  if (run.phase === "retry") return "本波失守 · 可重试";
  if (run.phase === "paused") return "已暂停 · 刷新后可续战";
  if (run.boss.mode === "recover") return "守誓人失衡 · 反击窗口";
  if (run.boss.attack?.type === "bell") return `钟炉被锁定 · ${run.boss.timer.toFixed(1)} 秒`;
  if (run.boss.attack?.type === "sweep") return `扇形横扫 · ${run.boss.timer.toFixed(1)} 秒`;
  return `视线长枪 · ${run.boss.timer.toFixed(1)} 秒`;
}

function renderOverlay() {
  const overlay = $("overlay");
  const options = $("route-options");
  const action = $("modal-action");
  const title = $("modal-title");
  const copy = $("modal-copy");
  const kicker = $("modal-kicker");
  const visible = ["ready", "paused", "between", "retry", "lost", "won"].includes(run.phase);
  overlay.hidden = !visible;
  options.hidden = run.phase !== "between";
  action.hidden = run.phase === "between";
  if (run.phase === "ready") {
    kicker.textContent = "OATHKEEPER · WAVE 01";
    title.textContent = "钟炉尚未熄灭";
    copy.textContent = "击破五波守誓人。先连锚石织出防线，再读红色预告、侧闪并在他收势时反击。";
    action.textContent = "开始守庭";
  } else if (run.phase === "paused") {
    kicker.textContent = "THE COURT IS STILL";
    title.textContent = "守庭暂歇";
    copy.textContent = `第 ${run.wave + 1} 波暂停中。钟炉、守线与护甲都从当前检查点续接。`;
    action.textContent = "继续战斗";
  } else if (run.phase === "between") {
    kicker.textContent = `WAVE ${String(run.wave + 1).padStart(2, "0")} CLEARED`;
    title.textContent = "选择下一条岔路";
    copy.textContent = "派一位守庭灵去下一座庭院。每种命令都会改变资源和读招方式。";
  } else if (run.phase === "retry") {
    kicker.textContent = `CHECKPOINT · ${run.lives} OATH FLAMES`;
    title.textContent = "这一波失守了";
    copy.textContent = run.message;
    action.textContent = "消耗誓火重试";
  } else if (run.phase === "lost") {
    kicker.textContent = "OATH EXHAUSTED";
    title.textContent = "霜庭沉入黑暗";
    copy.textContent = run.message;
    action.textContent = "重新开始战役";
  } else if (run.phase === "won") {
    kicker.textContent = "FIVE WAVES · COURT SECURED";
    title.textContent = "霜庭守住了";
    copy.textContent = run.message;
    action.textContent = "再守一次";
  }
}

function render() {
  text("status", ({ ready: "等待入庭", play: "守庭交锋", paused: "已暂停", between: "岔路整备", retry: "本波失守", lost: "誓火耗尽", won: "守庭完成" })[run.phase]);
  text("wave-label", `第 ${Math.min(WAVES, run.wave + 1)} / ${WAVES} 波`);
  text("boss-value", `${Math.max(0, run.boss.hp)} / ${run.boss.maxHp}`);
  text("core-value", `${run.core} / ${run.coreMax}`);
  text("light-value", `${run.energy} / ${run.energyMax}`);
  text("lives-value", run.lives);
  text("hero-value", `${run.player.hp} / ${run.player.maxHp}`);
  text("stamina-value", Math.round(run.player.stamina));
  text("score", run.score);
  text("order-value", supportNames[run.support] || supportNames.keeper);
  text("route-value", run.routeHistory.length ? `已走 ${run.routeHistory.map((x) => ({ keeper: "钟廊", weaver: "霜缝", seer: "高庭" })[x]).join(" → ")}` : "选一条岔路后进入下一波");
  text("message", run.message);
  text("intent-label", attackLabel());
  text("scene-readout", run.phase === "between" ? "回廊岔路 · 守庭灵待命" : `霜庭中轴 · ${run.links.length} 条守线`);
  $("boss-bar").style.width = percent(run.boss.hp, run.boss.maxHp);
  $("core-bar").style.width = percent(run.core, run.coreMax);
  $("light-bar").style.width = percent(run.energy, run.energyMax);
  $("stamina-bar").style.width = percent(run.player.stamina, run.player.staminaMax);
  $("status-dot").parentElement.dataset.live = String(run.phase === "play");
  $("status-dot").parentElement.dataset.danger = String(run.player.hp <= 1 || run.core <= 1);
  $("live-dot").parentElement.dataset.live = String(run.phase === "play");
  $("live-dot").parentElement.dataset.danger = String(run.boss.mode === "tell" && run.phase === "play");
  const pips = $("life-pips");
  pips.replaceChildren(...Array.from({ length: run.lives }, () => { const i = document.createElement("i"); return i; }));
  anchorButtons.forEach((button, i) => {
    button.dataset.selected = String(run.selectedAnchor === i);
    button.dataset.linked = String(run.links.some((e) => e.a === i || e.b === i));
    button.disabled = !["ready", "play", "between"].includes(run.phase);
  });
  $("pause").disabled = !["play", "paused"].includes(run.phase);
  $("pause").setAttribute("aria-pressed", String(run.phase === "paused"));
  stage.dataset.engine = scene.webgl ? "three" : "flat";
  stage.dataset.phase = run.phase;
  stage.dataset.bossMode = run.boss.mode;
  stage.dataset.bossHp = String(run.boss.hp);
  stage.dataset.bossTimer = run.boss.timer.toFixed(2);
  stage.dataset.bossAttack = run.boss.attack?.type || "";
  stage.dataset.punished = String(run.boss.punished);
  stage.dataset.linkCount = String(run.links.length);
  stage.dataset.playerHp = String(run.player.hp);
  stage.dataset.coreHp = String(run.core);
  stage.dataset.playerX = run.player.x.toFixed(2);
  stage.dataset.playerZ = run.player.z.toFixed(2);
  stage.dataset.bossX = run.boss.x.x.toFixed(2);
  stage.dataset.bossZ = run.boss.x.z.toFixed(2);
  renderOverlay();
}

function act(fn, successSound = "select") {
  const beforeHp = run.boss.hp;
  const result = fn();
  if (result) {
    if (run.boss.hp < beforeHp) sound("hit");
    else sound(successSound);
    save(); render();
  }
  return result;
}

function movementVector() {
  const x = (held.has("right") || held.has("d") || held.has("arrowright") ? 1 : 0) - (held.has("left") || held.has("a") || held.has("arrowleft") ? 1 : 0);
  const z = (held.has("down") || held.has("s") || held.has("arrowdown") ? 1 : 0) - (held.has("up") || held.has("w") || held.has("arrowup") ? 1 : 0);
  return { x, z };
}

function actionFor(name) {
  if (name === "attack") return act(() => strike(run), "slash");
  if (name === "dodge") {
    const v = movementVector();
    const before = run.player.stamina;
    const ok = dodge(run, v.x, v.z);
    if (ok) { sound("dodge"); save(); render(); }
    else if (run.player.stamina !== before) render();
    return ok;
  }
  if (name === "pulse") return act(() => pulse(run), "cast");
  if (name === "guard-on") { if (setGuard(run, true)) { sound("lock"); render(); } return true; }
  if (name === "guard-off") { setGuard(run, false); save(); render(); return true; }
  return false;
}

function togglePause() {
  if (run.phase === "play") {
    run.phase = "paused";
    run.player.guard = false;
    held.clear();
    sound("select");
    save(); render();
  } else if (run.phase === "paused") {
    run.phase = "play";
    sound("select");
    save(); render();
  }
}

$("modal-action").addEventListener("click", () => {
  if (run.phase === "ready") { start(run); sound("rune"); }
  else if (run.phase === "paused") run.phase = "play";
  else if (run.phase === "retry") { retry(run); sound("rune"); }
  else if (run.phase === "lost" || run.phase === "won") run = create();
  save(); render();
});

document.querySelectorAll("[data-route]").forEach((button) => {
  button.addEventListener("click", () => {
    chooseRoute(run, button.dataset.route);
    sound("rune"); save(); render();
  });
});

$("reset").addEventListener("click", () => {
  run = create(); held.clear(); save(); render(); sound("select");
});
$("pause").addEventListener("click", togglePause);
$("attack").addEventListener("click", () => actionFor("attack"));
$("dodge").addEventListener("click", () => actionFor("dodge"));
$("pulse").addEventListener("click", () => actionFor("pulse"));
const guardButton = $("guard");
guardButton.addEventListener("pointerdown", (event) => { event.preventDefault(); guardButton.setPointerCapture?.(event.pointerId); actionFor("guard-on"); });
guardButton.addEventListener("pointerup", (event) => { event.preventDefault(); actionFor("guard-off"); });
guardButton.addEventListener("pointercancel", () => actionFor("guard-off"));
guardButton.addEventListener("lostpointercapture", () => actionFor("guard-off"));

document.querySelectorAll("[data-move]").forEach((button) => {
  const dir = button.dataset.move;
  const release = () => held.delete(dir);
  button.addEventListener("pointerdown", (event) => { event.preventDefault(); held.add(dir); button.setPointerCapture?.(event.pointerId); });
  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("lostpointercapture", release);
  button.addEventListener("contextmenu", (event) => event.preventDefault());
});

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) event.preventDefault();
  if (event.repeat && [" ", "j", "e"].includes(key)) return;
  if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) held.add(key);
  if (key === " ") actionFor("dodge");
  if (key === "j" || key === "enter") actionFor("attack");
  if (key === "e") actionFor("pulse");
  if (key === "k" && !event.repeat) actionFor("guard-on");
  if (key === "p" && !event.repeat) togglePause();
  if (/^[1-6]$/.test(key)) selectAnchor(run, Number(key) - 1);
  render();
});
window.addEventListener("keyup", (event) => {
  const key = event.key.toLowerCase();
  held.delete(key);
  if (key === "k") actionFor("guard-off");
});
window.addEventListener("blur", () => { held.clear(); if (run.player.guard) actionFor("guard-off"); });
document.addEventListener("visibilitychange", () => {
  held.clear();
  if (document.hidden && run.phase === "play") togglePause();
});

makeAnchors();
const resize = new ResizeObserver(() => { scene.resize(); placeAnchors(); render(); });
resize.observe(stage);
window.addEventListener("resize", placeAnchors);

function frame(now) {
  const dt = Math.min(.18, Math.max(0, (now - lastFrame) / 1000));
  lastFrame = now;
  if (run.phase === "play") {
    const direction = movementVector();
    if (direction.x || direction.z) move(run, direction.x, direction.z, dt);
    tick(run, dt);
    if (now - lastSave > 850) { save(); lastSave = now; }
  }
  scene.update(run, dt);
  if (run.player.hp < lastHeroHp || run.core < lastCoreHp) sound("hurt");
  if (run.boss.hp < lastBossHp) lastBossHp = run.boss.hp;
  else if (run.phase === "between" && lastPhase === "play") sound("kill");
  else if (run.phase === "won" && lastPhase !== "won") sound("win");
  else if (["retry", "lost"].includes(run.phase) && !["retry", "lost"].includes(lastPhase)) sound("loss");
  lastHeroHp = run.player.hp;
  lastCoreHp = run.core;
  lastPhase = run.phase;
  if (now - lastUiPaint >= 100) {
    render();
    lastUiPaint = now;
  }
  requestAnimationFrame(frame);
}
render();
requestAnimationFrame(frame);

