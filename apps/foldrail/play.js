import { sound } from "../sound.js";
import {
  CAMPAIGN,
  canBrace,
  canMove,
  canSlash,
  createRun,
  move,
  nextChapter,
  progress,
  reachableGaps,
  rotateSwitch,
  saveCampaign,
  shoot,
  slash,
  startRun,
  targetInRange,
  brace,
} from "./game.js";
import { createView } from "./scene.js";

const $ = (id) => document.getElementById(id);
const canvas = $("world");
const fallback = $("fallback");
const storageKey = "gil-foldrail-campaign-v1";
const view = createView(canvas, fallback);
let profile = { unlocked: 0, run: null };
try {
  const saved = JSON.parse(localStorage.getItem(storageKey) || "null");
  if (saved && Number.isInteger(saved.unlocked)) profile = { ...profile, ...saved };
} catch {}
let run = profile.run && CAMPAIGN[profile.run.chapter] && Number.isInteger(profile.run.turn)
  ? profile.run
  : createRun(Math.min(profile.unlocked, CAMPAIGN.length - 1));
if (run.status === "playing" && document.visibilityState === "hidden") run.status = "paused";
let selectedTarget = run.enemies?.[0]?.id ?? null;
let lastSoundState = { turn: run.turn, kills: run.kills, core: run.core, hull: run.player.hull, status: run.status };

function persist() {
  const next = saveCampaign(run);
  profile = { ...next, unlocked: Math.max(profile.unlocked, next.unlocked) };
  try { localStorage.setItem(storageKey, JSON.stringify(profile)); } catch {}
}

function nearestTarget() {
  const valid = run.enemies.filter((enemy) => targetInRange(run, enemy));
  if (valid.some((enemy) => enemy.id === selectedTarget)) return selectedTarget;
  selectedTarget = valid[0]?.id ?? run.enemies[0]?.id ?? null;
  return selectedTarget;
}

function renderTargets() {
  const list = $("target-list");
  if (!run.enemies.length) {
    list.innerHTML = '<p class="empty-copy">当前没有可见敌机。下一批来袭会提前显示 ETA。</p>';
    return;
  }
  const activeTarget = nearestTarget();
  list.replaceChildren(...run.enemies.map((enemy) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "target-card";
    button.dataset.target = enemy.id;
    button.setAttribute("aria-pressed", String(enemy.id === activeTarget));
    const mark = document.createElement("span");
    mark.className = "target-mark";
    mark.textContent = enemy.type === "shield" ? "盾" : enemy.phase === "incoming" ? "来" : "机";
    const copy = document.createElement("span");
    const title = document.createElement("strong");
    title.textContent = enemy.name;
    const hint = document.createElement("small");
    hint.textContent = enemy.phase === "incoming"
      ? `道岔 ${enemy.gate + 1} · ETA ${enemy.eta}`
      : `外圈轨位 ${enemy.pos + 1} · ${enemy.stun ? "被钉停" : "沿线推进"}`;
    copy.append(title, hint);
    const hp = document.createElement("span");
    hp.className = "hp";
    hp.textContent = `${enemy.hp}/${enemy.maxHp}`;
    button.append(mark, copy, hp);
    return button;
  }));
}

function renderSwitches() {
  const list = $("switch-list");
  const switches = CAMPAIGN[run.chapter].switches;
  list.replaceChildren(...switches.map((edge) => {
    const closed = !run.gaps.includes(edge);
    const reachable = !closed && reachableGaps(run).includes(edge);
    const button = document.createElement("button");
    button.type = "button";
    button.className = `switch-card${closed ? " closed" : ""}${reachable ? " ready" : ""}`;
    button.dataset.gate = String(edge);
    button.disabled = closed || run.status !== "playing";
    const copy = document.createElement("span");
    const title = document.createElement("strong");
    title.textContent = `${edge + 1} 号道岔`;
    const hint = document.createElement("small");
    hint.textContent = closed ? "外环已接通" : reachable ? "可旋转接轨" : "驶到缺口端点";
    copy.append(title, hint);
    const status = document.createElement("span");
    status.className = "switch-state";
    status.textContent = closed ? "闭合" : "进炉线";
    button.append(copy, status);
    return button;
  }));
}

