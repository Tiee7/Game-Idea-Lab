import "../game-guide.js";
import { create, step } from "./game.js";

const $ = (id) => document.getElementById(id);
let state = create();
let mode = "ready";

function render() {
  $("score").textContent = String(state.score);
  $("status").textContent =
    mode === "paused" ? "已暂停" : state.won ? "完成" : state.over ? "失败" : mode === "running" ? "进行中" : "待开局";
  $("prompt").textContent = state.message;
  $("start").hidden = mode !== "ready";
  $("safe").hidden = $("risk").hidden = mode !== "running" || state.over || state.won;
  $("pause").disabled = mode === "ready" || state.over || state.won;
  $("pause").setAttribute("aria-pressed", String(mode === "paused"));
}

function act(action) {
  if (mode !== "running") return;
  state = step(state, action);
  render();
}

$("start").onclick = () => {
  mode = "running";
  render();
};
$("reset").onclick = () => {
  state = create();
  mode = "running";
  render();
};
$("pause").onclick = () => {
  if (mode === "running") mode = "paused";
  else if (mode === "paused") mode = "running";
  render();
};
$("safe").onclick = () => act("safe");
$("risk").onclick = () => act("risk");

render();
$("start").disabled = false;
$("start").textContent = "开始游戏";
