import {
  levels,
  pilots,
  begin,
  project,
  resolve,
  ports,
  width,
  height,
  minAngle,
  maxAngle,
} from "./game.js";
import { boot } from "./scene.js";
import { sound } from "../sound.js";

const $ = (id) => document.getElementById(id);
const labels = "一二三四五";
const sky = $("sky");
let run = begin(),
  pitch = levels[0].pitch[0],
  armed = false,
  view = null;
let flight = null,
  preview = null,
  previous = [],
  pointer = null;

function updateHud(caught = 0) {
  const board = levels[run.level];
  $("turn").textContent = board.name + " · " + (run.state === "aim" ? pilots[run.round % 2] : "终局");
  $("left").textContent = "余 " + (board.turns - run.round) + " 航";
  $("score").textContent = "点星 " + (run.stars.length + caught) + " / " + board.stars.length;
}
function controls() {
  const board = levels[run.level];
  const disabled = !!flight || run.state !== "aim";
  $("pitch").disabled = $("launch").disabled = $("up").disabled = $("down").disabled = disabled;
  $("launch").textContent = flight ? "飞行中" : "出航";
  $("dodge").hidden = !board.eyes.length;
  $("dodge").disabled = !run.charge || disabled;
  $("dodge").textContent = !run.charge ? "已用尽" : armed ? "闪避已备" : "启用闪避";
  $("dodge").setAttribute("aria-pressed", String(armed));
  $("field").dataset.state = flight ? "flying" : run.state;
  updateHud();
}
function aim(value) {
  if (!view || flight || run.state !== "aim") return;
  pitch = Math.round(Math.max(minAngle, Math.min(maxAngle, value)));
  $("pitch").value = pitch;
  $("angle").value = pitch + "°";
  preview = project(run, pitch, armed);
  const stop = { return: "穿出星图", moon: "撞上黑月", caught: "被星眼截停", lit: "点亮全部星宿" };
  const count = preview.hits.length;
  const words = count ? "可点亮 " + count + " 星" : "未经过暗星";
  $("log").textContent =
    words + (preview.spent !== null ? " · 将消耗闪避" : "") + " · " + stop[preview.end];
  view.aim(run, preview, previous);
}
function reset(level = run.level) {
  if (!view) return;
  run = begin(level);
  armed = false;
  previous = [];
  flight = null;
  pointer = null;
  $("end").hidden = true;
  $("reset").disabled = false;
  const board = levels[level];
  $("field").dataset.level = level + 1;
  $("tip").textContent = board.eyes.length
    ? "黑月能挡住星眼的视线。出航前启用闪避，可在首次穿越时免疫 0.3 秒。两舟共用一次。"
    : "虚线是预计航线。撞月或出界后换船，点亮的星会保留。";
  for (const [i, b] of Array.from($("maps").children).entries())
    b.setAttribute("aria-current", String(i === level));
  view.reset(run);
  controls();
  aim(board.pitch[0]);
}
function finish() {
  const shot = flight;
  if (!shot) return;
  flight = null;
  previous = shot.points;
  run = resolve(run, shot);
  armed = false;
  controls();
  if (run.state === "aim") {
    aim(levels[run.level].pitch[run.round % 2]);
    const note = { caught: "星眼拦截", moon: "黑月截停", return: "航程结束" };
    $("log").textContent =
      note[shot.end] + " · 点亮 " + shot.hits.length + " 星 · 换" + pilots[run.round % 2] + "出航";
    return;
  }
  const won = run.state === "won",
    last = run.level === levels.length - 1;
  const title = won ? (last ? "星海长明" : "群星归位") : "航次已尽";
  const end = $("end");
  end.querySelector("small").textContent = "第" + labels[run.level] + "幕 · " + levels[run.level].name;
  end.querySelector("h2").textContent = title;
  end.querySelector("p").textContent = won
    ? "共出航 " + run.round + " 次，护住 " + run.stars.length + " 颗星"
    : "再试一次，换一条航线。";
  $("advance").textContent = won ? (last ? "从头挑战" : "下一幕") : "重新出航";
  end.hidden = false;
  $("log").textContent = title;
  sound(won ? "win" : "loss");
}
function launch() {
  if (!view || flight || run.state !== "aim") return;
  sound("cast");
  flight = preview;
  controls();
  $("log").textContent = pilots[run.round % 2] + "出航";
  view.fly(flight, updateHud, finish);
}
function dodge() {
  if (!view || flight || run.state !== "aim" || !run.charge || !levels[run.level].eyes.length) return;
  armed = !armed;
  sound("select");
  controls();
  aim(pitch);
}
for (const [i, board] of levels.entries()) {
  const b = document.createElement("button");
  b.title = board.name;
  b.setAttribute("aria-label", "第" + labels[i] + "幕 " + board.name);
  b.id = "map-" + (i + 1);
  b.textContent = labels[i];
  b.disabled = true;
  b.onclick = () => {
    sound("select");
    reset(i);
  };
  $("maps").append(b);
}
$("advance").onclick = () => reset(run.state === "won" ? (run.level + 1) % levels.length : run.level);
$("dodge").onclick = dodge;
$("reset").onclick = () => reset();
$("launch").onclick = launch;
$("up").onclick = () => aim(pitch + 1);
$("down").onclick = () => aim(pitch - 1);
$("pitch").oninput = (e) => aim(+e.target.value);
function point(e) {
  const pilot = run.round % 2;
  const box = sky.getBoundingClientRect();
  const [x, y] = ports[pilot];
  const dy = y - (height * (e.clientY - box.top)) / box.height;
  const dx = ((width * (e.clientX - box.left)) / box.width - x) * (pilot ? -1 : 1);
  aim((Math.atan2(dy, Math.max(1, dx)) * 180) / Math.PI);
}
sky.onpointerdown = (e) => {
  if (!e.isPrimary || e.button !== 0 || flight) return;
  pointer = e.pointerId;
  sky.setPointerCapture(pointer);
  point(e);
};
sky.onpointermove = (e) => {
  if (pointer === e.pointerId) point(e);
};
sky.onlostpointercapture = () => {
  pointer = null;
};
window.addEventListener("keydown", (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || !view) return;
  if (e.code === "KeyR" && !e.repeat) reset();
  else if (e.code === "KeyE" && !e.repeat) dodge();
  else if (e.code === "Space" && e.target !== $("soundToggle")) {
    e.preventDefault();
    if (!e.repeat) {
      if (run.state === "aim") launch();
      else $("advance").click();
    }
  } else if (e.code === "ArrowLeft" || e.code === "ArrowRight") {
    e.preventDefault();
    aim(pitch + (e.code === "ArrowRight" ? 1 : -1));
  }
});

boot(
  sky,
  (scene) => {
    view = scene;
    for (const b of $("maps").children) b.disabled = false;
    reset();
  },
  () => ($("log").textContent = "星图加载失败，请刷新后重试。"),
);
