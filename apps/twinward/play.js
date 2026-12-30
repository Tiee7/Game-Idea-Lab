import { sound } from "../sound.js";
import { createPeer } from "../partner.js";
import {
  arena,
  canFlip,
  canRepair,
  chapters,
  chooseUpgrade,
  create,
  enemyPath,
  legalMoves,
  layout,
  order,
  safeLoad,
  start,
  togglePause,
  validState,
} from "./game.js";

const $ = (id) => document.getElementById(id);
const board = $("board");
const terrain = $("terrain");
const routes = $("routes");
const pieces = $("pieces");
const preview = $("preview");
const saveKey = "twinward-campaign-v1";
const bestKey = "twinward-best-v1";
const cellSize = 72;
const stride = 80;
const margin = 70;
const beatPeriod = 2600;
const beatStart = 0.56;
const beatEnd = 0.72;
let s = restore() || create();
let seat = -1;
let pending = null;
let selected = s.turn;
let pointer = null;
let waiting = false;
let seq = 0;
let lastSeq = 0;
let lastPhase = s.phase;
let lastKills = 0;
let best = readBest();
let beatEpoch = performance.now();

function restore() {
  try {
    return safeLoad(localStorage.getItem(saveKey) || "");
  } catch {
    return null;
  }
}
function readBest() {
  try { return Number(localStorage.getItem(bestKey)) || 0; } catch { return 0; }
}
function persist() {
  if (net?.connected && !net.host) return;
  try {
    localStorage.setItem(saveKey, JSON.stringify(s));
  } catch {}
}
function broadcast() {
  if (net.connected && net.host) net.send({ seq: ++seq, state: s });
}
function canLocalAct() {
  return s.phase === "live" && !waiting && (!net.connected || seat === s.turn);
}
function sendOrder(command, perfect) {
  if (!canLocalAct() || command.pilot !== s.turn) return false;
  if (net.connected && !net.host) {
    waiting = true;
    net.send({ order: command, perfect });
    pending = null;
    refresh();
    return true;
  }
  if (!order(s, command, perfect)) return false;
  pending = null;
  selected = s.turn;
  if (s.phase === "won" && s.score > best) {
    best = s.score;
    try { localStorage.setItem(bestKey, String(best)); } catch {}
  }
  persist();
  sound(s.phase === "won" ? "win" : command.type === "strike" ? "hit" : command.type === "flip" ? "cast" : "lock");
  refresh();
  broadcast();
  return true;
}

const net = createPeer({
  id: "twinward",
  tip: "两名驾驶者共守一座心火。房主负责开始与重开；日巡车、月巡车轮流下令。",
  open(host) {
    seat = host ? 0 : 1;
    waiting = false;
    if (host) {
      const saved = restore();
      if (saved) s = saved;
      else s = create();
      selected = s.turn;
      refresh();
      broadcast();
    } else {
      s = create();
      refresh();
    }
  },
  close() {
    seat = -1;
    waiting = false;
    if (s.phase === "live") togglePause(s);
    pending = null;
    persist();
    refresh();
  },
  receive(message) {
    if (net.host) {
      if (message?.order && s.phase === "live" && s.turn === 1 && message.order.pilot === 1) {
        if (order(s, message.order, message.perfect === true)) {
          waiting = false;
          if (s.phase === "won" && s.score > best) {
            best = s.score;
            try { localStorage.setItem(bestKey, String(best)); } catch {}
          }
          persist();
          refresh();
          broadcast();
        }
      }
    } else if (message?.state && Number.isSafeInteger(message.seq) && message.seq > lastSeq && validState(message.state)) {
      lastSeq = message.seq;
      s = message.state;
      waiting = false;
      pending = null;
      selected = s.turn;
      refresh();
    }
  },
});

