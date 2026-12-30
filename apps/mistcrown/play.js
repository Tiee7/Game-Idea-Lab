import "../game-guide.js";
import { sound } from "../sound.js";
import { createScene } from "./scene.js";
import {
  brace,
  chooseUpgrade,
  createRun,
  establishRelay,
  finishRound,
  fireAt,
  orientationName,
  previewShot,
  rotateIsland,
  selectIsland,
  selectTarget,
  setAim,
  start,
  statusFor,
  validateRun,
} from "./game.js";

const $ = (id) => document.getElementById(id);
const STORAGE_KEY = "game-idea-lab-mistcrown-105";
let paused = false;
let scene;

function loadRun() {
  try {
    const run = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (validateRun(run)) return run;
  } catch {}
  return createRun(105);
}

let state = loadRun();
if (state.phase === "command" || state.phase === "upgrade") paused = true;

function saveRun() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
}

function update(next, event = "select") {
  if (next === state) return;
  const previousPhase = state.phase;
  const previousKills = state.kills;
  state = next;
  saveRun();
  if (state.phase === "won") sound("win");
  else if (state.phase === "lost") sound("loss");
  else if (state.kills > previousKills) sound("hit");
  else if (state.phase === "upgrade" || (state.phase !== previousPhase && state.phase === "command")) sound("rune");
  else sound(event);
  render();
}

function updateAim(value) {
  state = setAim(state, value);
  saveRun();
  render();
}

function renderTargets() {
  const list = $("target-list");
  list.replaceChildren();
  const alive = state.enemies.filter((enemy) => enemy.alive);
  if (!alive.length) {
    const empty = document.createElement("p");
    empty.className = "empty-targets";
    empty.textContent = "本段敌舰已击退。结束本轮，查看炮庭扩张。";
    list.append(empty);
    return;
  }
  for (const enemy of alive) {
    const button = document.createElement("button");
    button.className = "target-card";
    button.type = "button";
    button.dataset.target = enemy.id;
    button.setAttribute("aria-pressed", String(state.selectedTarget === enemy.id));
    const name = document.createElement("strong");
    name.textContent = enemy.name + (enemy.shield ? " · 护幕" : "");
    const detail = document.createElement("small");
    detail.className = "target-threat";
    detail.textContent = `命中 ${enemy.hp} 次 · ${enemy.eta} 轮到达`;
    button.append(name, detail);
    button.addEventListener("click", () => update(selectTarget(state, enemy.id), "select"));
    list.append(button);
  }
}

function renderCrew() {
  const list = $("crew-list");
  list.replaceChildren();
  for (const role of ["navigator", "gunner", "warden"]) {
    const item = state.crew[role];
    const token = document.createElement("div");
    token.className = "crew-token";
    token.dataset.role = role;
    token.dataset.spent = String(item.spent);
    const name = document.createElement("strong");
    name.textContent = item.name;
    const label = document.createElement("small");
    label.textContent = item.spent ? "本轮已行动" : "命令待下";
    token.append(name, label);
    list.append(token);
  }
}

function renderIslandChoices() {
  const selected = $("island-select");
  const linkSelect = $("relay-island");
  const previous = selected.value;
  selected.replaceChildren();
  linkSelect.replaceChildren();
  for (const island of state.islands) {
    const option = document.createElement("option");
    option.value = island.id;
    option.textContent = `${island.name} · 炮口朝${orientationName(island.rotation)}`;
    selected.append(option);
    if (island.id !== state.selectedIsland) {
      const linkOption = document.createElement("option");
      linkOption.value = island.id;
      linkOption.textContent = island.name;
      linkSelect.append(linkOption);
    }
  }
  selected.value = state.islands.some((island) => island.id === previous) ? previous : state.selectedIsland;
  if (![...linkSelect.options].some((option) => option.value === linkSelect.value)) linkSelect.selectedIndex = 0;
}

