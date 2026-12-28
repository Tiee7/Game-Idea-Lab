import { begin, action, tick, danger, step, guards } from "./game.js";
import { renderer } from "./duel.js";
import { sound } from "../sound.js";

const $ = (sel) => document.querySelector(sel);
const draw = renderer($("canvas"));
$("canvas").addEventListener("webglcontextrestored",()=>requestAnimationFrame(render));
const keys = new Set();
const stick = $("#stick");
let state, previous, lag, pointer, dx, dz;
let impact = 0;
const playing = () => state.status === "playing";
const actions = ["slash", "dodge", "parry"];
function resetStick() {
  dx = dz = 0;
  pointer = null;
  stick.firstElementChild.style.transform = "";
}
function clearInput() {
  keys.clear();
  resetStick();
}
function direction() {
  const pressed = (a, b) => +(keys.has(a) || keys.has(b));
  return [
    dx || pressed("KeyD", "ArrowRight") - pressed("KeyA", "ArrowLeft"),
    dz || pressed("KeyW", "ArrowUp") - pressed("KeyS", "ArrowDown"),
  ];
}
function attack(key) {
  if (action(state, key, ...direction())) sound(key === "parry" ? "select" : key);
}
function caption(selector, text) {
  const el = $(selector);
  if (el.textContent !== text) el.textContent = text;
}
function render() {
  const f = state.foe,
    won = state.status === "won",
    lost = state.status === "lost";
  const pause = state.status === "paused",
    ready = state.status === "ready";
  const lit = f.phase === "windup" && f.timer <= danger;
  $("#court").dataset.phase = f.phase;
  $("#court").dataset.state = state.status;
  $("#court").dataset.action = state.action;
  $("#court").dataset.lit = lit;
  $("#parry").classList.toggle("lit", lit);
  $("#launch").hidden = playing();
  caption("#launch", ready ? "进入剑庭" : pause ? "继续" : "再次挑战");
  $("#pause").disabled = !playing() && !pause;
  caption("#pause", pause ? "继续" : "暂停");
  $("#restart").disabled = ready;
  $("#result").hidden = ready || playing();
  caption("#result", pause ? "对决暂停" : won ? "三关尽破" : "挑战失败");
  for (const key of actions) {
    const btn = $("#" + key);
    btn.disabled = !playing() || f.phase === "defeated" || state[key] > 0;
    btn.classList.toggle("busy", state.remaining > 0);
  }
  caption("#voyage", "第 " + (state.round + 1) + " 关 · " + guards[state.round].name);
  const msg =
    lost || won
      ? "命中 " + state.hits + " 次 · 弹反 " + state.deflects + " 次"
      : lit
        ? "金光！现在可以弹反"
        : state.message;
  caption("#log", msg);
  draw(state, playing() && direction().some(Boolean));
}
function frame(time) {
  if (!playing()) return;
  // Avoid skipping through the entire parry cue on a slow device. Both
  // fighters advance by the same fixed number of simulation steps.
  const delta = Math.min(1 / 20, Math.max(0, (time - previous) / 1000));
  if (impact > 0) impact -= delta;
  else lag += delta;
  previous = time;
  const [x, z] = direction();
  while (lag >= step) {
    const flash = state.flash;
    tick(state, x, z);
    if (state.flash > flash) {
      const fx = state.effect;
      if (fx === "counter") {
        sound("parry");
        impact = 0.09;
      } else if (fx === "hit" || fx === "hurt") {
        impact = 0.05;
        sound(fx);
      }
      if (state.status === "won") sound("win");
      if (state.status === "lost") sound("loss");
    }
    lag -= step;
  }
  render();
  if (playing()) frameId = requestAnimationFrame(frame);
}
let frameId;
function run(reset = false) {
  if (playing() && !reset) return;
  if (reset || state.status !== "paused") state = begin();
  clearInput();
  state.status = "playing";
  previous = performance.now();
  impact = 0;
  lag = 0;
  render();
  cancelAnimationFrame(frameId);
  frameId = requestAnimationFrame(frame);
}
function pause() {
  if (state.status === "paused") run();
  else if (playing()) {
    cancelAnimationFrame(frameId);
    state.status = "paused";
    clearInput();
    render();
  }
}
$("#launch").onclick = () => run();
$("#restart").onclick = () => run(true);
$("#pause").onclick = pause;
for (const key of actions) {
  const button = $("#" + key);
  // A second finger on an action may not generate a click while moving.
  button.onpointerdown = (e) => {
    if (e.button === 0) attack(key);
  };
  button.onclick = (e) => {
    if (e.detail === 0) attack(key);
  };
}
window.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === "KeyP" && !e.repeat) return pause();
  if (!playing()) return;
  const key = { KeyJ: "slash", KeyK: "dodge", KeyL: "parry" }[e.code];
  if (key && !e.repeat) attack(key);
  if (/^Arrow|^Key[WASD]$/.test(e.code)) {
    e.preventDefault();
    keys.add(e.code);
  }
});
window.addEventListener("keyup", (e) => keys.delete(e.code));
window.addEventListener("blur", () => {
  if (playing()) pause();
});
function drag(e) {
  if (pointer !== e.pointerId) return;
  const rect = stick.getBoundingClientRect();
  const x = e.clientX - rect.x - rect.width / 2,
    y = e.clientY - rect.y - rect.height / 2;
  const d = Math.hypot(x, y);
  dx = d > 5 ? x / d : 0;
  dz = d > 5 ? -y / d : 0;
  const offset = Math.min(d, rect.width / 3);
  stick.firstElementChild.style.transform = "translate(" + dx * offset + "px," + -dz * offset + "px)";
}
stick.onpointerdown = (e) => {
  if (!playing() || pointer !== null || e.button !== 0) return;
  pointer = e.pointerId;
  stick.setPointerCapture(pointer);
  drag(e);
};
stick.onpointermove = drag;
stick.onlostpointercapture = (e) => {
  if (pointer === e.pointerId) resetStick();
};
state = begin();
state.status = "ready";
render();
