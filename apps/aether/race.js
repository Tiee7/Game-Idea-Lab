import { order, units } from "./game.js";
const bone = "#f5efdc",
  black = "#222221",
  red = "#8c3021";
function poly(c, a, fill, stroke, w = 1.4) {
  c.beginPath();
  for (let j = 0; j < a.length; j += 2) c.lineTo(a[j], a[j + 1]);
  if (fill) {
    c.closePath();
    c.fillStyle = fill;
    c.fill();
  }
  c.lineWidth = w;
  c.strokeStyle = stroke;
  c.stroke();
}
function text(c, x, y, msg, col, size) {
  c.textAlign = "center";
  c.fillStyle = col;
  c.font = "bold " + size + "px serif";
  c.fillText(msg, x, y);
}
function wheel(c, x, y, r, a, b, t) {
  c.save();
  c.translate(x, y);
  c.rotate(t);
  for (let i = 0; i < 6; i++) {
    c.rotate(Math.PI / 6);
    poly(c, [0, -r, 0, r], null, b);
  }
  c.beginPath();
  c.arc(0, 0, r, 0, Math.PI * 2);
  c.strokeStyle = b;
  c.lineWidth = 6;
  c.stroke();
  c.lineWidth = 2;
  c.strokeStyle = a;
  c.stroke();
  c.restore();
}
function piece(c, u, t) {
  const a = u.side === 1 ? bone : black,
    b = u.side === 1 ? black : bone;
  const h = 2 * Math.sin(t * 14);
  c.lineJoin = "round";
  c.lineCap = "round";
  if (u.type === 2) {
    wheel(c, -22, 8, 14, a, b, t * 10);
    wheel(c, 14, 9, 13, a, b, t * 10);
    poly(c, [-38, -4, 32, -4, 22, 4, -33, 4], a, b, 3);
    poly(c, [-22, -4, -7, -26, 17, -4], a, b, 3);
    poly(c, [-37, -19, 43, -26, 35, -21, -37, -12], a, b);
    poly(c, [4, -45, -22, -17, 23, 1], null, b, 4);
    poly(c, [4, -45, 20, -28, 23, 1], null, a, 3);
  } else {
    for (const k of [-19, 17])
      for (let j of [-1, 1]) {
        const d = Math.sin(t * 13 + k) * 16 * j;
        poly(
          c,
          [
            k - 6,
            1,
            k + 3,
            1,
            k + 2 + d * 0.4,
            13,
            k + d,
            23,
            k + d + 1,
            27,
            k + d - 6,
            27,
            k + d - 3,
            23,
            k - 5 + d * 0.4,
            15,
          ],
          a,
          b,
          2,
        );
      }
    c.translate(0, h);
    poly(c, [-26, -14, -40, -17, -56, -8, -40, -10, -57, 1, -36, -2, -26, 5], a, b);
    poly(
      c,
      [
        -29, -7, -24, -16, -3, -14, 12, -15, 25, -31, 33, -39, 32, -30, 48, -21, 45, -15, 29, -18, 24, 1, 13,
        9, 1, 5, -14, 4, -21, 8, -28, 4,
      ],
      a,
      b,
      2,
    );
    poly(c, [29, -30, 16, -30, 6, -23, 17, -24, 5, -16, 24, -21], b, b);
    poly(c, [37, -24, 39, -24], null, b, 3);
    if (u.type === 0) {
      for (let i = 0; i < 5; i++) {
        poly(c, [8, -8, -5, -22, -19, -26, -44 + i * 4, -46 + i * 7, -29 + i * 3, -26 + i * 6, -12, 1], a, b);
      }
    } else {
      poly(c, [-14, -13, -7, -35, 5, -33, 10, -12], b, a);
      poly(c, [-6, -36, -4, -44, 7, -42, 10, -34, 3, -31], a, b);
      poly(c, [-44, -20, 58, -37], null, b, 5);
      poly(c, [-44, -20, 58, -37], null, a, 2);
      poly(c, [58, -41, 72, -39, 58, -33], b, a);
    }
  }
}
export function draw(c, s) {
  c.fillStyle = "#d7d2c2";
  c.fillRect(0, 0, 960, 410);
  const foe = order(s);
  for (let i = 0; i < 3; i++) {
    const y = 70 + i * 136;
    c.fillStyle = i % 2 ? "#b6b3aa" : "#cecabb";
    c.fillRect(0, y - 66, 960, 131);
    for (let j = 0; j < 28; j++) {
      let x = 74 + j * 29;
      poly(c, [x, y - 63, x - 12, y - 55, x + 6, y - 55, x + 18, y - 63], black, black);
      poly(c, [x, y + 53, x - 12, y + 61, x + 6, y + 61, x + 18, y + 53], black, black);
    }
    for (let j = 0; j < 205; j++) {
      let x = 75 + ((j * 151) % 803);
      c.fillStyle = "#22211c36";
      c.fillRect(x, y + ((j * 33) % 99) - 48, 3 + (j % 10), 1);
    }
    c.lineWidth = 2;
    c.strokeStyle = black;
    c.strokeRect(4, y - 60, 49, 120);
    text(c, 28, y + 12, i + 1, black, 34);
    if (foe.lane === i && s.turn < s.rounds) {
      poly(c, [889, y - 50, 955, y - 50, 955, y + 51, 923, y + 32, 889, y + 51], red, black);
      text(c, 922, y - 11, units[foe.type][0][0], bone, 27);
      text(c, 922, y + 21, units[foe.type][0][1], bone, 27);
    }
    if (s.crates[i] !== null) {
      const x = 84 + s.crates[i] * 780;
      poly(c, [x, y - 19, x + 19, y, x, y + 19, x - 19, y], black, bone, 3);
      poly(c, [x, y - 9, x + 9, y, x, y + 9, x - 9, y], bone, bone);
    }
    for (const u of s.army.filter((a) => a.lane === i)) {
      const x = 84 + u.x * 780;
      c.fillStyle = "#20201f44";
      c.beginPath();
      c.ellipse(x, y + 33, 44, 5, 0, 0, Math.PI * 2);
      c.fill();
      c.save();
      c.translate(x, y + 5);
      c.scale(u.side, 1);
      piece(c, u, s.time);
      c.restore();
    }
    for (const e of s.events.filter((a) => a.lane === i)) {
      text(c, 84 + e.x * 780, y - 16 - e.age * 40, e.text, red, 22);
    }
  }
}
