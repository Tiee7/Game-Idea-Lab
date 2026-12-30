import { act, canShoot, create, neighbors, retry, safeLoad, scan, start, togglePause, upgrade } from "./game.js";
import { sound } from "../sound.js";

const $ = (selector) => document.querySelector(selector);
const stage = $("#arena");
const canvas = $("#world");
const flat = $("#flat-board");
const gridControls = $("#grid-controls");
const relicNames = { ember: "余烬心", gale: "风骨片", echo: "回声籽" };
const enemyNames = { sentinel: "石门卫", wraith: "云魄", warden: "镇门者" };
const sectorNames = ["裂风天阙", "浮钟回廊", "星门内庭"];
let s = create();
try { s = safeLoad(localStorage.getItem("gdd.skyshard.save.v1")) || s; } catch { /* storage may be unavailable in private browsing */ }
let view = null;
let intent = null;
let toastTimer = 0;

const key = (x, y) => `${x},${y}`;
const same = (a, b) => a.x === b.x && a.y === b.y;
const entry = () => ({ x: 0, y: 2 });
const switchPoint = () => ({ x: 2, y: 2 });
const canAct = () => s.phase === "live";
const tell = (selector, value) => { $(selector).textContent = String(value); };
const near = (enemy) => Math.abs(enemy.x - s.player.x) + Math.abs(enemy.y - s.player.y);

function save() {
  try { localStorage.setItem("gdd.skyshard.save.v1", JSON.stringify(s)); } catch { /* play remains local even when storage is blocked */ }
}
function setIntent(next) {
  if (!canAct()) return;
  intent = intent === next ? null : next;
  render();
}
function submit(command) {
  if (!canAct()) return false;
  intent = null;
  const before = { phase: s.phase, ward: s.ward, kills: s.kills };
  const result = act(s, command);
  if (result) {
    if (s.phase === "won") sound("win");
    else if (s.phase === "retry" || s.phase === "lost") sound("loss");
    else if (s.ward < before.ward) sound("hurt");
    else if (s.kills > before.kills) sound("kill");
    else if (command.type === "fire") sound("shot");
    else if (command.type === "command") sound("cast");
    else if (command.type === "toggle") sound("rune");
    else sound("select");
  }
  render();
  return result;
}
function cellClick(x, y) {
  if (intent !== "move" || !canAct()) return;
  if (!neighbors(s).some((p) => p.x === x && p.y === y)) {
    tell("#log", "这格现在不可达；先翻转中央双门，或清开占位的守门灵。");
    return;
  }
  if (s.enemies.some((enemy) => enemy.x === x && enemy.y === y)) {
    tell("#log", "守门灵占住了节点；使用灵铳或牵制后再通过。");
    return;
  }
  submit({ type: "move", x, y });
}
function announce(message) {
  const node = $("#toast");
  node.textContent = message;
  node.classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.remove("on"), 1550);
}

function renderRelics() {
  const list = $("#relic-list");
  list.replaceChildren();
  for (const [id, name] of Object.entries(relicNames)) {
    const chip = document.createElement("div");
    chip.className = "relic-chip";
    chip.dataset.relic = id;
    const owned = s.cargo.some((item) => item.kind === id);
    chip.dataset.owned = String(owned);
    const icon = document.createElement("i");
    const label = document.createElement("b");
    label.textContent = owned ? name + " · 已带" : name;
    chip.append(icon, label);
    list.append(chip);
  }
}

function renderTargets() {
  const list = $("#target-list");
  list.replaceChildren();
  if (!["fire", "command"].includes(intent)) return;
  for (const enemy of s.enemies) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "target-choice" + (enemy.windup ? " warn" : "");
    button.dataset.enemy = String(enemy.id);
    button.dataset.windup = String(enemy.windup);
    const name = document.createElement("span");
    name.textContent = enemyNames[enemy.kind];
    const stats = document.createElement("small");
    stats.textContent = `${enemy.hp}/${enemy.maxHp} · 距 ${near(enemy)}${enemy.windup ? " · 预警" : ""}`;
    button.append(name, stats);
    button.disabled = !canAct() || (intent === "fire" ? !canShoot(s, enemy.id) : s.commandCharge <= 0 || near(enemy) > 4);
    button.addEventListener("click", () => submit({ type: intent, id: enemy.id }));
    list.append(button);
  }
}

