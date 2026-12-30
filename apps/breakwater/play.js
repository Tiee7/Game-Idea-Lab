import { sound } from "../sound.js";
import { canLink, clamp, create, dt, ports, tick, toggle } from "./game.js";
import { createChart, chartPoint } from "./chart.js";
import { radio, wirePrecision } from "./link.js";
const $ = (id) => document.getElementById(id),
  stage = $("sea"),
  canvas = $("world"),
  hud = $("chart");
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
let s = create(),
  who = 0,
  world = null,
  chart,
  ready = false,
  glLost = false,
  frame = 0,
  elapsed = 0,
  lastSync = 0,
  needUpdate = true;
let tapFire = false,
  tapAim = null,
  leftHand = null,
  aim = null,
  pressed = false,
  pulsed = false,
  moving = { x: 0, z: 0 };
const keys = new Set(),
  held = new Map();
const stick = stage.querySelector(".stick");
const local = () => s.boats[who];
const readyForAction = () => ready && !glLost && s.status === "live";
const title = () => (s.hard ? "强袭" : "标准");
function clean() {
  tapFire = false;
  tapAim = null;
  leftHand = null;
  aim = null;
  pressed = pulsed = false;
  moving = { x: 0, z: 0 };
  keys.clear();
  held.clear();
  stick.hidden = true;
  for (const id of ["push", "fire", "pulse"]) $(id).classList.remove("on");
}
function padDown(id) {
  return [...held.values()].includes(id);
}
function controls() {
  const delta = (pos, neg) => Number(keys.has(pos)) - Number(keys.has(neg));
  const fn = delta("KeyD", "KeyA") + delta("ArrowRight", "ArrowLeft");
  const ver = delta("KeyS", "KeyW") + delta("ArrowDown", "ArrowUp");
  return {
    x: clamp(fn + moving.x, -1, 1),
    z: clamp(ver + moving.z, -1, 1),
    push: keys.has("KeyE") || padDown("push"),
    fire: tapFire || pressed || keys.has("Space") || padDown("fire"),
    aim: pressed ? aim : tapAim,
    pulse: pulsed,
  };
}
function syncNow() {
  if (!net.connected) return;
  net.send(s, controls());
  lastSync = performance.now();
  if (!net.host) {
    pulsed = tapFire = false;
    tapAim = null;
  }
}
function reset(hard = s.hard, go = false) {
  clean();
  s = create(hard, net.connected);
  if (go) toggle(s);
  refresh();
  syncNow();
}
function pause() {
  if (s.status !== "live") return;
  clean();
  if (!net.host) {
    net.stop();
    return;
  }
  toggle(s);
  refresh();
  syncNow();
}
function launch() {
  if (!ready || glLost) return;
  if (s.status === "live") return pause();
  if (!net.host) return;
  if (s.status === "won" || s.status === "lost") return reset(s.hard, true);
  clean();
  toggle(s);
  sound("lock");
  refresh();
  syncNow();
}
function commandAvailable() {
  const enabled = ready && !glLost && net.host;
  $("launch").disabled = !ready || glLost || (!net.host && s.status !== "live");
  $("reset").disabled = !enabled;
  for (const id of ["normal", "hard"]) $(id).disabled = !enabled || ["live", "paused"].includes(s.status);
}
function recordKey() {
  return "breakwater-1-" + (s.hard ? "h" : "n") + "-" + s.boats.length;
}
function records(save = false) {
  let value;
  try {
    value = Number(localStorage.getItem(recordKey()));
    if (save && (!value || s.time < value)) {
      localStorage.setItem(recordKey(), String(s.time));
      value = s.time;
    }
  } catch {}
  $("best").textContent = value > 0 ? value.toFixed(2) + " 秒" : "—";
}
function write(el, txt) {
  if (el.textContent !== txt) el.textContent = txt;
}
function refresh() {
  frame = performance.now();
  elapsed = 0;
  needUpdate = true;
  stage.dataset.status = s.status;
  if (!ready) return;
  const live = s.status === "live",
    end = s.status === "lost" || s.status === "won";
  const peer = !net.host;
  $("role").textContent = net.connected
    ? peer
      ? "双人 · 青艇"
      : "双人 · 黄艇"
    : world
      ? "单人作战"
      : "平面海图";
  $("normal").setAttribute("aria-pressed", String(!s.hard));
  $("hard").setAttribute("aria-pressed", String(s.hard));
  $("launch").textContent = live
    ? "暂停　Ⅱ"
    : peer
      ? "等待房主指挥"
      : s.status === "paused"
        ? "继续护航"
        : end
          ? "再战一局"
          : "开始护航　▶";
  commandAvailable();
  $("bars").replaceChildren(...Array.from({ length: s.max }, () => document.createElement("i")));
  $("veil").hidden = !(end || s.status === "paused" || glLost);
  $("again").hidden = glLost || peer || $("veil").hidden;
  $("again").textContent = end ? "再战一局" : "继续护航";
  $("resultCode").textContent =
    title() + "　/　" + (s.status === "won" ? "COMPLETE" : end ? "ABORTED" : "STANDBY");
  $("resultTitle").textContent = glLost
    ? "海图恢复中"
    : s.status === "won"
      ? "六枚核心全部入港"
      : s.status === "paused"
        ? "护航已暂停"
        : !s.hp
          ? "防护盾耗尽"
          : "潮窗关闭";
  $("resultDesc").textContent = end
    ? "入港 " +
      s.stock.reduce((a, b) => a + b, 0) +
      "/6　击落 " +
      s.kills +
      " 架　用时 " +
      wirePrecision(s.time).toFixed(1) +
      " 秒"
    : peer
      ? "等待房主继续任务"
      : "所有航道与敌机已冻结";
  records(s.status === "won" && net.host);
  update();
}
function update() {
  const b = local(),
    live = readyForAction();
  const sec = Math.max(0, Math.ceil(wirePrecision(s.left)));
  write(
    $("clock"),
    String(Math.floor(sec / 60)).padStart(2, "0") + ":" + String(sec % 60).padStart(2, "0"),
  );
  $("clock").parentElement.classList.toggle("urgent", sec <= 15);
  write($("hp"), String(s.hp));
  $("defence").setAttribute("aria-label", "护盾 " + s.hp + " / " + s.max);
  $("defence").style.color = s.hp < 3 ? "#ff896b" : "";
  [...$("bars").children].forEach((el, i) => el.classList.toggle("off", i >= s.hp));
  write($("total"), s.stock.reduce((a, b) => a + b, 0) + " / 6");
  for (const [i, row] of [...$("list").children].entries()) {
    const done = s.stock[i] === ports[i].quota,
      active = s.zone === i && !done;
    row.className = done ? "done" : active ? "active" : "";
    write(row.querySelector("b"), done ? "✓ 2 / 2" : active ? "0 / 2" : "未开放");
    row.querySelector("i").style.width = (active ? s.progress * 100 : 0) + "%";
  }
  const u = controls();
  for (const id of ["push", "fire", "pulse"]) {
    $(id).disabled = !live || (id === "pulse" && !s.pulses);
    $(id).classList.toggle("on", live && (u[id] || (id === "pulse" && s.pulse?.age < 0.36)));
  }
  $("heat").style.width = Math.round(b.heat * 100) + "%";
  $("heat").style.background = b.jam ? "#ff6049" : "";
  write($("fire").querySelector("span"), b.jam ? "过热" : "开火");
  write($("qty"), String(s.pulses));
  const danger = s.drones.some((d) => d.lock);
  let note = "推送时本艇无法开火。遇到红色锁定，松开推送反击，或用干扰脉冲。";
  if (live) {
    if (danger) note = "敌机正在锁定。按住开火打断瞄准，或用干扰脉冲保护附近的核心。";
    else if (s.movers === who) note = "成组推送中。松开即可停靠反击，当前进度会保留。";
    else if (s.movers >= 0) note = "友艇正在推送。保持火力，替同伴拦截附近的无人机。";
    else if (!canLink(s, b)) note = "驶向 " + "ABC"[s.zone] + " 区黄色货箱，进入虚线圈后按住推送。";
    else if (!s.drones.some((d) => d.hp && !d.stun))
      note = "航线暂时安全，按住推送把两枚核心一起送进泊位。";
    else note = "按住开火消灭红色无人机，再按住推送。过热时需等待冷却。";
  } else if (s.status === "won") note = "三座码头配额已满。试试保留干扰脉冲，缩短护航时间。";
  else if (s.status === "lost") note = "推送时留意红色瞄准线。先击落正在锁定的目标，再靠近货箱。";
  write($("log"), note);
  const feed =
    s.damage > 0
      ? "护盾受损 −1"
      : s.ttl > 0
        ? s.notice
        : b.jam > 0
          ? "舰炮过热 · 冷却中"
          : u.push && !canLink(s, b)
            ? "靠近黄色货箱再推送"
            : b.drive && danger
              ? "锁定来袭 · 松开反击或按 Q 干扰"
              : "";
  $("feed").hidden = !feed || !live;
  if (feed) write($("feed"), feed);
  stage.dataset.mover = String(s.movers);
  stage.dataset.port = String(s.zone);
  stage.dataset.aim = String(danger);
  stage.dataset.kills = String(s.kills);
  stage.dataset.burst = String(b.burst > 0);
  stage.dataset.link = String(canLink(s, b));
  stage.dataset.clear = String(!s.drones.some((d) => d.hp));
  stage.dataset.towing = String(s.movers !== -1 && s.progress >= 0.52);
  stage.dataset.engine = world ? "three" : "flat";
  stage.dataset.crew = String(s.boats.length);
}
const net = radio({
  join(host) {
    who = host ? 0 : 1;
    clean();
    s = create(s.hard, true);
    refresh();
    syncNow();
    sound("lock");
  },
  leave() {
    who = 0;
    clean();
    s.boats.length = 1;
    s.movers = -1;
    s.boats[0].drive = false;
    for (const d of s.drones) if (d.lock?.to === 1) d.lock = null;
    if (s.status === "live") s.status = "paused";
    refresh();
  },
  pause,
  sync(data) {
    const statusChange = data.status !== s.status || data.hard !== s.hard;
    const last = s;
    s = data;
    if (statusChange) {
      clean();
      refresh();
    }
    sounds(
      last.hp,
      last.kills,
      last.zone,
      last.pulses,
      last.status,
      last.boats.map((b) => b.burst),
    );
    if (s.status === "live" && (document.hidden || glLost)) pause();
    needUpdate = true;
  },
});
$("together").addEventListener("click", () => {
  const target = document.querySelector(".partner");
  pause();
  target.open = true;
  target.scrollIntoView({ block: "center", behavior: reduced ? "instant" : "smooth" });
});
$("launch").onclick = $("again").onclick = launch;
$("reset").onclick = () => reset();
$("hard").onclick = () => reset(true);
$("normal").onclick = () => reset(false);
for (const id of ["fire", "push", "pulse"]) {
  const el = $(id);
  el.onpointerdown = (e) => {
    if (!readyForAction() || el.disabled) return;
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    held.set(e.pointerId, id);
    if (id === "pulse") pulsed = true;
    if (id === "fire") tapFire = true;
    if (!net.host) syncNow();
  };
  el.onpointerup =
    el.onpointercancel =
    el.onlostpointercapture =
      (e) => {
        if (held.delete(e.pointerId) && !net.host) syncNow();
      };
  el.oncontextmenu = (e) => e.preventDefault();
  el.addEventListener("click", (e) => {
    if (e.detail === 0 && readyForAction()) {
      if (id === "pulse") pulsed = true;
      else if (held.has(id)) held.delete(id);
      else held.set(id, id);
    }
  });
}
function pointer(e) {
  const r = stage.getBoundingClientRect(),
    x = e.clientX - r.left,
    y = e.clientY - r.top;
  if (e.pointerType === "mouse") {
    aim = chartPoint(x / r.width, y / r.height, 1.43);
    if (!pressed) aim = null;
  } else if (leftHand?.id === e.pointerId) {
    const dx = x - leftHand.x,
      dz = y - leftHand.z,
      scale = Math.max(27, Math.hypot(dx, dz));
    moving = { x: dx / scale, z: dz / scale };
    stick.firstChild.style.transform =
      "translate(calc(-50% + " + moving.x * 27 + "px),calc(-50% + " + moving.z * 27 + "px))";
  }
}
canvas.onpointerdown = (e) => {
  if (!readyForAction()) return;
  e.preventDefault();
  if (e.pointerType === "mouse") {
    if (e.button === 2) held.set(e.pointerId, "push");
    else pressed = true;
  } else {
    if (leftHand) return;
    const r = stage.getBoundingClientRect();
    leftHand = { x: e.clientX - r.left, y: e.clientY - r.top, id: e.pointerId };
    stick.style.left = leftHand.x + "px";
    stick.style.top = leftHand.y + "px";
    stick.hidden = false;
  }
  canvas.setPointerCapture(e.pointerId);
  pointer(e);
  if (pressed) {
    tapFire = true;
    tapAim = aim;
  }
};
canvas.onpointermove = pointer;
canvas.onpointercancel =
  canvas.onpointerup =
  canvas.onlostpointercapture =
    (e) => {
      if (e.pointerType === "mouse") {
        pressed = false;
        aim = null;
        held.delete(e.pointerId);
      }
      if (leftHand?.id === e.pointerId) {
        leftHand = null;
        stick.hidden = true;
        moving = { x: 0, z: 0 };
      }
    };
