import { feedback } from "./feedback.js";
import { islands, routes, start, options, move } from "./game.js";
const $ = (s) => document.querySelector(s);
const name = (k) => "ABCDEFGHI"[k];
let stack = [start],
  path = [];
let report = () => {};
function render() {
  report(stack.at(-1), path);
  const s = stack.at(-1),
    legal = options(s);
  $("#sea").innerHTML =
    `<svg aria-hidden="true" viewBox="0 0 100 100">${routes
      .map(
        ([a, b, t]) => `
 <line x1="${islands[a][0]}" y1="${islands[a][1]}" x2="${islands[b][0]}" y2="${islands[b][1]}" class="${t === s.tide ? "" : "off"}"/>`,
      )
      .join("")}</svg>` +
    islands
      .map(([x, y], k) => {
        const done = s.served.includes(k);
        const benefit = move(s, k)
          .served.filter((i) => !s.served.includes(i))
          .map(name)
          .join("、");
        return `<button style="left:${x}%;top:${y}%" data-island="${k}" class="${done ? "done" : ""}" ${legal.includes(k) ? "" : "disabled"} aria-label="${name(k)} 岛 ${done ? "已送达" : benefit ? "设站送达 " + benefit : "不可用"}">${name(k)}${done ? " ✓" : ""}</button>`;
      })
      .join("");
  const title = {
    playing: s.tide ? "退潮" : "涨潮",
    won: "全岛送达！",
    lost: "航次用尽",
  }[s.status];
  $("#voyage").textContent =
    `${title} · 剩余 ${s.left} 航 · ${s.served.length}/9 岛`;
  $("#back").disabled = stack.length === 1;
  $("#log").textContent = path.length
    ? "设站顺序 · " + path.map(name).join(" → ")
    : "首航可选 B 或 D";
}
$("#sea").onclick = (e) => {
  if (!e.target.matches("button:enabled")) return;
  const k = Number(e.target.dataset.island);
  path.push(k);
  stack.push(move(stack.at(-1), k));
  render();
};
$("#back").onclick = () => {
  stack.pop();
  path.pop();
  render();
};
$("#restart").onclick = () => {
  stack = [start];
  path = [];
  render();
};
render();
feedback()
  .then((fn) => {
    report = fn;
    report(stack.at(-1), path);
  })
  .catch(() => {
    $("#notice").textContent = "反馈暂不可用，仍可试玩。";
  });
