import {
  begin,
  zones,
  colors,
  labels,
  gear,
  coverage,
  position,
  legal,
  traps,
  defenseTime,
  drive,
  fire,
  tick,
  select,
  suggest,
  snapshot,
  restore,
} from "./game.js";
import { sound } from "../sound.js";
import { factory } from "./factory.js";
const $ = (id) => document.getElementById(id),
  stage = $("flux"),
  view = factory($("floor")),
  key = "game-idea-lab.flux.v1";
let s = begin(),
  history = [],
  paused = false,
  last = 0,
  raf = 0,
  hint = null;
try {
  const raw = JSON.parse(localStorage.getItem(key));
  const loaded = restore(raw?.state);
  if (loaded) {
    s = loaded;
    history = raw.history
      .map(restore)
      .filter((q) => q && q.zone === s.zone && q.seed === s.seed)
      .slice(-36);
    paused = s.phase === "attack";
  }
} catch {}
function persist() {
  try {
    localStorage.setItem(key, JSON.stringify({ state: snapshot(s), history }));
    $("save").textContent = "已保存本章进度和可撤回步骤。";
  } catch {
    $("save").textContent = "存储不可用，进度仅保留在本页。";
  }
}
function next(zone, seed) {
  cancelAnimationFrame(raf);
  s = begin(zone, seed);
  history = [];
  paused = false;
  hint = null;
  sound("select");
  display();
}
function action(label, fn, detail) {
  const b = document.createElement("button");
  b.textContent = label;
  b.onclick = fn;
  if (detail) {
    const sm = document.createElement("small");
    sm.textContent = detail;
    b.append(sm);
  }
  $("choices").append(b);
}
function modal() {
  const draft = s.phase === "draft",
    clear = s.phase === "clear",
    final = clear && s.zone === zones.length - 1;
  $("modal").hidden = !paused && !draft && !clear && s.phase !== "lost";
  $("choices").replaceChildren();
  if ($("modal").hidden) return;
  $("modal").querySelector("h2").textContent = paused
    ? "拦截暂停"
    : draft
      ? "机车改装"
      : final
        ? "全厂通电"
        : clear
          ? "本章通电"
          : "电路中断";
  $("modal").querySelector("p").textContent = paused
    ? "继续后立即准备射击。"
    : draft
      ? labels[s.wires.length - 1] + " 线已接通，选择一项强化。"
      : s.message;
  if (paused) action("继续拦截", pause);
  else if (draft)
    s.queue.forEach((i) =>
      action(
        gear[i][0],
        () => {
          if (select(s, i)) {
            sound("rune");
            display();
          }
        },
        gear[i][1],
      ),
    );
  else if (clear)
    action(final ? "全新线路" : "进入下一章", () => next(final ? 0 : s.zone + 1, (s.seed + 17) % 10000));
  else {
    if (history.length) action("撤回", undo);
    action("重试本章", retry);
  }
}
function display() {
  const danger = s.phase === "attack",
    valid = legal(s),
    threat = traps(s),
    pilot = position(s);
  stage.dataset.phase = s.phase;
  stage.dataset.turn = s.turn;
  stage.dataset.paused = paused;
  $("zone").textContent = s.zone + 1 + " · " + zones[s.zone];
  $("cells").textContent = "覆盖 " + coverage(s) + "/" + s.n * s.n;
  $("budget").textContent = "余 " + s.budget + " 步";
  $("panel").querySelector("b").textContent = labels[s.wires.length - 1];
  $("panel").style.color = colors[s.wires.length - 1];
  $("dash").querySelector("b").textContent = s.kills;
  $("raid").hidden = !danger;
  $("fire").disabled = !danger || paused;
  $("hint").disabled = s.phase !== "drive";
  $("undo").disabled = !history.length || danger;
  $("inventory").textContent =
    s.gear
      .map((v, i) => (v ? gear[i][0] + " ×" + v : ""))
      .filter(Boolean)
      .join(" · ") || "基础机车 · 暂无改装";
  $("log").textContent = s.message;
  $("tiles").replaceChildren();
  $("tiles").style.setProperty("--size", 58 / s.n + "cqw");
  for (let i = 0; i < s.n * s.n; i++) {
    const [x, y] = view.project(i, s.n),
      b = document.createElement("button");
    b.dataset.cell = i;
    b.style.left = x + "%";
    b.style.top = y + "%";
    b.disabled = !valid.includes(i);
    b.onclick = () => go(i);
    b.classList.toggle("danger", threat.includes(i));
    b.classList.toggle("suggest", hint === i);
    const line = s.terminals.findIndex((pair) => pair.includes(i));
    if (line !== -1 && pilot !== i) {
      const label = document.createElement("b");
      label.textContent = labels[line];
      label.style.setProperty("--c", colors[line]);
      b.append(label);
    }
    b.setAttribute(
      "aria-label",
      Math.floor(i / s.n) +
        1 +
        " 行 " +
        ((i % s.n) + 1) +
        " 列 " +
        (line === -1 ? "" : labels[line]) +
        (threat.includes(i) ? " · 伏击" : ""),
    );
    $("tiles").append(b);
  }
  modal();
  view.render(s);
  persist();
  if (danger) visual();
}
function visual() {
  const t = s.timer / defenseTime(s);
  $("timer").style.transform = "scaleX(" + (1 - t) + ")";
  $("drone").style.left = 50 + Math.sin(t * 5 + s.turn) * 27 * (1 - t) + "%";
  $("drone").style.top = 21 + 43 * t + "%";
  $("drone").style.width = "max(46px," + (11 + 7 * t) * (1 + 0.4 * s.gear[3]) + "cqw)";
}
function step(t) {
  if (paused || s.phase !== "attack") return;
  tick(s, Math.min(0.065, Math.max(0, (t - last) / 1000)));
  last = t;
  if (s.phase === "attack") {
    visual();
    raf = requestAnimationFrame(step);
  } else {
    sound("hurt");
    display();
  }
}
function pause() {
  if (s.phase !== "attack") return;
  cancelAnimationFrame(raf);
  paused = !paused;
  display();
  if (!paused) {
    last = performance.now();
    raf = requestAnimationFrame(step);
  }
}
function go(id) {
  const prev = snapshot(s);
  if (!drive(s, id)) return;
  history.push(prev);
  hint = null;
  sound(s.phase === "attack" ? "lock" : s.phase === "clear" ? "win" : "select");
  display();
  if (s.phase === "attack") {
    last = performance.now();
    raf = requestAnimationFrame(step);
  }
}
function shoot() {
  if (!paused && fire(s)) {
    cancelAnimationFrame(raf);
    sound(s.phase === "clear" ? "win" : "shot");
    display();
  }
}
function undo() {
  if (!history.length || s.phase === "attack") return;
  s = history.pop();
  hint = null;
  sound("select");
  display();
}
function retry() {
  next(s.zone, (s.seed + 1) % 10000);
}
$("retry").onclick = retry;
$("undo").onclick = undo;
$("hint").onclick = () => {
  hint = suggest(s);
  s.message =
    hint === null ? "当前路线与参考布局不同。可尝试其他解法，或撤回到分岔处。" : "沿金色菱形标记继续铺线。";
  display();
};
$("drone").onpointerdown = shoot;
$("drone").onclick = shoot;
$("fire").onclick = shoot;
addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey || e.repeat) return;
  if (e.code === "KeyP") pause();
  if (e.code === "KeyZ") undo();
  if (e.code === "Space" && s.phase === "attack") {
    e.preventDefault();
    shoot();
  }
  if (s.phase !== "drive") return;
  const d = {
    KeyW: -s.n,
    ArrowUp: -s.n,
    KeyS: s.n,
    ArrowDown: s.n,
    KeyA: -1,
    ArrowLeft: -1,
    KeyD: 1,
    ArrowRight: 1,
  }[e.code];
  if (d) {
    e.preventDefault();
    go(position(s) + d);
  }
});
addEventListener("blur", () => {
  if (!paused) pause();
});
display();
