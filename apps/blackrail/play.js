import "../fullscreen.js";
import { sound } from "../sound.js";
import { ACTION_ORDER, CHAPTERS, CREW, UPGRADES, activeCrew, act, chooseUpgrade, createRun, isSwitch, start } from "./game.js";
import { createRailScene } from "./scene.js";

const $ = (id) => document.getElementById(id);
const SAVE_KEY = "game-idea-lab.blackrail.campaign.v1";
const keys = new Set();
let run = createRun();
let paused = false;
let savedRun = null;
let lastMessage = "";
let scene;
let lastLane = 0;

try {
  const raw = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
  if (raw?.version === 1 && ["playing", "camp"].includes(raw.phase) && raw.chapter >= 0 && raw.chapter < CHAPTERS.length) savedRun = raw;
} catch {}

function persist() {
  if (["playing", "camp"].includes(run.phase)) {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(run)); } catch {}
  } else if (["won", "lost"].includes(run.phase)) {
    try { localStorage.removeItem(SAVE_KEY); } catch {}
  }
}

function playSound(message) {
  if (message === lastMessage) return;
  if (/越过|清除/.test(message)) sound("slash");
  else if (/炉盾/.test(message)) sound("select");
  else if (/冲击|停在前线|熄灭/.test(message)) sound("hurt");
  else if (/接入|捡到|抵达|推进/.test(message)) sound("rune");
  lastMessage = message;
}

function setRun(next, playEffect = true) {
  run = next;
  lastLane = run.engine?.lane ?? lastLane;
  scene?.setRun(run);
  if (playEffect) playSound(run.message);
  persist();
  render();
}

function action(actionId, options = {}) {
  if (paused || run.phase !== "playing") return;
  const before = run;
  const next = act(run, actionId, options);
  if (next !== before && next.message !== before.message) setRun(next);
}

function openCampaign() {
  paused = false;
  setRun(start(createRun()));
}

function resumeCampaign() {
  if (!savedRun) return;
  paused = false;
  setRun(savedRun);
  savedRun = null;
}

function resetCampaign(startNow = false) {
  try { localStorage.removeItem(SAVE_KEY); } catch {}
  savedRun = null;
  paused = false;
  setRun(startNow ? start(createRun()) : createRun(), false);
}

function chooseLane(lane) {
  if (activeCrew(run) !== "driver") {
    lastLane = lane;
    renderActions();
    return;
  }
  action("drive", { lane });
}

function clickNode(node, lane) {
  if (paused || run.phase !== "playing") return;
  const actor = activeCrew(run);
  if (actor === "driver") {
    const desiredLane = isSwitch(run) ? lane : run.engine.lane;
    if (node === run.engine.x + 1 || (desiredLane !== run.engine.lane && isSwitch(run))) chooseLane(desiredLane);
    return;
  }
  const unit = run.crew[actor];
  const enemy = run.enemies.find((item) => item.x === node && item.lane === lane);
  if (actor === "vanguard" && enemy && Math.abs(enemy.x - unit.x) === 1 && enemy.lane === unit.lane) {
    action("jump", { direction: Math.sign(enemy.x - unit.x) });
    return;
  }
  const dx = node - unit.x;
  const laneDelta = lane === unit.lane ? 0 : 1;
  if ((Math.abs(dx) === 1 && laneDelta === 0) || (dx === 0 && laneDelta === 1 && isSwitch(run, unit.x))) action("step", { dx, laneDelta });
}

function upgradeCards() {
  const box = $("upgrade-cards");
  box.replaceChildren();
  box.hidden = run.phase !== "camp";
  if (run.phase !== "camp") return;
  for (const item of UPGRADES) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "upgrade-card";
    button.dataset.upgrade = item.id;
    const mark = document.createElement("span");
    mark.textContent = item.mark;
    const name = document.createElement("strong");
    name.textContent = item.name;
    const copy = document.createElement("small");
    copy.textContent = item.copy;
    button.append(mark, name, copy);
    button.addEventListener("click", () => setRun(chooseUpgrade(run, item.id)));
    box.append(button);
  }
}

