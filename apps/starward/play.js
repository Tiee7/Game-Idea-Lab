import {
  beatLength,
  beatOffset,
  chapters,
  choose,
  create,
  perfectWindow,
  partnerStepReady,
  pause,
  pulse,
  reset,
  runes,
  safeLoad,
  start,
  step,
  stepPartner,
  tetherActive,
  width,
} from "./game.js";
import { boot } from "./scene.js";
import { sound } from "../sound.js";

const $ = (id) => document.getElementById(id);
const STORAGE = "game-idea-lab.starward.v1";
const canvas = $("world");
const keys = new Set();
const saved = safeLoad(localStorage.getItem(STORAGE));
let run = saved && ["live", "paused", "draft"].includes(saved.phase) ? saved : create();
let resumeAvailable = Boolean(saved && ["live", "paused", "draft"].includes(saved.phase));
if (run.phase === "live") run.phase = "paused";
let drag = null;
let ready = false;
let accumulator = 0;
let saveElapsed = 0;
let lastPhase = "";
let lastWave = 0;
let lastStatus = "";

const chapterFor = (wave) => Math.min(chapters.length, Math.ceil(wave / 2));

function save() {
  if (["won", "lost", "ready"].includes(run.phase)) {
    localStorage.removeItem(STORAGE);
    $("save-note").textContent = run.phase === "ready" ? "战役开始后会保存在当前浏览器。" : "本局已结算；重新部署会建立新的本机记录。";
    return;
  }
  localStorage.setItem(STORAGE, JSON.stringify(run));
  $("save-note").textContent = "本机记录已更新；刷新后可继续当前章节。";
}

function setStatus(message) {
  if (lastStatus !== message) {
    $("log").textContent = message;
    lastStatus = message;
  }
}

function updateOffers() {
  const list = $("offers");
  list.replaceChildren();
  for (const id of run.offers) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "offer";
    button.dataset.rune = id;
    const title = document.createElement("b");
    const copy = document.createElement("span");
    title.textContent = runes[id][0];
    copy.textContent = runes[id][1];
    button.append(title, copy);
    button.addEventListener("click", () => {
      if (!choose(run, id)) return;
      sound("rune");
      resumeAvailable = false;
      save();
      sync(true);
    });
    list.append(button);
  }
}

