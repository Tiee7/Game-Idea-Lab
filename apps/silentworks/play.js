import { create, start, move, slide, hide, distract, assemble, endShift, chooseUpgrade, pause, load, save, sees, STAGES, upgrades } from "./game.js";

const SAVE_KEY = "gil-silentworks-run-v1";
const $ = (id) => document.getElementById(id);
const saved = (() => { try { return localStorage.getItem(SAVE_KEY); } catch { return null; } })();
let state = saved ? load(saved) : create();
let aiming = false;

const arrows = {"1,0":"→","-1,0":"←","0,1":"↓","0,-1":"↑"};
const same = (a, b) => a[0] === b[0] && a[1] === b[1];
const key = (x, y) => `${x},${y}`;
const onShadow = () => state.stage.shadows.some((p) => same(p, state.stage.player));
const onBench = () => same(state.stage.bench, state.stage.player);
const pad = (number, length = 2) => String(number).padStart(length, "0");

function persist() {
  try { localStorage.setItem(SAVE_KEY, save(state)); } catch { /* Private browsing can disable storage. */ }
}

function act(fn, failure = "这条路线不可执行，命令没有消耗。") {
  const ok = fn();
  if (!ok) state.message = failure;
  persist();
  render();
  return ok;
}

function guardDirection(guard) {
  const next = guard.route[(guard.step + 1) % guard.route.length];
  return arrows[`${Math.sign(next[0] - guard.position[0])},${Math.sign(next[1] - guard.position[1])}`] || "·";
}

function cellDescription(x, y, isWall, isShadow, panel, guard, part) {
  const details = [`坐标 ${x + 1}、${y + 1}`];
  if (isWall) details.push("固定墙");
  if (isShadow) details.push("遮光凹位");
  if (part) details.push(`图样件 ${pad(part.id)}${part.order < state.stage.partsFound ? "已收录" : part.order === state.stage.partsFound ? "当前目标" : "待排队"}`);
  if (panel) details.push(`隔音幕 ${panel.id}`);
  if (guard) details.push(`巡逻机 ${guard.id}`);
  if (same(state.stage.player, [x,y])) details.push("指挥员");
  if (same(state.stage.bench,[x,y])) details.push("装配工位");
  if (same(state.stage.exit,[x,y])) details.push(state.stage.assembled ? "已解锁出口" : "出口未解锁");
  return details.join("，");
}

function renderField() {
  const stage = state.stage;
  const field = $("field");
  field.style.setProperty("--cols", stage.width);
  field.dataset.width = stage.width;
  field.dataset.height = stage.height;
  field.innerHTML = "";
  const walls = new Set(stage.walls.map(([x,y]) => key(x,y)));
  const shadows = new Set(stage.shadows.map(([x,y]) => key(x,y)));
  const parts = new Map(stage.parts.map((part) => [key(part.x,part.y), part]));
  const panels = new Map(Object.entries(stage.panelPositions).map(([id, position]) => [key(...position), stage.panels.find((p) => p.id === id)]));
  const guards = new Map(stage.guards.map((guard) => [key(...guard.position), guard]));
  for (let y = 0; y < stage.height; y++) {
    for (let x = 0; x < stage.width; x++) {
      const cell = document.createElement("button");
      const at = key(x,y);
      const wall = walls.has(at), shadow = shadows.has(at);
      const part = parts.get(at), panel = panels.get(at), guard = guards.get(at);
      const player = same(stage.player,[x,y]);
      const decoy = state.decoy && same(state.decoy,[x,y]);
      const scanned = state.stage.guards.some((g) => sees(state,g,[x,y]));
      const classes = ["cell"];
      if (wall) classes.push("wall");
      else if (shadow) classes.push("shadow");
      if (scanned && !wall) classes.push("scan");
      if (panel) classes.push("panel-cell");
      if (panel && state.selectedPanel === panel.id) classes.push("selected-panel");
      if (part) classes.push("part-cell", part.order >= stage.partsFound ? "part-locked" : "part-done");
      if (same(stage.bench,[x,y])) classes.push("bench-cell");
      if (same(stage.exit,[x,y])) classes.push("exit-cell");
      if (player) classes.push("player-cell");
      if (guard) classes.push("guard-cell");
      if (decoy) classes.push("decoy-cell");
      if (aiming && !wall && Math.abs(stage.player[0]-x)+Math.abs(stage.player[1]-y) <= 4) classes.push("decoy-target");
      cell.className = classes.join(" ");
      cell.setAttribute("role","gridcell");
      cell.setAttribute("aria-label",cellDescription(x,y,wall,shadow,panel,guard,part));
      cell.dataset.x = x;
      cell.dataset.y = y;
      if (wall) {
        cell.disabled = true;
        cell.innerHTML = `<span class="cell-number">${pad(y+1)}·${pad(x+1)}</span>`;
      } else {
        let content = `<span class="cell-number">${pad(y+1)}·${pad(x+1)}</span>`;
        if (part) content += `<span class="part-glyph cell-occupant">${part.order < stage.partsFound ? "✓" : pad(part.id)}</span>`;
        if (same(stage.bench,[x,y])) content += `<span class="bench-glyph cell-occupant">⌘</span>`;
        if (same(stage.exit,[x,y])) content += `<span class="exit-glyph cell-occupant">${stage.assembled ? "⇱" : "▣"}</span>`;
        if (panel) content += `<span class="panel-glyph cell-occupant">${panel.axis === "x" ? "↔" : "↕"}</span>`;
        if (decoy) content += `<span class="decoy-glyph cell-occupant" aria-label="声标">◉</span>`;
        if (guard) content += `<span class="guard-glyph cell-occupant" aria-hidden="true">${guardDirection(guard)}</span>`;
        if (player) content += `<span class="player-glyph cell-occupant" aria-hidden="true">C</span>`;
        cell.innerHTML = content;
        cell.addEventListener("click", () => clickCell(x,y,panel));
      }
      field.append(cell);
    }
  }
}

