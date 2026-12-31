import "../fullscreen.js";
import { sound } from "../sound.js";
import {
  SECTOR_COUNT, UNITS, canCommand, counter, createRun, distance, dodge, forge, guard, haul, jump,
  move, restart, retry, scan, selectSector, snapshot, start, switchPolarity, validateRun,
} from "./game.js";
import { createFoundryView } from "./scene.js";

const $ = (id) => document.getElementById(id);
const SAVE_KEY = "gil-dualphase-run-v1";
const BEST_KEY = "gil-dualphase-best-v1";
let run = loadRun() || createRun(115);
let paused = run.phase === "play";
let activeUnit = "captain";
let command = "move";
let selectedNode = "hub";
let feedback = run.message;
let view;

function readBest() {
  try {
    const value = Number(localStorage.getItem(BEST_KEY));
    return Number.isFinite(value) && value > 0 ? value : 0;
  } catch { return 0; }
}

function loadRun() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
    return validateRun(saved) ? saved : null;
  } catch { return null; }
}

function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(snapshot(run))); } catch { /* The current run remains playable. */ }
}

function unitLabel(unit) { return UNITS[unit]?.name || "领航员"; }

function targetsFor(unit = activeUnit, action = command) {
  if (run.phase !== "play" || paused) return [];
  if (action === "move" || action === "dodge") {
    return run.network.edges
      .filter((edge) => (edge.a === run.units[unit] || edge.b === run.units[unit]) && (edge.lock === null || edge.lock === run.polarity || edge.lock === "key" && run.keys > run.sector))
      .map((edge) => edge.a === run.units[unit] ? edge.b : edge.a)
      .filter((node) => !Object.entries(run.units).some(([id, at]) => id !== unit && at === node))
      .filter((node) => !(run.sentry.hp > 0 && run.sentry.node === node) && !(node === "boss" && run.boss.hp > 0));
  }
  if (action === "jump" && unit === "captain" && run.sentry.hp > 0) {
    const startAt = run.units.captain;
    const firstEdges = run.network.edges.filter((edge) => (edge.a === startAt || edge.b === startAt) && (edge.lock === null || edge.lock === run.polarity));
    return [...new Set(firstEdges.flatMap((first) => {
      const middle = first.a === startAt ? first.b : first.a;
      if (middle !== run.sentry.node) return [];
      return run.network.edges.filter((edge) => (edge.a === middle || edge.b === middle) && (edge.lock === null || edge.lock === run.polarity))
        .map((edge) => edge.a === middle ? edge.b : edge.a)
        .filter((node) => node !== startAt && !Object.values(run.units).includes(node));
    }))];
  }
  return [];
}

function soundFor(message) {
  if (/拆除|反制命中|区间稳定|供能/.test(message)) sound("rune");
  else if (/冲击|削弱|失守|中断/.test(message)) sound("hurt");
  else if (/纹码|线路|相位|读取/.test(message)) sound("select");
  else sound("hit");
}

function apply(next) {
  if (next === run) {
    feedback = "当前单位已行动、目标不可达，或指令条件未满足。先读线路和拍数，再换单位或路线。";
    render();
    return;
  }
  const old = run;
  run = next;
  feedback = run.message;
  if (old.message !== run.message) soundFor(run.message);
  if (run.phase === "won" && run.score > readBest()) {
    try { localStorage.setItem(BEST_KEY, String(run.score)); } catch { /* Optional local record. */ }
  }
  save();
  render();
}

function actionEnabled(unit, action) {
  return canCommand(run, unit, action) && !paused;
}

function chooseCommand(action) {
  if (run.phase !== "play" || paused || !actionEnabled(activeUnit, action)) return;
  if (["move", "jump", "dodge"].includes(action)) {
    command = action;
    feedback = action === "move" ? "目标已高亮。点选一条当前极性接通的相邻线路。" : action === "jump" ? "目标已高亮。点选巡检机后面的落点，领航员会越过并拆除它。" : "目标已高亮。点选相邻空站点；单位会在冲击落下前闪离。";
    render();
    return;
  }
  if (action === "switch") apply(switchPolarity(run));
  else if (action === "scan") apply(scan(run));
  else if (action === "haul") apply(haul(run));
  else if (action === "forge") apply(forge(run));
  else if (action === "guard") apply(guard(run));
  else if (action === "counter") apply(counter(run, activeUnit));
  command = "move";
  render();
}

function onNode(node) {
  selectedNode = node;
  if (command === "move") apply(move(run, activeUnit, node));
  else if (command === "jump") apply(jump(run, node));
  else if (command === "dodge") apply(dodge(run, activeUnit, node));
  else {
    const item = run.network.nodes[node];
    feedback = `${item.name} · ${item.type === "archive" && run.keys <= run.sector ? "封存中，需要更高等级相位钥匙" : item.type === "boss" ? `监工装甲 ${run.boss.hp}/${run.boss.maxHp} · 预告 ${run.boss.target === "hub" ? "炉心" : "相位中继"}` : `当前极性：${run.polarity === "white" ? "白相" : "黑相"}`}`;
    render();
  }
}

