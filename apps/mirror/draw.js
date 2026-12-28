import { cells, visible, path } from "./game.js";
const light = "#fef0e3",
  dim = "#9d695d",
  scarlet = "#ff6b54";
const pos = (i) => [50 + (i % 5) * 100, 50 + ((i / 5) | 0) * 100];
export function links(s, clear) {
  const { route } = path(s.mask);
  let frame = "";
  for (const i of cells) {
    const [x, y] = pos(i);
    for (const j of [i + 1, i + 5]) {
      if (j >= 25 || Math.abs((i % 5) - (j % 5)) > 1) continue;
      const [a, b] = pos(j);
      const lit = (clear || (visible(s, i) && visible(s, j))) && s.mask & (1 << i) && s.mask & (1 << j);
      const active = lit && route.includes(i);
      frame +=
        '<path d="M' +
        x +
        " " +
        y +
        "L" +
        a +
        " " +
        b +
        '" stroke="' +
        (active ? scarlet : lit ? light : dim) +
        '" opacity="' +
        (lit ? 1 : 0.64) +
        '" stroke-width="' +
        (active ? 6 : lit ? 3 : 1.5) +
        '" ' +
        (lit ? "" : 'stroke-dasharray="3 6"') +
        "/>";
    }
  }
  return frame;
}
export function glyph({ hidden, lit, lock, shot, highlight, door, target }) {
  let svg = '<svg aria-hidden="true" viewBox="-50 -50 100 100" stroke="none" fill="none">';
  const c = highlight ? scarlet : light;
  if (door) {
    svg +=
      '<path d="M-24 25V-22L0 -35L24 -22V25H-24M-14 24V-14L0 -22L14 -14V24" stroke="' +
      scarlet +
      '" stroke-width="3" fill="#180707"/>';
  }
  if (shot) {
    svg +=
      '<path d="M-15 -31H-31V-15M15 -31H31V-15M31 15V31H15M-31 15V31H-15" stroke="' +
      c +
      '" stroke-width="3"/>';
  }
  if (lock) {
    svg +=
      '<path d="M-21 -21L21 21M-21 21L21 -21M0 -31L31 0L0 31L-31 0Z" stroke="' +
      scarlet +
      '" stroke-width="3"/>';
  }
  if (hidden)
    svg +=
      '<circle r="20" fill="#191111" stroke="' +
      dim +
      '" stroke-dasharray="2 4" stroke-width="2"/><text text-anchor="middle" y="10" font-size="33" fill="#c08b78">?</text>';
  else {
    svg += '<circle r="14" stroke="' + (lit ? c : dim) + '" stroke-width="2" fill="#0c0909"/>';
    if (lit) svg += '<path d="M0 -12L9 0L0 12L-9 0Z" fill="' + light + '"/>';
  }
  if (highlight)
    svg += '<circle r="37" stroke="' + scarlet + '" stroke-width="2" stroke-dasharray="2 5"/>';
  if (target)
    svg +=
      '<circle r="40" stroke="' +
      scarlet +
      '" stroke-width="2.5"/><path d="M0 -46V-19M0 46V19M-46 0H-19M46 0H19" stroke="' +
      scarlet +
      '" stroke-width="3"/>';
  return svg + "</svg>";
}
