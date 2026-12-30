import { campaign, $, reduced } from "../field-kit.js";
import { sound } from "../sound.js";
import { asset } from "../assets.js";
import { names, start, mine, drive, change, head } from "./game.js";
let charged = false,
  cursor = -1;
const log = [];
$("#coast").src = asset("front.webp");
const icon = (reverse) =>
  '<svg viewBox="0 0 100 55" fill="#0b2326" stroke="currentColor" stroke-width="2.6"><g transform="' +
  (reverse ? "translate(100,0) scale(-1,1)" : "") +
  '"><path d="M6 33L67 33 74 28H95L90 44 30 47Z"/><path d="M30 33L37 21H45V14H60L70 33ZM52 14V2M46 6H57M19 32V26H29L36 32M70 30V22M11 27L23 28"/><path d="M37 26H61M10 50H96M48 39H77" stroke-width="2"/><circle cx="66" cy="12" r="3"/></g></svg>';
function action(j) {
  const s = k.s;
  if (s.state !== "drive") return;
  const a = head(s, j);
  if (!a) return;
  const crossed = a.at;
  if (drive(s, j, charged)) {
    charged = false;
    cursor = -1;
    sound("shot");
    k.draw();
    if (!reduced) {
      const boat = document.querySelectorAll(".dock svg")[j];
      boat?.animate(
        [
          { transform: "translateX(0)" },
          { transform: "translateX(" + (crossed + 0.4) * 100 + "%) translateY(-34%)" },
          { transform: "translateX(0)" },
        ],
        { duration: 490, easing: "ease-out" },
      );
    }
  }
}
function plant(id) {
  const before = structuredClone(k.s);
  if (mine(k.s, id)) {
    log.push(before);
    sound("lock");
    k.draw();
  }
}
function render(s) {
  const watch = s.state === "watch";
  $("#handoff").hidden = s.state !== "handoff";
  $("#task").textContent = s.log;
  $("#undo").disabled = !log.length || s.state === "handoff";
  $("#boost").disabled = s.state !== "drive" || !s.battery;
  $("#boost").textContent = "强袭 × " + s.battery;
  $("#boost").setAttribute("aria-pressed", charged);
  $("#sonar").replaceChildren(
    ...[0, 1, 2, 3].map((j) => {
      const row = document.createElement("div");
      row.className = "channel";
      const dock = document.createElement("button");
      dock.innerHTML = icon(true) + (j + 1);
      dock.className = "dock";
      dock.disabled = s.state !== "drive" || !head(s, j);
      dock.onclick = () => action(j);
      row.append(dock);
      if (s.state === "handoff") return row;
      for (const b of s.ships.filter((a) => a.lane === j)) {
        const el = document.createElement("button");
        el.className = "boat" + (watch && s.ships[cursor]?.id === b.id ? " focus" : "");
        el.id = "boat-" + b.id;
        el.style.gridColumn = 1 + b.at;
        el.disabled = !watch && s.state !== "drive";
        el.setAttribute("aria-label", j + 1 + " 线 距离 " + b.at + (watch ? " 装甲 " + b.hp : ""));
        el.innerHTML = icon(false) + "<div>" + (watch ? "<i></i>".repeat(b.hp) : "") + "</div>";
        el.onclick = () => (watch ? plant(b.id) : action(j));
        row.append(el);
      }
      return row;
    }),
  );
}
const k = campaign({
  id: "bastion",
  names,
  start: (i) => {
    log.length = 0;
    charged = false;
    cursor = -1;
    const s = start(i);
    // Keep a fixed scale for the round, with no empty columns past its farthest ship.
    $("#sonar").style.setProperty("--slots", 1 + Math.max(...s.ships.map(b => b.at)));
    return s;
  },
  report: (s) => ({
    left: s.state === "watch" ? "观察员" : s.state === "drive" ? "驾驶员" : "轮换",
    right: "击沉 " + s.cleared + "/" + s.total,
    win: "海湾安全",
    loss: "敌舰抵岸",
    summary: "第 " + s.turn + " 轮　·　击沉 " + s.cleared + " 艘",
    score: 200 - s.turn * 10 + s.battery * 5,
  }),
  render,
  keydown(e, s, k) {
    if (e.code === "Space") {
      e.preventDefault();
      if (s.state === "handoff") $("#helm").click();
      else $("#boost").click();
    }
    if (s.state === "watch" && ["ArrowLeft", "ArrowRight"].includes(e.code)) {
      e.preventDefault();
      cursor = (cursor + (e.code === "ArrowLeft" ? -1 : 1) + s.ships.length) % s.ships.length;
      k.draw();
    }
    if (e.code === "Enter" && s.state === "watch" && cursor >= 0) {
      e.preventDefault();
      plant(s.ships[cursor].id);
    }
    if (["1", "2", "3", "4"].includes(e.key)) action(+e.key - 1);
  },
});
$("#boost").onclick = () => {
  charged = !charged;
  sound("select");
  k.draw();
};
$("#helm").onclick = () => {
  if (change(k.s)) {
    sound("hit");
    k.draw();
  }
};
$("#undo").onclick = () => {
  if (log.length) {
    Object.assign(k.s, log.pop());
    charged = false;
    cursor = -1;
    k.draw();
  }
};
