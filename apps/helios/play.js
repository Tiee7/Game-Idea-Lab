import {
  begin,
  range,
  matched,
  bonus,
  tint,
  canFire,
  charge,
  windowSize,
  rotate,
  color,
  cast,
  shoot,
  pause,
  advance,
  hp,
} from "./game.js";
import { createScene } from "./scene.js";
import { sound } from "../sound.js";

const $ = (id) => document.getElementById(id),
  arena = $("arena");
const scene = createScene($("view"), $("spells"));
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const seals = Array.from({ length: hp }, () => $("seals").appendChild(document.createElement("i")));
const glyph = ["◎ 日金", "◇ 月青"];
const pad = (n) => String(n).padStart(2, "0");
let s = begin(),
  frame,
  last = 0,
  yaw = 0,
  target = 0,
  cue = false;

function show() {
  const plan = s.status === "plan",
    moving = s.status === "cast",
    end = ["lost", "won"].includes(s.status);
  const armed = canFire(s),
    ok = matched(s);
  const inc = range(s);
  arena.dataset.status = s.status;
  arena.dataset.gate = armed ? "yes" : "no";
  arena.dataset.turn = s.turn;
  arena.dataset.expanded = s.expanded ? "yes" : "no";
  arena.dataset.matched = ok ? "yes" : "no";
  $("round").textContent = pad(s.turn + 1) + " / 08";
  $("ink").textContent = s.ink - Number(plan && s.paint !== s.original);
  $("shield").textContent = glyph[s.paint];
  $("shield").className = s.paint ? "moon" : "sun";
  $("left").disabled = !plan || s.offset <= -inc;
  $("right").disabled = !plan || s.offset >= inc;
  $("color").disabled = !plan || !s.ink;
  $("color").textContent = s.paint === s.original ? "换色" : "撤销";
  $("action").disabled = !plan && (!moving || s.hit || s.cooldown > 0);
  $("action").classList.toggle("lit", armed);
  $("action").textContent = plan ? "迎战 ▶" : s.hit ? "已蓄力" : s.cooldown ? "冷却中" : "回击";
  $("reset").disabled = false;
  $("pause").disabled = !moving;
  $("notice").hidden = !end && s.status !== "pause";
  $("timing").hidden = !moving;
  $("target").style.width = (windowSize(s) / charge(s)) * 100 + "%";
  $("runner").style.right = (s.left / charge(s)) * 100 + "%";
  seals.forEach((seal, i) => (seal.className = i < s.health ? "" : "spent"));
  const tip = ok ? (bonus(s) ? "同色 · 双倍" : "同色 · 安全") : "异色 · 危险";
  $("tipline").textContent = plan
    ? tip + "　" + glyph[tint(s)]
    : moving
      ? "弹幕来袭　" + glyph[tint(s)]
      : "战况 · " + s.reflected + " 次回击";
  $("cue").textContent = plan
    ? tip
    : moving
      ? s.hit
        ? "蓄力完成"
        : s.cooldown
          ? "出手过早"
          : armed
            ? "现在回击！"
            : "等待金光"
      : s.status === "return"
        ? s.hit
          ? "反射"
          : "吸收"
        : "";
  if (end || s.status === "pause") {
    const paused = s.status === "pause";
    $("result").textContent = paused ? "战斗暂停" : s.status === "won" ? "日轮复明" : "守护中断";
    $("reason").textContent = paused
      ? "继续时从当前节拍恢复。"
      : s.status === "won"
        ? "用 " + (s.turn + 1) + " 轮击碎全部命印。"
        : s.feedback === "broken"
          ? "异色贯穿了护盾。先旋转选段，或给核心换色。"
          : "八轮已过，星标环段可造成双倍伤害。";
    $("again").textContent = paused ? "继续" : "再战一局";
  }
  const message = !ok
    ? "弹幕与核心异色，迎战会失败。先旋转或换色。"
    : bonus(s)
      ? "此处是星标环段，成功回击可击碎两枚命印。"
      : s.feedback === "expand"
        ? "外环已扩张，现在每轮最多可转两格。"
        : s.feedback === "miss"
          ? "挡下了弹幕。下次等金光亮起再出手。"
          : s.feedback === "hit"
            ? "成功反射，命印破碎。观察下一轮弹幕颜色。"
            : s.feedback === "double"
              ? "双倍命中，两枚命印同时破碎。"
              : "战术阶段不限时。最下方的符号代表将要命中的弹幕。";
  $("log").textContent =
    (scene.webgl ? "" : "简化环阵 · ") +
    (plan
      ? message
      : moving
        ? s.hit
          ? "蓄力完成，等待触发。"
          : s.cooldown
            ? "过早出手。冷却后可再试。"
            : armed
              ? "现在按空格或点回击！"
              : "等白色指针进入金色区域再回击。"
        : s.status === "return"
          ? "核心已挡下弹幕。"
          : "已反射 " + s.reflected + " 次。");
  if (armed && !cue) sound("lock");
  cue = armed;
}

