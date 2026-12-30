import { begin, units, campaigns, order, summon, tick, reinforce, upgrade } from "./game.js";
import { sound } from "../sound.js";
import { asset } from "../assets.js";
import { createPeer } from "../partner.js";
import { draw } from "./race.js";
const $ = (q) => document.querySelector(q);
const photo = $("#scene");
photo.src = asset("front.webp");
let s,
  selected = 1,
  board,
  peer,
  paused = false,
  best = {},
  memo;
try {
  Object.assign(best, JSON.parse(localStorage.getItem("aether.v1")));
} catch {}
function choices(id, rows, fn) {
  return rows.map(([name, cost], i) => {
    const b = document.createElement("button");
    b.disabled = true;
    b.textContent = name + (id === "#units" ? " · " + cost : "");
    b.onclick = () => fn(i);
    $(id).append(b);
    return b;
  });
}
const tabs = choices("#maps", campaigns, (i) => reset(i));
const options = choices("#units", units, (i) => {
  selected = i;
  sound("select");
  sync();
});
function sync() {
  const over = s.phase === "won" || s.phase === "lost";
  $(".stage").dataset.state = paused ? "pause" : s.phase;
  $(".stage").dataset.round = Math.min(s.turn + 1, s.rounds);
  $("#round").textContent = "调度 " + Math.min(s.turn + 1, s.rounds) + " / " + s.rounds;
  $("#score").textContent = s.score + " 分";
  $("#guards").textContent = "城防 " + s.guards;
  $("#supply").textContent = "补给 " + s.energy + "　工坊 " + s.level + " 级";
  $("#message").textContent =
    s.turn >= s.rounds ? "末队冲刺" : s.spent ? "整备中 · 已派兵" : "点选赛道派兵 →";
  $("#best").textContent =
    (best[s.i] ? "最佳战绩 " + best[s.i] + " 分" : "城门可承受三次突破") +
    (peer.connected ? "　·　同伴补给 " + s.aid : "");
  $("#pause").disabled = s.phase !== "run";
  $("#pause").textContent = paused ? "继续" : "暂停";
  $("#reset").disabled = false;
  $("#build").disabled = paused || over || s.level >= 3 || s.stock < 2;
  $("#build").textContent = s.level < 3 ? "扩建 " + s.stock + "/2" : "工坊满级";
  tabs.forEach((b, i) => {
    b.disabled = false;
    b.setAttribute("aria-pressed", s.i === i);
  });
  options.forEach((b, i) => {
    b.disabled = paused || over || s.energy < units[i][1];
    b.setAttribute("aria-pressed", selected === i);
  });
  $("#end").hidden = !paused && !over;
  if (paused || over) {
    $("#end strong").textContent = paused
      ? "休战"
      : s.phase === "won"
        ? "守住白塔"
        : s.guards
          ? "军功不足"
          : "城门失守";
    $("#end p").textContent = s.score + " 分　·　敌方突破 " + s.enemy + " 次";
    $("#next").textContent = paused ? "继续" : s.phase === "won" ? "下一战" : "重试";
  }
}
function reset(i) {
  s = begin(i);
  paused = false;
  selected = 1;
  memo = "";
  sync();
}
function pause() {
  if (s.phase === "run") {
    paused = !paused;
    sync();
  }
}
function send(lane) {
  if (paused) return;
  if (summon(s, selected, lane)) {
    sound("cast");
    sync();
  } else if (!s.spent) {
    sound("hurt");
    $("#message").textContent = "补给不足，换一种兵种";
  }
}
function create() {
  board = this.textures.createCanvas("race", 960, 410);
  this.add.image(0, 0, "race").setOrigin(0);
  this.input.on("pointerdown", (p) => send(Math.min(2, Math.floor(p.y / 136))));
  $("#pause").onclick = pause;
  $("#next").onclick = () => (paused ? pause() : reset(s.phase === "won" ? (s.i + 1) % 3 : s.i));
  $("#reset").onclick = () => reset(s.i);
  $("#build").onclick = () => {
    if (upgrade(s)) {
      sound("rune");
      sync();
    }
  };
  addEventListener("keydown", (e) => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.code === "Space") {
      e.preventDefault();
      pause();
    }
    const k = ["KeyA", "KeyS", "KeyD"].indexOf(e.code);
    if (k !== -1) options[k].click();
    if (["1", "2", "3"].includes(e.key)) send(Number(e.key) - 1);
    if (e.code === "KeyE") $("#build").click();
  });
  addEventListener("blur", () => {
    if (!paused) pause();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && !paused) pause();
  });
  peer = createPeer({
    id: "aether",
    tip: "联机并肩作战，每夺取一个宝箱就为同伴送一份补给，每场最多接收六次。",
    open: () => sync(),
    close: () => sync(),
    receive: (m) => {
      if (m.loot === 1 && reinforce(s)) {
        sound("lock");
        sync();
      }
    },
  });
  reset(0);
}
function update(t, dt) {
  if (!paused && s.phase === "run") {
    tick(s, Math.min(dt, 100) / 1000);
    for (const event of s.pending.splice(0)) {
      sound({ loot: "lock", clash: "parry", hurt: "hurt", arrive: "rune" }[event]);
      if (event === "loot" && peer.connected) peer.send({ loot: 1 });
    }
    if (s.phase === "won") {
      sound("win");
      best[s.i] = Math.max(best[s.i] || 0, s.score);
      try {
        localStorage.setItem("aether.v1", JSON.stringify(best));
      } catch {}
    }
    if (s.phase === "lost") sound("loss");
    const key = [s.phase, s.turn, s.score, s.guards, s.stock, s.energy].join();
    if (key !== memo) {
      memo = key;
      sync();
    }
  }
  $("#clock i").style.width = (s.turn >= s.rounds ? 0 : 100 * (1 - (s.time % s.tempo) / s.tempo)) + "%";
  draw(board.context, s);
  board.refresh();
}
new Phaser.Game({
  type: Phaser.CANVAS,
  width: 960,
  height: 410,
  parent: "field",
  audio: { noAudio: true },
  scene: { create, update },
  banner: false,
});
