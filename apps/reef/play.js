import { create, drop, level, move, tick, transform, buyBomb, useBomb, bombCost, forecast } from "./game.js";
import { preview, renderer } from "./art.js";
import "../fullscreen.js";

const $ = id => document.getElementById(id);
const board = $("board");
const draw = renderer(board);
const guide = $("instructions");
let modal = null;
let projected = null;
const held = new Map();
const recordKey = "gil-reef-best-v1";
const digits = n => String(n).padStart(6, "0");
let best = 0;
try { best = Number(localStorage.getItem(recordKey)) || 0; } catch (error) {}
let game, mode, last, flash, audio, gesture, muted = false, runBest = best, brokeBest = false, lastLevel = 1;

// Older mobile WebViews report a taller 100vh while their toolbars are visible.
if (!CSS.supports("height", "100dvh")) {
  const fitScreen = () => {
    const root = document.documentElement;
    root.style.setProperty("--screen", Math.min(root.clientHeight, window.innerHeight) + "px");
  };
  fitScreen();
  window.addEventListener("resize", fitScreen);
}

function effect(frequency, end, duration = 0.09) {
  if (muted || !window.AudioContext) return;
  if (!audio) {
    try { audio = new AudioContext(); } catch (error) { return; }
  }
  if (audio.state === "suspended") audio.resume();
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  const time = audio.currentTime;
  osc.type = "triangle";
  osc.frequency.setValueAtTime(frequency, time);
  osc.frequency.exponentialRampToValueAtTime(end, time + duration);
  gain.gain.setValueAtTime(0.09, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + duration);
  osc.connect(gain).connect(audio.destination);
  osc.start(time);
  osc.stop(time + duration);
}

function notice(text) {
  const el = $("notice");
  el.textContent = text;
  if (el.animate) el.animate([{opacity: 1}, {opacity: 0, transform: "translateY(-45px)"}],
    {duration: 950, fill: "forwards"});
}

function stats() {
  projected = null;
  if (game.score > best) {
    best = game.score;
    try { localStorage.setItem(recordKey, best); } catch (error) {}
  }
  const justBroke = !brokeBest && runBest > 0 && game.score > runBest;
  if (justBroke) brokeBest = true;
  $("best").closest(".best").classList.toggle("record", brokeBest);
  $("score").textContent = digits(game.score);
  $("best").textContent = digits(best);
  $("power").textContent = game.energy;
  const top = game.board.findIndex(r => r.some(Boolean));
  board.closest(".frame").classList.toggle("danger", !game.over && top >= 0 && top < 24);
  $("bombCount").textContent = game.bombs;
  $("bomb").disabled = game.bombs < 1;
  $("lines").textContent = game.lines;
  $("level").textContent = level(game);
  $("fill").style.width = (game.lines % 15) / 15 * 100 + "%";
  game.next.forEach((p, i) => preview($(["next", "second", "third"][i]), p));
  const {w, h} = game.next[0];
  $("size").textContent = w + " × " + h;
  return justBroke;
}

function updateSignal() {
  const signal = $("signal");
  const {x, active, combo, over} = game;
  if (!over && (!projected || projected.x !== x || projected.active !== active)) {
    projected = {x, active, ...forecast(game)};
  }
  if (over) signal.textContent = game.bombs ? "触顶 · 可用炸弹" : "触顶 · 商店可买炸弹";
  else {
    const rows = projected.rows.length;
    const label = combo > 1 ? combo + "连" : "";
    const detail = rows ? "可消 " + rows + " 行" : "差 " + projected.gap + " 格";
    signal.textContent = (label ? label + " · " : "") + detail;
  }
}

function paint() {
  updateSignal();
  Object.assign(board.dataset, {x: game.x, y: game.y, turn: game.turn});
  draw(game, mode === "paused" || mode === "over", flash / 200, projected);
}

function release(id) {
  const key = held.get(id);
  held.delete(id);
  if (key) $(key.action).classList.remove("pressed");
}

function changeMode(next) {
  mode = next;
  gesture = null;
  for (const id of held.keys()) release(id);
  const paused = mode === "paused";
  $("prompt").hidden = mode === "running";
  if (mode === "running") board.focus({preventScroll: true});
  $("summary").hidden = !paused && !game.over;
  $("summary").textContent = paused ? "已暂停" : "触顶了";
  $("hint").textContent = "轻点变形 · 横拖移动 · 下滑加速";
  if (game.over) {
    const result = document.createElement("small");
    result.textContent = game.bombs ? "点「炸弹」清除底部 18 行" : "打开商店购买炸弹，可清除底部 18 行";
    $("summary").append(result);
  }
  $("pause").setAttribute("aria-pressed", paused);
  $("pause").setAttribute("aria-label", paused ? "继续" : "暂停");
  $("pause").title = paused ? "继续 (P)" : "暂停 (P)";
  $("start").querySelector("span").textContent = paused ? "继续游戏" : game.over ? "再来一局" : "开始游戏";
  $("restart").hidden = !paused;
  $("notice").textContent = "";
  last = performance.now();
  paint();
}

