import "../fullscreen.js";
import "../game-guide.js";
import { sound } from "../sound.js";
import {
  chooseUpgrade,
  create,
  connect,
  dodge,
  load,
  move,
  parry,
  place,
  poweredSockets,
  serialize,
  start,
  strike,
  tick,
  togglePause,
} from "./game.js";
import { createScene } from "./scene.js";

const $ = (id) => document.getElementById(id);
const SAVE_KEY = "gil-furnace-ward-run-v1";
const stage = $("stage");
const canvas = $("world");
const fallback = $("fallback");
const scene = createScene(canvas, fallback);
let state = create(122);
try { state = load(localStorage.getItem(SAVE_KEY)) || state; } catch { /* storage is optional */ }
let buildMode = "forge";
let linkFrom = null;
let selectedSocket = null;
let confirmReset = false;
let lastMove = { lane: 0, sector: 1 };
let lastFrame = performance.now();
let lastUi = 0;
let lastSave = 0;
const heldMoves = new Set();

for (let lane = 0; lane < 3; lane++) {
  for (let sector = 0; sector < 8; sector++) {
    const option = document.createElement("option");
    option.value = String(lane * 8 + sector);
    option.textContent = `第 ${lane + 1} 圈 · ${sector + 1} 号`;
    $("socket-picker").append(option);
  }
}

function save() {
  try { localStorage.setItem(SAVE_KEY, serialize(state)); } catch { /* storage can be disabled */ }
}

function pct(value, max) { return `${Math.max(0, Math.min(100, value / Math.max(1, max) * 100))}%`; }

function renderOverlay() {
  const overlay = $("overlay");
  const options = $("upgrade-options");
  const primary = $("primary");
  const cancel = $("cancel-reset");
  const visible = confirmReset || ["ready", "paused", "between", "won", "lost"].includes(state.phase);
  overlay.hidden = !visible;
  options.hidden = state.phase !== "between" || confirmReset;
  cancel.hidden = !confirmReset;
  primary.hidden = state.phase === "between" && !confirmReset;
  if (confirmReset) {
    $("modal-kicker").textContent = "RESET · CURRENT CAMPAIGN";
    $("modal-title").textContent = "清空三圈进度？";
    $("modal-copy").textContent = "重新点炉会清空本局位置、连线、首领血量和已选改装。";
    primary.textContent = "确认重新开始";
  } else if (state.phase === "ready") {
    $("modal-kicker").textContent = "THE LAST FURNACE · 01 / 03";
    $("modal-title").textContent = "熔轨尚未熄灭";
    $("modal-copy").textContent = "守住三圈回路。攻击、弹反和布线争用你的时间；在预告轨段移位前决定从哪里接回产能。";
    primary.textContent = "点燃第一圈";
  } else if (state.phase === "paused") {
    $("modal-kicker").textContent = `CIRCUIT ${String(state.wave + 1).padStart(2, "0")} · PAUSED`;
    $("modal-title").textContent = "炉脉暂歇";
    $("modal-copy").textContent = "敌首、裂隙和产能全部停在当前时刻。继续后从同一局面接战。";
    primary.textContent = "继续守炉";
  } else if (state.phase === "between") {
    $("modal-kicker").textContent = `CIRCUIT ${String(state.wave + 1).padStart(2, "0")} · CLEAR`;
    $("modal-title").textContent = "调校下一圈";
    $("modal-copy").textContent = "选一项改装。三种路线会改变余烬、炉心耐久或下一圈的弹反容错。";
  } else if (state.phase === "won") {
    $("modal-kicker").textContent = "THREE CIRCUITS · FURNACE SAFE";
    $("modal-title").textContent = "炉心仍在运转";
    $("modal-copy").textContent = state.message;
    primary.textContent = "再巡一局";
  } else if (state.phase === "lost") {
    $("modal-kicker").textContent = "CIRCUIT BREACHED";
    $("modal-title").textContent = "这圈守不住了";
    $("modal-copy").textContent = state.message;
    primary.textContent = "重新点炉";
  }
}

