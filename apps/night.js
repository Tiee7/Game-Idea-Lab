import { random } from "./engine.js";

// Draw in whole pixels only when the frame changes size.
export function nightSky(canvas) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  new ResizeObserver(([{contentRect: {width, height}}]) => {
    if (!width || !height) return;
    const pixel = width < 750 ? 2 : 3;
    const w = canvas.width = Math.ceil(width / pixel);
    const h = canvas.height = Math.ceil(height / pixel);
    const rng = random("midnight");
    const n = limit => Math.floor(rng() * limit);
    function box(x, y, dx, dy, color) {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, dx, dy);
    }
    for (let i = 0; i < w * h / 480; i++) {
      const x = n(w), y = n(h * .63);
      if (Math.abs(x - w / 2) * pixel < Math.min(width * .39, 240)) continue;
      const star = ["#f9d5ff", "#87b8fc", "#cab8ff"][n(3)];
      if (n(11)) box(x, y, 1, 1, star + "77");
      else {
        box(x - 1, y, 3, 1, star + "88");
        box(x, y - 1, 1, 3, star + "88");
        box(x, y, 1, 1, "#fff1c8");
      }
    }
    const base = Math.round(h * .76);
    const glow = ctx.createLinearGradient(0, base - 86, 0, base);
    glow.addColorStop(0, "#cd79fc00");
    glow.addColorStop(1, "#ff7bc783");
    box(0, base - 86, w, 86, glow);
    for (const [layer, color] of ["#503c8b", "#302c62", "#191a40"].entries()) {
      for (let x = -3; x < w;) {
        const size = 8 + n(10) + layer * 2;
        const y = base - 22 - n(45) + layer * 12;
        box(x, y, size, h - y, color);
        if (n(3)) {
          box(x + 2, y - 3, size - 6, 3, color);
          box(x + 4, y - 10, 1, 8, color);
          box(x + 4, y - 10, 1, 1, "#ff93bc");
        }
        const light = ["#ffc981", "#bc88ff", "#758aff", "#58d9ed"][n(4)];
        for (let col = 2; col < size - 2; col += 4) {
          for (let row = y + 3; row < base + 12; row += 4)
            if (!n(4)) box(x + col, row, 2, 1, light + (n(3) ? "68" : "b0"));
        }
        x += size + n(3);
      }
    }
  }).observe(canvas.parentElement);
}
