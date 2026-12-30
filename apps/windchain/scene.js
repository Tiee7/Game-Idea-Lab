const Phaser = window.Phaser;

const DIRECTIONS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

function polygon(g, points, fill, stroke, width, alpha) {
  g.fillStyle(fill, alpha);
  g.lineStyle(width, stroke, alpha);
  g.beginPath();
  g.moveTo(points[0].x, points[0].y);
  for (const point of points.slice(1)) g.lineTo(point.x, point.y);
  g.closePath();
  g.fillPath();
  g.strokePath();
}

function cellPoint(cell, x0, y0, size) {
  return { x: x0 + (cell.x + 0.5) * size, y: y0 + (cell.y + 0.5) * size };
}

function rotate(x, y, angle) {
  return { x: x * Math.cos(angle) - y * Math.sin(angle), y: x * Math.sin(angle) + y * Math.cos(angle) };
}

function islandShape(cx, cy, rx, ry, seed, wobble) {
  const points = [];
  for (let i = 0; i < 10; i += 1) {
    const angle = Math.PI * 2 * i / 10;
    const wave = 0.86 + ((seed * (i + 3) * 17) % 17) / 100 + wobble;
    points.push({ x: cx + Math.cos(angle) * rx * wave, y: cy + Math.sin(angle) * ry * wave });
  }
  return points;
}

function drawIsland(g, cell, x0, y0, size, time, index) {
  const p = cellPoint(cell, x0, y0, size);
  const sway = Math.sin(time / 1250 + index) * 1.5;
  const rx = size * 0.405, ry = size * 0.285;
  g.fillStyle(0x020710, 0.4).fillEllipse(p.x + 2, p.y + size * 0.17, rx * 2.2, ry * 1.08);
  polygon(g, islandShape(p.x, p.y + size * 0.1, rx, ry * 1.1, index + 2, 0.02), 0x132633, 0x204c5a, 1.2, 1);
  polygon(g, islandShape(p.x, p.y + size * 0.035 + sway, rx * 0.94, ry * 0.88, index + 7, 0.01), 0x3f8078, 0x86c9b5, 1.5, 1);
  g.fillStyle(0x9ecb9d, 0.42).fillEllipse(p.x - size * 0.03, p.y - size * 0.02 + sway, rx * 1.35, ry * 0.55);
  g.lineStyle(1, 0xd8d199, 0.38).strokeEllipse(p.x - size * 0.02, p.y - size * 0.045 + sway, rx * 1.65, ry * 0.72);
  g.fillStyle(0xe9d79e, 0.58).fillCircle(p.x - rx * 0.4, p.y + ry * 0.05 + sway, Math.max(1.2, size * 0.025));
  g.fillStyle(0xb2debd, 0.35).fillCircle(p.x + rx * 0.42, p.y - ry * 0.1 + sway, Math.max(1, size * 0.018));
  g.lineStyle(1, 0x19343a, 0.7).lineBetween(p.x - rx * 0.48, p.y + ry * 0.68, p.x - rx * 0.34, p.y + ry * 0.96);
  g.lineStyle(1, 0x19343a, 0.7).lineBetween(p.x + rx * 0.22, p.y + ry * 0.69, p.x + rx * 0.3, p.y + ry * 1.02);
}

function drawBeacon(g, cell, x0, y0, size, time, hp, ward) {
  const p = cellPoint(cell, x0, y0, size);
  const pulse = 0.68 + 0.18 * Math.sin(time / 270);
  g.fillStyle(0xf4ce7d, 0.035 + pulse * 0.04).fillCircle(p.x, p.y - size * 0.1, size * 0.8);
  g.fillStyle(0xe8c978, 0.15).fillTriangle(p.x - size * 0.12, p.y - size * 0.2, p.x + size * 0.18, p.y - size * 0.25, p.x + size * 2.4, p.y - size * 1.4);
  g.fillStyle(0x1e3037, 0.9).fillEllipse(p.x, p.y + size * 0.16, size * 0.64, size * 0.28);
  polygon(g, [
    { x: p.x - size * 0.18, y: p.y + size * 0.18 },
    { x: p.x + size * 0.18, y: p.y + size * 0.18 },
    { x: p.x + size * 0.13, y: p.y - size * 0.31 },
    { x: p.x - size * 0.13, y: p.y - size * 0.31 },
  ], 0xd5d4c3, 0x5c807e, 1.2, 1);
  polygon(g, [
    { x: p.x - size * 0.18, y: p.y - size * 0.28 },
    { x: p.x, y: p.y - size * 0.48 },
    { x: p.x + size * 0.18, y: p.y - size * 0.28 },
  ], 0x284650, 0xc8c29d, 1.1, 1);
  g.fillStyle(0xffd981, pulse).fillRoundedRect(p.x - size * 0.045, p.y - size * 0.15, size * 0.09, size * 0.12, 2);
  g.lineStyle(1, 0xf4cf7d, 0.8).strokeEllipse(p.x, p.y + size * 0.18, size * 0.55, size * 0.23);
  if (ward > 0) {
    g.lineStyle(2, 0x7de0df, 0.75 + Math.sin(time / 150) * 0.15).strokeCircle(p.x, p.y - size * 0.05, size * 0.45);
    g.lineStyle(1, 0xc0ffff, 0.58).strokeCircle(p.x, p.y - size * 0.05, size * 0.53);
  }
  for (let i = 0; i < 4; i += 1) {
    g.fillStyle(i < hp ? 0xf0cf83 : 0x536565, i < hp ? 0.95 : 0.7).fillCircle(p.x - size * 0.2 + i * size * 0.13, p.y + size * 0.36, Math.max(1.5, size * 0.035));
  }
}