function renderEnemies() {
  const list = $("#enemy-list");
  list.replaceChildren();
  if (!s.enemies.length) {
    const clear = document.createElement("div");
    clear.className = "enemy-row";
    clear.textContent = "路径暂时安全";
    list.append(clear);
    return;
  }
  for (const enemy of s.enemies) {
    const row = document.createElement("div");
    row.className = "enemy-row" + (enemy.windup ? " warn" : "");
    const name = document.createElement("span");
    name.textContent = enemyNames[enemy.kind] + (enemy.windup ? " · 攻击预警" : "");
    const hp = document.createElement("b");
    hp.textContent = `${enemy.hp} / ${enemy.maxHp}`;
    row.append(name, hp);
    list.append(row);
  }
}

function drawFlat() {
  if (flat.hidden) return;
  flat.replaceChildren();
  flat.style.gridTemplateColumns = `repeat(${s.width}, minmax(0, 1fr))`;
  flat.style.gridTemplateRows = "repeat(3, minmax(0, 1fr))";
  const movable = new Set(neighbors(s).filter((cell) => !s.enemies.some((enemy) => same(enemy, cell))).map((cell) => key(cell.x, cell.y)));
  const nodes = new Set();
  for (let x = 0; x <= 2; x++) nodes.add(key(x, 2));
  for (let x = 2; x < s.width; x++) { nodes.add(key(x, 1)); nodes.add(key(x, 3)); }
  for (let y = 1; y <= 3; y++) for (let x = 0; x < s.width; x++) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "flat-cell";
    button.style.gridColumn = String(x + 1);
    button.style.gridRow = String(y);
    button.dataset.cell = key(x, y);
    if (!nodes.has(key(x, y))) button.classList.add("blank");
    else {
      const enemy = s.enemies.find((item) => item.x === x && item.y === y);
      const relic = s.ground.find((item) => item.x === x && item.y === y);
      if (x === 0 && y === 2) button.classList.add("entry");
      if (x === 2 && y === 2) button.classList.add("switch");
      if (enemy) { button.classList.add("enemy"); button.textContent = enemy.windup ? "!" : "魇"; }
      else if (same(s.player, { x, y })) { button.classList.add("player"); button.textContent = "旅"; }
      else if (relic) { button.classList.add("relic"); button.textContent = relic.kind === "ember" ? "✦" : relic.kind === "gale" ? "◈" : "◇"; }
      else button.textContent = x === 0 && y === 2 ? "返" : x === 2 && y === 2 ? "门" : "";
      if (intent === "move" && movable.has(key(x, y))) button.classList.add("available");
      button.disabled = intent !== "move" || !movable.has(key(x, y)) || !canAct();
      button.addEventListener("click", () => cellClick(x, y));
    }
    flat.append(button);
  }
}

function drawGridControls() {
  gridControls.replaceChildren();
  gridControls.hidden = !view || intent !== "move" || !canAct();
  if (gridControls.hidden) return;
  const cells = neighbors(s).filter((p) => !s.enemies.some((enemy) => same(enemy, p)));
  const arrows = new Map([[-1, "←"], [1, "→"]]);
  for (const cell of cells) {
    const p = view.project(cell.x, cell.y);
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.cell = key(cell.x, cell.y);
    button.setAttribute("aria-label", `移动到遗迹节点 ${cell.x + 1},${cell.y + 1}`);
    button.textContent = cell.x !== s.player.x ? arrows.get(Math.sign(cell.x - s.player.x)) : cell.y < s.player.y ? "↑" : "↓";
    button.style.left = `${p.x}px`;
    button.style.top = `${p.y}px`;
    button.addEventListener("click", () => cellClick(cell.x, cell.y));
    gridControls.append(button);
  }
}

