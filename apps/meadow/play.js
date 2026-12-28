import {
  begin,
  names,
  tools,
  headings,
  glyphs,
  place,
  launch,
  step,
  face,
  adjacent,
  beam,
  shoot,
  edit,
} from "./game.js";
import { draw } from "./chart.js";
import { sound } from "../sound.js";
const $ = (id) => document.getElementById(id);
let s = begin(),
  tool = 0;
const controls = tools.map((label, i) => {
  const b = document.createElement("button");
  b.className = "chip";
  b.dataset.tool = i;
  b.innerHTML = "<span>" + ["◈", "╲", "╱", "×"][i] + "</span>" + label;
  b.onclick = () => {
    tool = i;
    sound("select");
    status();
  };
  $("tools").append(b);
  return b;
});
function status() {
  controls.forEach((b, i) => b.setAttribute("aria-pressed", tool === i));
  const preview = beam(s),
    bounces = preview.cells.filter((i) => s.tiles[i] > 0).length;
  $("pilot").textContent =
    s.phase === "edit"
      ? "当前工具 · " + tools[tool] + "　　场地 " + s.n + " × " + s.n + "　　可重复布阵试验"
      : "朝" +
        headings[s.heading] +
        " · " +
        (preview.hit ? "射线命中" : "射线未命中") +
        " · 折射 " +
        bounces +
        " 次 · " +
        (s.charge < 3 ? "下一印记「" + glyphs[s.charge] + "」" : "三印齐备");
  $("shoot").disabled = !(s.phase === "hunt" && s.charge === 3 && preview.hit);
}
function display() {
  const build = s.phase === "edit",
    won = s.phase === "won",
    final = s.wave === 2;
  $("meadow").dataset.phase = s.phase;
  $("meadow").dataset.steps = s.steps;
  $("wave").textContent = s.wave + 1 + " · " + names[s.wave];
  $("charge").textContent = "印记 " + s.charge + "/3";
  $("turn").textContent = build ? "准备" : s.steps % 2 ? "下步追击" : "两步追击";
  $("edit").hidden = build;
  $("workshop").hidden = !build;
  $("steer").hidden = s.phase !== "hunt";
  $("curtain").hidden = !won && s.phase !== "lost";
  if (!$("curtain").hidden) {
    $("curtain").querySelector("h2").textContent = won ? (final ? "林地安宁" : "星鹿退去") : "防线失守";
    $("curtain").querySelector("p").textContent = s.message + " 本波行驶 " + s.steps + " 步。";
    $("again").textContent = won ? (final ? "重新布阵" : "扩张围场") : "同图重试";
  }
  $("log").textContent = s.message;
  const cells = draw($("chart"), s);
  if ($("cells").childElementCount !== cells.length) {
    $("cells").replaceChildren();
    cells.forEach((q, i) => {
      const b = document.createElement("button");
      b.dataset.cell = i;
      Object.assign(b.style, {
        left: q.x * 100 + "%",
        top: q.y * 100 + "%",
        width: q.w * 100 + "%",
        height: q.h * 100 + "%",
      });
      b.onclick = () => interact(i);
      $("cells").append(b);
    });
  }
  cells.forEach((q, i) => {
    const b = $("cells").children[i];
    b.setAttribute("aria-label", q.label);
    b.disabled = !q.allowed;
  });
  status();
}
function interact(i) {
  if (s.phase === "edit") {
    const changed = place(s, i, tool);
    sound(changed ? "select" : "hurt");
    if (changed) display();
    else $("log").textContent = s.message;
  } else {
    const before = s.charge;
    if (step(s, i)) {
      sound(s.phase === "lost" ? "loss" : s.charge > before ? "rune" : "select");
      display();
    }
  }
}
function turn(d) {
  if (face(s, (s.heading + d + 4) % 4)) {
    sound("select");
    display();
  }
}
function fire() {
  if (shoot(s)) {
    sound("win");
    display();
  }
}
function start() {
  if (launch(s)) {
    sound(s.phase === "lost" ? "loss" : "cast");
    display();
  }
}
function prepare() {
  s = edit(s);
  tool = 0;
  sound("select");
  display();
}
$("edit").onclick = $("revise").onclick = prepare;
$("again").onclick = () => {
  if (s.phase === "won") {
    s = begin((s.wave + 1) % 3);
    tool = 0;
    sound("select");
    display();
  } else {
    s = edit(s);
    start();
  }
};
$("clear").onclick = () => {
  s.tiles = {};
  s.message = "场地已清空。放置新的机关，或直接开始。";
  display();
};
$("default").onclick = () => {
  s = begin(s.wave);
  display();
};
$("launch").onclick = start;
$("left").onclick = () => turn(-1);
$("right").onclick = () => turn(1);
$("shoot").onclick = fire;
addEventListener("keydown", (e) => {
  if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || s.phase !== "hunt") return;
  const h = { KeyW: 0, ArrowUp: 0, KeyD: 1, ArrowRight: 1, KeyS: 2, ArrowDown: 2, KeyA: 3, ArrowLeft: 3 }[
    e.code
  ];
  if (h !== undefined) {
    e.preventDefault();
    interact(adjacent(s, s.unit, h));
  }
  if (e.code === "KeyQ") turn(-1);
  if (e.code === "KeyE") turn(1);
  if (e.code === "Space") {
    e.preventDefault();
    fire();
  }
});
display();
