import { advanceSector, brace, create, levels, operators, pause, reset, rotateGroup, rotateTile, safeLoad, scan, start, tileAt } from "./game.js";

const $ = (q) => document.querySelector(q);
const canvas = $("#world"), flat = $("#flat-board"), arena = $("#arena");
let s = create(61061), view = null, groupMode = false;
const actorHint = ["冷测揭示隐藏格", "转向单段或连续管组", "每三次行动守住炉压"];
const chapterName = ["外侧气闸", "升链厂", "北炉枢纽"];
function setText(q, value) { $(q).textContent = String(value); }
function canAct() { return s.phase === "live"; }
function save() { try { sessionStorage.setItem("lonecoil-save", JSON.stringify(s)); } catch {} }
function afterAction(ok) { if (ok) save(); render(); return ok; }
function cellTitle(x, y) {
  const tile = tileAt(s, x, y); if (!tile) return "越界";
  const kind = !tile.seen ? "尚未揭开" : tile.kind === "hazard" ? "泄压孔" : tile.kind === "pipe" ? `${tile.required ? "环线" : "旁路"}${tile.shape === "straight" ? "直管" : "弯管"} · 方向 ${tile.rotation}` : "空格";
  const clue = tile.clue ? ` · 邻近泄压孔 ${tile.clue}` : "";
  return `${x + 1},${y + 1} · ${kind}${clue}`;
}
function selectCell(x, y) {
  if (groupMode) {
    const tile = tileAt(s, x, y); if (!tile?.seen || tile.kind !== "pipe") { setText("#log", "成组吊架只能选已揭开的管件。"); return; }
    const at = s.groupSelection.findIndex(([gx, gy]) => gx === x && gy === y);
    if (at >= 0) s.groupSelection.splice(at, 1);
    else if (s.groupSelection.length < 4) s.groupSelection.push([x, y]);
    else setText("#log", "每组最多吊起四段管件。先移除一段再选。");
  }
  s.selected = [x, y]; render();
}
function selected() { return s.selected ? s.selected : null; }
function doScan() { const p = selected(); if (!p) return false; return afterAction(scan(s, p[0], p[1])); }
function doRotate(direction) { const p = selected(); if (!p) return false; return afterAction(rotateTile(s, p[0], p[1], direction)); }
function doGroup(direction) { return afterAction(rotateGroup(s, s.groupSelection, direction)); }
function doBrace() { return afterAction(brace(s)); }
function doMove(dx, dy) { return afterAction((awaitlessMove(dx, dy))); }
function awaitlessMove(dx, dy) {
  // Crew movement is intentionally resolved in the same rules module as tools.
  return moveCrew(s, s.team.x + dx, s.team.y + dy);
}

// Import is kept explicit here so every control uses the same deterministic rules.
import { move as moveCrew } from "./game.js";

function makeFlat() {
  flat.replaceChildren(); flat.dataset.size = String(s.size);
  flat.style.gridTemplateColumns = `repeat(${s.size}, minmax(0, 1fr))`;
  for (let y = 0; y < s.size; y++) for (let x = 0; x < s.size; x++) {
    const tile = tileAt(s, x, y), button = document.createElement("button");
    button.type = "button"; button.className = "flat-cell"; button.dataset.cell = `${x},${y}`;
    if (tile.seen) button.classList.add("seen", tile.kind);
    if (s.selected?.[0] === x && s.selected?.[1] === y) button.classList.add("selected");
    if (s.team.x === x && s.team.y === y) button.classList.add("crew");
    button.setAttribute("aria-label", `格 ${x + 1}, ${y + 1}，${cellTitle(x, y)}`);
    if (!tile.seen) button.textContent = tile.clue ? String(tile.clue) : "·";
    else if (tile.kind === "hazard") button.textContent = "!";
    else if (tile.kind === "pipe") button.textContent = tile.shape === "straight" ? "━" : "┗";
    else button.textContent = "·";
    if (tile.required && tile.seen) { const small = document.createElement("small"); small.textContent = String(tile.group + 1); button.append(small); }
    button.addEventListener("click", () => selectCell(x, y)); flat.append(button);
  }
}