function sync(force = false) {
  const chapter = chapterFor(run.wave);
  const phase = run.phase;
  const phaseTitle = ({
    ready: "守庭者待命",
    live: "星庭交锋",
    paused: "行动已暂停",
    draft: "星印构筑",
    won: "星炉守住了",
    lost: "守庭线已断",
  })[phase];
  $("arena").dataset.phase = phase;
  $("arena").dataset.engine = "phaser";
  $("arena").dataset.wave = String(run.wave);
  $("arena").dataset.chapter = String(chapter);
  $("arena").dataset.core = String(run.core.hp);
  $("arena").dataset.shield = String(run.core.shield);
  $("arena").dataset.embers = String(run.embers);
  $("arena").dataset.enemies = String(run.enemies.length);
  $("arena").dataset.beat = String(Math.floor(run.elapsed / beatLength));
  $("arena").dataset.partner = String(run.partner.node);
  $("arena").dataset.quality = run.lastPulse?.quality || "none";
  $("arena").dataset.playerX = run.player.x.toFixed(1);
  $("arena").dataset.playerY = run.player.y.toFixed(1);
  $("arena").dataset.link = String(tetherActive(run));
  $("phase-status").textContent = phaseTitle;
  $("chapter-status").textContent = `${chapters[chapter - 1]} · ${String(run.wave).padStart(2, "0")} / 06`;
  $("core-label").textContent = `${String(run.core.hp).padStart(2, "0")} / ${String(run.core.maxHp).padStart(2, "0")}`;
  $("shield-label").textContent = `护幕 ◇${run.core.shield}`;
  $("ember-label").textContent = Array.from({ length: 3 }, (_, i) => i < run.embers ? "◆" : "◇").join(" ");
  $("discord-label").textContent = `裂印 ${Array.from({ length: 3 }, (_, i) => i < run.discord ? "■" : "□").join(" ")}`;
  $("kill-label").textContent = String(run.kills).padStart(2, "0");
  $("wave-label").textContent = `${String(run.wave).padStart(2, "0")} / 06`;
  $("thread-status").dataset.active = String(tetherActive(run));
  $("thread-label").textContent = tetherActive(run) ? "星线闭合 · 可截断来袭" : "星线断开 · 走近引星人";
  $("status-title").textContent = ({
    ready: "守住星炉的九点耐久",
    live: "看敌线，再选下一次金拍",
    paused: "波次、敌人和节拍已冻结",
    draft: "换庭前选择一枚新的星印",
    won: "星庭战役完成",
    lost: run.embers <= 0 ? "余烬额度已经耗尽" : "星炉耐久已经耗尽",
  })[phase];
  setStatus(run.notice);

  const veil = $("veil");
  const showVeil = ["ready", "paused", "won", "lost"].includes(phase);
  veil.hidden = !showVeil;
  $("draft").hidden = phase !== "draft";
  if (phase === "ready") {
    $("veil-kicker").textContent = "CAMPAIGN 060 · THE THREAD REMEMBERS";
    $("veil-title").textContent = resumeAvailable ? "继续未完成的星庭" : "星线尚未闭合";
    $("veil-copy").textContent = resumeAvailable
      ? `记录停在${chapters[chapter - 1]}第 ${run.wave} 段。星炉 ${run.core.hp}/${run.core.maxHp}，余烬 ${run.embers}/3；可以从这一刻继续。`
      : "你负责移动守庭者并统筹引星人的阵位。金拍时共鸣，细线穿过敌影便能将其击退；三次连续错拍会耗掉一枚余烬。";
    $("launch").textContent = resumeAvailable ? "继续战役" : "进入残冠庭";
    $("launch").disabled = !ready;
  } else if (phase === "paused") {
    $("veil-kicker").textContent = "CAMPAIGN PAUSED · THREAD HELD";
    $("veil-title").textContent = "暂停中的守庭战役";
    $("veil-copy").textContent = `第 ${run.wave} 段和当前敌阵已保存在本机。继续后，金拍会从原来的位置接着走。`;
    $("launch").textContent = "继续交锋";
    $("launch").disabled = !ready;
  } else if (phase === "won" || phase === "lost") {
    $("veil-kicker").textContent = phase === "won" ? "THE THREAD REMEMBERS · CAMPAIGN CLEAR" : "THE THREAD REMEMBERS · SIGNAL LOST";
    $("veil-title").textContent = phase === "won" ? "深星圣所重新亮起" : "守庭行动结束";
    $("veil-copy").textContent = `${run.notice} 余烬 ${run.embers}/3 · 星炉 ${run.core.hp}/${run.core.maxHp} · 共击破 ${run.kills} 个敌影。`;
    $("launch").textContent = "再走一趟";
    $("launch").disabled = !ready;
  }
  if (phase === "draft") {
    const nextChapter = chapterFor(Math.min(run.wave + 1, 6));
    $("draft-kicker").textContent = `CHAPTER ${String(nextChapter).padStart(2, "0")} · ${chapters[nextChapter - 1]}`;
    $("draft-title").textContent = `第 ${run.wave} 段完成 · 选择一枚星印`;
    $("draft-copy").textContent = "星印只在这一趟战役中生效；选择会改变后续节拍窗口、连线覆盖或星炉容错。";
    if (force || lastPhase !== phase || run.wave !== lastWave) updateOffers();
  }
  $("pause").disabled = !["live", "paused"].includes(phase);
  $("pause").textContent = phase === "paused" ? "继续　P" : "暂停　P";
  const active = phase === "live";
  $("pulse").disabled = !active;
  $("ring-prev").disabled = !active || !partnerStepReady(run);
  $("ring-next").disabled = !active || !partnerStepReady(run);
  $("pulse-button-hint").textContent = active ? "金拍按下 · Space" : "战斗时可触发";
  if (phase !== lastPhase || run.wave !== lastWave || force) {
    const list = $("build-list");
    list.replaceChildren();
    if (!run.build.length) {
      const empty = document.createElement("span");
      empty.textContent = "尚未选取";
      list.append(empty);
    } else for (const id of run.build) {
      const item = document.createElement("span");
      item.textContent = runes[id][0];
      list.append(item);
    }
  }
  lastPhase = phase;
  lastWave = run.wave;
  if (["ready", "live", "paused", "draft"].includes(phase)) save();
  else localStorage.removeItem(STORAGE);
}

