import { campaign, $, reduced } from "../field-kit.js";
import { sound } from "../sound.js";
import { asset } from "../assets.js";
import { names, pilots, start, act, destinations } from "./game.js";
const hist = [],
  buttons = [$("#step"), $("#jump"), $("#couple")],
  rings = [...document.querySelectorAll(".ring")];
$("#sky").src = asset("front.webp");
function angle(j, n) {
  return (j * 2 * Math.PI) / n;
}
function orbit(s, i, preview) {
  const coords = (j, r) => [Math.sin(angle(j, s.track)) * r, -Math.cos(angle(j, s.track)) * r];
  const r = s.track === 8 ? 141 : 157;
  const arc = (arr) => arr.map(([x, y]) => x.toFixed(1) + "," + y.toFixed(1)).join(" ");
  const shape = (d) => '<path d="' + d + '" fill="none" stroke="currentColor" stroke-width="1"/>';
  let out =
    '<svg viewBox="-205 -205 410 410" aria-label="' +
    pilots[i] +
    '轨道"><g fill="none" stroke="currentColor" opacity=".72">';
  for (let radius of [74, 77, r - 18, r, r + 18, 183]) out += '<circle r="' + radius + '"/>';
  for (let k = 0; k < 60; k++)
    out += '<path transform="rotate(' + 6 * k + ')" d="M0 -178v' + (k % 5 ? 4 : 11) + '"/>';
  for (let d of [0, 1])
    out +=
      '<polygon opacity=".45" points="' +
      arc(Array.from({ length: s.track / 2 }, (_, k) => coords(2 * k + d, r - 18))) +
      '"/>';
  out += "</g>";
  for (let j = 0; j < s.track; j++) {
    const [x, y] = coords(j, r);
    out +=
      '<g transform="translate(' +
      x +
      "," +
      y +
      ')"><circle r="18" fill="#101936" stroke="currentColor" stroke-width="2"/>';
    if (s.rings[i].includes(j))
      out +=
        '<path class="spark" d="M0 -16L12 0 0 16 -12 0Z" fill="#ffca68" stroke="#fff5db" stroke-width="2"/><path d="M0 -12L0 12 8 0Z" fill="#ac6737"/>';
    if (preview?.[i] === j && j !== s.at[i])
      out += '<circle r="25" fill="none" stroke="white" stroke-dasharray="5 4" stroke-width="3"/>';
    out += "</g>";
  }
  out +=
    '<text y="-27">' +
    pilots[i] +
    '</text><text y="15" class="value">' +
    s.rings[i].length +
    '</text><text y="46">' +
    (s.turn === i ? "执飞" : "余晶") +
    "</text>";
  out +=
    '<g class="plane" transform="rotate(' +
    (s.at[i] * 360) / s.track +
    ") translate(0,-" +
    r +
    ')"><path d="M-21 -3L-33 -29 32 0 -33 29 -21 3 -7 0Z" stroke="currentColor" stroke-width="3" fill="#0b2136"/><path d="M-27 -15L27 0 -27 15 -13 0Z" fill="currentColor"/><path d="M-9 -4L19 0 -9 4Z" fill="#fff"/></g></svg>';
  rings[i].innerHTML = out;
  rings[i].classList.toggle("idle", s.turn !== i);
}
function redraw(s, key = -1) {
  const preview = key < 0 ? null : destinations(s, key);
  for (let j = 0; j < 2; j++) orbit(s, j, preview);
  $("#logbook").textContent = preview
    ? "预计回收 " + preview.filter((p, n) => s.rings[n].includes(p)).length + " 枚　·　按下执行"
    : s.log;
}
function render(s) {
  redraw(s);
  buttons.forEach((b, i) => (b.disabled = s.state !== "plan" || (i === 1 && s.fuel === 0)));
  $("#undo").disabled = !hist.length;
  $("#jump").textContent = "跃迁 ×" + s.fuel;
  $("#area").textContent = names[s.i] + " · " + pilots[s.turn];
}
const kit = campaign({
  id: "skyrun",
  names,
  start: (i) => {
    hist.length = 0;
    return start(i);
  },
  report: (s) => ({
    left: "晶核 " + s.done + "/" + s.sites,
    right: "余步 " + s.left,
    summary: "回收 " + s.done + " 枚晶核　·　剩余 " + s.left + " 步",
    score: 50 + s.left * 10 + s.fuel * 2,
    win: "云桥合龙",
    loss: "航程耗尽",
  }),
  render,
  keydown(e) {
    if (["1", "2", "3"].includes(e.key)) buttons[+e.key - 1].click();
    if (e.code === "KeyZ") $("#undo").click();
  },
});
buttons.forEach((b, i) => {
  b.onpointerenter = () => {
    if (!b.disabled) redraw(kit.s, i);
  };
  b.onpointerleave = () => redraw(kit.s);
  b.onclick = () => {
    const before = structuredClone(kit.s);
    if (!act(kit.s, i)) return;
    hist.push(before);
    sound(before.done === kit.s.done ? "cast" : "lock");
    kit.draw();
    if (!reduced)
      rings.forEach((el, j) => {
        if (before.at[j] === kit.s.at[j]) return;
        const plane = el.querySelector(".plane");
        const delta = i === 2 && j === before.turn ? -1 : i === 1 ? 2 : 1;
        const a = (before.at[j] * 360) / before.track,
          b = ((before.at[j] + delta) * 360) / kit.s.track;
        plane.animate(
          [
            { transform: "rotate(" + a + "deg) translateY(-" + (before.track === 8 ? 141 : 157) + "px)" },
            { transform: "rotate(" + b + "deg) translateY(-" + (kit.s.track === 8 ? 141 : 157) + "px)" },
          ],
          { duration: 270, easing: "ease-out" },
        );
      });
  };
});
$("#undo").onclick = () => {
  if (hist.length) {
    Object.assign(kit.s, hist.pop());
    sound("select");
    kit.draw();
  }
};