function makeCellControls() {
  const host = $("#cell-controls");
  host.hidden = !view;
  if (!view) { host.replaceChildren(); return; }
  host.replaceChildren();
  for (let y = 0; y < s.size; y++) for (let x = 0; x < s.size; x++) {
    const point = view.project(x, y), button = document.createElement("button");
    button.type = "button"; button.className = "cell-hit"; button.dataset.cell = `${x},${y}`;
    button.style.left = `${point.x}px`; button.style.top = `${point.y}px`;
    const adjacentPoints = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]
      .filter(([nx, ny]) => nx >= 0 && ny >= 0 && nx < s.size && ny < s.size)
      .map(([nx, ny]) => view.project(nx, ny));
    const nearest = Math.min(...adjacentPoints.map((p) => Math.hypot(p.x - point.x, p.y - point.y)));
    const hitSize = Math.max(20, Math.min(42, nearest * .82));
    button.style.width = `${hitSize}px`; button.style.height = `${hitSize}px`; button.tabIndex = -1;
    if (s.selected?.[0] === x && s.selected?.[1] === y) button.classList.add("selected");
    button.setAttribute("aria-label", `選擇格 ${x + 1}, ${y + 1}：${cellTitle(x, y)}`);
    button.addEventListener("click", () => selectCell(x, y)); host.append(button);
  }
}

function render() {
  arena.dataset.phase = s.phase; arena.dataset.sector = String(s.sector + 1); arena.dataset.active = String(s.active);
  arena.dataset.engine = view ? "three" : "flat"; arena.dataset.core = String(s.core.hp); arena.dataset.size = String(s.size);
  arena.dataset.seen = String(s.tiles.filter((tile) => tile.seen).length);
  setText("#phase-status", ({ ready: "小队待命", live: "机房作业中", paused: "任务暂停", "sector-clear": "单环闭合", won: "压力归零", lost: "任务终止" })[s.phase]);
  setText("#sector-status", `${chapterName[s.sector]} · 0${s.sector + 1} / 03`);
  setText("#core-label", `${String(s.core.hp).padStart(2, "0")} / ${String(s.core.maxHp).padStart(2, "0")}`);
  setText("#shield-label", `护壳 ◇${s.core.shield}`);
  setText("#budget-label", `${s.remaining} / ${s.turns}`);
  setText("#cycle-label", `第 ${s.cycle} 轮压力`);
  setText("#active-label", operators[s.active].name); setText("#role-hint", actorHint[s.active]);
  setText("#board-note", `${chapterName[s.sector]} · ${s.size} × ${s.size}`);
  setText("#selected-note", s.selected ? cellTitle(...s.selected) : "点格子查看线索与管段");
  setText("#target-label", s.selected ? cellTitle(...s.selected) : "尚未选择");
  setText("#status-title", s.phase === "lost" ? s.failure : s.phase === "won" ? "炉心压力已稳定" : s.phase === "sector-clear" ? "这一庭的闭环已经接通" : "先扫描，再接合管路");
  setText("#log", s.lastAction || "勘察员、管网技师、炉心守卫按顺序轮值。");
  document.querySelectorAll(".crew-card").forEach((card) => card.classList.toggle("active", Number(card.dataset.operator) === s.active && s.phase === "live"));
  const role = operators[s.active].role, p = selected(), tile = p && tileAt(s, ...p);
  const live = canAct();
  $("#scan").disabled = !live || role !== "scan" || !p || Math.max(Math.abs(p[0] - s.team.x), Math.abs(p[1] - s.team.y)) > 3;
  $("#brace").disabled = !live || role !== "guard" || s.core.shield >= s.core.maxShield;
  $("#rotate-cw").disabled = !live || role !== "fitter" || !tile || tile.kind !== "pipe" || !tile.seen || Math.max(Math.abs(tile.x - s.team.x), Math.abs(tile.y - s.team.y)) > 3;
  $("#rotate-ccw").disabled = $("#rotate-cw").disabled;
  $("#group-toggle").textContent = groupMode ? "结束选择" : "选择管段";
  setText("#group-note", groupMode ? `已选 ${s.groupSelection.length} / 4 段 · 点已选格可移除` : "选择连续的 2–4 段管件");
  $("#group-rotate").disabled = !live || role !== "fitter" || s.groupSelection.length < 2;
  $("#group-rotate-ccw").disabled = $("#group-rotate").disabled;
  $("#group-clear").hidden = s.groupSelection.length === 0;
  document.querySelectorAll("[data-move]").forEach((button) => { button.disabled = !live; });
  const isTerminal = ["ready", "paused", "won", "lost"].includes(s.phase);
  $("#veil").hidden = !isTerminal;
  $("#clear-panel").hidden = s.phase !== "sector-clear";
  $("#pause").disabled = !["live", "paused"].includes(s.phase);
  $("#pause").textContent = s.phase === "paused" ? "继续　P" : "暂停　P";
  if (s.phase === "ready") { setText("#veil-kicker", `OPERATION 061 · SECTOR 0${s.sector + 1}`); setText("#veil-title", "炉压尚未接通"); setText("#veil-copy", "先扫描厂区，再用吊架成组转动管件。守卫架壳时机正确，能让你有余量完成这一庭。"); $("#launch").textContent = "开始勘察"; }
  if (s.phase === "paused") { setText("#veil-kicker", "SITE PAUSED"); setText("#veil-title", "作业暂停"); setText("#veil-copy", "小队轮值与炉压计时已经冻结。准备好后继续勘察。"); $("#launch").textContent = "继续作业"; }
  if (s.phase === "lost" || s.phase === "won") { setText("#veil-kicker", s.phase === "won" ? "PRESSURE STABLE" : "OPERATION LOST"); setText("#veil-title", s.phase === "won" ? "三庭闭环接通" : "机房任务终止"); setText("#veil-copy", s.phase === "won" ? "所有必要管件接入唯一闭环，炉心压力稳定。" : s.failure); $("#launch").textContent = "重新部署"; }
  if (s.phase === "sector-clear") { setText("#clear-title", `第 ${s.sector + 1} 庭闭环完成`); setText("#clear-copy", `边界扩大到 ${levels[s.sector + 1].size} × ${levels[s.sector + 1].size}。保留炉心耐久，重新勘察新的管路。`); $("#advance").textContent = "进入下一庭"; }
  if (s.phase === "live") { s.lastAction = s.lastAction || "选择当前操作员的工具执行一次行动。"; }
  makeFlat(); if (view) view.render(s, performance.now()); makeCellControls();
}

