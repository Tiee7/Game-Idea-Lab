import { roads, create, restore, move, undo, route, names, capacity } from "./game.js";
import { build } from "./scene.js";
import { sound } from "../sound.js";
const $ = (id) => document.getElementById(id),
  arena = $("arena"),
  field = $("field"),
  scene = build(field);
const key = "game-idea-lab.caravan-v1";
let open = 0,
  s = create(),
  animation = null,
  frame;
try {
  const data = JSON.parse(localStorage.getItem(key));
  if (data && Number.isInteger(data.open) && roads[data.open]) {
    open = data.open;
    s = (data.level <= open && restore(data.level, data.steps)) || create(open);
  }
} catch {}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify({ open, level: s.level, steps: s.history }));
  } catch {}
}
const keys = ["water", "spice", "silk"];
const menu = roads.map((r, i) => {
  const b = document.createElement("button");
  b.textContent = r.name;
  b.onclick = () => reset(i);
  $("stages").append(b);
  return b;
});
const badges = keys.map((_, i) => {
  const b = document.createElement("div");
  b.textContent = String(i + 1);
  b.className = "badge";
  b.style.color = ["#84ffec", "#ffd658", "#ffc3f7"][i];
  arena.querySelector(".overlay").append(b);
  return b;
});
function render() {
  scene.draw(s, animation);
  badges.forEach((b, i) => {
    const pos = scene.projected[i];
    b.hidden = !pos;
    if (pos) {
      b.style.left = pos[0] * 100 + "%";
      b.style.top = (pos[1] - 0.076) * 100 + "%";
    }
  });
}
function draw() {
  render();
  const wave = roads[s.level],
    won = s.status === "won",
    lost = s.status === "lost",
    done = s.team.filter((i) => i === -1).length;
  const busy = !!animation,
    disabled = busy || won || lost;
  arena.dataset.status = s.status;
  arena.dataset.level = s.level;
  arena.dataset.turn = s.turn;
  arena.dataset.busy = busy ? "yes" : "no";
  arena.dataset.delivered = done;
  $("line").textContent = "第 " + (s.level + 1) + " 波 · " + wave.name;
  $("primary").textContent = "沙暴前 " + (wave.budget - s.turn) + " 步";
  $("second").textContent = "已送 " + done * capacity(s) + " / " + 3 * capacity(s) + " 箱";
  $("third").textContent = "火沙逆行 " + wave.wind + " 格";
  $("reset").disabled = false;
  $("wait").disabled = disabled;
  $("undo").disabled = !s.history.length || busy || won;
  menu.forEach((b, i) => {
    b.className = i === s.level ? "current" : "";
    b.disabled = i > open || i === s.level || busy;
  });
  keys.forEach((id, i) => {
    const p = route(s, i),
      b = $(id);
    b.disabled = disabled || !p || p.stopped;
    b.dataset.danger = p?.danger && !p.stopped ? "yes" : "no";
    b.textContent =
      names[i] +
      "\n" +
      (!p
        ? "已送达"
        : p.stopped
          ? "挡路"
          : p.danger
            ? "火沙"
            : p.drop
              ? "交付"
              : p.jump
                ? "越盗"
                : "前进");
  });
  $("notice").hidden = busy || !(won || lost);
  $("result").textContent = lost
    ? s.last.danger
      ? "误入火沙"
      : "沙暴吞没商路"
    : s.level === roads.length - 1
      ? "旧都重获补给"
      : "商队平安抵达";
  $("reason").textContent = lost
    ? "撤回上一步，换一队前进或等风。"
    : "全队送达 " +
      3 * capacity(s) +
      " 箱，清除了 " +
      (wave.raiders.length - s.raiders.length) +
      " 名黑盗。";
  $("again").textContent = lost ? "撤回一步" : s.level === roads.length - 1 ? "重走商路" : "扩充运力";
  $("log").textContent = lost
    ? "上一回合遭遇危险，撤回即可继续。"
    : won
      ? "物资已送达。"
      : s.last?.drop
        ? names[s.last.i] + "送达。接着调度另外的驼队。"
        : s.last?.jump
          ? "越过黑盗，已从商路移除。留意本回合火沙落点。"
          : s.turn === 0 && !s.level
            ? "先点泉水，跃过黑盗。香料的下一步正好是火沙。"
            : "每一步后火沙逆行 " + wave.wind + " 格，不能跳过队友。";
}
function reset(level = s.level) {
  cancelAnimationFrame(frame);
  animation = null;
  s = create(level);
  sound("select");
  save();
  draw();
}
function act(i) {
  if (animation || !move(s, i)) return;
  if (s.status === "won") open = Math.max(open, Math.min(roads.length - 1, s.level + 1));
  save();
  const event =
    s.status === "lost"
      ? "loss"
      : s.status === "won"
        ? "win"
        : s.last.drop
          ? "rune"
          : s.last.jump
            ? "dodge"
            : "select";
  if (s.last.wait || s.last.danger) {
    sound(event);
    draw();
    return;
  }
  const start = performance.now(),
    duration = s.last.jump ? 440 : 245;
  animation = { ...s.last, t: 0 };
  draw();
  function animate(now) {
    const t = Math.max(0, Math.min(1, (now - start) / duration));
    animation.t = t * t * (3 - 2 * t);
    if (t === 1) {
      animation = null;
      sound(event);
      draw();
      return;
    }
    render();
    frame = requestAnimationFrame(animate);
  }
  frame = requestAnimationFrame(animate);
}
keys.forEach((id, i) => ($(id).onclick = () => act(i)));
$("wait").onclick = () => act(3);
$("reset").onclick = () => reset();
$("undo").onclick = () => {
  if (!animation && undo(s)) {
    sound("select");
    save();
    draw();
  }
};
$("again").onclick = () =>
  s.status === "lost" ? $("undo").click() : reset((s.level + 1) % roads.length);
field.onclick = (e) => {
  const rect = field.getBoundingClientRect(),
    u = (e.clientX - rect.left) / rect.width,
    v = (e.clientY - rect.top) / rect.height;
  let near = -1,
    dist = 0.099;
  scene.projected.forEach((p, i) => {
    if (!p) return;
    const d = Math.hypot((u - p[0]) * 1.23, v - p[1] + 0.028);
    if (d < dist) {
      dist = d;
      near = i;
    }
  });
  if (near >= 0) act(near);
};
addEventListener("keydown", (e) => {
  if (e.repeat || e.metaKey || e.altKey || e.ctrlKey) return;
  if (["1", "2", "3"].includes(e.key)) act(Number(e.key) - 1);
  else if (e.key === " ") act(3);
  else if (e.key.toLowerCase() === "r") reset();
  else if (e.key.toLowerCase() === "z") $("undo").click();
  else return;
  e.preventDefault();
});
field.addEventListener("webglcontextrestored", render);
new ResizeObserver(render).observe(arena);
draw();
