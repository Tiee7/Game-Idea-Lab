import {
  begin,
  ports,
  order,
  load,
  signal,
  chooseCrew,
  produce,
  cook,
  shortage,
  techs,
  upgrade,
  engage,
  duration,
  cancel,
  restore,
  snapshot,
} from "./game.js";
import { sound } from "../sound.js";
import { harbor } from "./harbor.js";
const $ = (id) => document.getElementById(id);
const field = $("dock"),
  view = harbor($("sea")),
  key = "game-idea-lab.colony.v1";
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let s = begin(),
  distance = 1,
  moving = false,
  anim = 0,
  last = 0,
  progress = 0;
try {
  s = restore(JSON.parse(localStorage.getItem(key))) || s;
} catch {}
function persist() {
  try {
    localStorage.setItem(key, JSON.stringify(snapshot(s)));
    $("save").textContent = "自动保存当前港区，刷新可续玩。";
  } catch {
    $("save").textContent = "本机存储不可用。";
  }
}
const arrows = [];
for (let r = 0; r < 3; r++)
  for (const d of [-1, 1]) {
    const b = document.createElement("button");
    b.setAttribute("aria-label", "第 " + (r + 1) + " 轨向" + (d < 0 ? "左" : "右"));
    b.dataset.move = (d < 0 ? "L" : "R") + r;
    const [x, y] = view.project(r, d * 6.48);
    b.style.left = x * 100 + "%";
    b.style.top = y * 100 + "%";
    b.innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12H21M13 4L21 12 13 20"/></svg>';
    if (d < 0) b.firstChild.style.transform = "scaleX(-1)";
    b.onclick = () => go(r, d);
    arrows.push({ r, d, b });
    $("rails").append(b);
  }
