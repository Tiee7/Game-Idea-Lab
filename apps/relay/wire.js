// Keep the same timing, lateral travel and gate rules if WebGL 2 is unavailable.
import { rows, gateAt, width } from "./game.js";
export function wireframe(canvas) {
  const c = canvas.getContext("2d");
  function resize() {
    canvas.width = 1024;
    canvas.height = Math.round((1024 * canvas.clientHeight) / Math.max(1, canvas.clientWidth));
  }
  resize();
  function render(s) {
    const w = canvas.width,
      h = canvas.height;
    const bg = c.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, "#281939");
    bg.addColorStop(0.48, "#843c51");
    bg.addColorStop(1, "#121a35");
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#ffe1a3";
    c.beginPath();
    c.arc(533, h * 0.22, 70, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#161a30";
    for (let i = 0; i < 58; i++) {
      const y = h * 0.38 - Math.abs(i - 29) * (1 + Math.sin(i * 58) * 0.72) * 5;
      c.fillRect(i * 18, y, 18, h - y);
    }
    const loc = (x, d) => [w / 2 + (x * 65) / (1 + d * 0.048), h * (0.32 + 0.49 / (1 + d * 0.048))];
    c.strokeStyle = "#617da1";
    c.lineWidth = 3;
    for (const lane of [-1.5, -0.5, 0.5, 1.5]) {
      c.beginPath();
      c.moveTo(...loc(lane * width, 225));
      c.lineTo(...loc(lane * width, -5));
      c.stroke();
    }
    for (let i = 0; i < 30; i++) {
      const d = i * 6 - (s.distance % 6);
      c.beginPath();
      c.moveTo(...loc(-1.5 * width, d));
      c.lineTo(...loc(1.5 * width, d));
      c.stroke();
    }
    for (let i = s.index + 1; i >= s.index; i--) {
      const row = rows[i];
      if (!row) continue;
      const d = gateAt(i) - s.distance,
        k = 1 / (1 + d * 0.048);
      for (let lane = 0; lane < 3; lane++) {
        const [x, y] = loc((lane - 1) * width, d),
          id = row[lane];
        c.strokeStyle = c.fillStyle = { A: "#57f6fb", B: "#ffb55e", C: "#ff5366" }[id];
        c.lineWidth = k * 7;
        c.strokeRect(x - k * 112, y - k * 204, k * 224, k * 204);
        c.font = "bold " + Math.round(k * 83) + "px Arial";
        c.textAlign = "center";
        c.fillText({ A: "◇", B: "//", C: "×" }[id], x, y - k * 101);
      }
    }
    const [x, y] = loc(s.x, 0);
    c.fillStyle = "#e95025";
    c.fillRect(x - 77, y - 68, 154, 71);
    c.fillStyle = "#121122";
    c.fillRect(x - 73, y - 49, 146, 35);
    c.fillStyle = "#ffaba0";
    c.fillRect(x - 70, y - 42, 140, 9);
    c.fillStyle = "#9dccff";
    c.fillRect(x - 61, y - 88, 122, 20);
  }
  return { resize, render };
}
