import { campaign, $ } from "../field-kit.js";
import { asset } from "../assets.js";
import { sound } from "../sound.js";
import { start, names, option, act } from "./game.js";
$("#scope img").src = asset("plate.webp");
const verbs = { scan: "侦察", fire: "射击", tow: "牵引" },
  history = [];
let cursor = -1;
const tiles = Array.from({ length: 25 }, (_, j) => {
  const b = document.createElement("button");
  b.id = "cell-" + j;
  b.onclick = () => {
    const s = k.s,
      mode = s.mode,
      prev = structuredClone(s);
    if (!act(s, j)) return;
    history.push(prev);
    cursor = -1;
    sound(s.hp !== prev.hp ? "hurt" : mode === "fire" ? "shot" : mode === "tow" ? "dodge" : "lock");
    k.draw();
    if (mode === "fire" && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const hit = tiles[(prev.pos + j) / 2];
      hit.animate([{ background: "#fff0ae" }, { background: "#eb732f66" }, { background: "transparent" }], {
        duration: 345,
      });
    }
  };
  $("#grid").append(b);
  return b;
});
function render(s) {
  for (const mode of Object.keys(verbs)) {
    $("#" + mode).disabled = s.state !== "plan" || (mode === "scan" && !s.scan);
    $("#" + mode).setAttribute("aria-pressed", mode === s.mode);
  }
  $("#undo").disabled = !history.length;
  $("#scope h2").textContent = verbs[s.mode] + "　/　装甲 " + s.hp;
  $("#readout").textContent = s.message;
  tiles.forEach((b, j) => {
    const unit = s.units.includes(j) || s.beacons.includes(j);
    const style =
      j === s.pos
        ? "ship"
        : unit
          ? !s.seen.includes(j)
            ? "unseen"
            : s.units.includes(j)
              ? "enemy"
              : "decoy"
          : s.mode !== "scan" && option(s, j)
            ? "dst"
            : s.arcs.some((a) => a[0] === j)
              ? "visited"
              : "blank";
    b.disabled = !option(s, j);
    b.className = style + (cursor === j ? " focus" : "");
    b.innerHTML =
      "<small>" +
      String.fromCharCode(65 + (j % 5)) +
      (1 + Math.floor(j / 5)) +
      "</small>" +
      { ship: "➤", unseen: "◇", enemy: "◆", decoy: "×", dst: "⊕", visited: "·", blank: "" }[style];
  });
}
const k = campaign({
  id: "arch",
  names,
  start: (i) => {
    history.length = 0;
    cursor = -1;
    return start(i);
  },
  report: (s) => ({
    left: "核心 " + (s.total - s.units.length) + "/" + s.total,
    right: "指令 " + s.rounds,
    summary: "剩余 " + s.rounds + " 条指令　·　装甲 " + s.hp,
    win: "核心已回收",
    loss: s.hp ? "失去航路" : "突击艇受损",
    score: s.rounds * 20 + s.hp * 30,
  }),
  render,
  keydown(e, s, k) {
    const dir = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -5, ArrowDown: 5 }[e.code];
    if (dir) {
      e.preventDefault();
      cursor = ((cursor < 0 ? s.pos : cursor) + dir + 25) % 25;
      k.draw();
    }
    if (e.code === "Enter" && cursor >= 0) {
      e.preventDefault();
      tiles[cursor].click();
    }
    const key = { KeyS: "#scan", KeyF: "#fire", KeyT: "#tow", KeyZ: "#undo" }[e.code];
    if (key) $(key).click();
  },
});
for (const key of Object.keys(verbs))
  $("#" + key).onclick = () => {
    k.s.mode = key;
    k.s.message = {
      fire: "点亮起的准星，射击并前进",
      scan: "点一格扫描十字区域",
      tow: "移到相邻空格 · 消耗一条指令",
    }[key];
    sound("select");
    k.draw();
  };
$("#undo").onclick = () => {
  if (history.length) {
    Object.assign(k.s, history.pop());
    k.draw();
  }
};
