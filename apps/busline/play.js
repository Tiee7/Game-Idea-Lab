import { sound } from "../sound.js";
import { act, chooseUpgrade, create, map, restart, setAim, start, togglePause } from "./game.js";
import { boot } from "./scene.js";

const $ = (selector) => document.querySelector(selector);
const arena = $("#arena");
const state = create();
let scene = null;
let mode = "move";
let ready = false;

const names = { ammo: "弹壳压机", arc: "线圈炮", shield: "护芯模具" };
const dirs = { up: "北", right: "东", down: "南", left: "西" };
const percent = (n, max) => `${Math.max(0, Math.min(100, (n / Math.max(1, max)) * 100))}%`;

function setLog(message = state.lastMessage) {
  $("#log").textContent = message || "";
}

function setMode(next) {
  mode = next;
  for (const button of document.querySelectorAll("[data-mode]")) {
    const selected = button.dataset.mode === mode;
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-pressed", String(selected));
  }
  $("#mode-cycle").textContent = mode === "move" ? "走位" : mode === "fire" ? "脉冲" : "推移";
}

function updateOverlay() {
  const veil = $("#veil");
  const title = $("#state-title");
  const message = $("#state-message");
  const code = $("#state-code");
  const launch = $("#launch");
  const options = $("#build-options");
  if (state.phase === "live") {
    veil.hidden = true;
    options.hidden = true;
    launch.disabled = !ready;
    return;
  }
  veil.hidden = false;
  options.innerHTML = "";
  options.hidden = true;
  launch.hidden = false;
  launch.disabled = !ready;
  if (state.phase === "ready") {
    code.textContent = "BUSLINE · 01";
    title.textContent = "先接线，还是先开火？";
    message.textContent = "每两条命令后敌群推进。接通足够站点并清空本波，才能保住母炉。";
    launch.textContent = "开始轮班";
  } else if (state.phase === "paused") {
    code.textContent = "ORDER FREEZE";
    title.textContent = "现场已暂停";
    message.textContent = state.lastMessage;
    launch.textContent = "继续作业";
  } else if (state.phase === "intermission") {
    code.textContent = `SHIFT ${String(state.wave + 1).padStart(2, "0")} COMPLETE`;
    title.textContent = "清场完成 · 选择扩产";
    message.textContent = `废料 ${state.scrap} · 下一段需要接通 ${map({ ...state, wave: state.wave + 1 }).quota} 条生产线。`;
    launch.hidden = true;
    options.hidden = false;
    const upgrades = [
      ["press", "弹壳压机扩产", "花 2 废料 · 每个敌群回合多产弹", 2],
      ["plating", "炉心覆层加固", "花 2 废料 · 炉心耐久 +1，护层 +1", 2],
      ["sight", "脉冲镜组校准", "花 3 废料 · 操作员射击伤害 +1", 3],
      ["skip", "保留废料", "不装配模块，保留现有库存", 0],
    ];
    for (const [id, label, detail, cost] of upgrades) {
      const button = document.createElement("button");
      button.type = "button";
      button.disabled = state.scrap < cost || !ready;
      button.dataset.upgrade = id;
      button.innerHTML = `<b>${label}</b><span>${detail}</span>`;
      options.append(button);
    }
  } else if (state.phase === "won") {
    code.textContent = "NETWORK RESTORED";
    title.textContent = "母炉接通";
    message.textContent = `${state.lastMessage} · 清障 ${state.score} 分`;
    launch.textContent = "再打一班";
  } else if (state.phase === "lost") {
    code.textContent = state.lostReason === "stuck" ? "NETWORK JAM" : "SHIFT FAILED";
    title.textContent = state.lostReason === "stuck" ? "母线卡死" : state.lostReason === "crew" ? "操作员失联" : "炉心失压";
    message.textContent = state.lastMessage;
    launch.textContent = "重新部署";
  }
}

function render() {
  const level = map(state);
  const active = state.players[state.active];
  const powered = state.groups.filter((g) => g.powered).length;
  arena.dataset.phase = state.phase;
  arena.dataset.wave = String(state.wave);
  arena.dataset.active = String(state.active);
  arena.dataset.round = String(state.round);
  arena.dataset.powered = String(powered);
  arena.dataset.enemies = String(state.enemies.length);
  arena.dataset.engine = ready ? "phaser" : "loading";
  $("#wave-mark").textContent = `${String(state.wave + 1).padStart(2, "0")} / 03`;
  $("#wave-number").textContent = String(state.wave + 1).padStart(2, "0");
  $("#wave-title").textContent = level.title;
  $("#zone-name").textContent = level.title;
  $("#zone-kind").textContent = `FIELD / 0${state.wave + 1}`;
  $("#round-label").textContent = `指令节拍 ${String(state.round).padStart(2, "0")}`;
  $("#mission-copy").textContent = `接通 ${level.quota} 条产线，清除所有入侵机。`;
  $("#core-value").textContent = `${String(state.coreHp).padStart(2, "0")} / ${String(state.coreMax).padStart(2, "0")}`;
  $("#core-fill").style.width = percent(state.coreHp, state.coreMax);
  $("#ammo-value").textContent = `${String(state.ammo).padStart(2, "0")} / ${String(state.ammoMax).padStart(2, "0")}`;
  $("#ammo-fill").style.width = percent(state.ammo, state.ammoMax);
  $("#quota-value").textContent = `${String(powered).padStart(2, "0")} / ${String(level.quota).padStart(2, "0")}`;
  $("#quota-fill").style.width = percent(powered, level.quota);
  $("#scrap-value").textContent = String(state.scrap).padStart(2, "0");
  $("#shield-value").textContent = `${state.coreShield} 格`;
  $("#enemy-value").textContent = String(state.enemies.length).padStart(2, "0");
  $("#output-value").textContent = `${state.groups.filter((g) => g.powered && g.kind === "ammo").length + state.press} 发 / 敌回合`;
  $("#crew-0").textContent = "●".repeat(state.players[0].hp) + "○".repeat(2 - state.players[0].hp);
  $("#crew-1").textContent = "●".repeat(state.players[1].hp) + "○".repeat(2 - state.players[1].hp);
  document.querySelector(".crew-line.blue").classList.toggle("down", !state.players[0].hp);
  document.querySelector(".crew-line.amber").classList.toggle("down", !state.players[1].hp);
  $("#operator-label").textContent = `${active?.label || "无可用操作员"}操作员`;
  $("#operator-badge").classList.toggle("amber", state.active === 1);
  $("#aim-label").textContent = `瞄准 · ${dirs[active?.aim] || "—"}`;
  $("#event-value").textContent = state.enemies.length ? (active?.hp ? "预读运输线" : "检查失联操作员") : "等待整备";
  $("#order-hint").textContent = state.actionsInBeat ? "一条命令后敌群推进" : "两条命令后敌群行动";

  const stationList = $("#station-list");
  const html = state.groups.map((g) => `<div class="station-row ${g.powered ? "live" : ""}"><i></i><span>${g.id} · ${names[g.kind]}</span><b>${g.powered ? "LIVE" : "OPEN"}</b></div>`).join("");
  if (stationList.dataset.key !== `${state.wave}/${html}`) {
    stationList.innerHTML = html;
    stationList.dataset.key = `${state.wave}/${html}`;
  }
  updateOverlay();
  if (scene) scene.setState(state);
}

