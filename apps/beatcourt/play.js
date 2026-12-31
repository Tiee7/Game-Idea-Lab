import "../game-guide.js";
import { sound } from "../sound.js";
import {
  BEAT_MS, BOARD_SIZES, DIRECTIONS, INTENTS, MAX_FOCUS, createRun, nextBout, queueAction,
  resolveBeat, restart, snapshot, start, validateRun,
} from "./game.js";
import { createArenaView } from "./scene.js";

const $ = (id) => document.getElementById(id);
const SAVE_KEY = "gil-beatcourt-run-v1";
const BEST_KEY = "gil-beatcourt-best-v1";
let run = loadRun() || createRun();
let paused = run.phase === "play";
let armFlip = false;
let needFirstAction = false;
let beatStart = performance.now();
let view;

function loadRun() {
  try {
    const value = JSON.parse(localStorage.getItem(SAVE_KEY));
    return validateRun(value) ? value : null;
  } catch { return null; }
}

function readBest() {
  try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch { return 0; }
}

function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(snapshot(run))); } catch { /* Current play continues without storage. */ }
}

function best() {
  const value = readBest();
  if (run.phase === "won" && run.score > value) {
    try { localStorage.setItem(BEST_KEY, String(run.score)); } catch { /* Optional local record. */ }
    return run.score;
  }
  return value;
}

function healthDots(value, max) {
  return `${"● ".repeat(Math.max(0, value))}${"○ ".repeat(Math.max(0, max - value))}`.trim();
}

function phaseText() {
  if (paused) return "已暂停";
  if (run.phase === "ready") return "待开场";
  if (run.phase === "play") return run.pending ? "动作已锁定" : "读招窗口";
  if (run.phase === "between") return "本局结束";
  if (run.phase === "won") return "擂台胜者";
  return "本场落败";
}

function overlayCopy() {
  if (run.phase === "between") {
    const nextSize = BOARD_SIZES[run.round + 1];
    return {
      kicker: `BOUT ${run.round + 1} / CHECKPOINT`,
      title: run.wins > run.losses ? "先拔一城" : "比分咬住了",
      copy: `${run.message} 下一局擂台扩展为 ${nextSize}×${nextSize}；双方耐久和专注补满。`,
      primary: "进入扩展擂台　→",
    };
  }
  if (run.phase === "won") {
    return {
      kicker: "MATCH WON / TIDAL DUEL",
      title: "拍点归你",
      copy: `${run.result} 本地最高分 ${Math.max(best(), run.score)}。重开可以换路线挑战更高分。`,
      primary: "再战一场　↻",
    };
  }
  if (run.phase === "lost") {
    return {
      kicker: "MATCH LOST / TRY AGAIN",
      title: "浪头压过来了",
      copy: `${run.result} 失败原因：连续受击、站在危险格上，或错过了反击窗口。先看红区，再决定踏步还是架势。`,
      primary: "重新开场　↻",
    };
  }
  return {
    kicker: "TIDAL DUEL / 117",
    title: "拍界断浪",
    copy: "按下开始，进入一场最多三局的节拍格斗。红色区域公开显示对手下一招；踏出攻击区或正面架势后，对手会露出破绽。贴近时按反击，连续赢下两局即可获胜。",
    primary: "开始第一局　→",
  };
}

function renderOverlay() {
  const show = run.phase !== "play";
  $("overlay").hidden = !show;
  if (!show) return;
  const copy = overlayCopy();
  $("overlay-kicker").textContent = copy.kicker;
  $("overlay-title").textContent = copy.title;
  $("overlay-copy").textContent = copy.copy;
  $("start").hidden = run.phase !== "ready";
  $("continue").hidden = run.phase !== "between";
  $("restart-run").hidden = !["won", "lost"].includes(run.phase);
  $("continue").textContent = copy.primary;
  $("restart-run").textContent = copy.primary;
}

