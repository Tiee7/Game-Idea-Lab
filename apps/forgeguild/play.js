import "../fullscreen.js";
import { sound } from "../sound.js";
import {
  CREW, UPGRADES, act, chooseUpgrade, createRun, expectedRole, isHazard, openStep,
  route, setOrder, start,
} from "./game.js";
import { createForgeScene } from "./scene.js";

const $ = (id) => document.getElementById(id);
const SAVE_KEY = "game-idea-lab-forgeguild-103";
const BEAT_PERIOD = 1800;
const BEAT_START = 1250;
const BEAT_END = 1550;
const cellButtons = new Map();
let run = createRun(103);
let paused = false;
let intent = null;
let boostArmed = false;
let feedback = "";
let scene;
let gridSize = 0;
let pointerDrag = null;
let nativeDragRole = null;
let focusedCell = { x: 0, y: 0 };
let beatEpoch = performance.now();

try {
  const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
  if (saved?.run && Array.isArray(saved.run.order)) {
    run = saved.run;
    paused = run.phase === "play";
  }
} catch {
  try { localStorage.removeItem(SAVE_KEY); } catch { /* Ignore denied browser storage. */ }
}

function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify({ run, savedAt: Date.now() })); } catch { /* Storage can be disabled in private browsing. */ }
}

function cellKey(point) { return `${point.x},${point.y}`; }
function same(a, b) { return a.x === b.x && a.y === b.y; }
function distance(a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); }
function cellLabel(point) { return `${String.fromCharCode(65 + point.x)}${point.y + 1}`; }
function isPlaying() { return run.phase === "play" && !paused; }
function goldenBeat(now = performance.now()) {
  const progress = ((now - beatEpoch) % BEAT_PERIOD + BEAT_PERIOD) % BEAT_PERIOD;
  return progress >= BEAT_START && progress <= BEAT_END;
}

function playEffect(message) {
  try {
    if (/炉心|改装|扩张|击败/.test(message)) sound("rune");
    else if (/击散|命中|冲角|攻击|伤害/.test(message)) sound("slash");
    else if (/熔口|击穿|熄灭|失败/.test(message)) sound("hurt");
    else if (/行动序|金拍|护卫/.test(message)) sound("select");
    else sound("hit");
  } catch { /* Audio is optional when the browser blocks playback. */ }
}

function setRun(next, effect = true) {
  const changed = next !== run;
  run = next;
  if (changed && effect) playEffect(run.message || "");
  save();
  if (scene) scene.setRun(run);
  render();
}

function orderCanChange() {
  return isPlaying() && run.acted.length === 0;
}

function reorderRole(from, to) {
  if (!orderCanChange() || from === to) return;
  const order = run.order.slice();
  const source = order.indexOf(from);
  const destination = order.indexOf(to);
  if (source < 0 || destination < 0) return;
  order.splice(destination, 0, order.splice(source, 1)[0]);
  const next = setOrder(run, order);
  if (next !== run) {
    feedback = "行动序已更新；本轮第一位队员现在是" + CREW.find((role) => role.id === next.order[0]).name + "。";
    setRun(next, false);
  }
}

function buildCells() {
  const grid = $("cell-grid");
  grid.replaceChildren();
  cellButtons.clear();
  gridSize = run.size;
  grid.style.gridTemplateColumns = `repeat(${run.size}, minmax(0, 1fr))`;
  grid.style.gridTemplateRows = `repeat(${run.size}, minmax(0, 1fr))`;
  for (let y = 0; y < run.size; y++) {
    for (let x = 0; x < run.size; x++) {
      const cell = { x, y };
      const button = document.createElement("button");
      button.type = "button";
      button.className = "cell-hit";
      button.dataset.cell = cellKey(cell);
      button.setAttribute("role", "gridcell");
      button.setAttribute("aria-label", `格 ${cellLabel(cell)}`);
      button.addEventListener("click", () => onCell(cell));
      button.addEventListener("focus", () => { focusedCell = cell; });
      grid.append(button);
      cellButtons.set(cellKey(cell), button);
    }
  }
}