function reset(next) {
  game = create(Math.random);
  game.y = 18; // Stage the opening bar three tiles below the surface.
  flash = 0;
  runBest = best;
  brokeBest = false;
  lastLevel = level(game);
  stats();
  changeMode(next);
}

function start() {
  if (game.over) reset("running");
  else changeMode("running");
  effect(290, 740, 0.16);
}

function pause() {
  if (mode === "running") changeMode("paused");
  else if (mode === "paused") start();
}

function landed() {
  gesture = null;
  const justBroke = stats();
  const nextLevel = level(game);
  const leveledUp = nextLevel > lastLevel;
  lastLevel = nextLevel;
  flash = game.cleared.length ? 200 : 0;
  if (flash) {
    effect(leveledUp ? 440 : 360, leveledUp ? 1680 : 1400, leveledUp ? 0.4 : 0.32);
    const parts = [];
    if (game.combo > 1) parts.push(game.combo + " 连击");
    parts.push("消除 " + game.cleared.length + " 行！");
    if (leveledUp) parts.push("升至 " + nextLevel + " 级");
    if (justBroke) parts.push("新纪录！");
    notice(parts.join(" · "));
  } else {
    effect(justBroke ? 420 : 155, justBroke ? 1100 : 48, justBroke ? 0.22 : 0.09);
    if (justBroke) notice("新纪录！");
  }
  if (game.over) changeMode("over");
}

const directions = {left: [-1,0], right: [1,0], down: [0,1]};
function act(action) {
  if (action in directions) {
    move(game, ...directions[action]);
  } else if (action === "rotate") {
    const cells = game.active.cells.length;
    const result = transform(game);
    if (result === "edge") notice("边缘 " + (game.active.cells.length > cells ? "+1" : "−1") + " 小格");
    if (result) effect(250, result === "edge" ? 1250 : 540);
  } else if (action === "drop") {
    drop(game);
    landed();
  }
}

function press(id, action) {
  if (mode === "ready") start();
  if (modal || mode !== "running" || held.has(id)) return;
  act(action);
  if (action in directions) {
    held.set(id, {action, wait: 150});
    $(action).classList.add("pressed");
  }
  paint();
}

const bindings = {
  ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right",
  ArrowDown: "down", KeyS: "down", ArrowUp: "rotate", KeyW: "rotate",
  Space: "rotate", KeyJ: "rotate", Enter: "drop", NumpadEnter: "drop",
};
window.addEventListener("keydown", e => {
  if (e.altKey || e.metaKey || e.ctrlKey || guide.open) return;
  if (modal) {
    return;
  }
  if (e.code === "KeyE") {
    if (!e.repeat) $("items").click();
    return;
  }
  if (e.code === "KeyB") {
    if (!e.repeat) $("bomb").click();
    return;
  }
  const key = e.code;
  if (!bindings[key] && key !== "KeyP" && key !== "Escape") return;
  if (key === "Enter" && e.target.matches("button, a")) return;
  if (key === "Space" && e.target === $("fullscreen")) return;
  e.preventDefault();
  if (e.repeat) return;
  if (key === "KeyP" || key === "Escape") pause();
  else if (bindings[key] === "drop" && mode !== "running") start();
  else press(key, bindings[key]);
});
window.addEventListener("keyup", e => release(e.code));
window.addEventListener("blur", () => {
  if (mode === "running") changeMode("paused");
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && mode === "running") changeMode("paused");
});

function preventNativeGesture(event) {
  if (event.cancelable) event.preventDefault();
}

// Keep the game surface out of text selection and native drag sessions.
// Instructions and the shop live outside these two regions.
for (const area of document.querySelectorAll("header, .stage")) {
  area.addEventListener("selectstart", preventNativeGesture);
  area.addEventListener("dragstart", preventNativeGesture);
}

// Safari can still handle a double tap after pointerdown was cancelled.
// Only suppress the native gesture where pointer events already drive play.
// Leave ordinary buttons and the legacy click fallback functional.
for (const area of [board, document.querySelector(".keys")]) {
  area.addEventListener("contextmenu", preventNativeGesture);
  area.addEventListener("dblclick", preventNativeGesture);
  if (window.PointerEvent) {
    for (const type of ["touchstart", "touchmove", "touchend", "gesturestart"]) {
      area.addEventListener(type, preventNativeGesture, {passive: false});
    }
  }
}