function render() {
  $("stage").dataset.phase = paused ? "paused" : run.phase;
  $("phase-label").textContent = phaseText();
  $("phase-lamp").classList.toggle("active", run.phase === "play" && !paused);
  $("round-label").textContent = `第 ${run.round + 1} 局 · ${run.size}×${run.size}`;
  $("sector-size").textContent = `${run.size} × ${run.size}`;
  $("intent-label").textContent = run.intent ? INTENTS[run.intent.type] : "等待对手";
  $("player-health").textContent = healthDots(run.player.hearts, run.player.maxHearts);
  $("player-health").setAttribute("aria-label", `断浪耐久 ${run.player.hearts}/${run.player.maxHearts}`);
  $("rival-health").textContent = healthDots(run.rival.hearts, run.rival.maxHearts);
  $("rival-health").setAttribute("aria-label", `镜面武者耐久 ${run.rival.hearts}/3`);
  $("score-label").textContent = `${String(run.score).padStart(3, "0")} / ${String(best()).padStart(3, "0")}`;
  $("match-record").textContent = `${run.wins} 胜 · ${run.losses} 负`;
  $("focus-label").textContent = `${run.focus} / ${MAX_FOCUS}`;
  $("focus-insight").textContent = String(run.focus);
  $("focus-mirror").textContent = String(run.focus);
  $("forecast-label").textContent = run.forecast.length
    ? `洞察预览：${run.forecast.map((item) => INTENTS[item]).join(" → ")}`
    : "洞察预览：尚未显影";
  $("match-fill").style.width = `${Math.min(100, ((run.wins + run.losses) / 3) * 100)}%`;
  $("message").textContent = paused ? "本场暂停中。继续后会从当前拍点接着走。" : run.message;
  $("pause").disabled = run.phase !== "play";
  $("pause").textContent = paused ? "继续" : "暂停";
  $("beat-label").textContent = run.phase === "play"
    ? (run.pending ? "动作已锁定 · 拍点将结算" : needFirstAction ? "第一拍已亮" : "节拍进行中")
    : run.phase === "between" ? "下一局待开始" : run.phase === "won" || run.phase === "lost" ? "本场结束" : "准备就绪";
  const active = run.phase === "play" && !paused && !run.pending;
  document.querySelectorAll("[data-move], [data-guard], [data-action], #flip-mirror").forEach((button) => { button.disabled = !active; });
  $("flip-mirror").disabled = !active || run.focus <= 0 || !run.cells.some((cell) => cell.mirror);
  document.querySelector('[data-action="insight"]').disabled = !active || run.focus <= 0;
  renderOverlay();
  view?.update({ ...run, phase: paused ? "paused" : run.phase });
}

function cue(before, after) {
  if (after.message === before.message) return;
  if (after.message.includes("反击命中")) sound(after.rival.hearts <= 0 ? "kill" : "hit");
  else if (after.message.includes("成功格挡")) sound("parry");
  else if (after.message.includes("受击") || after.message.includes("灼伤")) sound("hurt");
  else if (after.message.includes("镜盘翻转")) sound("rune");
  else sound("select");
}

function apply(next) {
  if (next === run) return false;
  const before = run;
  run = next;
  cue(before, run);
  save();
  render();
  return true;
}

function submit(action) {
  if (run.phase !== "play" || paused) return;
  const firstAction = needFirstAction;
  const next = queueAction(run, action);
  if (next !== run) {
    if (firstAction) needFirstAction = false;
    beatStart = performance.now();
    apply(next);
  }
}

function facingRival() {
  const dx = run.rival.x - run.player.x;
  const dy = run.rival.y - run.player.y;
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? "E" : "W";
  return dy >= 0 ? "S" : "N";
}

function clickCell(x, y) {
  if (run.phase !== "play" || paused || run.pending) return;
  const mirror = run.cells.find((cell) => cell.x === x && cell.y === y && cell.mirror);
  if (armFlip) {
    armFlip = false;
    if (mirror) submit({ type: "flip", x, y });
    else { $("message").textContent = "点选擂台中央的青色镜盘，翻转整行整列并反射预告攻击。"; }
    return;
  }
  const dx = x - run.player.x;
  const dy = y - run.player.y;
  const dir = Object.keys(DIRECTIONS).find((key) => DIRECTIONS[key].x === dx && DIRECTIONS[key].y === dy);
  if (dir) submit({ type: "move", dir });
  else if (mirror) { $("message").textContent = "青色镜盘已标出。按「翻转镜盘」可用 1 点专注改变危险相位。"; }
  else { $("message").textContent = "每拍只能踏一格。用方向键或点选相邻格移动。"; }
}

