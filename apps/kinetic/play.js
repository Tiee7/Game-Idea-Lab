import { courses, create, output, sight, fire, start, step, pause } from "./game.js";
import { build } from "./scene.js";
import { sound } from "../sound.js";
const $ = (id) => document.getElementById(id),
  arena = $("arena"),
  field = $("field"),
  scene = build(field);
const key = "game-idea-lab.kinetic-v1";
let open = 0;
try {
  const value = Number(localStorage.getItem(key));
  if (Number.isInteger(value) && courses[value]) open = value;
} catch {}
let s = create(open),
  frame = 0,
  last = 0,
  drag = null;
const held = new Set();
const labels = courses.map((course, i) => {
  const b = document.createElement("button");
  b.textContent = course.name;
  b.onclick = () => reset(i);
  $("stages").append(b);
  return b;
});
function draw() {
  scene.draw(s);
  const course = courses[s.level],
    aim = sight(s),
    safe = aim.reason === "score",
    won = s.status === "won",
    lost = s.status === "lost",
    paused = s.status === "paused";
  arena.dataset.status = s.status;
  arena.dataset.safe = safe ? "yes" : "no";
  arena.dataset.points = s.points;
  arena.dataset.flying = s.ball ? "yes" : "no";
  arena.dataset.level = s.level;
  $("line").textContent =
    "0" +
    (s.level + 1) +
    " · " +
    course.name +
    "杯　" +
    s.points +
    " / " +
    course.targets.length +
    " 球";
  $("primary").textContent = s.ball
    ? "出手"
    : "准线 · " + (safe ? "畅通" : aim.reason === "keeper" ? "门将拦截" : "石柱阻挡");
  $("second").textContent = "余球  " + s.shots;
  $("third").textContent = "动力  " + String(output(s)).padStart(2, "0");
  $("pause").disabled = s.status !== "play";
  $("reset").disabled = false;
  $("fire").classList.toggle("hot", safe && !s.ball);
  for (const id of ["left", "fire", "right"]) $(id).disabled = !!s.ball || won || lost || paused;
  labels.forEach((b, i) => {
    b.className = i === s.level ? "current" : "";
    b.disabled = i === s.level || i > open;
  });
  $("notice").hidden = !(won || lost || paused);
  $("result").textContent = paused
    ? "比赛暂停"
    : won
      ? s.level === 4
        ? "夺得王冠"
        : "赢下" + course.name + "杯"
      : s.feedback === "mine"
        ? "撞上红刺"
        : "发球用尽";
  $("reason").textContent = paused
    ? "返回后继续驾驶。"
    : won
      ? "接通 " + s.points + " 座工坊，还剩 " + s.shots + " 球。"
      : s.feedback === "mine"
        ? "向侧面绕开红刺，留出艇身的空间。"
        : "移动到石柱旁边，等门将让开准线再出手。";
  $("again").textContent = paused ? "继续" : won ? (s.level === 4 ? "重返海湾" : "下一场") : "重新挑战";
  const tip =
    s.status === "ready"
      ? "拖动青翼艇，准线变青后松手射门。也可直接点发球。"
      : s.ball
        ? "晶球飞行中。"
        : s.feedback === "score"
          ? "进球！工坊接通，翼艇提速。寻找下一道金色球门。"
          : s.feedback === "keeper"
            ? "对手完成扑救。等门将离开准线再射。"
            : aim.reason === "post"
              ? "石柱挡住了球路，横向移动翼艇寻找空隙。"
              : safe
                ? "准线畅通。松手或按空格射门。"
                : "红翼门将正在封堵。等准线变青。";
  if ($("log").textContent !== tip) $("log").textContent = tip;
}
function update(now) {
  const dt = Math.max(0, Math.min(0.12, (now - last) / 1000));
  last = now;
  const dx = Number(held.has("right")) - Number(held.has("left")),
    dz = Number(held.has("down")) - Number(held.has("up"));
  const position = dx || dz ? [s.x + dx, s.z + dz] : drag?.point;
  const flying = s.ball;
  step(s, dt, position);
  if (s.status === "won") {
    open = Math.max(open, Math.min(s.level + 1, 4));
    try {
      localStorage.setItem(key, open);
    } catch {}
    sound("win");
  } else if (s.status === "lost") sound("loss");
  else if (flying && !s.ball) sound(s.feedback === "score" ? "rune" : "parry");
  draw();
  if (s.status === "play") frame = requestAnimationFrame(update);
}
function begin() {
  if (s.status !== "ready") return;
  start(s);
  last = performance.now();
  frame = requestAnimationFrame(update);
}
function reset(level = s.level) {
  cancelAnimationFrame(frame);
  held.clear();
  drag = null;
  s = create(level);
  sound("select");
  draw();
}
function serve() {
  if (s.ball) return;
  begin();
  if (fire(s)) {
    sound("cast");
    draw();
  }
}
function hold() {
  cancelAnimationFrame(frame);
  pause(s);
  held.clear();
  drag = null;
  draw();
  if (s.status === "play") {
    last = performance.now();
    frame = requestAnimationFrame(update);
  }
}
$("pause").onclick = hold;
$("reset").onclick = () => reset();
$("again").onclick = () =>
  s.status === "paused" ? hold() : reset(s.status === "won" ? (s.level + 1) % courses.length : s.level);
$("fire").onclick = serve;
const coords = (e) => {
  const rect = field.getBoundingClientRect();
  return scene.point((e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height);
};
field.onpointerdown = (e) => {
  if (e.button !== 0 || drag || s.ball || !["ready", "play"].includes(s.status)) return;
  begin();
  field.setPointerCapture(e.pointerId);
  const [x, z] = coords(e);
  drag = { id: e.pointerId, x: x - s.x, z: z - s.z, point: [s.x, s.z] };
};
field.onpointermove = (e) => {
  if (e.pointerId !== drag?.id) return;
  const [x, z] = coords(e);
  drag.point = [x - drag.x, z - drag.z];
};
field.onpointerup = (e) => {
  if (e.pointerId === drag?.id) {
    drag = null;
    serve();
  }
};
field.onlostpointercapture = (e) => {
  if (e.pointerId === drag?.id) drag = null;
};
for (const dir of ["left", "right"]) {
  const b = $(dir);
  b.onpointerdown = (e) => {
    b.setPointerCapture(e.pointerId);
    begin();
    held.add(dir);
  };
  b.onlostpointercapture = b.onpointerup = b.onpointercancel = () => held.delete(dir);
  b.onclick = (e) => {
    if (e.detail === 0) {
      begin();
      step(s, 0.09, [s.x + (dir === "left" ? -1 : 1), s.z]);
      draw();
    }
  };
}
const keys = {
  a: "left",
  d: "right",
  w: "up",
  s: "down",
  arrowleft: "left",
  arrowright: "right",
  arrowup: "up",
  arrowdown: "down",
};
addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (keys[k]) {
    begin();
    held.add(keys[k]);
  } else if (k === " " && !e.repeat) serve();
  else if (k === "p" && !e.repeat) hold();
  else if (k === "r" && !e.repeat) reset();
  else return;
  e.preventDefault();
});
addEventListener("keyup", (e) => held.delete(keys[e.key.toLowerCase()]));
addEventListener("blur", () => {
  held.clear();
  drag = null;
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && s.status === "play") hold();
});
field.addEventListener("webglcontextlost", () => {
  if (s.status === "play") hold();
});
field.addEventListener("webglcontextrestored", draw);
new ResizeObserver(draw).observe(arena);
draw();