function direction() {
  const down = (...codes) => codes.some((code) => keys.has(code));
  if (drag) {
    const dx = drag.x - drag.originX;
    const dy = drag.y - drag.originY;
    const length = Math.hypot(dx, dy);
    return length < 10 ? [0, 0] : [dx / Math.max(length, 26), dy / Math.max(length, 26)];
  }
  return [
    Number(down("KeyD", "ArrowRight")) - Number(down("KeyA", "ArrowLeft")),
    Number(down("KeyS", "ArrowDown")) - Number(down("KeyW", "ArrowUp")),
  ];
}

function hitPulse() {
  if (run.phase !== "live") return;
  const result = pulse(run);
  if (!result.ok) {
    if (result.quality === "repeat") setStatus("这一拍已经共鸣；等下一个金拍再出手。");
    return;
  }
  sound(result.quality === "perfect" ? "rune" : result.quality === "good" ? "cast" : "hurt");
  if (run.phase !== lastPhase) sync(true);
  else sync();
}

function movePartner(direction) {
  if (!stepPartner(run, direction)) {
    setStatus("引星人这拍已经走过一步；等下一拍再调阵位。");
    return;
  }
  sound("select");
  sync();
}

function togglePause() {
  if (run.phase === "ready" && ready) {
    if (resumeAvailable) {
      run.phase = "live";
      resumeAvailable = false;
      run.notice = "接续上次停下的阵位。";
    } else start(run);
    sync(true);
    return;
  }
  if (run.phase === "won" || run.phase === "lost") {
    localStorage.removeItem(STORAGE);
    run = reset();
    resumeAvailable = false;
    sync(true);
    return;
  }
  if (!pause(run)) return;
  if (run.phase === "paused") {
    keys.clear();
    drag = null;
  }
  sync(true);
}

$("launch").addEventListener("click", togglePause);
$("pause").addEventListener("click", togglePause);
$("restart").addEventListener("click", () => {
  run = reset();
  resumeAvailable = false;
  keys.clear();
  drag = null;
  accumulator = 0;
  sync(true);
});
$("pulse").addEventListener("click", hitPulse);
$("ring-prev").addEventListener("click", () => movePartner(-1));
$("ring-next").addEventListener("click", () => movePartner(1));

window.addEventListener("keydown", (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const code = event.code;
  if (code === "KeyP" && !event.repeat) {
    togglePause();
    event.preventDefault();
    return;
  }
  if (code === "KeyR" && !event.repeat && !["INPUT", "TEXTAREA"].includes(event.target.tagName)) {
    $("restart").click();
    event.preventDefault();
    return;
  }
  if (run.phase !== "live") return;
  if (/^(KeyW|KeyA|KeyS|KeyD|ArrowUp|ArrowDown|ArrowLeft|ArrowRight)$/.test(code)) event.preventDefault();
  if ((code === "Space" || code === "Numpad0") && !event.repeat) {
    hitPulse();
    event.preventDefault();
    return;
  }
  if (code === "KeyQ" && !event.repeat) {
    movePartner(-1);
    event.preventDefault();
    return;
  }
  if (code === "KeyE" && !event.repeat) {
    movePartner(1);
    event.preventDefault();
    return;
  }
  keys.add(code);
});
window.addEventListener("keyup", (event) => keys.delete(event.code));
window.addEventListener("blur", () => {
  if (run.phase === "live") togglePause();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && run.phase === "live") togglePause();
});