function begin() {
  paused = false;
  needFirstAction = true;
  beatStart = performance.now();
  apply(start(run));
}

function reset() {
  run = restart();
  paused = false;
  armFlip = false;
  needFirstAction = false;
  beatStart = performance.now();
  save();
  render();
}

function togglePause() {
  if (run.phase !== "play") return;
  paused = !paused;
  if (!paused) beatStart = performance.now();
  save();
  render();
}

function tick() {
  if (run.phase === "play" && !paused && !needFirstAction && performance.now() - beatStart >= BEAT_MS) {
    beatStart = performance.now();
    const before = run;
    run = resolveBeat(run);
    cue(before, run);
    save();
    render();
  }
  if (run.phase === "play" && !paused && !needFirstAction) {
    const progress = Math.min(1, (performance.now() - beatStart) / BEAT_MS);
    $("beat-fill").style.width = `${progress * 100}%`;
    $("beat-label").textContent = run.pending ? "动作已锁定 · 拍点将结算" : `${Math.max(0, Math.ceil((BEAT_MS - (performance.now() - beatStart)) / 100) / 10).toFixed(1)} 秒后结算`;
  } else {
    $("beat-fill").style.width = "0%";
    if (run.phase === "play" && needFirstAction) $("beat-label").textContent = "第一拍已亮";
  }
  requestAnimationFrame(tick);
}

document.querySelectorAll("[data-move]").forEach((button) => button.addEventListener("click", () => submit({ type: "move", dir: button.dataset.move })));
document.querySelectorAll("[data-guard]").forEach((button) => button.addEventListener("click", () => submit({ type: "guard", dir: button.dataset.guard })));
document.querySelector('[data-action="strike"]').addEventListener("click", () => submit({ type: "strike" }));
document.querySelector('[data-action="insight"]').addEventListener("click", () => submit({ type: "insight" }));
document.querySelector('[data-action="wait"]').addEventListener("click", () => submit({ type: "wait" }));
$("flip-mirror").addEventListener("click", () => {
  const mirror = run.cells.find((cell) => cell.mirror);
  if (mirror) submit({ type: "flip", x: mirror.x, y: mirror.y });
});
$("start").addEventListener("click", begin);
$("continue").addEventListener("click", () => { paused = false; needFirstAction = true; apply(nextBout(run)); beatStart = performance.now(); });
$("restart-run").addEventListener("click", reset);
$("pause").addEventListener("click", togglePause);
$("reset").addEventListener("click", reset);
window.addEventListener("keydown", (event) => {
  if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
  const key = event.key.toLowerCase();
  if (["w", "a", "s", "d", "j", "k", "i", "f", " ", "arrowup", "arrowleft", "arrowdown", "arrowright", "p"].includes(key)) event.preventDefault();
  if (key === "p" || key === "escape") { togglePause(); return; }
  const movement = { w: "N", arrowup: "N", d: "E", arrowright: "E", s: "S", arrowdown: "S", a: "W", arrowleft: "W" };
  if (movement[key]) submit({ type: "move", dir: movement[key] });
  else if (key === "j") submit({ type: "strike" });
  else if (key === "k") submit({ type: "guard", dir: facingRival() });
  else if (key === "i") submit({ type: "insight" });
  else if (key === "f") {
    const mirror = run.cells.find((cell) => cell.mirror);
    if (mirror) submit({ type: "flip", x: mirror.x, y: mirror.y });
  } else if (key === " ") submit({ type: "wait" });
});

view = createArenaView((x, y) => clickCell(x, y));
render();
requestAnimationFrame(tick);
