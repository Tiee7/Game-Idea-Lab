import { random } from "./game.js";

// Four octaves of billowing clouds are baked only when loading a chart.
export function paintSky(canvas, chart) {
  const c = canvas.getContext("2d");
  const w = (canvas.width = 1500),
    h = (canvas.height = 1000),
    r = random(9201 + chart);
  const noise = Float32Array.from({ length: 65536 }, () => r());
  function hill(x, y) {
    const a = Math.floor(x),
      b = Math.floor(y),
      f = x - a,
      g = y - b;
    const u = f * f * (3 - 2 * f),
      v = g * g * (3 - 2 * g),
      n = a + 256 * b;
    return (
      ((1 - u) * noise[n] + u * noise[n + 1]) * (1 - v) +
      v * ((1 - u) * noise[n + 256] + u * noise[n + 257])
    );
  }
  const colors = [
    [
      [18, 21, 57],
      [48, 108, 147],
      [240, 176, 137],
    ],
    [
      [22, 16, 50],
      [99, 69, 126],
      [233, 132, 126],
    ],
    [
      [7, 23, 42],
      [26, 83, 112],
      [102, 233, 216],
    ],
  ];
  const [a, b, d] = colors[chart];
  const field = c.createImageData(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const u = x / w,
        v = y / h,
        p = (x + y * w) * 4;
      const nx = 5 * u + 11,
        ny = 10 * v + 7;
      const n =
        hill(nx, ny) * 0.51 +
        hill(nx * 2, ny * 2) * 0.25 +
        hill(nx * 4, ny * 4) * 0.15 +
        hill(nx * 8, ny * 8) * 0.09;
      const density = Math.abs(n - 0.46) * 2.15;
      const patch = Math.min(1, 0.15 + Math.pow(density, 0.4)) * (0.8 - 0.5 * v);
      const light = Math.pow(Math.max(0, 1.1 - Math.hypot(u - 0.85, v - 0.14) * 1.26), 2.8);
      const edge = Math.min(1, Math.max(0, 1 - Math.abs(n - 0.54) * 20)) * light;
      const grain = 7 * (r() - 0.5);
      for (let k = 0; k < 3; k++)
        field.data[p + k] =
          (a[k] + (b[k] - a[k]) * patch) * (1 - light) + d[k] * (light + 0.34 * edge) + grain;
      field.data[p + 3] = 255;
    }
  c.putImageData(field, 0, 0);
  for (let i = 0; i < 2200; i++) {
    const x = r() * w,
      y = r() * h,
      v = 0.5 + r() * 2;
    c.fillStyle = i % 7 ? "#ecf6ff80" : "#fff7d1bc";
    c.fillRect(x, y, v, v);
    if (i % 43 === 0) {
      c.fillStyle = "#ffefb790";
      c.fillRect(x - 6, y, 14, 1);
      c.fillRect(x, y - 6, 1, 14);
    }
  }
  // A thin orrery orbit beside the two distant summits.
  c.lineWidth = 1;
  for (let i = 0; i < 3; i++) {
    c.beginPath();
    c.arc(1272, 143, 66 + i * 25, 0, Math.PI * 2);
    c.strokeStyle = "#fff1c07e";
    c.stroke();
  }
  const moon = c.createRadialGradient(1272, 143, 39, 1272, 143, 238);
  moon.addColorStop(0, "#fff6c780");
  moon.addColorStop(1, "#ffce9a00");
  c.fillStyle = moon;
  c.fillRect(1000, 0, 500, 430);
  c.beginPath();
  c.arc(1272, 143, 60, -0.9, 2.86);
  c.bezierCurveTo(1276, 163, 1305, 141, 1309, 96);
  c.fillStyle = "#fff5d3";
  c.fill();
  // Distant islands and thin falls.
  for (const [x, y, size] of [
    [76, 158, 84],
    [251, 247, 33],
    [1372, 417, 38],
    [1414, 522, 91],
    [62, 644, 42],
    [142, 800, 111],
    [1244, 904, 53],
  ]) {
    c.save();
    c.translate(x, y);
    c.scale(size, size);
    c.globalAlpha = 0.6;
    const body = c.createLinearGradient(0, -1, 0, 1.63);
    body.addColorStop(0, "#101531");
    body.addColorStop(0.46, "#1c2543");
    body.addColorStop(1, "#28233e00");
    c.fillStyle = body;
    c.beginPath();
    c.moveTo(-1, 0);
    for (let j = 0; j < 18; j++) c.lineTo(-1 + j / 9, -r() * 0.23);
    c.lineTo(1, 0);
    for (let j = 0; j <= 18; j++) c.lineTo(1 - j / 9, r() * 0.66 + Math.sin((j * Math.PI) / 18) * 1.4);
    c.fill();
    for (let i = 0; i < 8; i++) {
      const px = r() * 1.48 - 0.74,
        q = 0.22 + r() * 0.9;
      c.fillStyle = body;
      c.fillRect(px - 0.07, -q, 0.14, q);
      c.beginPath();
      c.moveTo(px - 0.09, -q);
      c.lineTo(px, -q - 0.26);
      c.lineTo(px + 0.09, -q);
      c.fill();
      c.fillStyle = "#ffd794";
      c.fillRect(px - 0.011, -q + 0.06, 0.022, 0.064);
      c.fillStyle = "#94fff851";
      c.fillRect(px, 0, 0.01, 0.8 + r() * 2);
    }
    c.restore();
  }
  const mask = c.createRadialGradient(760, 418, 223, 760, 480, 895);
  mask.addColorStop(0, "#12123035");
  mask.addColorStop(0.76, "#07082611");
  mask.addColorStop(1, "#0b0e296e");
  c.fillStyle = mask;
  c.fillRect(0, 0, w, h);
}