function centre(pos) {
  return {
    x: margin + (pos % 7) * stride + cellSize / 2,
    y: margin + Math.floor(pos / 7) * stride + cellSize / 2,
  };
}
function cellMarkup(pos, map, activeGate, targetCell) {
  const p = centre(pos);
  const x = p.x - cellSize / 2;
  const y = p.y - cellSize / 2;
  const shade = (pos % 7 + Math.floor(pos / 7)) % 2 ? "dark" : "light";
  const gate = map.gates.find((g) => g.a === pos || g.b === pos);
  const klass = map.walls.includes(pos)
    ? "wall"
    : gate
      ? gate.open ? "gate-open" : "gate-closed"
      : map.forge.includes(pos) ? "forge" : shade;
  const classes = ["cell", klass, targetCell === pos ? "target" : "", selected === s.turn && s.pilots[s.turn].pos === pos ? "selected" : ""].filter(Boolean).join(" ");
  let detail = "";
  if (map.walls.includes(pos)) detail = `<path d="M${x + 18} ${y + 54}l18-36 18 36M${x + 25} ${y + 55}h22" fill="none" stroke="#647377" stroke-width="3" opacity=".55"/>`;
  else if (map.forge.includes(pos)) detail = `<path class="forge-mark" d="M${p.x} ${p.y - 13}l12 13-12 13-12-13z"/><circle cx="${p.x}" cy="${p.y}" r="4" fill="#253036"/>`;
  if (gate) detail += `<circle class="gate-mark ${gate.open ? "" : "closed"}" cx="${p.x}" cy="${p.y}" r="17"/><circle class="gate-mark ${gate.open ? "" : "closed"}" cx="${p.x}" cy="${p.y}" r="9"/>`;
  return `<g><rect class="${classes}" data-cell="${pos}" x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" rx="9"/>${detail}</g>`;
}
function routeMarkup() {
  return s.enemies.map((e) => {
    const path = enemyPath(s, e.id);
    if (path.length < 2) return "";
    const points = path.map(centre);
    const d = points.map((p, i) => `${i ? "L" : "M"}${p.x} ${p.y}`).join(" ");
    const warning = path.length < 4 || s.coreHp < 3;
    return `<path class="route-line ${warning ? "warn" : ""}" d="${d}"/>`;
  }).join("");
}
function coreMarkup() {
  const p = centre(24);
  return `<g class="core"><circle class="core-aura" cx="${p.x}" cy="${p.y}" r="34"/><path class="core-shell" d="M${p.x} ${p.y - 25}l23 13v24l-23 13-23-13v-24z"/><path class="core-gem" d="M${p.x} ${p.y - 13}l12 13-12 13-12-13z"/><circle class="core-spark" cx="${p.x}" cy="${p.y}" r="4"/></g>`;
}
function pilotMarkup(p) {
  const c = centre(p.pos);
  const active = p.id === s.turn && s.phase === "live" ? "active" : "";
  const skin = p.id ? "unit-moon" : "unit-sun";
  return `<g class="unit ${skin} ${active}" data-unit="${p.id}" transform="translate(${c.x} ${c.y})" aria-label="${p.name}巡车">
    <circle class="unit-ring" r="25"/><path class="unit-body" d="M-18 8l4-15 12-7 14 6 6 16-8 7h-19z"/>
    <path class="unit-window" d="M-9-7l8-8 10 4 4 8-10 4z"/><circle cx="-11" cy="13" r="3" fill="#11191e"/><circle cx="12" cy="13" r="3" fill="#11191e"/>
    <text class="unit-mark" y="1">${p.id ? "月" : "日"}</text>
  </g>`;
}
function enemyMarkup(e) {
  const c = centre(e.pos);
  const hpWidth = Math.max(8, 25 * e.hp / e.max);
  return `<g class="enemy" data-enemy="${e.id}" transform="translate(${c.x} ${c.y})" aria-label="${e.type === "warden" ? "重甲卫" : "影侍"}，生命 ${e.hp}">
    <path class="enemy-shell" d="M0-22 20-8 14 15 0 22-14 15-20-8z"/><circle class="enemy-eye" cx="0" cy="-2" r="4"/>
    <path class="enemy-hp" d="M-${hpWidth/2} 29H${hpWidth/2}"/><text class="enemy-name" y="-28">${e.type === "warden" ? "卫" : "影"}</text>
  </g>`;
}
function renderBoard() {
  const map = layout(s);
  const destination = pending?.to;
  terrain.innerHTML = Array.from({ length: 49 }, (_, pos) => cellMarkup(pos, map, s.gate, destination)).join("");
  routes.innerHTML = routeMarkup() + coreMarkup();
  pieces.innerHTML = [...s.enemies.map(enemyMarkup), ...s.pilots.map(pilotMarkup)].join("");
  const cursor = pending?.to;
  preview.innerHTML = cursor === undefined ? "" : `<circle cx="${centre(cursor).x}" cy="${centre(cursor).y}" r="31" fill="none" stroke="#fff1bd" stroke-width="3" stroke-dasharray="4 5"/>`;
}

