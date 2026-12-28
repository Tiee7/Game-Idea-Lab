import { choose, dash, dt, newRun, rooms, runes, step } from "./game.js";
import { boot } from "./art.js";

import { sound } from "../sound.js";

const $ = (id) => document.getElementById(id);
const canvas = $("battle");
const stick = $("stick");
const keys = new Set();
let run = newRun(),
  drag = null,
  remaining = 0,
  ready = false,
  clock = 0;
const titles = {
  paused: "已暂停",
  choose: "选一枚符印 · 进入下一室",
  lost: "火种熄灭",
  won: "灰烬之王已倒下",
};

const symbols = {
  fork: "M12 21V3m-4 4 4-4 4 4M12 18 3 9v5m0-5h5m4 9 9-9v5m0-5h-5",
  surge: "M4 17 10 12 4 7M12 17 18 12 12 7",
  blaze: "M6 18 4 12 8 6v4L14 3l1 7 4-3 1 7-3 6H8zM9 20l3-6 3 6",
  frost: "M12 2v20M3 7l18 10M3 17l18-10M9 4l3 3 3-3M9 20l3-3 3 3",
  ward: "M12 21 3 12V6l4-3 5 4 5-4 4 3v6zM9 12h6m-3-3v6",
  step: "M14 2 5 14h6l-1 8L20 9h-7z",
};
function updateLog() {
  const log = ["生命 " + run.player.hp + "/" + run.player.max, "击破 " + run.killed];
  if (run.build.length) log.push(run.build.map((id) => runes[id][0]).join(" + "));
  $("health").hidden = false;
  const bar = $("vitality");
  bar.replaceChildren();
  for (let i = 0; i < run.player.max; i++) {
    const piece = document.createElement("i");
    if (i < run.player.hp) piece.className = "alive";
    bar.append(piece);
  }
  $("health").setAttribute("aria-label", log[0]);
  $("log").textContent =
    run.state === "ready" ? "每局敌阵与符印随机，生命在房间之间保留。" : log.join("　");
}
function sync() {
  keys.clear();
  clearDrag();
  const state = run.state;
  if (state === "lost") sound("loss");
  if (state === "won") sound("win");
  $("boss").hidden = run.room !== 3;
  $("hall").dataset.state = state;
  $("hall").dataset.room = run.room;
  $("room").textContent = "0" + run.room + " / " + rooms[run.room - 1];
  $("modal").hidden = !(state in titles);
  $("result").textContent = titles[state] || "";
  $("start").hidden = state !== "ready" && state !== "paused";
  $("start").textContent = state === "ready" ? "进入回廊" : "继续";
  $("dash").hidden = $("pause").hidden = state !== "play";
  $("retry").hidden = !["paused", "won", "lost"].includes(state);
  $("retry").classList.toggle("hot", state !== "paused");
  updateLog();
  $("hint").textContent = state === "choose" ? "点击符印，或按 1 / 2 / 3 选取" :
    matchMedia("(pointer: coarse)").matches ? "拖动画面移动，点按闪身避开弹幕" : "空格 闪身 · P 暂停";
  $("offers").replaceChildren();
  for (const [i, id] of run.offers.entries()) {
    const button = document.createElement("button");
    const [title, text] = runes[id];
    button.style.setProperty("--rune", ["#ffad5b", "#81fff6", "#ec9dfc"][i]);
    button.innerHTML = `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${symbols[id]}"/></svg><strong>${title}</strong>${text}`;
    button.onclick = () => {
      sound("rune");
      choose(run, id);
      sync();
    };
    $("offers").append(button);
  }
}
function updateHud() {
  const count = "敌人 " + run.enemies.length;
  if ($("count").textContent !== count) $("count").textContent = count;
  if (run.room === 3) {
    const king = run.enemies.find((e) => e.type === "king");
    $("boss").hidden = !king;
    if (king) $("boss").style.setProperty("--hp", king.hp / king.max);
  }
  const cool = run.player.cooldown;
  const text = cool > 0 ? "闪身 " + (Math.ceil(cool * 10) / 10).toFixed(1) : "闪身";
  if ($("dash").textContent !== text) {
    $("dash").textContent = text;
    $("dash").disabled = cool > 0;
  }
}
function direction() {
  if (drag) {
    const dx = drag.x - drag.originX,
      dy = drag.y - drag.originY;
    return Math.hypot(dx, dy) < 5 ? [0, 0] : [dx, dy];
  }
  const down = (a, b) => keys.has(a) || keys.has(b);
  return [
    down("KeyD", "ArrowRight") - down("KeyA", "ArrowLeft"),
    down("KeyS", "ArrowDown") - down("KeyW", "ArrowUp"),
  ];
}
function hitDash() {
  if (run.state === "play" && !run.player.cooldown) sound("dodge");
  dash(run, ...direction());
}
function toggle() {
  if (!ready) return;
  if (run.state === "play") run.state = "paused";
  else if (run.state === "paused" || run.state === "ready") run.state = "play";
  else return;
  sync();
}
$("start").onclick = $("pause").onclick = toggle;
$("retry").onclick = () => {
  run = newRun();
  toggle();
};
$("dash").onclick = hitDash;
// A second finger does not generate a click while the first controls movement.
$("dash").onpointerdown = (event) => {
  if (!event.isPrimary && event.pointerType === "touch") hitDash();
};

