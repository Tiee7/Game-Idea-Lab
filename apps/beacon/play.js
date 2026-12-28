import { create, toggle, step, shoot, reload, clamp } from "./game.js";
import { sound } from "../sound.js";

const $ = (id) => document.getElementById(id);
const canvas = $("port"),
  stage = canvas.parentElement;
const gl = canvas.getContext("webgl2", {alpha:false,antialias:false,powerPreference:"high-performance"});
const paint = await load();
canvas.addEventListener("webglcontextrestored",()=>requestAnimationFrame(update));
async function load() {
  if (!gl) {
    $("tip").textContent += " · 设备未开启 WebGL 2，使用轻量画面。";
    return (await import("./port.js")).renderer(canvas);
  }
  try {
    const { harbor } = await import("./harbor.js");
    return await harbor(canvas,gl);
  } catch (e) {
    $("log").textContent = "港区素材未能载入，请检查连接后重试。";
    $("start").textContent = "重新加载";
    $("start").disabled = false;
    $("start").onclick = () => location.reload();
    throw e;
  }
}
stage.dataset.engine=gl?"three":"canvas";
let focus = false;
let state = create(),
  last = 0,
  frame,
  aim,
  firing,
  stick;
const keys = new Set();
let side = 0,
  forward = 0;
const running = () => state.status === "running";
if (matchMedia("(pointer: coarse)").matches)
  $("tip").textContent = "左手摇杆移动，右手拖动画面瞄准。按住开火键可连射并左右滑动转向。";

function resetStick() {
  stick = undefined;
  side = forward = 0;
  $("joystick").firstElementChild.style.transform = "";
}
function clear() {
  aim = firing = undefined;
  focus = false;
  if (document.pointerLockElement===canvas) document.exitPointerLock();
  keys.clear();
  resetStick();
}
let lastHud,old;
function notify() {
  const {status, hp, ammo, reload, hit, kills}=state;
  const locks = state.drones.filter(d => d.lock).length;
  if(old && status!=="ready") {
    if (ammo<old.ammo) sound("shot");
    if (reload && !old.reload) sound("reload");
    if (kills>old.kills) sound("kill");
    else if (hit>old.hit) sound("hit");
    if (hp<old.hp) sound("hurt");
    if (hp>old.hp) sound("rune");
    if (locks>old.locks) sound("lock");
    if (status!==old.status && (status==="won" || status==="lost")) sound(status==="won"?"win":"loss");
  }
  old={status,hp,ammo,reload,hit,kills,locks};
}
function update() {
  paint(state, focus || keys.has("ShiftLeft") || keys.has("ShiftRight"));
  notify();
  // Announce real changes only, not every frame of the 3D view.
  const status = state.status;
  const hud = [
    status,
    state.east,
    state.wave,
    state.kills,
    state.ammo,
    !!state.reload,
    state.hp,
    state.repair,
  ].join();
  if (lastHud === hud) return;
  lastHud = hud;
  const play = running(),
    paused = status === "paused",
    ready = status === "ready";
  stage.dataset.status = status;
  $("south").setAttribute("aria-pressed", String(!state.east));
  $("east").setAttribute("aria-pressed", String(state.east));
  $("banner").hidden = play;
  $("start").textContent = ready ? "开始突袭 ▶" : paused ? "继续行动 ▶" : "再次突袭 ↻";
  $("result").textContent =
    { paused: "已暂停", won: "港区安全 · 9 架全歼", lost: "装甲耗尽 · 击落 " + state.kills + " 架" }[
      status
    ] || "";
  $("pause").disabled = !(play || paused);
  $("pause").textContent = paused ? "继续" : "暂停";
  $("reload").disabled = !play || !!state.reload || state.ammo === 8;
  $("fire").disabled = !play;
  $("lock").disabled=!play;
  $("ammo").textContent = state.reload ? "换弹中…" : "弹药 " + state.ammo + " / 8";
  $("kills").textContent = state.kills + " / 9";
  const message = ready
    ? "准备就绪 · 选择入口开始行动"
    : paused
      ? "已暂停 · 继续行动或切换入口重玩"
      : status === "won"
        ? "清剿完成 · 用时 " + state.time.toFixed(1) + " 秒"
        : status === "lost"
          ? "行动结束 · 下次可利用货箱挡住射线"
          : "第 " +
            state.wave +
            " 波　装甲 " +
            state.hp +
            "　" +
            (state.repair ? "维修点可用" : "本波已维修");
  if ($("log").textContent !== message) $("log").textContent = message;
}
function loop(now) {
  let dt = clamp((now-last)/1000,0,0.1);
  last = now;
  const axis = (pos, neg) => Number(keys.has(pos)) - Number(keys.has(neg));
  const input = {
    side: axis("KeyD", "KeyA") + side,
    forward: axis("KeyW", "KeyS") + forward,
    turn: axis("ArrowRight", "ArrowLeft"),
    tilt: gl ? axis("ArrowUp", "ArrowDown") : 0,
    fire: keys.has("Space") || firing !== undefined,
  };
  while (dt > 0) {
    const slice = Math.min(0.025, dt);
    step(state, input, slice);
    dt -= slice;
  }
  update();
  if (running()) frame = requestAnimationFrame(loop);
  else clear();
}
function reset(east = state.east) {
  cancelAnimationFrame(frame);
  clear();
  state = create(east);
  update();
}
function pause() {
  cancelAnimationFrame(frame);
  clear();
  toggle(state);
  update();
  if (running()) {
    last = performance.now();
    frame = requestAnimationFrame(loop);
  }
}
$("start").onclick = () => {
  if (["won", "lost"].includes(state.status)) reset();
  pause();
  const deck = document.querySelector(".deck");
  if (deck.getBoundingClientRect().bottom > innerHeight && matchMedia("(pointer: coarse)").matches) {
    deck.scrollIntoView({block: "start"});
  }
};
$("pause").onclick = pause;
$("south").onclick = () => reset(false);
$("east").onclick = () => reset(true);
$("restart").onclick = () => reset();
// Secondary touches while steering need not produce a compatibility click.
$("reload").onpointerdown = (e) => {
  if (e.pointerType === "touch") reload(state);
};
$("reload").onclick = () => reload(state);
$("fire").onclick = (e) => {
  if (e.detail === 0) shoot(state);
};
const actions = [
  "ShiftLeft", "ShiftRight", "ArrowUp", "ArrowDown",
  "KeyW",
  "KeyS",
  "KeyA",
  "KeyD",
  "KeyR",
  "KeyP",
  "Space",
  "ArrowLeft",
  "ArrowRight",
  "Escape",
];
addEventListener("keydown", (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || !actions.includes(e.code)) return;
  if (e.code === "KeyP" && (running() || state.status === "paused")) {
    if (!e.repeat) pause();
    return;
  }
  if (!running()) {
    if (e.repeat) e.preventDefault();
    return;
  }
  e.preventDefault();
  if (e.code === "Escape") {
    pause();
    return;
  }
  if (e.code === "KeyR") reload(state);
  if (e.code === "Space") shoot(state);
  keys.add(e.code);
});
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("blur", () => {
  if (running()) pause();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && running()) pause();
});