function occupancy(point) {
  const items = [];
  if (same(point, run.core)) items.push({ mark: "炉", kind: "core", label: `公会炉心 ${run.core.hp}/${run.core.maxHp}` });
  if (same(point, run.boss)) items.push({ mark: "铸", kind: "boss", label: `敌会铸星师 ${run.boss.hp} 耐久、${run.boss.armor} 护甲` });
  for (const role of CREW) {
    if (same(point, run.units[role.id])) items.push({ mark: role.mark, kind: role.id, label: role.name });
  }
  for (const enemy of run.enemies.filter((item) => same(item, point))) {
    items.push({ mark: enemy.hp > 1 ? `!${enemy.hp}` : "!", kind: "enemy", label: `突击手，耐久 ${enemy.hp}` });
  }
  if (same(point, run.powerSite)) items.push({ mark: run.siteUsed ? "·" : "工", kind: "site", label: run.siteUsed ? "已用工坊端口" : "工坊端口，可回收一点辉流" });
  if (same(point, run.hazard)) items.push({ mark: "×", kind: run.hazard.warning ? "vent-warning" : "vent", label: run.hazard.warning ? "熔口预警格" : "已亮红熔口，进入立即失败" });
  return items;
}

function driverTargetAllowed(target, role, perfect) {
  const origin = run.units.driver;
  if (origin.x !== target.x && origin.y !== target.y) return false;
  const distanceToTarget = distance(origin, target);
  const boost = boostArmed && run.charge > 0;
  if (distanceToTarget < 1 || distanceToTarget > 2 + Number(perfect) + Number(boost)) return false;
  const dx = origin.x === target.x ? 0 : Math.sign(target.x - origin.x);
  const dy = origin.y === target.y ? 0 : Math.sign(target.y - origin.y);
  let point = { ...origin };
  for (let i = 0; i < distanceToTarget; i++) {
    const next = { x: point.x + dx, y: point.y + dy };
    if (!openStep(run, point, next)) return false;
    if (Object.entries(run.units).some(([id, unit]) => id !== role && same(unit, next))) return false;
    if (same(run.core, next)) return false;
    if (isHazard(run, next)) return true;
    if (run.enemies.some((enemy) => same(enemy, next)) || same(run.boss, next)) return true;
    point = next;
  }
  return true;
}

function canTarget(point) {
  if (!intent || !isPlaying()) return false;
  const role = expectedRole(run);
  const actor = run.units[role];
  const perfect = goldenBeat();
  if (role === "driver" && intent === "drive") return driverTargetAllowed(point, role, perfect);
  if (role === "striker" && intent === "move") {
    return distance(actor, point) === 1 && openStep(run, actor, point)
      && !Object.entries(run.units).some(([id, unit]) => id !== role && same(unit, point))
      && !run.enemies.some((enemy) => same(enemy, point)) && !same(run.boss, point) && !same(run.core, point) && !isHazard(run, point);
  }
  if (role === "warden" && intent === "move") {
    return distance(actor, point) === 1 && openStep(run, actor, point)
      && !Object.entries(run.units).some(([id, unit]) => id !== role && same(unit, point))
      && !run.enemies.some((enemy) => same(enemy, point)) && !same(run.boss, point) && !same(run.core, point) && !isHazard(run, point);
  }
  if (role === "striker" && intent === "strike") {
    const enemy = run.enemies.find((item) => same(item, point));
    const boss = same(run.boss, point);
    const target = enemy || (boss ? run.boss : null);
    return !!target && distance(actor, target) <= 2 && !!route(run, actor, target);
  }
  return false;
}

function describeCell(point) {
  const items = occupancy(point);
  const parts = items.map((item) => item.label);
  if (!parts.length) parts.push("安全通道");
  if (run.gates.verticalY.includes(point.y) && (point.x === run.center || point.x === run.center + 1)) parts.push("纵向门位");
  if (run.gates.horizontalX.includes(point.x) && (point.y === run.center || point.y === run.center + 1)) parts.push("横向门位");
  return `格 ${cellLabel(point)} · ${parts.join("、")}`;
}

