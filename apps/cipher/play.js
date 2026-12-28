import {
  cases,
  label,
  letters,
  cell,
  create,
  indices,
  quota,
  lock,
  jump,
  blocked,
  place,
  hint,
  accuse,
} from "./game.js";
import { factoryView, position } from "./plant.js";
import { sound } from "../sound.js";

const $ = (sel) => document.querySelector(sel);
const draw = factoryView($("#plant")),
  panel = $("#investigation"),
  slots = $("#slots");
const buttons = [],
  rows = [],
  cols = [],
  trail = [];
let s, tab;
function text(el, content) {
  if (el.textContent !== content) el.textContent = content;
}
function say(content) {
  text($("#log"), content);
}
function locate(el, cx, cy) {
  el.style.left = 100 * cx + "%";
  el.style.top = 100 * cy + "%";
  slots.append(el);
}
function counter(x, y, name) {
  const element = document.createElement("div");
  element.className = "quota" + (x < 0.1 ? " rownum" : "");
  const val = document.createElement("b");
  element.append(name, val);
  locate(element, x, y);
  return (n, max) => {
    text(val, n + "/" + max);
    element.classList.toggle("full", n === max);
  };
}
for (const i of indices) {
  const button = document.createElement("button");
  button.dataset.cell = label(i);
  button.append(document.createElement("span"));
  button.onclick = () => act(i);
  buttons.push(button);
  const [x, y] = position(i);
  locate(button, x, y);
  if (i < 5) cols.push(counter(x, 0.086, letters[i]));
  if (i % 5 === 0) rows.push(counter(0.087, y, String(i / 5 + 1)));
}

