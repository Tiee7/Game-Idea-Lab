import { act, advance, create, safeLoad, start, togglePause } from "./game.js";
import { createPeer } from "../partner.js";

const $ = (selector) => document.querySelector(selector);
const stage = $("#arena");
const canvas = $("#world");
const flat = $("#flat-board");
const gridControls = $("#grid-controls");
let s = create();
let view = null;
let intent = null;
let pending = false;
let localHero = null;
let sequence = 0;
let sending = 0;
let lastToast = 0;

const frontNames = ["南铸坞", "升链厂", "北炉枢纽"];
const kindNames = { raider: "突击机", bulwark: "重甲机", drone: "巡检无人机" };
const distance = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const hostAuthority = () => !peer.connected || peer.host;
const canAct = () => s.phase === "live" && !pending && (!peer.connected || localHero === s.active);
const canStart = () => hostAuthority();

function validCommand(command) {
  if (!command || typeof command !== "object" || !["move", "fire", "mark", "leap", "brace"].includes(command.type)) return false;
  if (["move", "leap"].includes(command.type)) return Number.isInteger(command.x) && Number.isInteger(command.y) && command.x >= 0 && command.x < 6 && command.y >= 0 && command.y < 5;
  if (["fire", "mark"].includes(command.type)) return Number.isInteger(command.id) && command.id >= 1 && command.id < 400;
  return true;
}

function safeText(node, text) { node.textContent = String(text); }
function setIntent(next) {
  if (!canAct()) return;
  intent = intent === next ? null : next;
  render();
}

function heroRange(hero, enemy) {
  return distance(hero, enemy) <= (hero.id === 0 ? 4 : 2);
}

function submit(command) {
  if (!canAct() || !validCommand(command)) return false;
  intent = null;
  if (peer.connected && !peer.host) {
    pending = true;
    peer.send({ type: "action", command });
    safeText($("#log"), "行动已送出，等待房主结算轨网。");
    render();
    return true;
  }
  const result = act(s, command);
  pending = false;
  render();
  sendState();
  if (!result && s.phase === "live") safeText($("#log"), "这个落点不合法，行动没有消耗。");
  return result;
}

function cellClick(x, y) {
  if (!intent || !canAct()) return;
  if (intent === "move") submit({ type: "move", x, y });
  else if (intent === "leap") submit({ type: "leap", x, y });
}

function renderTargets() {
  const list = $("#target-list");
  list.replaceChildren();
  if (intent !== "fire" && intent !== "mark") return;
  const hero = s.heroes[s.active];
  for (const enemy of s.enemies) {
    const button = document.createElement("button");
    const rangeOK = heroRange(hero, enemy);
    button.type = "button";
    button.className = "target-choice";
    button.dataset.enemy = String(enemy.id);
    button.dataset.windup = String(enemy.windup);
    button.disabled = !rangeOK || !canAct();
    const marked = s.markedId === enemy.id ? " · 已标记" : "";
    button.innerHTML = `<span></span><small></small>`;
    button.querySelector("span").textContent = kindNames[enemy.kind];
    button.querySelector("small").textContent = `${enemy.hp}/${enemy.maxHp}　距 ${distance(hero, enemy)}${enemy.windup ? " · 预警" : ""}${marked}`;
    button.onclick = () => submit({ type: intent, id: enemy.id });
    list.append(button);
  }
}

function renderEnemyRows() {
  const list = $("#enemy-list");
  list.replaceChildren();
  if (!s.enemies.length) {
    const row = document.createElement("div");
    row.className = "enemy-row";
    row.textContent = s.phase === "won" || s.phase === "clear" ? "本段已清空" : "未发现敌方机体";
    list.append(row);
    return;
  }
  for (const enemy of s.enemies) {
    const row = document.createElement("div");
    row.className = "enemy-row" + (enemy.windup ? " warn" : "");
    const name = document.createElement("span");
    name.textContent = kindNames[enemy.kind] + (enemy.windup ? " · 炉心预警" : "");
    const hp = document.createElement("b");
    hp.textContent = `${enemy.hp} / ${enemy.maxHp}`;
    row.append(name, hp);
    list.append(row);
  }
}