function renderCells() {
  if (gridSize !== run.size) buildCells();
  for (const [key, button] of cellButtons) {
    const [x, y] = key.split(",").map(Number);
    const point = { x, y };
    const items = occupancy(point);
    button.replaceChildren();
    for (const item of items) {
      const mark = document.createElement("span");
      mark.className = `tile-badge ${item.kind}`;
      mark.textContent = item.mark;
      mark.setAttribute("aria-hidden", "true");
      button.append(mark);
    }
    button.classList.toggle("targetable", canTarget(point));
    button.classList.toggle("current", same(point, focusedCell) && !!intent);
    button.disabled = !isPlaying();
    button.setAttribute("aria-label", describeCell(point));
    button.title = describeCell(point);
  }
}

function forecastFor(enemy) {
  const blocked = new Set([
    ...Object.values(run.units).map((unit) => cellKey(unit)),
    ...run.enemies.filter((item) => item.id !== enemy.id).map((item) => cellKey(item)),
    cellKey(run.core),
  ]);
  const path = route(run, enemy, run.core, blocked);
  if (!path) return { text: `突击手 · ${cellLabel(enemy)} 的道路受阻`, target: "待机" };
  if (path.length <= 2) return { text: `突击手 · ${cellLabel(enemy)} 将攻击炉心`, target: "炉心 −1" };
  return { text: `突击手 · ${cellLabel(enemy)} → ${cellLabel(path[1])}`, target: `逼近 ${cellLabel(path[1])}` };
}

function renderForecast() {
  const box = $("forecast-list");
  box.replaceChildren();
  const forecasts = run.enemies.map(forecastFor);
  forecasts.push({ boss: true, text: "铸星师 · 红线指向炉心", target: `第 ${run.round % 3 === 0 ? run.round : run.round + (3 - run.round % 3)} 轮` });
  $("threat-count").textContent = `${run.enemies.length + 1} 条红线`;
  for (const item of forecasts.slice(0, 6)) {
    const row = document.createElement("div");
    row.className = `forecast-item${item.boss ? " boss-forecast" : item.target === "待机" ? " safe" : ""}`;
    const mark = document.createElement("span"); mark.className = "forecast-mark"; mark.textContent = item.boss ? "◆" : item.target === "待机" ? "·" : "!";
    const label = document.createElement("span"); label.textContent = item.text;
    const target = document.createElement("small"); target.textContent = item.target;
    row.append(mark, label, target);
    box.append(row);
  }
  if (run.round % 3 === 0) {
    const row = box.querySelector(".boss-forecast");
    if (row) row.classList.add("urgent");
  }
}

function renderCrew() {
  const list = $("crew-list");
  const order = run.order;
  for (const id of order) {
    const card = list.querySelector(`[data-role="${id}"]`);
    if (card && card.parentElement === list) list.append(card);
    if (!card) continue;
    const used = run.acted.includes(id);
    const expected = id === expectedRole(run);
    card.classList.toggle("active", expected);
    card.classList.toggle("used", used);
    card.classList.toggle("locked", !orderCanChange());
    card.setAttribute("aria-grabbed", String(!!pointerDrag && pointerDrag.role === id));
    card.querySelector(".crew-state").textContent = used ? "已行动" : expected ? "当前" : "待命";
    for (const button of card.querySelectorAll("[data-shift]")) {
      const index = order.indexOf(id);
      button.disabled = !orderCanChange() || index + Number(button.dataset.shift) < 0 || index + Number(button.dataset.shift) >= order.length;
    }
  }
}

function renderActionState() {
  const role = expectedRole(run);
  $("acting-role").textContent = role ? `当前 · ${CREW.find((item) => item.id === role).name}` : "本轮已结算";
  for (const button of document.querySelectorAll(".action-button[data-role]")) {
    const available = isPlaying() && button.dataset.role === role;
    button.disabled = !available;
    button.classList.toggle("active", intent === button.dataset.action && button.dataset.role === role);
  }
  $("boost-button").disabled = !isPlaying() || role !== "driver" || run.charge < 1;
  $("boost-button").setAttribute("aria-pressed", String(boostArmed));
  $("guard-button").disabled = !isPlaying() || role !== "warden";
  $("pause").disabled = run.phase !== "play";
  $("cancel-target").classList.toggle("visible", !!intent);
  $("actions-left").textContent = `${3 - run.acted.length} / 3 行动`;
  for (let index = 0; index < 3; index++) $("pip-" + (index + 1)).classList.toggle("used", index < run.acted.length);
}