function renderOverlay() {
  const overlay = $("overlay");
  const shouldShow = paused || ["opening", "camp", "won", "lost"].includes(run.phase);
  overlay.hidden = !shouldShow;
  const opening = run.phase === "opening" && !paused;
  const camp = run.phase === "camp" && !paused;
  const ended = ["won", "lost"].includes(run.phase) && !paused;
  $("launch").hidden = !opening || Boolean(savedRun);
  $("launch").disabled = false;
  $("resume").hidden = !((opening && savedRun) || paused);
  $("again").hidden = !ended;
  $("upgrade-cards").hidden = !camp;
  if (paused) {
    $("overlay-kicker").textContent = "PAUSE / P";
    $("overlay-title").textContent = "前线暂停";
    $("overlay-copy").textContent = "敌影和列车都停在当前状态。继续后从当前行动者接着走。";
  } else if (opening) {
    $("overlay-kicker").textContent = "FOUR CHAPTERS / ONE CONVOY";
    $("overlay-title").textContent = savedRun ? "炉心仍在运转" : "列车尚未启程";
    $("overlay-copy").textContent = savedRun ? "从保存的章节、队伍位置与敌影状态继续远征。" : "先遣清线，守炉者准备防守，车长再推进。每个岔口都要在两条轨道之间选路。";
    $("launch").textContent = "装配完成 · 出发　→";
  } else if (camp) {
    $("overlay-kicker").textContent = `CHAPTER ${String(run.chapter + 1).padStart(2, "0")} / FIELD REPAIR`;
    $("overlay-title").textContent = run.chapter === CHAPTERS.length - 1 ? "终站已抵达" : "前线整备";
    $("overlay-copy").textContent = run.chapter === CHAPTERS.length - 1 ? "选最后一项改装，完成四章远征。" : "选一项改装，再按队伍顺序开进下一段工业前线。";
  } else if (run.phase === "won") {
    $("overlay-kicker").textContent = "THE LAST LINE / COMPLETE";
    $("overlay-title").textContent = "终站炉城已守住";
    $("overlay-copy").textContent = `四章战役完成。炉心完整度 ${run.core}/${run.maxCore}，回收合金 ${run.scrap}。下一次可选另一条岔路，试着保住更多乘客。`;
  } else if (run.phase === "lost") {
    $("overlay-kicker").textContent = "CONVOY LOST / RETRY";
    $("overlay-title").textContent = run.core <= 0 ? "炉心熄灭" : "蒸汽用尽";
    $("overlay-copy").textContent = `${run.message} 换一条黑白线路，或提前让澄补压。`;
  }
  upgradeCards();
}

function renderActions() {
  const actor = activeCrew(run);
  const live = run.phase === "playing" && !paused;
  const profile = CREW.find((person) => person.id === actor);
  $("operator-title").textContent = profile ? `${profile.name} · ${profile.role}` : run.phase === "camp" ? "章节整备" : "列车待命";
  $("operator-copy").textContent = actor === "vanguard" ? "步进到相邻轨道节点，或跳过同轨相邻敌影，将它清除并回收合金。"
    : actor === "guardian" ? "靠近机车架起炉盾；处在固定岔口时可使用一次备用风箱。"
      : actor === "driver" ? "推进一站。列车在固定岔口时，可选择驶入白轨或黑轨。"
        : "按规则顺序行动。每三条命令后，敌群靠近一格。";
  $("order-label").textContent = actor ? `${ACTION_ORDER.slice(run.actionIndex).map((id) => CREW.find((person) => person.id === id).name).join(" → ")}` : "岚 → 澄 → 律";
  for (const button of document.querySelectorAll("[data-action]")) {
    const kind = button.dataset.action;
    let enabled = live && kind === "hold";
    if (live && actor === "vanguard" && kind !== "hold") enabled = ["step", "jump"].includes(kind);
    if (live && actor === "guardian" && kind !== "hold") enabled = ["step", "guard", "stoke"].includes(kind);
    if (live && actor === "driver" && kind !== "hold") enabled = kind === "drive" && run.fuel > 0;
    button.disabled = !enabled;
    button.classList.toggle("active", live && ((actor === "vanguard" && kind === "jump") || (actor === "guardian" && kind === "guard") || (actor === "driver" && kind === "drive") || kind === "hold"));
  }
  $("lane-choice").hidden = !(live && actor === "driver" && isSwitch(run));
  for (const button of document.querySelectorAll("[data-lane]")) button.classList.toggle("selected", Number(button.dataset.lane) === (activeCrew(run) === "driver" ? run.engine.lane : lastLane));
  for (const id of ACTION_ORDER) $("crew-" + id).classList.toggle("active", actor === id);
  $("direction-controls").hidden = !live || actor === "driver";
}

