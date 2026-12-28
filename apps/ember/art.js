import { width, height } from "./game.js";

// Each row is a hand drawn strip, anchored just above the character's shadow.
const colors = {
  x: "#100e21",
  k: "#32213e",
  l: "#684361",
  t: "#ad7692",
  r: "#9c2345",
  o: "#ff523c",
  a: "#ff9c42",
  y: "#fff5a4",
  b: "#256184",
  c: "#45d8de",
  w: "#d7ffff",
  p: "#8554cd",
  u: "#ed75ff",
  d: "#57347b",
  g: "#ffcc4d",
  v: "#8b4852",
};
const art = {
  hero: [
    ".....xxxx.......",
    "....xaooox......",
    "...xaoooorxx....",
    "..xaoorrrrrox...",
    ".xaorxxxxrrrox..",
    ".xorxkkkkxxrox..",
    ".xrxxyyxyyxxrx..",
    ".xrrxxxxxxkrrx..",
    "..xrooygaoorx...",
    ".xorrakkgkgrrx..",
    "xoorxakkkkargox.",
    "xorrxgaggagxrrox",
    "xrrxxkkkkkkxxrx.",
    "xrx.xllxxllx.xx.",
    ".x..xxx..xxx....",
  ],
  guard: [
    ".xx.........xx.",
    ".xcx.......xcx.",
    ".xwcxxxxxxxcwx.",
    "..xbcwwwwwcbx..",
    "..xwcwwwwwwcx..",
    "..xcbbbbbccbx..",
    "..xbxwwwxwwbx..",
    "...xxcccxcxx...",
    "..xbxxcccxxbx..",
    ".xccbkgagkbccx.",
    "..xbxbkakbxbx..",
    "....xkbbbkx....",
    "....xbbxbbx....",
    "....xxx.xxx....",
  ],
  mage: [
    ".......xx......",
    "......xupx.....",
    ".....xupdx.....",
    "....xuppdxx....",
    "..xxppddpppx...",
    ".xuuupppuuuux..",
    "...dxxxxxxd....",
    "...xdwuxuwx....",
    "..xpxxdxxdpx...",
    ".xupdxupxddpx..",
    ".xpdxdyddxdpx..",
    "..x.dxpppx.x...",
    "...xxpddpxx....",
    "..xppx..xppx...",
    "...x......x....",
  ],
  king: [
    "x....x....x....x",
    "gx..xgx..xgx..xg",
    "ayxagyaggaygaxya",
    ".vggggyyggggggv.",
    ".xkaarrorraakkx.",
    "..xllktltkkllx..",
    "..xkxxxxxxxxkx..",
    "..xxgyaxxaygxx..",
    "..xkxrrxxrrxkx..",
    ".xvxkxkxxkxkxvx.",
    "xgtvxxklllxxvtgx",
    "xkkgvxgxxgxvgkkx",
    ".arxkkgyygkkxra.",
    ".vrxkkxaaxkkxrv.",
    "xxx.xxxvvxxx.xxx",
    "....xkkxxkkx....",
    "...xggxxxxggx...",
    "....xx....xx....",
  ],
  heart: [
    ".xx...xx.",
    "xogx.xoox",
    "xyaooooox",
    "xaooooorx",
    ".xoooorx.",
    "..xoorx..",
    "...xrx...",
    "....x....",
  ],
};
const tau = Math.PI * 2;
let ctx;
function rect(x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}
function line(x, y, u, v, color) {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(u - x), Math.abs(v - y))));
  for (let i = 0; i <= n; i++)
    rect(x + ((u - x) * i) / n, y + ((v - y) * i) / n, 1, 1, color);
}
function ring(x, y, radius, color, ratio = 1) {
  for (let i = 0; i < radius * tau; i++) {
    rect(
      x + Math.cos(i / radius) * radius,
      y + Math.sin(i / radius) * radius * ratio,
      1,
      1,
      color,
    );
  }
}
function glow(x, y, radius, rgb) {
  const l = ctx.createRadialGradient(x, y, 0, x, y, radius);
  l.addColorStop(0, rgb + "b0");
  l.addColorStop(0.46, rgb + "42");
  l.addColorStop(1, rgb + "00");
  rect(x - radius, y - radius, radius * 2, radius * 2, l);
}
function sprite(type, x, y, z = 1, paint = null) {
  const rows = art[type];
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    for (let j = 0; j < row.length; j++) {
      const c = colors[row[j]];
      if (c)
        rect(
          x + (j - rows[0].length / 2) * z,
          y + (i - rows.length) * z,
          z,
          z,
          paint || c,
        );
    }
  }
}
const trim = ["#ff9d48", "#7ae8ff", "#fb4384"];
function backdrop(room) {
  const layer = document.createElement("canvas");
  layer.width = width;
  layer.height = height;
  ctx = layer.getContext("2d");
  let seed = 7741 + room;
  function rand(n) {
    seed = (seed * 16807) % 2147483647;
    return Math.floor((n * seed) / 2147483647);
  }
  rect(0, 0, width, height, "#090c20");
  const floors = [
    ["#342b49", "#392f50", "#3c3151", "#3e3350", "#433453"],
    ["#243453", "#253454", "#243952", "#263552", "#30395a"],
    ["#402337", "#492843", "#3e233e", "#412a43", "#472845"],
  ][room - 1];
  for (let y = 36; y < 233; y += 16) {
    for (let x = 0; x < width; x += 24) {
      rect(x, y, 24, 16, "#211c35");
      rect(x, y, 23, 15, floors[rand(5)]);
      rect(x + 1, y, 21, 1, "#c09bd71e");
      rect(x, y + 1, 1, 12, "#fff6ef0b");
      if (!rand(7)) {
        line(x + 5, y, x + 9, y + 4, "#211b34");
        line(x + 9, y + 4, x + 7, y + 6, "#211b34");
      }
      for (let i = 0; i < 4; i++)
        rect(x + rand(20), y + rand(14), rand(2) + 1, 1, "#0d0e203b");
    }
  }
  const light = trim[room - 1];
  // The seal is a tiled star inlaid into the paving.
  const ink = light + "64";
  rect(25, 51, 335, 1, ink);
  rect(25, 221, 335, 1, ink);
  for (const x of [25, 359]) rect(x, 51, 1, 171, ink);
  for (let i = 0; i < 8; i++) {
    const a = (i * tau) / 8;
    const point = (t, r) => [
      192 + Math.cos(t) * r,
      136 + Math.sin(t) * r * 0.84,
    ];
    const [x, y] = point(a, 55);
    line(x, y, ...point(a + tau / 8, 26), ink);
    line(x, y, ...point(a - tau / 8, 26), ink);
    const [u, v] = point(a, 62);
    rect(u - 1, v - 1, 3, 3, light);
  }
  for (const r of [23, 46, 55, 59, 65]) ring(192, 136, r, ink, 0.84);
  for (let i = 0; i < 150; i++) {
    const x = 20 + rand(345),
      y = rand(2) ? 43 + rand(16) : 207 + rand(22);
    const z = 1 + rand(4);
    rect(x, y, z + 1, z + 1, "#161225");
    rect(x, y, z, 1, "#756182");
  }
  for (let i = 0; i < 24; i++) {
    const x = rand(2) ? 18 + rand(19) : 347 + rand(19),
      y = 55 + rand(155);
    for (let j = 0; j < 10; j++) {
      const h = 4 + rand(8),
        px = x + rand(10) - 5;
      rect(px, y - h, 2, h, ["#21233d", "#574273", "#3e3157"][rand(3)]);
      rect(px, y - h, 2, 2, "#926791");
    }
  }
  function brick(x, y, w, h) {
    rect(x, y, w, h, "#110f26");
    rect(
      x + 1,
      y + 1,
      w - 2,
      h - 3,
      ["#393150", "#403854", "#302b4b"][rand(3)],
    );
    rect(x + 1, y + 1, w - 2, 1, "#766089");
    rect(x + 2, y + h - 3, w - 4, 1, "#221d3b");
  }
  for (let i = 0; i < 5; i++) {
    for (let x = -12 * (i % 2); x < width; x += 24) brick(x, i * 9, 24, 9);
  }
  for (let y = 0; y < height; y += 14) {
    brick(0, y, 17, 14);
    brick(width - 17, y, 17, 14);
  }
  for (let x = 0; x < width; x += 24) brick(x, 230, 24, 21);
  for (const x of [13, 69, 131, 253, 315, 371]) {
    brick(x - 10, 0, 20, 45);
    brick(x - 12, 0, 24, 12);
    brick(x - 12, 31, 24, 10);
    rect(x - 8, 12, 2, 19, "#645978");
    rect(x + 4, 12, 3, 19, "#221b3f");
  }
  // Recessed gate and torches.
  for (let i = 0; i < 5; i++)
    brick(162 + i * 4, 12 - i * 3, 60 - 8 * i, 35 + i * 3);
  for (let i = 0; i < 4; i++)
    rect(170 + i * 4, 19 - i * 3, 44 - i * 8, 26 + i * 3, "#100f26");
  for (let i = -2; i < 3; i++) {
    rect(191 + i * 8, 12 + Math.abs(i) * 3, 3, 30, "#3c2a51");
    rect(191 + i * 8, 13 + Math.abs(i) * 3, 1, 29, "#71576b");
  }
  for (const x of [192, 195, 189]) rect(x - 10, 43, 20, 2, light);
  glow(192, 32, 30, light);
  for (let i = 0; i < 4; i++)
    line(
      192 + Math.sin((i * tau) / 4) * 6,
      24 + Math.cos((i * tau) / 4) * 9,
      192 + Math.sin(((i + 1) * tau) / 4) * 6,
      24 + Math.cos(((i + 1) * tau) / 4) * 9,
      colors.y,
    );
  rect(191, 21, 3, 7, colors.y);
  const shade = ctx.createRadialGradient(192, 130, 76, 192, 130, 225);
  shade.addColorStop(0, "#06041b00");
  shade.addColorStop(1, "#06041bba");
  rect(0, 0, width, height, shade);
  for (const [x, y] of torches) {
    rect(x - 6, y, 12, 7, "#160f28");
    rect(x - 8, y - 1, 16, 3, "#815057");
    rect(x - 2, y + 2, 4, 8, "#503555");
    glow(x, y - 4, 51, light);
  }
  return layer;
}
const torches = [
  [69, 32],
  [315, 32],
  [13, 110],
  [371, 110],
  [13, 199],
  [371, 199],
  [112, 235],
  [272, 235],
];
function fire(x, y, t, room) {
  const light = trim[room - 1];
  for (let i = -3; i <= 3; i++) {
    const h = Math.round(
      11 - Math.abs(i) * 2.2 + Math.sin(i + t * 10 + x) * 2.7,
    );
    rect(x + i * 2 - 1, y - h, 2, h, room === 2 ? "#4e85f8" : "#ed4d23");
    rect(x + i * 2 - 1, y - h + 3, 2, h - 3, light);
  }
  rect(x - 3, y - 4, 6, 5, "#fffac0");
  rect(x - 1, y - 7, 2, 5, "#fffac0");
  glow(x, y - 6, 18, light);
}
function drawUnit(s, unit, t) {
  const hero = unit === s.player;
  const boss = unit.type === "king";
  const z = boss ? 3 : 2;
  const x = Math.round(unit.x),
    y = Math.round(unit.y);
  const bob = Math.round(
    Math.sin(x * 0.02 + t * 5) * (unit.type === "mage" ? 3 : 1),
  );
  const light = hero
    ? "#ff8730"
    : boss
      ? "#ff4343"
      : unit.type === "guard"
        ? "#2faeba"
        : "#c746ff";
  glow(x, y, hero ? 36 : boss ? 44 : 22, light);
  rect(x - z * 6, y + 4, z * 12, 5, "#100b25b0");
  if (hero) {
    ring(x, y + 5, 17, "#ffe681", 0.44);
    if (unit.shield > 0) ring(x, y, 22, "#fffab1");
    const side = Math.cos(unit.aim ?? 0) < 0 ? -1 : 1;
    const staffX = x + side * 16;
    rect(staffX - 1, y - 11 + bob, 3, 19, "#3d162e");
    rect(staffX, y - 11 + bob, 1, 18, "#ffa358");
    fire(staffX, y - 11 + bob, t, 1);
  } else {
    if (unit.fire < 0.45 && unit.type !== "guard") {
      ring(x, y + 4, Math.round(18 + unit.fire * 19), colors.u, 0.55);
      glow(x, y - 8, 18, "#ff64ec");
    }
    if (unit.slow > 0) ring(x, y + 4, 14, colors.c, 0.55);
    const w = boss ? 50 : 18,
      top = y - Math.round(z * art[unit.type].length);
    rect(x - w / 2 - 1, top, w + 2, 4, "#150e26");
    rect(
      x - w / 2,
      top + 1,
      Math.ceil((w * unit.hp) / unit.max),
      2,
      boss ? "#ff7648" : "#f65283",
    );
  }
  sprite(
    hero ? "hero" : unit.type,
    x,
    y + 7 + bob,
    z,
    unit.flash > 0 ? colors.w : null,
  );
}
export function renderer(canvas) {
  const main = canvas.getContext("2d");
  let layer, room;
  return (s, t) => {
    if (room !== s.room) {
      room = s.room;
      layer = backdrop(room);
    }
    ctx = main;
    ctx.drawImage(layer, 0, 0);
    torches.forEach(([x, y]) => fire(x, y, t, room));
    for (let i = 0; i < 40; i++) {
      const x = (i * 103 + Math.cos(i + t) * 6 + width) % width;
      const y = height - ((i * 47 + t * (9 + (i % 10))) % height);
      rect(x, y, i % 3 ? 1 : 2, 2, trim[room - 1] + "ac");
    }
    for (const fx of s.effects) {
      const k = fx.age / 0.35,
        r = k * (fx.type === "blaze" ? 58 : 23);
      const color = {
        harm: "#ff2c56",
        spark: "#ffe075",
        blaze: "#ff9c36",
        trail: "#ff9145",
        shatter: "#93efff",
      }[fx.type];
      ctx.globalAlpha = 1 - k;
      if (fx.type === "trail") glow(fx.x, fx.y, 20, color);
      else {
        if (fx.type === "blaze") ring(fx.x, fx.y, r, color);
        for (let i = 0; i < 13; i++) {
          const v = r * (1 - (i % 3) * 0.15);
          rect(
            fx.x + Math.cos(i * 2.4) * v,
            fx.y + Math.sin(i * 2.4) * v,
            2,
            2,
            color,
          );
        }
      }
      ctx.globalAlpha = 1;
    }
    for (const unit of [...s.enemies, s.player].sort((a, b) => a.y - b.y))
      drawUnit(s, unit, t);
    for (const a of s.arrows) {
      glow(a.x, a.y, 14, colors.a);
      for (let i = 6; i >= 0; i--)
        rect(
          a.x - 1 - Math.cos(a.dir) * i * 2,
          a.y - 1 - Math.sin(a.dir) * i * 2,
          3,
          3,
          i > 2 ? colors.o : colors.y,
        );
    }
    for (const b of s.orbs) {
      glow(b.x, b.y, 14, "#ec29ff");
      rect(b.x - 4, b.y - 4, 8, 8, "#66087b");
      rect(b.x - 3, b.y - 3, 6, 6, "#fe50df");
      rect(b.x - 1, b.y - 1, 3, 3, "#fff8fe");
    }
    rect(5, 5, 9 + 12 * s.player.max, 16, "#100a23de");
    for (let i = 0; i < s.player.max; i++)
      sprite("heart", 14 + 12 * i, 17, 1, i < s.player.hp ? null : "#49394e");
    if (s.player.shield > 0.85) {
      ctx.globalAlpha = (s.player.shield - 0.85) * 0.9;
      rect(0, 0, width, height, "#ff2654");
      ctx.globalAlpha = 1;
    }
    if (s.player.cooldown > 0) {
      const p = s.player;
      rect(p.x - 10, p.y + 12, 20, 2, "#140b29");
      rect(
        p.x - 10,
        p.y + 12,
        20 * (1 - p.cooldown / (s.build.includes("step") ? 0.9 : 1.8)),
        2,
        "#ffdb74",
      );
    }
  };
}
