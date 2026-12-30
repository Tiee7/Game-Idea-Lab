import { chapters, sites, create, links, act, resume, storm } from "./game.js";
import { build } from "./scene.js";
import { sound } from "../sound.js";
const $ = (id) => document.getElementById(id),
  arena = $("arena"),
  field = $("field"),
  scene = build(field);
const key = "game-idea-lab.ward-v1";
let open = 0,
  s = create(),
  motion = null,
  frame;
try {
  const data = JSON.parse(localStorage.getItem(key));
  if (data && Number.isInteger(data.open) && chapters[data.open]) {
    open = data.open;
    s = (data.level <= open && resume(data.level, data.history)) || create(open);
  }
} catch {}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify({ open, level: s.level, history: s.history }));
  } catch {}
}
const labels = chapters.map((c, i) => {
  const b = document.createElement("button");
  b.textContent = c.name;
  b.onclick = () => reset(i);
  $("stages").append(b);
  return b;
});
const markers = [],
  buttons = [];
sites.forEach((_, i) => {
  const tag = document.createElement("span");
  tag.className = "isle";
  arena.querySelector(".overlay").append(tag);
  markers.push(tag);
  const b = document.createElement("button");
  b.className = "chip";
  b.id = "to-" + (i + 1);
  b.onclick = () => perform(i);
  document.querySelector(".keys").insertBefore(b, $("charge"));
  buttons.push(b);
});
function paint() {
  scene.draw(s, motion);
  const danger = storm(s);
  markers.forEach((tag, i) => {
    const [x, y] = scene.projected[i];
    tag.style.left = x * 100 + "%";
    tag.style.top = (y + 0.069) * 100 + "%";
    tag.className = "isle" + (danger.includes(i) ? " red" : s.here === i ? " active" : "");
    tag.textContent =
      i +
      1 +
      (i === 8 ? " 宫" : chapters[s.level].flowers.includes(i) && !s.bloom.includes(i) ? " 莲" : "");
  });
}
function reset(level = s.level) {
  cancelAnimationFrame(frame);
  motion = null;
  s = create(level);
  sound("select");
  save();
  draw();
}
function draw() {
  paint();
  const chapter = chapters[s.level],
    paths = links(s),
    won = s.status === "won",
    lost = s.status === "lost",
    builder = s.status === "build",
    disabled = won || lost || !!motion;
  arena.dataset.status = s.status;
  arena.dataset.here = s.here + 1;
  arena.dataset.level = s.level;
  arena.dataset.moving = motion ? "yes" : "no";
  $("line").textContent =
    "0" +
    (s.level + 1) +
    " · " +
    chapter.name +
    "　" +
    (won || lost ? "归航" : builder ? "匠师" : "舟师");
  $("primary").textContent = "月石 " + s.mana + (s.forge ? " · 已锻造" : "");
  $("second").textContent = "剩 " + (chapter.budget - s.round) + " 轮";
  $("third").textContent = "金莲 " + s.bloom.length + " / " + chapter.flowers.length;
  $("reset").disabled = false;
  $("undo").disabled = !s.history.length || !!motion;
  labels.forEach((b, i) => {
    b.className = i === s.level ? "current" : "";
    b.disabled = !!motion || i > open || i === s.level;
  });
  for (const [i, b] of buttons.entries()) {
    const edge = paths.find((p) => p.to === i);
    b.hidden = !edge || edge.built === builder;
    b.disabled = disabled || !edge?.enabled;
    if (!edge) continue;
    b.textContent = builder
      ? i + 1 + "岛 · " + edge.cost + "石"
      : "去 " + (i + 1) + " 岛" + (edge.risk ? " ⚠" : "");
    b.dataset.risk = edge.risk ? "yes" : "no";
    b.classList.toggle("hot", edge.enabled && !edge.risk);
  }
  $("charge").disabled = disabled;
  $("forge").disabled = disabled || s.mana < 1;
  $("charge").hidden = !builder;
  $("forge").hidden = !builder || s.forge;
  $("dodge").disabled = disabled;
  $("dodge").hidden = builder;
  $("notice").hidden = !!motion || !(won || lost);
  $("result").textContent = won
    ? s.level === chapters.length - 1
      ? "千灯归海"
      : "金莲归宫"
    : s.event === "storm"
      ? "舟遇落雷"
      : "月落潮散";
  $("reason").textContent = won
    ? "建成 " + s.bridges.length + " 座青桥，用时 " + s.round + " 轮。"
    : s.event === "storm"
      ? "红圈标出本轮落雷点。闪避可原地等一轮。"
      : "在限定轮数内集齐金莲，抵达 9 号岛。";
  $("again").textContent = won ? (s.level === chapters.length - 1 ? "重返初月" : "下一章") : "撤回一步";
  const remain = chapter.flowers
    .filter((i) => !s.bloom.includes(i))
    .map((i) => i + 1)
    .join("、");
  const feedback = s.event === "bloom" ? "采得金莲，月石 +1。" : s.event === "safe" ? "成功闪避。" : "";
  $("log").textContent = lost
    ? "可撤回或重开本章。"
    : won
      ? "本章完成。"
      : !s.level && !s.history.length
        ? "先点 2 号岛架桥，再点一次派舟师过去。金莲在 4 号岛。"
        : feedback +
          (builder ? "匠师建桥或回收月石。" : "舟师沿青桥航行，去红圈岛会触雷。") +
          (remain ? "金莲在 " + remain + " 岛。" : "前往 9 号月宫。");
}
function perform(move) {
  const from = s.here;
  if (motion || !act(s, move)) return;
  if (s.status === "won") open = Math.max(open, Math.min(s.level + 1, chapters.length - 1));
  save();
  sound(
    s.status === "won"
      ? "win"
      : s.status === "lost"
        ? "loss"
        : s.event === "safe"
          ? "dodge"
          : s.event === "bloom"
            ? "rune"
            : s.event === "build"
              ? "cast"
              : "select",
  );
  if (from === s.here) {
    draw();
    return;
  }
  const start = performance.now();
  motion = { from, f: 0 };
  draw();
  function animate(now) {
    const t = Math.min(1, Math.max(0, (now - start) / 402));
    if (t === 1) {
      motion = null;
      draw();
      return;
    }
    motion.f = t * t * (3 - 2 * t);
    paint();
    frame = requestAnimationFrame(animate);
  }
  frame = requestAnimationFrame(animate);
}
for (const id of ["charge", "forge", "dodge"]) $(id).onclick = () => perform(id);
$("reset").onclick = () => reset();
$("undo").onclick = () => {
  if (!s.history.length || motion) return;
  s = resume(s.level, s.history.slice(0, -1));
  sound("select");
  save();
  draw();
};
$("again").onclick = () =>
  s.status === "lost" ? $("undo").click() : reset((s.level + 1) % chapters.length);
field.onclick = (e) => {
  const rect = field.getBoundingClientRect(),
    x = (e.clientX - rect.left) / rect.width,
    y = (e.clientY - rect.top) / rect.height;
  let nearest = -1,
    d = 0.135;
  scene.projected.forEach(([u, v], i) => {
    const dist = Math.hypot(((x - u) * rect.width) / rect.height, y - v);
    if (dist < d) {
      nearest = i;
      d = dist;
    }
  });
  if (nearest >= 0) perform(nearest);
};
addEventListener("keydown", (e) => {
  if (e.repeat || e.altKey || e.metaKey || e.ctrlKey) return;
  const k = e.key.toLowerCase();
  if (/^[1-9]$/.test(k)) perform(Number(k) - 1);
  else if (k === " ") perform(s.status === "build" ? "charge" : "dodge");
  else if (k === "z") $("undo").click();
  else if (k === "f") perform("forge");
  else if (k === "r") reset();
  else return;
  e.preventDefault();
});
field.addEventListener("webglcontextrestored", paint);
new ResizeObserver(paint).observe(arena);
draw();