function render() {
  const powered = poweredSockets(state);
  const forges = [...powered].filter((id) => state.devices[id] === "forge").length;
  const wards = [...powered].filter((id) => state.devices[id] === "ward").length;
  $("status").textContent = ({ ready: "待开炉", play: "巡炉交锋", paused: "已暂停", between: "炉脉整备", won: "三圈守成", lost: "回路断裂" })[state.phase];
  $("wave-label").textContent = `第 ${Math.min(3, state.wave + 1)} / 3 圈`;
  $("core-value").textContent = `${state.core} / ${state.coreMax}`;
  $("hero-value").textContent = `${state.player.hp} / ${state.player.maxHp}`;
  $("energy-value").textContent = `${state.energy} / ${state.energyMax}`;
  $("boss-value").textContent = `${state.boss.hp} / ${state.boss.maxHp}`;
  $("core-bar").style.width = pct(state.core, state.coreMax);
  $("hero-bar").style.width = pct(state.player.hp, state.player.maxHp);
  $("energy-bar").style.width = pct(state.energy, state.energyMax);
  $("boss-bar").style.width = pct(state.boss.hp, state.boss.maxHp);
  $("position-value").textContent = `第 ${state.player.lane + 1} 圈 · ${state.player.sector + 1} 号`;
  $("network-value").textContent = `${forges} 熔座 · ${wards} 护轨`;
  $("message").textContent = state.message;
  $("score").textContent = String(state.score);
  $("intent-label").textContent = state.phase === "between" ? "胜利整备 · 选择改装" : state.phase === "won" ? "三圈炉脉已守住" : state.phase === "lost" ? "危险或炉心失守" : state.phase === "paused" ? "暂停 · 时间冻结" : state.phase === "ready" ? "炉火待燃" : state.boss.mode === "tell" ? "敌首出手预告 · 弹反或闪步" : state.boss.mode === "recover" ? "敌首失衡 · 近战窗口" : "敌首沿熔轨压近";
  $("scene-readout").textContent = state.hazard.mode === "warning" ? `裂隙预告 · 第 ${state.hazard.lane + 1} 圈 ${state.hazard.sector + 1} 号段` : state.hazard.mode === "active" ? "裂隙已点亮 · 危险轨段避让" : `炉心完整 · 第 ${state.wave + 1} 圈`;
  $("status-pill").dataset.live = String(state.phase === "play");
  $("status-pill").dataset.danger = String(state.phase === "lost" || state.core <= 1 || state.player.hp <= 1);
  $("live-dot").parentElement.dataset.live = String(state.phase === "play");
  $("live-dot").parentElement.dataset.danger = String(state.phase === "play" && (state.boss.mode === "tell" || state.hazard.mode === "active"));
  $("pause").disabled = !["play", "paused"].includes(state.phase);
  $("pause").setAttribute("aria-pressed", String(state.phase === "paused"));
  $("strike").disabled = state.phase !== "play" || state.time < state.player.attackReadyAt;
  $("stage").dataset.engine = scene.webgl ? "three" : "flat";
  $("stage").dataset.phase = state.phase;
  $("stage").dataset.wave = String(state.wave);
  $("stage").dataset.bossMode = state.boss.mode;
  $("stage").dataset.bossHp = String(state.boss.hp);
  $("stage").dataset.coreHp = String(state.core);
  $("stage").dataset.playerLane = String(state.player.lane);
  $("stage").dataset.playerSector = String(state.player.sector);
  $("stage").dataset.bossLane = String(state.boss.lane);
  $("stage").dataset.bossSector = String(state.boss.sector);
  $("stage").dataset.hazardMode = state.hazard.mode;
  $("stage").dataset.hazardLane = String(state.hazard.lane);
  $("stage").dataset.hazardSector = String(state.hazard.sector);
  $("stage").dataset.linkCount = String(state.links.length);
  $("stage").dataset.poweredForges = String(forges);
  $("stage").dataset.poweredWards = String(wards);
  $("stage").dataset.deviceCount = String(state.devices.filter(Boolean).length);
  $("socket-hint").textContent = linkFrom !== null
    ? `已选 ${linkFrom % 8 + 1} 号接点，再选相邻设备`
    : selectedSocket !== null
      ? `第 ${Math.floor(selectedSocket / 8) + 1} 圈 · ${selectedSocket % 8 + 1} 号插槽`
      : buildMode === "link" ? "依次点选两个已放置的相邻设备" : `选${buildMode === "forge" ? "熔座" : "护轨"}后点击附近空插槽`;
  $("socket-picker").value = String(selectedSocket ?? linkFrom ?? "");
  for (const button of document.querySelectorAll("[data-mode]")) button.setAttribute("aria-pressed", String(button.dataset.mode === buildMode));
  scene.update(state, powered, selectedSocket ?? linkFrom);
  renderOverlay();
}

function moveBy(direction) {
  if (state.phase !== "play") return;
  const map = { left: [0, -1], right: [0, 1], up: [-1, 0], down: [1, 0] };
  const [laneDelta, sectorDelta] = map[direction];
  const before = state;
  state = move(state, laneDelta, sectorDelta);
  if (state !== before) {
    lastMove = { lane: laneDelta, sector: sectorDelta };
    if (state.phase === "lost") sound("damage"); else sound("select");
    save(); render();
  }
}

function handleSocketId(id) {
  if (state.phase !== "play") return;
  if (!Number.isInteger(id)) return;
  selectedSocket = id;
  if (buildMode === "link") {
    if (linkFrom === null) {
      linkFrom = id;
      $("socket-hint").textContent = `已选 ${id % 8 + 1} 号接点，再选相邻设备`;
      sound("select");
      render();
      return;
    }
    const old = state;
    state = connect(state, linkFrom, id);
    linkFrom = null;
    if (state !== old) sound("rune"); else sound("select");
    save(); render();
    return;
  }
  const old = state;
  state = place(state, Math.floor(id / 8), id % 8, buildMode);
  if (state !== old) sound("rune"); else sound("select");
  save(); render();
}