function record(title, detail, pressed) {
  const el = document.createElement(pressed ? "button" : "div");
  const b = document.createElement("b");
  b.textContent = title;
  el.append(b, detail);
  if (pressed) el.onclick = pressed;
  $("#records").append(el);
  return el;
}
function files() {
  const file = cases[s.index];
  text($("#serial"), "Nº " + file.serial + " / " + file.date);
  text($("#stamp"), s.status === "won" ? "已查明" : s.status === "deduce" ? "待指认" : "调查中");
  text($("#unit"), file.unit);
  text($("#brief"), file.lead + (file.condition ?? ""));
  text($("#evidence"), "物证 " + (2 - s.seals.length) + "/2");
  $("#evidence").setAttribute("aria-pressed", String(tab === "evidence"));
  $("#persons").setAttribute("aria-pressed", String(tab === "persons"));
  $("#records").replaceChildren();
  const solved = s.status === "deduce";
  if (tab === "evidence") {
    file.clues.forEach(([title, detail], j) => {
      const missing = s.seals.includes(cell(file.seals[j]));
      const entry = record(
        String(j + 1).padStart(2, "0") + " · " + title,
        missing ? "待取证　封条位于 " + file.seals[j] : detail,
      );
      entry.classList.toggle("hidden", missing);
    });
  } else {
    file.roster.forEach(([name, detail], j) => {
      const decision = solved
        ? () => {
            accuse(s, j);
            sound(s.status === "won" ? "win" : "loss");
            refresh();
          }
        : null;
      record(name, detail, decision).classList.add("suspect");
    });
  }
  $("#submit").hidden = !solved || tab === "persons";
}
function report() {
  const won = s.status === "won",
    lost = s.status === "lost";
  $("#report").hidden = !won && !lost && s.status !== "wrong";
  if ($("#report").hidden) return;
  const f = cases[s.index];
  text(
    $("#reportCode"),
    "FILE  " + f.serial + "   /   " + (won ? "RESOLVED" : lost ? "OFFLINE" : "REVIEW"),
  );
  text(
    $("#finding"),
    won ? "已查明 · " + f.roster[f.answer][0] : lost ? "停工 · 无合法空位" : "记录不吻合",
  );
  text(
    $("#reason"),
    lost
      ? s.reason
      : won
        ? f.reason
        : f.roster[s.accused][0] + " 不符合全部证据。重新对照两份记录，找出同时满足条件的人。",
  );
  text($("#confirm"), won ? "下一案" : lost ? "撤销上一步" : "重新核对");
  $("#confirm").focus({ preventScroll: true });
  if (matchMedia("(max-width:690px)").matches) $("#finding").scrollIntoView({ block: "center" });
}
function refresh() {
  const file = cases[s.index],
    total = quota(s);
  const building = s.status === "build";
  draw(s);
  panel.dataset.phase = s.status;
  panel.dataset.turn = s.turn;
  for (let j = 0; j < 5; j++) {
    rows[j](total.rows[j], file.rows[j]);
    cols[j](total.cols[j], file.cols[j]);
  }
  for (const [i, el] of buttons.entries()) {
    const error = blocked(s, i);
    const seal = s.seals.includes(i),
      occupied = s.pipes.includes(i);
    const leap = error ? null : jump(s, i);
    const alarm = building && lock(s) === i && !seal && !occupied;
    const desc = occupied
      ? "已安装"
      : seal
        ? "封条"
        : alarm
          ? "对手封锁"
          : error || (leap ? "越过 " + label(leap.middle) + " 取证" : "安装机组");
    el.setAttribute("aria-label", label(i) + " · " + desc);
    el.title = label(i) + " · " + desc;
    el.className = error ? "unavailable" : leap ? "legal leap" : "legal";
    el.tabIndex = building && (!error || seal) ? 0 : -1;
    const symbol = leap
      ? { "-2": "←", 2: "→", "-10": "↑", 10: "↓" }[i - leap.source]
      : seal
        ? "0" + (file.seals.indexOf(label(i)) + 1)
        : "";
    text(el.firstElementChild, symbol);
  }
  $("#undo").disabled = !trail.length || s.status === "won";
  $("#hint").disabled = !building;
  text($("#turn"), "第 " + (s.turn + 1) + " 回合");
  text($("#charge"), s.energy + "/9");
  text($("#power"), "+" + s.capacity);
  text(
    $("#forecast"),
    building ? "下次封锁 " + label(lock(s, 1)) : s.status === "lost" ? "已停机" : "闭环已恢复",
  );
  text($("#count"), "已装 " + s.pipes.length + " / " + file.rows.reduce((a, b) => a + b));
  files();
  report();
}
function act(i) {
  if (s.status !== "build") return;
  const error = blocked(s, i);
  if (error) {
    say(error);
    return;
  }
  trail.push(structuredClone(s));
  const { leap } = place(s, i);
  if (leap || s.status === "deduce") tab = "evidence";
  sound(leap ? "rune" : "hit");
  refresh();
  const el = buttons[i];
  el.classList.add("new");
  if (leap) {
    const [ax, ay] = position(leap.source),
      [bx, by] = position(i);
    el.style.setProperty("--from-x", (ax - bx) * slots.clientWidth + "px");
    el.style.setProperty("--from-y", (ay - by) * slots.clientHeight + "px");
    el.classList.add("travel");
  }
  if (s.status === "deduce") {
    say("闭环恢复。查看物证和人员档案，指认责任人。");
    if (matchMedia("(max-width:690px)").matches) $("#unit").scrollIntoView({ block: "center" });
  } else if (leap) say("越过 " + label(leap.middle) + " 取得物证，产能提升至 +" + s.capacity + "。");
  else say("已在 " + label(i) + " 安装机组。按配额补齐环路，避免岔路。");
}
function undo() {
  if (!trail.length) return;
  s = trail.pop();
  tab = "evidence";
  refresh();
  say("已恢复到上一回合。");
}
function begin(index) {
  s = create(index);
  tab = "evidence";
  trail.length = 0;
  for (const el of document.querySelectorAll("[data-case]")) {
    el.disabled = false;
    el.setAttribute("aria-pressed", String(+el.dataset.case === index));
  }
  $("#reset").disabled = false;
  refresh();
  say("点金箭头越过封条取证。行列标注表示已装数量和配额。");
}
for (const el of document.querySelectorAll("[data-case]")) el.onclick = () => begin(+el.dataset.case);
$("#confirm").onclick = () => {
  if (s.status === "won") begin((s.index + 1) % cases.length);
  else if (s.status === "wrong") {
    s.status = "deduce";
    s.accused = null;
    tab = "evidence";
    refresh();
  } else undo();
};
$("#undo").onclick = undo;
$("#reset").onclick = $("#redo").onclick = () => begin(s.index);
$("#evidence").onclick = () => {
  tab = "evidence";
  files();
};
$("#submit").onclick = $("#persons").onclick = () => {
  tab = "persons";
  files();
};
$("#hint").onclick = () => {
  const i = hint(s);
  if (i === null) {
    say("这条路线已无法闭合，请撤销后重排。");
    return;
  }
  buttons[i].classList.add("suggest");
  say(
    "可考虑 " +
      label(i) +
      "。" +
      (jump(s, i) ? "越过封条可节省电量并提升产能。" : "此处能按剩余配额继续铺设。"),
  );
};
begin(0);
