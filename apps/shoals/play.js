import {
  marks,
  layers,
  relics,
  begin,
  routes,
  player,
  set,
  scan,
  dive,
  canEquip,
  equip,
  restore,
  yieldOxygen,
} from "./game.js";
import { reef, coords } from "./reef.js";
import { sound } from "../sound.js";
const $ = (id) => document.getElementById(id);
const render = reef($("deep")),
  key = "game-idea-lab.shoals.v1";
let s = begin(),
  high = {},
  pick = null;
try {
  const raw = JSON.parse(localStorage.getItem(key));
  s = restore(raw?.state) || s;
  if (raw?.high && typeof raw.high === "object") high = raw.high;
} catch {}
function persist() {
  high[s.seed] = Math.max(s.score, Number(high[s.seed]) || 0);
  try {
    localStorage.setItem(key, JSON.stringify({ state: s, high }));
    $("save").textContent = "当前远征和各海图纪录已保存在本机。";
  } catch {
    $("save").textContent = "存储不可用，进度仅保留在本页。";
  }
}
const paths = [
  "M12 2L21 12 12 22 3 12Z M12 8L15 12 12 16 9 12Z",
  "M18 3C6 2 4 18 18 21C5 25 -2 8 11 3Q14 2 18 3Z",
  "M12 7A5 5 0 1 1 11.99 7M12 1V4 M12 20V23 M1 12H4 M20 12H23 M4 4L6 6 M18 18L20 20 M4 20L6 18 M18 6L20 4",
  "M4 12L10 18 21 6",
  "M12 3L21 20 12 17 3 20Z",
];
function icon(mark) {
  return (
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="' +
    paths[mark] +
    '"/></svg>'
  );
}
const doors = coords.map(([x, y], i) => {
  const b = document.createElement("button");
  b.dataset.i = i;
  b.style.left = (0.5 + x / 16) * 100 + "%";
  b.style.top = (0.5 - y / 10.32) * 100 + "%";
  b.innerHTML = "<i></i><span></span>";
  b.onclick = () => choose(i);
  $("doors").append(b);
  return b;
});
function choose(i) {
  if (!routes(s)[i]?.valid) return;
  pick = i;
  sound("select");
  display();
}
function reset(seed) {
  pick = null;
  s = begin(seed);
  sound("select");
  display();
}
function action(label, detail, callback, enabled = true) {
  const b = document.createElement("button");
  b.textContent = label;
  if (detail) {
    const small = document.createElement("small");
    small.textContent = detail;
    b.append(small);
  }
  b.onclick = callback;
  b.disabled = !enabled;
  $("options").append(b);
}
function options() {
  const dialog = $("choice");
  dialog.hidden = s.phase === "dive";
  $("options").replaceChildren();
  if (dialog.hidden) return;
  const draft = s.phase === "draft",
    win = s.phase === "won";
  dialog.querySelector("h2").textContent = draft ? "选择一件遗物" : win ? "母珠重返浅海" : "深渊失联";
  dialog.querySelector("p").textContent = draft
    ? "下一层 · " + layers[s.layer + 1] + "  /  剩余 " + s.air + " 氧"
    : win
      ? "护送成功 · 余氧奖励 " + s.air * 20 + " 分 · 合计 " + s.score + " 分"
      : s.message;
  if (draft)
    relics.forEach((r, i) =>
      action(
        r.name,
        r.detail,
        () => {
          if (equip(s, i)) {
            sound("rune");
            display();
          }
        },
        canEquip(s, i),
      ),
    );
  else {
    action("同图重试", null, () => reset(s.seed));
    action("新海图", null, shuffle);
  }
}
function thread(active) {
  const path = $("thread").firstElementChild;
  path.removeAttribute("d");
  if (pick === null) return;
  let points;
  if (s.position === null) points = [[0, 0], coords[pick]];
  else {
    points = [coords[s.position]];
    const cw = (pick - s.position + 6) % 6;
    const delta = cw === 3 ? (active ? -1 : 1) : cw > 3 ? -1 : 1;
    let i = s.position;
    while (i !== pick) {
      const j = (i + 6 + delta) % 6;
      const [x, y] = coords[i],
        [a, b] = coords[j];
      points.push([(x + a) / 2, (y + b) / 2 + 0.37], coords[j]);
      i = j;
    }
  }
  path.setAttribute("d", points.map(([x, y], i) => (i ? "L" : "M") + (x + 8) + " " + (5.16 - y)).join(" "));
  path.setAttribute("stroke", active ? "#ffcd80" : "#8dffff");
}
function display() {
  persist();
  const list = routes(s),
    selected = list[pick],
    active = player(s);
  thread(active);
  $("shoals").dataset.phase = s.phase;
  $("shoals").dataset.count = s.claimed.length;
  $("turn").textContent = active ? "琥珀 ↺" : "青潮 ↻";
  $("turn").style.color = active ? "#ffd085" : "#92f9ff";
  $("layer").textContent = "0" + (s.layer + 1) + "  /  " + layers[s.layer];
  $("air").textContent = s.air + " 氧";
  $("score").textContent = s.score + " 分";
  $("best").textContent = "纪录 " + high[s.seed];
  $("code").textContent = "海图 " + String(s.seed).padStart(3, "0");
  $("inventory").textContent = "每潜产氧 " + yieldOxygen(s) + "  ·  容量 14  ·  加分 " + 35 * s.gear[2];
  list.forEach(({ i, cost, mark, done, valid, conflict }) => {
    const b = doors[i],
      here = s.position === i;
    b.disabled = !valid;
    b.dataset.symbol = mark;
    b.classList.toggle("done", done);
    b.classList.toggle("current", here);
    b.setAttribute("aria-pressed", pick === i);
    b.firstChild.innerHTML = icon(here ? 4 : done ? 3 : mark);
    b.lastChild.textContent = here
      ? "所在岛"
      : done
        ? "已探"
        : conflict
          ? "本组已有"
          : marks[mark] + " · " + cost + " 氧";
    b.setAttribute("aria-label", "岛 " + (i + 1) + "，" + b.lastChild.textContent);
  });
  const current = set(s);
  $("marks").replaceChildren();
  for (let i = 0; i < 3; i++) {
    const m = document.createElement("i");
    if (current[i] !== undefined) m.innerHTML = icon(current[i]);
    $("marks").append(m);
  }
  $("route").textContent = selected
    ? marks[selected.mark] +
      "印 · " +
      (selected.deep ? "深礁 · " : "") +
      (selected.upstream ? "逆流 · " : "") +
      selected.cost +
      " 氧 · " +
      (selected.reward ?? selected.hint)
    : s.phase === "dive"
      ? "第 " + (1 + Math.floor(s.claimed.length / 3)) + " 组 · 请" + (active ? "琥珀" : "青潮") + "选岛"
      : "本层已结束";
  $("sonar").disabled = !selected || s.scan[active] || !!selected.reward;
  $("sonar").textContent = s.scan[active] ? "声呐已用" : "声呐";
  $("dive").disabled = !selected;
  $("log").textContent = s.message;
  options();
  render(s, pick);
}
function proceed() {
  if (!dive(s, pick)) return;
  pick = null;
  sound(s.phase === "won" ? "win" : s.phase === "lost" ? "loss" : s.phase === "draft" ? "rune" : "cast");
  display();
}
function sonar() {
  if (scan(s, pick)) {
    sound("lock");
    display();
  }
}
function shuffle() {
  reset(((s.seed + Math.floor(Math.random() * 998)) % 999) + 1);
}
$("again").onclick = () => reset(s.seed);
$("shuffle").onclick = shuffle;
$("sonar").onclick = sonar;
$("dive").onclick = proceed;
addEventListener("keydown", (e) => {
  if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || s.phase !== "dive") return;
  if (/^Digit[1-6]$/.test(e.code)) choose(Number(e.code.at(-1)) - 1);
  if (e.code === "KeyS") sonar();
  if (e.code === "Enter" && pick !== null) {
    e.preventDefault();
    proceed();
  }
});
display();