function render() {
  $("stage").textContent = statusFor(state);
  $("core").textContent = state.core;
  $("ammo").textContent = state.ammo;
  $("orders").textContent = `${state.orders} / 3`;
  $("message").textContent = state.message;
  $("start-layer").hidden = state.phase !== "ready";
  $("pause-layer").hidden = !paused;
  $("result-layer").hidden = state.phase !== "won" && state.phase !== "lost";
  $("upgrade-layer").hidden = state.phase !== "upgrade";
  $("pause").disabled = state.phase === "ready" || state.phase === "won" || state.phase === "lost";
  $("pause").textContent = paused ? "继续" : "暂停";
  $("pause").setAttribute("aria-pressed", String(paused));
  $("end-round").disabled = paused || state.phase !== "command" || state.orders < 1;
  const canOrder = state.phase === "command" && !paused;
  $("fire").disabled = !canOrder || state.crew.gunner.spent || state.ammo < 1 || !state.selectedTarget;
  $("turn-left").disabled = !canOrder || state.crew.navigator.spent;
  $("turn-right").disabled = !canOrder || state.crew.navigator.spent;
  $("link").disabled = !canOrder || state.crew.navigator.spent || state.relayCharges < 1 || state.islands.length < 2;
  $("brace").disabled = !canOrder || state.crew.warden.spent || state.wards < 1;
  $("ward-count").textContent = state.wards;
  $("aim").disabled = !canOrder || state.crew.gunner.spent;
  $("aim").value = state.aimOffset;
  $("aim-readout").textContent = `${state.aimOffset}°`;
  $("result-kicker").textContent = state.phase === "won" ? "远征记录 · 三段完成" : "远征记录 · 防线失守";
  $("result-title").textContent = state.phase === "won" ? "雾冠守住了" : "炮庭失守";
  $("result-copy").textContent = state.phase === "won"
    ? `你击退 ${state.kills} 艘敌舰，天文台完整度 ${state.core}/${state.maxCore}。下一个种子会改变敌舰方位和炮岛转向。`
    : `${state.message} 已击退 ${state.kills} 艘敌舰。重开可换种子，重新安排火力与护幕。`;

  renderTargets();
  renderCrew();
  renderIslandChoices();
  const shot = state.selectedTarget ? previewShot(state) : null;
  if (shot) {
    if (shot.blocked && [...$("relay-island").options].some((option) => option.value === shot.blocker)) {
      $("relay-island").value = shot.blocker;
    }
    const angleText = `瞄准误差 ${Math.round(shot.error)}° · 射界 ±30°`;
    $("shot-readout").textContent = shot.blocked && !shot.inArc
      ? `${angleText} · 目标在射界外且被遮住；先转岛，再连接遮挡岛。`
      : shot.blocked
        ? `${angleText} · 目标被 ${state.islands.find((island) => island.id === shot.blocker)?.name ?? "炮岛"} 遮住；搭星链可穿过。`
      : !shot.inArc
        ? `${angleText} · 目标在炮口射界外，先转岛。`
        : shot.accurate
          ? `${angleText} · 弱点已锁定，火线准确。`
          : `${angleText} · 调整准星，让误差进入 ${state.precision}°。`;
    $("shot-readout").dataset.good = String(shot.accurate);
  } else {
    $("shot-readout").textContent = "选择敌舰，查看炮口射界。";
    $("shot-readout").dataset.good = "false";
  }
  if (scene) scene.draw(state, paused);
}

function togglePause() {
  if (state.phase === "ready" || state.phase === "won" || state.phase === "lost" || state.phase === "upgrade") return;
  paused = !paused;
  if (!paused) saveRun();
  render();
}

function reset() {
  if (state.phase === "command" || state.phase === "upgrade") {
    if (!window.confirm("重新布防会结束当前战役，确定换一个种子吗？")) return;
  }
  const next = createRun(state.seed + 1);
  paused = false;
  update(next, "rune");
}

$("start").addEventListener("click", () => { paused = false; update(start(state), "rune"); });
$("reset").addEventListener("click", reset);
$("result-retry").addEventListener("click", reset);
$("pause").addEventListener("click", togglePause);
$("resume").addEventListener("click", togglePause);
$("end-round").addEventListener("click", () => update(finishRound(state), "select"));
$("island-select").addEventListener("change", () => update(selectIsland(state, $("island-select").value), "select"));
$("turn-left").addEventListener("click", () => update(rotateIsland(state, $("island-select").value, -1), "turn"));
$("turn-right").addEventListener("click", () => update(rotateIsland(state, $("island-select").value, 1), "turn"));
$("link").addEventListener("click", () => update(establishRelay(state, $("relay-island").value), "rune"));
$("brace").addEventListener("click", () => update(brace(state), "shield"));
$("fire").addEventListener("click", () => update(fireAt(state), "fire"));
$("aim").addEventListener("input", (event) => updateAim(Number(event.currentTarget.value)));
$("aim-down").addEventListener("click", () => updateAim(state.aimOffset - 1));
$("aim-up").addEventListener("click", () => updateAim(state.aimOffset + 1));
document.querySelectorAll("[data-upgrade]").forEach((button) => {
  button.addEventListener("click", () => update(chooseUpgrade(state, button.dataset.upgrade), "rune"));
});

document.addEventListener("keydown", (event) => {
  if (event.target instanceof Element && event.target.closest("input,textarea,select,[contenteditable=true]")) {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") return;
  }
  const key = event.key.toLowerCase();
  if (key === "p") { event.preventDefault(); togglePause(); return; }
  if (key === "arrowleft" || key === "a") { event.preventDefault(); updateAim(state.aimOffset - 1); return; }
  if (key === "arrowright" || key === "d") { event.preventDefault(); updateAim(state.aimOffset + 1); return; }
  if (key === " " || key === "spacebar") { event.preventDefault(); $("fire").click(); return; }
  if (key === "q") { event.preventDefault(); $("brace").click(); return; }
  if (key === "e") { event.preventDefault(); $("link").click(); return; }
  if (key === "enter") { event.preventDefault(); $("end-round").click(); return; }
  if (key === "r" && (state.phase === "won" || state.phase === "lost")) reset();
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden && state.phase === "command" && !paused) {
    paused = true;
    saveRun();
    render();
  }
});

try {
  scene = createScene($("arena"));
  $("arena").dataset.engine = "three";
  $("start").disabled = false;
  $("start").textContent = "开始布防";
  render();
} catch (error) {
  console.error(error);
  $("message").textContent = "立体炮庭无法启动。请换用支持 WebGL 2 的现代浏览器后重试。";
  $("start").disabled = true;
}

saveRun();
render();
window.addEventListener("pagehide", saveRun);
