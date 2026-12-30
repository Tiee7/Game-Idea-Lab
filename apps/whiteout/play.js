import { act, canFire, canSee, create, neighbors, safeLoad, scan, start, togglePause } from "./game.js";
import { sound } from "../sound.js";
import { createPeer } from "../partner.js";

const $ = (selector) => document.querySelector(selector);
const stage = $("#arena");
const canvas = $("#world");
const gridControls = $("#grid-controls");
const names = ["白线", "黑炉", "冷锻", "余压"];
const colors = ["#d7e6e4", "#c79372", "#a0c28e", "#a596d2"];
const gateNames = ["西北门", "东北门", "东南门", "西南门"];
let s = create();
let view = null;
let intent = null;
let pending = false;
let localCrew = 0;
let sequence = 0;
let sending = 0;

function safeText(selector, value) { $(selector).textContent = String(value); }
function getLocalCrew() { return peer.connected ? localCrew : 0; }
function hostAuthority() { return !peer.connected || peer.host; }
function canAct() { return s.phase === "live" && !pending && s.active === getLocalCrew(); }
function setIntent(next) {
  if (!canAct()) return;
  intent = intent === next ? null : next;
  render();
}
function validCommand(command) {
  if (!command || typeof command !== "object" || !["move", "fire", "brace", "reload", "hold"].includes(command.type)) return false;
  if (command.type === "move") return Number.isInteger(command.x) && command.x >= 0 && command.x < 9 && Number.isInteger(command.y) && command.y >= 0 && command.y < 9;
  if (command.type === "fire") return Number.isInteger(command.id) && command.id >= 0 && command.id < 4;
  return true;
}
function sendState() {
  if (!peer.connected || !peer.host) return;
  peer.send({ type: "state", n: ++sending, s: JSON.parse(JSON.stringify(s)) });
}
function submit(command) {
  if (!canAct() || !validCommand(command)) return false;
  intent = null;
  if (peer.connected && !peer.host) {
    pending = true;
    peer.send({ type: "action", command });
    safeText("#log", "指令已送出，等待房主核验和同步炉区状态。");
    render();
    return true;
  }
  const before = JSON.stringify(s.crews.map((crew) => [crew.hp, crew.shield, crew.ammo, crew.alive]));
  const ok = act(s, getLocalCrew(), command);
  pending = false;
  if (ok) {
    const after = JSON.stringify(s.crews.map((crew) => [crew.hp, crew.shield, crew.ammo, crew.alive]));
    if (s.phase === "won") sound("win");
    else if (s.phase === "lost") sound("loss");
    else if (before !== after && command.type === "fire") sound("hit");
    else if (command.type === "fire") sound("shot");
    else if (command.type === "brace") sound("cast");
    else if (command.type === "reload") sound("reload");
    else sound("select");
  }
  render();
  sendState();
  if (!ok && s.phase === "live") safeText("#log", "这条指令当前无效，行动没有消耗。");
  return ok;
}
function moveTo(x, y) {
  if (!canAct()) return;
  const actor = s.crews[s.active];
  const legal = neighbors(s, actor).some((p) => p.x === x && p.y === y);
  if (!legal || s.crews.some((crew) => crew.alive && crew.x === x && crew.y === y)) {
    safeText("#log", "落点被隔门、炉墙或另一支小队挡住；这次选择没有消耗行动。");
    return;
  }
  submit({ type: "move", x, y });
}
function tryScan() {
  if (!canAct()) return;
  if (peer.connected && !peer.host) {
    pending = true;
    peer.send({ type: "scan" });
    safeText("#log", "探测脉冲已送出，等待隔区信号回传。");
    render();
    return;
  }
  if (scan(s, getLocalCrew())) { sound("rune"); render(); sendState(); }
}

function renderTargets() {
  const list = $("#target-list");
  list.replaceChildren();
  if (intent !== "fire") return;
  const actorId = getLocalCrew();
  for (const target of s.crews) {
    if (!target.alive || target.id === actorId || !canSee(s, actorId, target.id)) continue;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "target-choice";
    button.dataset.enemy = String(target.id);
    button.dataset.shield = String(target.shield > 0);
    button.disabled = !canAct() || !canFire(s, actorId, target.id);
    const label = document.createElement("span");
    label.textContent = names[target.id];
    const stats = document.createElement("small");
    const distance = Math.abs(target.x - s.crews[actorId].x) + Math.abs(target.y - s.crews[actorId].y);
    stats.textContent = `${target.hp}耐久 · ${target.shield}盾 · 距 ${distance}${target.shield ? " · 有盾" : ""}`;
    button.append(label, stats);
    button.addEventListener("click", () => submit({ type: "fire", id: target.id }));
    list.append(button);
  }
  if (!list.children.length) {
    const empty = document.createElement("div"); empty.className = "target-choice"; empty.textContent = "本区没有可见回波"; list.append(empty);
  }
}

