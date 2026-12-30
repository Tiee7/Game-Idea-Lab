import {
  start,
  levels,
  moves,
  reach,
  fire,
  defend,
  advance,
  destination,
  progress,
  shieldWindow,
  width,
  height,
} from "./game.js";
import { boot } from "./scene.js";
import { sound } from "../sound.js";

const $ = (key) => document.getElementById(key);
let s = start(),
  aim = 0,
  scene = null;
let announce = "",
  frozen = false;
const reasons = { late: "错过迎击，装甲 −1", early: "迎击过早，装甲 −1", blocked: "成功拦截" };
const num = (i) => String(i + 1).padStart(2, "0");

function signal(text, active = false) {
  if (announce === text) return;
  announce = text;
  $("signal").textContent = text;
  $("battle").dataset.signal = active ? "live" : "";
  $("fire").classList.toggle("ready", active);
  if (s.phase === "counter") $("fire").textContent = active ? "立即迎击" : "迎击";
}
function aimingNote() {
  const board = levels[s.level],
    choices = moves(s);
  const d = Math.ceil(board.edges[aim].length);
  const locked = board.edges.some((e, i) => !s.taken.includes(i) && e.length > reach(s));
  const hint = locked ? " · 灰色航线超出射程" : "";
  const note = s.result ? reasons[s.result] + "。" : "";
  $("log").textContent = note + "已瞄准 " + d + " 米 · 可选 " + choices.length + " 条航道" + hint;
}
function sync() {
  const board = levels[s.level];
  const aiming = s.phase === "aim",
    options = moves(s);
  const counter = s.phase === "counter",
    won = s.phase === "won";
  const complete = won || s.phase === "lost";
  const number = s.level + 1;
  $("battle").dataset.level = number;
  $("battle").dataset.state = s.phase;
  $("title").textContent = num(s.level) + " / " + board.name;
  $("armor").textContent = "装甲 " + s.armor + " / " + board.armor;
  $("seal").textContent = "城印 " + s.taken.length + " / " + board.edges.length;
  $("range").textContent = "射程 " + reach(s) + " / 340";
  $("end").hidden = !complete;
  $("fire").disabled = !(aiming || counter);
  $("fire").textContent = aiming ? "开炮" : counter ? "迎击" : complete ? "停火" : "跃迁中";
  $("switch").disabled = !aiming || options.length < 2;
  $("reset").disabled = false;
  if (complete) {
    signal("停火");
    const result = won ? "防线守住了" : s.armor ? "航路中断" : "白舰失守";
    $("medal").textContent = board.name + " · " + s.blocked + " 次拦截";
    $("end").querySelector("h2").textContent = result;
    $("end").querySelector("p").textContent = won
      ? s.armor === board.armor
        ? "无伤回收全部城印。"
        : "城印已全部回收。试着挡下每一炮。"
      : s.armor
        ? "仍有城印未回收，试试先走环路。"
        : "弹丸进入斜纹区时再按迎击。";
    $("next").textContent = won ? (number === levels.length ? "从头挑战" : "下一防线") : "再战一次";
    $("log").textContent = result;
    sound(won ? "win" : "loss");
  } else if (aiming) {
    signal("牵引瞄准");
    aimingNote();
  } else if (counter) {
    signal("准备迎击");
    $("log").textContent = "等黑色弹丸飞进斜纹区，点击画面或迎击。";
  } else {
    signal("牵引跃迁");
    $("log").textContent = "牵引炮已发射，回收城印。";
  }
}

function reset(index = s.level) {
  if (!scene) return;
  s = start(index);
  aim = moves(s)[0];
  for (const [i, b] of Array.from($("maps").children).entries())
    b.setAttribute("aria-current", String(i === index));
  scene.reset(s);
  sync();
}
function switchAim(step) {
  if (!scene || s.phase !== "aim") return;
  const choices = moves(s);
  aim = choices[(choices.indexOf(aim) + step + choices.length) % choices.length];
  sound("select");
  aimingNote();
}
function aimPoint(x, y) {
  const options = moves(s);
  const board = levels[s.level];
  let best = 60,
    next = null;
  for (const i of options) {
    const edge = board.edges[i];
    const end = board.nodes[destination(edge, s.node)];
    for (const [px, py] of [end, edge.ore]) {
      const d = Math.hypot(x - px, y - py);
      if (d < best) {
        next = i;
        best = d;
      }
    }
  }
  if (next !== null) {
    aim = next;
    sound("select");
    aimingNote();
  } else $("log").textContent = "请选择炮艇相邻的黑色浮雷或航道另一端的空港。";
}

function respond() {
  scene.impact(s.result);
  sound(s.result === "blocked" ? "parry" : "hurt");
  if (s.phase === "aim") aim = moves(s)[0];
  sync();
}
function act() {
  if (!scene || frozen) return;
  if (s.phase === "aim" && fire(s, aim)) {
    scene.shoot(s, aim);
    sound("shot");
    sync();
  } else if (defend(s)) respond();
}

function tick(dt) {
  const previous = s.phase;
  if (!frozen) advance(s, dt);
  if (s.phase !== previous) {
    if (previous === "counter") respond();
    else {
      scene.collect(s);
      if (s.phase === "counter") sound("shot");
      sync();
    }
  }
  if (s.phase === "counter") {
    const t = progress(s);
    if (t >= shieldWindow[0] && t <= shieldWindow[1]) {
      if (announce !== "立即迎击") sound("lock");
      signal("立即迎击", true);
    } else if (t > shieldWindow[1]) signal("错过窗口");
  }
  return { s, aim };
}
for (const [index, board] of levels.entries()) {
  const b = document.createElement("button");
  b.textContent = num(index);
  b.id = "line-" + (index + 1);
  b.title = board.name;
  b.setAttribute("aria-label", "防线 " + num(index) + " " + board.name);
  b.disabled = true;
  b.onclick = () => {
    sound("select");
    reset(index);
  };
  $("maps").append(b);
}

$("sky").onpointerdown = (e) => {
  if (!scene || !e.isPrimary || e.button !== 0) return;
  if (s.phase === "counter") {
    act();
    return;
  }
  if (s.phase !== "aim") return;
  const rect = $("sky").getBoundingClientRect();
  aimPoint(((e.clientX - rect.x) / rect.width) * width, ((e.clientY - rect.y) / rect.height) * height);
};
$("next").onclick = () => reset(s.phase === "won" ? (s.level + 1) % levels.length : s.level);
$("fire").onclick = act;
$("reset").onclick = () => reset();
$("switch").onclick = () => switchAim(1);
window.addEventListener("keydown", (e) => {
  if (e.altKey || e.metaKey || e.ctrlKey || !scene) return;
  if (["Space", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (e.code === "KeyR") reset();
  if (e.code === "ArrowLeft") switchAim(-1);
  if (e.code === "ArrowRight") switchAim(1);
  if (e.code === "Space") {
    if (!$("end").hidden) $("next").click();
    else act();
  }
});
document.addEventListener("visibilitychange", () => {
  frozen = document.hidden;
});

boot(
  $("sky"),
  (instance) => {
    scene = instance;
    for (const b of $("maps").children) b.disabled = false;
    reset();
  },
  tick,
  () => ($("log").textContent = "雪城素材加载失败，请刷新重试。"),
);
