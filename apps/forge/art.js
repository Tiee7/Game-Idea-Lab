import { fits } from "./game.js";
const ring = (count, draw) =>
  Array.from(
    { length: count },
    (_, i) => '<g transform="rotate(' + (i * 360) / count + ')">' + draw(i) + "</g>",
  ).join("");
const aqua = "#92ffed",
  warm = "#ffb058";
export function reactor(steps, max) {
  return (
    '<svg viewBox="-116 -116 232 232" fill="none" stroke="#6cafac" stroke-width=".75" aria-hidden="true">' +
    '<g class="orbit"><circle r="108"/><circle r="98"/><circle r="84"/>' +
    ring(120, (i) => '<path d="M0 108v-' + (i % 5 === 0 ? 10 : 4) + '"/>') +
    ring(
      8,
      () =>
        '<path d="M-28 -86L0 -101L28 -86L0 -53Z" opacity=".5"/><circle cy="-91" r="4" fill="#071d2b"/><path d="M-5 -83L0 -77L5 -83Z" fill="#5d949f"/>',
    ) +
    "</g>" +
    '<path d="M0 -91L79 45H-79Z M0 91L79 -45H-79Z" stroke="#51898e" fill="#0e2530"/>' +
    '<circle r="71" stroke="#2f535c" stroke-width="5"/>' +
    ring(
      max,
      (i) =>
        '<g transform="rotate(-90)"><circle r="71" stroke="' +
        (i < steps ? aqua : "#5f777a") +
        '" stroke-width="4" stroke-dasharray="' +
        ((2 * Math.PI * 71) / max - 5) +
        ' 500"/></g>',
    ) +
    '<circle r="62"/><circle r="54" stroke-dasharray="1 4"/>' +
    '<text fill="#e4fffa" stroke="none" text-anchor="middle" font-size="53" font-family="monospace" y="9">' +
    steps +
    '</text><text fill="' +
    aqua +
    '" stroke="none" text-anchor="middle" font-size="15" y="34">余步</text></svg>'
  );
}
export function pipes(board, i, lit) {
  const mask = board[i],
    out = [0, 1, 2, 3].filter((d) => mask & (1 << d));
  const path = (d) =>
    '<g transform="rotate(' +
    d * 90 +
    ')"><path stroke="#0a2228" stroke-width="14" d="M0 0V-50"/><path stroke="#57b5b7" stroke-width="1.1" d="M-7 0V-50M7 0V-50"/><path stroke="' +
    aqua +
    '" opacity="' +
    (lit ? 1 : 0.78) +
    '" class="' +
    (lit ? "flux glow" : "") +
    '" stroke-width="' +
    (lit ? 3 : 1.5) +
    '" d="M0 0V-50"/><path d="M-10 -28H10v5H-10Z M-9 -32H9" fill="#163947" stroke="#99d7da"/>' +
    (!fits(board, i, d)
      ? '<rect x="-9" y="-48" width="18" height="8" stroke="' +
        warm +
        '" fill="#673b24"/><circle cy="-44" r="3.3" stroke="none" fill="' +
        warm +
        '"/>'
      : '<path stroke="#74decf" d="M-6 -38L0 -43L6 -38"/>') +
    "</g>";
  return (
    '<svg viewBox="-50 -50 100 100" stroke="#5da1ad" stroke-width=".85" fill="none" aria-hidden="true">' +
    ring(4, () => '<path d="M-45 -35V-45H-35 M-37 -40H-43 M-40 -37V-43" opacity=".65"/>') +
    '<circle r="38" stroke-dasharray="1 4" opacity=".6"/><circle r="29" opacity=".42"/>' +
    ring(8, () => '<path d="M0 -18V-29" opacity=".5"/>') +
    out.map(path).join("") +
    '<circle r="19" fill="#0c2630"/>' +
    ring(12, () => '<path d="M0 -20V-16"/>') +
    '<circle r="13" fill="#153e49" stroke="' +
    aqua +
    '"/>' +
    '<path class="glow" d="M-8 0L0 -10L8 0L0 10Z" stroke="' +
    aqua +
    '" fill="' +
    (lit ? aqua : "#347676") +
    '"/><circle r="2" fill="#eafffa" stroke="none"/></svg>'
  );
}