$("#scan").addEventListener("click", doScan); $("#brace").addEventListener("click", doBrace);
$("#rotate-cw").addEventListener("click", () => doRotate(1)); $("#rotate-ccw").addEventListener("click", () => doRotate(-1));
$("#group-toggle").addEventListener("click", () => { groupMode = !groupMode; render(); });
$("#group-rotate").addEventListener("click", () => { groupMode = false; doGroup(1); });
$("#group-rotate-ccw").addEventListener("click", () => { groupMode = false; doGroup(-1); });
$("#group-clear").addEventListener("click", () => { s.groupSelection = []; render(); });
$("#advance").addEventListener("click", () => { if (advanceSector(s)) { groupMode = false; render(); save(); } });
$("#launch").addEventListener("click", () => {
  if (s.phase === "ready") start(s);
  else if (s.phase === "paused") pause(s);
  else if (["won", "lost"].includes(s.phase)) s = reset(61061);
  render(); save();
});
$("#pause").addEventListener("click", () => { if (pause(s)) { save(); render(); } });
$("#restart").addEventListener("click", () => { s = reset(61061); groupMode = false; render(); save(); });
document.querySelectorAll("[data-move]").forEach((button) => button.addEventListener("click", () => {
  const [dx, dy] = button.dataset.move.split(",").map(Number); doMove(dx, dy);
}));
canvas.addEventListener("pointerup", (event) => { if (!view) return; const cell = view.pick(event.clientX, event.clientY); if (cell) selectCell(...cell); });
flat.addEventListener("selectstart", (event) => event.preventDefault());
document.addEventListener("keydown", (event) => {
  const target = event.target instanceof Element ? event.target : null;
  const key = event.key.toLowerCase();
  if (event.altKey || event.ctrlKey || event.metaKey || event.repeat || target?.closest("input,textarea,summary") || target?.closest("button:not(.cell-hit)") && !["p", "r"].includes(key)) return;
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d"].includes(key) && canAct()) {
    event.preventDefault(); const move = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] }[key]; doMove(...move);
  }
  if (key === "p") $("#pause").click();
  if (key === "r") $("#restart").click();
  if (key === "escape" && groupMode) { groupMode = false; render(); }
  if (key === "q" && operators[s.active].role === "fitter") doRotate(-1);
  if (key === "e" && operators[s.active].role === "fitter") doRotate(1);
  if (key === " " && operators[s.active].role === "guard") { event.preventDefault(); doBrace(); }
  if (key === "f" && operators[s.active].role === "scan") doScan();
});
addEventListener("blur", () => { if (s.phase === "live") { pause(s); save(); render(); } });
document.addEventListener("visibilitychange", () => { if (document.hidden && s.phase === "live") { pause(s); save(); render(); } });

async function boot() {
  try { const gl = canvas.getContext("webgl2", { antialias: true, powerPreference: "high-performance" }); if (gl) view = (await import("./scene.js")).createView(canvas); }
  catch (error) { console.warn("Lonecoil is using its flat board", error); }
  if (!view) { canvas.hidden = true; flat.hidden = false; $("#cell-controls").hidden = true; }
  render();
  if (view) requestAnimationFrame(function frame(time) { if (s) view.render(s, time); requestAnimationFrame(frame); });
}
try { const saved = safeLoad(sessionStorage.getItem("lonecoil-save")); if (saved) s = saved; } catch {}
boot();
