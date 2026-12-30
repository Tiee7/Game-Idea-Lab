// Vector cutouts in local coordinates. One unit of enemy radius = 50 art units.
export function brush(ctx) {
  const rect = (c, ...dims) => {
    ctx.fillStyle = c;
    ctx.fillRect(...dims);
  };
  const oval = (c, x, y, rx, ry = rx) => {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = c;
    ctx.fill();
  };
  function path(points) {
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    for (let j = 2; j < points.length; j += 2) ctx.lineTo(points[j], points[j + 1]);
  }
  function poly(c, ...points) {
    path(points);
    ctx.fillStyle = c;
    ctx.fill();
  }
  function line(c, w, ...points) {
    path(points);
    ctx.lineWidth = w;
    ctx.strokeStyle = c;
    ctx.stroke();
  }
  const sides = (fn) => {
    fn();
    ctx.save();
    ctx.scale(-1, 1);
    fn();
    ctx.restore();
  };
  return { ctx, rect, oval, poly, line, sides };
}
const black = "#121527",
  shadow = "#29304c",
  steel = "#65738f",
  shine = "#b5cbdb",
  orange = "#ff8431",
  red = "#ff354c",
  white = "#fff9d8";
export function saw({ ctx, oval, poly }, x, y, r, a) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  for (let i = 0; i < 12; i++) {
    poly("#f7ffb7", -r * 0.2, -r * 0.67, 0, -r, r * 0.08, -r * 0.6);
    ctx.rotate(Math.PI / 6);
  }
  for (const [k, c] of [
    [0.78, "#6ce292"],
    [0.6, black],
    [0.47, "#f7ffb7"],
    [0.32, shadow],
    [0.15, "#deff6e"],
  ])
    oval(c, 0, 0, r * k);
  ctx.restore();
}
export function body(g, s, m, t) {
  const { ctx, poly, line, rect, oval, sides } = g;
  const glow = m.warn > 0.3 ? "#ff403e" : m.ice > 0 ? "#5dfcff" : m.hit ? white : "#ff9849";
  const eye = (x, y, r) => {
    oval(black, x, y, r * 1.18);
    oval(glow, x, y, r);
    oval(white, x, y, r * 0.55);
    if (m.warn) oval("#ff321e44", x, y, r * (1 + 2 * m.warn));
  };
  const bob = Math.sin(t * 3 + m.id) * 5;
  switch (m.kind) {
    case "crab":
      sides(() => {
        for (let j = 0; j < 3; j++) {
          const y = 20 - j * 13 + bob * (j - 1),
            x = 49 + j * 7;
          line(black, 10, 24, 8, x, y - 14, x + 13, 45);
          line("#b73822", 6, 24, 5, x, y - 17, x + 13, 41);
          oval(black, x, y - 14, 7);
          oval(orange, x, y - 14, 4);
        }
        poly(black, 0, -48, 32, -42, 46, -28, 49, 12, 28, 39, 0, 45);
        poly("#982736", 0, -44, 30, -38, 43, -25, 44, 10, 17, 31, 0, 30);
        poly("#ee4d27", 0, -44, 29, -38, 42, -24, 0, -31);
        line("#ffba62", 2, 2, -44, 28, -38, 39, -27);
        for (let j = 0; j < 4; j++) rect(black, 24, j * 5 - 13, 15, 3);
        rect(black, 25, -57, 3, 19);
        rect(glow, 25, -59, 3, 4);
      });
      for (const [r, c] of [
        [27, black],
        [24, steel],
        [22, black],
        [18, m.shield ? "#75f4ff" : red],
        [15, black],
      ])
        oval(c, 0, -1, r);
      eye(0, -1, 12);
      if (m.shield) {
        oval("#57f7ff45", 0, -1, 38);
        line("#b5fffc", 1.7, 0, -38, 31, -23, 31, 17, 0, 36, -31, 17, -31, -23, 0, -38);
      }
      break;
    case "cannon":
      line(black, 17, 0, 0, -m.k * 44, 16);
      line(steel, 6, 0, -4, -m.k * 44, 12);
      sides(() => {
        poly(black, 0, -42, 33, -33, 47, 13, 32, 42, 0, 45);
        poly("#ef5a28", 0, -37, 29, -29, 42, 10, 27, 35, 0, 39);
        poly("#ffbb69", 0, -37, 26, -29, 36, -8, 0, -22);
        rect(black, 23, 12, 13, 7);
      });
      oval(black, 0, 4, 30);
      oval(steel, 0, 2, 27);
      eye(0, 3, 23);
      break;
    case "nest":
      for (let j = 0; j < 8; j++) {
        ctx.rotate(Math.PI / 4);
        const y = -53 + Math.cos(t * 4) * 6;
        poly("#163d40", -12, -18, -15, y + 4, 8, y - 8, 17, -27, 10, -19);
        poly("#d13468", -9, -16, -10, y + 7, 7, y, 14, -27, 8, -19);
        poly("#ff8790", -9, -16, 2, y + 9, 7, y, 13, -28);
      }
      oval("#481a46", 0, 0, 32);
      oval("#81224c", 0, 0, 26);
      for (let j = -1; j < 2; j++) eye(j * 16, -7 + 12 * Math.abs(j), 6 + 2 * Math.cos(t * 3 + j));
      break;
    case "thorn":
      sides(() => {
        for (let j = 0; j < 3; j++)
          line("#152b3b", 7, 15, j * 6, 39 + j * 8, -8 + j * 8, 54 + j * 6, 48 + bob * Math.cos(j * 2));
        poly("#491535", 0, -23, 24, -33, 42, -55, 40, 2, 23, 34, 0, 18);
        poly("#fa4276", 0, -14, 18, -24, 34, -39, 33, 0, 13, 23, 0, 15);
        line("#ffbeb6", 4, 9, -14, 28, -29, 31, -11);
      });
      eye(0, 0, 15);
      break;
    case "wraith":
      ctx.translate(0, bob);
      sides(() => {
        poly("#68118c", 0, -61, 31, -33, 42, -7, 68, 39, 32, 28, 26, 72, 12, 39, 0, 53);
        poly("#f241aa", 0, -58, 28, -29, 38, 0, 59, 31, 28, 19, 20, 48, 0, 29);
        poly("#ffa4e0", 0, -58, 22, -30, 40, 12, 25, -4, 0, -14);
        poly("#201536", 0, -35, 20, -20, 25, 6, 10, 18, 0, 17);
        poly(white, 3, -5, 18, -13, 16, -5, 6, 1);
        oval("#ec5dff55", 39, 26, 20);
        oval("#ffbeef", 39, 26, 7);
      });
      break;
    case "skiff":
      ctx.translate(0, bob);
      sides(() => {
        line("#112648", 10, 21, -5, 50, -27, 69, -27);
        poly("#203352", 35, -29, 57, -37, 76, -33, 66, -17, 42, -16);
        rect("#ff8257", 40, -30, 28, 6);
        poly("#96edfc99", 46, -16, 63, -16, 51, 14 + bob);
        poly("#173054", 0, -34, 38, -18, 49, 8, 20, 31, 0, 36);
        poly("#f54b32", 0, -28, 33, -14, 41, 8, 12, 23, 0, 26);
        poly("#ffbe78", 0, -28, 33, -14, 21, -9, 0, -15);
      });
      eye(0, 3, 14);
      break;
    case "brute":
      sides(() => {
        line(black, 21, 14, 20, 22, 60, 30, 80);
        line("#773847", 13, 14, 20, 22, 60, 30, 80);
        poly(black, 0, -59, 31, -52, 52, -41, 48, -16, 63, 22, 40, 31, 30, 5, 25, 32, 0, 44);
        poly("#aa3840", 0, -52, 31, -46, 45, -38, 40, -15, 52, 18, 44, 18, 28, -10, 21, 27, 0, 38);
        poly("#f67636", 0, -52, 27, -45, 41, -38, 38, -19, 21, -31, 0, -26);
        line(orange, 5, 10, 27, 25, -4, 28, -18);
        eye(51, 12, 15);
      });
      rect(black, -18, -42, 36, 28);
      rect(glow, -12, -33, 24, 7);
      eye(0, 4, 15);
      break;
    case "kite":
      ctx.translate(0, bob);
      sides(() => {
        poly("#242950", 0, -28, 21, -23, 52, -51, 73, -28, 49, -8, 39, 18, 12, 28, 0, 48);
        poly("#d22c6b", 0, -24, 17, -17, 50, -45, 65, -28, 46, -14, 34, 13, 10, 21, 0, 40);
        poly("#ff8f7d", 11, -10, 50, -45, 55, -32, 32, -17, 16, 16);
        poly("#6a2859", 6, 10, 37, 2, 20, 19, 0, 38);
        line("#ffb7bf", 2, 16, -5, 49, -36);
      });
      eye(0, 3, 15);
      if (m.ice > 0) {
        poly("#48eaff77", 0, -57, 49, -29, 46, 34, 0, 56, -43, 28, -47, -34);
        line("#adffff", 4, 0, -57, 49, -29, 46, 34, 0, 56, -43, 28, -47, -34, 0, -57);
      }
      break;
    case "knight": {
      const c = ["#df5352", "#b07eff", "#ff9767", "#dd5ad2"][m.id % 4];
      sides(() => {
        line(black, 18, 9, 21, 17, 57, 20, 85);
        line(c, 8, 9, 21, 17, 57);
        poly(black, 0, -40, 31, -38, 46, -17, 53, 17, 33, 34, 22, 14, 18, 35, 0, 42);
        poly(c, 0, -36, 31, -31, 42, -17, 42, -6, 24, 1, 16, 31, 0, 33);
        poly(shadow, 0, -62, 16, -56, 29, -77, 22, -31, 0, -17);
        poly(c, 0, -58, 15, -51, 25, -67, 17, -34, 0, -25);
        rect(black, 0, -49, 22, 11);
        rect(white, 0, -47, 13, 6);
      });
      rect(black, -34, -21, 51, 18);
      rect(shine, -33, -19, 34, 4);
      eye(-25, -10, 10);
      break;
    }
  }
}
export function weapon(g, s, t, w, h) {
  const { ctx, poly, line, rect, oval, sides } = g;
  const k = Math.min(w / 412, h / 470),
    fire = s.kick > 0,
    c = s.tone;
  const x = w * 0.5 + Math.min(w * 0.135, 110) + t * Math.sin(s.walk * 2) * 4;
  const y = h - Math.min(h * 0.285, k * 151) + t * (Math.abs(Math.cos(s.walk * 2)) * 7 + s.kick * 134);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  if (s.hidden > 0) ctx.globalAlpha = 0.32;
  if (fire) {
    ctx.save();
    ctx.translate(0, -10);
    ctx.rotate(4.7 * s.shots);
    for (let j = 0; j < 9; j++) {
      ctx.rotate(0.7);
      poly(c + "c0", -17, 3, 2, -39 - 28 * Math.cos(j * 8), 17, 2);
    }
    oval(white, 0, 0, 20);
    ctx.restore();
  }
  // Stock and foreshortened arm below the gun.
  poly("#161a36", -50, 250, -14, 93, 51, 66, 240, 180, 250, 260);
  poly("#343b5d", 0, 225, 9, 105, 53, 88, 210, 203, 233, 252);
  line("#6b799b", 6, 15, 218, 18, 127, 53, 104, 123, 136);
  if (s.scene === "garden") {
    rect(black, -15, -1, 30, 132);
    ctx.save();
    ctx.translate(0, -9);
    ctx.scale(1, 0.69);
    if (s.blades.length < 3) saw(g, 0, 0, 76, s.t * 6);
    ctx.restore();
    for (let j = -1; j < 2; j++) rect(j + 1 < 3 - s.blades.length ? c : black, -32 + j * 12, 92, 8, 25);
    poly("#173e38", -60, 97, -74, 19, -44, -2, 16, 25, 56, 2, 65, 65, 102, 154, 12, 180);
    poly("#5dae53", -57, 70, -63, 25, -33, 17, 23, 47, 59, 25, 44, 93, -5, 148);
    poly("#f2ff84", -47, 42, -21, 39, 20, 58, -5, 118);
  } else if (s.scene === "crypt" || s.scene === "snow") {
    const ice = s.scene === "snow";
    sides(() => {
      poly(black, 11, 100, 55, -21, ice ? 160 : 48, -58, ice ? 98 : 86, 17, 35, 108);
      poly(c, 18, 95, 57, -14, ice ? 145 : 53, -45, ice ? 90 : 76, 11, 31, 96);
      line(steel, 9, 28, 64, 66, 18, ice ? 113 : 58, -27);
    });
    oval(c + "75", 0, 23, 36);
    oval(c, 0, 23, 23);
    oval(white, -3, 19, 14);
    if (ice) line(white, 3, -135, -43, 18, 68, 135, -43);
  } else {
    const tubes = s.scene === "fort" ? 6 : s.scene === "foundry" ? 2 : 1;
    for (let j = 0; j < tubes; j++) {
      const a = (j * Math.PI) / 3 + s.shots;
      const dx = tubes === 6 ? 26 * Math.sin(a) : j * 38 - 20;
      const dy = tubes === 6 ? 21 * Math.cos(a) : 0;
      line(black, 31, dx, dy, dx + 42, dy + 82);
      line(steel, 20, dx, dy, dx + 42, dy + 82);
      line(shine, 4, dx, dy, dx + 42, dy + 82);
      line(black, 7, dx + 4, dy + 8, dx + 11, dy + 21);
    }
    if (s.scene === "port") {
      oval(black, 24, -3, 33);
      oval(shine, 24, -3, 28);
      oval("#153249", 24, -3, 23);
      line(c, 2, 24, -22, 24, 15);
      line(c, 2, 5, -3, 43, -3);
    }
  }
  const plate = {
    fort: "#bd542f",
    garden: "#4b9c65",
    port: "#dae3c8",
    crypt: "#863dc9",
    snow: "#88d2ff",
    foundry: "#e23e22",
    crown: "#c19451",
  }[s.scene];
  poly(black, -31, 93, -8, 53, 49, 46, 143, 108, 174, 204, 26, 212);
  poly(shadow, -25, 92, -5, 58, 44, 52, 127, 114, 158, 196, 34, 205);
  poly(plate, -25, 92, -5, 58, 44, 52, 111, 99, 53, 116, 37, 144);
  line(shine, 4, -24, 92, -4, 60, 43, 54);
  poly(black, 6, 79, 17, 62, 43, 60, 95, 103, 53, 117);
  line(c, 7, 27, 73, 42, 71, 74, 101);
  for (let j = 0; j < 4; j++) line(black, 6, -18 + 11 * j, 98 + 15 * j, -7 + 11 * j, 95 + 15 * j);
  poly(black, 44, 142, 66, 111, 120, 101, 171, 151, 69, 188);
  line(steel, 6, 47, 142, 68, 115, 121, 105);
  for (let j = 0; j < 5; j++)
    line(j < 5 - (s.heat || 0) * 0.05 ? c : red, 6, 71 + 12 * j, 127 - j * 2, 77 + 12 * j, 138 - j * 2);
  ctx.restore();
  return { x, y };
}