function renderFlat() {
  if (!flat.hidden) {
    flat.replaceChildren();
    flat.style.gridTemplateColumns = `repeat(${s.width}, minmax(0,1fr))`;
    flat.style.gridTemplateRows = `repeat(${s.height}, minmax(0,1fr))`;
    for (let y = 0; y < s.height; y++) for (let x = 0; x < s.width; x++) {
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "flat-cell";
      cell.dataset.cell = `${x},${y}`;
      cell.setAttribute("aria-label", `轨网节点 ${x + 1}, ${y + 1}`);
      const frontCore = s.width > 4 ? [2, 2] : [1, 1];
      if (x === frontCore[0] && y === frontCore[1]) cell.classList.add("core");
      if (x === s.hazard.x && y === s.hazard.y) cell.classList.add("hazard");
      const hero = s.heroes.find((item) => item.x === x && item.y === y);
      const enemy = s.enemies.find((item) => item.x === x && item.y === y);
      const mark = document.createElement("span");
      if (hero) {
        cell.classList.add(`hero-${hero.id}`);
        mark.textContent = hero.id === 0 ? "棱" : "壁";
      } else if (enemy) {
        cell.classList.add("enemy");
        mark.textContent = enemy.windup ? "!" : enemy.hp > 1 ? "重" : "敵";
      } else if (x === frontCore[0] && y === frontCore[1]) mark.textContent = "炉";
      else if (x === s.hazard.x && y === s.hazard.y) mark.textContent = "热";
      cell.append(mark);
      cell.onclick = () => cellClick(x, y);
      flat.append(cell);
    }
  }
}

function renderCells() {
  gridControls.replaceChildren();
  gridControls.hidden = !view || !intent || !canAct();
  if (gridControls.hidden) return;
  const hero = s.heroes[s.active];
  const core = s.width > 4 ? [2, 2] : [1, 1];
  for (let y = 0; y < s.height; y++) for (let x = 0; x < s.width; x++) {
    const dx = x - hero.x, dy = y - hero.y;
    const d = Math.abs(dx) + Math.abs(dy);
    const target = s.enemies.find((enemy) => enemy.x === x && enemy.y === y);
    const heroAt = s.heroes.some((unit) => unit.id !== hero.id && unit.x === x && unit.y === y);
    const coreAt = core[0] === x && core[1] === y;
    const hot = s.hazard.x === x && s.hazard.y === y;
    const move = intent === "move" && d === 1 && !target && !heroAt && !coreAt;
    const midEnemy = d === 2 && (dx === 0 || dy === 0) && s.enemies.some((enemy) => enemy.x === hero.x + dx / 2 && enemy.y === hero.y + dy / 2);
    const leap = intent === "leap" && d === 2 && (dx === 0 || dy === 0) && midEnemy && !target && !heroAt && !coreAt;
    if (!move && !leap) continue;
    const p = view.project(x, y);
    const button = document.createElement("button");
    button.type = "button";
    button.className = hot ? "danger" : "";
    button.dataset.cell = `${x},${y}`;
    button.setAttribute("aria-label", `${intent === "leap" ? "越敌落点" : "移动落点"} ${x + 1},${y + 1}${hot ? "，熔融轨段，落入会失败" : ""}`);
    button.style.left = `${p.x}px`;
    button.style.top = `${p.y}px`;
    button.textContent = hot ? "!" : "";
    button.onclick = () => cellClick(x, y);
    gridControls.append(button);
  }
}

