import { campaign, $ } from "../field-kit.js";
import { sound } from "../sound.js";
import { asset } from "../assets.js";
import { createPeer } from "../partner.js";
import {
  rigs,
  names,
  hues,
  start,
  lineup,
  select,
  color,
  cost,
  begin,
  rotate,
  battle,
  peak,
} from "./game.js";
const catalog = new Set([0, 1, 2, 3]),
  store = "skein.library.v1";
try {
  for (const n of JSON.parse(localStorage.getItem(store))) if (Number.isInteger(n) && rigs[n]) catalog.add(n);
} catch {}
let peer,
  shared = false;
function add(card) {
  if (!Number.isInteger(card) || !rigs[card]) return;
  catalog.add(card);
  try {
    localStorage.setItem(store, JSON.stringify([...catalog]));
  } catch {}
}
function art(el, n) {
  el.style.backgroundImage = 'url("' + asset("rigs.webp") + '")';
  el.style.backgroundPosition = ((n % 4) * 100) / 3 + "% " + Math.floor(n / 4) * 50 + "%";
}
const collection = rigs.map(([title, price, power], n) => {
  const b = document.createElement("button");
  b.innerHTML = '<div class="print"></div><span></span>';
  art(b.firstChild, n);
  b.title = title + " · 耗电 " + price + " · 攻击 " + power;
  b.onclick = () => {
    if (lineup(k.s, n)) {
      sound("lock");
      k.s.log = title + " 已编入护卫队";
      k.draw();
    }
  };
  $("#collection").append(b);
  return b;
});
const cards = [0, 1, 2].map((n) => {
  const b = document.createElement("button");
  b.innerHTML = '<b></b><div class="print"></div><small></small>';
  b.onclick = () => {
    select(k.s, n);
    k.draw();
    sound("select");
  };
  $("#hand").append(b);
  return b;
});
function render(s) {
  const draft = s.state === "draft",
    active = s.state === "turn";
  const enemy = s.orders[s.index] || s.orders.at(-1);
  const tone = (n) => "var(--h" + n + ")";
  art($("#bogey"), s.i + 4);
  $("#plan small").textContent =
    "拦截 " + Math.min(s.orders.length, s.index + 1) + " / " + s.orders.length + "　产能 +" + s.rate;
  $("#plan b").textContent = ["左", "中", "右"][enemy.lane] + "线入侵　" + s.points + " 分";
  $("#current").style.color = tone(enemy.color);
  $("#current").textContent = hues[enemy.color] + " " + enemy.power;
  $("#order").innerHTML = s.orders
    .map(
      (m, j) =>
        '<span style="background:' +
        tone(m.color) +
        '" class="' +
        (j === s.index ? "now" : j < s.index ? "spent" : "") +
        '">' +
        hues[m.color] +
        "</span>",
    )
    .join("");
  cards.forEach((b, n) => {
    const id = s.team[n],
      [title, price, power] = rigs[id];
    b.disabled = n === s.last || (!active && !draft);
    b.setAttribute("aria-pressed", n === s.pick);
    art(b.querySelector("div"), id);
    b.firstChild.innerHTML = title + "<em>耗" + price + "</em>";
    b.lastChild.innerHTML =
      '<i style="--tone:' +
      tone(color(s, n)) +
      '">' +
      hues[color(s, n)] +
      "</i>" +
      (b.disabled ? "休整" : "攻 " + power + (enemy.lane === n ? " +1" : ""));
  });
  $("#rotate").disabled = !active && !draft;
  $("#launch").disabled = !draft && (!active || cost(s, s.pick) > s.energy);
  $("#launch").textContent = draft ? "出战" : "拦截";
  $("#status").textContent = active && cost(s, s.pick) > s.energy ? "电量不足，请选另一机组" : s.log;
  $("#send").hidden = !peer?.connected;
  $("#send").disabled = shared;
  collection.forEach((b, n) => {
    b.disabled = !draft || !catalog.has(n) || s.team.includes(n);
    b.lastChild.textContent = catalog.has(n) ? rigs[n][0] : "未解锁";
  });
}
$("#enemy").style.backgroundImage =
  'linear-gradient(95deg,#050d1d 20%,#170e15ca), url("' + asset("plate.webp") + '")';
$("#enemy").style.backgroundSize = "cover";
const k = campaign({
  id: "skein",
  names,
  start: (i) => {
    shared = false;
    return start(i, [...catalog]);
  },
  report: (s) => ({
    left: "电量 " + s.energy,
    right: "货仓 " + s.hp,
    win: "获得「" + rigs[s.i + 4][0] + "」图纸",
    loss: s.hp ? "电网停转" : "货仓失守",
    summary: s.points + " 分　·　护送 " + s.index + " 轮",
    score: s.points,
  }),
  render,
  tick(s, dt) {
    if (s.state === "turn") s.phase = (s.phase + dt / (2.4 - 0.09 * s.i)) % 1;
    $(".stage").dataset.peak = String(peak(s));
    $("#window i").style.left = s.phase * 99 + "%";
  },
  keydown(e) {
    if (["1", "2", "3"].includes(e.key)) cards[e.key - 1].click();
    if (e.code === "KeyF") $("#rotate").click();
    if (e.code === "Space") {
      e.preventDefault();
      $("#launch").click();
    }
  },
});
$("#launch").onclick = () => {
  const s = k.s;
  if (s.state === "draft") {
    begin(s);
    sound("lock");
  } else if (battle(s)) {
    if (s.state === "won") add(s.i + 4);
    sound(s.log.includes("货损") ? "hurt" : "shot");
  }
  k.draw();
};
$("#rotate").onclick = () => {
  rotate(k.s);
  sound("select");
  k.draw();
};
$("#exhibit").onclick = () => $("#gallery").scrollIntoView({ block: "center" });
$("#send").onclick = () => {
  if (peer.send({ card: k.s.team[k.s.pick] })) {
    shared = true;
    k.s.log = "图纸副本已传送";
    k.draw();
  }
};
peer = createPeer({
  id: "skein",
  tip: "选中己方机组，点击收藏下方的「分享图纸」，可将其副本加入同伴收藏。每局一次。",
  open: () => k.draw(),
  close: () => k.draw(),
  receive: (m) => {
    const n = m.card;
    if (!Number.isInteger(n) || !rigs[n]) return;
    add(n);
    k.s.owned = [...catalog];
    k.s.log = "收到「" + rigs[n][0] + "」图纸";
    sound("rune");
    k.draw();
  },
});
