import "../game-guide.js";
import { feedback } from "./feedback.js";
import { maps, begin, options, move } from "./game.js";
import { sprite } from "./sprites.js";
import { levels } from "../levels.js";
const $ = (s) => document.querySelector(s),
  name = (k) => String.fromCharCode(k + 65);
let stack,
  path,
  report = () => {};
const waves = Array.from(
  { length: 105 },
  (_, i) =>
    `<path d="M${(i * 113) % 500} ${(i * i * 17 + 29 * i) % 320}h4v-2h5v2h4" fill="none" stroke="${i % 2 ? "#40b8df" : "#007cc5"}" opacity=".52" stroke-width="2"/>`,
).join("");
function render() {
  const s = stack.at(-1),
    m = maps[s.level],
    legal = options(s);
  // v1 behavior records contain only the nine-island map.
  report(s.level === 0 ? s : begin(0), path);
  $("#sea").style.setProperty(
    "--tile",
    m.w === 5 ? "15%" : m.w === 4 ? "18%" : "21%",
  );
  $("#sea").innerHTML =
    `<svg class="water" viewBox="0 0 500 320" preserveAspectRatio="none" aria-hidden="true">${waves}
 ${m.edges
   .map(([a, b, t]) => {
     const [x, y] = m.points[a],
       [u, v] = m.points[b];
     return `<line x1="${x}%" y1="${y}%" x2="${u}%" y2="${v}%" class="${s.tide === t ? "live" : "off"}"/>`;
   })
   .join("")}</svg>` +
    m.points
      .map(([x, y], k) => {
        const done = s.served.includes(k),
          can = legal.includes(k);
        const flag = m.urgent === k ? "!" : m.manual.includes(k) ? "⚑" : "";
        const benefit = can
          ? move(s, k)
              .served.filter((i) => !s.served.includes(i))
              .map(name)
              .join("、")
          : "";
        return `<button class="island ${done ? "done" : ""}" style="left:${x}%;top:${y}%" data-island="${k}" ${can ? "" : "disabled"}
 aria-label="${name(k)} 岛 ${done ? "已送达" : can ? "选中会送达 " + benefit : "尚不可达"}">${sprite(k, done)}
 <span>${name(k)}${done ? " ✓" : flag}</span></button>`;
      })
      .join("");
  if (stack.length > 1) {
    const previous = stack.at(-2);
    for (const k of s.served)
      if (!previous.served.includes(k)) {
        $('#sea [data-island="' + k + '"]').classList.add("arrival");
      }
  }
  const title = {
    won: "全岛送达！",
    lost: "航次用尽",
    late: "急件逾期",
    playing: s.tide ? "退潮" : "涨潮",
  }[s.status];
  $("#voyage").textContent =
    `${title} · 剩余 ${s.left} 航 · ${s.served.length}/${m.points.length} 岛`;
  $("#next").hidden = s.status !== "won";
  $("#next").textContent =
    s.level === maps.length - 1 ? "回到首关" : "下一关 ▶";
  $("#tip").textContent = [
    m.urgent !== null ? "急件！" + name(m.urgent) + " 岛须在前两航送达。" : "",
    m.manual.length
      ? "旗帜岛 " + m.manual.map(name).join("、") + " 必须亲自设站。"
      : "",
  ].join("");
  $("#back").disabled = stack.length === 1;
  $("#log").textContent = path.length
    ? "航迹　A → " + path.map(name).join(" → ")
    : "起航港　A";
}
function reset(i) {
  stack = [begin(i)];
  path = [];
  render();
}
$("#sea").onclick = (e) => {
  const btn = e.target.closest("button:enabled");
  if (!btn) return;
  const k = +btn.dataset.island;
  stack.push(move(stack.at(-1), k));
  path.push(k);
  render();
  if (e.detail === 0) ($("#sea button:enabled") ?? $("#back")).focus();
};
$("#back").onclick = () => {
  stack.pop();
  path.pop();
  render();
};
$("#restart").onclick = () => reset(stack[0].level);
levels(
  ["灯塔湾", "南风群岛", "海峡急件", "孤港双塔", "暗礁航道", "最后的潮窗"],
  reset,
);
feedback()
  .then((fn) => {
    report = fn;
    render();
  })
  .catch(() => {
    $("#notice").textContent = "反馈暂不可用，仍可试玩。";
  });