function render() {
  if (!s) return;
  stage.dataset.phase = s.phase;
  stage.dataset.sector = String(s.sector + 1);
  stage.dataset.active = String(s.active);
  stage.dataset.kills = String(s.kills);
  stage.dataset.enemies = String(s.enemies.length);
  stage.dataset.budget = String(s.budget);
  stage.dataset.core = String(s.core);
  stage.dataset.guard = String(s.guard);
  stage.dataset.actions = String(s.actions);
  stage.dataset.marked = s.markedId === null ? "" : String(s.markedId);
  stage.dataset.pending = String(pending);
  stage.dataset.engine = view ? "three" : "flat";
  safeText($("#front-name"), frontNames[s.sector]);
  safeText($("#round-value"), `行动 ${String(s.round).padStart(2, "0")} · 预算 ${s.budget}`);
  safeText($("#core-value"), `${s.core} / ${s.maxCore}`);
  $("#core-bars").replaceChildren(...Array.from({ length: s.maxCore }, (_, i) => {
    const bar = document.createElement("i");
    if (i >= s.core) bar.className = "off";
    return bar;
  }));
  safeText($("#burst-value"), s.burst);
  safeText($("#guard-value"), s.guard);
  safeText($("#enemy-count"), `${s.enemies.length} 个敌方单位`);
  safeText($("#budget-readout"), `${s.budget} 次整轮`);
  safeText($("#kills-readout"), s.kills);
  safeText($("#sector-readout"), `${String(s.sector + 1).padStart(2, "0")} / 03`);

  const heroCards = $("#hero-list");
  heroCards.replaceChildren();
  for (const hero of s.heroes) {
    const card = document.createElement("div");
    card.className = "hero-card" + (s.phase === "live" && s.active === hero.id ? " active" : "");
    card.dataset.hero = String(hero.id);
    card.setAttribute("aria-current", String(s.phase === "live" && s.active === hero.id));
    card.innerHTML = `<span class="hero-icon"></span><span><b></b><small></small></span>`;
    card.querySelector(".hero-icon").textContent = hero.id === 0 ? "棱" : "壁";
    card.querySelector("b").textContent = hero.name;
    card.querySelector("small").textContent = hero.title + ` · 生命 ${hero.hp}`;
    heroCards.append(card);
  }
  let owner = "本机可同时指挥两名英雄。";
  if (pending) owner = "等待房主确认行动…";
  else if (peer.connected) owner = localHero === s.active ? "你的行动 · 可以下令" : "等待同伴行动";
  else if (s.phase === "live") owner = `当前行动：${s.heroes[s.active].name}`;
  safeText($("#turn-owner"), owner);

  const live = s.phase === "live";
  const actor = s.heroes[s.active];
  const allowed = canAct();
  for (const [id, enabled] of [
    ["act-move", true], ["act-fire", s.enemies.length > 0], ["act-mark", actor?.id === 0 && s.enemies.length > 0],
    ["act-leap", actor?.id === 1 && s.enemies.length > 0], ["act-brace", actor?.id === 1 && s.guard < 2],
  ]) $("#" + id).disabled = !allowed || !enabled;
  for (const id of ["act-move", "act-fire", "act-mark", "act-leap"]) $("#" + id).classList.toggle("selected", intent === id.slice(4));
  $("#cancel-intent").hidden = !intent;
  const help = {
    move: "点一格相邻空轨。红色热轨会终止任务。",
    leap: "点落点；需隔着一台敌机越过，造成两点伤害。",
    fire: "选择射程内敌机。标记和脉冲电容会增加伤害。",
    mark: "选择四格内目标；下一次友军命中额外造成一点伤害。",
  };
  safeText($("#intent-help"), intent ? help[intent] : "先选一种行动。再点战场格或敌方目标。");
  renderTargets();
  renderEnemyRows();
  renderFlat();
  if (view) view.render(s, intent, performance.now());
  renderCells();
  const overlay = $("#veil");
  const terminal = ["ready", "paused", "won", "lost"].includes(s.phase);
  overlay.hidden = !terminal;
  $("#choice-panel").hidden = s.phase !== "clear";
  $("#repair").disabled = s.core >= s.maxCore || !canStart();
  $("#capacitor").disabled = s.burst >= 2 || !canStart();
  if (s.phase === "ready") {
    safeText($("#state-kicker"), "OPERATION 056 · SOUTH FOUNDRY");
    safeText($("#state-title"), "接管南铸坞");
    safeText($("#state-copy"), peer.connected && !peer.host ? "等待房主开始任务。房主控制棱镜，你控制壁垒；各行动一次后敌方推进。" : "标线游侠可远距离标记和射击；壁垒负责越敌突击或架盾。行动后敌机推进一轮。");
    $("#launch").textContent = "开始任务";
    $("#launch").disabled = !canStart();
  } else if (s.phase === "paused") {
    safeText($("#state-kicker"), "TACTICAL PAUSE");
    safeText($("#state-title"), "任务已暂停");
    safeText($("#state-copy"), "行动轮次和敌方位置均已冻结。准备好后继续行动。");
    $("#launch").textContent = "继续任务";
    $("#launch").disabled = !canStart();
  } else if (s.phase === "won" || s.phase === "lost") {
    safeText($("#state-kicker"), s.phase === "won" ? "FORGELINE · SECURED" : "FORGELINE · FALLEN");
    safeText($("#state-title"), s.phase === "won" ? "三段铸线夺回" : "前线失守");
    safeText($("#state-copy"), s.phase === "won" ? `清除 ${s.kills} 台敌机；炉心保有 ${s.core} 点耐久。` : s.notice);
    $("#launch").textContent = "重开任务";
    $("#launch").disabled = !canStart();
  }
  $("#pause").disabled = !hostAuthority() || !["live", "paused"].includes(s.phase);
  $("#pause").textContent = s.phase === "paused" ? "继续　P" : "暂停　P";
  $("#restart").disabled = !hostAuthority();
  safeText($("#phase-status"), ({ ready: "等待部署", live: "交战轮转", paused: "任务暂停", clear: "前线清空", won: "战役胜利", lost: "任务结束" })[s.phase]);
  safeText($("#log"), s.notice || "点击行动，再点轨网落点；红色熔融节点会立即终止任务。");
  $("#warning").hidden = !s.enemies.some((enemy) => enemy.windup);
  safeText($("#role"), peer.connected ? peer.host ? "房主 · 棱镜" : "同伴 · 壁垒" : "单人指挥");
  safeText($("#net-state"), peer.connected ? "双人房间已连接" : "本机作战");
}