function renderLog() {
  const box = $("event-log");
  box.replaceChildren();
  for (const line of run.log.slice(0, 4)) {
    const p = document.createElement("p");
    p.textContent = line;
    box.append(p);
  }
}

function renderHUD() {
  $("stage-label").innerHTML = `${String(run.stage).padStart(2, "0")} <i>/ 03</i>`;
  $("round-label").innerHTML = `${String(Math.min(run.round, 12)).padStart(2, "0")} <i>/ 12</i>`;
  $("core-label").innerHTML = `${String(run.core.hp).padStart(2, "0")} <i>/ ${String(run.core.maxHp).padStart(2, "0")}</i>`;
  $("boss-label").innerHTML = `${String(run.boss.hp).padStart(2, "0")} <i>+ ${String(run.boss.armor).padStart(2, "0")}</i>`;
  $("charge-label").innerHTML = `${String(run.charge).padStart(2, "0")} <i>/ ${String(run.maxCharge).padStart(2, "0")}</i>`;
  $("shield-label").textContent = `穹顶 ${String(run.core.shield).padStart(2, "0")}/${run.core.maxShield}`;
  $("sector-label").textContent = ["第七铸区", "余烬环城", "核心熔炉"][run.stage - 1] || "核心熔炉";
  $("stage-code").textContent = `THE FURNACE / ${run.size} × ${run.size}`;
  $("hazard-status").textContent = run.hazard.warning ? "熔口预警" : "熔口已亮红";
  $("hazard-status").classList.toggle("warning", run.hazard.warning);
  $("board").dataset.phase = paused ? "paused" : run.phase;
}

function updateBeat() {
  const now = performance.now();
  const phase = ((now - beatEpoch) % BEAT_PERIOD + BEAT_PERIOD) % BEAT_PERIOD;
  const isGolden = phase >= BEAT_START && phase <= BEAT_END;
  const meter = $("beat-meter");
  meter.style.setProperty("--beat-angle", `${phase / BEAT_PERIOD * 360}deg`);
  meter.classList.toggle("golden", isGolden);
  $("beat-state").textContent = isGolden ? "金拍亮窗" : "节拍中";
  $("beat-state").classList.toggle("golden", isGolden);
  $("beat-label").textContent = isGolden ? "金拍 · 现在执行" : "金拍充能";
  $("beat-copy").textContent = isGolden ? "本次行动将获得对应增幅" : "错过亮窗也会完整执行动作";
}

function renderStatus() {
  let title = "炉盟整备完毕";
  let copy = run.message;
  if (run.phase === "opening") {
    title = "铸星师围住炉心";
    copy = "三名队员各占一格，每轮各行动一次。拖动队员卡决定先后，让驾驶穿门、斩手突击、护卫续住炉心。";
  } else if (paused) {
    title = "远征已暂停";
    copy = "敌方和节拍停在此处；继续后可从尚未行动的队员接着打。";
  } else if (run.phase === "draft") {
    title = "铸区扩张 · 选择改装";
    copy = run.message;
  } else if (run.phase === "won") {
    title = "敌会熔炉熄灭";
    copy = run.message;
  } else if (run.phase === "lost") {
    title = "本次远征结束";
    copy = run.message;
  } else if (intent) {
    const role = CREW.find((item) => item.id === expectedRole(run));
    title = `${role?.name || "队员"} · 选取目标`;
    copy = feedback || "点选竞技场上有金框的格子执行当前命令。";
  } else if (run.phase === "play") {
    title = `${CREW.find((item) => item.id === expectedRole(run))?.name || "队伍"} · 等待命令`;
    copy = feedback || run.message;
  }
  $("status-title").textContent = title;
  $("status-copy").textContent = copy;
  if (intent === "drive") $("target-help").textContent = `点同一直线上的目标格；最多 ${2 + Number(goldenBeat()) + Number(boostArmed)} 格${boostArmed ? "（已增压）" : ""}。撞击后会在敌人前停下。`;
  else if (intent === "strike") $("target-help").textContent = "点两格内且隔墙未遮挡的突击手或铸星师；斩击会按金拍增伤。";
  else if (intent === "move") $("target-help").textContent = "点一格相邻的安全空位；跨墙只能走门位。";
  else $("target-help").textContent = "拖动卡片排顺序，也可用两侧箭头；行动开始后本轮锁定。";
}

