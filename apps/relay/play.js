import { create, run, pause, steer, step, phase, rows, gateAt, goal, colorName } from "./game.js";
import { renderer } from "./scene.js";
import { wireframe } from "./wire.js";
import { sound } from "../sound.js";

const $ = (id) => document.getElementById(id);
const track = $("track"),
  view = $("view");
const highway = renderer(view);
const scene = highway || wireframe(view);
const pad = (n) => String(n).padStart(2, "0");
const clock = (t) =>
  pad(Math.floor(t / 60)) + ":" + pad(Math.floor(t % 60)) + "." + pad(Math.floor(100 * t) % 100);
const recordKey = (team) => "night-relay-v1." + (team ? "team" : "solo");
const input = { boost: false, brake: false };
let s = create(),
  frame,
  last = 0,
  drag,
  personal = 0,
  wonRecord = false;

function readRecord() {
  try {
    personal = Number(localStorage.getItem(recordKey(s.team))) || 0;
  } catch {
    personal = 0;
  }
  $("best").textContent = personal ? clock(personal) : "—";
}
function finish() {
  if (personal && personal <= s.time) return;
  wonRecord = true;
  personal = s.time;
  $("best").textContent = clock(personal);
  try {
    localStorage.setItem(recordKey(s.team), String(s.time));
  } catch {
    $("best").textContent += "（本页）";
  }
}