const machines = techs.map((t, i) => {
  const b = document.createElement("button");
  b.innerHTML = "<strong></strong><small></small>";
  b.lastChild.textContent = t.benefit;
  b.dataset.tech = i;
  b.onclick = () => {
    if (!moving && upgrade(s, i)) {
      sound("rune");
      sync();
    }
  };
  $("techs").append(b);
  return b;
});
function sync() {
  const idle = s.phase === "idle" && !moving,
    active = s.phase === "signal";
  const label = ports[s.port].name;
  field.dataset.phase = moving ? "moving" : s.phase;
  field.dataset.load = load(s);
  if (!active) field.dataset.ready = false;
  $("port").textContent = label + " · " + s.day + " 班";
  $("food").textContent = "口粮 " + s.food;
  $("metal").textContent = "钢 " + s.metal;
  $("counter").textContent = label + "  /  待卸 " + load(s) + " 箱";
  $("cook").textContent = shortage(s) ? "医务支援" : "炊事 +" + cook(s) + " 粮";
  $("cook").disabled = !idle || shortage(s);
  $("cook").setAttribute("aria-pressed", !shortage(s) && !s.shield);
  $("fix").textContent = "检修 −1 钢";
  $("fix").setAttribute("aria-pressed", s.shield);
  $("fix").disabled = !idle || shortage(s) || !s.metal;
  $("stats").textContent =
    "每箱产 " +
    produce(s) +
    " 钢  ·  每班耗 1 粮  ·  " +
    (shortage(s) ? "本班人手不足" : 4 - (s.day % 4) + " 班后医务支援");
  $("engage").disabled = !active;
  $("engage").textContent = active ? "接合" : moving ? "吊运中" : "先选轨道";
  $("stride").hidden = !s.tech.includes(2);
  $("stride").disabled = !idle;
  $("stride").textContent = "步幅 " + distance + " 格";
  $("meter").hidden = !active;
  for (const { r, d, b } of arrows) {
    b.disabled = !idle || !s.slots[r].length;
    b.classList.toggle("active", active && s.move.row === r && s.move.direction === d);
  }
  machines.forEach((b, i) => {
    const done = s.tech.includes(i);
    b.disabled = !idle || done || s.metal < 4;
    b.classList.toggle("done", done);
    b.firstChild.textContent = techs[i].name + (done ? " · 已投产" : "");
  });
  $("log").textContent = moving ? "轨道运行中。" : s.log;
  const won = s.phase === "clear",
    end = s.port === ports.length - 1;
  $("modal").hidden = moving || (!won && s.phase !== "lost");
  if (!$("modal").hidden) {
    $("modal").querySelector("h2").textContent = won
      ? end
        ? "三港全部复工"
        : label + " · 卸货完成"
      : "吊运中断";
    $("modal").querySelector("p").textContent = won
      ? "共用 " + (s.day - 1) + " 班，已建 " + s.tech.length + " 项设施。"
      : s.failure;
    $("next").textContent = won ? (end ? "再次开拓" : "开拓" + ports[s.port + 1].name) : "重开本港";
  }
  if (!moving && !active) view.render(s);
  if (!active) persist();
}
function go(r, d) {
  if (moving || !order(s, r, d, distance)) return;
  const [a, b] = signal(s);
  $("band").style.left = a * 100 + "%";
  $("band").style.width = (b - a) * 100 + "%";
  $("needle").style.left = "0%";
  sound("select");
  sync();
  last = performance.now();
  progress = 0;
  function step(t) {
    progress += Math.min(0.06, Math.max(0, (t - last) * 0.001)) / duration(s);
    last = t;
    const ok = progress >= a && progress <= b;
    if (ok && field.dataset.ready !== "true") sound("lock");
    field.dataset.ready = ok;
    $("needle").style.left = progress * 100 + "%";
    if (progress >= 1) fire();
    else anim = requestAnimationFrame(step);
  }
  anim = requestAnimationFrame(step);
}
function fire() {
  const result = engage(s, progress);
  if (!result) return;
  cancelAnimationFrame(anim);
  const { row, direction, stops } = result;
  if (!stops) {
    sound("hurt");
    sync();
    return;
  }
  moving = true;
  sound("shot");
  sync();
  const start = performance.now();
  function slide(t) {
    const p = reduced.matches ? stops.length : Math.max(0, (t - start) / 275),
      j = Math.floor(p);
    if (j >= stops.length - 1) {
      moving = false;
      sync();
      sound(
        s.phase === "lost"
          ? "loss"
          : s.phase === "clear"
            ? "win"
            : result.label === "卸货"
              ? "rune"
              : "select",
      );
      return;
    }
    const state = s.slots.slice();
    state[row] = stops[j].map((k) => ((8.5 + k + direction * (p - j)) % 8) - 0.5);
    view.render(s, state);
    anim = requestAnimationFrame(slide);
  }
  anim = requestAnimationFrame(slide);
}
function start(port) {
  cancelAnimationFrame(anim);
  moving = false;
  distance = 1;
  s = begin(port);
  sound("select");
  sync();
}
function stop() {
  if (cancel(s)) {
    cancelAnimationFrame(anim);
    sync();
  }
}
$("cook").onclick = () => {
  if (chooseCrew(s, false)) {
    sound("select");
    sync();
  }
};
$("fix").onclick = () => {
  if (chooseCrew(s, true)) {
    sound("select");
    sync();
  }
};
$("stride").onclick = () => {
  distance = 3 - distance;
  sync();
};
$("reset").onclick = () => start(s.port);
$("next").onclick = () => start(s.phase === "clear" ? (s.port + 1) % ports.length : s.port);
$("engage").onclick = fire;
$("meter").onpointerdown = fire;
addEventListener("keydown", (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
  if (e.code === "Space" && s.phase === "signal") {
    e.preventDefault();
    fire();
  }
  if (e.code === "Escape") stop();
  const i = ["KeyQ", "KeyE", "KeyA", "KeyD", "KeyZ", "KeyC"].indexOf(e.code);
  if (i >= 0) go(Math.floor(i / 2), i % 2 ? 1 : -1);
});
addEventListener("blur", stop);
sync();
