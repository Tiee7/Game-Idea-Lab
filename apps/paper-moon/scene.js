import { activeEdge, centerOf, hasWardLoop, previewShot } from "./game.js";

const WIDTH = 760;
const HEIGHT = 760;
const COLORS = {
  sky: 0x131a1b,
  far: 0x232b2b,
  paper: 0xe8e0cf,
  silver: 0xbec3bb,
  muted: 0x79817d,
  ink: 0x252b2d,
  gold: 0xe4b972,
  coral: 0xe77e68,
  teal: 0x91afa4,
};

function gridLayout(size) {
  const tile = Math.floor(600 / (size - 1));
  const width = tile * (size - 1);
  return { tile, x: (WIDTH - width) / 2, y: (HEIGHT - width) / 2, width };
}

function pointAt(run, x, y) {
  const grid = gridLayout(run.size);
  return { x: grid.x + x * grid.tile, y: grid.y + y * grid.tile };
}

function drawDashed(g, x1, y1, x2, y2, color, alpha, dash = 5, gap = 5) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const length = Math.hypot(dx, dy);
  const ux = dx / length;
  const uy = dy / length;
  g.lineStyle(1.15, color, alpha);
  for (let start = 0; start < length; start += dash + gap) {
    const end = Math.min(length, start + dash);
    g.lineBetween(x1 + ux * start, y1 + uy * start, x1 + ux * end, y1 + uy * end);
  }
}

function drawDiamond(g, x, y, r, fill, line = fill) {
  g.fillStyle(fill, 1);
  g.lineStyle(1.2, line, .95);
  g.beginPath();
  g.moveTo(x, y - r);
  g.lineTo(x + r * .72, y);
  g.lineTo(x, y + r);
  g.lineTo(x - r * .72, y);
  g.closePath();
  g.fillPath();
  g.strokePath();
}

