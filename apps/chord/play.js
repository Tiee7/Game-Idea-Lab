import {
  begin,
  stations,
  squads,
  transmission,
  routes,
  order,
  window as beat,
  tuned,
  onBeat,
  send,
  tick,
  ending,
} from "./game.js";
import { sound } from "../sound.js";
import { radio } from "./radio.js";
const $ = (id) => document.getElementById(id),
  stage = $("chord"),
  view = radio($("desk"));
let s = begin(),
  paused = false,
  raf = 0,
  last = 0,
  elapsed = 0;
const active = new Set();
const labels = stations.map((q, id) => {
  const b = document.createElement("button"),
    [x, y] = view.points[id];
  b.textContent = q.name;
  b.dataset.station = id;
  b.style.left = x + "%";
  b.style.top = y + "%";
  b.onclick = () => start(id);
  $("labels").append(b);
  return b;
});
function visual() {
  const tuning = s.phase === "tune",
    aligned = tuned(s),
    ready = aligned && onBeat(s);
  if (ready && stage.dataset.ready !== "true") sound("lock");
  stage.dataset.ready = ready;
  stage.dataset.tuned = aligned;
  stage.dataset.beat = onBeat(s);
  $("needle").style.rotate = s.angle + "deg";
  $("sector").hidden = !tuning;
  $("send").classList.toggle("ready", ready);
  if (tuning) {
    $("sector").style.rotate = s.target + "deg";
    const { from, to } = beat(s);
    $("zone").style.left = (100 * from) / to + "%";
    $("zone").style.right = 0;
    $("cursor").style.left = (100 * s.elapsed) / to + "%";
    $("log").textContent = ready
      ? "频率吻合，立即发报！"
      : aligned
        ? "指针已对准，松手并等待金区。"
        : s.log;
  }
}
function display() {
  const choices = routes(s),
    tuning = s.phase === "tune",
    end = ending(s);
  stage.dataset.phase = s.phase;
  stage.dataset.paused = paused;
  stage.dataset.stage = s.path.length;
  $("squad").textContent = squads[Math.min(2, s.path.length - 1)];
  $("stock").textContent = "钢材 " + s.stock;
  $("trust").textContent = "信任 " + (s.trust > 0 ? "+" : "") + s.trust;
  $("pause").hidden = !tuning;
  $("pause").textContent = paused ? "继续" : "暂停";
  $("window").hidden = $("operators").hidden = !tuning;
  const [name, dialog] = transmission(s);
  $("speaker").textContent = tuning ? "调度员 → 指挥员 · " + stations[s.route.id].name : name;
  $("line").textContent = tuning ? "长按左转或右转，白针进入金弧时松手。等进度条转亮再按发报。" : dialog;
  if (end) {
    $("speaker").textContent = end[0];
    $("line").textContent = "线路记录 · " + s.path.map((i) => stations[i].name).join(" → ");
  }
  $("routes").replaceChildren();
  $("routes").hidden = tuning || !!end;
  choices.forEach(({ id, name, cost, fixed, available }) => {
    const b = document.createElement("button");
    b.dataset.route = id;
    b.textContent = name;
    const note = document.createElement("small");
    note.textContent = (fixed ? "固定" : "临时") + " · " + cost + " 钢 · " + stations[id].name;
    b.append(note);
    b.disabled = !available;
    b.onclick = () => start(id);
    $("routes").append(b);
  });
  labels.forEach((b, id) => {
    const q = choices.find((c) => c.id === id);
    b.disabled = !q?.available;
    b.classList.toggle("active", !tuning ? !!q && q.available : s.route.id === id);
    b.classList.toggle("done", s.path.includes(id));
  });
  $("log").textContent = s.log;
  $("modal").hidden = !paused && !end;
  if (paused || end) {
    $("modal").querySelector("h2").textContent = paused ? "通讯暂停" : end[0];
    $("modal").querySelector("p").textContent = paused ? "恢复后重新按住方向键。" : end[1];
    $("resume").textContent = paused ? "恢复通讯" : "重新选择";
  }
  view.render(s);
  visual();
}
function settled() {
  cancelAnimationFrame(raf);
  active.clear();
  sound(
    s.phase === "lost" ? "loss" : s.phase === "ending" ? "win" : s.log.includes("抢修") ? "hurt" : "rune",
  );
  display();
}
function step(t) {
  if (paused || s.phase !== "tune") return;
  elapsed += Math.min(0.068, Math.max(0, (t - last) / 1000));
  last = t;
  const direction = Number(active.has(1)) - Number(active.has(-1));
  while (elapsed >= 1 / 120 && s.phase === "tune") {
    tick(s, 1 / 120, direction);
    elapsed -= 1 / 120;
  }
  if (s.phase !== "tune") {
    settled();
    return;
  }
  visual();
  raf = requestAnimationFrame(step);
}
function start(i) {
  if (!order(s, i)) return;
  sound("select");
  active.clear();
  elapsed = 0;
  display();
  last = performance.now();
  raf = requestAnimationFrame(step);
}
function fire() {
  if (!paused && send(s)) settled();
}
function pause() {
  if (s.phase !== "tune") return;
  paused = !paused;
  active.clear();
  cancelAnimationFrame(raf);
  display();
  if (!paused) {
    last = performance.now();
    raf = requestAnimationFrame(step);
  }
}
function restart() {
  cancelAnimationFrame(raf);
  paused = false;
  active.clear();
  s = begin();
  display();
}
for (const [id, d] of [
  ["left", -1],
  ["right", 1],
]) {
  const b = $(id);
  b.onpointerdown = (e) => {
    if (!paused && e.button === 0) {
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      active.add(d);
    }
  };
  b.onpointerup = b.onlostpointercapture = b.onpointercancel = () => active.delete(d);
  b.oncontextmenu = (e) => e.preventDefault();
}
$("send").onclick = fire;
$("pause").onclick = pause;
$("resume").onclick = () => (paused ? pause() : restart());
$("restart").onclick = restart;
addEventListener("keydown", (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || s.phase !== "tune") return;
  if (e.code === "KeyP" && !e.repeat) pause();
  if (!paused) {
    if (e.code === "KeyA") active.add(-1);
    if (e.code === "KeyD") active.add(1);
    if (e.code === "Space") {
      e.preventDefault();
      if (!e.repeat) fire();
    }
  }
});
addEventListener("keyup", (e) => {
  if (e.code === "KeyA") active.delete(-1);
  if (e.code === "KeyD") active.delete(1);
});
addEventListener("blur", () => {
  if (!paused) pause();
});
display();
