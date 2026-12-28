import {
  create,
  charts,
  tides,
  boons,
  dt,
  frontier,
  direct,
  legal,
  cost,
  tick,
  build,
  choose,
  tower,
} from "./game.js";
import { atlas } from "./atlas.js";
import { sound } from "../sound.js";

const $ = (s) => document.querySelector(s);
const board = $("#board"),
  cells = $("#cells"),
  buildButton = $("#build"),
  options = $("#options");
const art = atlas($("#isles"), $("#sky"), cells);
const keys = new Set(),
  buttons = new Map();
const storageKey = "game-idea-lab.wells.v1";
let record = 0;
try {
  record = Number(localStorage.getItem(storageKey)) & 7;
} catch {}
let s,
  frame = 0,
  previous = 0,
  accumulator = 0;

function launch(chart, seed) {
  keys.clear();
  cancelAnimationFrame(frame);
  frame = 0;
  s = create(chart, seed, record !== 0);
  board.dataset.chart = chart;
  cells.replaceChildren();
  buttons.clear();
  for (const c of Object.values(s.cells)) {
    const button = document.createElement("button");
    button.dataset.id = c.id;
    button.append(document.createElement("span"));
    button.onclick = () => {
      if (s.focus === c.id && !s.target && legal(s, c.id)) join();
      else pilot(c.id);
    };
    cells.append(button);
    buttons.set(c.id, button);
  }
  for (const el of document.querySelectorAll("[data-map]")) {
    el.disabled = false;
    el.setAttribute("aria-pressed", String(+el.dataset.map === chart));
  }
  $("#retry").disabled = $("#shuffle").disabled = false;
  $("#code").textContent = charts[chart].name + " / " + String(seed).padStart(2, "0");
  $("#traits").replaceChildren();
  art.setup(s);
  art.draw(s);
  refresh();
  modal();
  $("#loading").hidden = true;
}
function pilot(id) {
  if (!direct(s, id)) return;
  keys.clear();
  sound("select");
  refresh();
  wake();
}

function refresh() {
  const pair = $("#pair").checked,
    night = s.turn % 2 === 1;
  board.dataset.linked = s.turn;
  board.dataset.focus = s.focus || "";
  const side = night ? "月" : "日";
  $("#role").dataset.side = night ? "moon" : "sun";
  $("#role").textContent = pair ? (night ? "乙 · 月班" : "甲 · 日班") : side + "班";
  $("#energy").textContent = s.energy;
  $("#steps").textContent = s.steps;
  $("#wells").textContent = s.claimed + " / " + s.wells.length;
  $("#journal").textContent = record
    ? "已解锁「千里镜」，可在新局的遗物中出现。"
    : "首次胜利将解锁新遗物「千里镜」。";
  for (const c of Object.values(s.cells)) {
    const label = c.home ? "星塔" : c.well ? "灵泉" : c.sun ? "日岛" : "月岛";
    const btn = buttons.get(c.id),
      active = frontier(s, c.id);
    btn.className = [
      c.home ? "home" : c.well ? "well" : c.sun ? "sun" : "moon",
      c.linked ? "linked" : active ? "open" : "",
      c.seen ? "known" : "veiled",
      (s.target || s.focus) === c.id && !c.home ? "selected" : "",
    ].join(" ");
    const price = cost(s, c.id);
    const desc = c.linked ? "已连接" : !c.seen ? "探雾" : c.well ? "免费连接" : price + " 点灵能";
    btn.setAttribute("aria-label", label + " " + c.id + " · " + desc + (active ? " · 可到达" : ""));
    btn.title = label + " · " + desc;
    btn.firstElementChild.textContent = c.linked || c.well ? "" : c.seen ? price : active ? "?" : "";
  }
  const focus = s.cells[s.focus];
  const enabled = focus && !s.target && legal(s, focus.id);
  buildButton.disabled = !enabled;
  buildButton.textContent = enabled
    ? focus.well
      ? "接通灵泉"
      : "架桥 · " + cost(s, focus.id)
    : "架桥";
  let message = "从星塔出发，点带问号的邻岛探雾。";
  if (s.status === "won") message = "所有灵泉已汇入星塔。";
  else if (s.status === "lost") message = "星塔失去了供给。";
  else if (s.status === "draft") message = "灵泉接通，轮到" + side + "班配置遗物。";
  else if (s.target || !focus) message = "飞舟正在穿越雾海…";
  else if (focus.linked && s.turn)
    message =
      (pair ? "交给" + (night ? "乙" : "甲") + "。" : "") + "选下一个青环邻岛继续，灵泉不耗灵能。";
  else if (!focus.linked) {
    const summary = focus.well
      ? "青色灵泉 · 免费接通，回复灵能"
      : (focus.sun ? "日岛" : "月岛") + " · 原价 " + focus.raw + "，本班消耗 " + cost(s, focus.id);
    message =
      summary +
      "。" +
      (!frontier(s, focus.id)
        ? "距离过远，请先连接相邻浮岛。"
        : enabled
          ? "再次点岛或按下方按钮确认。"
          : "灵能不足，另找路线。");
  }
  $("#log").textContent = message;
}
function join() {
  if (!build(s)) return;
  if (s.status === "won") {
    record |= 1 << s.chart;
    try {
      localStorage.setItem(storageKey, String(record));
    } catch {}
  }
  sound({ won: "win", lost: "loss", draft: "rune", play: "hit" }[s.status]);
  art.update(s);
  art.draw(s);
  refresh();
  modal();
}
function pick(id) {
  if (!choose(s, id)) return;
  const tag = document.createElement("span"),
    b = document.createElement("b");
  b.textContent = boons[id][0];
  tag.append(b, boons[id][1]);
  $("#traits").append(tag);
  sound(s.status === "lost" ? "loss" : "rune");
  refresh();
  modal();
  if (s.status === "play") buttons.get(s.focus)?.focus({ preventScroll: true });
}
function option(name, desc, fn) {
  const button = document.createElement("button");
  const strong = document.createElement("b"),
    text = document.createElement("span");
  strong.textContent = name;
  text.textContent = desc;
  button.append(strong, text);
  button.onclick = fn;
  options.append(button);
}
function modal() {
  board.dataset.phase = s.status;
  const active = s.status !== "play";
  $("#overlay").hidden = !active;
  cells.inert = active;
  options.replaceChildren();
  if (!active) return;
  keys.clear();
  const won = s.status === "won",
    draft = s.status === "draft";
  $("#result").textContent = draft ? "灵泉苏醒 · 选一件遗物" : won ? "星塔长明" : "雾潮淹没星塔";
  $("#summary").textContent = draft
    ? "遗物在本局内叠加。下一座桥由" + (s.turn % 2 ? "月" : "日") + "班建造。"
    : won
      ? "共架设 " +
        s.turn +
        " 座桥，剩余 " +
        s.energy +
        " 点灵能。" +
        (s.unlocked ? "" : "新遗物「千里镜」已解锁。")
      : s.steps
        ? "没有能负担的邻岛。多探几座岛，再决定动工顺序。"
        : "步数已用尽。让两条路线共用一座桥会更省步。";
  if (draft) {
    for (const id of s.offers) option(...boons[id], () => pick(id));
  } else {
    if (won)
      option("下一片雾海", charts[(s.chart + 1) % charts.length].name, () =>
        launch((s.chart + 1) % charts.length, s.seed),
      );
    option("重试此局", "保留同一片雾海", () => launch(s.chart, s.seed));
    option("更换雾潮", "重新分布岛屿消耗与遗物", shuffle);
  }
  options.firstElementChild.focus({ preventScroll: true });
}