function renderCrews() {
  const list = $("#crew-list");
  list.replaceChildren();
  for (const crew of s.crews) {
    const row = document.createElement("div");
    row.className = `crew-row${crew.id === s.active && s.phase === "live" ? " active" : ""}${crew.alive ? "" : " out"}`;
    row.style.setProperty("--team", colors[crew.id]);
    row.dataset.crew = String(crew.id);
    const mark = document.createElement("i");
    const title = document.createElement("span");
    const name = document.createElement("b"); name.textContent = names[crew.id];
    const subtitle = document.createElement("small"); subtitle.textContent = crew.alive ? `${crew.hp}/3 耐久 · ${crew.ammo}/6 弹 · ${crew.shield} 盾` : "信号已退出 · 本局淘汰";
    title.append(name, subtitle);
    const status = document.createElement("b"); status.textContent = !crew.alive ? "出局" : crew.id === s.active && s.phase === "live" ? "行动中" : "待命";
    row.append(mark, title, status); list.append(row);
  }
}

function render() {
  const active = s.crews[s.active] || s.crews[0];
  stage.dataset.phase = s.phase;
  stage.dataset.engine = "canvas";
  stage.dataset.round = String(s.round);
  stage.dataset.active = String(s.active);
  stage.dataset.gate = String(s.gate);
  stage.dataset.alive = String(s.crews.filter((crew) => crew.alive).length);
  stage.dataset.hp = String(s.crews[0].hp);
  stage.dataset.ammo = String(s.crews[0].ammo);
  stage.dataset.shield = String(s.crews[0].shield);
  stage.dataset.radius = String(s.radius);
  stage.dataset.kills = String(s.crews[0].eliminations);
  stage.dataset.scanned = String(Boolean(s.crews[getLocalCrew()]?.scanUsed));
  if (view) view.render(s, intent, getLocalCrew());

  safeText("#phase-status", ({ ready: "待命部署", live: pending ? "同步指令" : "回合交锋", paused: "炉区暂停", won: "炉界冠军", lost: "信号熄灭" })[s.phase]);
  safeText("#round-status", `第 ${String(s.round).padStart(2, "0")} / 14 轮`);
  safeText("#active-label", `${names[s.active]} / ${String(s.active + 1).padStart(2, "0")}`);
  safeText("#team-state", active.alive ? (active.bot ? "自主小队" : peer.connected ? (s.active === 0 ? "房主指挥" : "同伴指挥") : "玩家指挥") : "信号中断");
  safeText("#hp-label", "●".repeat(s.crews[getLocalCrew()]?.hp || 0) + "○".repeat(3 - (s.crews[getLocalCrew()]?.hp || 0)));
  safeText("#shield-label", `◇${s.crews[getLocalCrew()]?.shield || 0}`);
  safeText("#ammo-label", `弹 ${String(s.crews[getLocalCrew()]?.ammo || 0).padStart(2, "0")}`);
  safeText("#alive-label", `场上 ${String(s.crews.filter((crew) => crew.alive).length).padStart(2, "0")} 队`);
  safeText("#storm-label", `炉心半径 ${String(s.radius).padStart(2, "0")}`);
  safeText("#gate-label", `${gateNames[s.gate]}开启`);
  safeText("#zone-label", `当前热环：半径 ${String(s.radius).padStart(2, "0")}`);
  safeText("#current-gate", gateNames[s.gate]);
  safeText("#next-gate", gateNames[s.nextGate]);
  safeText("#radius-readout", `${String(s.radius).padStart(2, "0")} / 04`);
  safeText("#next-radius", s.warningRadius === null ? "等待预报" : `→ ${String(s.warningRadius).padStart(2, "0")}`);
  safeText("#log", s.notice || "先看热墙预告和亮起的隔门，再决定移动、射击或加固。");
  safeText("#status-title", ({ ready: "准备进入炉界", live: "小队轮转中", paused: "行动已暂停", won: "成为最后幸存小队", lost: "本局信号中断" })[s.phase]);

  const connectedGuest = peer.connected && !peer.host;
  $("#veil").hidden = !["ready", "paused", "won", "lost"].includes(s.phase);
  $("#warning").hidden = s.warningRadius === null;
  safeText("#warning-label", s.warningRadius === null ? "热墙收缩预告" : `下次收缩到半径 ${s.warningRadius} · 请向内转移`);
  if (s.phase === "ready") {
    safeText("#veil-kicker", "OPERATION 058 · THE FURNACE SECTOR");
    safeText("#veil-title", connectedGuest ? "等待房主部署" : "活到白噪停息");
    safeText("#veil-copy", connectedGuest ? "房主确认开始后，黑炉会由你指挥；每队一条有效指令后转到下一队。" : "隔区信号暂时隐去。用一次免费脉冲揭露对手，抢先穿过当轮开启的炉门；热墙会在预警后再收紧。");
    $("#launch").textContent = connectedGuest ? "等待房主开始" : "开始争夺";
    $("#launch").disabled = connectedGuest;
  } else if (s.phase === "paused") {
    safeText("#veil-kicker", "TACTICAL PAUSE"); safeText("#veil-title", "行动已暂停");
    safeText("#veil-copy", "行动顺序、热墙和所有小队位置均已冻结。准备好后继续。"); $("#launch").textContent = "继续交锋"; $("#launch").disabled = connectedGuest;
  } else if (["won", "lost"].includes(s.phase)) {
    safeText("#veil-kicker", s.phase === "won" ? "WHITEOUT · SURVIVOR" : "WHITEOUT · SIGNAL LOST");
    safeText("#veil-title", s.phase === "won" ? "你是最后幸存者" : `${s.winnerId === null ? "无人" : names[s.winnerId]}赢下炉界`);
    safeText("#veil-copy", `${s.notice} 本队清除 ${s.crews[0].eliminations} 队；最终耐久 ${s.crews[0].hp}，护盾 ${s.crews[0].shield}。`);
    $("#launch").textContent = "重新争夺"; $("#launch").disabled = connectedGuest;
  }

  const enabled = canAct();
  $("#act-move").disabled = !enabled;
  $("#act-fire").disabled = !enabled || !s.crews.some((crew) => crew.alive && crew.id !== getLocalCrew() && canSee(s, getLocalCrew(), crew.id));
  $("#act-brace").disabled = !enabled || (s.crews[getLocalCrew()]?.shield || 0) >= 2;
  $("#act-reload").disabled = !enabled || (s.crews[getLocalCrew()]?.ammo || 0) >= 6;
  $("#act-hold").disabled = !enabled;
  $("#act-scan").disabled = !enabled || Boolean(s.crews[getLocalCrew()]?.scanUsed);
  $("#pause").disabled = !["live", "paused"].includes(s.phase);
  $("#pause").textContent = s.phase === "paused" ? "继续　P" : "暂停　P";
  $("#restart").disabled = connectedGuest;
  $("#cancel-intent").hidden = !intent;
  for (const id of ["act-move", "act-fire"]) $("#" + id).classList.toggle("selected", intent === id.slice(4));
  $("#intent-help").textContent = intent === "move" ? "棋盘上的发光相邻格可落脚；未点合法格不会推进回合。" : intent === "fire" ? "只列出隔区可见目标；射线必须同排或同列且不能穿门或小队。" : "点「转移」后选择棋盘上的合法相邻落点。有效指令后轮到下一支小队。";
  renderTargets();
  renderCrews();
  drawGridControls();
}

