import { create, toggle, step, shoot, reload, phaseShift, clamp } from "./game.js";
import { renderer } from "./port.js";

const $ = (id) => document.getElementById(id);
const canvas = $("port"),
  stage = canvas.parentElement;
const paint = renderer(canvas);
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
  $("tip").textContent = "左手摇杆移动，右手拖动画面瞄准。点相位键切换弹色；广播会让最近敌人锁定你。";

function resetStick() {
  stick = undefined;
  side = forward = 0;
  $("joystick").firstElementChild.style.transform = "";
}
function clear() {
  aim = firing = undefined;
  keys.clear();
  resetStick();
}
let lastHud;
function update() {
  paint(state);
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
    state.phase,
    !!state.phaseCooldown,
    state.notice,
    state.noticeTime > 0,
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
  $("start").textContent = ready ? "守住前哨 ▶" : paused ? "继续行动 ▶" : "再次部署 ↻";
  $("result").textContent =
    { paused: "已暂停", won: "前哨守住 · 9 架全歼", lost: "中继失守 · 击落 " + state.kills + " 架" }[
      status
    ] || "";
  $("pause").disabled = !(play || paused);
  $("pause").textContent = paused ? "继续" : "暂停";
  $("reload").disabled = !play || !!state.reload || state.ammo === 8;
  $("fire").disabled = !play;
  $("phase").disabled = !play || !!state.phaseCooldown || !!state.reload;
  $("phase").textContent = state.phase === "cyan" ? "青相位 Q" : "琥珀相位 Q";
  $("phase").dataset.phase = state.phase;
  $("ammo").textContent = state.reload ? "换弹中…" : "弹药 " + state.ammo + " / 8";
  $("kills").textContent = state.kills + " / 9";
  const message = ready
    ? "准备就绪 · 选择入口开始守点"
    : paused
      ? "已暂停 · 继续行动或切换入口重玩"
      : status === "won"
        ? "清剿完成 · 用时 " + state.time.toFixed(1) + " 秒"
        : status === "lost"
          ? "行动结束 · 下次可利用货箱挡住射线"
          : state.noticeTime > 0
            ? state.notice
            : "第 " +
            state.wave +
            " 波　装甲 " +
            state.hp +
            "　" +
            (state.repair ? "维修点可用" : "本波已维修");
  if ($("log").textContent !== message) $("log").textContent = message;
}
function loop(now) {
  let dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const axis = (pos, neg) => Number(keys.has(pos)) - Number(keys.has(neg));
  const input = {
    side: axis("KeyD", "KeyA") + side,
    forward: axis("KeyW", "KeyS") + forward,
    turn: axis("ArrowRight", "ArrowLeft"),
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
$("phase").onclick = () => {
  phaseShift(state);
  update();
};
const actions = [
  "KeyW",
  "KeyS",
  "KeyA",
  "KeyD",
  "KeyR",
  "KeyQ",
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
  if (e.code === "KeyQ") {
    if (!e.repeat) phaseShift(state);
    update();
    return;
  }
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
for (const el of [canvas, $("fire")]) {
  el.onpointerdown = (e) => {
    if (!running()) return;
    el.setPointerCapture(e.pointerId);
    aim = { id: e.pointerId, x: e.clientX };
    if (el === $("fire") || (e.pointerType === "mouse" && e.button === 0)) {
      firing = e.pointerId;
      shoot(state);
    }
  };
  el.onpointermove = (e) => {
    if (!running() || e.pointerId !== aim?.id) return;
    const diff = clamp((e.clientX - aim.x) / canvas.clientWidth, -1, 1);
    state.player.angle += diff * (e.pointerType === "mouse" ? 2.42 : 3.25);
    aim.x = e.clientX;
  };
  el.oncontextmenu = (e) => e.preventDefault();
}
function release(e) {
  if (e.pointerId === stick) resetStick();
  if (e.pointerId === aim?.id) aim = undefined;
  if (e.pointerId === firing) firing = undefined;
}
for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) addEventListener(name, release);
update();
for (const id of ["south", "east", "start", "restart"]) $(id).disabled = false;
