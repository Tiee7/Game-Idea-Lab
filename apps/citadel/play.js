import {
  maps,
  count,
  ready,
  create,
  activate,
  undo,
  launch,
  dodge,
  pause,
  tick,
  save,
  restore,
  complete,
} from "./game.js";
import { build } from "./scene.js";
import { sound } from "../sound.js";
const $ = (id) => document.getElementById(id),
  field = $("field"),
  arena = $("arena"),
  scene = build(field);
const key = "game-idea-lab.citadel-v1";
let open = 0,
  s = create(),
  raf = 0,
  last = 0;
try {
  const data = JSON.parse(localStorage.getItem(key));
  if (data && Number.isInteger(data.open) && maps[data.open]) {
    open = data.open;
    s = restore(data.checkpoint, open) || create(open);
  }
} catch {}
function store() {
  try {
    localStorage.setItem(key, JSON.stringify({ open, checkpoint: save(s) }));
  } catch {}
}
const labels = maps.map((m, i) => {
  const b = document.createElement("button");
  b.textContent = m.name;
  b.onclick = () => restart(i);
  $("stages").append(b);
  return b;
});
function draw() {
  scene.draw(s);
  const m = maps[s.level],
    canArm = complete(s),
    plan = s.status === "plan",
    active = s.status === "wave",
    spent = s.status === "spent",
    won = s.status === "won",
    lost = s.status === "lost",
    paused = s.status === "paused",
    armed = ready(s);
  labels.forEach((b, i) => {
    b.className = i === s.level ? "current" : "";
    b.disabled = i > open || active || i === s.level;
  });
  arena.dataset.status = s.status;
  arena.dataset.ready = armed ? "yes" : "no";
  arena.dataset.level = s.level;
  arena.dataset.wave = s.wave;
  $("line").textContent = "0" + (s.level + 1) + " · " + m.name + "　" + m.cols + " × " + m.rows;
  $("primary").textContent = "接通  " + count(s) + " / " + s.cells.length;
  $("second").textContent =
    plan || spent
      ? "可翻转  " + (m.budget - s.moves.length) + " 次"
      : "第 " + Math.min(m.waves, s.wave + 1) + " / " + m.waves + " 波";
  $("third").textContent = "装甲 " + "◆".repeat(s.hp) + "◇".repeat(3 - s.hp);
  $("signal").textContent = spent
    ? "次数用尽"
    : plan
      ? canArm
        ? "防线就绪"
        : "部署阶段"
      : s.evaded
        ? "已闪避"
        : armed
          ? "立即闪避  " + s.left.toFixed(1)
          : "来袭  " + s.left.toFixed(1);
  $("reset").disabled = false;
  $("pause").disabled = !active;
  $("undo").disabled = !(plan || spent) || !s.moves.length;
  $("activate").disabled = !plan || canArm;
  $("activate").classList.toggle("hot", plan && !canArm);
  $("launch").disabled = !plan || !canArm;
  $("launch").classList.toggle("hot", plan && canArm);
  $("dodge").disabled = !active || s.cooldown > 0 || s.evaded;
  $("dodge").classList.toggle("hot", armed);
  $("notice").hidden = !(paused || won || lost);
  $("result").textContent = paused
    ? "战斗暂停"
    : lost
      ? "指挥车损毁"
      : s.level === maps.length - 1
        ? "全境收复"
        : m.name + " 守住了";
  $("reason").textContent = paused
    ? "返回后从当前倒计时继续。"
    : lost
      ? "等提示变金再按闪避，过早操作会短暂锁定。"
      : "翻转 " + s.moves.length + " 次，抵御 " + m.waves + " 波。剩余装甲 " + s.hp + " 点。";
  $("again").textContent = paused
    ? "继续"
    : lost
      ? "重试阵地"
      : s.level === maps.length - 1
        ? "重返浮冰哨"
        : "扩张阵地";
  const msg = spent
    ? "次数耗尽。撤回一步，或重开本关。"
    : plan
      ? canArm
        ? "全塔接通。点开始防守，警报变金时闪避。"
        : !s.level && !s.moves.length
          ? "先翻转中心格，十字范围内五座炮塔会一起升起。"
          : "点击翻转。白角指示会一起改变的相邻炮位。"
      : armed
        ? "现在闪避！"
        : s.evaded
          ? "指挥车已避开锁定。"
          : s.cooldown
            ? "按早了，短暂冷却中。"
            : s.feedback === "hit"
              ? "装甲受损。下次警报变金再按闪避。"
              : "等待右下警报变金再闪避。";
  if ($("log").textContent !== msg) $("log").textContent = msg;
}
function advance(now) {
  const hp = s.hp,
    w = s.wave,
    was = ready(s);
  tick(s, Math.min(0.17, (now - last) / 1000));
  last = now;
  if (s.status === "won") {
    open = Math.max(open, Math.min(s.level + 1, maps.length - 1));
    sound("win");
  } else if (s.status === "lost") sound("loss");
  else if (w !== s.wave) sound(s.hp < hp ? "hurt" : "parry");
  else if (!was && ready(s)) sound("lock");
  if (w !== s.wave) store();
  draw();
  if (s.status === "wave") raf = requestAnimationFrame(advance);
}
function refresh() {
  cancelAnimationFrame(raf);
  draw();
  store();
  if (s.status === "wave") {
    last = performance.now();
    raf = requestAnimationFrame(advance);
  }
}
function restart(level = s.level) {
  sound("select");
  s = create(level);
  refresh();
}
function turn(i) {
  if (complete(s) || !activate(s, i)) return;
  sound(complete(s) ? "win" : "cast");
  refresh();
}
$("activate").onclick = () => turn(s.focus);
$("launch").onclick = () => {
  if (launch(s)) {
    sound("shot");
    refresh();
  }
};
$("reset").onclick = () => restart();
$("undo").onclick = () => {
  if (undo(s)) {
    sound("select");
    refresh();
  }
};
$("dodge").onclick = () => {
  if (s.status !== "wave" || s.evaded || s.cooldown) return;
  sound(dodge(s) ? "dodge" : "hit");
  draw();
  store();
};
$("pause").onclick = () => {
  pause(s);
  refresh();
};
$("again").onclick = () =>
  s.status === "paused"
    ? $("pause").onclick()
    : restart(s.status === "won" ? (s.level + 1) % maps.length : s.level);