function shuffle() {
  const pool = tides.filter((v) => v !== s.seed);
  launch(s.chart, pool[Math.floor(Math.random() * pool.length)]);
}
function wake() {
  if (!frame) {
    accumulator = 0;
    previous = performance.now();
    frame = requestAnimationFrame(step);
  }
}
function step(now) {
  frame = 0;
  if (s.status !== "play") return;
  accumulator += Math.min(0.15, Math.max(0, (now - previous) / 1000));
  previous = now;
  const held = (a, b) => Number(keys.has(a) || keys.has(b));
  const x = held("KeyD", "ArrowRight") - held("KeyA", "ArrowLeft");
  const z = held("KeyS", "ArrowDown") - held("KeyW", "ArrowUp");
  const focus = s.focus,
    target = s.target;
  let arrived = false;
  while (accumulator >= dt) {
    tick(s, x, z);
    accumulator -= dt;
    if (s.focus && s.focus !== focus) arrived = true;
  }
  if (focus !== s.focus || target !== s.target || arrived) {
    if (s.focus && !s.target) sound("cast");
    refresh();
  }
  const moving = s.target || x || z || Math.hypot(s.ship.vx, s.ship.vz) > 0.02;
  if (!moving) {
    s.ship.vx = s.ship.vz = 0;
    art.update(s);
  }
  art.draw(s);
  if (moving) frame = requestAnimationFrame(step);
}
addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey || s.status !== "play") return;
  if (/^Arrow|^Key[WASD]$/.test(e.code)) {
    e.preventDefault();
    if (e.target !== cells) cells.focus({ preventScroll: true });
    keys.add(e.code);
    wake();
  }
  if (
    e.code === "Space" &&
    !(e.target instanceof HTMLInputElement) &&
    !(e.target instanceof HTMLButtonElement && !cells.contains(e.target) && e.target !== buildButton)
  ) {
    e.preventDefault();
    if (!e.repeat) join();
  }
});
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("blur", () => keys.clear());
$("#build").onclick = join;
$("#retry").onclick = () => launch(s.chart, s.seed);
$("#shuffle").onclick = shuffle;
$("#pair").onchange = refresh;
for (const el of document.querySelectorAll("[data-map]"))
  el.onclick = () => launch(+el.dataset.map, s.seed);
launch(0, tides[0]);
new ResizeObserver(() => {
  art.resize(s);
  art.draw(s);
}).observe(board);