function drawShip(g, entity, x0, y0, size, time, player) {
  const p = cellPoint(entity, x0, y0, size);
  const direction = DIRECTIONS[entity.facing || "left"] || DIRECTIONS.left;
  const angle = Math.atan2(direction.y, direction.x);
  const bob = Math.sin(time / 170 + (player ? 0 : entity.routeIndex)) * size * 0.025;
  const scale = player ? 0.82 : 0.66;
  const center = { x: p.x, y: p.y + bob };
  const point = (x, y) => {
    const r = rotate(x * size * scale, y * size * scale, angle);
    return { x: center.x + r.x, y: center.y + r.y };
  };
  const wake = point(-0.51, 0);
  g.fillStyle(player ? 0x71d9d0 : 0xe88f78, 0.08).fillCircle(p.x, p.y, size * (player ? 0.43 : 0.33));
  g.lineStyle(1.4, player ? 0x7cd8cf : 0xd69174, 0.32).lineBetween(wake.x, wake.y, p.x - direction.x * size * 0.62, p.y - direction.y * size * 0.62);
  polygon(g, [point(-0.46, -0.14), point(0.28, -0.22), point(0.5, 0), point(0.28, 0.22), point(-0.46, 0.14)], player ? 0x263c43 : 0x29333a, player ? 0xb7dbcd : 0xd2a58c, 1.6, 1);
  g.lineStyle(1.3, player ? 0xe4c886 : 0xf1a581, 0.9).lineBetween(point(-0.25, 0).x, point(-0.25, 0).y, point(0.35, 0).x, point(0.35, 0).y);
  const sailFill = entity.polarity === "black" ? 0x182227 : 0xd9e0d6;
  const sailEdge = entity.polarity === "black" ? 0xf0d087 : 0x263e44;
  polygon(g, [point(-0.2, 0), point(-0.1, -0.45), point(0.22, -0.04)], sailFill, sailEdge, 1.7, 1);
  g.lineStyle(1, sailEdge, 0.62).lineBetween(point(-0.1, -0.42).x, point(-0.1, -0.42).y, point(-0.1, 0.14).x, point(-0.1, 0.14).y);
  const mark = entity.polarity === "black" ? 0xe4c97f : 0x263c43;
  g.fillStyle(mark, 0.95).fillCircle(point(0.04, -0.15).x, point(0.04, -0.15).y, Math.max(1.5, size * 0.04));
  if (player) {
    g.lineStyle(2, entity.polarity === "black" ? 0xe8cf89 : 0xa8e1d9, 0.7 + Math.sin(time / 180) * 0.15).strokeCircle(p.x, p.y, size * 0.49);
  } else {
    for (let i = 0; i < entity.hp; i += 1) g.fillStyle(entity.polarity === "black" ? 0xe4c87c : 0xbfd8d5, 0.95).fillCircle(p.x - size * 0.1 + i * size * 0.13, p.y + size * 0.32, Math.max(1.5, size * 0.028));
  }
}

function drawRoute(g, enemy, beacon, x0, y0, size) {
  const route = enemy.route.slice(enemy.routeIndex).concat([beacon]);
  for (let i = 0; i < route.length - 1; i += 1) {
    const from = cellPoint(route[i], x0, y0, size);
    const to = cellPoint(route[i + 1], x0, y0, size);
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    const count = Math.max(2, Math.floor(length / (size * 0.16)));
    for (let j = 0; j < count; j += 2) {
      const t = j / count;
      g.fillStyle(enemy.polarity === "black" ? 0xe6c879 : 0xd6efdf, 0.15);
      g.fillCircle(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t, Math.max(1.1, size * 0.022));
    }
  }
}

function drawLink(g, link, x0, y0, size, time) {
  const cells = link.split("|").map((value) => {
    const parts = value.split(",").map(Number);
    return { x: parts[0], y: parts[1] };
  });
  if (cells.length !== 2) return;
  const a = cellPoint(cells[0], x0, y0, size), b = cellPoint(cells[1], x0, y0, size);
  g.lineStyle(size * 0.11, 0x48d8ce, 0.16).lineBetween(a.x, a.y, b.x, b.y);
  g.lineStyle(size * 0.045, 0x70e5d5, 0.85).lineBetween(a.x, a.y, b.x, b.y);
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const loops = Math.max(4, Math.floor(length / (size * 0.22)));
  for (let i = 0; i <= loops; i += 1) {
    const t = i / loops;
    const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
    const bright = i === Math.floor((time / 130) % (loops + 1));
    g.lineStyle(bright ? 2.2 : 1.25, bright ? 0xffe6a0 : 0xb0e8d8, bright ? 0.98 : 0.72);
    g.strokeCircle(x, y, Math.max(2, size * 0.065));
  }
}