function pick(e) {
  const b = field.getBoundingClientRect();
  return scene.pick(s, (e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height);
}
field.onclick = (e) => (s.status === "wave" ? $("dodge").onclick() : turn(pick(e)));
field.onpointermove = (e) => {
  if (s.status !== "plan" || e.pointerType !== "mouse" || complete(s)) return;
  const i = pick(e);
  if (i !== s.focus && i >= 0) {
    s.focus = i;
    draw();
  }
};
addEventListener("keydown", (e) => {
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
  const key = e.key.toLowerCase(),
    m = maps[s.level];
  if (key === "r") restart();
  else if (key === "p") $("pause").onclick();
  else if (key === " " && s.status === "wave") $("dodge").onclick();
  else if (key === "enter" && s.status === "plan") complete(s) ? $("launch").click() : turn(s.focus);
  else if (key === "z") $("undo").click();
  else if (key.startsWith("arrow") && s.status === "plan") {
    const x = s.focus % m.cols;
    const d = {
      arrowup: -m.cols,
      arrowdown: m.cols,
      arrowleft: x ? -1 : 0,
      arrowright: x === m.cols - 1 ? 0 : 1,
    }[key];
    if (s.focus + d >= 0 && s.focus + d < s.cells.length) {
      s.focus += d;
      draw();
    }
  } else return;
  e.preventDefault();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && s.status === "wave") $("pause").onclick();
});
addEventListener("pagehide", store);
field.addEventListener("webglcontextlost", () => {
  if (s.status === "wave") $("pause").onclick();
});
field.addEventListener("webglcontextrestored", draw);
new ResizeObserver(draw).observe(arena);
draw();