function sendState() {
  if (!peer.connected || !peer.host) return;
  peer.send({ type: "state", n: ++sending, s: JSON.parse(JSON.stringify(s)) });
}

const peer = createPeer({
  id: "forgeline",
  tip: "房主控制棱镜，加入者控制壁垒。两名英雄轮流行动；每完成一对行动，敌方机体推进一次。",
  open(host) {
    localHero = host ? 0 : 1;
    pending = false;
    intent = null;
    sequence = 0;
    if (host) {
      s = create();
      sending = 0;
      render();
      sendState();
    } else {
      s = create();
      render();
    }
  },
  close() {
    localHero = null;
    pending = false;
    intent = null;
    s = create();
    render();
  },
  receive(message) {
    if (peer.host && message?.type === "pause" && s.phase === "live") {
      togglePause(s);
      intent = null;
      render();
      sendState();
      return;
    }
    if (peer.host && message?.type === "action" && validCommand(message.command) && s.active === 1 && s.phase === "live") {
      act(s, message.command);
      intent = null;
      render();
      sendState();
      return;
    }
    if (!peer.host && message?.type === "state" && Number.isSafeInteger(message.n) && message.n > sequence) {
      const next = safeLoad(JSON.stringify(message.s));
      if (!next) return;
      sequence = message.n;
      s = next;
      pending = false;
      intent = null;
      render();
    }
  },
});

$("#act-move").onclick = () => setIntent("move");
$("#act-fire").onclick = () => setIntent("fire");
$("#act-mark").onclick = () => setIntent("mark");
$("#act-leap").onclick = () => setIntent("leap");
$("#act-brace").onclick = () => submit({ type: "brace" });
$("#cancel-intent").onclick = () => { intent = null; render(); };
$("#launch").onclick = () => {
  if (!canStart()) return;
  if (s.phase === "ready") start(s);
  else if (s.phase === "paused") togglePause(s);
  else if (s.phase === "won" || s.phase === "lost") s = create();
  intent = null;
  render();
  sendState();
};
$("#pause").onclick = () => {
  if (peer.connected && !peer.host) { peer.send({ type: "pause" }); return; }
  if (togglePause(s)) { intent = null; render(); sendState(); }
};
$("#restart").onclick = () => {
  if (!hostAuthority()) return;
  s = create(); intent = null; pending = false; render(); sendState();
};
$("#repair").onclick = () => { if (advance(s, "repair")) { intent = null; render(); sendState(); } };
$("#capacitor").onclick = () => { if (advance(s, "capacitor")) { intent = null; render(); sendState(); } };
$("#together").onclick = () => {
  if (s.phase === "live" && hostAuthority()) { togglePause(s); render(); sendState(); }
  const panel = document.querySelector(".partner");
  panel.open = true;
  panel.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
};
canvas.addEventListener("click", (event) => {
  if (!view || !intent) return;
  const cell = view.pick(event.clientX, event.clientY);
  if (cell) cellClick(cell[0], cell[1]);
});
document.addEventListener("keydown", (event) => {
  if (event.target instanceof Element && event.target.closest("input,textarea,.partner,button")) return;
  if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
  if (event.code === "Escape") { intent = null; render(); }
  if (event.code === "KeyP") $("#pause").click();
  if (event.code === "KeyR") $("#restart").click();
});
addEventListener("blur", () => {
  if (!peer.connected && s.phase === "live") { togglePause(s); intent = null; render(); }
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && !peer.connected && s.phase === "live") { togglePause(s); intent = null; render(); }
});

async function boot() {
  try {
    const gl = canvas.getContext("webgl2", { antialias: true, powerPreference: "high-performance" });
    if (gl) view = (await import("./scene.js")).createView(canvas);
  } catch (error) {
    console.warn("Forgeline switched to its tactical view", error);
  }
  if (!view) {
    canvas.hidden = true;
    flat.hidden = false;
  }
  render();
  requestAnimationFrame(function frame(time) {
    if (view && s) view.render(s, intent, time);
    requestAnimationFrame(frame);
  });
}
boot();
