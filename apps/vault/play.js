import {
  rooms,
  chapters,
  shrines,
  enter,
  available,
  select,
  exchange,
  cast,
  lit,
  parry,
  advance,
  timing,
  recovery,
  onward,
  snapshot,
  restore,
} from "./game.js";
import { view } from "./temple.js";
import { sound } from "../sound.js";

const $ = (id) => document.getElementById(id);
const field = $("vault"),
  orb = $("orb"),
  hint = $("sigil"),
  render = view($("hall"));
const key = "game-idea-lab.vault.v1";
let s = enter(),
  highest = 0,
  paused = false,
  last = 0,
  anim = 0,
  warned = false;
try {
  const saved = JSON.parse(localStorage.getItem(key));
  const state = restore(saved?.state);
  if (state) {
    s = state;
    highest =
      Number.isInteger(saved.highest) && saved.highest >= s.index && saved.highest < rooms.length
        ? saved.highest
        : s.index;
    $("slow").checked = !!saved.slow;
  }
} catch {}
function persist() {
  try {
    localStorage.setItem(key, JSON.stringify({ state: snapshot(s), highest, slow: $("slow").checked }));
    $("save").textContent = "已保存到本机，重新打开可继续。";
  } catch {
    $("save").textContent = "存储不可用，本局进度仅在此页保留。";
  }
}
function text(id, t) {
  if ($(id).textContent !== t) $(id).textContent = t;
}
function chapter(i) {
  return Math.floor(i / 2);
}
function refreshOptions() {
  const list = $("rooms");
  list.replaceChildren();
  rooms.forEach((room, i) => {
    const option = document.createElement("option");
    option.value = i;
    option.disabled = i > highest;
    option.textContent =
      "第 " + (chapter(i) + 1) + " 章 · " + room.name + (i > highest ? "  / 未开启" : "");
    list.append(option);
  });
  list.value = s.index;
}
const buttons = shrines.map((name, i) => {
  const b = document.createElement("button");
  b.dataset.shrine = i;
  b.innerHTML = "<b></b><div></div>";
  b.onclick = () => pick(i);
  $("islands").append(b);
  return b;
});
function pick(i) {
  if (!select(s, i)) return;
  sound("select");
  ui();
  persist();
}
function swap() {
  if (!exchange(s)) return;
  sound("rune");
  ui();
  persist();
}
function supply(title, action) {
  const b = document.createElement("button");
  b.textContent = title;
  b.onclick = action;
  $("supply").append(b);
}
function modal() {
  const clear = s.phase === "clear",
    end = clear && s.index === rooms.length - 1;
  const closed = clear || s.phase === "lost" || s.phase === "stuck";
  $("banner").hidden = !paused && !closed;
  $("supply").replaceChildren();
  if (!paused && !closed) return;
  if (paused) {
    text("result", "对决暂停");
    text("detail", "恢复后继续当前法球。");
    supply("继续", pause);
  } else if (clear) {
    text("result", end ? "终焉之眼已封印" : rooms[s.index].name + " · 已净化");
    text(
      "detail",
      end
        ? "六殿镜阵全部归位。可回访任一殿堂。"
        : "下一殿 · " + rooms[s.index + 1].name + "，选择一份补给。",
    );
    if (end) supply("重新远征", () => start(enter()));
    else {
      supply("护盾 +1", () => start(onward(s, "shield")));
      supply("镜砂 +1", () => start(onward(s, "swap")));
    }
  } else {
    text("result", s.phase === "lost" ? "护盾破碎" : "镜阵无处安放");
    text(
      "detail",
      s.phase === "lost"
        ? "可以打开舒缓节奏，留出更长的弹反时间。"
        : "给后续小数字预留一个空岛，或提前调换来袭顺序。",
    );
    supply("重试本殿", retry);
  }
}
function ui() {
  const planning = s.phase === "plan",
    fighting = ["attack", "return"].includes(s.phase);
  field.dataset.phase = s.phase;
  field.dataset.paused = paused;
  field.dataset.verdict = s.verdict;
  $("queue").replaceChildren();
  for (const code of s.queue) {
    const node = document.createElement("b");
    node.textContent = code;
    $("queue").append(node);
  }
  const room = rooms[s.index];
  buttons.forEach((b, i) => {
    b.disabled = !planning || !available(s, i);
    b.setAttribute("aria-pressed", String(i === s.pick));
    b.querySelector("b").textContent = shrines[i] + "　" + s.stacks[i].length + "/" + room.quota[i];
    const slots = b.querySelector("div");
    slots.replaceChildren();
    for (let j = 0; j < room.quota[i]; j++) {
      const item = document.createElement("span");
      item.textContent = s.stacks[i][j] ?? "";
      slots.append(item);
    }
  });
  text("life", "护盾 " + s.hp + "/4");
  text("room", chapters[chapter(s.index)] + " · " + room.name);
  field.dataset.progress = s.stacks.flat().length;
  $("exchange").disabled =
    !planning || !s.swaps || s.queue.length < 2 || !shrines.some((_, i) => available(s, i, s.queue[1]));
  text("exchange", "调序 ×" + s.swaps);
  $("cast").disabled = paused || (!planning && s.phase !== "attack") || s.pick === null;
  text(
    "cast",
    planning
      ? s.pick === null
        ? "先选浮岛"
        : "引咒 · " + s.queue[0]
      : s.phase === "attack"
        ? "弹反"
        : "等待",
  );
  $("pause").disabled = !fighting;
  text("pause", paused ? "继续" : "暂停");
  $("rooms").disabled = fighting;
  $("retry").disabled = false;
  $("slow").disabled = fighting;
  const message =
    s.phase === "attack"
      ? "等待金色信号，点法球或按空格弹反。"
      : s.phase === "return"
        ? s.verdict === "parry"
          ? "弹反成功，符文已入阵。"
          : s.verdict === "early"
            ? "太早，等法球转金。"
            : "太晚，下一次提前准备。"
        : planning
          ? !shrines.some((_, i) => available(s, i))
            ? "暂时没有空位，消耗镜砂调序。"
            : s.pick === null
              ? "下一枚是 " + s.queue[0] + "，先点一座能容纳它的岛。"
              : "符文 " + s.queue[0] + " 将落在「" + shrines[s.pick] + "」。引咒前可改选。"
          : s.phase === "clear"
            ? "各岛已按从小到大的顺序填满。"
            : "重试会恢复本殿的初始补给。";
  text("log", message);
  modal();
}
function visuals() {
  const hit = lit(s),
    back = s.phase === "return";
  field.dataset.lit = hit;
  hint.hidden = orb.hidden = !["attack", "return"].includes(s.phase);
  if (!orb.hidden) {
    const p = back ? Math.min(1, s.elapsed / recovery) : Math.min(1, s.elapsed / timing(s).duration);
    const good = back && s.verdict === "parry";
    orb.style.left = (good ? 50 + (s.pick - 1) * 28.68 * p : 50) + "%";
    orb.style.top = (back ? 44 + (s.pick === 1 ? 19 : 12) * p : 32 + 12 * p) + "%";

    orb.style.width = (back ? 13 - 10 * p : 4 + 9 * p) + "cqw";
    orb.style.aspectRatio = "1";
    orb.style.opacity = back ? 1 - p * 0.84 : 1;
    orb.textContent = good ? s.stacks[s.pick].at(-1) : s.queue[0];
    text(
      "sigil",
      back ? (good ? "归 阵" : s.verdict === "early" ? "过 早" : "过 晚") : hit ? "弹 反" : "蓄 势",
    );
    hint.style.color = back ? (good ? "#8cffff" : "#ff988a") : hit ? "#ffe655" : "#ffe9df";
  }
  render(s);
}
function start(next) {
  cancelAnimationFrame(anim);
  paused = false;
  s = next;
  warned = false;
  highest = Math.max(highest, s.index);
  refreshOptions();
  visuals();
  ui();
  persist();
}
function retry() {
  start(enter(s.index));
}
function frame(time) {
  if (paused) return;
  const previous = s.phase;
  const speed = $("slow").checked ? 0.64 : 1;
  advance(s, Math.min(0.0625, Math.max(0, (time - last) / 1000)) * speed);
  last = time;
  if (lit(s) && !warned) {
    sound("lock");
    warned = true;
  }
  if (s.phase !== previous) {
    if (s.phase === "return") sound("hurt");
    if (s.phase === "clear") {
      sound("win");
      highest = Math.max(highest, Math.min(rooms.length - 1, s.index + 1));
      refreshOptions();
    }
    if (s.phase === "lost" || s.phase === "stuck") sound("loss");
    ui();
    persist();
  }
  visuals();
  if (s.phase === "attack" || s.phase === "return") anim = requestAnimationFrame(frame);
}
function pulse() {
  if (paused) return;
  if (s.phase === "attack" && parry(s)) {
    sound(s.verdict === "parry" ? "parry" : "hurt");
    last = performance.now();
    ui();
    visuals();
    persist();
  } else if (cast(s)) {
    sound("cast");
    warned = false;
    ui();
    visuals();
    last = performance.now();
    anim = requestAnimationFrame(frame);
  }
}
function pause() {
  if (!["attack", "return"].includes(s.phase)) return;
  paused = !paused;
  cancelAnimationFrame(anim);
  ui();
  if (!paused) {
    last = performance.now();
    anim = requestAnimationFrame(frame);
  }
}
$("pause").onclick = pause;
$("cast").onclick = pulse;
$("retry").onclick = retry;
$("exchange").onclick = swap;
$("rooms").onchange = () => {
  $("rooms").blur();
  start(enter(+$("rooms").value));
};
$("slow").onchange = persist;
field.onpointerdown = (e) => {
  if (e.button === 0 && s.phase === "attack" && !paused) pulse();
};
addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey || e.target === $("rooms")) return;
  if (e.code === "Space" && e.target !== $("slow")) {
    e.preventDefault();
    if (!e.repeat) pulse();
  }
  if (e.repeat) return;
  if (e.code === "KeyP") pause();
  if (e.code === "KeyX") swap();
  if (/^Digit[123]$/.test(e.code)) {
    const i = Number(e.code.slice(-1)) - 1;
    pick(i);
    if (s.pick === i) buttons[i].focus({ preventScroll: true });
  }
});
addEventListener("blur", () => {
  if (!paused) pause();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && !paused) pause();
});
$("hall").addEventListener("webglcontextrestored", () => render(s));
start(s);