function overlayText() {
  const title = $("overlay-title");
  const copy = $("overlay-copy");
  const action = $("start");
  const visible = run.status !== "playing";
  $("overlay").hidden = !visible;
  if (!visible) return;
  if (run.status === "ready") {
    title.textContent = "封住炉芯进线";
    copy.textContent = `先看 ${run.gaps.length} 条红色断轨和来袭 ETA。修复道岔会封闭进炉线，把敌机导到外圈；每次有效动作后敌人都会推进。`;
    action.textContent = "启动检修车　▶";
  } else if (run.status === "paused") {
    title.textContent = "本班暂停";
    copy.textContent = "战场状态已冻结。准备好后继续当前线路。";
    action.textContent = "继续巡线　▶";
  } else if (run.status === "chapter-clear") {
    title.textContent = "外环守住了";
    copy.textContent = `第 ${run.chapter + 1} 章完成：斩杀 ${run.kills}/${run.quota}，货心 ${run.core}/${run.maxCore}。下一班会增加轨位和敌群。`;
    action.textContent = "接续下一班　▶";
  } else if (run.status === "won") {
    title.textContent = "熔芯平安返港";
    copy.textContent = `三章线路全闭合，累计斩杀 ${run.kills} 台机器。可以从第一班重走，比较修线顺序和弹药选择。`;
    action.textContent = "重新巡线　↻";
  } else {
    title.textContent = "返程中断";
    copy.textContent = `${run.event} 可以重开本章，重新安排修线、绕后和射击顺序。`;
    action.textContent = "重试本章　↻";
  }
}

function renderUi() {
  const setup = CAMPAIGN[run.chapter];
  const statusName = {
    ready: "待开班", playing: "线路推进", paused: "已暂停", "chapter-clear": "本班完成", won: "战役完成", lost: "返程中断",
  }[run.status];
  const p = progress(run);
  $("status").textContent = statusName;
  $("status").parentElement.dataset.live = String(run.status === "playing");
  $("status").parentElement.dataset.danger = String(run.status === "playing" && run.core <= 1);
  $("turn").textContent = String(run.turn);
  $("ammo").textContent = `${run.ammo} / ${run.maxAmmo}`;
  $("chapter-label").textContent = `${setup.title} · ${run.chapter + 1} / ${CAMPAIGN.length}`;
  $("chapter-kicker").textContent = `NIGHT SHIFT / 0${run.chapter + 1}`;
  $("circuit").textContent = `${p.switchesClosed} / ${p.switchesTotal}`;
  $("quota").textContent = `${run.kills} / ${run.quota}`;
  $("core").textContent = `${run.core} / ${run.maxCore}`;
  $("hull").textContent = `${run.player.hull} / ${run.player.maxHull}`;
  $("position").textContent = `轨位 ${run.player.pos + 1} / ${run.stations}`;
  $("event").textContent = run.event;
  const incoming = run.enemies.filter((enemy) => enemy.phase === "incoming").sort((a, b) => a.eta - b.eta)[0];
  $("threat-readout").textContent = incoming
    ? `道岔 ${incoming.gate + 1} 号 · 炉芯 ETA ${incoming.eta}`
    : run.gaps.length ? "当前无逼近目标 · 仍有断轨" : "外环闭合 · 完成一整圈返程";
  $("objective").textContent = run.gaps.length
    ? `修复 ${run.gaps.length} 处断轨 · 斩杀 ${Math.max(0, run.quota - run.kills)} 台 · 货心 ${run.core}/${run.maxCore}`
    : run.lapComplete
      ? `闭环已完成 · 还需斩杀 ${Math.max(0, run.quota - run.kills)} 台`
      : `全线接通 · 闭环巡线 ${p.lapVisited}/${run.stations} 站 · 斩杀 ${Math.max(0, run.quota - run.kills)} 台`;
  $("pause").disabled = !["playing", "paused"].includes(run.status);
  $("pause").textContent = run.status === "paused" ? "继续" : "暂停";
  $("pause").setAttribute("aria-pressed", String(run.status === "paused"));
  $("drive-back").disabled = !canMove(run, -1);
  $("drive-forward").disabled = !canMove(run, 1);
  $("slash").disabled = !canSlash(run);
  const validTarget = run.enemies.find((enemy) => enemy.id === nearestTarget() && targetInRange(run, enemy));
  $("fire").disabled = run.status !== "playing" || run.ammo <= 0 || !validTarget;
  $("brace").disabled = !canBrace(run);
  renderTargets();
  renderSwitches();
  overlayText();
}

