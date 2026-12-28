import {
  begin,
  districts,
  kinds,
  open,
  place,
  undo,
  start,
  tick,
  deflect,
  ready,
  windowSize,
  count,
  canBuild,
  waves,
} from "./game.js";
import { sound } from "../sound.js";
import { skyline } from "./city.js";
const $ = (id) => document.getElementById(id),
  stage = $("metro");
const view = skyline($("sky")),
  key = "game-idea-lab.metro.v1";
let s = begin(),
  pick = 3,
  paused = false,
  anim = 0,
  last = 0,
  best = 0,
  stars = [];
try {
  best = Math.max(0, Number(localStorage.getItem(key)) || 0);
} catch {}
const buttons = districts.map((name, i) => {
  const b = document.createElement("button"),
    [x, y] = view.positions[i];
  b.dataset.district = i;
  b.style.left = x + "%";
  b.style.top = y + "%";
  b.onclick = () => {
    if (s.phase === "build") {
      pick = i;
      sound("select");
      refresh();
    }
  };
  $("city").append(b);
  return b;
});
const plans = kinds.map(({ name, detail }, i) => {
  const b = document.createElement("button");
  b.dataset.build = i;
  b.innerHTML = name + "<small>" + detail + "</small>";
  b.onclick = () => {
    if (!place(s, pick, i)) return;
    if (s.city[pick].length === 3)
      pick = districts.findIndex((_, id) => open(s, id) && s.city[id].length < 3);
    sound("rune");
    refresh();
  };
  $("blueprints").append(b);
  return b;
});
const pads = [...document.querySelectorAll("[data-side]")];
const strips = pads.map((_, i) => {
  const q = document.createElement("i");
  q.className = "band";
  q.style.left = 25 + i * 50 + "%";
  $("skyfall").append(q);
  return q;
});
function refresh() {
  const plan = s.phase === "build",
    active = s.phase === "defend",
    win = s.phase === "won";
  if (s.score > best) {
    best = s.score;
    try {
      localStorage.setItem(key, best);
    } catch {}
  }
  stage.dataset.phase = s.phase;
  stage.dataset.hits = s.hits;
  stage.dataset.paused = paused;
  $("city").hidden = !plan;
  $("front").hidden = !active;
  $("wave").textContent = "第 " + (s.wave + 1) + " 波";
  $("score").textContent = s.score + " 分";
  $("best").textContent = "最高 " + best;
  $("life").textContent = "盾 " + s.hull + "/3";
  $("name").textContent = plan
    ? "可建 " + s.permits + " 座"
    : active
      ? "迎击 · " + s.events.filter((e) => e.status !== "fall").length + "/" + s.events.length
      : "本局结束";
  buttons.forEach((b, i) => {
    const accessible = open(s, i),
      length = s.city[i].length;
    b.disabled = !plan || !accessible || length === 3 || !s.permits;
    b.setAttribute("aria-pressed", pick === i);
    b.textContent = districts[i] + (accessible ? " " + length + "/3" : " · 锁");
  });
  plans.forEach((b, t) => {
    b.disabled = !canBuild(s, pick, t);
  });
  $("blueprints").hidden = !plan;
  $("role").textContent = plan
    ? s.permits
      ? "建设组 · " + districts[pick]
      : "护盾组 · " + waves[s.wave].length + " 枚光核"
    : "护盾组 · 连击 " + s.streak;
  $("undo").hidden = !plan;
  $("undo").disabled = !s.jobs.length;
  $("launch").hidden = !plan;
  $("launch").disabled = !!s.permits;
  $("pause").hidden = !active;
  $("pause").textContent = paused ? "继续" : "暂停";
  $("log").textContent = s.report;
  $("stat").textContent =
    "人口 " +
    s.population +
    "  /  每波迁入 " +
    count(s, 0) * 90 +
    " 人 · 弹反加分 " +
    35 * count(s, 1) +
    " · 金区 " +
    (2 * windowSize(s)).toFixed(2) +
    " 秒";
  $("curtain").hidden = !paused && (active || plan);
  if (!$("curtain").hidden) {
    $("curtain").querySelector("h2").textContent = paused
      ? "迎击暂停"
      : win
        ? "六波守卫成功"
        : "云城护盾耗尽";
    $("curtain").querySelector("p").textContent = paused
      ? "恢复后沿用当前波次。"
      : s.score + " 分 · " + s.population + " 人 · " + s.perfect + " 次精准弹反";
    $("accept").textContent = paused ? "继续迎击" : "重新建城";
  }
  view.render(s);
}
function visual() {
  pads.forEach((b, i) => {
    const good = ready(s, i);
    if (good && !b.classList.contains("hot")) sound("lock");
    b.classList.toggle("hot", good);
    stage.dataset["lane" + i] = good;
    strips[i].style.height = Math.min(19, 2 * windowSize(s) * 42) + "%";
  });
  s.events.forEach((e, i) => {
    const node = stars[i],
      delta = s.elapsed - e.time,
      returning = ["perfect", "good"].includes(e.status),
      flight = e.status === "fall";
    const t = flight ? 0 : (s.elapsed - e.at) / 0.49;
    node.hidden = delta < -1.24 || t >= 1;
    if (node.hidden) return;
    node.className = "star" + (flight ? "" : returning ? " return" : " miss");
    const reach = delta > 0 ? Math.min(0.42, delta) : delta;
    const pct = flight
      ? 75 + 42 * reach + Math.min(0, reach) * Math.abs(reach) * 15
      : 75 + (returning ? -96 * t : 31 * t);
    node.style.top = pct + "%";
    node.style.opacity = flight ? 1 : 1 - t;
    node.style.left = 25 + e.lane * 50 + (returning ? (e.lane ? 1 : -1) * t * 13 : 0) + "%";
  });
}
function step(t) {
  if (paused || s.phase !== "defend") return;
  const hp = s.hull;
  tick(s, Math.min(0.06, Math.max(0, (t - last) * 0.001)));
  last = t;
  if (s.phase !== "defend" || hp !== s.hull) {
    if (s.phase === "lost") sound("loss");
    else if (s.phase === "won") sound("win");
    else if (s.phase === "build") {
      pick = districts.findIndex((_, i) => open(s, i) && s.city[i].length < 3);
      sound("rune");
    } else sound("hurt");
    refresh();
  }
  visual();
  if (s.phase === "defend") anim = requestAnimationFrame(step);
}
function block(i) {
  if (paused) return;
  const hp = s.hull;
  if (deflect(s, i)) {
    sound(!s.hull ? "loss" : hp === s.hull ? "parry" : "hurt");
    refresh();
    visual();
  }
}
function pause() {
  if (s.phase !== "defend") return;
  paused = !paused;
  cancelAnimationFrame(anim);
  refresh();
  if (!paused) {
    last = performance.now();
    anim = requestAnimationFrame(step);
  }
}
$("launch").onclick = () => {
  if (!start(s)) return;
  stars.forEach((q) => q.remove());
  stars = s.events.map(() => {
    const q = document.createElement("i");
    $("skyfall").append(q);
    return q;
  });
  sound("cast");
  refresh();
  visual();
  last = performance.now();
  anim = requestAnimationFrame(step);
};
$("front").onpointerdown = (e) => {
  if (e.button !== 0) return;
  const r = stage.getBoundingClientRect();
  block(Number(e.clientX > r.left + r.width / 2));
};
pads.forEach(
  (b, i) =>
    (b.onclick = (e) => {
      if (!e.detail) block(i);
    }),
);
$("undo").onclick = () => {
  if (undo(s)) {
    if (!open(s, pick)) pick = 3;
    sound("select");
    refresh();
  }
};
$("pause").onclick = pause;
$("accept").onclick = () => {
  if (paused) {
    pause();
    return;
  }
  s = begin();
  pick = 3;
  sound("select");
  refresh();
};
addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey || e.repeat || s.phase !== "defend") return;
  if (["KeyA", "ArrowLeft", "KeyD", "ArrowRight"].includes(e.code)) {
    e.preventDefault();
    block(Number(e.code === "KeyD" || e.code === "ArrowRight"));
  }
  if (e.code === "KeyP") pause();
});
addEventListener("blur", () => {
  if (!paused) pause();
});
refresh();