for (const id of ["left", "right", "down", "rotate", "drop"]) {
  const button = $(id);
  button.onpointerdown = e => {
    if (e.button !== 0) return;
    e.preventDefault();
    button.setPointerCapture(e.pointerId);
    press(e.pointerId, id);
  };
  button.onpointerup = button.onpointercancel = button.onlostpointercapture =
    e => release(e.pointerId);
  button.onclick = e => {
    if (!window.PointerEvent || e.detail === 0) {
      press(id, id);
      release(id);
    }
  };
}
// Keep a tap distinct from a drag. A drag never drops or rotates the next piece.
board.onpointerdown = e => {
  if (mode !== "running" || e.button !== 0 || gesture) return;
  e.preventDefault();
  board.setPointerCapture(e.pointerId);
  gesture = {
    id: e.pointerId, x: e.clientX, y: e.clientY, start: e.timeStamp,
    step: Math.max(5, board.clientWidth / 48), axis: null,
  };
};
board.onpointermove = e => {
  const g = gesture;
  if (!g || e.pointerId !== g.id) return;
  const dx = e.clientX - g.x, dy = e.clientY - g.y;
  if (!g.axis) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
    g.axis = Math.abs(dx) >= Math.abs(dy) ? "x" : "y";
  }
  const horizontal = g.axis === "x";
  const distance = horizontal ? dx : Math.max(0, dy);
  const step = horizontal ? g.step : g.step / 2;
  const count = Math.floor(Math.abs(distance) / step);
  if (!count) return;
  const sign = Math.sign(distance);
  g[g.axis] += sign * count * step;
  // Move one cell at a time, including when the browser coalesces touch events.
  for (let i = 0; i < count; i++) {
    if (!move(game, horizontal ? sign : 0, horizontal ? 0 : 1)) break;
  }
  paint();
};
board.onpointerup = e => {
  const g = gesture;
  if (!g || e.pointerId !== g.id) return;
  gesture = null;
  if (!g.axis && e.timeStamp - g.start < 400) press(e.pointerId, "rotate");
};
board.onpointercancel = board.onlostpointercapture = e => {
  if (gesture && gesture.id === e.pointerId) gesture = null;
};

$("start").onclick = start;
$("restart").onclick = () => reset("running");
$("pause").onclick = pause;
$("fullscreen").addEventListener("click", () => {
  if (mode === "running") board.focus({preventScroll: true});
});
$("sound").onclick = () => {
  muted = !muted;
  if (mode === "running") board.focus({preventScroll: true});
  $("sound").setAttribute("aria-pressed", !muted);
  effect(220, 660);
};
$("help").onclick = () => {
  if (mode === "running") pause();
  guide.showModal();
};

// A sheet suspends gravity, repeat input and item timers, including on touch.
function openPanel(id) {
  gesture = null;
  for (const key of held.keys()) release(key);
  const dialog = $(id);
  modal = dialog;
  dialog.showModal();
  dialog.onclose = () => {
    if (modal === dialog) {
      modal = null;
      last = performance.now();
      if (mode === "running") board.focus({preventScroll: true});
    }
  };
}

$("items").onclick = () => {
  $("capacity").textContent = game.energy + " / 12";
  $("stock").textContent = game.bombs;
  $("buyBomb").disabled = game.energy < bombCost;
  $("buyBomb").querySelector("strong").textContent = "购买炸弹 · " + bombCost + " 能量";
  $("tip").textContent = game.bombs ? "已持有 " + game.bombs + " 枚炸弹。炸弹清除底部 18 行。" :
    "清除底部 18 行；被清除区域上方的方块会下移。";
  openPanel("shop");
};
$("buyBomb").onclick = () => {
  if (!buyBomb(game)) {
    $("tip").textContent = "能量不足；消行可以获得更多能量。";
    return;
  }
  stats();
  $("capacity").textContent = game.energy + " / 12";
  $("stock").textContent = game.bombs;
  $("buyBomb").disabled = game.energy < bombCost;
  $("tip").textContent = "购买成功。关闭商店后按 B，或点「炸弹」清除底部 18 行。";
  effect(310, 750, 0.18);
};

$("bomb").onclick = () => {
  if (!useBomb(game)) return;
  const justBroke = stats();
  const nextLevel = level(game);
  const leveledUp = nextLevel > lastLevel;
  lastLevel = nextLevel;
  flash = 200;
  effect(leveledUp ? 440 : 300, leveledUp ? 1680 : 1500, leveledUp ? 0.4 : 0.36);
  const message = ["炸弹清除 18 行！"];
  if (leveledUp) message.push("升至 " + nextLevel + " 级");
  if (justBroke) message.push("新纪录！");
  notice(message.join(" · "));
  if (game.over) changeMode("over");
  else if (mode === "over") changeMode("running");
  else paint();
};

function frame(now) {
  const ms = Math.min(100, Math.max(0, now - last));
  last = now;
  if (mode === "running" && !modal) {
    const {x, y, count} = game;
    const animating = flash > 0;
    flash = Math.max(0, flash - ms);
    for (const key of held.values()) {
      key.wait -= ms;
      while (key.wait <= 0) {
        act(key.action);
        key.wait += key.action === "down" ? 18 : 32;
      }
    }
    tick(game, ms);
    if (game.count !== count) landed();
    if (animating || game.x !== x || game.y !== y || game.count !== count) paint();
  }
  requestAnimationFrame(frame);
}

reset("ready");
$("start").disabled = false;
requestAnimationFrame(frame);
