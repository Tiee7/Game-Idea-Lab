import {
  sectors,
  begin,
  launch,
  stop,
  guide,
  step,
  gate,
  aligned,
  parry,
  covered,
  checkpoint,
  restore,
  total,
} from "./game.js";
import { renderer } from "./scene.js";
import { sound } from "../sound.js";

const $ = (id) => document.getElementById(id);
const air = $("air"),
  realm = $("realm"),
  keys = new Set(),
  sky = renderer(air, $("sight"));
const storeKey = "game-idea-lab.strata-1";
let unlocked = 0,
  finished = 0,
  s,
  frame,
  previous = 0,
  drag = null,
  dash = false,
  saveError = false,
  lastCue = false;
try {
  const save = JSON.parse(localStorage.getItem(storeKey));
  if (Number.isInteger(save?.finished) && save.finished >= 0 && save.finished <= sectors.length) {
    finished = save.finished;
    unlocked = Math.min(sectors.length - 1, finished);
    s = restore(save.flight, unlocked);
  }
} catch {
  saveError = true;
}
s ??= begin(unlocked);
function write() {
  try {
    localStorage.setItem(storeKey, JSON.stringify({ finished, flight: checkpoint(s) }));
    saveError = false;
  } catch {
    saveError = true;
  }
  $("save").textContent = saveError ? "浏览器未允许保存进度" : finished + " / 6 章已守护　·　本机存档";
}
const chapters = sectors.map((item, i) => {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.onclick = () => choose(i);
  $("chapters").append(btn);
  return btn;
});
function resetInput() {
  keys.clear();
  drag = null;
  dash = false;
}
function draw() {
  sky.render(s);
  const spec = sectors[s.chapter],
    used = covered(s),
    on = gate(s) && aligned(s) && !s.lock;
  const status = s.status;
  $("count").textContent = used + "/" + total(s);
  $("supply").textContent = s.reserve;
  $("window").style.width = (spec.window / spec.period) * 100 + "%";
  $("needle").style.right = (s.remaining / spec.period) * 100 + "%";
  $("parry").classList.toggle("armed", on);
  $("dash").classList.toggle("on", dash || keys.has("ShiftLeft") || keys.has("ShiftRight"));
  $("velocity").textContent = Math.round(s.speed) + " KM/H";
  const hint = {
    perfect: "极限反射",
    hit: "守护成功",
    late: "错过脉冲",
    outside: "未对准",
    early: "过早",
  };
  $("badge").textContent = s.flash
    ? hint[s.feedback]
    : on
      ? "现在弹反"
      : !aligned(s)
        ? "飞入橙圈"
        : status === "flight"
          ? "等待转金"
          : "已对准";
  let note =
    !s.chapter && !used
      ? "首个信标就在机头，等待外圈转金。"
      : spec.wind
        ? "横风会推偏机身。提前转向，留出修正时间。"
        : "先飞入橙圈，收圈转金后松手或按空格。";
  if (s.flash)
    note = {
      hit: "信标已亮，飞向下一个橙圈。",
      perfect: "命中最后 0.23 秒，极限反射！",
      early: "弹反过早，冷却后可再试。",
      late: "脉冲已穿过防线，此处稍后可以补救。",
      outside: "机身偏离信标，靠近圈心再试。",
    }[s.feedback];
  $("log").textContent = (sky.webgl ? "" : "简化航图 · ") + note;
  realm.dataset.ready = on ? "yes" : "no";
  realm.dataset.lit = used;
  realm.dataset.feedback = s.flash ? s.feedback : "";
  realm.dataset.status = status;
  for (const [i, light] of [...$("lights").children].entries())
    light.className = s.lit & (1 << i) ? "powered" : "";
  if (on && !lastCue) sound("lock");
  lastCue = on;
}
function panel() {
  const live = s.status === "flight",
    ready = s.status === "ready",
    won = s.status === "won";
  const n = s.chapter;
  $("chapter").textContent =
    "0" + (n + 1) + " · " + sectors[n].name + (sectors[n].wind ? " / 横风" : "");
  chapters.forEach((btn, i) => {
    btn.disabled = i > unlocked || live;
    btn.setAttribute("aria-pressed", String(n === i));
    btn.textContent = (i < finished ? "✓ " : "") + sectors[i].name;
  });
  $("launch").hidden = !ready;
  $("launch").disabled = false;
  $("launch").textContent = "起飞";
  $("reset").disabled = false;
  $("pause").disabled = !live;
  $("parry").hidden = ready;
  $("parry").disabled = $("dash").disabled = !live;
  $("end").hidden = ready || live;
  if (!live && !ready) {
    const paused = s.status === "pause",
      complete = won && n === sectors.length - 1;
    $("result").textContent = paused
      ? "航行暂停"
      : complete
        ? "云城全域守护"
        : won
          ? "本章守护完成"
          : "航线中断";
    $("reason").textContent = paused
      ? "从当前脉冲继续飞行。"
      : won
        ? "已覆盖 " + covered(s) + " 处信标，极限反射 " + s.perfect + " 次。"
        : "剩余脉冲无法点亮全部信标。";
    $("next").textContent = paused ? "继续飞行" : complete ? "重飞本章" : won ? "下一章" : "重新起飞";
  }
  $("lights").replaceChildren(...sectors[n].points.map(() => document.createElement("i")));
  draw();
}
function choose(n) {
  if (n > unlocked) return;
  cancelAnimationFrame(frame);
  resetInput();
  s = begin(n);
  lastCue = false;
  write();
  panel();
}
function start() {
  if (s.status === "lost") choose(s.chapter);
  if (s.status === "won") choose(s.chapter === sectors.length - 1 ? s.chapter : s.chapter + 1);
  if (s.status === "flight") return;
  launch(s);
  sound("select");
  panel();
  write();
  if (realm.getBoundingClientRect().bottom + 91 > innerHeight)
    realm.previousElementSibling.scrollIntoView({ block: "start" });
  previous = performance.now();
  frame = requestAnimationFrame(tick);
}
function finish() {
  cancelAnimationFrame(frame);
  resetInput();
  if (s.status === "won") {
    finished = Math.max(finished, s.chapter + 1);
    unlocked = Math.min(finished, sectors.length - 1);
    sound("win");
  } else if (s.status === "lost") sound("loss");
  write();
  panel();
}
function pause() {
  if (s.status !== "flight") return;
  stop(s);
  finish();
}
function strike() {
  if (s.status !== "flight" || s.lock) return;
  if (parry(s)) {
    sound("parry");
    write();
  } else sound("select");
  if (s.status !== "flight") finish();
  else draw();
}
function tick(now) {
  const any = (a, b) => Number(keys.has(a) || keys.has(b));
  const reserve = s.reserve;
  step(
    s,
    {
      dx: any("KeyD", "ArrowRight") - any("KeyA", "ArrowLeft"),
      dy: any("KeyW", "ArrowUp") - any("KeyS", "ArrowDown"),
      dash: dash || any("ShiftLeft", "ShiftRight"),
    },
    Math.max(0, Math.min(0.12, (now - previous) / 1000)),
  );
  previous = now;
  if (s.status !== "flight") return finish();
  if (reserve !== s.reserve) {
    sound("hurt");
    write();
  }
  draw();
  frame = requestAnimationFrame(tick);
}
$("launch").onclick = $("next").onclick = start;
$("reset").onclick = () => choose(s.chapter);
$("pause").onclick = pause;
$("parry").onclick = strike;
$("dash").onpointerdown = (e) => {
  $("dash").setPointerCapture(e.pointerId);
  dash = true;
};
$("dash").onlostpointercapture = () => {
  dash = false;
};
air.onpointerdown = (e) => {
  if (s.status !== "flight" || drag !== null) return;
  drag = e.pointerId;
  air.setPointerCapture(drag);
  guide(s, ...sky.point(e.clientX, e.clientY));
};
air.onpointermove = (e) => {
  if (e.pointerId === drag) guide(s, ...sky.point(e.clientX, e.clientY));
};
air.onpointerup = (e) => {
  if (e.pointerId === drag) {
    drag = null;
    strike();
  }
};
air.onlostpointercapture = (e) => {
  if (e.pointerId === drag) drag = null;
};
addEventListener("keydown", (e) => {
  if (e.altKey || e.metaKey || e.ctrlKey) return;
  if (e.code === "KeyP" && !e.repeat) {
    if (s.status === "pause") start();
    else pause();
    return;
  }
  if (e.code === "Space") {
    e.preventDefault();
    if (!e.repeat) {
      if (s.status === "flight") strike();
      else start();
    }
    return;
  }
  if (s.status !== "flight") return;
  if (e.code.startsWith("Arrow")) e.preventDefault();
  keys.add(e.code);
});
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("blur", pause);
addEventListener("pagehide", pause);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) pause();
});
air.addEventListener("webglcontextlost", () => {
  pause();
});
air.addEventListener("webglcontextrestored", draw);
new ResizeObserver(() => {
  sky.resize();
  draw();
}).observe(realm);
write();
panel();