function clickCell(x,y,panel) {
  if (state.phase !== "live") return;
  if (aiming) {
    const moved = act(() => distract(state,[x,y]), "声标只能投到四格内的空地；没有消耗库存。");
    if (moved) aiming = false;
    render();
    return;
  }
  if (panel) {
    state.selectedPanel = state.selectedPanel === panel.id ? null : panel.id;
    state.message = `已选中隔音幕 ${panel.id}。用控制台箭头沿轨道推移。`;
    persist();
    render();
    return;
  }
  const dx = x - state.stage.player[0], dy = y - state.stage.player[1];
  if (Math.abs(dx) + Math.abs(dy) === 1) {
    act(() => move(state,dx,dy));
  } else if (dx === 0 && dy === 0 && onBench()) {
    act(() => assemble(state), "尚未集齐按序的三件组件，不能合装。");
  }
}

function renderPatrols() {
  $("patrol-list").innerHTML = state.stage.guards.map((guard) => {
    const direction = guardDirection(guard);
    const next = guard.route[(guard.step + 1) % guard.route.length];
    const visible = sees(state,guard,state.stage.player);
    return `<div class="patrol-entry"><span class="patrol-icon" aria-hidden="true">${direction}</span><div class="patrol-copy"><strong>巡逻 ${pad(guard.id)} · ${visible ? "当前照明" : "路径已公开"}</strong><small>下一格 X${pad(next[0]+1)} / Y${pad(next[1]+1)}</small></div><span class="patrol-state">${visible ? "危险" : "前进"}</span></div>`;
  }).join("");
}

function renderPanels() {
  const current = state.stage.panelPositions;
  $("panel-list").innerHTML = state.stage.panels.map((panel) => {
    const pos = current[panel.id];
    const coordinate = panel.axis === "x" ? pos[0] : pos[1];
    const negative = panel.axis === "x" ? "←" : "↑";
    const positive = panel.axis === "x" ? "→" : "↓";
    const distance = state.upgrades.includes("ratchet") ? 2 : 1;
    const selected = state.selectedPanel === panel.id;
    return `<div class="panel-entry ${selected ? "selected" : ""}"><button class="panel-select" data-select-panel="${panel.id}" aria-pressed="${selected}">隔音幕 ${panel.id} · ${pad(pos[0]+1)}/${pad(pos[1]+1)}</button><button id="panel-${panel.id}-negative" class="panel-step" data-slide="${panel.id}" data-step="-1" aria-label="隔音幕 ${panel.id} 向${negative === "←" ? "左" : "上"}推${distance}格">${negative}</button><button id="panel-${panel.id}-positive" class="panel-step" data-slide="${panel.id}" data-step="1" aria-label="隔音幕 ${panel.id} 向${positive === "→" ? "右" : "下"}推${distance}格">${positive}</button></div>`;
  }).join("");
  for (const button of $("panel-list").querySelectorAll("[data-select-panel]")) {
    button.addEventListener("click", () => {
      state.selectedPanel = state.selectedPanel === button.dataset.selectPanel ? null : button.dataset.selectPanel;
      state.message = `已${state.selectedPanel ? "选中" : "取消选中"}隔音幕 ${button.dataset.selectPanel}。`;
      persist(); render();
    });
  }
  for (const button of $("panel-list").querySelectorAll("[data-slide]")) {
    button.addEventListener("click", () => act(() => slide(state,button.dataset.slide,Number(button.dataset.step)),"隔音幕到达轨道止点或被其他幕阻挡。"));
  }
}