function run(command) {
  const before = state.phase;
  const ok = act(state, command);
  if (!ok) {
    setLog("这条命令当前不可执行 · 没有消耗行动");
    return false;
  }
  if (command.type === "fire") sound("shot");
  else if (command.type === "push") sound("cast");
  else if (command.type === "reload") sound("reload");
  else sound("select");
  if (state.phase !== before) {
    if (state.phase === "lost") sound("loss");
    if (state.phase === "won") sound("win");
  }
  render();
  setLog(state.lastMessage);
  return true;
}

function aim(playerId, dir) {
  if (setAim(state, playerId, dir)) {
    if (scene) scene.setState(state);
    $("#aim-label").textContent = `瞄准 · ${dirs[dir]}`;
  }
}

function setReady(nextScene) {
  scene = nextScene;
  ready = true;
  arena.dataset.engine = "phaser";
  $("#launch").disabled = false;
  render();
}

try {
  boot({ state: () => state, ready: setReady, command: run, aim, fail: () => { ready = false; $("#state-title").textContent = "战场画面未能载入"; $("#state-message").textContent = "请刷新页面重试。"; } });
} catch (error) {
  console.error(error);
  $("#state-title").textContent = "战场画面未能载入";
  $("#state-message").textContent = "请刷新页面重试。";
}

$("#launch").addEventListener("click", () => {
  if (state.phase === "ready") start(state);
  else if (state.phase === "paused") togglePause(state);
  else if (state.phase === "won" || state.phase === "lost") restart(state);
  render();
});

for (const button of document.querySelectorAll("[data-mode]")) {
  button.addEventListener("click", () => setMode(button.dataset.mode));
}
$("#mode-cycle").addEventListener("click", () => setMode(mode === "move" ? "fire" : mode === "fire" ? "push" : "move"));
for (const button of document.querySelectorAll("[data-dir]")) {
  button.addEventListener("click", () => {
    const command = mode === "move" ? "move" : mode === "fire" ? "fire" : "push";
    run({ type: command, dir: button.dataset.dir });
  });
}
$("#reload").addEventListener("click", () => run({ type: "reload" }));
$("#pause").addEventListener("click", () => { if (togglePause(state)) render(); });
$("#restart").addEventListener("click", () => { restart(state); setMode("move"); render(); });
$("#build-options").addEventListener("click", (event) => {
  const button = event.target.closest("[data-upgrade]");
  if (!button) return;
  if (chooseUpgrade(state, button.dataset.upgrade)) { render(); setLog(state.lastMessage); }
});

const moveKeys = { w: "up", a: "left", s: "down", d: "right" };
const aimKeys = { i: "up", j: "left", k: "down", l: "right" };
const arrowMove = { ArrowUp: "up", ArrowLeft: "left", ArrowDown: "down", ArrowRight: "right" };
const numAim = { Numpad8: "up", Numpad4: "left", Numpad5: "down", Numpad6: "right" };
document.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (key === "p" && !event.repeat) { if (togglePause(state)) render(); event.preventDefault(); return; }
  if (event.shiftKey && key === "r" && !event.repeat) { restart(state); render(); event.preventDefault(); return; }
  if (!ready || state.phase !== "live" || event.repeat) return;
  const p = state.players[state.active];
  if (!p) return;
  let dir = null;
  if (p.id === 0) dir = moveKeys[key];
  else dir = arrowMove[event.code];
  if (dir) { run({ type: "move", dir }); event.preventDefault(); return; }
  const aimDir = p.id === 0 ? aimKeys[key] : numAim[event.code];
  if (aimDir) { aim(p.id, aimDir); event.preventDefault(); return; }
  const fire = p.id === 0 ? key === "f" : event.code === "Enter";
  const push = p.id === 0 ? key === "e" : event.code === "ShiftRight";
  const reload = p.id === 0 ? key === "r" && !event.shiftKey : event.code === "Backspace";
  if (fire || push || reload) {
    run({ type: fire ? "fire" : push ? "push" : "reload", dir: p.aim });
    event.preventDefault();
  }
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden && state.phase === "live") { togglePause(state); render(); }
});
setMode("move");
render();
