import { create, drop, level, move, tick, transform } from "./game.js";
import { preview, renderer } from "./art.js";

const $ = id => document.getElementById(id);
const board = $("board");
const draw = renderer(board);
const guide = document.querySelector("dialog");
const held = new Map();
const recordKey = "gil-reef-best-v1";
const digits = n => String(n).padStart(6, "0");
let best = 0;
try { best = Number(localStorage.getItem(recordKey)) || 0; } catch {}
let game, mode, last, flash, audio, muted = false;

function effect(frequency, end, duration = 0.09) {
  if (muted || !window.AudioContext) return;
  audio ??= new AudioContext();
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
  el.animate([{opacity: 1}, {opacity: 0, transform: "translateY(-45px)"}],
    {duration: 950, fill: "forwards"});
}

function stats() {
  if (game.score > best) {
    best = game.score;
    try { localStorage.setItem(recordKey, best); } catch {}
  }
  $("score").textContent = digits(game.score);
  $("best").textContent = digits(best);
  $("lines").textContent = game.lines;
  $("level").textContent = level(game);
  $("fill").style.width = (game.lines % 36) / 36 * 100 + "%";
  game.next.forEach((p, i) => preview($(["next", "second", "third"][i]), p));
  const {w, h} = game.next[0];
  $("size").textContent = w + " × " + h;
}

function paint() {
  Object.assign(board.dataset, {x: game.x, y: game.y, turn: game.turn});
  draw(game, mode === "paused" || mode === "over", flash / 200);
}

function release(id) {
  const key = held.get(id);
  held.delete(id);
  if (key) $(key.action).classList.remove("pressed");
}

function changeMode(next) {
  mode = next;
  for (const id of held.keys()) release(id);
  const paused = mode === "paused";
  $("prompt").hidden = mode === "running";
  if (mode === "running") board.focus({preventScroll: true});
  $("summary").hidden = !paused && !game.over;
  $("summary").textContent = paused ? "已暂停" : "本局结束";
  if (game.over) {
    const result = document.createElement("small");
    result.textContent = game.score + " 分 · 消除 " + game.lines + " 行";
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
  game = create();
  game.y = 18; // Stage the opening bar three tiles below the surface.
  flash = 0;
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
  stats();
  flash = game.cleared.length ? 200 : 0;
  if (flash) {
    effect(360, 1400, 0.32);
    notice("消除 " + game.cleared.length + " 行！");
  } else effect(155, 48);
  if (game.over) changeMode("over");
}

const directions = {left: [-1,0], right: [1,0], down: [0,1]};
function act(action) {
  if (action in directions) {
    move(game, ...directions[action]);
  } else if (action === "rotate") {
    const result = transform(game);
    if (result === "mutated") notice("稀有异形 · " + game.active.cells.length + " 格");
    if (result) effect(250, result === "mutated" ? 1250 : 540);
  } else if (action === "drop") {
    drop(game);
    landed();
  }
}

function press(id, action) {
  if (mode === "ready") start();
  if (mode !== "running" || held.has(id)) return;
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
  if (guide.open || e.altKey || e.metaKey || e.ctrlKey) return;
  const key = e.code;
  if (!bindings[key] && key !== "KeyP" && key !== "Escape") return;
  if (key === "Enter" && e.target.matches("button:focus-visible, a:focus-visible")) return;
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

for (const id of ["left", "right", "down", "rotate", "drop"]) {
  const button = $(id);
  button.onpointerdown = e => {
    if (e.button !== 0) return;
    e.preventDefault();
    button.setPointerCapture(e.pointerId);
    press(e.pointerId, id);
  };
  button.onlostpointercapture = e => release(e.pointerId);
  button.onclick = e => {
    if (e.detail === 0) {
      press(id, id);
      release(id);
    }
  };
  button.oncontextmenu = e => e.preventDefault();
}
$("start").onclick = start;
$("restart").onclick = () => reset("running");
$("pause").onclick = pause;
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

function frame(now) {
  const ms = Math.min(100, Math.max(0, now - last));
  last = now;
  if (mode === "running") {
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
