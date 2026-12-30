import { start, depots, ready, block, target, time, push, repair } from "./game.js";
import { asset } from "../assets.js";
import { sound } from "../sound.js";
import { createPeer } from "../partner.js";
const $ = (q) => document.querySelector(q);
$("#bay").src = asset("front.webp");
let s,
  from = -1,
  peer,
  paused = false,
  marks = {},
  needle,
  presents = 0;
try {
  Object.assign(marks, JSON.parse(localStorage.getItem("bulwark.v1")));
} catch {}
const selector = document.createElement("select");
selector.id = "depot";
selector.disabled = true;
selector.setAttribute("aria-label", "选择工区");
selector.onchange = () => reset(selector.selectedIndex);
$("#port").after(selector);
const tabs = depots.map(([name], i) => {
  const b = document.createElement("button");
  b.disabled = true;
  b.title = name;
  b.textContent = "0" + (i + 1);
  b.onclick = () => reset(i);
  $("#maps").append(b);
  selector.add(new Option(name, i));
  return b;
});
function show(text) {
  const firing = s.state === "fire",
    over = ["won", "lost"].includes(s.state);
  $(".stage").dataset.state = paused ? "paused" : s.state;
  $("#port").textContent = s.name;
  selector.disabled = false;
  selector.selectedIndex = s.i;
  $("#wall").textContent = "工事 " + s.built + "/" + s.count;
  $("#energy").textContent = "动力 " + s.energy;
  $("#record").textContent = marks[s.i]
    ? "最佳调度　" + marks[s.i] + " 次"
    : "已完成　" + Object.keys(marks).length + " / 8 区";
  tabs.forEach((b, i) => {
    b.disabled = false;
    b.setAttribute("aria-pressed", i === s.i);
    b.classList.toggle("done", !!marks[i]);
    selector.options[i].text = b.title + (marks[i] ? " ✓" : "");
  });
  $("#blocks").innerHTML = Array.from(
    { length: s.count },
    (_, j) => '<i class="' + (j < s.built ? "active" : "") + '"></i>',
  ).join("");
  $("#rails").style.setProperty("--cap", s.cap);
  $("#rails").replaceChildren(
    ...s.tracks.map((r, i) => {
      const b = document.createElement("button");
      b.disabled = firing || over || paused;
      b.setAttribute("aria-pressed", from === i);
      b.innerHTML =
        "<b>" +
        (i + 1) +
        "</b>" +
        r
          .map(
            (n) => '<div class="car ' + (s.built + 1 === n ? "goal" : "") + '"><span>' + n + "</span></div>",
          )
          .join("");
      b.onclick = () => select(i);
      return b;
    }),
  );
  $("#build").disabled = paused || over || (!firing && s.tracks[from]?.[0] !== s.built + 1);
  $("#build").textContent = firing ? "拦截" : "施工 " + (s.built + 1);
  $("#reset").disabled = false;
  $("#pause").disabled = !firing;
  $("#pause").textContent = paused ? "继续" : "暂停";
  $("#ship").hidden = !peer.connected;
  $("#ship").disabled = paused || s.state !== "plan" || s.energy < 2 || presents >= 3;
  $("#over").hidden = !over && !paused;
  if (text) $("#status").textContent = text;
  if (!$("#over").hidden) {
    $("#over strong").textContent = paused ? "暂缓炮击" : s.state === "won" ? "防线合拢" : "车队停摆";
    $("#over p").textContent = s.moves + " 次调度　·　" + s.parries + " 次拦截";
    $("#next").textContent = paused ? "继续" : s.state === "won" ? "前往下一工区" : "再试一次";
  }
}
function reset(i) {
  s = start(i);
  paused = false;
  from = -1;
  presents = 0;
  show("先找到 1 号货柜");
}
function action(dest) {
  if (paused) return;
  if (s.state === "fire") {
    const ok = block(s);
    sound(ok ? "parry" : "hurt");
    show(ok ? "拦截成功" : "炮击 · 动力 −2");
    return;
  }
  if (!push(s, from, dest)) {
    show("请先腾出车位");
    return;
  }
  from = -1;
  if (s.state === "won") {
    marks[s.i] = Math.min(marks[s.i] || Infinity, s.moves);
    try {
      localStorage.setItem("bulwark.v1", JSON.stringify(marks));
    } catch {}
  }
  sound(s.state === "won" ? "win" : s.state === "lost" ? "loss" : s.state === "fire" ? "shot" : "reload");
  show(s.state === "fire" ? "来袭 · 等待指针入区" : dest === -1 ? "装配完成" : "货柜已转移");
}
function select(i) {
  if (paused || s.state !== "plan" || !s.tracks[i]) return;
  if (from === i) {
    from = -1;
    show("重新选择");
    return;
  }
  if (from !== -1) {
    action(i);
    return;
  }
  if (s.tracks[i].length) {
    from = i;
    sound("select");
    show(s.tracks[i][0] === s.built + 1 ? "可以施工" : "选择空余车道");
  }
}
function pause() {
  if (s.state === "fire") {
    paused = !paused;
    show();
  }
}
function create() {
  needle = this.textures.createCanvas("dial", 720, 90);
  this.add.image(0, 0, "dial").setOrigin(0);
  this.input.on("pointerdown", () => {
    if (s.state === "fire") action(-1);
  });
  peer = createPeer({
    id: "bulwark",
    tip: "用「支援」把一份动力调到同伴工区，每区最多三次，炮击中不能接收。",
    open: () => show("后勤专线接通"),
    close: () => show("专线已断开"),
    receive: (m) => {
      if (m.share === 1 && repair(s)) show("同伴支援 +1");
    },
  });
  $("#ship").onclick = () => {
    if (peer.send({ share: 1 })) {
      presents++;
      s.energy--;
      show("送出动力 −1");
    }
  };
  $("#pause").onclick = pause;
  $("#build").onclick = () => action(-1);
  $("#reset").onclick = () => reset(s.i);
  $("#next").onclick = () => (paused ? pause() : reset(s.state === "won" ? (s.i + 1) % tabs.length : s.i));
  addEventListener("keydown", (e) => {
    if (e.altKey || e.metaKey || e.ctrlKey || e.repeat || e.target.closest("input,textarea,select")) return;
    if ("1234".includes(e.key)) select(+e.key - 1);
    if (e.code === "Space") {
      e.preventDefault();
      $("#build").click();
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
}
function update(t, dt) {
  if (s.state === "fire" && !paused) {
    time(s, Math.min(dt, 90) / 1000);
    if (s.state !== "fire") {
      sound("hurt");
      show("未拦截 · 动力 −2");
    }
  }
  $(".stage").dataset.open = String(ready(s));
  const c = needle.context;
  c.clearRect(0, 0, 720, 90);
  c.fillStyle = "#28251f";
  c.fillRect(10, 66, 700, 2);
  for (let i = 0; i <= 70; i++) c.fillRect(10 + i * 10, 66, 2, i % 5 ? 9 : 20);
  c.font = "bold 32px monospace";
  if (s.state === "fire") {
    c.fillStyle = ready(s) ? "#923224" : "#24221f";
    c.fillRect(10 + 700 * (target(s) - 0.11), 8, 154, 55);
    c.fillStyle = "#b34222";
    c.fillRect(6 + s.p * 700, 0, 9, 88);
    c.fillStyle = "#f6e8bf";
    c.fillRect(8 + s.p * 700, 12, 5, 42);
    c.fillStyle = "#25231d";
    c.fillText("防空瞄具  →", 14, 46);
  } else c.fillText("下次炮击　" + (3 - (s.moves % 3)) + " 步　 /　 已拦截 " + s.parries, 12, 46);
  needle.refresh();
}
new Phaser.Game({
  type: Phaser.CANVAS,
  backgroundColor: "#ded6c3",
  width: 720,
  height: 90,
  parent: "dial",
  audio: { noAudio: true },
  scene: { create, update },
  banner: false,
});