function renderOverlay() {
  const overlay = $("overlay");
  const content = $("overlay-content");
  if (state.phase === "live") { overlay.hidden = true; content.innerHTML = ""; return; }
  overlay.hidden = false;
  if (state.phase === "ready") {
    content.innerHTML = `<p class="eyebrow">静默渗透 / 16 维固定抽样</p><h2>先画出这班的安全线。</h2><p>四层工坊不断扩建。巡逻路径每一拍都会变化，但下一格和扫描方向始终公开。收集三件组件，装配核心样件，再带着它撤离。</p><div class="overlay-actions"><button id="start-now" class="primary-button">进入工坊 <span aria-hidden="true">↗</span></button><button class="secondary-button" data-show-rules>查看规则</button></div>`;
    content.querySelector("#start-now").addEventListener("click", () => act(() => start(state)));
    content.querySelector("[data-show-rules]").addEventListener("click", () => { $("rules").open = true; $("rules").scrollIntoView({behavior:"smooth",block:"start"}); });
  } else if (state.phase === "paused") {
    content.innerHTML = `<p class="eyebrow">演算暂挂</p><h2>巡逻停在当前拍。</h2><p>位置、隔音幕和命令数都已保存。继续后回到同一班次。</p><div class="overlay-actions"><button id="resume-now" class="primary-button">继续执行</button></div>`;
    content.querySelector("#resume-now").addEventListener("click", () => act(() => pause(state)));
  } else if (state.phase === "upgrade") {
    content.innerHTML = `<p class="eyebrow">第 ${pad(state.stageIndex+1)} 层完成</p><h2>选一件工装，进入下一层。</h2><p>全厂热度冷却 2 格。三种改装分别补强样件、扩充声标或加快隔音幕重排。</p><div class="upgrade-grid">${upgrades.filter((item) => !state.upgrades.includes(item.id)).map((item) => `<button class="upgrade-option" data-upgrade="${item.id}"><i>${item.glyph}</i><strong>${item.title}</strong><small>${item.text}</small></button>`).join("")}</div>`;
    for (const button of content.querySelectorAll("[data-upgrade]")) button.addEventListener("click", () => act(() => chooseUpgrade(state,button.dataset.upgrade)));
  } else {
    const won = state.phase === "won";
    content.innerHTML = `<p class="result-tag">${won ? "SEAL COMPLETE / 04" : "SECURITY LOCKDOWN"}</p><h2>${won ? "核心样件已带离主炉。" : "这条路线被巡逻封死。"}</h2><p>${state.message}<br>完整度 ${state.cargo} / ${state.cargoMax}　·　热度 ${state.alert} / ${state.alertLimit}　·　记录 ${String(state.score).padStart(4,"0")}</p><div class="overlay-actions"><button id="retry-now" class="primary-button">重开封存任务</button></div>`;
    content.querySelector("#retry-now").addEventListener("click", reset);
  }
}

