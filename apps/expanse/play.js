import {
  begin,
  missions,
  codes,
  home,
  enemy,
  neighbors,
  restore,
  intent,
  price,
  allowed,
  affected,
  pending,
  economy,
  act,
} from "./game.js";
import { orbit } from "./orbit.js";
import { sound } from "../sound.js";
const $ = (id) => document.getElementById(id),
  key = "game-idea-lab.expanse.v1",
  view = orbit($("orbit"));
let s = begin(),
  pick = null;
try {
  s = restore(JSON.parse(localStorage.getItem(key))) || s;
} catch {}
const buttons = view.centers.map(([x, y], i) => {
  const b = document.createElement("button");
  b.dataset.hex = codes[i];
  b.style.left = x + "%";
  b.style.top = y + "%";
  b.append(document.createElement("b"));
  b.onclick = () => {
    if (s.phase === "plan") {
      pick = i;
      sound("select");
      display();
    }
  };
  $("regions").append(b);
  return b;
});
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(s));
    $("save").textContent = "每个回合后保存到本机，刷新可继续本次救援。";
  } catch {
    $("save").textContent = "本机存储不可用。";
  }
}
function display() {
  const m = missions[s.id],
    strike = intent(s),
    remaining = pending(s),
    visible = affected(s, pick);
  const eco = economy(s),
    plan = s.phase === "plan";
  $("expanse").dataset.phase = s.phase;
  $("expanse").dataset.unit = codes[s.unit];
  $("sector").textContent = m.name;
  $("time").textContent = "余 " + s.left + " 回合";
  $("energy").textContent = "能源 " + s.power;
  $("hull").textContent = "护甲 " + s.hull;
  $("alarm").textContent = strike === null ? "无预警" : "预警 " + codes[strike];
  $("pods").textContent = remaining.length
    ? "生舱 " + s.rescued.length + "/" + m.shelters.length
    : "返回母港 E2";
  $("economy").textContent =
    "领地 " +
    eco.territory +
    " · 矿区 " +
    eco.mines +
    " · 反应堆 " +
    s.industry +
    "/3 · 治理 −" +
    eco.tax +
    " · 每回合净产 " +
    eco.output;
  buttons.forEach((b, i) => {
    const known = s.visible.includes(i),
      target = remaining.includes(i),
      mine = known && m.mines.includes(i);
    b.dataset.team = known ? s.owner[i] : 0;
    b.classList.toggle("pod", target);
    b.classList.toggle("near", neighbors[s.unit].includes(i) && i !== enemy);
    b.classList.toggle("impact", visible.includes(i) && allowed(s, "pulse", pick));
    b.classList.toggle("alarm", i === strike);
    b.setAttribute("aria-pressed", pick === i);
    const label = target
      ? "生舱"
      : i === enemy
        ? "敌港"
        : i === s.unit
          ? "舰队"
          : i === home
            ? "母港"
            : mine
              ? "矿"
              : !known
                ? "?"
                : "";
    b.firstChild.textContent = codes[i] + label;
    b.setAttribute(
      "aria-label",
      codes[i] +
        " " +
        label +
        " " +
        (known ? ["敌方", "中立", "己方"][s.owner[i] + 1] : "未探明") +
        (i === strike ? "预警" : ""),
    );
  });
  const near = neighbors[s.unit].includes(pick) && pick !== enemy;
  $("move").textContent = near ? "推进 −" + price(s, pick) : "推进";
  for (const action of ["move", "pulse", "build", "rest"]) $(action).disabled = !allowed(s, action, pick);
  const captured = visible.filter((i) => s.owner[i] === -1).length;
  $("route").textContent =
    pick === null
      ? "青点为邻区，金色标签是生舱。"
      : codes[pick] +
        " · " +
        (!s.visible.includes(pick) ? "未探明" : near ? "可推进" : "非邻接地块") +
        (captured
          ? " · 翻转将夺取 " + captured + " 区，失去 " + (visible.length - captured) + " 区。"
          : " · 此处没有可翻转的敌方据点。");
  $("log").textContent = s.message;
  $("result").hidden = plan;
  if (!plan) {
    const won = s.phase === "won",
      last = s.id === missions.length - 1;
    $("result").querySelector("h2").textContent = won ? (last ? "全线撤离" : "生舱安全撤离") : "救援中断";
    $("result").querySelector("p").textContent = s.message;
    $("resume").textContent = won ? (last ? "再次远征" : "前往" + missions[s.id + 1].name) : "重试本区";
  }
  view.render(s);
}
for (const kind of ["move", "pulse", "rest", "build"])
  $(kind).onclick = () => {
    const health = s.hull,
      rescued = s.rescued.length;
    if (!act(s, kind, pick)) return;
    pick = null;
    sound(
      s.phase === "lost"
        ? "loss"
        : s.phase === "won"
          ? "win"
          : health !== s.hull
            ? "hurt"
            : rescued !== s.rescued.length
              ? "rune"
              : kind === "pulse"
                ? "cast"
                : "select",
    );
    display();
    save();
  };
function start(id) {
  s = begin(id);
  pick = null;
  sound("select");
  display();
  save();
}
$("reset").onclick = () => start(s.id);
$("resume").onclick = () => start(s.phase === "won" ? (s.id + 1) % missions.length : s.id);
display();
