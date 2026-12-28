const pi = Math.PI * 2,
  teal = "#73f3c7",
  red = "#ff776a",
  amber = "#ffcc6c";
const label = (c, t, x, y, k = 14, color = "#7aaea9", align = "center") => {
  c.fillStyle = color;
  c.textAlign = align;
  c.font = "bold " + k + "px monospace";
  c.fillText(t, x, y);
};
function line(c, ps, color, width = 1, fill) {
  c.beginPath();
  for (const p of ps) c.lineTo(...p);
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}
function ring(c, x, y, r, col, w = 1, bg) {
  c.beginPath();
  c.arc(x, y, r, 0, pi);
  c.strokeStyle = col;
  c.lineWidth = w;
  if (bg) {
    c.fillStyle = bg;
    c.fill();
  }
  c.stroke();
}
function glow(c, x, y, r, col) {
  const g = c.createRadialGradient(x, y, 1, x, y, r);
  g.addColorStop(0, col + "7f");
  g.addColorStop(1, col + "00");
  c.fillStyle = g;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}
export function chart(c, s) {
  let seed = 239 + s.i * 123;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  c.fillStyle = "#061921";
  c.fillRect(0, 0, 960, 600);
  const depth = c.createRadialGradient(463, 268, 24, 460, 260, 550);
  depth.addColorStop(0, "#093438");
  depth.addColorStop(1, "#061b25");
  c.fillStyle = depth;
  c.fillRect(32, 53, 896, 496);
  c.save();
  c.beginPath();
  c.rect(32, 53, 896, 496);
  c.clip();
  for (let x = 0; x <= 960; x += 48)
    line(
      c,
      [
        [x, 0],
        [x, 600],
      ],
      "#46797766",
    );
  for (let y = 0; y <= 600; y += 48)
    line(
      c,
      [
        [0, y],
        [960, y],
      ],
      "#46797766",
    );
  for (let j = 0; j < 9500; j++) {
    let x = random() * 960,
      y = random() * 600;
    c.fillStyle = "#aeffe61b";
    c.fillRect(x, y, random() * 3, 0.8);
  }
  for (let y = 92; y < 548; y += 96)
    for (let x = 74; x < 920; x += 96) {
      let dx = x + random() * 34,
        dy = y + random() * 34;
      label(c, Math.floor(12 + random() * 64), dx, dy, 12, "#76ada86e");
      if (s.drift.x || s.drift.y) {
        c.save();
        c.translate(x + 43, y + 30);
        c.rotate(Math.atan2(s.drift.y, s.drift.x));
        line(
          c,
          [
            [-10, 0],
            [6, 0],
            [1, -3],
            [6, 0],
            [1, 3],
          ],
          "#60d4c08c",
        );
        c.restore();
      }
    }
  for (const { x, y, r } of s.isles) {
    c.save();
    c.translate(x, y);
    let phase = random() * pi;
    for (let n = 8; n >= -4; n--) {
      let points = [];
      for (let j = 0; j <= 148; j++) {
        const a = (j * pi) / 148;
        const rr =
          r +
          (n > 0 ? n * 6 + 1.24 * n * n : n * 6) +
          Math.cos(a * 5 + phase) * (2 + Math.abs(n) * 0.82) +
          Math.sin(a * 11 - 2 * phase) * 2 +
          Math.sin(a * 19 + phase) * 1.5 +
          random() * 2;
        points.push([rr * Math.cos(a), rr * Math.sin(a)]);
      }
      line(
        c,
        points,
        n === 0 ? "#96dbc7" : n < 0 ? "#40746a99" : "rgba(70,208,178," + (0.46 - 0.046 * n) + ")",
        n === 0 ? 2 : 1,
        n === 0 ? "#112d2c" : n > 0 ? "#20ac910c" : null,
      );
    }
    ring(c, 0, 0, r + 16, "#75e7c05c");
    c.rotate(phase);
    for (let n = -1; n <= 1; n++) {
      c.strokeStyle = "#709f8d";
      c.fillStyle = "#1b423c";
      c.fillRect(r - 22, n * 10, 34 + n * 8, 6);
      c.strokeRect(r - 22, n * 10, 34 + n * 8, 6);
    }
    for (let n = -1; n <= 1; n++)
      for (let z = -1; z <= 1; z++) {
        let xx = n * 12 - 6,
          yy = z * 15 - 7;
        c.strokeStyle = "#608879";
        c.fillStyle = "#2b5349";
        c.fillRect(xx, yy, 8, 11);
        c.strokeRect(xx, yy, 8, 11);
      }
    c.restore();
  }
  c.restore();
  c.strokeStyle = "#548a85";
  c.strokeRect(32, 53, 896, 496);
  for (let i = 0; i <= 112; i++) {
    let x = 32 + i * 8,
      d = i % 8 ? 3 : 8;
    line(
      c,
      [
        [x, 53],
        [x, 53 - d],
      ],
      "#558886",
    );
    line(
      c,
      [
        [x, 549],
        [x, 549 + d],
      ],
      "#558886",
    );
    if (i > 62) continue;
    let y = 53 + i * 8;
    line(
      c,
      [
        [32 - d, y],
        [32, y],
      ],
      "#558886",
    );
    line(
      c,
      [
        [928, y],
        [928 + d, y],
      ],
      "#558886",
    );
  }
  label(c, "N  32° 11′　 /　 E  123° 44′", 34, 32, 14, "#85b7b0", "left");
  label(c, s.name + "   /   0" + (s.i + 1), 480, 32, 18, "#dcf9e9");
  label(
    c,
    s.drift.x ? "流速 " + (Math.hypot(s.drift.x, s.drift.y) * 10).toFixed(1) + " kn" : "静水海域",
    924,
    32,
    16,
    "#9ad3be",
    "right",
  );
  label(c, "▰　工程船", 37, 582, 17, amber, "left");
  label(c, "◎　航标", 214, 582, 17, "#d9f8e7", "left");
  label(c, "▰　巡逻艇", 364, 582, 17, red, "left");
  label(c, "HYDROGRAPHY　/　NM　0.5 ┝━━┥", 923, 581, 14, "#80b4ae", "right");
}
function vessel(c, p, a, col, active, time) {
  c.save();
  c.translate(p.x, p.y);
  c.rotate(a);
  glow(c, 0, 0, 42, col);
  for (let i = 0; i < 2; i++) {
    const side = i * 2 - 1;
    for (let j = 0; j < (active ? 15 : 4); j++) {
      let x = -13 - (active ? (j * 4 + time / 25) % 60 : j * 4),
        y = side * (9 - 0.18 * x + Math.sin(x * 4 + time / 240));
      line(
        c,
        [
          [x, y],
          [x - 5, y + 0.8 * side],
        ],
        "#c5f6e994",
        1.4,
      );
    }
  }
  c.lineJoin = "round";
  line(
    c,
    [
      [-17, -9],
      [8, -9],
      [23, -2],
      [23, 2],
      [8, 9],
      [-17, 9],
      [-17, -9],
    ],
    "#071822",
    4,
    col,
  );
  line(
    c,
    [
      [-13, -6],
      [1, -6],
      [1, 6],
      [-13, 6],
      [-13, -6],
    ],
    "#132728",
    1.2,
    "#183a3a",
  );
  c.strokeStyle = col;
  c.strokeRect(-9, -4, 7, 8);
  line(
    c,
    [
      [5, -8],
      [5, 8],
    ],
    "#142727",
    2.5,
  );
  ring(c, 11, 0, 2.3, "#172527", 1, "white");
  c.restore();
}
export function paint(c, s, route, t) {
  c.clearRect(0, 0, 960, 600);
  const p = s.player,
    h = s.hunter,
    inMotion = s.state === "sailing",
    rivalTurn = inMotion && s.tick >= s.route.ship.length;
  c.setLineDash([3, 6]);
  for (const part of s.history)
    line(
      c,
      part.map((pt) => [pt.x, pt.y]),
      "#ffcb69a1",
      1.8,
    );
  c.setLineDash([]);
  s.buoys.forEach(({ x, y }, i) => {
    let ok = s.built.includes(i),
      pred = route?.pickup.some((b) => b.i === i),
      col = ok ? teal : pred ? amber : "#dbfff4";
    const a = (t / 2600 + i * 0.2) % 1;
    c.save();
    c.globalAlpha = 1 - a;
    ring(c, x, y, 15 + a * 38, col);
    c.restore();
    c.setLineDash([8, 6]);
    ring(c, x, y, 37, col + "be", 2);
    c.setLineDash([]);
    ring(c, x, y, 16, col, 2, "#092326");
    glow(c, x, y, 24, col);
    label(c, ok ? "✓" : String.fromCharCode(65 + i), x, y + 6, 18, ok ? "#fff" : col);
  });
  ring(c, h.x, h.y, 34, red + "b4", 1.5, red + "16");
  if (route) {
    const end = route.ship.at(-1),
      intercept = route.rival.at(-1);
    c.setLineDash([9, 6]);
    line(
      c,
      route.ship.map((m) => [m.x, m.y]),
      amber,
      3,
    );
    line(
      c,
      route.rival.map((m) => [m.x, m.y]),
      red,
      2.5,
    );
    c.setLineDash([]);
    ring(c, end.x, end.y, 10, route.caught ? red : amber, 2.5);
    ring(c, intercept.x, intercept.y, 34, red + "77", 1.5, red + "12");
    const dir = s.bearing;
    c.save();
    c.translate(p.x, p.y);
    c.rotate(dir);
    line(
      c,
      [
        [30, -5],
        [45, 0],
        [30, 5],
      ],
      amber,
      2,
    );
    c.restore();
  }
  vessel(c, p, inMotion ? Math.atan2(p.vy, p.vx) : s.bearing, amber, inMotion && !rivalTurn, t);
  vessel(c, h, Math.atan2(p.y - h.y, p.x - h.x), red, rivalTurn, t);
}