function renderSectorPicker() {
  const box = $("sector-picker");
  box.replaceChildren();
  if (run.phase !== "between") return;
  for (let sector = 0; sector < SECTOR_COUNT; sector++) {
    const open = run.cleared.includes(sector) || sector === run.sector + 1;
    const button = document.createElement("button");
    button.type = "button";
    button.disabled = !open;
    button.textContent = run.cleared.includes(sector) ? `回访 ${String(sector + 1).padStart(2, "0")}` : `扩建 ${String(sector + 1).padStart(2, "0")}`;
    button.setAttribute("aria-label", open ? button.textContent : `区间 ${sector + 1} 尚未开放`);
    button.addEventListener("click", () => { paused = false; command = "move"; apply(selectSector(run, sector)); });
    box.append(button);
  }
}

function render() {
  const inPlay = run.phase === "play" && !paused;
  const unit = run.units[activeUnit];
  const keysOpen = run.keys > run.sector;
  const targetNodes = targetsFor();
  $("phase-lamp").dataset.active = String(inPlay);
  $("phase-lamp").dataset.danger = String(run.core <= 1 || run.phase === "lost");
  $("status-label").textContent = paused ? "暂停" : run.phase === "play" ? "指令窗口" : run.phase === "between" ? "区间稳定" : run.phase === "won" ? "工网恢复" : run.phase === "lost" ? "供能中断" : "待命";
  $("sector-label").textContent = `区间 ${String(run.sector + 1).padStart(2, "0")} / ${SECTOR_COUNT}`;
  $("stage").dataset.phase = paused ? "paused" : run.phase;
  $("stage").dataset.polarity = run.polarity;
  $("current-unit").textContent = `${unitLabel(activeUnit)} · ${unit}`;
  $("actions-label").textContent = `${run.actions} / 2 指令`;
  $("core-label-value").textContent = String(run.core);
  $("shield-label").textContent = String(run.shield).padStart(2, "0");
  $("charge-label").textContent = String(run.charge).padStart(2, "0");
  $("boss-label").textContent = String(run.boss.hp).padStart(2, "0");
  $("round-label").textContent = `ROUND ${String(run.round).padStart(2, "0")}`;
  $("cleared-label").textContent = `${run.cleared.length} / ${SECTOR_COUNT}`;
  $("best-label").textContent = readBest() ? String(readBest()).padStart(4, "0") : "—";
  $("progress-fill").style.width = `${run.cleared.length / SECTOR_COUNT * 100}%`;
  $("polarity-label").textContent = run.polarity === "white" ? "白相在线" : "黑相在线";
  $("polarity-label").dataset.polarity = run.polarity;
  $("telemetry-copy").textContent = run.boss.hp <= 0 ? "监工已压制 · 检查站开放" : `预告目标：${run.boss.target === "hub" ? "炉心" : "相位中继"} · ${run.boss.windup} 拍后`;
  $("beat-track").querySelectorAll("i").forEach((beat, index) => beat.dataset.live = String(index < run.boss.windup));
  $("clue-label").textContent = run.clue;
  $("message").textContent = feedback || run.message;
  $("message").dataset.danger = String(run.core <= 1 || run.phase === "lost");
  $("action-help").textContent = command === "jump" ? "越子落点已高亮；必须跨过巡检机并落在空站点。" : command === "dodge" ? "闪避落点已高亮；只有最后一拍、单位正处于红色目标站点时可用。" : command === "move" ? "转移指令已选。点线路图上的高亮目标；未接通的线路不能通行。" : "地图点击可查看站点、纹码和预告攻击目标。";

  for (const button of document.querySelectorAll("[data-unit]")) {
    const id = button.dataset.unit;
    const used = run.acted.includes(id);
    button.classList.toggle("selected", activeUnit === id);
    button.dataset.used = String(used);
    button.disabled = !inPlay || used;
    button.querySelector("i").textContent = used ? "已行动" : activeUnit === id ? run.network.nodes[unit]?.name || "当前" : "待命";
  }
  for (const button of document.querySelectorAll("[data-action]")) {
    const id = button.dataset.action;
    button.classList.toggle("active", command === id);
    button.disabled = !inPlay || !actionEnabled(activeUnit, id);
  }

  const overlay = $("overlay");
  overlay.hidden = inPlay;
  $("start").hidden = run.phase !== "ready" || paused;
  $("continue").hidden = !(paused || run.phase === "play" && !inPlay);
  $("next-sector").hidden = run.phase !== "between" || run.sector === SECTOR_COUNT - 1;
  $("retry").hidden = run.phase !== "lost";
  if (paused) {
    $("overlay-kicker").textContent = "PAUSED / P";
    $("overlay-title").textContent = "指令暂停";
    $("overlay-copy").textContent = "敌方计时和两条指令都停在当前拍。继续后沿当前路线接着行动。";
    $("continue").textContent = "继续当前指令　→";
  } else if (run.phase === "between") {
    $("overlay-kicker").textContent = `SECTOR ${String(run.sector + 1).padStart(2, "0")} / CHECKPOINT`;
    $("overlay-title").textContent = "区间稳压完成";
    $("overlay-copy").textContent = "相位钥匙会打开旧区封存库。你可以回访并解读线路，也可以选择下一座扩建炉区。";
    $("next-sector").textContent = "继续扩建下一座炉区　→";
  } else if (run.phase === "won") {
    $("overlay-kicker").textContent = "NETWORK RESTORED / 115";
    $("overlay-title").textContent = "双相工网重新联通";
    $("overlay-copy").textContent = `恢复四座区间，得分 ${run.score}。最好纪录 ${Math.max(readBest(), run.score)}。重开后可以从不同支线先手，争取更少受损与更多回收。`;
    $("start").hidden = true;
    $("continue").hidden = true;
    $("retry").hidden = true;
    $("next-sector").hidden = true;
  } else if (run.phase === "lost") {
    $("overlay-kicker").textContent = "CORE POWER LOST / CHECKPOINT SAVED";
    $("overlay-title").textContent = "炉心供能中断";
    $("overlay-copy").textContent = "已恢复的区间、钥匙和封存库纪录保留。重试会恢复本区炉心与检查点，仍可换黑白路线和指令顺序。";
  } else if (run.phase === "ready") {
    $("overlay-kicker").textContent = "PHASEWORKS / 115";
    $("overlay-title").textContent = "供能网络失相";
    $("overlay-copy").textContent = "领航员越过一台巡检机后能清出新路。运料机可把熔芯送进铸造台，守炉机能替核心挡下冲击。每次指令都会让监工的预告推进一拍。";
  }
  $("sector-picker").hidden = run.phase !== "between";
  renderSectorPicker();
  $("pause").disabled = run.phase !== "play";
  $("pause").textContent = paused ? "继续" : "暂停";

  view?.update(run, activeUnit, command, targetNodes);
}

