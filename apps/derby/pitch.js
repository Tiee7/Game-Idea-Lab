import { possible, lane, labels } from "./game.js";
const chalk = "#f1efe3",
  gray = "#393c3a",
  black = "#181b19",
  rust = "#ffbb79";
const x = (n) => 85 + 131 * n,
  y = (n) => 96 + 120 * n;
function rect(c, x, y, w, h) {
  c.strokeStyle = chalk;
  c.lineWidth = 2;
  c.strokeRect(x, y, w, h);
}
function ring(c, x, y, r, color, w = 2, fill) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.strokeStyle = color;
  c.lineWidth = w;
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  c.stroke();
}
function seg(c, x, y, a, b, color = chalk, w = 2) {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(a, b);
  c.strokeStyle = color;
  c.lineWidth = w;
  c.stroke();
}
function type(c, t, x, y, color = chalk, size = 22) {
  c.fillStyle = color;
  c.font = "800 " + size + "px sans-serif";
  c.textAlign = "center";
  c.fillText(t, x, y);
}
export function mark(c) {
  c.fillStyle = "#202523";
  c.fillRect(0, 0, 960, 432);
  for (let n = 0; n < 12; n++) {
    c.fillStyle = n % 2 ? "#424744" : "#393e3b";
    c.fillRect(44 + 72 * n, 24, 72, 384);
  }
  for (let j = 0; j < 6700; j++) {
    c.fillStyle = j % 3 ? "#00000022" : "#ffffff22";
    c.fillRect((j * 151) % 960, (j * j * 619) % 433, 2, 1);
  }
  rect(c, 44, 24, 864, 384);
  seg(c, 476, 24, 476, 408);
  ring(c, 476, 216, 64, chalk);
  for (const d of [1, -1]) {
    const x = d === 1 ? 44 : 908;
    rect(c, x, 80, 121 * d, 272);
    rect(c, x, 154, 54 * d, 124);
    rect(c, x, 173, -25 * d, 86);
    for (let j = 0; j < 9; j++) seg(c, x, 181 + j * 9, x - 25 * d, 181 + j * 9, gray, 1);
    ring(c, x + d * 84, 216, 2, chalk, 3);
  }
  for (let i = 0; i < 3; i++) type(c, labels[i], 20, y(i) + 9, sketch, 22);
}
const sketch = "#efe8d8";
function athlete(c, x, y, reverse, num) {
  c.save();
  c.translate(x, y);
  c.rotate(reverse ? Math.PI : 0);
  const kit = reverse ? black : chalk,
    trim = reverse ? chalk : black;
  c.fillStyle = "#0c111199";
  c.beginPath();
  c.ellipse(-6, 7, 22, 16, -0.38, 0, Math.PI * 2);
  c.fill();
  seg(c, 7, 6, -6, 16, trim, 8);
  seg(c, -6, -8, -16, -12, trim, 8);
  seg(c, -4, -18, 6, -23, kit, 7);
  seg(c, -4, 16, -13, 20, kit, 7);
  c.fillStyle = kit;
  c.beginPath();
  c.roundRect(-13, -16, 25, 32, 8);
  c.fill();
  seg(c, -9, -11, 7, -11, trim, 2);
  seg(c, -9, 11, 7, 11, trim, 2);
  ring(c, 7, 0, 8, "#d2b49b", 2, "#292523");
  c.rotate(-Math.PI / 2);
  type(c, num, 0, -2, trim, 12);
  c.restore();
}
export function draw(c, s, flight) {
  c.clearRect(0, 0, 960, 432);
  for (let j = 1; j < s.route.length; j++) {
    const a = x(j - 1),
      b = x(j),
      v = y(s.route[j - 1]),
      w = y(s.route[j]);
    c.fillStyle = "#ffcf841f";
    c.fillRect(b - 64, w - 58, 128, 116);
    c.setLineDash([7, 4]);
    seg(c, a, v, b, w, rust, 4);
    c.setLineDash([]);
  }
  for (let i = s.phase; i < 6; i++) {
    const n = s.defense[i],
      left = x(i + 1);
    if (i === s.phase) {
      c.fillStyle = "#fff9da17";
      c.fillRect(left - 60, 24, 120, 384);
      c.fillStyle = "#231f1ecc";
      c.fillRect(left - 60, y(n) - 54, 120, 108);
      for (let a = 0; a < 3; a++)
        if (possible(s, a)) {
          const col = a === n ? "#edac93" : chalk;
          seg(c, x(i), y(lane(s)), left, y(a), col + "a2", 2);
          ring(c, left, y(a), 36, col, 3, col + "16");
          if (a !== n) type(c, a === 1 ? "中" : a ? "右" : "左", left, y(a) + 9, col, 25);
        }
    }
    athlete(c, left, y(n), true, i === 5 ? "1" : String(i + 2));
  }
  for (let j = 0; j < s.route.length; j++) athlete(c, x(j), y(s.route[j]), false, String(6 + j));
  let bx = x(s.phase) + 22,
    by = y(lane(s)),
    size = 10;
  if (flight) {
    const t = flight.t,
      q = t * (2 - t);
    bx = x(s.phase) + (x(s.phase + 1) - x(s.phase)) * q;
    by = y(lane(s)) + (y(flight.dest) - y(lane(s))) * q;
    const h = Math.sin(Math.PI * t) * 23;
    ring(c, bx, by, 7, "#14171388", 3, "#14171388");
    by -= h;
    size += h * 0.22;
  }
  ring(c, bx, by, size, black, 2, sketch);
  ring(c, bx, by, size * 0.28, black, 1, black);
  for (let j = 0; j < 5; j++)
    ring(c, bx + Math.cos(1.257 * j) * size * 0.82, by + Math.sin(1.257 * j) * size * 0.82, 1.2, black, 1.6);
}
