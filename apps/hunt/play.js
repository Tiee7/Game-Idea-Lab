import { sound } from "../sound.js";
import { boot } from "./scene.js";
import {
  start,
  next,
  restore,
  launch,
  steer,
  pulse,
  advance,
  cost,
  buy,
  parts,
  pairs,
  maxHP,
  heatNames,
  capacity,
  nextLane,
} from "./game.js";

const $ = (id) => document.getElementById(id);
const key = "iron-ring-v1";
let s = start(),
  paused = false,
  scene,
  bank = 0;
try {
  const data = JSON.parse(localStorage.getItem(key) || "null");
  if (data) {
    s = restore(data);
    bank = s.ore;
  }
  $("save").textContent = data ? "接续上次厂区" : "每个厂区自动存档";
} catch {
  $("save").textContent = "未能读取存档";
}
function save() {
  const { phase, heat, levels, ore } = s;
  try {
    localStorage.setItem(key, JSON.stringify({ phase, heat, levels, ore }));
    $("save").textContent = "已保存厂区进度";
  } catch {
    $("save").textContent = "未能存档";
  }
}
const change = (id, v) => {
  if ($(id).textContent !== v) $(id).textContent = v;
};
function hud() {
  change("hp", "炉心 " + s.hp + " / " + maxHP(s));
  change("counter", "导芯 " + pairs(s) + " / 6");
  change("order", "站次 " + s.station + " / 12");
  change("ore", "矿石 " + s.ore);
  $("arena").dataset.station = s.station;
  $("arena").dataset.lane = nextLane(s);
  $("pulse").disabled = paused || s.cool > 0;
  change("pulse", s.cool > 0 ? "冷却 " + s.cool.toFixed(1) : "震荡波");
  change(
    "log",
    s.status && s.clock - s.stamp < 1.2
      ? s.status
      : "下站 " +
          ((s.station % 6) + 1) +
          " 号 · " +
          (s.coreAt[s.station % 6] === -1 ? (nextLane(s) ? "外圈" : "内圈") + "导芯" : "已配对") +
          " · 击毁 " +
          s.kills +
          " 架",
  );
}
const upgrades = parts.map((name, i) => {
  const b = document.createElement("button");
  b.id = "part-" + i;
  b.onclick = () => {
    if (buy(s, i)) {
      sound("rune");
      save();
      sync();
    }
  };
  $("parts").append(b);
  return b;
});
function sync() {
  hud();
  const live = s.phase === "live",
    brief = s.phase === "brief",
    dock = s.phase === "dock",
    won = s.phase === "won";
  $("arena").dataset.phase = s.phase;
  $("title").textContent = s.heat + 1 + "/5 " + heatNames[s.heat];
  $("build").textContent =
    "炮座 " +
    s.levels[0] +
    " · 熔炉 " +
    s.levels[1] +
    " · 装甲 " +
    s.levels[2] +
    " · 每芯产矿 " +
    capacity(s);
  $("in").setAttribute("aria-pressed", s.target === 0);
  $("out").setAttribute("aria-pressed", s.target === 1);
  $("in").disabled = $("out").disabled = paused || (!brief && !live);
  $("launch").disabled = !brief;
  $("launch").hidden = !brief;
  $("launch").textContent = "发车";
  $("pulse").hidden = !live;
  $("pause").disabled = !live;
  $("pause").textContent = paused ? "继续" : "暂停";
  $("retry").disabled = dock || won;
  $("end").hidden = live || brief;
  if (!live && !brief) {
    $("sub").textContent = "已配对 " + pairs(s) + " / 6　矿石 " + s.ore;
    $("end").querySelector("h2").textContent = won
      ? "五厂重启"
      : dock
        ? "供电环线接通"
        : s.hp
          ? "导芯遗漏"
          : "炉心熄灭";
    $("reporting").textContent = dock
      ? "炮座加射程，熔炉增产，装甲加耐久。"
      : won
        ? "运输线重新亮起。"
        : s.hp
          ? "第二圈不能错过未配对的站点。"
          : "提前换道，利用震荡波清除无人机。";
    upgrades.forEach((b, i) => {
      b.hidden = !dock;
      b.textContent = parts[i] + (s.levels[i] === 3 ? " 已满" : " −" + cost(s, i));
      b.disabled = s.levels[i] >= 3 || cost(s, i) > s.ore;
    });
    $("next").textContent = dock ? "下一厂区" : won ? "重开战役" : "重试本区";
  }
  scene.paint(s, paused);
}
function restart() {
  if (!scene || ["dock", "won"].includes(s.phase)) return;
  s = start(s.heat, s.levels, bank);
  paused = false;
  save();
  sync();
}
function lane(n) {
  if (!scene || paused || !steer(s, n)) return;
  sound("select");
  sync();
}
function act() {
  if (!scene || paused) return;
  if (launch(s)) {
    sound("reload");
    sync();
  } else if (pulse(s)) {
    sync();
  }
}
function tick(dt) {
  if (!scene || paused || s.phase !== "live") return;
  advance(s, dt);
  for (const e of s.events) {
    sound(
      { pair: "rune", fire: "hit", pulse: "shot", hurt: "hurt", miss: "dodge", salvage: "select" }[e],
    );
    scene.impact(s, e);
  }
  s.events.length = 0;
  if (s.phase !== "live") {
    if (s.phase !== "lost") save();
    sound(s.phase === "lost" ? "loss" : "win");
    sync();
    return;
  }
  hud();
  scene.paint(s, false);
}
$("next").onclick = () => {
  if (s.phase === "won") s = start();
  else if (!next(s)) return restart();
  bank = s.ore;
  paused = false;
  save();
  sync();
};
$("launch").onclick = $("pulse").onclick = act;
$("in").onclick = () => lane(0);
$("out").onclick = () => lane(1);
$("pause").onclick = () => {
  if (s.phase === "live") {
    paused = !paused;
    sync();
  }
};
$("retry").onclick = restart;
addEventListener("keydown", (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  const id = {
    Space: s.phase === "brief" ? "launch" : "pulse",
    ArrowLeft: "in",
    ArrowRight: "out",
    KeyP: "pause",
    KeyR: "retry",
  }[e.code];
  if (id) {
    e.preventDefault();
    $(id).click();
  }
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && s.phase === "live" && !paused) $("pause").click();
});
boot({
  act,
  steer: lane,
  tick,
  ready(stage) {
    scene = stage;
    sync();
  },
  fail() {
    $("log").textContent = "厂区图像未加载，请刷新重试。";
  },
});