function renderOverlay() {
  const overlay = $("overlay");
  const draft = run.phase === "draft";
  const ended = run.phase === "won" || run.phase === "lost";
  const opening = run.phase === "opening";
  overlay.hidden = !paused && !draft && !ended && !opening;
  $("start").hidden = !opening;
  $("resume").hidden = !paused;
  $("again").hidden = !ended;
  $("shuffle").hidden = !ended;
  const cards = $("upgrade-cards");
  cards.hidden = !draft;
  if (paused) {
    $("overlay-kicker").textContent = "PAUSED / AUTOSAVED";
    $("overlay-title").textContent = "炉盟战役已暂停";
    $("overlay-copy").textContent = `第 ${run.round} 轮的行动序与位置已保存。继续后，敌方仍会等三名队员都行动后再推进。`;
  } else if (opening) {
    $("overlay-kicker").textContent = "FORGEGUILD / 103";
    $("overlay-title").textContent = "铸星师围住炉心";
    $("overlay-copy").textContent = "三名队员各占一格，每轮各行动一次。拖动队员卡决定先后，让驾驶穿门、斩手突击、护卫续住炉心。";
  } else if (draft) {
    $("overlay-kicker").textContent = `STAGE ${String(run.stage).padStart(2, "0")} / FIELD MODIFICATION`;
    $("overlay-title").textContent = "炉墙退开 · 选择公会改装";
    $("overlay-copy").textContent = `外圈已扩张至 ${run.size}×${run.size}。装配一项永久模块，再进入第 ${run.round + 1} 轮。`;
  } else if (run.phase === "won") {
    $("overlay-kicker").textContent = "FORGEGUILD / RAID CLEARED";
    $("overlay-title").textContent = "敌会熔炉熄灭";
    $("overlay-copy").textContent = `${run.round} 轮结束战役 · 炉心 ${run.core.hp}/${run.core.maxHp} · 已装配 ${run.upgrades.length} 项公会模块。`;
  } else if (ended) {
    $("overlay-kicker").textContent = "FORGEGUILD / RAID LOST";
    $("overlay-title").textContent = run.core.hp <= 0 ? "公会炉心熄灭" : run.message.includes("熔口") ? "队员失足落入熔口" : "铸星师仍未倒下";
    $("overlay-copy").textContent = `${run.message} 可重打一遍同一张铸区，或换种子调整门位、熔口和突击方向。`;
  }
  cards.replaceChildren();
  if (draft) {
    for (const id of run.offers) {
      const item = UPGRADES.find((upgrade) => upgrade.id === id);
      if (!item) continue;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "upgrade-card";
      button.dataset.upgrade = id;
      const mark = document.createElement("span"); mark.textContent = item.id === "ram" ? "01 / DRIVE" : item.id === "blade" ? "02 / EDGE" : item.id === "dome" ? "03 / CORE" : "04 / FLOW";
      const title = document.createElement("strong"); title.textContent = item.title;
      const copy = document.createElement("small"); copy.textContent = item.text;
      button.append(mark, title, copy);
      button.addEventListener("click", () => { paused = false; intent = null; boostArmed = false; feedback = ""; setRun(chooseUpgrade(run, id)); });
      cards.append(button);
    }
  }
}

function render() {
  renderHUD();
  renderCells();
  renderCrew();
  renderActionState();
  renderForecast();
  renderLog();
  renderStatus();
  renderOverlay();
}

function beginIntent(action) {
  if (!isPlaying()) return;
  const role = expectedRole(run);
  const allowed = action === "drive" ? role === "driver"
    : action === "strike" || action === "move" ? ["striker", "warden"].includes(role)
    : false;
  if (!allowed) return;
  if (action === "move" && role !== "striker" && role !== "warden") return;
  if (action === "strike" && role !== "striker") return;
  intent = action;
  feedback = "";
  render();
}

