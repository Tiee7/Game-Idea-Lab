import { grid, nodePoint } from "./game.js";

export const WIDTH = 960;
export const HEIGHT = 600;
export function nodeXY(n) {
  const [x, y] = nodePoint(n);
  return { x: 101 + x * 94.7, y: 93 + y * 71.4 };
}

const C = {
  night: 0x08141b, deep: 0x0b2026, water: 0x0b2b32, haze: 0x264b4d,
  metal: 0x36565a, steel: 0x718b86, light: 0xc2d4c6, mint: 0x80efd9,
  blue: 0x57d9d0, orange: 0xff9858, gold: 0xffd886, black: 0x051015,
};
const poly = (g, pts, color, alpha = 1) => {
  g.fillStyle(color, alpha).beginPath().moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath().fillPath();
};
const line = (g, a, b, color, width = 2, alpha = 1) => g.lineStyle(width, color, alpha).lineBetween(a.x, a.y, b.x, b.y);
function dash(g, a, b, color, width = 2, alpha = .8, step = 13) {
  const dx = b.x - a.x, dy = b.y - a.y, length = Math.hypot(dx, dy), ux = dx / length, uy = dy / length;
  g.lineStyle(width, color, alpha);
  for (let at = 0; at < length; at += step * 1.7) {
    const end = Math.min(length, at + step);
    g.lineBetween(a.x + ux * at, a.y + uy * at, a.x + ux * end, a.y + uy * end);
  }
}
function bridge(g, a, b, color, active = false, alpha = 1) {
  const dx = b.x - a.x, dy = b.y - a.y, length = Math.hypot(dx, dy), ux = -dy / length, uy = dx / length;
  const pa = { x: a.x + dx * .21, y: a.y + dy * .21 }, pb = { x: b.x - dx * .21, y: b.y - dy * .21 };
  line(g, pa, pb, C.black, active ? 11 : 8, alpha);
  line(g, { x: pa.x, y: pa.y - 4 }, { x: pb.x, y: pb.y - 4 }, color, active ? 5 : 3, alpha);
  for (let t = .12; t < .95; t += .12) {
    const x = pa.x + (pb.x - pa.x) * t, y = pa.y + (pb.y - pa.y) * t;
    g.fillStyle(active ? C.gold : C.steel, alpha).fillCircle(x + ux * 5, y + uy * 5, active ? 2 : 1.5);
  }
  // a cable below the deck gives each span a little weight
  g.lineStyle(1, color, alpha * .55).beginPath().moveTo(pa.x, pa.y + 5).lineTo((pa.x + pb.x) / 2, (pa.y + pb.y) / 2 + 14).lineTo(pb.x, pb.y + 5).strokePath();
}
function island(g, p, variant, emphasis = false) {
  const w = 43 + (variant % 3) * 3, h = 16 + (variant % 2) * 2;
  const points = [[p.x - w, p.y - h / 2], [p.x - w * .72, p.y - h], [p.x + w * .81, p.y - h], [p.x + w, p.y - 2], [p.x + w * .73, p.y + h], [p.x - w * .8, p.y + h * .86]];
  poly(g, points.map(([x, y]) => [x, y + 13]), C.black, .9);
  poly(g, [[p.x - w, p.y - h / 2], [p.x - w * .72, p.y - h], [p.x + w * .81, p.y - h], [p.x + w, p.y - 2], [p.x + w * .73, p.y + h], [p.x - w * .8, p.y + h * .86]], variant % 2 ? 0x233d40 : 0x294346, .98);
  poly(g, [[p.x - w * .8, p.y + h * .86], [p.x + w * .73, p.y + h], [p.x + w * .57, p.y + h + 12], [p.x - w * .67, p.y + h + 8]], 0x112328, 1);
  line(g, { x: p.x - w * .68, y: p.y - h }, { x: p.x + w * .76, y: p.y - h }, emphasis ? C.gold : C.steel, emphasis ? 2.5 : 1.7, .95);
  for (const f of [-.56, -.22, .17, .55]) {
    const rx = p.x + w * f;
    g.fillStyle(emphasis ? C.gold : 0xa4b9a7, .7).fillCircle(rx, p.y + 2, 1.5);
  }
  // bolted cheek braces and copper conduits
  g.lineStyle(1.5, 0x71847b, .7).lineBetween(p.x - w * .5, p.y + h, p.x - w * .38, p.y + h + 10).lineBetween(p.x + w * .43, p.y + h, p.x + w * .31, p.y + h + 10);
  g.lineStyle(1.4, 0xbd7b48, .68).lineBetween(p.x - w * .47, p.y + h + 7, p.x - w * .38, p.y + h + 13);
}
function person(g, p, tint, scale, lift = 0, kind = "player") {
  const y = p.y - 7 - lift;
  g.fillStyle(0x020609, .42).fillEllipse(p.x, p.y + 12, 34 * scale, 8 * scale);
  // boots, coat, shoulders
  g.fillStyle(0x071219, 1).fillRoundedRect(p.x - 9 * scale, y + 19 * scale, 8 * scale, 8 * scale, 2);
  g.fillStyle(0x071219, 1).fillRoundedRect(p.x + 1 * scale, y + 19 * scale, 8 * scale, 8 * scale, 2);
  g.fillStyle(tint, 1).fillRoundedRect(p.x - 11 * scale, y + 3 * scale, 22 * scale, 20 * scale, 4);
  g.fillStyle(kind === "player" ? 0xe5d7b0 : 0xe5b087, 1).fillCircle(p.x, y, 10 * scale);
  g.fillStyle(0x172327, 1).fillEllipse(p.x + 1 * scale, y + 1 * scale, 15 * scale, 10 * scale);
  g.fillStyle(kind === "player" ? C.gold : C.orange, 1).fillRoundedRect(p.x - 10 * scale, y - 5 * scale, 20 * scale, 5 * scale, 2);
  g.fillStyle(C.light, .9).fillCircle(p.x + 3 * scale, y + 1 * scale, 1 * scale);
  if (kind === "player") {
    g.lineStyle(2 * scale, 0xd8b86d, .9).lineBetween(p.x + 10 * scale, y + 7 * scale, p.x + 17 * scale, y + 14 * scale);
    g.fillStyle(0x9ff9e4, .72).fillCircle(p.x - 8 * scale, y + 10 * scale, 2.2 * scale);
  } else {
    g.lineStyle(2 * scale, 0xd0a27b, .9).lineBetween(p.x - 10 * scale, y + 10 * scale, p.x - 17 * scale, y + 14 * scale);
    g.fillStyle(0xff6b47, .8).fillCircle(p.x + 8 * scale, y + 10 * scale, 2.2 * scale);
  }
}
function background(g, clock, chapter) {
  g.fillStyle(C.night, 1).fillRect(0, 0, WIDTH, HEIGHT);
  g.fillStyle(0x153238, .65).fillEllipse(465, 253, 870, 380);
  g.fillStyle(0x245050, .2).fillEllipse(530, 260, 630, 245);
  // distant foundry stacks
  for (let i = 0; i < 10; i++) {
    const x = i * 118 - 22, ht = 86 + ((i * 29 + chapter * 17) % 75);
    g.fillStyle(i % 2 ? 0x142a2f : 0x1a3437, .65).fillRoundedRect(x, 422 - ht, 38, ht, 3);
    g.fillStyle(0x49615c, .55).fillRoundedRect(x - 5, 420 - ht, 48, 6, 2);
    g.fillStyle(0x9b6142, .5).fillRect(x + 7, 430 - ht, 5, ht - 25);
    for (let y = 451 - ht; y < 414; y += 21) g.lineStyle(1, 0x78908a, .22).lineBetween(x + 3, y, x + 35, y);
  }
  // broad furnace eye behind the central isle
  const pulse = .45 + (Math.sin(clock * 1.8) + 1) * .07;
  g.fillStyle(0x602f1c, .38).fillEllipse(511, 321, 270, 148);
  g.fillStyle(0xc16a33, pulse).fillEllipse(511, 322, 146, 58);
  g.fillStyle(0xffbf68, .77).fillEllipse(511, 322, 91, 26);
  g.lineStyle(2, 0xa46b42, .34).strokeEllipse(511, 322, 230, 119);
  // vapor and distant sparks
  for (let i = 0; i < 12; i++) {
    const x = (i * 89 + 55) % 940, y = 90 + ((i * 47) % 250);
    const flicker = .32 + ((Math.sin(clock * 2 + i * 2) + 1) * .18);
    g.fillStyle(i % 3 ? 0xffc77a : 0x8af1db, flicker).fillCircle(x, y, i % 4 === 0 ? 2 : 1);
  }
  // the lower basin keeps the islands visually suspended
  poly(g, [[0, 505], [170, 475], [340, 512], [535, 480], [736, 508], [960, 469], [960, 600], [0, 600]], C.water, .92);
  g.lineStyle(1, 0x64b7a9, .32).beginPath().moveTo(0, 514).lineTo(185, 484).lineTo(349, 520).lineTo(540, 491).lineTo(735, 520).lineTo(960, 483).strokePath();
  for (let i = 0; i < 8; i++) {
    const yy = 534 + i * 9, xx = (i * 113 + Math.sin(clock * .4 + i) * 18) % 920;
    g.lineStyle(1, i % 2 ? 0x2d7a77 : 0xc0794c, .12).lineBetween(xx, yy, xx + 43 + (i % 3) * 13, yy - 2);
  }
}