function drawSky(g, width, height, time) {
  g.fillGradientStyle(0x18344a, 0x0b1a2a, 0x0a1826, 0x060d18, 1).fillRect(0, 0, width, height);
  g.fillStyle(0x69a7b3, 0.055).fillEllipse(width * 0.24, height * 0.28, width * 0.62, height * 0.27);
  g.fillStyle(0xd69579, 0.045).fillEllipse(width * 0.82, height * 0.56, width * 0.54, height * 0.2);
  for (let i = 0; i < 68; i += 1) {
    const x = (i * 131 + (i % 7) * 37) % Math.max(1, width);
    const y = (i * 73 + (i % 5) * 23) % Math.max(1, height);
    const radius = i % 13 === 0 ? 1.8 : 0.9;
    const alpha = 0.23 + 0.25 * (0.5 + 0.5 * Math.sin(time / 500 + i));
    g.fillStyle(i % 6 === 0 ? 0x9ee4d8 : 0xf5d992, alpha).fillCircle(x, y, radius);
  }
  for (let i = 0; i < 5; i += 1) {
    const y = height * (0.25 + i * 0.15) + Math.sin(time / 900 + i) * 7;
    g.lineStyle(1, i % 2 ? 0x6eb8b5 : 0xe2bc7d, 0.055);
    g.beginPath();
    g.moveTo(width * 0.02, y);
    g.lineTo(width * 0.98, y + Math.sin(i * 2) * 12);
    g.strokePath();
  }
}

export function boot(parent) {
  let activeScene = null;
  let currentRun = null;
  class IslesScene extends Phaser.Scene {
    constructor() { super("windchain-isles"); }

    create() {
      activeScene = this;
      this.g = this.add.graphics();
      this.scale.on("resize", () => this.drawWorld(currentRun, performance.now()));
    }

    update(time) {
      if (currentRun && time - (this.lastPaint || 0) > 65) {
        this.lastPaint = time;
        this.drawWorld(currentRun, time);
      }
    }

    drawWorld(run, time) {
      if (!run || !this.g) return;
      const g = this.g;
      const width = this.scale.width, height = this.scale.height;
      g.clear();
      drawSky(g, width, height, time);
      const marginX = Math.max(34, width * 0.055);
      const marginY = Math.max(50, height * 0.14);
      const size = Math.min((width - marginX * 2) / run.cols, (height - marginY * 1.7) / run.rows, 82);
      const x0 = Math.round((width - size * run.cols) / 2);
      const y0 = Math.round((height - size * run.rows) / 2 + size * 0.06);
      g.fillStyle(0x07111a, 0.3).fillRoundedRect(x0 - size * 0.18, y0 - size * 0.18, size * run.cols + size * 0.36, size * run.rows + size * 0.46, 18);
      g.lineStyle(1, 0x6fc5c0, 0.18).strokeRoundedRect(x0 - size * 0.18, y0 - size * 0.18, size * run.cols + size * 0.36, size * run.rows + size * 0.46, 18);
      for (const enemy of run.enemies) drawRoute(g, enemy, run.beacon, x0, y0, size);
      run.islands.forEach((cell, index) => drawIsland(g, cell, x0, y0, size, time, index));
      for (const link of run.links) drawLink(g, link, x0, y0, size, time);
      drawBeacon(g, run.beacon, x0, y0, size, time, run.beacon.hp, run.beacon.ward);
      for (const enemy of run.enemies) drawShip(g, enemy, x0, y0, size, time, false);
      drawShip(g, run.pilot, x0, y0, size, time, true);
      if (run.previewMove && run.previewMove.valid) {
        const preview = cellPoint(run.previewMove, x0, y0, size);
        g.lineStyle(1.6, 0xb6eee1, 0.75).strokeCircle(preview.x, preview.y, size * 0.42);
        g.fillStyle(0x9ee9db, 0.09).fillCircle(preview.x, preview.y, size * 0.39);
      }
      if (run.previewBridge) {
        const a = cellPoint(run.previewBridge.from, x0, y0, size);
        const b = cellPoint(run.previewBridge.to, x0, y0, size);
        g.lineStyle(size * 0.07, 0x9ae8dc, 0.55).lineBetween(a.x, a.y, b.x, b.y);
      }
      g.fillStyle(0xa5cdc4, 0.12).fillEllipse(width * 0.48, height * 0.91, width * 0.74, height * 0.14);
    }
  }

  const game = new Phaser.Game({
    type: Phaser.CANVAS,
    width: 1000,
    height: 700,
    parent,
    backgroundColor: "#0b1522",
    render: { antialias: true, pixelArt: false, roundPixels: true },
    scale: { mode: Phaser.Scale.RESIZE, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: IslesScene,
  });
  return {
    render(run) { currentRun = run; if (activeScene) activeScene.drawWorld(run, performance.now()); },
    destroy() { game.destroy(true); activeScene = null; currentRun = null; },
  };
}