function doAction(callback, soundName = "select") {
  if (run.status !== "playing") return false;
  const old = { kills: run.kills, core: run.core, hull: run.player.hull, turn: run.turn };
  const changed = callback();
  if (!changed) return false;
  if (run.kills > old.kills) sound("kill");
  else if (run.core < old.core || run.player.hull < old.hull) sound("hurt");
  else sound(soundName);
  lastSoundState = { turn: run.turn, kills: run.kills, core: run.core, hull: run.player.hull, status: run.status };
  persist();
  renderUi();
  return true;
}

function actDrive(direction) {
  doAction(() => move(run, direction), "select");
}
function actSwitch(edge) {
  doAction(() => rotateSwitch(run, edge), "hit");
}
function actSlash() {
  doAction(() => slash(run), "slash");
}
function actFire() {
  const target = nearestTarget();
  if (target) doAction(() => shoot(run, target), "shot");
}
function actBrace() {
  doAction(() => brace(run), "parry");
}

function togglePause() {
  if (run.status === "playing") run.status = "paused";
  else if (run.status === "paused") run.status = "playing";
  else return;
  persist();
  renderUi();
}

function beginOrContinue() {
  if (run.status === "ready") startRun(run);
  else if (run.status === "paused") run.status = "playing";
  else if (run.status === "chapter-clear") {
    run = nextChapter(run);
    startRun(run);
  } else if (run.status === "lost") {
    run = createRun(run.chapter);
    startRun(run);
  } else if (run.status === "won") {
    run = createRun(0);
    startRun(run);
  }
  selectedTarget = run.enemies[0]?.id ?? null;
  sound("select");
  persist();
  renderUi();
}

function resetChapter() {
  run = createRun(run.chapter);
  selectedTarget = run.enemies[0]?.id ?? null;
  persist();
  renderUi();
}

$("start").addEventListener("click", beginOrContinue);
$("reset").addEventListener("click", resetChapter);
$("pause").addEventListener("click", togglePause);
$("drive-back").addEventListener("click", () => actDrive(-1));
$("drive-forward").addEventListener("click", () => actDrive(1));
$("slash").addEventListener("click", actSlash);
$("fire").addEventListener("click", actFire);
$("brace").addEventListener("click", actBrace);
$("switch-list").addEventListener("click", (event) => {
  const button = event.target.closest("[data-gate]");
  if (button && !button.disabled) actSwitch(Number(button.dataset.gate));
});
$("target-list").addEventListener("click", (event) => {
  const button = event.target.closest("[data-target]");
  if (!button) return;
  selectedTarget = button.dataset.target;
  sound("lock");
  renderUi();
});
canvas.addEventListener("pointerdown", (event) => {
  const id = view.pick(event.clientX, event.clientY);
  if (!id) return;
  selectedTarget = id;
  sound("lock");
  renderUi();
});

document.addEventListener("keydown", (event) => {
  if (event.repeat) return;
  if (["INPUT", "TEXTAREA", "SELECT"].includes(event.target.tagName)) return;
  const key = event.key.toLowerCase();
  if (key === "p" || key === "escape") { event.preventDefault(); togglePause(); return; }
  if (key === "r" && ["lost", "won", "chapter-clear"].includes(run.status)) { event.preventDefault(); resetChapter(); return; }
  if (run.status !== "playing") return;
  if (key === "a" || key === "arrowleft") { event.preventDefault(); actDrive(-1); }
  else if (key === "d" || key === "arrowright") { event.preventDefault(); actDrive(1); }
  else if (key === "j" || key === " ") { event.preventDefault(); actSlash(); }
  else if (key === "f") { event.preventDefault(); actFire(); }
  else if (key === "g") { event.preventDefault(); actBrace(); }
  else if (key === "e" || key === "q") {
    event.preventDefault();
    const available = reachableGaps(run);
    if (available.length) actSwitch(available[0]);
  }
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden && run.status === "playing") {
    run.status = "paused";
    persist();
    renderUi();
  }
});
addEventListener("pagehide", persist);

function frame(now) {
  view.render(run, now);
  requestAnimationFrame(frame);
}

renderUi();
requestAnimationFrame(frame);