function updateCore() {
  const bar = $("core-bar");
  bar.replaceChildren(...Array.from({ length: s.coreMax }, (_, i) => {
    const node = document.createElement("i");
    if (i >= s.coreHp) node.className = "off";
    return node;
  }));
  bar.setAttribute("aria-label", `中枢心火 ${s.coreHp} / ${s.coreMax}`);
}
function setText(id, value) {
  const el = $(id);
  if (el.textContent !== value) el.textContent = value;
}
function canCommand() {
  return canLocalAct();
}
function upgradeChoices() {
  const box = $("upgrades");
  box.replaceChildren();
  for (const [id, title, desc] of [
    ["fortify", "加固心火", "上限和当前心火各增加 1。"],
    ["furnace", "炉匣扩容", "立即收取 2 枚辉砂，最多 5 枚。"],
    ["edge", "双刃校准", "两辆巡车的打击伤害提高 1。"],
  ]) {
    const button = document.createElement("button");
    button.dataset.upgrade = id;
    button.innerHTML = `<b>${title}</b><span>${desc}</span>`;
    box.append(button);
  }
}
function refresh() {
  const stage = $("arena");
  stage.dataset.phase = s.phase;
  stage.dataset.status = s.phase;
  stage.dataset.gate = s.gate;
  stage.dataset.turn = String(s.turn);
  stage.dataset.round = String(s.round);
  stage.dataset.enemies = String(s.enemies.length);
  stage.dataset.core = String(s.coreHp);
  stage.dataset.crew = String(net.connected ? 2 : 1);
  $("chapter-no").textContent = `${String(s.chapter + 1).padStart(2, "0")} / 03`;
  setText("chapter-title", chapters[s.chapter]);
  setText("wave-title", `第 ${s.wave + 1} 波`);
  setText("round-title", `行动 ${String(s.round).padStart(2, "0")}`);
  setText("charge", String(s.charge).padStart(2, "0"));
  setText("score", String(s.score).padStart(4, "0"));
  setText("best", best ? String(best).padStart(4, "0") : "—");
  setText("gate-title", `${s.gate === "sun" ? "日相" : "月相"}镜门`);
  $("gate-icon").textContent = s.gate === "sun" ? "◐" : "◑";
  const pilot = s.pilots[s.turn];
  const side = net.connected ? (s.turn === 0 ? " · 房主" : " · 同伴") : " · 先手轮替";
  setText("turn-title", `${pilot.name}巡车${side}`);
  setText("turn-desc", s.turn === 0
    ? "日巡车沿邻格前进，或驶入影侍格打击。"
    : "月巡车轮到行动。可以追击，也可以先占炉台。");
  setText("intel", s.enemies.length
    ? `${s.enemies.length} 支影队按虚线推进。翻转日月门会同时改变两处捷径。`
    : "战区暂时清空。可趁下波前修复心火或调整镜门。");
  updateCore();
  renderBoard();

  const veil = $("veil");
  veil.hidden = s.phase === "live";
  const ready = s.phase === "ready";
  const paused = s.phase === "paused";
  const interlude = s.phase === "interlude";
  const won = s.phase === "won";
  const lost = s.phase === "lost";
  setText("state-code", won ? "CAMPAIGN · COMPLETE" : lost ? "CAMPAIGN · BREACHED" : interlude ? `CHAPTER ${s.chapter + 1} · SUPPLY` : "MIRROR WARD · 01");
  setText("state-title", ready ? "心火最后的防线" : paused ? "调令已暂存" : interlude ? "章间补给" : won ? "暮环重归安静" : lost ? (s.reason === "stuck" ? "两车无路可走" : "心火熄灭") : "")
  setText("state-message", ready ? "三章六波。读出敌路，轮替驾驶，决定何时翻门与修复。" : paused ? "战局和敌阵已冻结，可以从这里继续。" : interlude ? `${chapters[s.chapter]}已守住。选一项补给再进入下一座战场。` : won ? `战役得分 ${s.score}。纪录保存在这台设备。` : lost ? s.message : "");
  $("launch").hidden = interlude || won || lost;
  $("launch").disabled = net.connected && !net.host;
  $("launch").textContent = ready ? "开始战役" : paused ? "继续战役" : won || lost ? "再开一程" : net.connected ? "等待房主" : "开始战役";
  $("upgrades").hidden = !interlude || (net.connected && !net.host);
  if (interlude) upgradeChoices();
  $("pause").disabled = !["live", "paused"].includes(s.phase) || (net.connected && !net.host);
  $("pause").textContent = paused ? "继续" : "暂停";
  const active = canCommand();
  $("flip").disabled = !active || !canFlip(s);
  $("repair").disabled = !active || !canRepair(s);
  $("resolve").disabled = !active || !pending;
  if (!active && s.phase === "live") $("resolve").title = net.connected ? "等待这一回合的驾驶者下令" : "正在等待战局更新";
  setText("log", waiting ? "命令已送出，等待房主同步。" : s.lastOrder ? `${s.message}　${s.lastOrder}` : s.message);
  board.setAttribute("aria-label", `第 ${s.chapter + 1} 章，${chapters[s.chapter]}；心火 ${s.coreHp}；${pilot.name}巡车行动`);
  if (s.phase !== lastPhase) {
    if (s.phase === "won") sound("win");
    if (s.phase === "lost") sound("loss");
    lastPhase = s.phase;
  }
  lastKills = s.score;
}