window.addEventListener("keydown", (event) => {
  if (event.altKey || event.metaKey || event.ctrlKey) return;
  const code = event.code;
  if (run.state === "choose" && !event.repeat && /^Digit[123]$/.test(code)) {
    $("offers").children[Number(code.at(-1)) - 1]?.click();
    return;
  }
  if (code === "KeyP" && !event.repeat) toggle();
  if (run.state !== "play") return;
  if (code === "Space") {
    if (!event.repeat) hitDash();
    event.preventDefault();
  }
  if (/^Arrow/.test(code)) event.preventDefault();
  keys.add(code);
});
window.addEventListener("keyup", (event) => keys.delete(event.code));
window.addEventListener("blur", () => {
  if (run.state === "play") toggle();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && run.state === "play") toggle();
});
function clearDrag() {
  drag = null;
  stick.firstElementChild.style.transform = "";
}
function beginDrag(e) {
  if (run.state !== "play" || drag) return;
  e.currentTarget.setPointerCapture(e.pointerId);
  const pad = e.currentTarget === stick ? stick.getBoundingClientRect() : null;
  drag = {
    id: e.pointerId,
    originX: pad ? pad.left + pad.width / 2 : e.clientX,
    originY: pad ? pad.top + pad.height / 2 : e.clientY,
  };
  moveDrag(e);
}
function moveDrag(e) {
  if (drag?.id !== e.pointerId) return;
  drag.x = e.clientX;
  drag.y = e.clientY;
  const dx = drag.x - drag.originX,
    dy = drag.y - drag.originY;
  if (e.currentTarget === stick) {
    const scale = Math.min(1, 21 / Math.hypot(dx, dy));
    stick.firstElementChild.style.transform = `translate(${dx * scale}px, ${dy * scale}px)`;
    return;
  }
  // The thumb origin follows long swipes, allowing quick reversals.
  const factor = 32 / Math.hypot(dx, dy);
  if (factor < 1) {
    drag.originX = drag.x - dx * factor;
    drag.originY = drag.y - dy * factor;
  }
}
for (const region of [canvas, stick]) {
  region.onpointerdown = beginDrag;
  region.onpointermove = moveDrag;
  region.onlostpointercapture = (e) => {
    if (drag?.id === e.pointerId) clearDrag();
  };
}

function advance(milliseconds) {
  const elapsed = Math.min(0.2, milliseconds / 1000);
  if (run.state === "play" || run.state === "ready") clock += elapsed;
  if (run.state === "play") {
    remaining += elapsed;
    const [dx, dy] = direction();
    const { hp, fire } = run.player;
    const killed = run.killed;
    while (remaining >= dt) {
      step(run, dx, dy);
      remaining -= dt;
    }
    if (fire < run.player.fire) sound("cast");
    if (killed < run.killed) sound("kill");
    if (hp > run.player.hp) sound("hurt");
    if (run.state !== "play") sync();
    else if (hp !== run.player.hp || killed !== run.killed) updateLog();
    updateHud();
  }
  return { run, clock };
}

boot(canvas, {
  advance,
  ready() {
    ready = true;
    sync();
    updateHud();
    $("start").disabled = false;
  },
  error() {
    $("log").textContent = "地宫素材加载失败，请刷新页面重新加载。";
    $("start").textContent = "无法进入";
  },
});