function drawGridControls() {
  gridControls.replaceChildren();
  gridControls.hidden = !view || intent !== "move" || !canAct();
  if (gridControls.hidden) return;
  for (const cell of neighbors(s, s.crews[s.active])) {
    if (s.crews.some((crew) => crew.alive && crew.x === cell.x && crew.y === cell.y)) continue;
    const p = view.project(cell.x, cell.y);
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.cell = `${cell.x},${cell.y}`;
    button.setAttribute("aria-label", `转移到炉区格 ${String.fromCharCode(65 + cell.x)}${cell.y + 1}`);
    button.style.left = `${p.x}px`; button.style.top = `${p.y}px`;
    button.textContent = "•";
    button.addEventListener("click", () => moveTo(cell.x, cell.y));
    gridControls.append(button);
  }
}

const peer = createPeer({
  id: "whiteout",
  tip: "房主操作白线，加入者操作黑炉；每队各一令，其他两队由本机 AI 控制。",
  open(host) {
    localCrew = host ? 0 : 1;
    pending = false; intent = null; sequence = 0;
    if (host) { s = create(); start(s, true); sending = 0; render(); sendState(); }
    else { s = create(); render(); }
  },
  close() { localCrew = 0; pending = false; intent = null; s = create(); render(); },
  receive(message) {
    if (peer.host && message?.type === "pause" && ["live", "paused"].includes(s.phase)) {
      togglePause(s); intent = null; render(); sendState(); return;
    }
    if (peer.host && message?.type === "scan" && s.phase === "live" && s.active === 1) {
      if (scan(s, 1)) { render(); sendState(); }
      return;
    }
    if (peer.host && message?.type === "action" && validCommand(message.command) && s.active === 1 && s.phase === "live") {
      act(s, 1, message.command); intent = null; render(); sendState(); return;
    }
    if (!peer.host && message?.type === "state" && Number.isSafeInteger(message.n) && message.n > sequence) {
      const next = safeLoad(JSON.stringify(message.s));
      if (!next) return;
      sequence = message.n; s = next; pending = false; intent = null; render();
    }
  },
});