function pendingMove(pilotId, via) {
  if (!canCommand() || pilotId !== s.turn) return false;
  const found = legalMoves(s, pilotId).find((move) => move.via === via);
  if (!found) {
    setText("log", "这格被墙、镜门或友车挡住。先看路线虚线，再选一条邻格。");
    return false;
  }
  pending = found;
  selected = pilotId;
  setText("log", found.type === "strike" ? "攻击指令已标定。等金弧，或直接执行。" : "移动指令已标定。占住炉台可在回合末产出辉砂。");
  refresh();
  return true;
}

$("board").addEventListener("pointerdown", (event) => {
  if (!canCommand()) return;
  const unit = event.target.closest?.("[data-unit]");
  const cell = event.target.closest?.("[data-cell]");
  pointer = {
    id: event.pointerId,
    pilot: unit ? Number(unit.dataset.unit) : null,
    cell: cell ? Number(cell.dataset.cell) : null,
    x: event.clientX,
    y: event.clientY,
    moved: false,
  };
  board.setPointerCapture(event.pointerId);
});
$("board").addEventListener("pointermove", (event) => {
  if (!pointer || pointer.id !== event.pointerId || pointer.pilot === null) return;
  pointer.moved ||= Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) > 9;
});
function cellFromPointer(event) {
  const point = board.createSVGPoint();
  point.x = event.clientX;
  point.y = event.clientY;
  const p = point.matrixTransform(board.getScreenCTM().inverse());
  const x = Math.floor((p.x - margin) / stride);
  const y = Math.floor((p.y - margin) / stride);
  return x >= 0 && x < 7 && y >= 0 && y < 7 ? y * 7 + x : -1;
}
$("board").addEventListener("pointerup", (event) => {
  if (!pointer || pointer.id !== event.pointerId) return;
  const gesture = pointer;
  pointer = null;
  if (gesture.pilot !== null) {
    if (gesture.moved) pendingMove(gesture.pilot, cellFromPointer(event));
    else if (gesture.pilot === s.turn && canCommand()) {
      selected = gesture.pilot;
      pending = null;
      refresh();
    }
    return;
  }
  const target = gesture.cell ?? cellFromPointer(event);
  if (target >= 0) pendingMove(s.turn, target);
});
$("board").addEventListener("pointercancel", () => { pointer = null; });

