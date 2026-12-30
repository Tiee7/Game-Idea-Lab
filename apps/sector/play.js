import { campaign, $ } from "../field-kit.js";
import { start, names, suits, deploy, tick, accepts } from "./game.js";
import { sound } from "../sound.js";
const art = [
  "M5 47H95M10 44V22L23 10H77L90 22V44M16 44V25H84V44M10 22H90M27 44V25L49 44V25L74 44V25M23 10L37 22L50 10L63 22L77 10",
  "M3 43H96M7 37V19H45L52 9H66L73 23H87L94 36H84M35 37H65M18 19V12H34V19M56 14H63L68 23H56ZM48 24H7M11 35A11 11 0 1 1 33 35A11 11 0 1 1 11 35M65 35A10 10 0 1 1 85 35A10 10 0 1 1 65 35",
  "M25 45H75M37 45L50 12L63 45L43 31H57L37 45M32 6Q14 20 32 33M23 2Q3 20 23 38M68 6Q86 20 68 33M77 2Q97 20 77 38M45 11A5 5 0 1 1 55 11A5 5 0 1 1 45 11",
];
let undo = null,
  peek = false;
const card = (c) => suits[c.suit] + c.value;
const lanes = [0, 1, 2].map((j) => {
  const b = document.createElement("button");
  $("#rail").append(b);
  b.onclick = () => {
    const before = structuredClone(k.s);
    if (deploy(k.s, j)) {
      undo = before;
      peek = false;
      sound(before.done === k.s.done ? "select" : "rune");
      k.draw();
    }
  };
  return b;
});
function render(s) {
  const active = ["plan", "run"].includes(s.state);
  $("#sector-head span").textContent = peek
    ? "增援　" + (s.deck.slice(0, 4).map(card).join(" ") || "无")
    : "NO. 0" + (s.i + 1) + "　/　待发 " + s.deck.length + " 张";
  $("#cards").replaceChildren(
    ...s.hand.map((c, i) => {
      const b = document.createElement("button");
      b.disabled = !active;
      b.setAttribute("aria-pressed", s.pick === i);
      b.style.setProperty("--paint", "var(--s" + c.suit + ")");
      b.innerHTML =
        "<span>" +
        suits[c.suit] +
        "<b>" +
        c.value +
        '</b></span><svg viewBox="0 0 100 50" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="2"><path d="' +
        art[c.suit] +
        '"/></svg>';
      b.onclick = () => {
        s.pick = i;
        sound("select");
        k.draw();
      };
      return b;
    }),
  );
  lanes.forEach((b, j) => {
    const r = s.lanes[j],
      e = r.queue[0];
    b.disabled = !active || !accepts(r, s.hand[s.pick]);
    b.style.setProperty("--tone", "var(--s" + (e?.key || 0) + ")");
    b.innerHTML = "<b>" + ["北", "中", "南"][j] + "线</b>";
    if (!e) {
      b.innerHTML += "<span>全线通行</span>";
      return;
    }
    const next = r.queue[1];
    b.innerHTML +=
      '<div class="path">' +
      "<i></i>".repeat(r.queue.length + 2) +
      '<i class="endpoint">' +
      e.total +
      "</i></div><div><strong>需 " +
      suits[e.key] +
      " ≥" +
      e.total +
      '</strong><time></time></div><div class="slots">' +
      [0, 1]
        .map((i) => {
          const a = r.teams[i];
          return a
            ? '<em class="filled" style="--paint:var(--s' + a.suit + ')">' + card(a) + "</em>"
            : "<em>+</em>";
        })
        .join("") +
      "</div>";
    b.title = next ? "下一站 " + suits[next.key] + " ≥" + next.total : "终点";
  });
  timers(s);
  $("#logbook").textContent = peek
    ? "下一站　" +
      s.lanes.map((l) => (l.queue[1] ? suits[l.queue[1].key] + " ≥" + l.queue[1].total : "终点")).join("　")
    : s.log;
  $("#look").disabled = !active;
  $("#back").disabled = !undo || !active;
}
function timers(s) {
  for (const l of s.lanes)
    if (l.queue.length) {
      const el = lanes[l.k].querySelector("time");
      el.textContent = Math.ceil(l.timer) + " 秒";
      el.style.color = l.timer < 8 ? "#c5452e" : "#242522";
    }
}
const k = campaign({
  id: "sector",
  names,
  start: (i) => {
    undo = null;
    peek = false;
    return start(i);
  },
  report: (s) => ({
    left: "通行 " + s.done + "/" + s.total,
    right: "已派 " + s.spent,
    summary: s.spent + " 张调令　·　用时 " + Math.ceil(s.seconds) + " 秒",
    win: "全区安全",
    loss: s.log === "车站失守" ? s.log : "无牌可派",
    score: Math.max(1, 500 - Math.ceil(s.seconds)),
  }),
  render,
  canPause: (s) => s.state === "run",
  tick(s, dt, k) {
    if (s.state !== "run") return;
    tick(s, dt);
    timers(s);
    if (s.state === "lost") k.draw();
  },
  keydown(e) {
    if (["1", "2", "3", "4"].includes(e.key)) $("#cards").children[+e.key - 1]?.click();
    const n = ["KeyQ", "KeyW", "KeyE"].indexOf(e.code);
    if (n >= 0) lanes[n].click();
    if (e.code === "KeyZ") $("#back").click();
  },
});
$("#look").onclick = () => {
  peek = !peek;
  k.draw();
};
$("#back").onclick = () => {
  if (undo) {
    Object.assign(k.s, undo);
    undo = null;
    peek = false;
    sound("select");
    k.draw();
  }
};