function invalidHint(role, action, target) {
  if (role === "driver" && action === "drive") return "目标不在可达直线上、隔墙没有门位，或目标超出当前驶程。";
  if (role === "striker" && action === "move") return "斩手只能移动到一格相邻的安全空位。";
  if (role === "warden" && action === "move") return "护卫只能移动到一格相邻的安全空位。";
  if (role === "striker" && action === "strike") return target === "boss" || run.enemies.some((item) => item.id === target)
    ? "目标超出两格，或被隔墙遮挡。" : "这里只有安全通道；请点突击手或铸星师。";
  return "当前目标无法执行。";
}

function onCell(point) {
  focusedCell = point;
  if (!isPlaying()) return;
  if (!intent) {
    feedback = describeCell(point) + "。";
    render();
    return;
  }
  const role = expectedRole(run);
  let target = point;
  if (intent === "strike") {
    const enemy = run.enemies.find((item) => same(item, point));
    target = enemy?.id || (same(run.boss, point) ? "boss" : point);
  }
  const perfect = goldenBeat();
  const next = act(run, role, intent, target, perfect, role === "driver" && boostArmed);
  if (next === run) {
    feedback = invalidHint(role, intent, target);
    render();
    return;
  }
  feedback = "";
  intent = null;
  boostArmed = false;
  setRun(next);
}

function newCampaign(seed, keepOverlay = true) {
  paused = false;
  intent = null;
  boostArmed = false;
  feedback = "";
  focusedCell = { x: 0, y: 0 };
  beatEpoch = performance.now();
  const next = createRun(seed);
  if (scene) scene.setRun(next);
  run = next;
  save();
  render();
  if (!keepOverlay) setRun(start(run), false);
}

