import {
  create,
  groves,
  count,
  tick,
  remaining,
  drive,
  pause,
  next,
  changed,
  safe,
  supply,
} from "./game.js";
import { build } from "./scene.js";
import { sound } from "../sound.js";
import { createPeer } from "../partner.js";
const $ = (id) => document.getElementById(id),
  arena = $("arena"),
  field = $("field"),
  scene = build(field);
const key = "game-idea-lab.lumen-v1";
let open = 0,
  best = [],
  motion = null,
  frame,
  last = 0,
  sent = 0,
  received = 0;
try {
  const data = JSON.parse(localStorage.getItem(key));
  if (data && Number.isInteger(data.open) && groves[data.open] && Array.isArray(data.best)) {
    open = data.open;
    best = data.best.slice(0, 5).map((n) => (Number.isSafeInteger(n) && n > 0 ? n : null));
  }
} catch {}
let s = create(open);
const directions = { U: "up", D: "down", L: "left", R: "right" };
const arrows = ["左移", "上移", "下移", "右移"];
["left", "up", "down", "right"].forEach((id, i) => $(id).setAttribute("aria-label", arrows[i]));
const menu = groves.map((g, i) => {
  const b = document.createElement("button");
  b.textContent = g.name;
  b.onclick = () => reset(i);
  $("stages").append(b);
  return b;
});
const peer = createPeer({
  id: "lumen",
  tip: "每人有自己的林地。一步点亮至少两格时，给同伴送去一层自动抵挡红门的护盾。每关最多接收两层。",
  open() {
    received = sent = 0;
    draw();
  },
  close() {
    draw();
  },
  receive(msg) {
    if (
      !peer.connected ||
      msg?.kind !== "shield" ||
      !Number.isSafeInteger(msg.serial) ||
      msg.serial !== received + 1
    )
      return;
    received = msg.serial;
    if (supply(s)) {
      sound("rune");
      draw();
    }
  },
});
function render() {
  scene.draw(s, motion);
}
function pulse() {
  $("pulse").textContent =
    s.status === "ready"
      ? "待出发"
      : (safe(s) ? "可通过 " : "红门 ") + Math.max(0, remaining(s)).toFixed(1);
}
function draw() {
  render();
  pulse();
  const g = groves[s.level],
    won = s.status === "won",
    lost = s.status === "lost",
    paused = s.status === "paused",
    locked = won || lost || paused || !!motion;
  arena.dataset.status = s.status;
  arena.dataset.level = s.level;
  arena.dataset.moving = motion ? "yes" : "no";
  arena.dataset.safe = safe(s) ? "yes" : "no";
  arena.dataset.shields = s.charges;
  arena.dataset.aid = s.aid;
  $("line").textContent = "0" + (s.level + 1) + " · " + g.name + "　" + s.moves + " 步";
  $("primary").textContent = "点亮 " + count(s) + " / " + s.on.length;
  $("second").textContent = "护盾 " + s.charges;
  $("third").textContent = "最佳 " + (best[s.level] ? best[s.level] + " 步" : "—");
  $("reset").disabled = false;
  $("pause").disabled = s.status !== "play" || !!motion;
  menu.forEach((b, i) => {
    b.disabled = i === s.level || i > open || !!motion;
    b.className = i === s.level ? "current" : "";
  });
  for (const [dir, id] of Object.entries(directions)) {
    const i = next(s, dir);
    $(id).disabled = locked || i < 0;
    $(id).classList.toggle("warn", g.gates.includes(i) && !safe(s));
  }
  $("notice").hidden = !!motion || !(paused || won || lost);
  $("result").textContent = paused
    ? "巡林暂停"
    : lost
      ? "触碰红门"
      : s.level === 4
        ? "整座森林复明"
        : "光巢已接通";
  $("reason").textContent = paused
    ? "继续后恢复当前节拍。"
    : lost
      ? "没有护盾时，请等红圈转青再进入。"
      : "用时 " + s.moves + " 步，本关最佳 " + best[s.level] + " 步。";
  $("again").textContent = paused ? "继续" : lost ? "重试本关" : s.level === 4 ? "重返萤径" : "下一波";
  $("log").textContent =
    s.event === "aid"
      ? "同伴送来一层护盾。"
      : s.event === "protected"
        ? "护盾挡住了一次红门。"
        : lost
          ? "等红色光门转青即可通过。"
          : won
            ? "所有地砖都已点亮。"
            : !s.level && !s.moves
              ? "向上走一步，翻转中间整行。"
              : !s.level && s.moves === 1 && s.at === 3
                ? "等中央光门转青，再向右翻转中间整列。"
                : s.event === "harvest"
                  ? "一行首次全亮，产出护盾。"
                  : "上下移动翻转落点整行，左右移动翻转落点整列。";
}
function advance(now) {
  const was = safe(s);
  if (motion) {
    const t = Math.min(1, Math.max(0, (now - motion.start) / 335));
    motion.f = t * t * (3 - 2 * t);
    if (t < 1) render();
    else {
      motion = null;
      draw();
    }
  } else {
    tick(s, Math.min(0.15, (now - last) / 1000));
    if (was !== safe(s)) {
      if (safe(s)) sound("lock");
      draw();
    } else pulse();
  }
  last = now;
  if (motion || s.status === "play") frame = requestAnimationFrame(advance);
}
function action(dir) {
  if (motion) return;
  const from = s.at,
    affected = changed(s, dir);
  if (!drive(s, dir)) return;
  cancelAnimationFrame(frame);
  if (s.gain >= 2 && peer.connected && peer.send({ kind: "shield", serial: sent + 1 })) sent++;
  if (s.status === "won") {
    open = Math.max(open, Math.min(groves.length - 1, s.level + 1));
    best[s.level] = Math.min(best[s.level] || Infinity, s.moves);
    try {
      localStorage.setItem(key, JSON.stringify({ open, best }));
    } catch {}
  }
  sound(
    s.status === "won" ? "win" : s.status === "lost" ? "loss" : s.event === "harvest" ? "rune" : "cast",
  );
  if (s.status === "lost") {
    draw();
    return;
  }
  motion = { from, affected, start: performance.now(), f: 0 };
  draw();
  frame = requestAnimationFrame(advance);
}
function toggle() {
  cancelAnimationFrame(frame);
  motion = null;
  pause(s);
  draw();
  if (s.status === "play") {
    last = performance.now();
    frame = requestAnimationFrame(advance);
  }
}
function reset(level = s.level) {
  cancelAnimationFrame(frame);
  s = create(level);
  motion = null;
  draw();
  sound("select");
}
for (const [dir, id] of Object.entries(directions)) $(id).onclick = () => action(dir);
$("pause").onclick = toggle;
$("reset").onclick = () => reset();
$("again").onclick = () =>
  s.status === "paused" ? toggle() : reset(s.status === "won" ? (s.level + 1) % groves.length : s.level);
field.onclick = (e) => {
  const rect = field.getBoundingClientRect(),
    p = scene.pick(s, (e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height);
  if (p < 0) return;
  for (const dir of Object.keys(directions))
    if (next(s, dir) === p) {
      action(dir);
      break;
    }
};
const keys = {
  arrowup: "U",
  arrowleft: "L",
  arrowright: "R",
  arrowdown: "D",
  w: "U",
  a: "L",
  s: "D",
  d: "R",
};
addEventListener("keydown", (e) => {
  if (e.altKey || e.metaKey || e.ctrlKey || e.repeat) return;
  const k = e.key.toLowerCase();
  if (keys[k]) action(keys[k]);
  else if (k === "r") reset();
  else if (k === "p" && s.status !== "ready") toggle();
  else return;
  e.preventDefault();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && s.status === "play") toggle();
});
field.addEventListener("webglcontextlost", () => {
  if (s.status === "play") toggle();
});
field.addEventListener("webglcontextrestored", render);
new ResizeObserver(render).observe(arena);
draw();