function togglePause() {
  if (run.phase !== "play") return;
  paused = !paused;
  save();
  render();
}

$("start").addEventListener("click", () => { paused = false; apply(start(run)); });
$("continue").addEventListener("click", () => { paused = false; render(); });
$("retry").addEventListener("click", () => { paused = false; apply(start(retry(run))); });
$("next-sector").addEventListener("click", () => { paused = false; apply(selectSector(run, run.sector + 1)); });
$("pause").addEventListener("click", togglePause);
$("reset").addEventListener("click", () => {
  paused = false;
  activeUnit = "captain";
  command = "move";
  apply(restart(run));
});
for (const button of document.querySelectorAll("[data-unit]")) {
  button.addEventListener("click", () => { activeUnit = button.dataset.unit; command = "move"; feedback = `${unitLabel(activeUnit)}就位。先看相位线路，再选转移或岗位指令。`; render(); });
}
for (const button of document.querySelectorAll("[data-action]")) {
  button.addEventListener("click", () => chooseCommand(button.dataset.action));
}

window.addEventListener("keydown", (event) => {
  if (event.target instanceof Element && event.target.closest("input,textarea,details")) return;
  const key = event.key.toLowerCase();
  if (key === "p") { event.preventDefault(); togglePause(); return; }
  if (key === "r") { event.preventDefault(); $("reset").click(); return; }
  if (run.phase === "ready" && key === "enter") { $("start").click(); return; }
  if (paused || run.phase !== "play") return;
  if (["1", "2", "3"].includes(key)) {
    activeUnit = ["captain", "hauler", "warden"][Number(key) - 1];
    command = "move";
    feedback = `${unitLabel(activeUnit)}已选。`;
    render();
    return;
  }
  const commands = { m: "move", j: "jump", d: "dodge", e: "switch", q: "scan", h: "haul", f: "forge", g: "guard", k: "counter" };
  if (commands[key]) {
    if (key === "e" && actionEnabled(activeUnit, "switch")) apply(switchPolarity(run));
    else if (key === "q" && actionEnabled(activeUnit, "scan")) apply(scan(run));
    else if (key === "h" && actionEnabled(activeUnit, "haul")) apply(haul(run));
    else if (key === "f" && actionEnabled(activeUnit, "forge")) apply(forge(run));
    else if (key === "g" && actionEnabled(activeUnit, "guard")) apply(guard(run));
    else if (key === "k" && actionEnabled(activeUnit, "counter")) apply(counter(run, activeUnit));
    else chooseCommand(commands[key]);
  }
});

view = createFoundryView("world", onNode);
render();
