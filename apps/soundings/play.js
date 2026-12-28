import { charts, start, advance, plan, sail, vector, clamp } from "./game.js";
import { paint, chart } from "./chart.js";
import { sound } from "../sound.js";
const $ = (id) => document.querySelector(id);
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches,
  records = {};
try {
  Object.assign(records, JSON.parse(localStorage.getItem("soundings.v1")));
} catch {}
const maps = charts.map(([name], i) => {
  let el = document.createElement("button");
  el.textContent = "0" + (i + 1);
  el.title = name;
  el.setAttribute("aria-label", name);
  el.disabled = true;
  $("#maps").append(el);
  return el;
});
let s,
  bg,
  fg,
  route,
  previous,
  acc = 0;
function refresh() {
  const planning = s.state === "plan",
    lost = s.state === "lost",
    won = s.state === "won";
  route = plan(s);
  $(".stage").dataset.state = s.state;
  $(".stage").dataset.chart = s.i;
  $("#area").textContent = s.name;
  $("#fuel").textContent = "燃料 " + s.fuel + " / " + charts[s.i][1];
  $("#count").textContent = "航标 " + s.built.length + " / " + s.buoys.length;
  $("#undo").disabled = (!planning && !lost) || !previous;
  $("#send").disabled = !planning;
  $("#reset").disabled = false;
  $("#end").hidden = !(won || lost);
  if (won || lost) {
    $("#end strong").textContent = won ? "全域通航" : s.cause;
    $("#end p").textContent = s.turn + " 次出航，建成 " + s.built.length + " 座航标";
    $("#next").textContent = won ? (s.i === charts.length - 1 ? "返回首图" : "驶向下一海域") : "重试本图";
  }
  maps.forEach((b, i) => {
    b.disabled = false;
    b.setAttribute("aria-pressed", i === s.i);
    b.dataset.won = !!records[i];
  });
  $("#best").textContent = records[s.i]
    ? "最短纪录　" + records[s.i] + " 次出航"
    : "未通航　/　已完成 " + Object.keys(records).length + " 张海图";
  const log = $("#log");
  log.classList.toggle("danger", !!route?.caught);
  log.textContent = route
    ? String(Math.round(450 + (s.bearing * 180) / Math.PI) % 360).padStart(3, "0") +
      "°　推力 " +
      Math.round((100 * s.power) / 304) +
      "%　" +
      (route.caught
        ? "危险 · 将被截停"
        : route.pickup.length
          ? "可建 " + route.pickup.map((b) => String.fromCharCode(b.i + 65)).join("、")
          : "航线未经过航标")
    : s.state === "sailing"
      ? "工程船航行中"
      : won
        ? "航标网络上线"
        : "可撤回末次出航";
}
function reset(i) {
  s = start(i);
  previous = null;
  chart(bg.context, s);
  bg.refresh();
  refresh();
}
function launch() {
  if (!route) return;
  previous = structuredClone(s);
  sound("cast");
  sail(s);
  acc = 0;
  refresh();
}
function steer(p) {
  if (!route) return;
  vector(s, p.x - s.player.x, p.y - s.player.y);
  refresh();
}
function create() {
  bg = this.textures.createCanvas("map", 960, 600);
  fg = this.textures.createCanvas("craft", 960, 600);
  this.add.image(0, 0, "map").setOrigin(0);
  this.add.image(0, 0, "craft").setOrigin(0);
  this.input.on("pointerdown", steer);
  this.input.on("pointermove", (p) => {
    if (p.isDown) steer(p);
  });
  $("#send").onclick = launch;
  $("#reset").onclick = () => reset(s.i);
  $("#next").onclick = () => reset(s.state === "won" ? (s.i + 1) % charts.length : s.i);
  $("#undo").onclick = () => {
    if (!previous) return;
    s = previous;
    previous = null;
    refresh();
    sound("select");
  };
  maps.forEach(
    (b, i) =>
      (b.onclick = () => {
        reset(i);
        sound("select");
      }),
  );
  addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.code === "KeyR") {
      reset(s.i);
      return;
    }
    if (e.code === "Space") {
      e.preventDefault();
      if (e.repeat) return;
      if (!$("#end").hidden) $("#next").click();
      else launch();
      return;
    }
    if (!route || !e.code.startsWith("Arrow")) return;
    e.preventDefault();
    const step = e.shiftKey ? 1 : 4;
    s.bearing += (((e.code === "ArrowRight") - (e.code === "ArrowLeft")) * step * Math.PI) / 180;
    s.bearing = Math.atan2(Math.sin(s.bearing), Math.cos(s.bearing));
    s.power = clamp(s.power + ((e.code === "ArrowUp") - (e.code === "ArrowDown")) * step * 2, 44, 304);
    refresh();
  });
  reset(0);
}
function update(t, dt) {
  if (s.state === "sailing") {
    acc += reduced ? 200 : Math.min(dt, 64) / 11;
    while (acc >= 1 && s.state === "sailing") {
      const n = s.built.length;
      advance(s);
      acc--;
      if (s.built.length > n) {
        sound("lock");
        refresh();
      }
      if (s.state === "sailing" && s.tick === s.route.ship.length) $("#log").textContent = "巡逻艇追击中";
    }
    if (s.state !== "sailing") {
      if (s.state === "won") {
        records[s.i] = Math.min(records[s.i] || Infinity, s.turn);
        try {
          localStorage.setItem("soundings.v1", JSON.stringify(records));
        } catch {}
      }
      sound(s.state === "won" ? "win" : s.state === "lost" ? "loss" : "select");
      refresh();
    }
  }
  paint(fg.context, s, route, reduced ? 0 : t);
  fg.refresh();
}
new Phaser.Game({
  type: Phaser.CANVAS,
  width: 960,
  height: 600,
  parent: "sea",
  audio: { noAudio: true },
  fps: { target: 45 },
  scene: { create, update },
  banner: false,
});
