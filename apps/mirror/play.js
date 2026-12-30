import { asset } from "../assets.js";
import { sound } from "../sound.js";
import {
  advance,
  range,
  signal,
  focus,
  fire,
  chapter,
  cells,
  watch,
  options,
  aim,
  visible,
  affected,
  restore,
  coord,
  span,
} from "./game.js";
import { links, glyph } from "./draw.js";
const $ = (id) => document.getElementById(id);
$("face").src = asset("mask.webp");
let log = [],
  s = restore(log),
  lastSignal = "",
  shot = null;
const key = "mirror-witness-v1";
try {
  const data = JSON.parse(localStorage.getItem(key) || "[]");
  s = restore(data);
  log = data;
  $("saved").textContent = log.length ? "接续上次记录" : "每枪自动保存";
} catch {
  $("saved").textContent = "无法读取记录";
}
function store() {
  try {
    localStorage.setItem(key, JSON.stringify(log));
    $("saved").textContent = "已保存到本机";
  } catch {
    $("saved").textContent = "无法保存，请勿关闭";
  }
}
for (const [id, labels] of [
  ["axes", "ABCDE"],
  ["numbers", "12345"],
])
  $(id).innerHTML = Array.from(labels, (v) => "<span>" + v + "</span>").join("");
const grid = cells.map((i) => {
  const b = document.createElement("button");
  b.id = "glass-" + i;
  b.onclick = () => {
    if (aim(s, i)) {
      sound("lock");
      sync();
    }
  };
  $("grid").append(b);
  return b;
});
function optic() {
  const now = signal(s),
    [a, b] = range(s);
  $("ray").style.left = (s.time / span(s)) * 100 + "%";
  if (lastSignal === now) return;
  lastSignal = now;
  $("range").style.width = (b - a) * 100 + "%";
  $("range").style.left = a * 100 + "%";
  $("room").dataset.cue = now;
  $("voice").textContent = now === "early" ? "屏息" : now === "hit" ? "开火" : "错过窗口";
  if (now === "hit") sound("lock");
}
function sync() {
  const open = s.phase === "focus",
    inspect = s.phase === "study",
    clear = s.phase === "won" || s.phase === "clear",
    won = s.phase === "won",
    end = clear || s.phase === "lost";
  const marks = options(s),
    group = s.aim === -1 ? [] : affected(s.aim, s.observer);
  $("room").dataset.phase = s.phase;
  $("room").dataset.eye = s.observer;
  $("chapter").textContent = "第 " + (s.index + 1) + " 章 · " + chapter[s.index][0];
  $("door").textContent = clear ? "门已打开" : s.phase === "lost" ? "失联" : "门未连通";
  $("ammo").textContent = "余弹 " + s.shots;
  $("eye").textContent = clear
    ? "通道已开"
    : s.phase === "lost"
      ? "只剩下她"
      : "观察员 " + (s.observer ? "乙" : "甲");
  $("line").textContent = "「" + chapter[s.index][s.observer + 1] + "」";
  $("links").innerHTML = links(s, clear);
  for (const [i, b] of grid.entries()) {
    const hidden = !clear && !visible(s, i),
      highlight = group.includes(i),
      target = i === s.aim,
      shot = !hidden && marks.includes(i) && !end,
      lit = !!(s.mask & (1 << i)),
      door = i === 10 || i === 14,
      lock = s.seals.includes(i);
    b.disabled = !shot || !inspect;
    b.className = highlight ? "selected" : "";
    b.setAttribute(
      "aria-label",
      coord(i) +
        " " +
        (door ? "门" : hidden ? "未知" : lit ? "亮" : "灭") +
        (shot ? " 可瞄准" : "") +
        (lock ? " 封印" : ""),
    );
    b.setAttribute("aria-pressed", target);
    b.innerHTML = glyph({ hidden, lit, lock, shot, door, target, highlight });
  }
  for (const [i, id] of ["a", "b"].entries()) {
    $(id).disabled = !inspect;
    $(id).setAttribute("aria-pressed", s.observer === i);
  }
  $("b").disabled = !inspect || s.index === 0;
  $("fire").disabled = inspect && s.aim === -1;
  $("fire").textContent = end ? (won ? "从头读" : clear ? "下一章" : "重试") : open ? "开火" : "开镜";
  $("undo").disabled = !log.length || open;
  $("retry").disabled = open;
  $("sight").hidden = !open;
  $("voice").textContent = end
    ? won
      ? "门外传来两个人的脚步声。"
      : clear
        ? "两扇门之间有路了。"
        : "已无可用的射击位置"
    : s.aim >= 0
      ? coord(s.aim) + " · 翻转 " + group.length + " 格"
      : "选择带方框的节点";
  const grade =
    { early: "偏早，空耗一弹。", late: "偏晚，空耗一弹。", hit: "命中，节点已翻转。" }[s.grade] || "";
  $("log").textContent = open
    ? "指针进入斜纹区时按开火。"
    : grade +
      (end
        ? clear
          ? "本章结束。"
          : "撤回最后一枪，或重读本章。"
        : !s.index
          ? "先瞄准正中间的 C3。"
          : s.aim >= 0
            ? "确认范围后开镜。"
            : "当前视角有 " + grid.filter((b) => !b.disabled).length + " 个可射击节点。");
  lastSignal = "";
  if (open) optic();
  else $("room").dataset.cue = "";
}
function record() {
  log.push([...shot, s.grade]);
  sound(
    s.phase === "lost"
      ? "loss"
      : s.phase === "won" || s.phase === "clear"
        ? "win"
        : s.grade === "hit"
          ? "shot"
          : "dodge",
  );
  store();
  sync();
}
function reset(next) {
  s = restore(next);
  log = next;
  store();
  sound("select");
  sync();
}
function retry() {
  reset(log.slice(0, log.lastIndexOf("next") + 1));
}
function press() {
  if (s.phase === "clear") return reset([...log, "next"]);
  if (s.phase === "won") return reset([]);
  if (s.phase === "lost") return retry();
  if (focus(s)) {
    shot = [s.observer, s.aim];
    sound("reload");
    sync();
    return;
  }
  if (fire(s)) record();
}
$("a").onclick = () => {
  if (watch(s, 0)) {
    sound("dodge");
    sync();
  }
};
$("b").onclick = () => {
  if (watch(s, 1)) {
    sound("dodge");
    sync();
  }
};
$("undo").onclick = () => reset(log.slice(0, -1));
$("retry").onclick = retry;
$("fire").onclick = press;
document.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  const id = { KeyQ: "a", KeyE: "b", KeyZ: "undo", KeyR: "retry", Space: "fire" }[e.code];
  if (id) {
    e.preventDefault();
    $(id).click();
  }
});
let previous = performance.now();
function frame(now) {
  if (s.phase === "focus" && !document.hidden) {
    if (advance(s, Math.min(0.08, Math.max(0, now - previous) * 0.001))) record();
    else optic();
  }
  previous = now;
  requestAnimationFrame(frame);
}
sync();
requestAnimationFrame(frame);