function handleSocket(event) {
  event.preventDefault();
  handleSocketId(scene.pickSocket(event));
}

function act(action) {
  if (state.phase !== "play") return;
  const old = state;
  if (action === "strike") state = strike(state);
  if (action === "parry") state = parry(state);
  if (action === "dodge") state = dodge(state, lastMove.lane, lastMove.sector);
  if (state !== old) {
    sound(action === "strike" && state.boss.hp < old.boss.hp ? "hit" : action === "dodge" ? "dodge" : action === "parry" ? "lock" : "slash");
    save(); render();
  }
}

function setMode(mode) {
  buildMode = mode;
  selectedSocket = null;
  linkFrom = null;
  sound("select");
  render();
}

function resetRun() {
  state = create(state.seed);
  confirmReset = false;
  linkFrom = null;
  selectedSocket = null;
  save(); render();
}

$("primary").addEventListener("click", () => {
  sound("select");
  if (confirmReset) { resetRun(); return; }
  if (state.phase === "ready") state = start(state);
  else if (state.phase === "paused") state = togglePause(state);
  else if (state.phase === "won" || state.phase === "lost") state = start(create(state.seed));
  save(); render();
});
$("cancel-reset").addEventListener("click", () => { confirmReset = false; render(); });
$("reset").addEventListener("click", () => { confirmReset = true; render(); });
$("pause").addEventListener("click", () => {
  state = togglePause(state);
  save(); render(); sound("select");
});
$("strike").addEventListener("click", () => act("strike"));
$("parry").addEventListener("click", () => act("parry"));
$("dodge").addEventListener("click", () => act("dodge"));
for (const button of document.querySelectorAll("[data-mode]")) button.addEventListener("click", () => setMode(button.dataset.mode));
$("socket-picker").addEventListener("change", () => {
  const value = $("socket-picker").value;
  if (value !== "") handleSocketId(Number(value));
});
for (const button of document.querySelectorAll("[data-upgrade]")) {
  button.addEventListener("click", () => {
    state = chooseUpgrade(state, button.dataset.upgrade);
    save(); render(); sound("rune");
  });
}
canvas.addEventListener("pointerdown", handleSocket);
fallback.addEventListener("pointerdown", handleSocket);

function bindRepeater(button, direction) {
  let repeat = null;
  const stop = () => { clearInterval(repeat); repeat = null; };
  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    moveBy(direction);
    stop();
    repeat = setInterval(() => moveBy(direction), 165);
  });
  for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) button.addEventListener(name, stop);
  button.addEventListener("contextmenu", (event) => event.preventDefault());
}
for (const button of document.querySelectorAll("[data-move]")) bindRepeater(button, button.dataset.move);

const keyDirections = { ArrowLeft: "left", a: "left", A: "left", ArrowRight: "right", d: "right", D: "right", ArrowUp: "up", w: "up", W: "up", ArrowDown: "down", s: "down", S: "down" };
document.addEventListener("keydown", (event) => {
  if (["INPUT", "TEXTAREA", "SELECT"].includes(event.target.tagName)) return;
  const direction = keyDirections[event.key];
  if (direction) {
    event.preventDefault();
    if (!heldMoves.has(direction)) moveBy(direction);
    heldMoves.add(direction);
    return;
  }
  if (event.repeat) return;
  if (event.key === "j" || event.key === "J" || event.code === "Space") { event.preventDefault(); act("strike"); }
  else if (event.key === "k" || event.key === "K") { event.preventDefault(); act("parry"); }
  else if (event.key === "Shift") { event.preventDefault(); act("dodge"); }
  else if (event.key === "p" || event.key === "P" || event.key === "Escape") { state = togglePause(state); save(); render(); }
  else if (event.key === "1") setMode("forge");
  else if (event.key === "2") setMode("ward");
  else if (event.key === "3" || event.key.toLowerCase() === "l") setMode("link");
});
document.addEventListener("keyup", (event) => {
  const direction = keyDirections[event.key];
  if (direction) heldMoves.delete(direction);
});
window.addEventListener("blur", () => heldMoves.clear());
document.addEventListener("visibilitychange", () => {
  if (document.hidden && state.phase === "play") {
    state = togglePause(state);
    save(); render();
  }
});

setInterval(() => {
  for (const direction of heldMoves) moveBy(direction);
}, 165);

function loop(now) {
  const dt = Math.min(.25, Math.max(0, (now - lastFrame) / 1000));
  lastFrame = now;
  const before = state;
  state = tick(state, dt);
  if (state !== before && now - lastUi > 80) {
    render(); lastUi = now;
  }
  if (now - lastSave > 1100 && state.phase === "play") { save(); lastSave = now; }
  requestAnimationFrame(loop);
}
render();
requestAnimationFrame(loop);