function seedFromClock() {
  return (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0 || 103;
}

function togglePause() {
  if (run.phase !== "play") return;
  paused = !paused;
  intent = null;
  boostArmed = false;
  $("pause").setAttribute("aria-pressed", String(paused));
  render();
}

function moveFocus(dx, dy) {
  focusedCell = { x: Math.max(0, Math.min(run.size - 1, focusedCell.x + dx)), y: Math.max(0, Math.min(run.size - 1, focusedCell.y + dy)) };
  const button = cellButtons.get(cellKey(focusedCell));
  if (button) button.focus();
  renderCells();
}

$("start").addEventListener("click", () => { paused = false; intent = null; setRun(start(run), false); });
$("resume").addEventListener("click", () => { paused = false; $("pause").setAttribute("aria-pressed", "false"); render(); });
$("pause").addEventListener("click", togglePause);
$("reset").addEventListener("click", () => newCampaign(seedFromClock()));
$("again").addEventListener("click", () => newCampaign(run.seed));
$("shuffle").addEventListener("click", () => newCampaign(seedFromClock()));
$("drive-button").addEventListener("click", () => beginIntent("drive"));
$("striker-move").addEventListener("click", () => beginIntent("move"));
$("striker-attack").addEventListener("click", () => beginIntent("strike"));
$("warden-move").addEventListener("click", () => beginIntent("move"));
$("boost-button").addEventListener("click", () => {
  if (!isPlaying() || expectedRole(run) !== "driver" || run.charge < 1) return;
  boostArmed = !boostArmed;
  if (intent !== "drive") intent = "drive";
  feedback = boostArmed ? "增压已挂接；驶程加一格，落格时支付一点辉流。" : "增压已解除。";
  render();
});
$("guard-button").addEventListener("click", () => {
  if (!isPlaying() || expectedRole(run) !== "warden") return;
  const next = act(run, "warden", "guard", "core", goldenBeat());
  if (next !== run) { intent = null; feedback = ""; setRun(next); }
});
$("cancel-target").addEventListener("click", () => { intent = null; boostArmed = false; feedback = "命令已取消，队员尚未行动。"; render(); });

$("crew-list").addEventListener("click", (event) => {
  const button = event.target.closest("[data-shift]");
  if (!button || !orderCanChange()) return;
  event.preventDefault();
  event.stopPropagation();
  const card = button.closest(".crew-card");
  const current = run.order.indexOf(card.dataset.role);
  const destination = current + Number(button.dataset.shift);
  if (destination < 0 || destination >= run.order.length) return;
  const next = run.order.slice();
  [next[current], next[destination]] = [next[destination], next[current]];
  const changed = setOrder(run, next);
  if (changed !== run) { feedback = "行动序已更新。"; setRun(changed, false); }
});

$("crew-list").addEventListener("pointerdown", (event) => {
  if (!orderCanChange() || event.target.closest("button")) return;
  const card = event.target.closest(".crew-card");
  if (!card || event.pointerType === "mouse" && event.button !== 0) return;
  event.preventDefault();
  pointerDrag = { role: card.dataset.role, pointerId: event.pointerId, over: card.dataset.role, moved: false };
  card.classList.add("dragging");
  renderCrew();
});
document.addEventListener("pointermove", (event) => {
  if (!pointerDrag || event.pointerId !== pointerDrag.pointerId) return;
  event.preventDefault();
  const target = document.elementFromPoint(event.clientX, event.clientY)?.closest(".crew-card");
  if (!target || target.parentElement !== $("crew-list") || target.dataset.role === pointerDrag.over) return;
  pointerDrag.moved = true;
  pointerDrag.over = target.dataset.role;
  reorderRole(pointerDrag.role, target.dataset.role);
  for (const card of document.querySelectorAll(".crew-card")) card.classList.toggle("drop-target", card.dataset.role === pointerDrag.over);
});
document.addEventListener("pointerup", (event) => {
  if (!pointerDrag || event.pointerId !== pointerDrag.pointerId) return;
  for (const card of document.querySelectorAll(".crew-card")) card.classList.remove("dragging", "drop-target");
  pointerDrag = null;
  renderCrew();
});
$("crew-list").addEventListener("dragstart", (event) => {
  const card = event.target.closest(".crew-card");
  if (!card || !orderCanChange()) { event.preventDefault(); return; }
  nativeDragRole = card.dataset.role;
  event.dataTransfer?.setData("text/plain", nativeDragRole);
  if (event.dataTransfer) event.dataTransfer.effectAllowed = "move";
  card.classList.add("dragging");
});
$("crew-list").addEventListener("dragover", (event) => {
  const card = event.target.closest(".crew-card");
  if (!nativeDragRole || !card) return;
  event.preventDefault();
  card.classList.add("drop-target");
});
$("crew-list").addEventListener("dragleave", (event) => event.target.closest(".crew-card")?.classList.remove("drop-target"));
$("crew-list").addEventListener("drop", (event) => {
  const card = event.target.closest(".crew-card");
  event.preventDefault();
  if (nativeDragRole && card) reorderRole(nativeDragRole, card.dataset.role);
  nativeDragRole = null;
  for (const item of document.querySelectorAll(".crew-card")) item.classList.remove("dragging", "drop-target");
});
$("crew-list").addEventListener("dragend", () => {
  nativeDragRole = null;
  for (const card of document.querySelectorAll(".crew-card")) card.classList.remove("dragging", "drop-target");
});

document.addEventListener("keydown", (event) => {
  if (event.target.closest("input,textarea,select,[contenteditable=true]")) return;
  const key = event.key.toLowerCase();
  if (key === "p") { event.preventDefault(); togglePause(); return; }
  if (key === "escape") { if (intent) { intent = null; boostArmed = false; feedback = "命令已取消，队员尚未行动。"; render(); } else if (paused) togglePause(); return; }
  const directions = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (directions[key]) { event.preventDefault(); moveFocus(...directions[key]); return; }
  if (key === "enter" && document.activeElement?.matches(".cell-hit")) {
    const [x, y] = document.activeElement.dataset.cell.split(",").map(Number);
    onCell({ x, y });
  }
});

const forgeScene = createForgeScene(run);
scene = forgeScene;
new window.Phaser.Game({
  type: window.Phaser.AUTO,
  parent: "world",
  width: 720,
  height: 720,
  backgroundColor: "#111714",
  antialias: true,
  scale: { mode: window.Phaser.Scale.FIT, autoCenter: window.Phaser.Scale.CENTER_BOTH, width: 720, height: 720 },
  render: { antialias: true, pixelArt: false, roundPixels: false },
  scene: [forgeScene],
});

render();
updateBeat();
window.setInterval(updateBeat, 60);
