import { ports, rocks, cargo, canLink, distance, pulseRadius, reach } from "./game.js";

// Project waterline, bridge and aircraft points using the same orthographic camera as Three.
const W = 1200,
  H = 750,
  scale = 30,
  sz = (scale * 48) / Math.hypot(48, 35),
  sy = (sz * 35) / 48;
const X = (x) => W / 2 + x * scale,
  Z = (z, h = 0) => H / 2 + sz * z - sy * h;
export const chartPoint = (nx, ny, height = 0) => ({
  x: (nx - 0.5) * 40,
  z: ((ny - 0.5) * H + height * sy) / sz,
});
const cyan = "#5bffeb",
  orange = "#ffbf44",
  red = "#ff584c",
  white = "#f3f7de";
export function createChart(canvas, flat) {
  const c = canvas.getContext("2d");
  function line(coords, stroke, width, dash = []) {
    c.beginPath();
    for (const [x, y] of coords) c.lineTo(x, y);
    c.lineWidth = width;
    c.setLineDash(dash);
    c.strokeStyle = stroke;
    c.stroke();
    c.setLineDash([]);
  }
  function dot(x, y, r, fill) {
    c.beginPath();
    c.arc(x, y, r, 0, 2 * Math.PI);
    c.fillStyle = fill;
    c.fill();
  }
  function ring(x, y, r, color, width = 2, dashed = false, fill = "transparent") {
    c.beginPath();
    c.ellipse(x, y, r, 0.808 * r, 0, 0, Math.PI * 2);
    c.lineWidth = width;
    c.fillStyle = fill;
    c.fill();
    if (dashed) c.setLineDash([8, 8]);
    c.strokeStyle = color;
    c.stroke();
    c.setLineDash([]);
  }
  function label(title, x, y, color, small = false) {
    c.font = (small ? "bold 15px" : "bold 19px") + " system-ui,sans-serif";
    const narrow = canvas.clientWidth < 570;
    if (narrow) {
      if (small) title = title.includes(" / ") ? title.split(" / ")[0] : title;
      if (title === "E  推送") title = "推送";
      c.font = "bold " + (small ? 26 : 30) + "px system-ui,sans-serif";
    }
    const width = c.measureText(title).width + 22,
      h = narrow ? 40 : small ? 25 : 32;
    c.fillStyle = "#031820df";
    c.beginPath();
    c.roundRect(x - width / 2, y - h / 2, width, h, 6);
    c.fill();
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = color;
    c.fillText(title, x, y + 1);
  }
  function glow(x, y, r, color) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "#ffffdd");
    g.addColorStop(0.17, color);
    g.addColorStop(1, color + "00");
    dot(x, y, r, g);
  }
  function fallback(s) {
    c.fillStyle = "#0b4558";
    c.fillRect(0, 0, W, H);
    for (const r of rocks) {
      const x = X(r.x),
        z = Z(r.z),
        size = r.r * scale;
      ring(x, z, size + 7, "#63e8cd80", 2, false, "#2e8f89");
      ring(x, z, size, "#bfbfa4", 2, false, "#495e55");
      c.fillStyle = "#c1baa6";
      c.fillRect(x - 17, z - 14, 34, 28);
      c.fillStyle = "#c7743c";
      c.fillRect(x - 13, z - 11, 26, 22);
    }
    ports.forEach((p, i) => {
      const x = X(p.x),
        y = Z(i < s.zone ? p.end : i === s.zone ? cargo(s).z : p.origin);
      for (const sign of [-1, 1]) {
        line(
          [
            [x + sign * 40, Z(p.origin)],
            [x + sign * 40, Z(p.end)],
          ],
          "#9bb593",
          2,
        );
        c.fillStyle = "#16212a";
        c.fillRect(x + 25 * sign - 26, y - 25, 52, 50);
        c.fillStyle = orange;
        c.fillRect(x + 25 * sign - 21, y - 20, 42, 40);
        c.fillStyle = "#24515a";
        c.fillRect(x + 25 * sign - 15, y - 14, 30, 28);
        dot(x + 25 * sign, y, 9, cyan);
      }
    });
    for (const d of s.drones)
      if (d.hp) {
        const x = X(d.x),
          y = Z(d.z, 1.43);
        line(
          [
            [x - 24, y - 6],
            [x, y + 6],
            [x + 24, y - 6],
          ],
          "#162633",
          17,
        );
        for (const dx of [-22, 22]) dot(x + dx, y - 6, 11, red);
        dot(x, y, 12, "#ff8b7d");
      }
    s.boats.forEach((b, i) => {
      c.save();
      c.translate(X(b.x), Z(b.z));
      c.rotate(-b.a);
      line(
        [
          [-16, -31],
          [0, 31],
          [16, -31],
        ],
        "#f6dfb6",
        12,
      );
      line(
        [
          [0, -29],
          [0, 23],
        ],
        i ? cyan : orange,
        15,
      );
      c.restore();
      line(
        [
          [X(b.x), Z(b.z)],
          [X(b.x + 1.5 * Math.sin(b.yaw)), Z(b.z + 1.5 * Math.cos(b.yaw))],
        ],
        "#142239",
        7,
      );
    });
  }
  return (s, t, who, aim) => {
    const sw = Math.max(
      900,
      Math.min(2100, Math.round(canvas.clientWidth * (devicePixelRatio > 1 ? 2 : 1.35))),
    );
    if (canvas.width !== sw) {
      canvas.width = sw;
      canvas.height = Math.round(sw * 0.625);
    }
    c.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    c.clearRect(0, 0, W, H);
    if (flat) fallback(s);
    const port = ports[s.zone],
      car = cargo(s),
      b = s.boats[who],
      edge = X(port.edge);
    c.lineCap = "round";
    c.lineJoin = "round";
    if (s.zone !== 2) {
      c.fillStyle = "#05182c59";
      c.fillRect(edge, 0, W - edge, H);
      line(
        [
          [edge, 0],
          [edge, H],
        ],
        "#fbd077a0",
        2,
        [8, 12],
      );
      for (let x = edge + 30; x < W; x += 60)
        line(
          [
            [x, 0],
            [x, H],
          ],
          "#a1eeed0e",
          1,
        );
      for (let y = 15; y < H; y += 60)
        line(
          [
            [edge, y],
            [W, y],
          ],
          "#a1eeed0e",
          1,
        );
    }
    for (let i = 0; i < ports.length; i++) {
      const p = ports[i],
        x = X(p.x),
        z = Z(p.end),
        sign = Math.sign(p.end),
        active = i === s.zone && !s.stock[i],
        done = s.stock[i] === 2;
      const color = done ? cyan : active ? white : "#bad0d7";
      label(
        (done ? "✓  " : active ? "◆  " : "◇  ") + "ABC"[i] + "  /  " + s.stock[i] + "/2",
        x,
        z + sign * 67,
        color,
        !active,
      );
      if (!active) continue;
      const start = Z(car.z);
      ring(x, z, 40, cyan, 2, true, "#51fff421");
      c.fillStyle = cyan;
      c.beginPath();
      c.moveTo(x - 12, z);
      c.lineTo(x, z - 12);
      c.lineTo(x + 12, z);
      c.lineTo(x, z + 12);
      c.closePath();
      c.fill();
      for (let n = 0; n < 9; n++) {
        const off = 42 + n * 32 + ((t * 25) % 32);
        if (off > Math.abs(z - start) - 39) continue;
        const h = start + sign * off;
        line(
          [
            [x - 9, h],
            [x, h + sign * 7],
            [x + 9, h],
          ],
          "#80ffffce",
          3,
        );
      }
      if (s.movers === -1) {
        const near = canLink(s, b);
        if (!near) {
          ring(x, start, reach * scale, "#ffe1909c", 1.4, true);
          const d = distance(car, b);
          if (d > reach)
            line(
              [
                [X(b.x + ((car.x - b.x) * 1.8) / d), Z(b.z + ((car.z - b.z) * 1.8) / d)],
                [x - ((car.x - b.x) * 65) / d, start - ((car.z - b.z) * 54) / d],
              ],
              "#ffe6a8cb",
              2,
              [6, 9],
            );
        }
        const px = x + (i === 2 ? -1 : 1) * (canvas.clientWidth < 570 ? 132 : 100);
        label(near ? "E  推送" : "靠近货箱", px, start - 5, orange);
      } else {
        const boat = s.boats[s.movers];
        for (const dx of [-0.69, 0.69]) {
          line(
            [
              [X(boat.x + dx), Z(boat.z + sign * 0.56, 0.56)],
              [X(car.x + dx * 1.35), Z(car.z - sign * 0.91, 0.51)],
            ],
            "#89fff9e6",
            3,
          );
        }
        label(Math.floor(100 * s.progress) + "%", x + (i === 2 ? -100 : 100), start, cyan);
      }
    }
    for (const d of s.drones) {
      if (!d.hp) {
        const age = (s.hard ? 6.8 : 9.6) - d.respawn;
        if (age < 0.68) {
          const x = X(d.x),
            y = Z(d.z, 1.4);
          c.globalAlpha = Math.max(0, 1 - age / 0.68);
          glow(x, y, 40 + age * 73, "#ff8624");
          for (let j = 0; j < 14; j++) {
            const r = (25 + j * 4) * age * 1.9;
            dot(
              x + Math.sin(j * 5) * r,
              y + Math.cos(j * 5) * r + age * age * 29,
              2 + (j % 4),
              j % 3 ? "#ffdd87" : "#653528",
            );
          }
          c.globalAlpha = 1;
        }
        continue;
      }
      const x = X(d.x),
        y = Z(d.z, 1.43);
      if (d.lock) {
        const u = X(d.lock.x),
          v = Z(d.lock.z);
        const fire = d.clock <= 0.62,
          color = fire ? "#ff3825" : "#ff6248";
        ring(u, v, 66, color, 2.5, !fire, fire ? "#ef443945" : "#f5583830");
        line(
          [
            [x, y + 2],
            [u, v],
          ],
          color,
          fire ? 3 : 1.9,
          fire ? [] : [5, 6],
        );
        c.beginPath();
        c.arc(u, v, 24, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * d.clock) / (s.hard ? 1.48 : 1.95));
        c.strokeStyle = white;
        c.lineWidth = 3;
        c.stroke();
      }
      const col = d.stun > 0 ? cyan : red;
      line(
        [
          [x - 23, y - 30],
          [x + 23, y - 30],
        ],
        "#101923eb",
        8,
      );
      line(
        [
          [x - 22, y - 30],
          [x - 22 + (44 * d.hp) / d.max, y - 30],
        ],
        col,
        4,
      );
      if (d.stun > 0) label("干扰", x, y - 51, cyan, true);
      if (d.flash > 0) glow(x, y, d.flash * 180, "#ffa63f");
    }
    if (s.pulse) {
      c.globalAlpha = 1 - s.pulse.age / 0.72;
      ring(
        X(s.pulse.x),
        Z(s.pulse.z),
        pulseRadius * scale * (1 - (1 - s.pulse.age / 0.72) ** 3),
        cyan,
        4,
        false,
        "#57ffff38",
      );
      c.globalAlpha = 1;
    }
    s.boats.forEach((boat, i) => {
      const x = X(boat.x),
        y = Z(boat.z),
        a = boat.a;
      const own = i === who,
        color = i === 0 ? orange : cyan;
      // Whitewater widens behind the engines as speed rises.
      const mag = Math.hypot(boat.vx, boat.vz);
      if (mag > 0.45)
        for (let j = 0; j < 26; j++) {
          const q = (j / 26 + t * 1.5) % 1,
            len = 1.33 + mag * 0.47 * q;
          for (const side of [1, -1]) {
            const across = side * (0.5 + q * 0.68 + 0.15 * Math.sin(j * 53));
            const fx = boat.x - len * Math.sin(a) + across * Math.cos(a);
            const fz = boat.z - len * Math.cos(a) - across * Math.sin(a);
            c.globalAlpha = (1 - q) * 0.57;
            dot(X(fx), Z(fz), 1 + q * 4, "#cbfaff");
          }
        }
      c.globalAlpha = 1;
      const m = s.boats.length > 1;
      line(
        [
          [x - 10, y + 43],
          [x, y + 36],
          [x + 10, y + 43],
        ],
        color,
        4,
      );
      if (m) label(own ? "本艇" : "友艇", x, y + 61, color, true);
      if (boat.burst > 0 && boat.beam) {
        const h = 0.621 + 0.43 * Math.max(0, -Math.cos(boat.yaw - a));
        const sx = X(boat.x + 0.52 * Math.sin(a) + 0.865 * Math.sin(boat.yaw)),
          syy = Z(boat.z + 0.52 * Math.cos(a) + 0.865 * Math.cos(boat.yaw), h);
        const pt = [X(boat.beam.x), Z(boat.beam.z, 1.43)];
        c.globalAlpha = Math.min(1, boat.burst * 10);
        line([[sx, syy], pt], "#ff7a1f90", 7);
        line([[sx, syy], pt], "#fff7b2", 2.3);
        glow(sx, syy, 20, "#ff9221");
        c.globalAlpha = 1;
      }
    });
    if (aim && s.status === "live") {
      const x = X(aim.x),
        y = Z(aim.z, 1.43);
      c.beginPath();
      c.arc(x, y, 18, 0, 2 * Math.PI);
      c.lineWidth = 1.6;
      c.strokeStyle = white;
      c.stroke();
      for (const [u, v] of [
        [0, 1],
        [0, -1],
        [1, 0],
        [-1, 0],
      ])
        line(
          [
            [x + u * 12, y + v * 12],
            [x + u * 24, y + v * 24],
          ],
          white,
          2,
        );
    }
    if (s.damage > 0) {
      const gradient = c.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, W * 0.55);
      gradient.addColorStop(0, "#f5321400");
      gradient.addColorStop(1, "#ff3914");
      c.fillStyle = gradient;
      c.globalAlpha = s.damage * 1.76;
      c.fillRect(0, 0, W, H);
      c.globalAlpha = 1;
    }
  };
}