function paint() {
  scene.draw(s, yaw);
  show();
}
function schedule() {
  cancelAnimationFrame(frame);
  last = performance.now();
  frame = requestAnimationFrame(tick);
}
function tick(now) {
  const dt = Math.min(0.125, Math.max(0, (now - last) / 1000));
  last = now;
  const prior = s.status;
  advance(s, dt);
  if (prior !== s.status) {
    sound(
      {
        return: s.hit ? "parry" : "dodge",
        plan: s.reflected ? "hit" : "select",
        won: "win",
        lost: "loss",
      }[s.status],
    );
  }
  if (Math.abs(target - yaw) < 0.005 || reduced) yaw = target;
  else yaw += (target - yaw) * (1 - Math.exp(-18 * dt));
  paint();
  if (["cast", "return"].includes(s.status) || Math.abs(target - yaw) > 0.0001)
    frame = requestAnimationFrame(tick);
}
function pivot(step) {
  if (!rotate(s, step)) return;
  target += (step * Math.PI) / 6;
  sound("select");
  show();
  schedule();
}
function dye() {
  if (!color(s)) return;
  sound("cast");
  paint();
}
function fight() {
  if (cast(s)) {
    sound("dodge");
    if (arena.getBoundingClientRect().bottom + 96 > innerHeight)
      arena.previousElementSibling.scrollIntoView({ block: "start" });
    schedule();
  } else if (s.status === "cast" && !s.hit && !s.cooldown) {
    sound(shoot(s) ? "cast" : "select");
  } else return;
  paint();
}
function hold() {
  if (!["pause", "cast"].includes(s.status)) return;
  pause(s);
  cancelAnimationFrame(frame);
  paint();
  if (s.status === "cast") schedule();
}
function restart() {
  cancelAnimationFrame(frame);
  s = begin();
  target = yaw = 0;
  cue = false;
  paint();
}
$("left").onclick = () => pivot(-1);
$("right").onclick = () => pivot(1);
$("color").onclick = dye;
$("action").onclick = fight;
$("pause").onclick = hold;
$("reset").onclick = restart;
$("again").onclick = () => (s.status === "pause" ? hold() : restart());
addEventListener("keydown", (e) => {
  if (e.altKey || e.metaKey || e.ctrlKey || e.repeat) return;
  if (["Space", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
  if (e.code === "KeyP") hold();
  if (e.code === "Space") s.status === "pause" ? hold() : fight();
  if (e.code === "KeyC") dye();
  if (e.code === "ArrowLeft") pivot(-1);
  if (e.code === "ArrowRight") pivot(1);
});
addEventListener("blur", () => {
  if (s.status === "cast") hold();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && s.status === "cast") hold();
});
$("view").addEventListener("webglcontextlost", () => {
  if (s.status === "cast") hold();
});
$("view").addEventListener("webglcontextrestored", paint);
new ResizeObserver(() => {
  scene.resize();
  paint();
}).observe(arena);
paint();
