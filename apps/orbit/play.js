import "../game-guide.js";
import { flight, swap, pulse, tick, rings } from "./game.js";
const $ = (s) => document.querySelector(s),
  canvas = $("canvas"),
  ctx = canvas.getContext("2d");
let s = flight(),
  last = 0,
  frame;
const cx = 240,
  cy = 155;
// Render the static sky once, down to the one-pixel dust.
let seed = 413;
function rand() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
function box(x, y, w, h, c) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}
function circle(x, y, r, c) {
  ctx.fillStyle = c;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}
const grad = ctx.createRadialGradient(187, 163, 16, 190, 152, 290);
grad.addColorStop(0, "#9a2833");
grad.addColorStop(0.48, "#531c3b");
grad.addColorStop(1, "#0f0c23");
ctx.fillStyle = grad;
ctx.fillRect(0, 0, 480, 310);
for (let i = 0; i < 3700; i++) {
  const x = rand() * 480,
    y = 258 - x * 0.47 + (rand() + rand() + rand() - 1.5) * 90;
  box(
    x,
    y,
    rand() * 7 + 1,
    rand() * 4 + 1,
    rand() > 0.6 ? "#ff75361c" : "#180f3326",
  );
}
for (let i = 0; i < 530; i++) {
  const x = rand() * 480,
    y = rand() * 310;
  box(x, y, 1, 1, rand() > 0.5 ? "#fcae8a" : "#ffddc7");
  if (i % 37 === 0) {
    box(x - 2, y, 5, 1, "#ffbe7b");
    box(x, y - 2, 1, 5, "#ffdeb7");
  }
}
circle(cx, cy, 61, "#ff532224");
circle(cx, cy, 54, "#ff6a32");
for (let y = -52; y <= 52; y++) {
  const width = Math.sqrt(52 * 52 - y * y);
  for (let x = -width; x <= width; x++) {
    const band =
      Math.sin(y * 0.44 + Math.cos(x * 0.06) + x * 0.044) +
      Math.sin(y * 0.72 + x * 0.19) * 0.31;
    const value = Math.floor(band + 2.7 - x / 31 - y / 42 + rand() * 0.6);
    box(
      cx + x,
      cy + y,
      1,
      1,
      [
        "#4e1936",
        "#802239",
        "#b33237",
        "#e1452f",
        "#fb7134",
        "#ffa746",
        "#ffda85",
      ][Math.max(0, Math.min(6, value))],
    );
  }
}
for (let x = -83; x < 84; x++) {
  const y = cy + x * 0.26 + 12 * Math.sqrt(1 - (x / 84) ** 2);
  box(cx + x, y, 1, 3, "#ff9961");
  box(cx + x, y + 4, 1, 1, "#ffda85");
}
const background = ctx.getImageData(0, 0, 480, 310);
function rock(x, y) {
  circle(x, y, 11, "#200e1c");
  circle(x - 1, y - 1, 9, "#f08c51");
  circle(x + 1, y + 1, 9, "#71384c");
  box(x - 6, y - 3, 5, 5, "#391e32");
  box(x + 1, y + 3, 4, 4, "#452239");
  box(x + 2, y - 6, 4, 3, "#b95c4a");
}
function star(x, y) {
  circle(x, y, 11, "#ffb41939");
  for (let j = -8; j <= 8; j++) {
    const w = 1 + Math.floor((8 - Math.abs(j)) * 0.6);
    box(x - w, y + j, w * 2, 1, "#ffcf25");
    if (w > 2) box(x - w + 2, y + j, w - 2, 1, "#ffffbe");
  }
}
function at(angle, r) {
  return [cx + Math.cos(angle) * r, cy + Math.sin(angle) * r];
}
function draw() {
  ctx.putImageData(background, 0, 0);
  for (const r of rings) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = "#ffc59188";
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  for (const g of s.gates) {
    if (!g.safe) rock(...at(g.at, rings[1 - g.lane]));
    star(...at(g.at, rings[g.lane]));
  }
  const r = rings[0] + s.lane * (rings[1] - rings[0]),
    [x, y] = at(s.phase, r);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(s.phase + Math.PI / 2);
  box(-24, -2, 19, 4, "#24d7ff");
  box(-14, -9, 8, 18, "#224466");
  box(-10, -8, 7, 16, "#18c6ff");
  box(-7, -5, 11, 10, "#fbfeff");
  box(4, -3, 6, 6, "#fbfeff");
  box(10, -1, 4, 2, "#fbfeff");
  box(-4, -2, 6, 4, "#25529d");
  ctx.restore();
  if (s.wave > 0) {
    ctx.beginPath();
    ctx.arc(x, y, (0.43 - s.wave) * 760, 0, Math.PI * 2);
    ctx.strokeStyle = "#fff4a5";
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.font = "14px monospace";
  ctx.fillStyle = "#fff3cc";
  ctx.fillText(String(s.score).padStart(6, "0"), 14, 26);
  ctx.fillText("×" + Math.min(5, Math.max(1, s.combo)), 15, 46);
  for (let i = 0; i < 3; i++)
    box(412 + i * 18, 16, 13, 7, i < s.health ? "#5cf4fa" : "#6a4855");
  if (s.flash) box(0, 0, 480, 310, "#ff3f3238");
}
function hud() {
  const playing = s.status === "running";
  $("#launch").hidden = playing;
  $("#launch").textContent =
    { ready: "▶ 开始飞行", paused: "▶ 继续飞行", lost: "↻ 再飞一次" }[
      s.status
    ] ?? "";
  $("#voyage").textContent =
    (s.status === "lost" ? "航行结束" : "护盾 " + s.health + "/3") +
    " · " +
    s.score +
    " 分 · 连击 " +
    s.combo;
  $("#pulse").textContent = "脉冲 " + s.charge + "/3";
  $("#switch").disabled = !playing;
  $("#pause").disabled = !playing;
  $("#pulse").disabled = s.charge < 3 || !playing;
  $("#tip").textContent =
    s.status === "lost"
      ? "穿过 " + s.passed + " 道星门。"
      : s.charge === 3
        ? "蓄满时得分翻倍。释放脉冲可清除前方三道门的陨石。"
        : "";
}
function loop(time) {
  if (s.status !== "running") return;
  const n = s.passed;
  tick(s, Math.max(0, Math.min(0.05, (time - last) / 1000)));
  last = time;
  draw();
  if (s.passed !== n) hud();
  if (s.status === "running") frame = requestAnimationFrame(loop);
}
function launch() {
  if (s.status === "running") return;
  if (s.status === "lost") s = flight(s.fast);
  s.status = "running";
  hud();
  last = performance.now();
  frame = requestAnimationFrame(loop);
}
function pause() {
  if (s.status === "running") {
    cancelAnimationFrame(frame);
    s.status = "paused";
    hud();
  }
}
$("#launch").onclick = launch;
$("#pause").onclick = pause;
canvas.onclick = $("#switch").onclick = () => swap(s);
$("#pulse").onclick = () => {
  pulse(s);
  hud();
};
$("#mode").onchange = (e) => {
  pause();
  s = flight(e.target.value === "fast");
  e.target.blur();
  hud();
  draw();
};
document.onvisibilitychange = () => {
  if (document.hidden) pause();
};
window.onblur = pause;
document.onkeydown = (e) => {
  if (e.target.matches("select") || e.altKey || e.ctrlKey || e.metaKey) return;
  if (["Space", "KeyP", "KeyX"].includes(e.code)) {
    e.preventDefault();
    if (e.repeat) return;
    if (e.code === "Space") s.status === "running" ? swap(s) : launch();
    if (e.code === "KeyP") s.status === "paused" ? launch() : pause();
    if (e.code === "KeyX") {
      pulse(s);
      hud();
    }
  }
};
s = flight($("#mode").value === "fast");
draw();
hud();
