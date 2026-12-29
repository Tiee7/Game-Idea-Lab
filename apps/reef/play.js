import { create, drop, level, move, tick, transform, costs, useItem, undo, rescue, forecast } from "./game.js";
import { preview, renderer } from "./art.js";
import { dives } from "./dives.js";
import { puzzle, aligned, shift } from "./repair.js";
import "../fullscreen.js";

const $ = id => document.getElementById(id);
const board = $("board");
const draw = renderer(board);
const guide = $("instructions");
const medals = dives.map((d,i) => {
  try { return Number(localStorage.getItem("reef-stars-" + i)) || 0; }
  catch (error) { return 0; }
});
const names = {swap: "换块", freeze: "静止", patch: "补缝", tide: "沉降"};
let modal = null;
let repair, index;
let projected = null;
const held = new Map();
const recordKey = "gil-reef-best-v1";
const digits = n => String(n).padStart(6, "0");
let best = 0;
try { best = Number(localStorage.getItem(recordKey)) || 0; } catch (error) {}
let game, mode, last, flash, audio, gesture, muted = false;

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
  if (!game.dive && game.score > best) {
    best = game.score;
    try { localStorage.setItem(recordKey, best); } catch (error) {}
  }
  $("score").textContent = digits(game.score);
  $("best").textContent = game.dive ? "★ " + medals[dives.indexOf(game.dive)] + "/3" : digits(best);
  $("power").textContent = game.energy;
  $("recover").textContent = game.dive ? "撤回" : "破局";
  $("choose").textContent = game.dive ? game.dive.name + " · 选关" : "无尽 · 寻珠挑战";
  if (!game.dive) $("recover").disabled = !game.board.some(r => r.some(Boolean));
  $("recover").classList.toggle("urgent", !game.dive && (game.over || game.misses >= 4));
  $("items").disabled = game.over;
  $("items").classList.toggle("spent", !!game.used);
  $("lines").textContent = game.lines;
  $("level").textContent = level(game);
  $("fill").style.width = (game.lines % 36) / 36 * 100 + "%";
  game.next.forEach((p, i) => preview($(["next", "second", "third"][i]), p));
  const {w, h} = game.next[0];
  $("size").textContent = w + " × " + h;
}

