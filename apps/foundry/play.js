import { begin, commands, drive, pause, step, yards, path, windowLeft } from "./game.js";
import { build } from "./scene.js";
import { sound } from "../sound.js";
const $ = (id) => document.getElementById(id);
const field = $("yard"),
  canvas = $("plant");
const labels = yards.map((yard) => {
  const tag = document.createElement("span");
  tag.textContent = yard.title;
  $("stages").append(tag);
  return tag;
});
let slowFrames = 0,
  s = begin(),
  scene = build(canvas, s),
  frame,
  last = 0,
  drag = null;

function draw(preview = "") {
  scene.draw(s, preview);
  const time = windowLeft(s),
    config = yards[s.level],
    active = s.status === "active";
  const canMove = (active || s.status === "ready") && !s.course.length && !!(s.load || s.ore.length);
  const forging = s.total - s.done - s.ore.length - s.load;
  field.dataset.danger = time < 0 ? "live" : time < 0.84 ? "warning" : "safe";
  field.dataset.status = s.status;
  field.dataset.level = s.level;
  field.dataset.done = s.done;
  field.dataset.moving = s.course.length ? "yes" : "no";
  field.dataset.pos = s.x + "-" + s.y;
  $("line").textContent = "0" + (s.level + 1) + " · " + config.title + "　" + s.turns + " 次滑行";
  $("processed").textContent = s.done + " / " + s.total;
  $("load").textContent = s.load + " / 2";
  $("pending").textContent = forging ? "产线中 " + forging + " 罐" : "炉前待料";
  $("beam").textContent = time < 0 ? "封锁" : time < 0.84 ? "预警" : "安全";
  $("time").textContent = Math.abs(time).toFixed(1) + "s";
  $("rail").firstElementChild.style.width =
    (Math.abs(time) / (time < 0 ? config.period - config.open : config.open)) * 100 + "%";
  for (const dir of Object.keys(commands)) {
    $(dir).disabled = !canMove || !path(s, dir).length;
  }
  $("pause").disabled = !active;
  $("reset").disabled = false;
  labels.forEach((tag, i) => (tag.className = i === s.level ? "current" : i < s.level ? "passed" : ""));
  const lost = s.status === "lost",
    paused = s.status === "paused",
    won = s.status === "won";
  $("notice").hidden = active || s.status === "ready";
  const fault =
    s.feedback === "beam"
      ? "滑行中被射线击中。等光束转青再冲过封锁线。"
      : "滑入了熔渣坑。避开有红叉的路径。";
  if (!$("notice").hidden) {
    $("result").textContent = paused
      ? "产线暂停"
      : lost
        ? "运输车损毁"
        : won
          ? "全线复工"
          : "本波燃料已精炼";
    $("reason").textContent = paused
      ? "继续后恢复当前节拍。"
      : lost
        ? fault
        : "本波共滑行 " + s.turns + " 次，精炼 " + s.done + " 罐。";
    $("again").textContent = paused ? "继续" : lost ? "重试本波" : won ? "重新挑战" : "扩建产线";
  }
  const feedback = {
    picked: "已装载燃料。经过青色箭头即自动卸货。",
    deliver: "已送上输送带。等熔炉处理时，可以继续取货。",
    full: "车厢已满。先经过青色箭头，再返回取货。",
  };
  const tip =
    s.status === "ready"
      ? s.level
        ? "产线扩张。仔细检查红叉位置，再选择第一步。"
        : "第一步可以向右，沿路取一罐并卸货。"
      : lost
        ? fault
        : s.done === s.total
          ? "精炼完成。"
          : s.flash && feedback[s.feedback]
            ? feedback[s.feedback]
            : !s.ore.length && s.load
              ? "把最后的燃料送到青色箭头。"
              : !s.ore.length
                ? "全部卸货，熔炉正在处理最后一批燃料。"
                : time < 0
                  ? "红色射线封锁中。停车或走其他行。"
                  : "停车时安全，可以等待下一轮通行。";
  $("log").textContent = (scene.simple ? "简化地图 · " : "") + tip;
}
function enter(level) {
  cancelAnimationFrame(frame);
  const prior = s.level;
  s = begin(level);
  drag = null;
  if (level !== prior) {
    scene.release();
    scene = build(canvas, s);
  }
  draw();
}
function tick(now) {
  if (now - last > 125 && ++slowFrames >= 5) scene.reduce?.();
  const dt = Math.max(0, Math.min((now - last) / 1000, 0.14));
  last = now;
  const before = s.ore.length,
    done = s.done,
    load = s.load;
  step(s, dt);
  if (s.status === "lost") sound("loss");
  else if (s.status === "won" || s.status === "clear") sound("win");
  else if (before !== s.ore.length) sound("lock");
  else if (s.done > done) sound("rune");
  else if (load > s.load) sound("cast");
  draw();
  if (s.status === "active") frame = requestAnimationFrame(tick);
}
function start() {
  last = performance.now();
  frame = requestAnimationFrame(tick);
}
function go(dir) {
  const ready = s.status === "ready";
  if (!drive(s, dir)) return;
  if (ready) {
    if (field.getBoundingClientRect().bottom + 84 > innerHeight)
      field.previousElementSibling.scrollIntoView({ block: "start" });
    start();
  }
  sound("select");
  draw();
}
function halt() {
  cancelAnimationFrame(frame);
  pause(s);
  if (s.status === "active") start();
  draw();
}
for (const dir of Object.keys(commands)) {
  const button = $(dir);
  button.onclick = () => go(dir);
  button.onpointerenter = (e) => {
    if (!button.disabled && e.pointerType === "mouse") draw(dir);
  };
  button.onpointerleave = () => {
    if (s.status === "ready") draw();
  };
}
$("reset").onclick = () => enter(s.level);
$("pause").onclick = halt;
$("again").onclick = () => {
  if (s.status === "paused") halt();
  else enter(s.status === "clear" ? s.level + 1 : s.status === "won" ? 0 : s.level);
};
const arrows = {
  ArrowLeft: "west",
  KeyA: "west",
  ArrowRight: "east",
  KeyD: "east",
  ArrowUp: "north",
  KeyW: "north",
  ArrowDown: "south",
  KeyS: "south",
};
addEventListener("keydown", (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  if (arrows[e.code]) e.preventDefault();
  if (e.repeat) return;
  if (arrows[e.code]) go(arrows[e.code]);
  if (e.code === "KeyP") halt();
  if (e.code === "KeyR") enter(s.level);
});
canvas.onpointerdown = (e) => {
  if (drag || s.course.length) return;
  canvas.setPointerCapture(e.pointerId);
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
};
canvas.onpointerup = (e) => {
  if (e.pointerId !== drag?.id) return;
  const dx = e.clientX - drag.x,
    dy = e.clientY - drag.y;
  drag = null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 17) return;
  go(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "east" : "west") : dy > 0 ? "south" : "north");
};
canvas.onlostpointercapture = () => {
  drag = null;
};
addEventListener("blur", () => {
  if (s.status === "active") halt();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && s.status === "active") halt();
});
canvas.addEventListener("webglcontextlost", () => {
  drag = null;
  if (s.status === "active") halt();
});
canvas.addEventListener("webglcontextrestored", () => draw());
new ResizeObserver(() => {
  scene.resize();
  draw();
}).observe(field);
draw();