function render() {
  stage.dataset.phase = s.phase;
  stage.dataset.engine = view ? "three" : "flat";
  stage.dataset.sector = String(s.sector);
  stage.dataset.ward = String(s.ward);
  stage.dataset.ammo = String(s.ammo);
  stage.dataset.budget = String(s.budget);
  stage.dataset.cargo = String(s.cargo.length);
  stage.dataset.kills = String(s.kills);
  tell("#phase-label", ({ ready: "等候进入", live: "探索中", paused: "行动暂停", upgrade: "安全撤离", retry: "重新入层", won: "全数带回", lost: "锚印耗尽" })[s.phase]);
  tell("#sector-label", `遗迹 ${String(s.sector + 1).padStart(2, "0")} / 03`);
  tell("#site-name", sectorNames[s.sector]);
  tell("#turn-value", `行动预算 ${s.budget}`);
  tell("#ward-value", `${s.ward} / ${s.maxWard}`);
  $("#ward-pips").replaceChildren(...Array.from({ length: s.maxWard }, (_, i) => {
    const pip = document.createElement("i");
    if (i >= s.ward) pip.className = "off";
    return pip;
  }));
  tell("#ammo-value", s.ammo);
  tell("#cargo-value", `${s.cargo.length} / 3`);
  tell("#anchors-value", s.anchors);
  tell("#budget-value", s.budget);
  tell("#phase-gate", s.phaseKey === "sun" ? "曜门开启 · 月门关闭" : "曜门关闭 · 月门开启");
  tell("#status-title", ({ ready: "准备进入遗迹", live: "遗迹探索进行中", paused: "行动已暂停", upgrade: "撤离成功 · 选择整备", retry: "可以重入本层", won: "三层遗迹已全部撤离", lost: "最后一枚锚印已熄灭" })[s.phase]);
  tell("#log", s.notice || "选行动后点地图节点；发光门扇会指示当前开放的路线。");
  renderRelics();
  renderEnemies();
  renderTargets();
  const active = canAct();
  $("#act-move").disabled = !active;
  $("#act-fire").disabled = !active || s.ammo <= 0 || !s.enemies.length;
  $("#act-command").disabled = !active || s.commandCharge <= 0 || !s.enemies.length;
  $("#act-scan").disabled = !active || s.scans <= 0;
  $("#act-toggle").disabled = !active || !same(s.player, switchPoint());
  for (const id of ["move", "fire", "command"]) $("#act-" + id).classList.toggle("selected", intent === id);
  const helps = {
    move: "发光节点可达；关闭的门扇会封住对应支脉，敌人占位时不能穿过。",
    fire: "只显示直线射程四格内且弹药充足的目标。命中可打断预警。",
    command: "选一只四格内守门灵；牵制不要求直线，但会消耗本层唯一能量。",
  };
  tell("#intent-help", helps[intent] || "选移动后点相邻节点；普通敌人不能穿过。");
  $("#cancel-intent").hidden = !intent;
  const terminal = ["ready", "paused", "retry", "won", "lost"].includes(s.phase);
  $("#veil").hidden = !terminal;
  $("#choice-panel").hidden = s.phase !== "upgrade";
  if (s.phase === "ready") {
    tell("#veil-kicker", "RELIC RUN 057 · WIND-CLEFT GATE");
    tell("#veil-title", "带回三枚异色印记");
    tell("#veil-copy", "入场环旁的守门灵挡住前路。先用灵铳清出一步，再在中枢翻转日月门。");
    $("#launch").textContent = "开始深入";
  } else if (s.phase === "paused") {
    tell("#veil-kicker", "TACITCAL PAUSE · ALL THREATS FROZEN");
    tell("#veil-title", "行动已暂停");
    tell("#veil-copy", "守门灵和预算都已冻结。准备好后继续深入。");
    $("#launch").textContent = "继续行动";
  } else if (s.phase === "retry") {
    tell("#veil-kicker", `ANCHOR REMAINS · ${s.anchors} LEFT`);
    tell("#veil-title", "重进当前遗迹");
    tell("#veil-copy", "已携带遗物会留在失联层；重进后重新定位三种印记，已有工坊改装继续生效。");
    $("#launch").textContent = "重新进入";
  } else if (s.phase === "won" || s.phase === "lost") {
    tell("#veil-kicker", s.phase === "won" ? "ALL RELICS SECURED" : "ANCHOR SIGNAL LOST");
    tell("#veil-title", s.phase === "won" ? "三层遗物全部带回" : "撤离机会用尽");
    tell("#veil-copy", s.phase === "won" ? `已封存 ${s.secured} 枚异色遗物，清除 ${s.kills} 只守门灵。` : "三枚锚印已熄灭。重新出发会从第一层开始，保留独立的完整战役路线。");
    $("#launch").textContent = "重新出发";
  }
  $("#pause").disabled = !["live", "paused"].includes(s.phase);
  $("#pause").textContent = s.phase === "paused" ? "继续　P" : "暂停　P";
  save();
  if (view) view.render(s, intent, performance.now());
  drawFlat();
  drawGridControls();
}