export function paint(g, s, options = {}) {
  g.clear();
  const time = options.time || 0, preview = options.preview || [];
  background(g, time, s.chapter);
  // Fine drafting grid under the real platforms
  g.lineStyle(1, 0xa5d4ca, .055);
  for (let x = 55; x <= 906; x += 47) g.lineBetween(x, 74, x, 554);
  for (let y = 78; y <= 550; y += 36) g.lineBetween(45, y, 918, y);
  const xy = nodeXY;
  // the opponent's route is always visible; already-built spans gain weight
  for (let i = 0; i < s.rival.route.length - 1; i++) {
    const a = xy(s.rival.route[i]), b = xy(s.rival.route[i + 1]);
    if (i < s.rival.builtEdges) bridge(g, a, b, C.orange, true, .8);
    else dash(g, a, b, C.orange, 2.2, .55);
  }
  for (let i = 0; i < s.playerNodes.length - 1; i++) bridge(g, xy(s.playerNodes[i]), xy(s.playerNodes[i + 1]), C.blue, true, .98);
  if (preview.length >= 2) {
    bridge(g, xy(preview[0]), xy(preview[1]), C.gold, true, .9);
    if (preview.length >= 3) bridge(g, xy(preview[1]), xy(preview[2]), C.gold, true, .9);
  }
  // island blocks sit above the route decks
  for (let n = 0; n < grid.width * grid.height; n++) {
    const p = xy(n), isStart = n === s.start, isCore = n === s.core, onBlue = s.playerNodes.includes(n);
    island(g, p, n * 7 + Math.floor(n / grid.width), isCore);
    if (options.hot?.has(n)) {
      g.lineStyle(options.selected === n ? 3 : 1.5, options.selected === n ? C.gold : C.mint, options.selected === n ? .9 : .63).strokeCircle(p.x, p.y - 6, options.selected === n ? 29 : 22);
      if (options.selected === n) g.fillStyle(C.gold, .9).fillCircle(p.x, p.y - 34, 3);
    }
    if (isStart) {
      g.lineStyle(1, C.blue, .68).strokeCircle(p.x, p.y - 8, 24);
      g.fillStyle(C.blue, .75).fillCircle(p.x - 25, p.y - 25, 3);
    }
    if (isCore) {
      g.lineStyle(2.5, C.gold, .83).strokeCircle(p.x, p.y - 7, 25);
      g.lineStyle(1, C.gold, .45).strokeCircle(p.x, p.y - 7, 33);
      poly(g, [[p.x, p.y - 17], [p.x + 8, p.y - 7], [p.x, p.y + 2], [p.x - 8, p.y - 7]], C.gold, .98);
      g.fillStyle(0x251b0c, 1).fillCircle(p.x, p.y - 7, 3);
      if (s.coreProtected) {
        g.lineStyle(3, C.gold, .9).strokeCircle(p.x, p.y - 7, 39);
        g.lineStyle(2, C.gold, .75).beginPath().moveTo(p.x - 28, p.y + 9).lineTo(p.x, p.y + 18).lineTo(p.x + 28, p.y + 9).strokePath();
      }
    }
    if (onBlue && !isCore && n !== s.start) g.fillStyle(C.blue, .65).fillCircle(p.x, p.y - 18, 2.4);
  }
  // route labels are painted as small physical marker plates
  const start = xy(s.start), core = xy(s.core);
  g.fillStyle(0x10282d, .96).fillRoundedRect(start.x - 19, start.y - 52, 38, 17, 3);
  g.lineStyle(1, C.blue, .6).strokeRoundedRect(start.x - 19, start.y - 52, 38, 17, 3);
  g.fillStyle(C.mint, 1).fillCircle(start.x - 10, start.y - 44, 2);
  g.fillStyle(C.light, .9).fillRect(start.x - 4, start.y - 45, 16, 2);
  g.fillStyle(0x241b0c, .98).fillRoundedRect(core.x - 22, core.y - 55, 44, 18, 3);
  g.lineStyle(1, C.gold, .8).strokeRoundedRect(core.x - 22, core.y - 55, 44, 18, 3);
  g.fillStyle(C.gold, 1).fillCircle(core.x - 12, core.y - 46, 2.5);
  g.fillStyle(C.light, .9).fillRect(core.x - 6, core.y - 47, 17, 2);
  const rivalNode = s.rival.route[s.rival.progress];
  let playerPos = xy(s.player), lift = 0, rivalPos = xy(rivalNode);
  if (options.motion && time - options.motion.at < options.motion.duration) {
    const q = Math.max(0, (time - options.motion.at) / options.motion.duration);
    const a = xy(options.motion.from), b = xy(options.motion.to);
    playerPos = { x: a.x + (b.x - a.x) * q, y: a.y + (b.y - a.y) * q };
    lift = Math.sin(Math.PI * q) * 40;
  }
  if (options.rivalMotion && time - options.rivalMotion.at < options.rivalMotion.duration) {
    const q = Math.max(0, (time - options.rivalMotion.at) / options.rivalMotion.duration);
    const a = xy(options.rivalMotion.from), b = xy(options.rivalMotion.to);
    rivalPos = { x: a.x + (b.x - a.x) * q, y: a.y + (b.y - a.y) * q - Math.sin(Math.PI * q) * 22 };
  }
  person(g, rivalPos, 0x924d32, 1.12, 0, "rival");
  person(g, playerPos, 0x176b6d, 1.18, lift, "player");
  // corner instruments
  g.fillStyle(0x071419, .85).fillRoundedRect(20, 20, 178, 33, 4);
  g.lineStyle(1, 0x6b8880, .42).strokeRoundedRect(20, 20, 178, 33, 4);
  g.fillStyle(C.mint, .9).fillCircle(36, 36, 3);
  g.fillStyle(0xb8c9bf, .82).fillRect(47, 31, 121, 2);
  g.fillStyle(0x9bb4aa, .52).fillRect(47, 38, 86, 2);
  g.fillStyle(0x10191c, .92).fillRoundedRect(774, 20, 164, 33, 4);
  g.lineStyle(1, C.orange, .46).strokeRoundedRect(774, 20, 164, 33, 4);
  g.fillStyle(C.orange, .96).fillCircle(790, 36, 3);
  g.fillStyle(0xc9b29a, .76).fillRect(801, 31, 118, 2);
  g.fillStyle(0xc9b29a, .4).fillRect(801, 38, 64, 2);
}
