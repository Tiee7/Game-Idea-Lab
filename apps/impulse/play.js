import { stages, start, sum, windowMs, push, play, shield, strike, step } from "./game.js";
import { base, draw } from "./press.js";
import { drum, sound } from "../sound.js";
const $ = (s) => document.querySelector(s),
  motion = !matchMedia("(prefers-reduced-motion: reduce)").matches;
const records = {};
try {
  Object.assign(records, JSON.parse(localStorage.getItem("impulse.v1")));
} catch {}
const maps = stages.map(([name], i) => {
  const btn = document.createElement("button");
  btn.disabled = true;
  btn.title = name;
  btn.textContent = "0" + (i + 1);
  btn.setAttribute("aria-label", name);
  $("#maps").append(btn);
  return btn;
});
let s,
  front,
  last,
  beat,
  paused = false;
const live = () => ["play", "tail"].includes(s.phase);
function sync() {
  const over = s.phase === "won" || s.phase === "lost",
    plan = s.phase === "plan";
  $(".stage").dataset.state = paused ? "paused" : s.phase;
  $("#area").textContent = s.title + " · " + s.bpm + " BPM";
  $("#count").textContent = "工位 " + sum(s) + "/16";
  $("#life").textContent = "耐久 " + s.hp;
  $("#left").disabled = $("#right").disabled = !plan;
  $("#shield").disabled = !plan || s.cool < 2;
  $("#shield").textContent = "护盾 " + (s.shield ? "开" : s.cool + "/2");
  $("#shield").setAttribute("aria-pressed", s.shield);
  $("#play").disabled = over;
  $("#reset").disabled = false;
  $("#play").textContent = paused ? "继续" : live() ? "暂停" : "开机 " + (s.bar + 1) + "/" + s.max;
  $("#cover").hidden = !over && !paused;
  const best = records[s.i];
  $("#best").textContent =
    best === undefined
      ? "未通过　/　已完成 " + Object.keys(records).length + " 间"
      : "最佳表现　" + best + " 次精准弹反";
  for (const [i, b] of maps.entries()) {
    b.disabled = false;
    b.setAttribute("aria-pressed", s.i === i);
    b.classList.toggle("clear", records[i] !== undefined);
  }
  if (paused || over) {
    $("#cover strong").textContent = paused
      ? "暂停检修"
      : s.phase === "won"
        ? "全线复工"
        : s.hp
          ? "供电不足"
          : "锻锤击穿";
    $("#cover p").textContent = sum(s) + " 个工位通电　·　" + s.perfect + " 次精准弹反";
    $("#next").textContent = paused
      ? "继续开机"
      : s.phase === "won"
        ? s.i === 5
          ? "返回首间"
          : "下一间"
        : "重新开机";
  }
}
function reset(i) {
  s = start(i);
  paused = false;
  beat = -1;
  sync();
}
function toggle() {
  if (s.phase === "plan") {
    play(s);
    beat = -1;
  } else if (live()) paused = !paused;
  last = performance.now();
  sync();
}
function emit(old) {
  if (s.flash && s.flash !== old) {
    sound({ miss: "hurt", hit: "hit", perfect: "parry", block: "dodge" }[s.flash.grade]);
  }
  if (s.phase === "won") {
    sound("win");
    records[s.i] = Math.max(records[s.i] || 0, s.perfect);
    try {
      localStorage.setItem("impulse.v1", JSON.stringify(records));
    } catch {}
  } else if (s.phase === "lost") sound("loss");
  sync();
}
function clock() {
  if (paused || !live()) return;
  const now = performance.now(),
    old = s.flash,
    mode = s.phase;
  if (now - last > 400) {
    toggle();
    return;
  }
  step(s, Math.max(0, now - last));
  last = now;
  let t = Math.floor((2 * s.time) / s.period);
  if (live() && beat !== t) {
    beat = t;
    drum(t, s.i);
  }
  if (mode !== s.phase || s.flash !== old) emit(old);
}
function tap(i) {
  clock();
  if (paused || s.phase !== "play") return;
  const old = s.flash;
  strike(s, i);
  if (old !== s.flash) emit(old);
}
function create() {
  const back = this.textures.createCanvas("plant", 960, 600);
  front = this.textures.createCanvas("rails", 960, 600);
  base(back.context);
  back.refresh();
  this.add.image(0, 0, "plant").setOrigin(0);
  this.add.image(0, 0, "rails").setOrigin(0);
  const size = () => {
    this.cameras.main.centerOn(480, 300);
  };
  this.scale.on("resize", size);
  const resize = () => this.scale.resize($("#rail").offsetWidth <= 560 ? 600 : 960, 600);
  new ResizeObserver(resize).observe($("#rail"));
  resize();
  this.input.on("pointerdown", (p) => {
    const x = this.cameras.main.getWorldPoint(p.x, p.y).x;
    tap(Math.floor((x - 228) / 126));
  });
  $("#play").onclick = toggle;
  $("#next").onclick = () => (paused ? toggle() : reset(s.phase === "won" ? (s.i + 1) % 6 : s.i));
  $("#reset").onclick = () => reset(s.i);
  maps.forEach((b, i) => (b.onclick = () => reset(i)));
  for (const [d, key] of [
    [1, "#right"],
    [-1, "#left"],
  ])
    $(key).onclick = () => {
      push(s, d);
      sound("select");
      sync();
    };
  $("#shield").onclick = () => {
    shield(s);
    sound("lock");
    sync();
  };
  addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
    const i = ["KeyD", "KeyF", "KeyJ", "KeyK"].indexOf(e.code);
    if (i !== -1) {
      tap(i);
      return;
    }
    const sel = {
      Space: $("#cover").hidden ? "#play" : "#next",
      ArrowRight: "#right",
      ArrowLeft: "#left",
      KeyR: "#reset",
    }[e.code];
    if (sel) {
      e.preventDefault();
      $(sel).click();
    }
  });
  function stop() {
    if (live() && !paused) toggle();
  }
  addEventListener("blur", stop);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
  });
  reset(0);
}
function update(t) {
  clock();
  const n = s.notes[s.index];
  $(".stage").dataset.cue =
    !paused && s.phase === "play" && Math.abs(n.at - s.time) <= windowMs(s) ? "DFJK"[n.lane] : "";
  draw(front.context, s, t, motion);
  front.refresh();
}
new Phaser.Game({
  type: Phaser.CANVAS,
  width: 960,
  height: 600,
  parent: "rail",
  audio: { noAudio: true },
  scene: { create, update },
  banner: false,
});