canvas.addEventListener("pointerdown", (event) => {
  if (run.phase !== "live" || drag || event.button !== 0) return;
  canvas.setPointerCapture(event.pointerId);
  drag = { id: event.pointerId, originX: event.clientX, originY: event.clientY, x: event.clientX, y: event.clientY };
});
canvas.addEventListener("pointermove", (event) => {
  if (drag?.id !== event.pointerId) return;
  drag.x = event.clientX;
  drag.y = event.clientY;
  const dx = drag.x - drag.originX;
  const dy = drag.y - drag.originY;
  const length = Math.hypot(dx, dy);
  if (length > 70) {
    drag.originX = drag.x - (dx / length) * 70;
    drag.originY = drag.y - (dy / length) * 70;
  }
});
function stopDrag(event) { if (drag?.id === event.pointerId) drag = null; }
canvas.addEventListener("pointerup", stopDrag);
canvas.addEventListener("pointercancel", stopDrag);
canvas.addEventListener("lostpointercapture", stopDrag);

function advance(milliseconds) {
  const seconds = Math.min(0.08, Math.max(0, milliseconds / 1000));
  if (run.phase === "live") {
    accumulator += seconds;
    const input = direction();
    while (accumulator >= 1 / 60) {
      step(run, { x: input[0], y: input[1] }, 1 / 60);
      accumulator -= 1 / 60;
    }
    saveElapsed += seconds;
    if (saveElapsed >= 0.65) {
      saveElapsed = 0;
      save();
    }
  }
  if (run.phase !== lastPhase || run.wave !== lastWave) sync(true);
  else {
    $("arena").dataset.enemies = String(run.enemies.length);
    $("arena").dataset.core = String(run.core.hp);
    $("arena").dataset.shield = String(run.core.shield);
    $("arena").dataset.embers = String(run.embers);
    $("arena").dataset.beat = String(Math.floor(run.elapsed / beatLength));
    $("arena").dataset.partner = String(run.partner.node);
    $("arena").dataset.quality = run.lastPulse?.quality || "none";
    $("arena").dataset.playerX = run.player.x.toFixed(1);
    $("arena").dataset.playerY = run.player.y.toFixed(1);
    $("thread-status").dataset.active = String(tetherActive(run));
    if (run.phase === "live") {
      $("ring-prev").disabled = !partnerStepReady(run);
      $("ring-next").disabled = !partnerStepReady(run);
      const offset = beatOffset(run);
      $("beat-hand").style.transform = `rotate(${Math.min(1, run.beatPhase / 1) * 300 - 150}deg)`;
      const recentQuality = run.lastPulse && run.elapsed - run.lastPulse.time < 0.24 ? run.lastPulse.quality : "none";
      $("beat-word").dataset.pulse = recentQuality;
      $("beat-word").textContent = recentQuality === "perfect" ? "正拍 · 金线起势" : recentQuality === "good" ? "稳拍 · 线脉回响" : recentQuality === "early" ? "偏早 · 裂印增加" : recentQuality === "late" ? "偏晚 · 裂印增加" : offset <= perfectWindow(run) ? "金拍 · 正中" : run.beatPhase < 0.5 ? "金拍将近" : "金拍回环";
      $("pulse-hint").textContent = `每 0.72 秒一次 · 正拍窗口 ±${perfectWindow(run).toFixed(3)} 秒`;
    }
  }
  return { run };
}

boot(canvas, {
  advance,
  rendered(state) {
    $("arena").dataset.paintedEnemies = String(state.enemies.length);
    $("arena").dataset.paintedPartner = String(state.partner.node);
    $("arena").dataset.paintedQuality = state.lastPulse?.quality || "none";
  },
  ready() {
    ready = true;
    if (resumeAvailable && run.phase === "live") run.phase = "paused";
    sync(true);
    $("launch").disabled = false;
    $("pulse").disabled = run.phase !== "live";
  },
  error(error) {
    setStatus("星庭画面初始化失败，请刷新后重试。");
    $("launch").textContent = "暂不可进入";
    $("save-note").textContent = String(error || "本地 Phaser 未能启动。");
  },
});
