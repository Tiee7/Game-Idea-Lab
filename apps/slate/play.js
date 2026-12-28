import { sound } from "../sound.js";
import {
  advance,
  allowed,
  levels,
  select,
  shift,
  parry,
  launch,
  start,
  titles,
  windowState,
} from "./game.js";
import { boot } from "./scene.js";

const $ = (id) => document.getElementById(id);
let s = start(),
  stage,
  paused = false,
  lastSignal = null,
  record = "";
const messages = { block: "弹反成功", wall: "断轨未处理", late: "弹反过晚", early: "弹反过早" };
const playing = () => s.phase === "attack" || s.phase === "rest";
const maps = levels.map((_, i) => {
  const b = document.createElement("button");
  b.id = "map-" + (i + 1);
  b.textContent = i + 1;
  b.disabled = true;
  b.onclick = () => restart(i);
  $("maps").append(b);
  return b;
});
const tracks = [0, 1, 2].map((i) => {
  const b = document.createElement("button");
  b.id = "track-" + i;
  b.disabled = true;
  b.onclick = () => choose(i);
  $("tracks").append(b);
  return b;
});
function signal() {
  const now = paused ? "pause" : s.phase === "attack" ? windowState(s) : s.phase;
  if (now === lastSignal) return;
  lastSignal = now;
  const text = {
    ready: "等冰矛进入斜纹区",
    pause: "已暂停",
    rest: messages[s.result],
    live: s.row < 0 ? "移列开路" : "立即弹反",
    early: "冰矛来袭",
    late: "已过窗口",
  };
  $("hint").textContent = text[now] || "";
  $("board").dataset.signal = now;
  $("parry").classList.toggle("live", now === "live");
  $("parry").textContent = now === "ready" ? "发车" : now === "live" ? "弹反！" : "弹反";
  if (now === "live") sound("lock");
}
function sync() {
  const lv = levels[s.level],
    end = ["lost", "won"].includes(s.phase),
    won = s.phase === "won";
  $("board").dataset.phase = s.phase;
  $("name").textContent = s.level + 1 + " / " + lv.name;
  $("coal").textContent = "煤 " + s.fuel + " / " + lv.need;
  $("hp").textContent = "装甲 " + s.hp + " / " + lv.hull;
  $("route").textContent =
    "已过 " + s.offset + " / " + s.columns.length + " 列" + (s.shift ? " · 已移列" : "");
  maps.forEach((b, i) => {
    b.disabled = false;
    b.setAttribute("aria-current", s.level === i);
  });
  tracks.forEach((b, i) => {
    const tile = s.columns[s.offset]?.[i];
    b.textContent = i + 1 + " 轨 · " + (titles[tile] || "到站");
    b.disabled = !allowed(s, i) || paused || end;
    b.setAttribute("aria-pressed", s.row === i);
  });
  $("up").disabled = paused || !playing() || ![0, 1, 2].some((i) => allowed(s, i, -1));
  $("down").disabled = paused || !playing() || ![0, 1, 2].some((i) => allowed(s, i, 1));
  $("parry").disabled = paused || end || s.phase === "rest";
  $("reset").disabled = false;
  $("pause").disabled = !playing();
  $("pause").textContent = paused ? "继续" : "暂停";
  $("end").hidden = !end;
  if (end) {
    $("score").textContent = s.defenses + " 次弹反 · 用时 " + s.elapsed.toFixed(1) + " 秒";
    $("end").querySelector("h2").textContent = won ? "列车驶入城门" : s.hp ? "无路可走" : "末班车失守";
    $("end").querySelector("p").textContent = won
      ? "带回 " + s.fuel + " 块煤，还剩 " + s.hp + " 层装甲。"
      : s.hp
        ? "煤不够或轨道被阻。试试从双煤格绕行。"
        : "在冰矛进入斜纹区时再按弹反。";
    $("again").textContent = won && s.level < 4 ? "下一路段" : "重试本段";
  }
  $("log").textContent =
    record +
    (end
      ? ""
      : s.row === -1
        ? "断轨！请立即移列，消耗一煤。"
        : "下一格去 " + (s.row + 1) + " 轨，" + titles[s.columns[s.offset][s.row]] + "。移列耗一煤。");
  stage.staticBoard(s);
  stage.draw(s);
  signal();
}
function restart(level = s.level) {
  if (!stage) return;
  paused = false;
  s = start(level);
  record = "";
  lastSignal = null;
  sync();
}
function choose(row) {
  if (!paused && stage && select(s, row)) {
    sound("select");
    sync();
  }
}
function resolve() {
  const blocked = s.result === "block";
  record = messages[s.result] + (blocked ? "。" : "，装甲 −1。");
  stage.impact(blocked);
  sound(s.phase === "lost" ? "loss" : s.phase === "won" ? "win" : blocked ? "parry" : "hurt");
  sync();
}
function act() {
  if (!stage || paused) return;
  if (launch(s)) {
    sound("reload");
    sync();
  } else if (parry(s)) resolve();
}
function lift(n) {
  if (!stage || paused || !shift(s, n)) return;
  sound("dodge");
  record = "移列完成。";
  lastSignal = null;
  sync();
}
function tick(dt) {
  if (!stage || paused || !playing()) return;
  const phase = s.phase;
  advance(s, dt);
  if (phase !== s.phase) {
    if (phase === "attack") resolve();
    else {
      sound("cast");
      sync();
    }
  }
  stage.draw(s);
  signal();
}
$("up").onclick = () => lift(-1);
$("down").onclick = () => lift(1);
$("parry").onclick = act;
$("pause").onclick = () => {
  if (!playing()) return;
  paused = !paused;
  sync();
};
$("reset").onclick = () => restart();
$("again").onclick = () => restart(s.level + Number(s.level < 4 && s.phase === "won"));
document.addEventListener("visibilitychange", () => {
  if (document.hidden && playing() && !paused) $("pause").click();
});
addEventListener("keydown", (e) => {
  if (e.repeat || e.altKey || e.metaKey || e.ctrlKey) return;
  const id = {
    Space: "parry",
    ArrowUp: "up",
    ArrowDown: "down",
    Digit1: "track-0",
    Digit2: "track-1",
    Digit3: "track-2",
    KeyP: "pause",
    KeyR: "reset",
  }[e.code];
  if (id) {
    e.preventDefault();
    $(id).click();
  }
});
boot({
  act,
  choose,
  tick,
  ready(scene) {
    stage = scene;
    restart();
  },
  fail() {
    $("hint").textContent = "图片未加载，请刷新重试";
  },
});