canvas.oncontextmenu = (e) => e.preventDefault();
const actionCodes = new Set([
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "KeyE",
  "KeyQ",
  "Space",
  "KeyP",
  "KeyR",
]);
window.addEventListener("keydown", (e) => {
  if (
    document.querySelector("dialog[open]") ||
    e.target.closest?.("input,textarea,.partner,select") ||
    e.altKey ||
    e.metaKey ||
    e.ctrlKey ||
    !ready ||
    glLost
  )
    return;
  if (!actionCodes.has(e.code)) return;
  if (e.code === "Space" && s.status !== "live") return;
  e.preventDefault();
  if (e.repeat) return;
  if (e.code === "KeyP") {
    if (s.status === "paused" || s.status === "live") launch();
    return;
  }
  if (e.code === "KeyR" && net.host) {
    reset(s.hard, true);
    return;
  }
  if (!readyForAction()) return;
  keys.add(e.code);
  if (e.code === "KeyQ") pulsed = true;
  if (e.code === "Space") tapFire = true;
  if (!net.host) syncNow();
});
addEventListener("keyup", (e) => {
  if (keys.delete(e.code) && !net.host) syncNow();
});
function hide() {
  clean();
  pause();
}
window.addEventListener("blur", hide);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) hide();
});
window.addEventListener("resize", () => (needUpdate = true));
canvas.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  glLost = true;
  hide();
  refresh();
});
canvas.addEventListener("webglcontextrestored", () => {
  glLost = false;
  refresh();
});
function sounds(hp, kills, zone, pulses, phase, bursts) {
  if (phase === "live" && s.status !== "live")
    sound(s.status === "won" ? "win" : s.status === "lost" ? "loss" : "select");
  else if (s.hp < hp) sound("hurt");
  else if (s.kills > kills) sound("kill");
  else if (s.zone !== zone) sound("win");
  else if (s.pulses < pulses) sound("cast");
  else if (s.boats.some((b, i) => b.burst > bursts[i])) sound("shot");
}
function paint() {
  if (glLost || !canvas.clientWidth) return;
  const t = reduced ? 0 : s.time;
  if (world) world(s, t);
  chart(s, t, who, aim);
  needUpdate = false;
}
function animate(now) {
  const delta = clamp((now - frame) / 1000, 0, 0.16);
  frame = now;
  if (readyForAction()) {
    if (net.host) {
      elapsed += delta;
      const { hp, kills, zone, pulses, status } = s,
        bursts = s.boats.map((b) => b.burst);
      while (elapsed >= dt && readyForAction()) {
        tick(s, [controls(), net.second()]);
        pulsed = tapFire = false;
        tapAim = null;
        elapsed -= dt;
      }
      sounds(hp, kills, zone, pulses, status, bursts);
      if (status !== s.status) {
        clean();
        refresh();
        syncNow();
      }
      needUpdate = true;
    }
    if (now - lastSync > 95) syncNow();
  }
  if (needUpdate) {
    update();
    paint();
  }
  requestAnimationFrame(animate);
}
async function boot() {
  try {
    const gl = canvas.getContext("webgl2", { antialias: true, powerPreference: "high-performance" });
    if (gl) world = (await import("./sea.js")).oceanView(canvas, gl);
  } catch (err) {
    console.warn("3D sea unavailable, using the tactical chart", err);
  }
  chart = createChart(hud, !world);
  paint();
  ready = true;

  refresh();
  requestAnimationFrame(animate);
}
boot();