function showControls() {
  const play = s.status === "drive",
    ready = s.status === "ready";
  $("solo").setAttribute("aria-pressed", String(!s.team));
  $("team").setAttribute("aria-pressed", String(s.team));
  $("modeTip").textContent = s.team ? "每过一门交接设备，交接不计时。" : "独自轮流扮演 A、B 车手。";
  for (const id of ["solo", "team"]) $(id).disabled = !ready;
  $("pause").disabled = !play;
  $("reset").disabled = false;
  $("launch").hidden = !ready;
  $("launch").disabled = false;
  $("launch").textContent = "发车 ▶";
  $("boost").hidden = ready;
  for (const id of ["boost", "brake"]) $(id).disabled = !play;
  $("notice").hidden = ready || play;
  if (!ready && !play) {
    $("outcome").textContent = {
      pause: "行驶暂停",
      handoff: s.paired ? "轮到 B 车手" : "轮到 A 车手",
      lost: "接力中断",
      won: wonRecord ? "刷新纪录" : "全桥贯通",
    }[s.status];
    $("reason").textContent =
      s.status === "pause"
        ? "继续后保持原车速和路线。"
        : s.status === "won"
          ? clock(s.time) + "　" + s.message
          : s.message;
    $("resume").textContent =
      s.status === "pause" ? "继续行驶" : s.status === "handoff" ? "接管驾驶" : "再跑一次";
  }
  track.dataset.status = s.status;
  dashboard();
}
const sectionTags = Array.from({ length: 6 }, () => $("route").appendChild(document.createElement("i")));
const gateTags = Array.from({ length: 3 }, () => $("guide").appendChild(document.createElement("span")));
function dashboard() {
  const pair = Math.floor(s.index / 2),
    lane = s.target,
    need = s.paired;
  $("raceTime").textContent = clock(s.time);
  $("distance").textContent = Math.max(0, Math.ceil(goal - s.distance)) + " M";
  $("speed").textContent = String(Math.round(s.speed * 3.6)).padStart(3, "0");
  $("level").textContent = Math.ceil(s.charge);
  $("battery").style.width = s.charge + "%";
  $("crew").textContent =
    (pair === 6 ? "已贯通" : (need ? "B · " : "A · ") + phase(s)) + "　变道 " + s.remaining + " / 12";
  $("section").textContent = pad(Math.min(6, pair + 1)) + " / 06";
  sectionTags.forEach((tag, i) => {
    tag.className = pair > i ? "online" : pair === i ? "pending" : "";
  });
  $("next").textContent =
    pair === 6
      ? "全桥贯通"
      : (need ? colorName[need] : "任选一门") +
        " · " +
        Math.max(0, Math.ceil(gateAt(s.index) - s.distance)) +
        " m";
  const row = rows[s.index];
  $("guide").hidden = !row;
  if (row)
    gateTags.forEach((tag, i) => {
      const glyph = row[i];
      tag.dataset.color = glyph;
      tag.textContent = { A: "◇", B: "//", C: "×" }[glyph];
      tag.className = i === lane ? "here" : "";
    });
  $("left").disabled = s.status !== "drive" || lane === 0 || !s.remaining;
  $("right").disabled = s.status !== "drive" || lane === 2 || !s.remaining;
  $("boost").classList.toggle("on", s.boosting);
  $("brake").classList.toggle("on", s.braking);
  track.dataset.turn = String(s.index);
  track.dataset.approach = String(gateAt(s.index) - s.distance < 14);
  track.dataset.lane = String(lane);
  const targetLane = need && row ? ["左", "中", "右"][row.indexOf(need)] : null;
  let note = targetLane
    ? "B 车手，驶入" + targetLane + "道的" + colorName[need] + "门。"
    : s.index
      ? "桥面已延伸，A 车手选择下一组信标。"
      : "首段建议走中道的青色菱形门，再靠左通电。";
  if (!s.remaining) note = "变道指令已耗尽，只能保持当前车道。";
  if (s.status === "won" || s.status === "lost") note = s.message;
  $("log").textContent = (highway ? "" : "线框模式 · ") + note;
}
function clear() {
  drag = null;
  input.boost = input.brake = false;
}
function restart(team = s.team) {
  clear();
  cancelAnimationFrame(frame);
  s = create(team);
  wonRecord = false;
  readRecord();
  scene.render(s);
  showControls();
}
function drive() {
  if (["lost", "won"].includes(s.status)) restart();
  if (!run(s)) return;
  clear();
  sound("select");
  showControls();
  if (track.getBoundingClientRect().bottom + 82 > innerHeight || track.getBoundingClientRect().top < 0)
    track.previousElementSibling.scrollIntoView({ block: "start" });
  last = performance.now();
  frame = requestAnimationFrame(tick);
}
function stop() {
  if (s.status !== "drive") return;
  clear();
  pause(s);
  cancelAnimationFrame(frame);
  showControls();
}
function tick(now) {
  const dt = Math.max(0, Math.min(0.15, (now - last) / 1000));
  last = now;
  step(s, input, dt);
  if (s.event) sound({ crash: "loss", extend: "rune", bind: "lock", win: "win" }[s.event]);
  scene.render(s);
  if (s.status !== "drive") {
    clear();
    if (s.status === "won") finish();
    showControls();
    return;
  }
  dashboard();
  frame = requestAnimationFrame(tick);
}
function turn(dir) {
  if (!steer(s, dir)) return;
  sound("select");
  dashboard();
}
$("solo").onclick = () => restart(false);
$("team").onclick = () => restart(true);
$("launch").onclick = $("resume").onclick = drive;
$("pause").onclick = stop;
$("reset").onclick = () => restart();
$("left").onclick = () => turn(-1);
$("right").onclick = () => turn(1);
for (const key of ["boost", "brake"]) {
  const el = $(key);
  el.onpointerdown = (e) => {
    if (s.status !== "drive") return;
    el.setPointerCapture(e.pointerId);
    input[key] = true;
    sound(key === "boost" ? "dodge" : "select");
  };
  el.onpointerup =
    el.onpointercancel =
    el.onlostpointercapture =
      () => {
        input[key] = false;
      };
}
view.onpointerdown = (e) => {
  if (drag || s.status !== "drive") return;
  view.setPointerCapture(e.pointerId);
  drag = { id: e.pointerId, x: e.clientX };
};
view.onpointermove = (e) => {
  if (e.pointerId !== drag?.id) return;
  const dx = e.clientX - drag.x;
  const sensitivity = Math.min(75, view.clientWidth * 0.136);
  if (Math.abs(dx) > sensitivity) {
    const n = Math.min(2, Math.floor(Math.abs(dx) / sensitivity));
    for (let j = 0; j < n; j++) turn(Math.sign(dx));
    drag.x += Math.sign(dx) * sensitivity * n;
  }
};
view.onlostpointercapture = (e) => {
  if (e.pointerId === drag?.id) drag = null;
};
addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const key = e.code;
  if (key === "Space" && !e.repeat && s.status !== "drive") {
    e.preventDefault();
    drive();
    return;
  }
  if (key === "KeyP" && !e.repeat) {
    if (s.status === "pause") drive();
    else stop();
    return;
  }
  if (s.status !== "drive") return;
  if (["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown", "Space"].includes(key)) e.preventDefault();
  if (e.repeat) return;
  if (["ArrowLeft", "KeyA"].includes(key)) turn(-1);
  if (["ArrowRight", "KeyD"].includes(key)) turn(1);
  if (["ArrowUp", "KeyW"].includes(key)) {
    input.boost = true;
    sound("dodge");
  }
  if (["ArrowDown", "KeyS"].includes(key)) input.brake = true;
});
addEventListener("keyup", (e) => {
  if (["ArrowUp", "KeyW"].includes(e.code)) input.boost = false;
  if (["ArrowDown", "KeyS"].includes(e.code)) input.brake = false;
});
addEventListener("blur", stop);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stop();
});
view.addEventListener("webglcontextlost", () => {
  stop();
});
view.addEventListener("webglcontextrestored", () => scene.render(s));
const resize = new ResizeObserver(() => {
  scene.resize();
  scene.render(s);
});
resize.observe(track);
restart(false);
