import { glyphs, tools, moves, pursuit, beam, editable } from "./game.js";
const { sin, cos, PI } = Math,
  tau = 2 * PI;
const W = 1200,
  H = 774,
  cx = 600,
  cy = 387,
  side = 670,
  x0 = cx - side / 2,
  y0 = cy - side / 2;
const gold = "#e6c579",
  ivory = "#ecf4d4",
  ice = "#7bf7dc",
  red = "#ff766d";
const line = (x, y, a, b, color, width = 1) =>
  '<path d="M' +
  x +
  " " +
  y +
  "L" +
  a +
  " " +
  b +
  '" fill="none" stroke="' +
  color +
  '" stroke-width="' +
  width +
  '"/>';
function group(x, y, body, scale = 1, angle = 0, col = ivory) {
  return (
    '<g transform="translate(' +
    x +
    " " +
    y +
    ") rotate(" +
    angle +
    ") scale(" +
    scale +
    ')" color="' +
    col +
    '">' +
    body +
    "</g>"
  );
}
function circle(r, color, width = 1, fill = "none") {
  return '<circle r="' + r + '" stroke="' + color + '" stroke-width="' + width + '" fill="' + fill + '"/>';
}
function text(x, y, t, size, color, style = "") {
  return (
    '<text x="' +
    x +
    '" y="' +
    y +
    '" text-anchor="middle" fill="' +
    color +
    '" font-size="' +
    size +
    '" ' +
    style +
    ">" +
    t +
    "</text>"
  );
}
function times(n, fn) {
  return Array.from({ length: n }, (_, i) => fn(i)).join("");
}
const icons = {
  stag: `<g stroke="currentColor" stroke-width="1.52" stroke-linejoin="round" fill="#351c25">
     <path d="M-14 -13L-7 -18 0 -16 7 -18 14 -13 12 2 6 10 4 22 0 25 -4 22 -6 10 -12 2Z"/>
     <path d="M-12 -9L-26 -16 -24 -5 -14 -2ZM12 -9L26 -16 24 -5 14 -2Z"/>
     <path d="M-7 -17L0 -4 7 -17M-14 -13L0 -4 14 -13M-12 2L0 -4 12 2M-6 10L0 -4 6 10M-4 22L0 18 4 22M0 -4V18" fill="none"/>
     <path d="M-10 1L-4 5 -9 4ZM10 1L4 5 9 4Z" fill="currentColor"/>
     ${[-1, 1].map((q) => '<g transform="scale(' + q + ' 1)" fill="none"><path d="M9 -14L17 -20 25 -21 35 -31 37 -42 34 -32 24 -25 17 -24 12 -31 14 -23 9 -19Z"/><path d="M25 -25L25 -36 22 -44 22 -35 19 -28 19 -24M31 -30L30 -40 32 -47M12 -31L9 -39M35 -31L42 -34 47 -42M25 -21L36 -21 44 -26" stroke-width="1.4"/></g>').join("")}
   </g>`,
  cart: `<g stroke="currentColor" stroke-width="2.1" fill="#102c2b" stroke-linejoin="round">
    <path d="M0 -32L19 17 0 10 -19 17Z"/><path d="M0 -21V10M-10 1L0 10 10 1"/>
    <path d="M-19 -7H-13V19H-19ZM19 -7H13V19H19ZM-9 12V24H9V12L0 10Z"/>
    <circle r="5" fill="currentColor"/><path d="M-6 29V34M0 28V38M6 29V34"/>
   </g>`,
  tree: `<g stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" fill="#0b302b">
   <path d="M0 -32L-13 -22 -25 -17 -30 -5 -17 9 -8 12 0 5 8 12 17 9 30 -5 25 -17 13 -22Z"/>
   <path d="M0 -32V29M-19 28L0 14 19 28M-8 31L0 22 8 31M-30 -5L-15 -12 -8 -1 0 5 8 -1 15 -12 30 -5M-13 -22L-8 -1 -17 9M13 -22L8 -1 17 9M-15 -12L0 -23 15 -12M-30 -5L-8 -1M30 -5L8 -1" fill="none"/></g>`,
  wall: `<path d="M-26 14L-22 -11 -8 -22 12 -19 25 -3 22 18 -7 22ZM-22 -11L-8 4 12 -19M-26 14L-8 4 22 18M-7 22L-8 4 25 -3" fill="#102321" stroke="currentColor" stroke-width="1.9"/>`,
  leaf: '<path d="M-16 20Q-27 -19 17 -22Q27 14 -16 20ZM-21 25L14 -18M-8 9L-11 -6M0 -1L12 -3" stroke="currentColor" stroke-width="2" fill="none"/>',
  moon: '<path d="M11 -23C-22 -26 -32 15 0 23Q15 26 22 13C-7 17 -12 -14 11 -23Z" fill="none" stroke="currentColor" stroke-width="2"/>',
  star: '<path d="M0 -27L6 -6 24 0 6 6 0 27 -6 6 -24 0 -6 -6ZM0 -27V27M-24 0H24" stroke="currentColor" stroke-width="1.8" fill="none"/>',
};
const signs = [icons.leaf, icons.moon, icons.star];
function rose(radius, col) {
  return (
    circle(radius, col) +
    circle(radius - 6, col, 0.74) +
    circle(radius - 23, col, 0.6) +
    times(60, (i) => {
      const a = (i * tau) / 60,
        t = i % 5 ? radius - 13 : radius - 28;
      return line(
        sin(a) * (radius - 6),
        cos(a) * (radius - 6),
        sin(a) * t,
        cos(a) * t,
        col,
        i % 5 ? 0.75 : 1.5,
      );
    })
  );
}
function flora(x, y, s, angle, seed) {
  let content = "";
  for (let j = 0; j < 18; j++) {
    const a = j * 19.7 + seed * 11,
      d = 27 + j * 2.18;
    content += group(
      sin(a) * d * 0.67,
      cos(a) * d * 0.56,
      '<path d="M0 0Q-14 -11 2 -28Q11 -14 0 0ZM0 -2L2 -28M-1 -9L-5 -15M1 -13L6 -18" stroke="#82af83" fill="#0a2825" stroke-width=".74"/>',
      0.64 + (j % 4) * 0.16,
      (a * 180) / PI,
    );
  }
  return group(x, y, content, s, angle);
}
function background() {
  const a = [];
  a.push(
    '<defs><radialGradient id="paper"><stop stop-color="#123b35"/><stop offset="1" stop-color="#051c1e"/></radialGradient><pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><path d="M0 0V8" stroke="#94c2ab" stroke-width=".6" opacity=".36"/></pattern></defs>',
  );
  a.push('<rect width="1200" height="774" fill="url(#paper)"/>');
  let seed = 168;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  a.push(
    '<g opacity=".53">' +
      times(820, (i) => group(rand() * W, rand() * H, circle(rand() ** 4 * 1.21 + 0.31, "#ccdd9d", 0.66))) +
      "</g>",
  );
  for (const flip of [false, true]) {
    let forest = "";
    for (let i = 0; i < 8; i++)
      forest += flora(23 + i * 30, 724 + sin(i) * 14, 0.94 + rand() * 0.43, i * 17, i);
    for (let i = 0; i < 6; i++)
      forest += flora(18 + i * 31, 38 + sin(i) * 17, 0.79 + rand() * 0.44, i * 14, i + 3);
    for (let j = 0; j < 14; j++) {
      const d = 8 + 3 * j;
      forest +=
        '<path d="M0 ' +
        (224 + d) +
        "Q103 " +
        (72 + d) +
        " 236 " +
        (228 + d) +
        "M0 " +
        (541 + d) +
        "Q103 " +
        (471 - d) +
        " 236 " +
        (544 + d) +
        '" fill="none" stroke="#487969" opacity=".55"/>';
    }
    a.push('<g transform="' + (flip ? "translate(1200 0) scale(-1 1)" : "") + '">' + forest + "</g>");
  }
  for (const inset of [14, 23])
    a.push(
      '<rect x="' +
        inset +
        '" y="' +
        inset +
        '" width="' +
        (1200 - 2 * inset) +
        '" height="' +
        (774 - 2 * inset) +
        '" fill="none" stroke="#bda265" stroke-width="1"/>',
    );
  a.push(group(137, 290, rose(102, gold) + group(0, 0, icons.tree, 2.1, 0, ivory)));
  a.push(group(1063, 290, rose(102, red) + group(0, 16, icons.stag, 1.68, 0, red)));
  a.push(text(137, 144, "守 护 树", 23, ivory), text(1063, 144, "逐 星 鹿", 23, red));
  a.push(text(137, 447, "印 记", 18, gold), text(1063, 447, "追 击", 18, red));
  a.push(
    '<rect x="251" y="38" width="698" height="698" fill="#091e20" stroke="#ebcb81" stroke-width="2"/>',
  );
  a.push('<rect x="258" y="45" width="684" height="684" fill="url(#hatch)" stroke="#836d43"/>');
  return a.join("");
}
function mirror(t) {
  return (
    '<g transform="scale(' +
    (t === 1 ? 1 : -1) +
    ' 1)" stroke="currentColor" fill="none" stroke-width="2"><path d="M-21 -25L25 21 21 25 -25 -21ZM-1 -16L17 2M-15 1L1 17"/><circle cx="-22" cy="-22" r="4"/><circle cx="22" cy="22" r="4"/></g>'
  );
}
const underlay = background();
export function draw(svg, s) {
  const n = s.n,
    d = side / n,
    legal = moves(s),
    road = pursuit(s),
    ray = beam(s);
  const x = (i) => x0 + ((i % n) + 0.5) * d,
    y = (i) => y0 + (Math.floor(i / n) + 0.5) * d;
  if (!svg.childElementCount) svg.innerHTML = underlay + '<g id="field-ink"></g>';
  const art = [];
  art.push(text(1063, 491, s.steps % 2 ? "下步前进" : "两步后前进", 20, ivory));
  art.push(text(1063, 547, "已行 " + s.steps + " 步", 21, gold));
  art.push(text(137, 550, "芽 · 月 · 星", 19, ivory));
  signs.forEach((mark, i) =>
    art.push(
      group(
        80 + i * 57,
        491,
        circle(37, "currentColor", 1.65) + mark,
        0.65,
        0,
        s.charge > i ? ice : s.charge === i ? gold : "#588578",
      ),
    ),
  );
  function cell(i) {
    const col = legal.includes(i) ? "#1b5751" : i % 2 ? "#0d302e" : "#103532";
    return (
      '<rect x="' +
      (x(i) - d / 2) +
      '" y="' +
      (y(i) - d / 2) +
      '" width="' +
      d +
      '" height="' +
      d +
      '" fill="' +
      col +
      '" stroke="#557c67" stroke-width="1.1"/>'
    );
  }
  for (let i = 0; i < n * n; i++) art.push(cell(i));
  for (let i = 1; i < n; i++)
    for (let j = 1; j < n; j++)
      art.push(
        group(x0 + i * d, y0 + j * d, '<path d="M-5 0H5M0 -5V5" stroke="#d7c58a" stroke-width="1.2"/>'),
      );
  const spline = (ids, color, width, dash) =>
    '<polyline points="' +
    ids.map((k) => x(k) + "," + y(k)).join(" ") +
    '" stroke="' +
    color +
    '" stroke-width="' +
    width +
    '" stroke-dasharray="' +
    dash +
    '" stroke-linejoin="round" fill="none"/>';
  art.push(group(-d * 0.07, 0, spline(road, red, 2.9, "8 8")));
  if (road.length > 1) art.push(group(x(road[1]), y(road[1]), circle(d * 0.29, red, 1.4)));
  art.push(
    spline(ray.cells, ray.hit ? ice : "#71c2c1", ray.hit ? 5 : 2.8, s.phase === "won" ? "none" : "3 6"),
  );
  for (const [cell, t] of Object.entries(s.tiles)) {
    art.push(
      group(
        x(+cell),
        y(+cell),
        t === 0 ? icons.wall : mirror(t),
        d / 74,
        0,
        t === 0 ? "#809b83" : t === 1 ? "#a7d0e7" : "#e9af76",
      ),
    );
  }
  s.marks.forEach((id, j) => {
    if (id !== s.unit && id !== s.foe) {
      art.push(
        group(
          x(id),
          y(id),
          circle(34, "currentColor", 1.39) + signs[j],
          d / 87,
          0,
          j === s.charge ? gold : j < s.charge ? "#43695c" : "#96b895",
        ),
      );
    }
  });
  for (const id of legal) art.push(group(x(id), y(id), circle(0.42 * d, ice, 1.62)));
  art.push(group(x(s.core), y(s.core), icons.tree, d / 80, 0, ivory));
  art.push(group(x(s.foe), y(s.foe) + d * 0.09, icons.stag, d / 95, 0, red));
  art.push(group(x(s.unit), y(s.unit), icons.cart, d / 85, s.heading * 90, ice));
  if (s.phase === "won") art.push(group(x(s.foe), y(s.foe), circle(0.46 * d, gold, 4)));
  svg.lastElementChild.innerHTML = art.join("");
  return Array.from({ length: n * n }, (_, i) => ({
    label:
      "第 " +
      (1 + Math.floor(i / n)) +
      " 行 " +
      (1 + (i % n)) +
      " 列 " +
      (i in s.tiles
        ? tools[s.tiles[i]]
        : s.marks.includes(i)
          ? glyphs[s.marks.indexOf(i)] + "印"
          : i === s.foe
            ? "星鹿"
            : i === s.unit
              ? "战车"
              : i === s.core
                ? "守护树"
                : "空地"),
    x: (x(i) - d / 2) / W,
    y: (y(i) - d / 2) / H,
    w: d / W,
    h: d / H,
    allowed: s.phase === "edit" ? editable(s, i) : legal.includes(i),
  }));
}
