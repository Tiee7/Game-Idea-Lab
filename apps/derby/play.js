import { campaign, $, reduced } from "../field-kit.js";
import { sound } from "../sound.js";
import { asset } from "../assets.js";
import { start, names, feint, possible, send, labels } from "./game.js";
import { mark, draw } from "./pitch.js";
$("#stands").src = asset("front.webp");
let kit,
  img,
  flight = null;
const buttons = Array.from(document.querySelectorAll(".pass"));
function render(s) {
  buttons.forEach((b, j) => {
    b.disabled = !!flight || !possible(s, j);
    b.textContent = labels[j] + (s.phase === 5 ? "射" : "路");
  });
  $("#info").textContent = s.note + "　/　长传 " + s.stamina;
  $("#fake").disabled = !s.feint || s.state !== "plan" || !!flight;
  $(".stage").dataset.busy = flight ? "yes" : "no";
}
function play(j) {
  if (flight || !possible(kit.s, j)) return;
  flight = { dest: j, t: 0 };
  sound("hit");
  kit.draw();
}
function create() {
  const pitch = this.textures.createCanvas("pitch", 960, 432);
  mark(pitch.context);
  pitch.refresh();
  this.add.image(0, 0, "pitch").setOrigin(0);
  img = this.textures.createCanvas("players", 960, 432);
  this.add.image(0, 0, "players").setOrigin(0);
  this.input.on("pointerdown", (p) => play(Math.max(0, Math.min(2, Math.floor((p.y - 36) / 120)))));
  buttons.forEach((b, n) => (b.onclick = () => play(n)));
  $("#fake").onclick = () => {
    if (feint(kit.s)) {
      sound("dodge");
      kit.draw();
    }
  };
  kit = campaign({
    id: "derby",
    names,
    start: (i) => {
      flight = null;
      return start(i);
    },
    report: (s) => ({
      left: "触球 " + s.phase + "/6",
      right: "机会 " + s.lives,
      win: "破门得分",
      loss: "终场哨响",
      summary: "尝试 " + Math.min(3, s.attempt + 1) + " 次　·　" + names[s.i],
      score: s.lives * 30 + s.stamina * 5 + s.feint * 5,
    }),
    render,
    keydown(e) {
      if (["1", "2", "3"].includes(e.key)) play(+e.key - 1);
      if (e.code === "KeyF") $("#fake").click();
    },
  });
}
function update(t, dt) {
  const s = kit.s;
  if (flight) {
    flight.t += reduced ? 1 : Math.min(dt, 70) / 360;
    if (flight.t >= 1) {
      const lives = s.lives;
      send(s, flight.dest);
      flight = null;
      sound(lives !== s.lives ? "hurt" : "lock");
      kit.draw();
    }
  }
  draw(img.context, s, flight);
  img.refresh();
}
new Phaser.Game({
  type: Phaser.CANVAS,
  width: 960,
  height: 432,
  parent: "pitch",
  audio: { noAudio: true },
  scene: { create, update },
  banner: false,
});