$("#act-move").addEventListener("click", () => setIntent("move"));
$("#act-fire").addEventListener("click", () => setIntent("fire"));
$("#act-brace").addEventListener("click", () => submit({ type: "brace" }));
$("#act-reload").addEventListener("click", () => submit({ type: "reload" }));
$("#act-hold").addEventListener("click", () => submit({ type: "hold" }));
$("#act-scan").addEventListener("click", tryScan);
$("#cancel-intent").addEventListener("click", () => { intent = null; render(); });
$("#launch").addEventListener("click", () => {
  if (!hostAuthority()) return;
  if (s.phase === "ready") start(s, peer.connected);
  else if (s.phase === "paused") togglePause(s);
  else if (["won", "lost"].includes(s.phase)) s = create();
  intent = null; render(); sendState();
});
$("#pause").addEventListener("click", () => {
  if (peer.connected && !peer.host) { peer.send({ type: "pause" }); return; }
  if (togglePause(s)) { intent = null; render(); sendState(); }
});
$("#restart").addEventListener("click", () => {
  if (!hostAuthority()) return;
  s = create(); intent = null; pending = false; render(); sendState();
});
$("#together").addEventListener("click", () => {
  if (s.phase === "live" && hostAuthority()) { togglePause(s); render(); sendState(); }
  const panel = document.querySelector(".partner");
  panel.open = true;
  panel.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
});
canvas.addEventListener("click", (event) => {
  if (!view || intent !== "move") return;
  const cell = view.pick(event.clientX, event.clientY);
  if (cell) moveTo(cell[0], cell[1]);
});
document.addEventListener("keydown", (event) => {
  if (event.target instanceof Element && event.target.closest("input,textarea,.partner,button,summary")) return;
  if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
  if (event.code === "Escape") { intent = null; render(); return; }
  if (event.code === "KeyP") { $("#pause").click(); return; }
  if (event.code === "KeyR") { $("#restart").click(); return; }
  if (event.code === "KeyB") { $("#act-brace").click(); return; }
  if (event.code === "KeyL") { $("#act-reload").click(); return; }
  if (event.code === "KeyH") { $("#act-hold").click(); return; }
  if (event.code === "KeyV") { $("#act-scan").click(); return; }
  if (event.code === "KeyF") { $("#act-fire").click(); return; }
  const directions = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
  if (directions[event.code] && canAct()) {
    const [dx, dy] = directions[event.code], actor = s.crews[s.active];
    moveTo(actor.x + dx, actor.y + dy);
    event.preventDefault();
  }
});
addEventListener("blur", () => { if (!peer.connected && s.phase === "live") { togglePause(s); intent = null; render(); } });
document.addEventListener("visibilitychange", () => { if (document.hidden && !peer.connected && s.phase === "live") { togglePause(s); intent = null; render(); } });

async function boot() {
  try { view = (await import("./scene.js")).createView(canvas); }
  catch (error) { console.warn("Whiteout switched to HTML board controls", error); }
  if (!view) { canvas.setAttribute("aria-label", "绘制战术棋盘不可用，请使用键盘方向键和指令按钮"); }
  render();
}
boot();
