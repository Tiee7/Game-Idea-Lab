import { campaign, $ } from "../field-kit.js";
import { sound } from "../sound.js";
import { asset } from "../assets.js";
import { createPeer } from "../partner.js";
import { start, enter, count, can, inBand, tick, parry, names, sonar } from "./game.js";
$("#scope img").src = asset("plate.webp");
let cursor = -1,
  peer;
const cells = Array.from({ length: 12 }, (_, i) => {
  const b = document.createElement("button");
  b.onclick = () => {
    if (enter(kit.s, i)) {
      sound(kit.s.state === "attack" ? "kill" : "lock");
      cursor = -1;
      kit.draw();
    }
  };
  $("#net").append(b);
  return b;
});
function render(s) {
  const firing = s.state === "attack";
  cells.forEach((b, i) => {
    const seen = s.seen.includes(i),
      trap = (seen || s.signal.includes(i)) && s.traps.includes(i);
    b.className = (trap ? "trap" : seen ? "clear" : "") + (cursor === i ? " focus" : "");
    b.disabled = !can(s, i);
    b.textContent = trap ? (seen ? "×" : "!") : seen ? count(s, i) : String(i + 1).padStart(2, "0");
    b.setAttribute(
      "aria-label",
      i + 1 + " 号舱 · " + (trap ? "寄生" : seen ? count(s, i) + " 处相邻寄生" : "未调查"),
    );
  });
  $("#seal").disabled = firing || s.steps < 2;
  $("#seal").setAttribute("aria-pressed", s.marked);
  $("#repel").disabled = !firing;
  $("output").textContent = s.note;
  $("#scope span").textContent = "DEPTH  −" + (1100 + s.i * 127) + " M　/　" + Math.ceil(s.delay) + " s";
  $("meter").value = s.delay / (65 - s.i * 3);
}
function update(s, dt, k) {
  const state = s.state,
    t = Math.ceil(s.delay);
  tick(s, dt);
  if (state !== s.state || Math.ceil(s.delay) !== t) k.draw();
  if (state === "attack" && s.state !== state) sound("hurt");
  $(".stage").dataset.hit = inBand(s);
  $("#ping").style.setProperty("--size", Math.max(3, 90 - s.progress * 79) + "%");
}
const kit = campaign({
  id: "echo",
  names,
  start: (i) => {
    cursor = -1;
    return start(i);
  },
  report: (s) => ({
    left: "步数 " + s.steps,
    right: "耐压 " + s.hp,
    summary: s.seen.length + " / 12 舱　·　成功反震 " + s.parries + " 次",
    win: "通道已肃清",
    loss: s.hp <= 0 ? "舱壁崩裂" : s.delay <= 0 ? "氧气耗尽" : "队伍被困",
    score: s.hp * 30 + s.steps * 2 + s.parries * 4 + Math.ceil(s.delay),
  }),
  render,
  tick: update,
  canPause: (s) => ["run", "attack"].includes(s.state),
  keydown(e, s, k) {
    if (e.code === "KeyF") $("#seal").click();
    if (e.code === "Space") {
      e.preventDefault();
      $("#repel").click();
    }
    const d = { ArrowUp: -4, ArrowDown: 4, ArrowLeft: -1, ArrowRight: 1 }[e.code];
    if (d) {
      e.preventDefault();
      cursor = (Math.max(cursor, 0) + d + 12) % 12;
      k.draw();
    }
    if (e.code === "Enter" && cursor >= 0) {
      e.preventDefault();
      cells[cursor].click();
    }
  },
});
$("#seal").onclick = () => {
  kit.s.marked = !kit.s.marked;
  sound("select");
  kit.draw();
};
$("#repel").onclick = () => {
  if (kit.paused) return;
  const ok = parry(kit.s);
  sound(ok ? "parry" : "hurt");
  if (ok) peer.send({ ping: 1 });
  kit.draw();
};
$("#ping").onclick = () => $("#repel").click();
peer = createPeer({
  id: "echo",
  tip: "成功反震会向同伴发送声呐定位。对方未调查的寄生舱会标上叹号，每区最多三次。",
  receive: (m) => {
    if (m.ping === 1 && sonar(kit.s)) {
      sound("rune");
      kit.draw();
    }
  },
});