function render() {
  const chapterData = CHAPTERS[run.chapter];
  const total = chapterData.length;
  $("arena").dataset.phase = paused ? "paused" : run.phase;
  $("arena").dataset.engineX = String(run.engine.x);
  $("arena").dataset.engineLane = String(run.engine.lane);
  $("chapter-label").innerHTML = `${String(run.chapter + 1).padStart(2, "0")} <i>/ 04</i>`;
  $("core-label").innerHTML = `${String(run.core).padStart(2, "0")} <i>/ ${String(run.maxCore).padStart(2, "0")}</i>`;
  $("fuel-label").textContent = String(run.fuel).padStart(2, "0");
  $("scrap-label").textContent = String(run.scrap).padStart(2, "0");
  $("chapter-title").textContent = chapterData.title;
  $("scene-status").textContent = `TWIN RAIL / CHAPTER ${String(run.chapter + 1).padStart(2, "0")}`;
  $("message").textContent = paused ? "暂停中 · 按 P 或点继续" : run.message;
  $("route-readout").textContent = `${run.engine.x} / ${total}`;
  $("enemy-readout").textContent = `${run.enemies.length} · ${run.enemies.filter((enemy) => enemy.x <= run.engine.x + 2).length} 近线`;
  $("shield-readout").textContent = String(run.shield);
  const nextSwitch = chapterData.switches.find((station) => station >= run.engine.x);
  $("switch-readout").textContent = nextSwitch === undefined ? "终站" : String(nextSwitch).padStart(2, "0");
  $("route-progress").style.width = `${Math.min(100, run.engine.x / total * 100)}%`;
  $("clue").textContent = chapterData.clue;
  $("event-log").querySelector("span").textContent = `第 ${String(run.round + 1).padStart(2, "0")} 轮 · ${activeCrew(run) ? CREW.find((item) => item.id === activeCrew(run)).name : "战役"}`;
  $("event-log").querySelector("b").textContent = run.message;
  $("pause").disabled = !["playing"].includes(run.phase) && !paused;
  $("pause").textContent = paused ? "继续" : "暂停";
  $("pause").setAttribute("aria-pressed", String(paused));
  renderActions();
  renderOverlay();
}

function togglePause() {
  if (run.phase !== "playing" && !paused) return;
  paused = !paused;
  scene?.setPaused(paused);
  render();
}

scene = createRailScene(run, clickNode);
$("launch").addEventListener("click", openCampaign);
$("resume").addEventListener("click", () => {
  if (paused) togglePause();
  else resumeCampaign();
});
$("again").addEventListener("click", () => resetCampaign(true));
$("reset").addEventListener("click", () => resetCampaign(false));
$("pause").addEventListener("click", togglePause);
for (const button of document.querySelectorAll("[data-action]")) {
  button.addEventListener("click", () => {
    const actionId = button.dataset.action;
    if (actionId === "step") action("step", { dx: 1 });
    else if (actionId === "jump") action("jump", { direction: 1 });
    else action(actionId);
  });
}
for (const button of document.querySelectorAll("[data-dir]")) {
  button.addEventListener("click", () => {
    const actor = activeCrew(run);
    const dir = button.dataset.dir;
    if (dir === "up") {
      if (actor === "driver") chooseLane(1 - run.engine.lane);
      else {
        const unit = run.crew[actor];
        action("step", { laneDelta: isSwitch(run, unit.x) ? 1 : 0, dx: 0 });
      }
    } else action("step", { dx: dir === "left" ? -1 : 1 });
  });
}
for (const button of document.querySelectorAll("[data-lane]")) button.addEventListener("click", () => chooseLane(Number(button.dataset.lane)));

window.addEventListener("keydown", (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(event.code)) event.preventDefault();
  if (event.code === "KeyP") { togglePause(); return; }
  if (event.code === "KeyR" && ["won", "lost"].includes(run.phase)) { resetCampaign(true); return; }
  if (paused || run.phase !== "playing") return;
  const actor = activeCrew(run);
  if (["ArrowLeft", "KeyA"].includes(event.code)) {
    if (actor === "driver") action("drive", { lane: run.engine.lane });
    else action("step", { dx: -1 });
  } else if (["ArrowRight", "KeyD"].includes(event.code)) {
    if (actor === "driver") action("drive", { lane: run.engine.lane });
    else action("step", { dx: 1 });
  } else if (["ArrowUp", "KeyW"].includes(event.code)) {
    if (actor === "driver") chooseLane(1 - run.engine.lane);
    else {
      const unit = run.crew[actor];
      action("step", { dx: 0, laneDelta: isSwitch(run, unit.x) ? 1 : 0 });
    }
  } else if (["KeyJ", "Space"].includes(event.code)) action("jump", { direction: 1 });
  else if (event.code === "KeyQ") action("guard");
  else if (event.code === "KeyE") action("stoke");
  else if (event.code === "Enter") action("drive", { lane: lastLane });
});
window.addEventListener("blur", () => { keys.clear(); if (run.phase === "playing" && !paused) togglePause(); });
document.addEventListener("visibilitychange", () => { keys.clear(); if (document.hidden && run.phase === "playing" && !paused) togglePause(); });

render();
$("launch").disabled = false;
