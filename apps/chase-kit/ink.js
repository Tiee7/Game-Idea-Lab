// Low-poly cutouts in camera space. Draw from background towards camera.
export const shadow = "#152439",
  gold = "#ffe574",
  hot = "#ff5132",
  ice = "#5cfff1";
export const clamp = (v, lo = -1, hi = 1) => Math.min(hi, Math.max(lo, v));
export const frac = (n) => n - Math.floor(n);
export const noise = (i) => frac(Math.sin(i * 8.3172) * 20389.74);
export function poly(c, color, ...p) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
  c.closePath();
  c.fill();
}
export function line(c, color, thickness, ...p) {
  c.strokeStyle = color;
  c.lineWidth = thickness;
  c.beginPath();
  c.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
  c.stroke();
}
export function rect(c, color, x, y, w, h) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}
export function oval(c, color, x, y, rx, ry = rx) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
}
export function ring(c, color, x, y, radius, width = 2, arc = 1) {
  c.beginPath();
  c.arc(x, y, radius, -Math.PI * 0.5, Math.PI * (arc * 2 - 0.5));
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke();
}
export function light(c, color, x, y, radius) {
  const g = c.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, color);
  g.addColorStop(1, color + "00");
  oval(c, g, x, y, radius);
}
export function mist(c, y1, y2, top, bottom) {
  const g = c.createLinearGradient(0, y1, 0, y2);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  return g;
}
export function local(c, x, y, size, angle, draw) {
  c.save();
  c.translate(x, y);
  if (angle) c.rotate(angle);
  c.scale(size, size);
  draw(c);
  c.restore();
}
export function pair(c, draw) {
  c.save();
  draw(c);
  c.scale(-1, 1);
  draw(c);
  c.restore();
}
// Logical shot and collision coordinates are 1000 × 600. Stretch the arena
// but fit each vehicle without distortion in either orientation.
const lens = new WeakMap();
export function frame(c, w, h) {
  c.scale(w / 1000, h / 600);
  lens.set(c, Math.sqrt(((h / w) * 5) / 3));
}
export function actor(c, x, y, size, angle, draw) {
  const m = lens.get(c);
  c.save();
  c.translate(x, y);
  c.scale(m * size, size / m);
  if (angle) c.rotate(angle);
  draw(c);
  c.restore();
}
export function sky(c, top, bottom, horizon) {
  rect(c, mist(c, 0, horizon, top, bottom), 0, 0, 1000, 600);
}
export function hills(c, idx, y, height, color, shift = 0) {
  const pts = [-30, 600];
  for (let n = -1; n < 45; n++) {
    const a = Math.sin((n + idx) * 0.65) + noise(n * idx) * 0.9;
    pts.push(n * 25 + shift, y - a * height);
  }
  poly(c, color, ...pts, 1070, 600);
}
export function clouds(c, t, y = 0, color = "#ffffff80") {
  for (let j = 0; j < 11; j++) {
    const x = frac(noise(j + 18) - t * (0.009 + noise(j) * 0.01)) * 1400 - 220;
    const a = y + noise(7 * j + 21) * 135,
      b = 0.55 + noise(j + 89);
    local(c, x, a, b, 0, () => {
      poly(c, color, -90, 0, -60, -7, -24, -8, -8, -18, 18, -21, 42, -9, 76, -6, 108, 0);
      line(c, color, 2, -50, 5, 66, 5);
    });
  }
}
export function pine(c, x, y, z, tint = "#18354a", snow = "#e7ffff") {
  local(c, x, y, z, 0, () => {
    rect(c, "#212b3a", -3, -110, 6, 110);
    for (let i = 0; i < 3; i++) {
      const a = -8 - i * 30,
        w = 38 - 6 * i;
      poly(c, tint, -w, a, 0, a - 66, w, a);
      poly(c, snow, -w, a - 4, 0, a - 67, w * 0.8, a - 12, 0, a - 24);
    }
  });
}
export function label(c, text, x, y, color = "#ffffff", sz = 21) {
  c.save();
  c.translate(x, y);
  const m = lens.get(c);
  c.scale(m, 1 / m);
  c.font = "bold " + sz + "px system-ui,sans-serif";
  c.textAlign = "center";
  c.textBaseline = "middle";
  const width = c.measureText(text).width + 18;
  rect(c, "#101928d9", -width / 2, -sz * 0.72, width, sz * 1.44);
  c.fillStyle = color;
  c.fillText(text, 0, 0);
  c.restore();
}
export function health(c, x, y, pct, color = hot, w = 106) {
  rect(c, shadow, x - w / 2 - 2, y - 2, w + 4, 11);
  rect(c, color, x - w / 2, y, w * clamp(pct, 0, 1), 7);
}
export function sight(c, x, y, hit = false) {
  actor(c, x, y, 1, 0, () => {
    for (const [t, b] of [
      [shadow, 4],
      [hit ? gold : "#f6ffff", 2],
    ]) {
      ring(c, t, 0, 0, 18, b);
      for (let j = 0; j < 4; j++) {
        line(c, t, b, 0, 13, 0, 26);
        c.rotate(Math.PI / 2);
      }
      oval(c, t, 0, 0, b * 0.8);
    }
  });
}
export function thrust(c, x, y, len, color = ice) {
  light(c, color, x, y, 16);
  poly(c, color, x - 6, y, x + 6, y, x, y + len);
  poly(c, "white", x - 3, y, x + 3, y, x, y + len * 0.6);
}