$("#act-move").addEventListener("click", () => setIntent("move"));
$("#act-fire").addEventListener("click", () => setIntent("fire"));
$("#act-command").addEventListener("click", () => setIntent("command"));
$("#act-scan").addEventListener("click", () => { intent = null; if (scan(s)) { sound("cast"); render(); announce("整层节点已揭示 · 未消耗行动"); } });
$("#act-toggle").addEventListener("click", () => { intent = null; submit({ type: "toggle" }); });
$("#cancel-intent").addEventListener("click", () => { intent = null; render(); });
$("#launch").addEventListener("click", () => {
  intent = null;
  if (s.phase === "ready") { start(s); sound("rune"); }
  else if (s.phase === "paused") { togglePause(s); sound("select"); }
  else if (s.phase === "retry") { retry(s); sound("rune"); }
  else { s = create(); sound("select"); }
  render();
});
$("#pause").addEventListener("click", () => { intent = null; if (togglePause(s)) render(); });
$("#restart").addEventListener("click", () => { intent = null; s = create(); sound("select"); render(); });
$("#upgrade-ammo").addEventListener("click", () => { if (upgrade(s, "ammo")) { intent = null; sound("lock"); render(); announce("灵铳增装 · 下一层弹药 +2"); } });
$("#upgrade-ward").addEventListener("click", () => { if (upgrade(s, "ward")) { intent = null; sound("lock"); render(); announce("护符加固 · 下一层守护 +1"); } });
$("#upgrade-signal").addEventListener("click", () => { if (upgrade(s, "signal")) { intent = null; sound("lock"); render(); announce("灵侍扩容 · 后续扫描次数增加"); } });

canvas.addEventListener("click", (event) => {
  if (!view || intent !== "move") return;
  const cell = view.pick(event.clientX, event.clientY);
  if (cell) cellClick(cell[0], cell[1]);
});
document.addEventListener("keydown", (event) => {
  if (event.target instanceof Element && event.target.closest("button,input,textarea,summary")) return;
  if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
  if (event.code === "Escape") { intent = null; render(); }
  if (event.code === "KeyP") $("#pause").click();
  if (event.code === "KeyR") $("#restart").click();
  if (intent === "move" && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.code)) {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.code];
    event.preventDefault();
    cellClick(s.player.x + d[0], s.player.y + d[1]);
  }
});
addEventListener("blur", () => { if (s.phase === "live") { intent = null; togglePause(s); render(); } });
document.addEventListener("visibilitychange", () => {
  if (document.hidden && s.phase === "live") { intent = null; togglePause(s); render(); }
});

async function boot() {
  try {
    const gl = canvas.getContext("webgl2", { antialias: true, powerPreference: "high-performance" });
    if (gl) view = (await import("./scene.js")).createView(canvas);
  } catch (error) {
    console.warn("Skyshard switched to its tactical board", error);
  }
  if (!view) { canvas.hidden = true; flat.hidden = false; }
  render();
  let lastFrame = 0;
  requestAnimationFrame(function frame(time) {
    if (view && time - lastFrame >= 40) { lastFrame = time; view.render(s, intent, time); }
    requestAnimationFrame(frame);
  });
}
boot();
addEventListener("resize", () => { if (view) render(); });
