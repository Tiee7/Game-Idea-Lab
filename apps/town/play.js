import { sound } from "../sound.js";
import { asset } from "../assets.js";
import {
  begin,
  station,
  trace,
  turn,
  hit,
  advance,
  depart,
  choose,
  upgrade,
  dawn,
  restore,
  snapshot,
  cue,
  diary,
  windowRange,
  duration,
  names,
  ending,
} from "./game.js";
const $ = (id) => document.getElementById(id),
  key = "cloud-post-v1";
$("town").src = asset("street.webp");
let s = begin(),
  days = [],
  paused = false,
  note = "",
  hint = "",
  lastSignal = "",
  lastSave = 0;
try {
  const data = JSON.parse(localStorage.getItem(key) || "null");
  if (data) {
    s = restore(data);
    days = data.days;
    paused = s.phase === "ride";
  }
  $("saving").textContent = data ? "接续上次邮路" : "本机自动保存";
} catch {
  $("saving").textContent = "未能读取日记";
}
function save() {
  days[s.day] = snapshot(s);
  try {
    localStorage.setItem(key, JSON.stringify({ days, time: s.time, rest: s.rest }));
    $("saving").textContent = "已在本机保存";
  } catch {
    $("saving").textContent = "未能保存，请勿关闭";
  }
}
const coords = names.map((_, i) => [
  300 + 196 * Math.sin((2 * Math.PI * i) / 7),
  295 - 183 * Math.cos((2 * Math.PI * i) / 7),
]);
const stops = names.map((name, i) => {
  const b = document.createElement("button");
  b.id = "stop-" + i;
  b.style.left = coords[i][0] / 6 + "%";
  b.style.top = coords[i][1] / 6 + "%";
  b.onclick = () => {
    turn(s, i);
    hint = "";
    sound("select");
    sync();
  };
  $("markers").append(b);
  return b;
});
function diagram() {
  const { path, valid } = trace(s);
  let drawing =
    '<defs><marker id="arrow" markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto"><path d="M0 0L6 3L0 6Z" fill="#262722"/></marker></defs>' +
    '<ellipse cx="300" cy="295" rx="248" ry="231" fill="none" stroke="#838276" stroke-dasharray="1 6" stroke-width="1.5"/>';
  for (const [i, b] of stops.entries()) {
    const j = station(s, i),
      hidden = s.fog.includes(i),
      active = path.includes(i) && !hidden;
    b.className = hidden ? "hide" : active ? "on" : "";
    b.innerHTML = hidden ? "?" : names[i] + "<b>" + (i || "起") + "→" + names[j] + "</b>";
    b.setAttribute("aria-label", names[i] + (hidden ? "站待揭开" : "站到" + names[j]));
    b.disabled = i === 0 || s.phase !== "map";
    if (hidden) continue;
    const [x, y] = coords[i],
      [a, b2] = coords[j],
      d = Math.hypot(a - x, b2 - y);
    const nx = (a - x) / d,
      ny = (b2 - y) / d;
    const X = a - 58 * nx - 7 * ny,
      Y = b2 - 58 * ny + 7 * nx;
    drawing +=
      '<path d="M' +
      (x - 7 * ny) +
      " " +
      (y + 7 * nx) +
      "L" +
      X +
      " " +
      Y +
      '" stroke="#262722" opacity="' +
      (active ? 1 : 0.39) +
      '" stroke-width="' +
      (active ? 4.5 : 2.6) +
      '" marker-end="url(#arrow)" class="' +
      (active ? "used" : "") +
      '"/>';
  }
  $("lines").innerHTML = drawing;
  $("print").textContent = valid ? "全线接通" : "雾山邮路 · " + path.length + " / 7 站";
  $("ledger").textContent = "钱 " + s.cash + "　仓 " + s.capacity + " / 4　邻里 " + s.trust;
}
function live() {
  const now = paused ? "pause" : cue(s),
    [a, b] = windowRange(s);
  $("needle").style.left = (s.time / duration(s)) * 100 + "%";
  if (lastSignal === now) return;
  lastSignal = now;
  $("timer").dataset.cue = now;
  $("zone").style.left = a * 100 + "%";
  $("zone").style.width = (b - a) * 100 + "%";
  const feedback = { early: "偏早", late: "偏晚", hit: "取得邮戳" }[s.grades.at(-1)];
  const call =
    now === "pause" ? "暂停中" : now === "rest" ? feedback : now === "hit" ? "现在盖戳" : "等待白窗";
  $("circleTitle").textContent = call + " · " + (s.grades.length + 1) + " / 3";
  $("bell").textContent = now === "hit" ? "盖戳！" : "盖戳";
  $("bell").disabled = paused || now === "rest";
  if (now === "hit") sound("lock");
}
function sync() {
  save();
  diagram();
  const map = s.phase === "map",
    morning = s.phase === "morning",
    ride = s.phase === "ride",
    done = ["won", "lost"].includes(s.phase),
    valid = trace(s).valid;
  $("title").textContent = "第 " + (s.day + 1) + " 天";
  $("sent").textContent = "已送 " + s.delivered + " / 32";
  $("marks").textContent = "邮戳 " + s.marks + " ∶ 狐 " + s.fox;
  $("story").textContent = morning
    ? diary[s.day][0]
    : s.choice
      ? "「" + diary[s.day][1] + "」"
      : "你在邮袋里找到一枚白狐的脚印。它已经在路上了。";
  $("tip").textContent = morning
    ? "拜访增加邻里好感，帮你揭开一站并加宽盖戳时机。分拣早班赚两元。"
    : map
      ? "点问号揭站，点其他站切换下一站。从邮局出发，经七站回到邮局。扩仓四元，每戳多送一封。"
      : ride
        ? "指针进入斜纹区立即盖戳。每次成功得一元，失手白狐就会抢走邮戳。"
        : "邮路已经记入日记，明早还会有新的来信。";
  $("diary").textContent =
    s.journal
      .map(
        (j, i) =>
          "第 " +
          (i + 1) +
          " 天 · " +
          (j.visit ? "拜访" : "早班") +
          " · 送达 " +
          j.sent +
          " 封\n" +
          j.route +
          " · 转 " +
          j.turns +
          " 次",
      )
      .join("\n") || "还没有走完第一条邮路。";
  for (const id of ["tea", "sort"]) $(id).hidden = !morning;
  for (const id of ["depart", "upgrade", "guide"]) $(id).hidden = !map;
  for (const id of ["timer", "bell", "pause"]) $(id).hidden = !ride;
  $("depart").disabled = !valid;
  $("upgrade").disabled = s.capacity >= 4 || s.cash < 4;
  $("pause").textContent = paused ? "继续" : "暂停";
  $("again").hidden = morning || ride;
  $("next").hidden = s.phase !== "dusk" && !done;
  $("next").textContent = done ? "新的一周" : "次日清晨";
  $("status").textContent = morning
    ? "每天争三枚邮戳。前四次拜访会加宽盖戳时机。"
    : map
      ? hint ||
        (valid ? "七站首尾相接，可以发车。" : "黑底站牌表示已接通。试着让每一站都只收到一条来路。")
      : ride
        ? note || "白狐在前方等你。"
        : done
          ? ending(s) +
            " · " +
            (s.phase === "won" ? "你保住了云镇邮局。" : "本周未达标。可重试今天或重开一周。")
          : note + " 今天送出 " + s.journal.at(-1).sent + " 封。";
  if (ride) {
    lastSignal = "";
    live();
  }
}
function act(fn) {
  if (fn(s)) {
    sound("select");
    hint = "";
    note = "";
    sync();
  }
}
$("tea").onclick = () => act((s) => choose(s, true));
$("sort").onclick = () => act((s) => choose(s, false));
$("upgrade").onclick = () => act(upgrade);
$("depart").onclick = () => act(depart);
$("guide").onclick = () => {
  const hidden = s.fog[0];
  const path = trace(s).path;
  const next = path.at(-1);
  hint =
    hidden !== undefined
      ? "先揭开带问号的站牌。"
      : trace(s).valid
        ? "邮路已接通。"
        : "从邮局只能到 " +
          path.length +
          " 站。" +
          names[next] +
          " 站又回到了 " +
          names[station(s, next)] +
          " 站。";
  sync();
};
function grade() {
  const result = s.grades.at(-1);
  note = {
    early: "偏早，白狐拿走一戳。",
    late: "偏晚，白狐拿走一戳。",
    hit: "盖戳成功，送出 " + s.capacity + " 封信。",
  }[result];
  sound(s.phase === "won" ? "win" : s.phase === "lost" ? "loss" : result === "hit" ? "rune" : "dodge");
  sync();
}
$("bell").onclick = () => {
  if (!paused && hit(s)) grade();
};
$("pause").onclick = () => {
  if (s.phase === "ride") {
    paused = !paused;
    sync();
  }
};
$("again").onclick = () => {
  days[s.day] = snapshot(begin());
  s = restore({ days });
  note = hint = "";
  sync();
};
$("next").onclick = () => {
  if (s.phase === "dusk") return act(dawn);
  if (["lost", "won"].includes(s.phase)) {
    days = [];
    s = begin();
    hint = note = "";
    sync();
  }
};
document.addEventListener("keydown", (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === "KeyP") $("pause").click();
  if (s.phase === "map" && /^[1-6]$/.test(e.key)) $("stop-" + e.key).click();
  if (e.code === "Space" && ["map", "ride"].includes(s.phase)) {
    e.preventDefault();
    $(s.phase === "ride" ? "bell" : "depart").click();
  }
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && !paused && s.phase === "ride") $("pause").click();
});
let last = performance.now();
function loop(now) {
  if (!paused && s.phase === "ride") {
    const n = s.grades.length;
    advance(s, Math.min(0.1, Math.max(0, (now - last) * 0.001)));
    if (s.grades.length !== n) grade();
    else live();
    if (now - lastSave > 500) {
      save();
      lastSave = now;
    }
  }
  last = now;
  requestAnimationFrame(loop);
}
sync();
requestAnimationFrame(loop);