function render() {
  const stage = state.stage;
  const completion = state.phase === "upgrade" || state.phase === "won" ? 1 : 0;
  $("campaign-steps").innerHTML = STAGES.map((item,index) => `<i class="${index < state.stageIndex + completion ? "done" : index === state.stageIndex ? "active" : ""}"></i>`).join("");
  $("campaign-count").textContent = `${pad(Math.min(state.stageIndex + 1,4))} / 04`;
  $("sector-label").textContent = `工段 ${pad(state.stageIndex+1)}`;
  $("sector-name").textContent = stage.name;
  $("shift-number").textContent = pad(state.shift);
  $("action-number").textContent = `命令 ${state.actions} / 3`;
  $("grid-readout").textContent = `${pad(stage.width)} × ${pad(stage.height)}`;
  $("field-coordinate").textContent = `X${pad(stage.player[0]+1)} · Y${pad(stage.player[1]+1)}`;
  $("message").textContent = aiming ? "选择声标落点；最近巡逻会暂停一拍并转向。" : state.message;
  $("phase-chip").textContent = ({ready:"待命",live:"执行中",paused:"已暂停",upgrade:"交班改装",won:"任务完成",lost:"封锁失败"})[state.phase];
  $("cargo-readout").textContent = `${state.cargo} / ${state.cargoMax}`;
  $("cargo-meter").innerHTML = Array.from({length:state.cargoMax},(_,i) => `<i class="${i < state.cargo ? "active" : ""}"></i>`).join("");
  $("alert-readout").textContent = `${state.alert} / ${state.alertLimit}`;
  $("alert-meter").innerHTML = Array.from({length:state.alertLimit},(_,i) => `<i class="${i < state.alert ? `active ${state.alert >= state.alertLimit-1 ? "danger" : ""}` : ""}"></i>`).join("");
  $("beacon-count").textContent = pad(state.beacons);
  $("score").textContent = String(state.score).padStart(4,"0");
  $("recipe-list").innerHTML = ["陶瓷簧片","相位线圈","黑箱核心"].map((name,index) => `<li data-number="0${index+1}" class="${index < stage.partsFound ? "done" : index === stage.partsFound ? "next" : ""}"><span>${name}</span></li>`).join("");
  $("assembly-state").textContent = stage.assembled ? "样件已合装，撤离门已解锁。" : stage.partsFound === 3 ? (onBench() ? "组件齐备，可在此处合装。" : `组件齐备 · 前往工位 X${pad(stage.bench[0]+1)} / Y${pad(stage.bench[1]+1)}。`) : `已收录 ${stage.partsFound} / 3 · 下一件 ${pad(stage.partsFound+1)}。`;
  $("assembly-state").classList.toggle("ready",stage.partsFound === 3);
  $("command-left").textContent = state.phase === "live" ? `${3-state.actions} 可用` : "等待执行";
  $("pause").disabled = !["live","paused"].includes(state.phase);
  $("pause").setAttribute("aria-pressed",String(state.phase === "paused"));
  $("pause").textContent = state.phase === "paused" ? "▶" : "Ⅱ";
  $("end-shift").disabled = state.phase !== "live" || state.actions === 0;
  $("assemble").disabled = state.phase !== "live" || stage.partsFound !== 3 || stage.assembled || !onBench();
  $("hide").disabled = state.phase !== "live" || !onShadow();
  $("lure").disabled = state.phase !== "live" || state.beacons === 0;
  $("lure").classList.toggle("aiming",aiming);
  $("aim-hint").hidden = !aiming;
  for (const id of ["up","down","left","right"]) $("move-"+id).disabled = state.phase !== "live";
  renderField(); renderPatrols(); renderPanels(); renderOverlay();
  $("log-list").innerHTML = state.log.map((line) => `<li>${escapeHTML(line)}</li>`).join("");
}

function escapeHTML(value) { return String(value).replace(/[&<>"']/g,(c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]); }
function reset() { state = create(); aiming = false; persist(); render(); }
function togglePause() { aiming = false; act(() => pause(state),"当前阶段不能暂停。"); }

$("move-up").addEventListener("click",() => act(() => move(state,0,-1)));
$("move-down").addEventListener("click",() => act(() => move(state,0,1)));
$("move-left").addEventListener("click",() => act(() => move(state,-1,0)));
$("move-right").addEventListener("click",() => act(() => move(state,1,0)));
$("assemble").addEventListener("click",() => act(() => assemble(state),"先按顺序收齐三件，并站在装配工位上。"));
$("hide").addEventListener("click",() => act(() => hide(state),"只有处于遮光凹位才能躲藏。"));
$("lure").addEventListener("click",() => { if (state.phase === "live" && state.beacons > 0) { aiming = !aiming; state.message = aiming ? "选择声标落点；最近巡逻会暂停一拍并转向。" : "取消投声标。"; persist(); render(); } });
$("end-shift").addEventListener("click",() => { aiming = false; act(() => endShift(state),"先下达一条命令，再结束本班。"); });
$("pause").addEventListener("click",togglePause);
$("restart").addEventListener("click",reset);
document.addEventListener("keydown",(event) => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const target = event.target;
  if (target instanceof HTMLElement && (target.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(target.tagName))) return;
  const key = event.key.toLowerCase();
  const actions = {arrowup:[0,-1],w:[0,-1],arrowdown:[0,1],s:[0,1],arrowleft:[-1,0],a:[-1,0],arrowright:[1,0],d:[1,0]};
  if (actions[key]) { event.preventDefault(); act(() => move(state,...actions[key])); }
  else if (key === "e") { event.preventDefault(); act(() => assemble(state),"先按顺序收齐三件，并站在装配工位上。"); }
  else if (key === "q") { event.preventDefault(); act(() => hide(state),"只有处于遮光凹位才能躲藏。"); }
  else if (key === "f") { event.preventDefault(); $("lure").click(); }
  else if (key === "enter") { event.preventDefault(); act(() => endShift(state),"先下达一条命令，再结束本班。"); }
  else if (key === "p" || key === "escape") { event.preventDefault(); togglePause(); }
  else if (key === "r" && ["won","lost"].includes(state.phase)) reset();
});
document.addEventListener("visibilitychange",() => { if (document.hidden && state.phase === "live") togglePause(); });
window.addEventListener("pagehide",persist);
render();