export function createPaperMoonScene({ getRun, getView, onNode }) {
  return class PaperMoonScene extends Phaser.Scene {
    constructor() {
      super({ key: "PaperMoonChart" });
      this.motion = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    }

    create() {
      this.g = this.add.graphics();
      this.hover = null;
      this.input.on("pointermove", (pointer) => { this.hover = this.cellAt(pointer.worldX, pointer.worldY); });
      this.input.on("pointerout", () => { this.hover = null; });
      this.input.on("pointerdown", (pointer) => {
        const cell = this.cellAt(pointer.worldX, pointer.worldY);
        if (cell) onNode(cell);
      });
    }

    cellAt(x, y) {
      const run = getRun();
      if (!run || run.phase === "opening" || !run.nodes.length) return null;
      const grid = gridLayout(run.size);
      const cx = Math.round((x - grid.x) / grid.tile);
      const cy = Math.round((y - grid.y) / grid.tile);
      if (cx < 0 || cy < 0 || cx >= run.size || cy >= run.size) return null;
      const p = pointAt(run, cx, cy);
      if (Math.hypot(x - p.x, y - p.y) > grid.tile * .48) return null;
      return { x: cx, y: cy };
    }

    update() {
      const run = getRun();
      const view = getView();
      const g = this.g;
      g.clear();
      this.drawNight(g, this.time.now);
      if (!run || run.phase === "opening" || !run.nodes.length) {
        this.drawTitleChart(g, this.time.now);
        return;
      }
      this.drawFrame(g, run);
      this.drawNetwork(g, run, this.time.now);
      this.drawWells(g, run);
      this.drawShrine(g, run, this.time.now);
      this.drawEnemies(g, run, this.time.now);
      this.drawPilot(g, run, this.time.now);
      this.drawHover(g, run, view);
    }

    drawNight(g, now) {
      g.fillStyle(COLORS.sky, 1);
      g.fillRect(0, 0, WIDTH, HEIGHT);
      g.fillStyle(0x303535, .21);
      g.fillEllipse(180, 170, 410, 250);
      g.fillStyle(0x44433d, .12);
      g.fillEllipse(590, 590, 420, 250);
      for (let i = 0; i < 76; i += 1) {
        const x = (i * 197 + 37) % WIDTH;
        const y = (i * 139 + 51) % HEIGHT;
        const bright = i % 7 === 0;
        const alpha = this.motion ? .28 + Math.sin(now * .0005 + i) * .09 : .27;
        g.fillStyle(bright ? COLORS.gold : COLORS.silver, alpha);
        g.fillCircle(x, y, bright ? 1.55 : .75);
        if (bright && i % 3 === 0) {
          g.lineStyle(1, COLORS.gold, alpha * .38);
          g.lineBetween(x - 5, y, x + 5, y);
          g.lineBetween(x, y - 5, x, y + 5);
        }
      }
      g.lineStyle(1, 0x75766d, .16);
      g.strokeCircle(380, 380, 303);
      g.strokeCircle(380, 380, 322);
      g.lineStyle(1, COLORS.gold, .18);
      g.lineBetween(22, 72, 114, 72);
      g.lineBetween(646, 688, 738, 688);
      g.fillStyle(COLORS.gold, .42);
      g.fillCircle(22, 72, 2);
      g.fillCircle(738, 688, 2);
    }

    drawTitleChart(g, now) {
      const cx = WIDTH / 2;
      const cy = HEIGHT / 2 + 8;
      g.lineStyle(1, COLORS.silver, .21);
      for (let ring = 1; ring <= 4; ring += 1) g.strokeCircle(cx, cy, ring * 36);
      for (let i = 0; i < 20; i += 1) {
        const angle = (Math.PI * 2 * i) / 20 - Math.PI / 2;
        const x = cx + Math.cos(angle) * 176;
        const y = cy + Math.sin(angle) * 176;
        const pull = this.motion ? Math.sin(now * .0006 + i) * 4 : 0;
        g.lineStyle(1, COLORS.gold, .2);
        g.lineBetween(cx, cy, x + pull, y - pull);
        g.fillStyle(i % 3 === 0 ? COLORS.gold : COLORS.paper, .72);
        g.fillCircle(x + pull, y - pull, i % 4 === 0 ? 4 : 2.5);
      }
      g.fillStyle(0x272d2c, .98);
      g.fillCircle(cx, cy, 60);
      g.lineStyle(2, COLORS.gold, .8);
      g.strokeCircle(cx, cy, 62);
      g.fillStyle(COLORS.paper, .9);
      g.fillEllipse(cx, cy - 1, 30, 45);
      g.fillStyle(COLORS.gold, .9);
      g.fillCircle(cx, cy - 10, 5);
    }

    drawFrame(g, run) {
      const grid = gridLayout(run.size);
      const pad = grid.tile * .48;
      g.lineStyle(1.3, 0xa69a81, .29);
      g.strokeRoundedRect(grid.x - pad, grid.y - pad, grid.width + pad * 2, grid.width + pad * 2, 6);
      g.lineStyle(1, 0xc1ad88, .17);
      for (let i = 0; i < 4; i += 1) {
        const x = grid.x - pad + i * 11;
        g.lineBetween(x, grid.y - pad, x + 5, grid.y - pad);
        g.lineBetween(x, grid.y + grid.width + pad, x + 5, grid.y + grid.width + pad);
      }
      const c = centerOf(run.size);
      const center = pointAt(run, c, c);
      g.lineStyle(1, hasWardLoop(run) ? COLORS.gold : COLORS.silver, hasWardLoop(run) ? .22 : .1);
      g.strokeCircle(center.x, center.y, grid.tile * 1.48);
      g.strokeCircle(center.x, center.y, grid.tile * 1.62);
    }

    drawNetwork(g, run, now) {
      const grid = gridLayout(run.size);
      const c = centerOf(run.size);
      for (let y = 0; y < run.size; y += 1) {
        for (let x = 0; x < run.size; x += 1) {
          const from = pointAt(run, x, y);
          for (const [dx, dy] of [[1, 0], [0, 1]]) {
            const nx = x + dx;
            const ny = y + dy;
            if (nx >= run.size || ny >= run.size) continue;
            const to = pointAt(run, nx, ny);
            if (activeEdge(run, { x, y }, { x: nx, y: ny })) {
              const shimmer = this.motion ? .53 + Math.sin(now * .002 + x * 2 + y) * .07 : .54;
              g.lineStyle(2, 0xcac7ba, shimmer);
              g.lineBetween(from.x, from.y, to.x, to.y);
              g.lineStyle(.7, COLORS.gold, .18);
              g.lineBetween(from.x, from.y + 2, to.x, to.y + 2);
            } else {
              drawDashed(g, from.x, from.y, to.x, to.y, COLORS.muted, .5, 4, 6);
              const mx = (from.x + to.x) / 2;
              const my = (from.y + to.y) / 2;
              g.fillStyle(0x111718, .95);
              g.fillCircle(mx, my, 3.2);
              g.lineStyle(1, COLORS.muted, .52);
              g.strokeCircle(mx, my, 3.2);
            }
          }
        }
      }

      for (let y = 0; y < run.size; y += 1) {
        for (let x = 0; x < run.size; x += 1) {
          const p = pointAt(run, x, y);
          const i = y * run.size + x;
          const isCenter = x === c && y === c;
          const onRing = Math.abs(x - c) <= 1 && Math.abs(y - c) <= 1 && !isCenter;
          const r = Math.max(8, grid.tile * (onRing ? .135 : .095));
          if (onRing) {
            g.fillStyle(COLORS.gold, .045);
            g.fillCircle(p.x, p.y, r * 1.85);
          }
          if (run.nodes[i] === 0) {
            g.fillStyle(0x343a39, 1);
            g.fillCircle(p.x, p.y + 2, r + 2);
            g.fillStyle(COLORS.paper, 1);
            g.fillCircle(p.x, p.y, r);
            g.lineStyle(1, 0x5c625d, .95);
            g.strokeCircle(p.x, p.y, r);
            g.fillStyle(0x797a70, .75);
            g.fillCircle(p.x, p.y, 2);
          } else {
            g.fillStyle(0x101415, 1);
            g.fillCircle(p.x, p.y + 2, r + 2);
            g.fillStyle(COLORS.ink, 1);
            g.fillCircle(p.x, p.y, r);
            g.lineStyle(1.2, 0x98968d, .9);
            g.strokeCircle(p.x, p.y, r);
            g.lineStyle(1, COLORS.silver, .67);
            g.lineBetween(p.x - r * .42, p.y - r * .42, p.x + r * .42, p.y + r * .42);
            g.lineBetween(p.x + r * .42, p.y - r * .42, p.x - r * .42, p.y + r * .42);
          }
        }
      }
    }

    drawWells(g, run) {
      const grid = gridLayout(run.size);
      for (const well of run.wells) {
        if (run.wellsCollected.some((point) => point.x === well.x && point.y === well.y)) continue;
        const p = pointAt(run, well.x, well.y);
        const r = Math.max(3.5, grid.tile * .06);
        drawDiamond(g, p.x, p.y - r * 1.5, r, COLORS.gold, 0xffe2a1);
        g.lineStyle(1, COLORS.gold, .48);
        g.lineBetween(p.x, p.y - r * .3, p.x, p.y + r * .7);
      }
    }

    drawShrine(g, run, now) {
      const c = centerOf(run.size);
      const p = pointAt(run, c, c);
      const pulse = this.motion ? Math.sin(now * .002) * 2 : 0;
      g.fillStyle(0x5b4031, .16);
      g.fillCircle(p.x, p.y, 29 + pulse);
      g.lineStyle(2, COLORS.gold, .91);
      g.strokeCircle(p.x, p.y, 24 + pulse);
      g.lineStyle(1, 0xf0d7a7, .52);
      g.strokeCircle(p.x, p.y, 17);
      g.fillStyle(0x39302a, 1);
      g.fillRect(p.x - 9, p.y - 12, 18, 29);
      g.fillStyle(0xf1dfbc, .95);
      g.fillTriangle(p.x - 12, p.y - 12, p.x + 12, p.y - 12, p.x, p.y - 25);
      g.fillStyle(0xe6a36b, .96);
      g.fillEllipse(p.x, p.y + 1, 8, 13);
      g.fillStyle(COLORS.gold, .95);
      g.fillCircle(p.x, p.y + 2, 2.3);
      for (let i = 0; i < run.integrity; i += 1) {
        g.fillStyle(0xf0c880, .9);
        g.fillCircle(p.x - 17 + i * 8.5, p.y + 35, 2);
      }
    }

    drawEnemies(g, run, now) {
      const grid = gridLayout(run.size);
      for (const enemy of run.enemies) {
        if (!enemy.revealed) continue;
        const p = pointAt(run, enemy.x, enemy.y);
        const radius = Math.max(9, grid.tile * .17);
        g.fillStyle(0x000000, .33);
        g.fillEllipse(p.x, p.y + radius * .68, radius * 2.1, radius * .75);
        g.fillStyle(enemy.kind === "boss" ? 0x3c302f : 0x343a39, 1);
        g.fillTriangle(p.x, p.y - radius, p.x + radius * .8, p.y + radius * .85, p.x - radius * .8, p.y + radius * .85);
        g.lineStyle(1.2, enemy.kind === "boss" ? 0xe2ad78 : 0xa5a39a, .9);
        g.strokeTriangle(p.x, p.y - radius, p.x + radius * .8, p.y + radius * .85, p.x - radius * .8, p.y + radius * .85);
        g.fillStyle(COLORS.coral, .94);
        g.fillCircle(p.x - radius * .23, p.y + radius * .1, 1.8);
        g.fillCircle(p.x + radius * .23, p.y + radius * .1, 1.8);
        const barWidth = radius * 1.65;
        g.fillStyle(0x101415, .9);
        g.fillRoundedRect(p.x - barWidth / 2, p.y - radius - 8, barWidth, 3, 2);
        g.fillStyle(enemy.kind === "boss" ? COLORS.coral : COLORS.gold, .95);
        g.fillRoundedRect(p.x - barWidth / 2, p.y - radius - 8, barWidth * (enemy.hp / enemy.maxHp), 3, 2);
      }
    }

    drawPilot(g, run, now) {
      const grid = gridLayout(run.size);
      const p = pointAt(run, run.pilot.x, run.pilot.y);
      const r = Math.max(9, grid.tile * .17);
      const pulse = this.motion ? Math.sin(now * .004) * 1.5 : 0;
      g.fillStyle(COLORS.gold, .12);
      g.fillCircle(p.x, p.y, r * 1.7 + pulse);
      g.fillStyle(0x3d3023, 1);
      g.fillTriangle(p.x + r * 1.15, p.y, p.x - r * .85, p.y - r * .75, p.x - r * .85, p.y + r * .75);
      g.lineStyle(1.5, 0xffd691, .96);
      g.strokeTriangle(p.x + r * 1.15, p.y, p.x - r * .85, p.y - r * .75, p.x - r * .85, p.y + r * .75);
      g.fillStyle(0xf3d49c, .95);
      g.fillCircle(p.x - r * .2, p.y, 2.3);
    }

    drawHover(g, run, view) {
      if (view.mode === "fire" && view.aim) {
        const shot = previewShot(run, view.aim);
        const start = pointAt(run, run.pilot.x, run.pilot.y);
        const path = shot.path.map((point) => pointAt(run, point.x, point.y));
        let previous = start;
        g.lineStyle(2, shot.valid ? COLORS.gold : COLORS.coral, .75);
        for (const point of path) {
          g.lineBetween(previous.x, previous.y, point.x, point.y);
          previous = point;
        }
      }
      if (!view.hover) return;
      const p = pointAt(run, view.hover.x, view.hover.y);
      const grid = gridLayout(run.size);
      if (view.mode === "toggle") {
        g.lineStyle(2, COLORS.gold, .6);
        for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const x = view.hover.x + dx;
          const y = view.hover.y + dy;
          if (x < 0 || y < 0 || x >= run.size || y >= run.size) continue;
          const cross = pointAt(run, x, y);
          g.strokeCircle(cross.x, cross.y, grid.tile * .17);
        }
      } else if (view.mode === "drive") {
        g.lineStyle(2, COLORS.teal, .95);
        g.strokeCircle(p.x, p.y, grid.tile * .19);
      }
    }
  };
}
