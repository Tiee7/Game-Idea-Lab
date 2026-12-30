import { begin, lines, act, tick, assist, legal, W, H } from "./game.js";
import { sound } from "../sound.js";
import { asset } from "../assets.js";
import { createPeer } from "../partner.js";
const $ = (q) => document.querySelector(q);
$("#rail").src = asset("front.webp");
const motion = !matchMedia("(prefers-reduced-motion: reduce)").matches;
let s,
  peer,
  trail = 0,
  first = -1,
  hover = -1,
  cursor = -1,
  hint = [],
  paused = false,
  down = -1,
  records = {},
  coins = [],
  board,
  back,
  trip = 0;
try {
  Object.assign(records, JSON.parse(localStorage.getItem("cinder.v1")));
} catch {}
const tabs = lines.map(([name], i) => {
  const el = document.createElement("button");
  el.textContent = name;
  el.disabled = true;
  $("#lines").append(el);
  el.onclick = () => reset(i);
  return el;
});
function make(c, n) {
  c.translate(50, 50);
  const ink = "#211f1c",
    ivory = "#ece0c7",
    dark = n === 0 || n === 3;
  const fg = dark ? ivory : ink;
  const circle = (r, color, width = 1, fill = false, x = 0, y = 0) => {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fillStyle = c.strokeStyle = color;
    c.lineWidth = width;
    fill ? c.fill() : c.stroke();
  };
  const g = c.createLinearGradient(-34, -30, 32, 35);
  g.addColorStop(0, dark ? "#49433c" : "#fff7de");
  g.addColorStop(1, dark ? "#100e0d" : "#c8bca6");
  c.fillStyle = "#120f0c";
  c.fillRect(-43, -40, 86, 88);
  c.fillStyle = g;
  c.fillRect(-43, -44, 86, 86);
  c.strokeStyle = "#9e9484";
  c.strokeRect(-42, -43, 84, 84);
  circle(38, fg);
  circle(33, fg, 1.8);
  for (let i = 0; i < 48; i++) {
    c.rotate(Math.PI / 24);
    c.fillStyle = fg;
    c.fillRect(-0.8, 34, 1.6, 2.7);
  }
  c.fillStyle = fg;
  if (n === 0) {
    circle(23, fg, 1, true);
    circle(20, ink, 1, true, 9, -5);
    circle(3.5, ivory, 1, true, 13, -7);
  } else if (n === 1) {
    circle(10, fg, 1, true);
    for (let i = 0; i < 12; i++) {
      c.rotate(Math.PI / 6);
      c.fillRect(-1.9, 14, 3.8, i % 2 ? 7 : 12);
    }
  } else {
    const points = n === 2 ? 3 : n === 3 ? 4 : 5;
    c.beginPath();
    for (let i = 0; i < points * 2; i++) {
      let a = (Math.PI * i) / points,
        r = i % 2 ? (n === 2 ? 13 : 10) : 27;
      c.lineTo(r * Math.sin(a), -r * Math.cos(a));
    }
    c.closePath();
    c.fill();
    circle(4, dark ? ink : ivory, 1, true, 0, n === 2 ? 1 : 0);
  }
}
function sync(text) {
  const over = ["won", "lost"].includes(s.phase);
  $(".stage").dataset.state = paused ? "pause" : trail ? "clear" : s.phase;
  $("#time").textContent = Math.ceil(s.time) + " 秒";
  $("#life").textContent = "机会 " + s.tries;
  $("#area").textContent = s.name + " 线";
  $("#charge").textContent = s.fuel + " / " + s.target;
  $("#boiler").textContent =
    ["", "I", "II", "III"][s.level] +
    (s.level < 3 ? "　" + "◆".repeat(s.runes.length) + "◇".repeat(3 - s.runes.length) : "");
  $(".track i").style.width = Math.min(100, (s.fuel * 100) / s.target) + "%";
  if (text) $("#text").textContent = text;
  $("#pause").disabled = s.phase !== "run";
  $("#pause").textContent = paused ? "继续" : "暂停";
  $("#hint").disabled = paused || over || !!trail;
  $("#reset").disabled = false;
  $("#best").textContent = records[s.i] ? "最少交换　" + records[s.i] + " 次" : "集齐三种炉印可提升锅炉等级";
  tabs.forEach((b, i) => {
    b.disabled = false;
    b.setAttribute("aria-pressed", s.i === i);
  });
  $("#cover").hidden = !paused && (!over || !!trail);
  if (!$("#cover").hidden) {
    $("#cover strong").textContent = paused
      ? "中途停靠"
      : s.phase === "won"
        ? "列车安全驶离"
        : s.tries
          ? "月蚀降临"
          : "炉膛熄灭";
    $("#cover p").textContent = s.moves + " 次换印　·　" + s.fuel + " 单位燃料";
    $("#next").textContent = paused ? "继续行驶" : s.phase === "won" ? "下一站" : "换一盘重试";
  }
}
function reset(i, reroll = false) {
  trip = reroll ? trip + 1 : 0;
  s = begin(i, 672 + trip * 59);
  first = hover = cursor = down = -1;
  paused = false;
  trail = 0;
  hint = [];
  sync("点按两枚炉印");
}
function pair(i, j) {
  if (trail || paused || !["plan", "run"].includes(s.phase)) return;
  first = -1;
  hint = [];
  if (act(s, i, j)) {
    trail = motion ? s.log.length * 235 : 0;
    if (s.phase === "won") {
      records[s.i] = Math.min(records[s.i] || Infinity, s.moves);
      try {
        localStorage.setItem("cinder.v1", JSON.stringify(records));
      } catch {}
    }
    if (peer.connected && s.log.length > 1) {
      peer.send({ aid: 1 });
      $("#friend").textContent = "已送出燃料";
    }
    sound(s.phase === "won" ? "win" : s.log.length > 1 ? "rune" : "lock");
    sync(s.log.length + " 连消　+" + s.log.reduce((t, a) => t + a.gain, 0));
  } else {
    sound("hurt");
    sync("未成线 · 机会 −1");
  }
}
function select(i) {
  if (i < 0 || paused || trail || !["plan", "run"].includes(s.phase)) return;
  if (first === -1) {
    first = i;
    sound("select");
  } else if (first === i) first = -1;
  else pair(first, i);
}
function pause() {
  if (s.phase === "run") {
    paused = !paused;
    down = -1;
    sync();
  }
}
function cell(p) {
  return p.x >= 0 && p.y >= 0 && p.x < 700 && p.y < 500
    ? Math.floor(p.y / 100) * W + Math.floor(p.x / 100)
    : -1;
}
function create() {
  board = this.textures.createCanvas("press", 700, 500);
  this.add.image(0, 0, "press").setOrigin(0);
  for (let i = 0; i < 5; i++) {
    const tex = this.textures.createCanvas("coin" + i, 100, 100);
    make(tex.context, i);
    coins.push(tex.canvas);
  }
  this.input.on("pointerdown", (p) => {
    if (!trail && !paused) down = cell(p);
  });
  this.input.on("pointermove", (p) => {
    hover = cell(p);
  });
  this.input.on("pointerup", (p) => {
    const i = cell(p);
    if (down >= 0 && i >= 0) {
      if (i !== down) pair(down, i);
      else select(i);
    }
    down = -1;
    hover = -1;
  });
  this.input.on("pointerupoutside", () => {
    down = hover = -1;
  });
  $("#reset").onclick = () => reset(s.i);
  $("#pause").onclick = pause;
  $("#next").onclick = () =>
    paused ? pause() : reset(s.phase === "won" ? (s.i + 1) % 3 : s.i, s.phase === "lost");
  $("#hint").onclick = () => {
    hint = legal(s.a)[0].slice(0, 2);
    cursor = hint[0];
    first = -1;
    if (s.phase === "run") tick(s, 3);
    sync(s.phase === "plan" ? "金框可交换" : "提示 · 用时 3 秒");
  };
  addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const dir = { ArrowUp: -W, ArrowDown: W, ArrowLeft: -1, ArrowRight: 1 }[e.code];
    if (dir) {
      e.preventDefault();
      document.activeElement?.blur();
      cursor = (Math.max(0, cursor) + dir + W * H) % (W * H);
    }
    if (e.repeat) return;
    if (e.code === "Enter" && !e.target.closest("button")) {
      e.preventDefault();
      select((cursor = Math.max(0, cursor)));
    }
    if (e.code === "KeyP") pause();
    if (e.code === "KeyR") reset(s.i);
  });
  addEventListener("blur", () => {
    if (!paused) pause();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && !paused) pause();
  });
  reset(0);
  peer = createPeer({
    id: "cinder",
    tip: "每次连消两轮或更多，给同伴的列车补充一份燃料。最后一份需要自己收集。",
    open: () => ($("#friend").textContent = "双车同行"),
    close: () => ($("#friend").textContent = "单人行车"),
    receive: (m) => {
      if (m.aid === 1 && assist(s)) {
        sound("lock");
        $("#friend").textContent = "同伴补给 +1";
        sync();
      }
    },
  });
}
function update(t, dt) {
  if (!paused) {
    if (trail) {
      trail = Math.max(0, trail - dt);
      if (!trail) sync();
    } else if (s.phase === "run") {
      const last = Math.ceil(s.time);
      tick(s, dt / 1000);
      if (Math.ceil(s.time) !== last) sync();
      if (s.phase === "lost") sound("loss");
    }
  }
  const c = board.context;
  c.fillStyle = "#28251f";
  c.fillRect(0, 0, 700, 500);
  const frame = trail ? s.log[s.log.length - Math.ceil(trail / 235)] : null,
    tiles = frame?.b ?? s.a;
  for (const [i, n] of tiles.entries()) {
    const x = (i % W) * 100,
      y = Math.floor(i / W) * 100;
    c.save();
    c.translate(x + 50, y + 50);
    const marked = first === i || down === i || hint.includes(i);
    if (marked || cursor === i) {
      c.strokeStyle = marked ? "#ffb636" : "#f8ebce";
      c.lineWidth = marked ? 6 : 2;
      c.strokeRect(-46, -46, 92, 92);
    }
    if (frame?.hit.includes(i)) {
      c.fillStyle = "#e8b264";
      c.fillRect(-43, -43, 86, 86);
      c.globalAlpha = (trail % 235) / 235;
      c.scale(c.globalAlpha, c.globalAlpha);
    }
    c.drawImage(coins[n], -50, -50);
    c.restore();
  }
  if (down >= 0 && hover >= 0 && hover !== down) {
    c.beginPath();
    for (let k of [down, hover]) c.lineTo((k % W) * 100 + 50, Math.floor(k / W) * 100 + 50);
    c.lineWidth = 7;
    c.strokeStyle = "#cc502c";
    c.lineCap = "round";
    c.stroke();
  }
  board.refresh();
}
new Phaser.Game({
  type: Phaser.CANVAS,
  width: 700,
  height: 500,
  parent: "mint",
  audio: { noAudio: true },
  scene: { create, update },
  banner: false,
});
