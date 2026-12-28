import { sound } from "../sound.js";
import { boot } from "./scene.js";
import {
  ports,
  goals,
  products,
  begin,
  restore,
  advance,
  canEnter,
  capacity,
  hull,
  slots,
  required,
  travel,
  choices,
  salvage,
  buy,
  next,
  cue,
  decoy,
  price,
  income,
  plan,
} from "./game.js";

const $ = (id) => document.getElementById(id);
const key = "fogline-v1";
let s = begin(),
  bank = 0,
  scene,
  paused = false,
  lastCue = "",
  message = "";
try {
  const data = JSON.parse(localStorage.getItem(key) || "null");
  if (data) {
    s = restore(data);
    bank = s.cash;
  }
  $("saving").textContent = data ? "接续上次靠港记录" : "靠港后自动保存";
} catch {
  $("saving").textContent = "无法读取存档";
}
const change = (id, str) => {
  if ($(id).textContent !== str) $(id).textContent = str;
};
function save() {
  const { wave, levels, phase, cash, clock, cool, fuel, hp, cargo, pos } = s;
  try {
    localStorage.setItem(
      key,
      JSON.stringify({ wave, levels, phase, cash, clock, cool, fuel, hp, cargo, pos }),
    );
    change("saving", "已保存到本机");
  } catch {
    change("saving", "无法保存，请勿关闭");
  }
}
function button(id, title, sub, action) {
  const b = document.createElement("button");
  b.id = id;
  b.textContent = title;
  if (sub) {
    const tag = document.createElement("b");
    tag.textContent = sub;
    b.append(tag);
  }
  b.onclick = action;
  return b;
}
const destinations = ports.slice(1).map((k) => {
  const b = button("port-" + k.id, k.name, k.cores, () => go(k.id));
  const num = document.createElement("i");
  num.textContent = k.id;
  b.prepend(num);
  b.disabled = true;
  $("ports").append(b);
  return b;
});
function signal() {
  const state = cue(s);
  $("warning").hidden = state === "idle" || paused;
  $("needle").style.left = Math.min(100, (s.shot / 1.65) * 100) + "%";
  $("active").disabled = paused || state === "idle";
  if (state === lastCue) return;
  lastCue = state;
  $("chart").dataset.cue = state;
  change("active", state === "hit" ? "立即干扰" : "干扰");
  change("warnText", state === "hit" ? "立即干扰" : state === "early" ? "导弹来袭" : "错过时机");
  if (state === "early") sound("reload");
  if (state === "hit") sound("lock");
}
function hud() {
  change("fuel", "油 " + Math.ceil(s.fuel));
  change("shield", "护甲 " + s.hp + " / " + hull(s));
  change("manifest", "机芯 " + slots(s) + " / " + required(s));
  change(
    "speed",
    paused
      ? "暂停"
      : s.phase === "sail"
        ? s.goal < 0
          ? "自由航行"
          : s.goal
            ? "前往" + ports[s.goal].name
            : "撤离中"
        : "货位 " + slots(s) + " / " + capacity(s),
  );
  const result = { early: "过早，护甲 −1", late: "过晚，护甲 −1", hit: "拦截成功" }[s.result];
  change(
    "log",
    message ||
      (result && s.clock - s.notify < 1.45
        ? result
        : "库存 " +
          s.cash +
          " · 可结算 " +
          income(s) +
          " · " +
          (s.phase === "sail" ? "航行中也可以改道。" : "选择港口或海面规划航线。")),
  );
  signal();
}
function panel() {
  const panel = $("panel"),
    loot = s.phase === "loot",
    dock = s.phase === "dock",
    won = s.phase === "won";
  panel.hidden = s.phase === "sail" || s.phase === "chart";
  if (panel.hidden) return;
  const operations = $("actions");
  operations.replaceChildren();
  if (loot) {
    const site = ports[s.goal];
    change("tag", "靠港 · 空余货位 " + (capacity(s) - slots(s)));
    change("name", site.name);
    const opts = choices(s);
    change(
      "info",
      !opts.length
        ? "货仓已满。"
        : site.cores === 1
          ? "回收护板还能修复一层装甲。"
          : "机芯多占一舱，精矿能多赚三点。",
    );
    const collect = (i) => {
      if (salvage(s, i)) {
        message = "";
        sound("rune");
        if (s.phase === "chart") save();
        sync();
      }
    };
    opts.forEach((v, i) =>
      operations.append(
        button("pick-" + i, v.label, v.count + " 芯 · " + (v.pay + s.levels[1]) + " 收益", () =>
          collect(i),
        ),
      ),
    );
    operations.append(button("skip", "离港", "不取货", () => collect(-1)));
  } else {
    change("tag", "第 " + (s.wave + 1) + " 波 · 库存 " + s.cash);
    change("name", dock ? "机芯已入库" : won ? "群岛全线复工" : s.hp ? "燃料不足" : "母舰失守");
    change(
      "info",
      dock
        ? "机库加货位，铸厂增收益，护甲加耐久。"
        : won
          ? "五批机芯送到，工厂的灯重新亮起。"
          : s.hp
            ? "试着先收集近处岛屿的机芯。"
            : "利用岛屿掩护，在导弹即将命中时干扰。",
    );
    if (dock)
      products.forEach((part, i) => {
        const b = button(
          "part-" + i,
          part + " " + s.levels[i],
          s.levels[i] === 3 ? "已满" : "−" + price(s, i),
          () => {
            if (buy(s, i)) {
              sound("rune");
              save();
              sync();
            }
          },
        );
        b.disabled = s.levels[i] === 3 || s.cash < price(s, i);
        operations.append(b);
      });
    operations.append(
      button("next", dock ? "下一波" : won ? "新战役" : "重试", null, () => {
        if (won) s = begin();
        else if (!next(s)) return reset();
        bank = s.cash;
        message = "";
        save();
        sync();
      }),
    );
  }
}
function sync() {
  const sailing = s.phase === "sail",
    control = !paused && (sailing || s.phase === "chart");
  $("chart").dataset.phase = s.phase;
  change("wave", "第 " + (s.wave + 1) + " / " + goals.length + " 波");
  destinations.forEach((b, i) => {
    b.disabled = !control || !canEnter(s, i + 1);
    b.setAttribute("aria-pressed", s.goal === i + 1);
    b.title = "航程 " + Math.ceil(plan(s.pos, ports[i + 1].dock).length);
  });
  $("home").disabled = !control || !canEnter(s, 0);
  $("pause").disabled = !sailing;
  $("pause").textContent = paused ? "继续" : "暂停";
  $("reset").disabled = ["won", "dock"].includes(s.phase);
  hud();
  panel();
  scene.paint(s);
}
function go(id, p) {
  if (!scene || paused) return;
  if (!travel(s, id, p)) {
    message =
      id === -1
        ? "陆地无法通行，或航程超出燃料余量。"
        : id === 0
          ? "带够机芯才能撤离。"
          : "该港已取货或燃料不足。";
    hud();
    return;
  }
  sound("select");
  message = "";
  sync();
}
function reset() {
  s = begin(s.wave, s.levels, bank);
  message = "";
  paused = false;
  save();
  sync();
}
function update(dt) {
  if (!scene || paused || s.phase !== "sail") return;
  const hp = s.hp;
  advance(s, dt);
  if (hp > s.hp) sound("hurt");
  if (s.phase !== "sail") {
    if (["chart", "dock", "won"].includes(s.phase)) save();
    if (["dock", "won"].includes(s.phase)) sound("win");
    if (s.phase === "lost") sound("loss");
    message = "";
    sync();
    return;
  }
  hud();
  scene.paint(s);
}
$("active").onclick = () => {
  if (!paused && decoy(s)) {
    message = "";
    sound(s.result === "hit" ? "parry" : "hurt");
    sync();
  }
};
$("pause").onclick = () => {
  if (s.phase === "sail") {
    paused = !paused;
    sync();
  }
};
$("home").onclick = () => go(0);
$("reset").onclick = reset;
addEventListener("keydown", (e) => {
  if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
  const id = /^[1-6]$/.test(e.key)
    ? "port-" + e.key
    : { Space: "active", KeyH: "home", KeyP: "pause", KeyR: "reset" }[e.code];
  if (id) {
    e.preventDefault();
    $(id).click();
  }
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && s.phase === "sail" && !paused) $("pause").click();
});
boot({
  go,
  update,
  ready(stage) {
    scene = stage;
    sync();
  },
});