function updateSignal() {
  const signal = $("signal");
  const {dive, count, pearls, frozen, used, x, active, combo, over} = game;
  if (!over && (!projected || projected.x !== x || projected.active !== active || projected.used !== used)) {
    projected = {x, active, used, ...forecast(game)};
  }
  if (dive) {
    signal.textContent = "珠 " + (3 - pearls.length) + "/3 · 余 " + (dive.limit - count) + " 步";
    const initial = game.history[0];
    $("recover").disabled = game.won || (!count && !used && !game.turn && !game.y && game.x === initial.x);
  } else if (over) signal.textContent = "破局可续玩";
  else if (frozen) signal.textContent = "静止 " + Math.ceil(frozen / 1000) + " 秒";
  else {
    const rows = projected.rows.length;
    const label = used === "patch" || used === "tide" ? names[used] : combo > 1 ? combo + "连" : "";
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
  $("summary").textContent = paused ? "已暂停" : game.won ? "寻珠通关！" : game.dive ? (game.count === game.dive.limit ? "步数用尽" : "触顶了") : "触顶了";
  $("hint").textContent = game.dive ? "消掉金珠所在行 · 不限时" : "轻点变形 · 横拖移动 · 下滑加速";
  if (game.over) {
    const result = document.createElement("small");
    result.textContent = game.won ? "★".repeat(stars()) + " · " + game.count + " 步" :
      game.dive ? "可撤回上一步" : "点「破局」继续本局";
    $("summary").append(result);
  }
  $("pause").setAttribute("aria-pressed", paused);
  $("pause").setAttribute("aria-label", paused ? "继续" : "暂停");
  $("pause").title = paused ? "继续 (P)" : "暂停 (P)";
  $("start").querySelector("span").textContent = paused ? "继续游戏" : game.won && game.dive !== dives[dives.length - 1] ? "下一关" :
    game.over ? "再来一局" : "开始游戏";
  $("restart").hidden = !paused;
  $("notice").textContent = "";
  last = performance.now();
  paint();
}

function reset(next, dive = game && game.dive) {
  game = create(Math.random, dive || null);
  if (!dive) game.y = 18; // Stage the opening bar three tiles below the surface.
  flash = 0;
  stats();
  changeMode(next);
}

function start() {
  if (game.won && game.dive !== dives[dives.length - 1]) reset("running", dives[dives.indexOf(game.dive) + 1]);
  else if (game.over) reset("running");
  else changeMode("running");
  effect(290, 740, 0.16);
}

function pause() {
  if (mode === "running") changeMode("paused");
  else if (mode === "paused") start();
}

function stars() {
  return 1 + Number(!game.items) + Number(game.count <= game.dive.par);
}

function landed() {
  gesture = null;
  if (game.won) {
    const i = dives.indexOf(game.dive);
    medals[i] = Math.max(medals[i], stars());
    try { localStorage.setItem("reef-stars-" + i, medals[i]); } catch (error) {}
  }
  stats();
  flash = game.cleared.length ? 200 : 0;
  if (flash) {
    effect(360, 1400, 0.32);
    notice((game.combo > 1 ? game.combo + " 连击 · " : "") + "消除 " + game.cleared.length + " 行！");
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
    if (modal === $("rescue") && ["ArrowLeft", "ArrowRight", "Enter"].includes(e.code)) {
      e.preventDefault();
      if (e.code === "Enter") $("seal").click();
      else nudge(e.code === "ArrowRight" ? 1 : -1);
    }
    return;
  }
  if (e.code === "KeyE" || e.code === "KeyR") {
    if (!e.repeat) $(e.code === "KeyE" ? "items" : "recover").click();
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
  button.oncontextmenu = e => e.preventDefault();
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
board.oncontextmenu = e => e.preventDefault();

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

$("choose").onclick = () => {
  $("stages").textContent = "";
  dives.forEach((dive, i) => {
    const button = document.createElement("button");
    const title = document.createElement("strong");
    title.textContent = "0" + (i + 1) + "  " + dive.name;
    const info = document.createElement("small");
    info.textContent = "限 " + dive.limit + " 步 · 目标 " + dive.par + " 步";
    const rank = document.createElement("b");
    rank.textContent = "★".repeat(medals[i]) + "☆".repeat(3 - medals[i]);
    button.append(title, info, rank);
    button.onclick = () => selectMode(dive);
    $("stages").append(button);
  });
  openPanel("modes");
};
function selectMode(dive) {
  $("modes").close();
  reset("ready", dive);
}
$("endless").onclick = () => selectMode(null);

$("items").onclick = () => {
  $("capacity").textContent = game.energy + " / 12";
  for (const id of Object.keys(costs)) {
    const button = $(id);
    const unavailable = game.dive && id === "freeze";
    button.disabled = !!game.used || game.energy < costs[id] || unavailable;
    let preview = "";
    if (id === "patch" || id === "tide") {
      const plan = forecast(game, id);
      preview = " · 可消 " + plan.rows.length + " 行" + (game.dive ? " 取 " + plan.pearls + " 珠" : "");
    }
    button.querySelector("strong").textContent = names[id] + "  " + costs[id] + " 点" +
      (unavailable ? " · 本关不限时" : preview);
  }
  $("tip").textContent = game.used ? "本块已使用「" + names[game.used] + "」" :
    "按当前落点估算。直接落底可消 " + forecast(game).rows.length + " 行。";
  openPanel("kit");
};
for (const id of Object.keys(costs)) {
  $(id).onclick = () => {
    if (!useItem(game, id)) {
      $("tip").textContent = "空间不足，请换个位置再试。未扣能量。";
      return;
    }
    $("kit").close();
    stats();
    if (mode === "ready") start();
    else paint();
    notice(names[id] + (id === "patch" || id === "tide" ? " · 落定生效" : "已启用"));
    effect(310, 750, 0.18);
  };
}

$("recover").onclick = () => {
  if (game.dive) {
    if (undo(game)) {
      flash = 0;
      stats();
      changeMode("running");
      notice("回到第 " + (game.count + 1) + " 步");
    }
    return;
  }
  repair = puzzle(game.board);
  if (!repair) return;
  index = 0;
  nudge(0);
  openPanel("rescue");
};

function nudge(dx) {
  const track = repair.tracks[index];
  shift(track, dx);
  const match = aligned(track);
  const ctx = $("strip").getContext("2d");
  ctx.clearRect(0, 0, 600, 140);
  let conflicts = 0;
  for (let x = 0; x < 60; x++) {
    const gap = track.mask[x];
    const gold = track.mask[(x - track.offset + 60) % 60];
    const clash = gold && !gap;
    if (clash) conflicts++;
    ctx.fillStyle = gap ? "#092045" : "#50b5fe";
    ctx.fillRect(x * 10, 6, 9, 54);
    ctx.fillStyle = clash ? "#ff6b86" : gold ? (match ? "#70ffd4" : "#ffd252") : "#092045";
    ctx.fillRect(x * 10, 80, 9, 54);
    if (gold) ctx.fillRect(x * 10, 66, 9, 8);
  }
  $("track").textContent = "第 " + (index + 1) + " / " + repair.tracks.length + " 组 · 本次可消 " + repair.rows.length + " 行";
  $("seal").disabled = !match;
  $("seal").textContent = index + 1 === repair.tracks.length ? "修复消行" : "下一组";
  $("feedback").textContent = match ? "完全对齐！不耗能量，不加分。" :
    "红色有 " + conflicts + " 格重叠 · 可无限调整";
}

let drag = null;
$("strip").onpointerdown = e => {
  $("strip").setPointerCapture(e.pointerId);
  drag = {x: e.clientX, id: e.pointerId};
};
$("strip").onpointermove = e => {
  if (!drag || drag.id !== e.pointerId) return;
  const step = $("strip").clientWidth / 60;
  const dx = Math.trunc((e.clientX - drag.x) / step);
  if (dx) {
    drag.x += dx * step;
    nudge(dx);
  }
};
$("strip").onlostpointercapture = () => { drag = null; };
$("back").onclick = () => nudge(-1);
$("forward").onclick = () => nudge(1);
$("seal").onclick = () => {
  if (!aligned(repair.tracks[index])) return;
  if (++index < repair.tracks.length) {
    nudge(0);
    return;
  }
  rescue(game, repair.rows);
  $("rescue").close();
  flash = 200;
  stats();
  changeMode(game.over ? "over" : "running");
  if (game.over) $("summary").querySelector("small").textContent = "已修 " + repair.rows.length + " 行 · 可继续破局";
  else notice("修复 " + repair.rows.length + " 行！");
  effect(300, 1500, 0.36);
};

function frame(now) {
  const ms = Math.min(100, Math.max(0, now - last));
  last = now;
  if (mode === "running" && !modal) {
    const {x, y, count, frozen} = game;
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
    if (Math.ceil(frozen / 1000) !== Math.ceil(game.frozen / 1000)) updateSignal();
    if (animating || game.x !== x || game.y !== y || game.count !== count) paint();
  }
  requestAnimationFrame(frame);
}

reset("ready");
$("start").disabled = false;
requestAnimationFrame(frame);
