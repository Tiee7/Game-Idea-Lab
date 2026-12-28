import { wells, create, cluster, quota, shoot, supply, restore } from "./game.js";
import { build } from "./scene.js";
import { sound } from "../sound.js";
import { createPeer } from "../partner.js";
const $ = (id) => document.getElementById(id),
  arena = $("arena"),
  field = $("field"),
  scene = build(field);
const key = "game-idea-lab.falling-v1";
let open = 0,
  s = create(),
  motion = null,
  frame,
  received = 0,
  sent = 0;
try {
  const data = JSON.parse(localStorage.getItem(key));
  if (data && Number.isInteger(data.open) && wells[data.open]) {
    open = data.open;
    s = (data.level <= open && restore(data.level, data.history)) || create(open);
  }
} catch {}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify({ open, level: s.level, history: s.history }));
  } catch {}
}
const menu = wells.map((well, i) => {
  const b = document.createElement("button");
  b.textContent = well.name;
  b.onclick = () => reset(i);
  $("stages").append(b);
  return b;
});
const peer = createPeer({
  id: "falling",
  tip: "各自指挥一座星井。消除至少三块，自动给对方送一发炮弹。每座井最多接收两发。",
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
      msg?.event !== "ore" ||
      !Number.isSafeInteger(msg.seq) ||
      msg.seq !== received + 1
    )
      return;
    received = msg.seq;
    if (supply(s)) {
      sound("rune");
      save();
      draw();
    }
  },
});
function render() {
  scene.draw(s, motion);
}
function draw() {
  render();
  const won = s.status === "won",
    lost = s.status === "mine" || s.status === "empty",
    disabled = !!motion || s.status !== "ready";
  const count = cluster(s, s.aim).length;
  arena.dataset.status = s.status;
  arena.dataset.level = s.level;
  arena.dataset.moving = motion ? "yes" : "no";
  arena.dataset.saved = s.saved;
  arena.dataset.aid = s.aid;
  arena.dataset.ammo = s.stock;
  $("line").textContent = "0" + (s.level + 1) + " · " + wells[s.level].name + "　" + (s.aim + 1) + " 列";
  $("primary").textContent = "弹药 " + s.stock;
  $("second").textContent = "撤离 " + s.saved + " / " + quota(s);
  $("third").textContent = peer.connected ? "援助 " + s.aid + " / 2" : "补弹 " + s.bonus + " / 3";
  $("reset").disabled = false;
  $("undo").disabled = !!motion || won || !s.history.some((i) => i !== "aid");
  $("left").disabled = $("right").disabled = disabled;
  $("fire").disabled = disabled || !count;
  $("fire").textContent = count ? "发射 · " + count + " 块" : "空列";
  $("fire").classList.toggle("hot", count > 0);
  menu.forEach((b, i) => {
    b.className = i === s.level ? "current" : "";
    b.disabled = !!motion || i > open || i === s.level;
  });
  $("notice").hidden = !!motion || !(won || lost);
  $("result").textContent = won
    ? s.level === 4
      ? "星灵全部获救"
      : "撤离成功"
    : s.status === "mine"
      ? "红刺击穿底线"
      : "弹药用尽";
  $("reason").textContent = won
    ? "撤离 " + s.saved + " 位星灵，共发射 " + s.history.filter((i) => i !== "aid").length + " 次。"
    : s.status === "mine"
      ? "避开红刺下方相连的晶层。"
      : "寻找四块连在一起的晶层，争取补弹。";
  $("again").textContent = won ? (s.level === 4 ? "重返晨星" : "下一座井") : "撤回一步";
  $("log").textContent = lost
    ? "撤回最后一炮，重新选择目标。"
    : won
      ? "星灵已安全撤离。"
      : s.history.at(-1) === "aid"
        ? "同伴送来一发炮弹。"
        : s.last?.rescued
          ? "星灵撤离成功。继续清除另外的晶层。"
          : !s.level && !s.last
            ? "从第 3 列开火，一炮可击碎横向三块紫晶。"
            : s.last?.extra
              ? "连锁消除，工坊额外提供一发炮弹。"
              : "瞄准同色连片的底块。不要清空红刺下面的晶层。";
}
function reset(level = s.level) {
  cancelAnimationFrame(frame);
  motion = null;
  s = create(level);
  save();
  sound("select");
  draw();
}
function fire(index) {
  if (motion) return;
  const old = s.stack;
  if (!shoot(s, index)) return;
  if (s.status === "won") open = Math.max(open, Math.min(wells.length - 1, s.level + 1));
  if (s.last.group.length >= 3 && peer.connected && peer.send({ event: "ore", seq: sent + 1 })) sent++;
  save();
  const gone = new Set(s.last.group.map(([x, y]) => x + 8 * y));
  old.forEach((col, x) => {
    for (let y = 0; y < col.length; y++) {
      if (gone.has(x + 8 * y)) continue;
      if (col[y] === "P") gone.add(x + 8 * y);
      else break;
    }
  });
  sound("shot");
  motion = { cells: old, f: 0, gone, group: s.last.group };
  draw();
  const start = performance.now();
  function animate(now) {
    motion.f = Math.min(1, Math.max(0, (now - start) / 497));
    if (motion.f === 1) {
      motion = null;
      sound(
        s.status === "won" ? "win" : s.status !== "ready" ? "loss" : s.last.rescued ? "rune" : "hit",
      );
      draw();
      return;
    }
    render();
    frame = requestAnimationFrame(animate);
  }
  frame = requestAnimationFrame(animate);
}
function aim(col) {
  if (motion || s.status !== "ready" || col === s.aim || col < 0 || col > 7) return;
  s.aim = col;
  draw();
}
$("undo").onclick = () => {
  const sequence = s.history.slice();
  const i = sequence.findLastIndex((move) => move !== "aid");
  if (i < 0 || motion) return;
  sequence.splice(i, 1);
  s = restore(s.level, sequence);
  sound("select");
  save();
  draw();
};
$("left").onclick = () => aim((s.aim + 7) % 8);
$("right").onclick = () => aim((s.aim + 1) % 8);
$("fire").onclick = () => fire(s.aim);
$("again").onclick = () =>
  s.status === "won" ? reset((s.level + 1) % wells.length) : $("undo").click();
$("reset").onclick = () => reset();
const pick = (e) => {
  const rect = field.getBoundingClientRect();
  return scene.column((e.clientX - rect.left) / rect.width);
};
field.onclick = (e) => fire(pick(e));
field.onpointermove = (e) => {
  if (e.pointerType === "mouse") aim(pick(e));
};
addEventListener("keydown", (e) => {
  if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
  const k = e.key.toLowerCase();
  if (/^[1-8]$/.test(k)) fire(Number(k) - 1);
  else if (k === " ") fire(s.aim);
  else if (k === "arrowleft") $("left").click();
  else if (k === "arrowright") $("right").click();
  else if (k === "r") reset();
  else if (k === "z") $("undo").click();
  else return;
  e.preventDefault();
});
field.addEventListener("webglcontextrestored", render);
new ResizeObserver(render).observe(arena);
draw();