function joystick(e) {
  const rect = $("joystick").getBoundingClientRect();
  const x = e.clientX - rect.left - rect.width / 2,
    y = e.clientY - rect.top - rect.height / 2;
  const r = Math.max(Math.hypot(x, y), 25);
  side = x / r;
  forward = -y / r;
  $("joystick").firstElementChild.style.transform =
    "translate(" + side * 21 + "px," + -forward * 21 + "px)";
}
$("joystick").onpointerdown = (e) => {
  if (!running()) return;
  stick = e.pointerId;
  e.currentTarget.setPointerCapture(e.pointerId);
  joystick(e);
};
$("joystick").onpointermove = (e) => {
  if (e.pointerId === stick) joystick(e);
};
function rotate(dx,dy,speed) {
  const scale = (focus || keys.has("ShiftLeft") || keys.has("ShiftRight")) ? .56 : 1;
  state.player.angle+=dx*speed*scale;
  if (gl) state.player.pitch=clamp((state.player.pitch||0)-dy*speed*scale,-.76,.85);
}
if (!canvas.requestPointerLock || matchMedia("(pointer: coarse)").matches) $("lock").hidden=true;
$("lock").onclick=async()=>{
  if (document.pointerLockElement===canvas) document.exitPointerLock();
  else if(running()) {
    try { await canvas.requestPointerLock(); }
    catch { $("log").textContent="当前窗口无法锁定鼠标，可拖动画面瞄准。"; }
  }
};
document.addEventListener("pointerlockchange",()=>{
  const locked=document.pointerLockElement===canvas;
  $("lock").textContent=locked?"解除锁定":"锁定鼠标";
  aim=firing=undefined;focus=false;
});
document.addEventListener("mousemove",e=>{
  if (running() && document.pointerLockElement===canvas) rotate(e.movementX,e.movementY,.0021);
});
for (const el of [canvas, $("fire")]) {
  el.onpointerdown = (e) => {
    if (!running()) return;
    if (document.pointerLockElement!==canvas) el.setPointerCapture(e.pointerId);
    if (e.button===2) focus=true;
    aim = { id: e.pointerId, x: e.clientX, y:e.clientY };
    if (el === $("fire") || (e.pointerType === "mouse" && e.button === 0)) {
      firing = e.pointerId;
      shoot(state);
    }
  };
  el.onpointermove = (e) => {
    if (!running() || e.pointerId !== aim?.id) return;
    if (document.pointerLockElement===canvas) return;
    rotate(e.clientX-aim.x,e.clientY-aim.y,(e.pointerType==="mouse"?2.42:3.25)/canvas.clientWidth);
    aim.y=e.clientY;
    aim.x = e.clientX;
  };
  el.oncontextmenu = (e) => e.preventDefault();
}
function release(e) {
  if (e.pointerId === stick) resetStick();
  if (e.pointerId === aim?.id) { aim = undefined; focus=false; }
  if (e.pointerId === firing) firing = undefined;
}
for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) addEventListener(name, release);
// Chorded mouse buttons share one pointer; mousedown still fires for the second button.
canvas.addEventListener("mousedown", e=>{
  if(!running())return;
  if(e.button===2)focus=true;
  if(e.button===0){ firing="mouse"; shoot(state); }
});
addEventListener("mouseup",e=>{
  if(e.button===2)focus=false;
  if(e.button===0)firing=undefined;
});
update();
for (const id of ["south", "east", "start", "restart"]) $(id).disabled = false;