$("flip").onclick = () => {
  if (!canCommand()) return;
  pending = { type: "flip", pilot: s.turn };
  refresh();
};
$("repair").onclick = () => {
  if (!canCommand()) return;
  pending = { type: "repair", pilot: s.turn };
  refresh();
};
$("resolve").onclick = () => {
  if (!pending) return;
  const phase = ((performance.now() - beatEpoch) % beatPeriod) / beatPeriod;
  sendOrder(pending, phase >= beatStart && phase <= beatEnd);
};
$("launch").onclick = () => {
  if (net.connected && !net.host) return;
  if (s.phase === "won" || s.phase === "lost") s = create((Date.now() >>> 0));
  if (start(s)) {
    pending = null;
    persist();
    refresh();
    broadcast();
  }
};
$("pause").onclick = () => {
  if (net.connected && !net.host) return;
  if (togglePause(s)) {
    pending = null;
    persist();
    refresh();
    broadcast();
  }
};
$("restart").onclick = () => {
  if (net.connected && !net.host) return;
  s = create((Date.now() >>> 0));
  pending = null;
  persist();
  refresh();
  broadcast();
};
$("upgrades").addEventListener("click", (event) => {
  const id = event.target.closest?.("[data-upgrade]")?.dataset.upgrade;
  if (!id || (net.connected && !net.host)) return;
  if (chooseUpgrade(s, id)) {
    pending = null;
    persist();
    refresh();
    broadcast();
  }
});
$("together").onclick = () => {
  if (net.host && s.phase === "live") {
    togglePause(s);
    persist();
    broadcast();
  }
  pending = null;
  refresh();
  const panel = document.querySelector(".partner");
  panel.open = true;
  panel.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
};

document.addEventListener("keydown", (event) => {
  if (document.querySelector("dialog[open]") || event.target.closest?.("button,textarea,input,summary,select")) return;
  if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "KeyF", "KeyR", "KeyP"].includes(event.code)) event.preventDefault();
  if (event.code === "KeyP") {
    if (togglePause(s)) { pending = null; persist(); refresh(); broadcast(); }
    return;
  }
  if (!canCommand()) return;
  if (event.code === "KeyF") { $("flip").click(); return; }
  if (event.code === "KeyR") { $("repair").click(); return; }
  if (event.code === "Space" && pending) { $("resolve").click(); return; }
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.code)) {
    const pilot = s.pilots[s.turn];
    const delta = { ArrowUp: -7, ArrowDown: 7, ArrowLeft: -1, ArrowRight: 1 }[event.code];
    const target = pilot.pos + delta;
    const rowWrap = (event.code === "ArrowLeft" && pilot.pos % 7 === 0) || (event.code === "ArrowRight" && pilot.pos % 7 === 6);
    if (!rowWrap && legalMoves(s, s.turn).some((m) => m.via === target)) pendingMove(s.turn, target);
  }
});
window.addEventListener("blur", () => {
  if (s.phase === "live" && !net.connected) togglePause(s);
  pending = null;
  persist();
  refresh();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && s.phase === "live") {
    togglePause(s);
    pending = null;
    persist();
    refresh();
    broadcast();
  }
});

function beat(now) {
  const phase = ((now - beatEpoch) % beatPeriod) / beatPeriod;
  const perfect = s.phase === "live" && phase >= beatStart && phase <= beatEnd;
  $("beat-hand").style.left = `${phase * 100}%`;
  $("beat-hand").parentElement.classList.toggle("perfect", perfect);
  $("arena").dataset.beat = perfect ? "perfect" : "drift";
  setText("beat-copy", perfect ? "金弧稳定 · +1 辉砂" : pending ? "等待节拍窗口" : "等待下令");
  $("resolve").classList.toggle("ready", perfect && !!pending);
  requestAnimationFrame(beat);
}

refresh();
requestAnimationFrame(beat);
