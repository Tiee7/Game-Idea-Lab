import "../game-guide.js";
import { boards, beams, turn, cols } from "./game.js";
import { levels } from "../levels.js";
const $ = (s) => document.querySelector(s);
let level, board, history;
const coord = (p) => [(p % cols) + 1, Math.floor(p / cols) + 1];
function port(key, i, source, hit) {
  const [x, y] = coord(Math.floor(key / 4)),
    dir = key % 4;
  return `<g transform="translate(${x} ${y}) rotate(${dir * 90}) translate(.77 0)" class="beam${i}">
 ${source ? '<path d="M.14 -.18L-.17 0L.14 .18Z" fill="currentColor"/>' : `<circle r=".18" fill="${hit ? "currentColor" : "#141436"}" stroke="currentColor" stroke-width=".07"/><circle r=".06" fill="white"/>`}</g>`;
}
function render() {
  const bits = history.at(-1),
    light = beams(board, bits),
    hits = light.filter((b) => b.hit).length;
  const left = board.limit + 1 - history.length,
    over = hits === 2 || !left;
  $("#matrix").innerHTML =
    `<svg viewBox="0 0 8 6" aria-hidden="true">
 <defs><pattern id="grid" width="1" height="1" x=".5" y=".5" patternUnits="userSpaceOnUse"><rect width=".96" height=".96" rx=".07" fill="#352456" stroke="#734092" stroke-width=".018"/><circle cx=".48" cy=".48" r=".06" fill="#75458b"/></pattern></defs>
 <rect x=".5" y=".5" width="7" height="5" fill="url(#grid)"/>
 ${light
   .map((beam, i) => {
     const [start, d] = board.sources[i];
     const points = beam.points
       .map(([x, y]) => [x + 1, y + 1].join(","))
       .join(" ");
     return (
       `<g class="beam${i}"><polyline fill="none" points="${points}" stroke="currentColor" stroke-width=".093"/><polyline fill="none" points="${points}" stroke="#fff" stroke-width=".026"/></g>` +
       port(start * 4 + (d ^ 2), i, true) +
       port(board.targets[i], i, false, beam.hit)
     );
   })
   .join("")}</svg>` +
    board.cells
      .map((cell, i) => {
        const [x, y] = coord(cell),
          group = board.pairs.findIndex((p) => p.includes(i)),
          tag = group < 0 ? "" : ["A", "B"][group];
        const flip = !!(bits & (1 << i));
        return `<button style="left:${x * 12.5}%;top:${(y * 100) / 6}%;--angle:${flip ? 45 : -45}deg" data-mirror="${i}" aria-label="第${y}行第${x}列，${flip ? "左高" : "右高"}镜片 ${tag}" ${over ? "disabled" : ""}>${tag ? "<span>" + tag + "</span>" : ""}</button>`;
      })
      .join("");
  $("#voyage").textContent =
    (hits === 2 ? "双束就位！" : !left ? "次数用尽" : "剩余 " + left + " 次") +
    " · 接通 " +
    hits +
    "/2";
  $("#back").disabled = history.length === 1;
  $("#next").hidden = hits !== 2;
  $("#next").textContent =
    level === boards.length - 1 ? "回到首关" : "下一关 ▶";
  $("#tip").textContent = board.pairs.length
    ? "联动镜片：同字母的两片会一起翻转。"
    : "";
}
function reset(i) {
  level = i;
  board = boards[i];
  history = [board.start];
  render();
}
$("#matrix").onclick = (e) => {
  const btn = e.target.closest("button:enabled");
  if (!btn) return;
  const i = +btn.dataset.mirror;
  history.push(turn(board, history.at(-1), i));
  render();
  if (!e.detail) ($(`[data-mirror="${i}"]:enabled`) ?? $("#back")).focus();
};
$("#restart").onclick = () => reset(level);
$("#back").onclick = () => {
  history.pop();
  render();
};
levels(
  ["逆向交会", "折返走廊", "双生镜", "彼此牵制", "错位共振", "终端悖论"],
  reset,
);
