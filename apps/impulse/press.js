import { windowMs } from "./game.js";
const gold = "#ffc15b",
  cyan = "#67ede5",
  hot = "#ff5c52",
  cream = "#fff1ca",
  ink = "#120e1c",
  keys = "DFJK";
const tau = Math.PI * 2;
function label(c, x, y, t, col, size) {
  c.fillStyle = col;
  c.textAlign = "center";
  c.font = "900 " + size + "px monospace";
  c.fillText(t, x, y);
}
function shape(c, a, stroke, fill, w = 1) {
  c.beginPath();
  for (let i = 0; i < a.length; i += 2) c.lineTo(a[i], a[i + 1]);
  if (fill) {
    c.closePath();
    c.fillStyle = fill;
    c.fill();
  }
  c.strokeStyle = stroke;
  c.lineWidth = w;
  c.stroke();
}
function neon(c, x, y, r, col) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, col + "ad");
  g.addColorStop(0.4, col + "41");
  g.addColorStop(1, col + "00");
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}
function ring(c, x, y, r, col, w = 1, fill) {
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.strokeStyle = col;
  c.lineWidth = w;
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  c.stroke();
}
function machine(c, mir) {
  c.save();
  c.translate(mir ? 960 : 0, 0);
  if (mir) c.scale(-1, 1);
  const r = "#994545",
    bright = "#fb8155",
    metal = "#29182a";
  // Cast-iron gantry, vacuum lines, concentric flywheel and drive teeth.
  for (let i = 0; i < 4; i++) {
    let o = i * 10;
    shape(c, [8 + o, 0, 8 + o, 84 - o, 72 + o, 149 - o, 72 + o, 270], r, null, 6);
    shape(c, [8 + o, 0, 8 + o, 84 - o, 72 + o, 149 - o, 72 + o, 270], ink, null, 4);
  }
  shape(c, [42, 0, 220, 0, 220, 133, 192, 158, 164, 158, 149, 143, 149, 92, 70, 92, 42, 64], r, metal, 2);
  for (let i = 0; i < 12; i++) {
    let x = 61 + i * 12;
    shape(c, [x, 12, x + 7, 12, x - 2, 38, x - 9, 38], r, i % 4 === 1 ? bright : ink);
  }
  shape(c, [76, 53, 202, 53, 202, 106, 198, 110, 171, 110, 171, 81, 76, 81], r, ink, 2);
  for (let i = 0; i < 8; i++) ring(c, 86 + i * 14, 67, 3, i < 3 ? bright : r);
  shape(
    c,
    [0, 140, 104, 140, 139, 178, 221, 178, 221, 411, 167, 411, 146, 435, 0, 435],
    bright,
    "#211524",
    2,
  );
  shape(c, [0, 162, 96, 162, 132, 198, 215, 198], r);
  for (let i = 0; i < 18; i++) shape(c, [0, 177 + 13 * i, 42, 177 + 13 * i], r, null, 4);
  const x = 99,
    y = 293;
  ring(c, x, y, 103, r, 3, ink);
  ring(c, x, y, 95, bright, 1);
  ring(c, x, y, 77, r, 4);
  for (let i = 0; i < 72; i++) {
    c.save();
    c.translate(x, y);
    c.rotate((tau * i) / 72);
    shape(c, [0, 81, 0, i % 3 ? 86 : 93], i % 3 ? r : bright, null, i % 3 ? 2 : 4);
    if (i % 6 === 0) shape(c, [0, 39, 8, 40, 32, 59, 21, 65], r, metal);
    c.restore();
  }
  ring(c, x, y, 37, r, 4);
  ring(c, x, y, 29, bright, 2);
  for (let i = 0; i < 3; i++) {
    shape(c, [63 + i * 29, 435, 63 + i * 29, 483, 20 + i * 29, 526, 20 + i * 29, 600], r, null, 17);
    shape(c, [63 + i * 29, 435, 63 + i * 29, 483, 20 + i * 29, 526, 20 + i * 29, 600], ink, null, 13);
  }
  shape(c, [112, 600, 112, 521, 181, 451, 212, 451, 212, 600], r, metal, 2);
  for (let i = 0; i < 8; i++) shape(c, [130, 526 + i * 10, 196, 526 + i * 10], r, null, 3);
  neon(c, 224, 126, 172, hot);
  neon(c, x, y, 80, hot);
  c.restore();
}
export function base(c) {
  c.fillStyle = ink;
  c.fillRect(0, 0, 960, 600);
  for (let side = 0; side < 2; side++) machine(c, side);
  for (let i = 0; i < 4; i++) {
    const x = i * 126 + 236;
    c.fillStyle = i % 2 ? "#1d1c2c" : "#171826";
    c.fillRect(x, 72, 110, 495);
    for (let j = 0; j < 25; j++) shape(c, [x, 77 + j * 16, x + 110, 77 + j * 16], "#343144");
    for (let u of [x, x + 110]) shape(c, [u, 75, u, 559], "#995369", null, 2);
  }
  for (let i = 0; i < 4; i++) neon(c, 291 + i * 126, 446, 82, cyan);
  shape(c, [225, 446, 735, 446], cream, null, 4);
  shape(c, [225, 451, 735, 451], cream + "64", null, 1);
}
function note(c, x, y, col, heavy) {
  const g = c.createLinearGradient(0, y - 79, 0, y);
  g.addColorStop(0, col + "00");
  g.addColorStop(1, col + "aa");
  c.fillStyle = g;
  c.fillRect(x - 47, y - 79, 94, 79);
  shape(c, [x - 47, y - 21, x + 47, y - 21, x + 47, y - 8, x + 38, y, x - 38, y, x - 47, y - 8], col, ink, 2);
  c.fillStyle = col;
  c.fillRect(x - 41, y - 16, 82, 8);
  if (heavy) c.fillRect(x - 41, y - 28, 82, 5);
  shape(c, [x - 34, y + 1, x + 34, y + 1], cream, null, 4);
}
export function draw(c, s, t, motion) {
  c.clearRect(0, 0, 960, 600);
  const planning = s.phase === "plan",
    beat = s.time / s.period;
  const phase = motion ? 1 - (beat % 1) : 0.6;
  const preview = planning ? 3.18 : beat;
  for (const x of [99, 861]) {
    neon(c, x, 293, phase * 80 + 37, hot);
    ring(c, x, 293, 8 + phase * 8, cream, 3, hot);
  }
  for (let i = 0; i < 4; i++) {
    const x = 291 + 126 * i,
      lit = s.notes[s.index]?.lane === i && Math.abs(s.notes[s.index].at - s.time) <= windowMs(s);
    const strong = s.notes.find((n) => n.lane === i).strong;
    for (let j = 0; j < 4; j++) {
      let y = 13 + (3 - j) * 12;
      c.fillStyle = s.stacks[i] > j ? cyan : "#302938";
      c.fillRect(x - 49, y, 98, 9);
      if (s.stacks[i] > j) neon(c, x, y, 36, cyan);
    }
    const col = lit ? cream : strong ? gold : cyan;
    if (lit) {
      c.fillStyle = col + "37";
      c.fillRect(x - 54, 77, 108, 370);
    }
    shape(
      c,
      [x - 54, 468, x + 54, 468, x + 54, 554, x + 42, 566, x - 42, 566, x - 54, 554],
      col,
      lit ? col : "#251d2a",
      3,
    );
    label(c, x, 535, keys[i], lit ? ink : col, 50);
    if (strong) label(c, x, 595, "×2", gold, 26);
  }
  c.save();
  c.beginPath();
  c.rect(230, 72, 500, 391);
  c.clip();
  for (const n of s.notes) {
    if (n.grade) continue;
    const y = 446 + (preview - n.at / s.period) * 91;
    note(c, 291 + 126 * n.lane, y, n.strong ? gold : cyan, n.strong);
  }
  c.restore();
  const f = s.flash,
    life = f ? 1 - (s.time - f.time) / 430 : 0;
  if (life > 0) {
    const x = 291 + 126 * f.lane,
      col = f.grade === "miss" ? hot : f.grade === "perfect" ? cream : cyan;
    c.save();
    c.globalAlpha = life;
    neon(c, x, 446, 114, col);
    if (motion)
      for (let j = 0; j < 19; j++) {
        const a = j * 7.3,
          d = (1 - life) * (58 + j * 6);
        shape(
          c,
          [
            x + d * Math.cos(a),
            446 + d * Math.sin(a),
            x + (d + 12) * Math.cos(a),
            446 + (d + 12) * Math.sin(a),
          ],
          col,
          null,
          2,
        );
      }
    label(
      c,
      480,
      355 - (1 - life) * 20,
      { perfect: "精准弹反", miss: "漏接", hit: "反击", block: "护盾吸收" }[f.grade],
      col,
      39,
    );
    c.restore();
  }
  if (!planning && beat < 3.2) {
    const k = Math.floor(beat);
    label(c, 480, 337, String(4 - k), cream, 82);
  }
  if (s.shield) {
    c.strokeStyle = cyan;
    c.lineWidth = 5;
    c.strokeRect(223, 5, 514, 584);
  }
}
