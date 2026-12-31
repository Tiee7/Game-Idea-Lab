import { DIRECTIONS, PILOTS, coreCell, currentSeal, orbitCell } from "./game.js";

const WIDTH = 760;
const HEIGHT = 760;
const PALETTE = {
  ink: 0x08131c,
  tileA: 0x0b1c26,
  tileB: 0x0d202a,
  grid: 0x28444c,
  faint: 0x152d37,
  paper: 0xe6e2d6,
  muted: 0x7c969b,
  teal: 0x60d8c9,
  gold: 0xddb36e,
  coral: 0xee7768,
  stone: 0x73868a,
};

function cellSize(size) {
  return Math.min(64, Math.floor(620 / size));
}

function layout(size) {
  const tile = cellSize(size);
  const width = tile * size;
  return { tile, x: (WIDTH - width) / 2, y: (HEIGHT - width) / 2, width };
}

function polygon(graphics, points, fill, line = PALETTE.paper, alpha = 1) {
  graphics.fillStyle(fill, alpha);
  graphics.lineStyle(1.5, line, Math.min(1, alpha + 0.1));
  graphics.beginPath();
  graphics.moveTo(points[0][0], points[0][1]);
  for (const [x, y] of points.slice(1)) graphics.lineTo(x, y);
  graphics.closePath();
  graphics.fillPath();
  graphics.strokePath();
}

function cellCenter(state, x, y) {
  const grid = layout(state.size);
  return { x: grid.x + x * grid.tile + grid.tile / 2, y: grid.y + y * grid.tile + grid.tile / 2 };
}

function targetSideVector(side) {
  const vector = DIRECTIONS[side];
  return vector ? { x: vector.x, y: vector.y } : { x: 0, y: -1 };
}

export function createArcOathScene({ getRun, getView, onCell }) {
  return class ArcOathScene extends Phaser.Scene {
    constructor() {
      super({ key: "ArcOathField" });
      this.motion = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    }

    create() {
      this.g = this.add.graphics();
      this.hoverCell = null;
      this.input.on("pointermove", (pointer) => {
        this.hoverCell = this.gridCell(pointer.worldX, pointer.worldY);
      });
      this.input.on("pointerout", () => { this.hoverCell = null; });
      this.input.on("pointerdown", (pointer) => {
        const cell = this.gridCell(pointer.worldX, pointer.worldY);
        if (cell) onCell(cell);
      });
    }

    gridCell(x, y) {
      const run = getRun();
      if (!run || run.phase === "roster") return null;
      const grid = layout(run.size);
      const cx = Math.floor((x - grid.x) / grid.tile);
      const cy = Math.floor((y - grid.y) / grid.tile);
      if (cx < 0 || cy < 0 || cx >= run.size || cy >= run.size) return null;
      return { x: cx, y: cy };
    }

    update() {
      const run = getRun();
      const view = getView();
      const g = this.g;
      g.clear();
      this.drawBackdrop(g, this.time.now);
      if (!run || run.phase === "roster") {
        this.drawReady(g);
        return;
      }
      this.drawGrid(g, run, this.time.now);
      this.drawObstacles(g, run);
      this.drawIntent(g, run);
      this.drawCore(g, run, this.time.now);
      this.drawBoss(g, run, this.time.now);
      this.drawInteraction(g, run, view);
      this.drawPilots(g, run, view);
      this.drawFrame(g, run);
    }

    drawBackdrop(g, now) {
      g.fillStyle(PALETTE.ink, 1);
      g.fillRect(0, 0, WIDTH, HEIGHT);
      g.fillStyle(0x15303a, 0.26);
      g.fillEllipse(WIDTH * .24, HEIGHT * .42, 285, 340);
      g.fillStyle(0x1d2632, 0.2);
      g.fillEllipse(WIDTH * .78, HEIGHT * .63, 320, 250);
      for (let i = 0; i < 46; i += 1) {
        const x = (i * 113 + 29) % WIDTH;
        const y = (i * 71 + 41) % HEIGHT;
        const r = i % 9 === 0 ? 1.5 : .8;
        const blink = this.motion ? .3 + Math.sin(now * .0006 + i) * .12 : .3;
        g.fillStyle(i % 5 === 0 ? PALETTE.gold : 0x8da4aa, blink);
        g.fillCircle(x, y, r);
      }
      g.lineStyle(1, 0x1d3540, .38);
      g.strokeRect(18, 18, WIDTH - 36, HEIGHT - 36);
      g.lineBetween(28, 52, 120, 52);
      g.lineBetween(WIDTH - 120, HEIGHT - 52, WIDTH - 28, HEIGHT - 52);
      g.fillStyle(PALETTE.muted, .65);
      g.fillCircle(31, 52, 2);
      g.fillCircle(WIDTH - 31, HEIGHT - 52, 2);
    }

    drawReady(g) {
      const center = { x: WIDTH / 2, y: HEIGHT / 2 };
      g.lineStyle(1, PALETTE.grid, .45);
      for (let ring = 1; ring <= 5; ring += 1) g.strokeCircle(center.x, center.y, ring * 40);
      for (let angle = 0; angle < 360; angle += 15) {
        const rad = Phaser.Math.DegToRad(angle);
        const long = angle % 45 === 0 ? 322 : 312;
        const short = 300;
        g.lineBetween(center.x + Math.cos(rad) * short, center.y + Math.sin(rad) * short, center.x + Math.cos(rad) * long, center.y + Math.sin(rad) * long);
      }
      g.lineStyle(2, PALETTE.teal, .75);
      g.strokeCircle(center.x, center.y, 58);
      g.lineStyle(1, PALETTE.gold, .55);
      g.strokeCircle(center.x, center.y, 75);
      polygon(g, [[center.x, center.y - 28], [center.x + 24, center.y], [center.x, center.y + 28], [center.x - 24, center.y]], 0x102631, PALETTE.teal, .92);
      g.fillStyle(PALETTE.teal, .9);
      g.fillCircle(center.x, center.y, 5);
      for (const [index, pilot] of PILOTS.entries()) {
        const angle = Phaser.Math.DegToRad(index * 90 - 90);
        const x = center.x + Math.cos(angle) * 235;
        const y = center.y + Math.sin(angle) * 235;
        g.lineStyle(1.4, Number.parseInt(pilot.color.slice(1), 16), .72);
        g.strokeCircle(x, y, 22);
        g.fillStyle(Number.parseInt(pilot.color.slice(1), 16), .17);
        g.fillCircle(x, y, 16);
        g.fillStyle(Number.parseInt(pilot.color.slice(1), 16), 1);
        g.fillCircle(x, y, 3.5);
        g.lineStyle(1, Number.parseInt(pilot.color.slice(1), 16), .34);
        g.lineBetween(x, y, center.x, center.y);
      }
      g.fillStyle(PALETTE.paper, .66);
      g.fillRect(center.x - 85, HEIGHT - 82, 170, 1);
      g.fillStyle(PALETTE.muted, .8);
      g.fillRect(center.x - 41, HEIGHT - 68, 82, 2);
    }

    drawGrid(g, run, now) {
      const grid = layout(run.size);
      const center = cellCenter(run, Math.floor(run.size / 2), Math.floor(run.size / 2));
      const pulse = this.motion ? .09 + (Math.sin(now * .002) + 1) * .035 : .1;
      g.fillStyle(0x061018, .84);
      g.fillRoundedRect(grid.x - 11, grid.y - 11, grid.width + 22, grid.width + 22, 9);
      g.lineStyle(1, PALETTE.teal, .34 + pulse);
      g.strokeRoundedRect(grid.x - 12, grid.y - 12, grid.width + 24, grid.width + 24, 10);
      for (let y = 0; y < run.size; y += 1) {
        for (let x = 0; x < run.size; x += 1) {
          const px = grid.x + x * grid.tile;
          const py = grid.y + y * grid.tile;
          g.fillStyle((x + y) % 2 === 0 ? PALETTE.tileA : PALETTE.tileB, .92);
          g.fillRect(px, py, grid.tile, grid.tile);
          g.lineStyle(.7, PALETTE.grid, .65);
          g.strokeRect(px, py, grid.tile, grid.tile);
          g.fillStyle(0x42616a, x === center.x || y === center.y ? .25 : .14);
          g.fillCircle(px + grid.tile / 2, py + grid.tile / 2, 1.25);
        }
      }
      const radius = Math.max(2, Math.floor(run.size / 2) - 1) * grid.tile;
      g.lineStyle(1, PALETTE.teal, .13 + pulse * .45);
      g.strokeCircle(center.x, center.y, radius);
      g.lineStyle(1, PALETTE.teal, .08);
      g.strokeCircle(center.x, center.y, radius + grid.tile * .65);
      g.lineStyle(1, PALETTE.gold, .13);
      g.strokeCircle(center.x, center.y, grid.tile * 1.65);
      g.lineStyle(1, PALETTE.grid, .24);
      for (let angle = 0; angle < 360; angle += 30) {
        const rad = Phaser.Math.DegToRad(angle);
        const r1 = radius + 9;
        const r2 = radius + (angle % 90 === 0 ? 22 : 15);
        g.lineBetween(center.x + Math.cos(rad) * r1, center.y + Math.sin(rad) * r1, center.x + Math.cos(rad) * r2, center.y + Math.sin(rad) * r2);
      }
    }

    drawObstacles(g, run) {
      const grid = layout(run.size);
      for (const obstacle of run.obstacles) {
        const { x, y } = cellCenter(run, obstacle.x, obstacle.y);
        const r = grid.tile * .27;
        const glass = obstacle.kind === "glass";
        const color = glass ? 0x84a9a4 : PALETTE.stone;
        if (glass) {
          g.fillStyle(0x8abdb0, .1);
          g.fillRect(x - r, y - r, r * 2, r * 2);
          g.lineStyle(1.3, color, .78);
          g.strokeRect(x - r, y - r, r * 2, r * 2);
          g.lineBetween(x - r, y + r, x + r, y - r);
          g.lineBetween(x - r, y - r, x + r, y + r);
        } else {
          polygon(g, [[x, y - r], [x + r, y], [x, y + r], [x - r, y]], 0x263943, color, .9);
          g.lineStyle(1, color, .6);
          g.lineBetween(x - r * .42, y, x + r * .42, y);
          g.lineBetween(x, y - r * .42, x, y + r * .42);
        }
      }
    }

    drawIntent(g, run) {
      const center = cellCenter(run, Math.floor(run.size / 2), Math.floor(run.size / 2));
      const origin = cellCenter(run, run.boss.x, run.boss.y);
      const d = DIRECTIONS[run.boss.side];
      if (!d) return;
      const vectorToCenter = { x: center.x - origin.x, y: center.y - origin.y };
      g.lineStyle(8, PALETTE.coral, .08);
      g.lineBetween(origin.x, origin.y, center.x, center.y);
      g.lineStyle(2, PALETTE.coral, .42);
      const length = Math.hypot(vectorToCenter.x, vectorToCenter.y);
      const unitX = vectorToCenter.x / length;
      const unitY = vectorToCenter.y / length;
      for (let t = 0; t < length - 10; t += 14) {
        g.lineBetween(origin.x + unitX * t, origin.y + unitY * t, origin.x + unitX * Math.min(t + 7, length - 10), origin.y + unitY * Math.min(t + 7, length - 10));
      }
      g.fillStyle(PALETTE.coral, .85);
      g.fillCircle(center.x, center.y, 4.2);
      g.lineStyle(1, PALETTE.coral, .75);
      g.strokeCircle(center.x, center.y, 11);
      const sideText = { N: "N", E: "E", S: "S", W: "W" }[run.boss.side];
      g.fillStyle(PALETTE.coral, .88);
      g.fillCircle(origin.x - d.x * 7, origin.y - d.y * 7, 2.3);
      void sideText;
    }

    drawCore(g, run, now) {
      const pos = cellCenter(run, Math.floor(run.size / 2), Math.floor(run.size / 2));
      const grid = layout(run.size);
      const pulse = this.motion ? (Math.sin(now * .0027) + 1) * .5 : .3;
      g.fillStyle(0x0d242b, .96);
      g.fillCircle(pos.x, pos.y, grid.tile * .42);
      g.lineStyle(2.2, PALETTE.teal, .62 + pulse * .24);
      g.strokeCircle(pos.x, pos.y, grid.tile * .4 + pulse * 2);
      g.lineStyle(1, PALETTE.gold, .38);
      g.strokeCircle(pos.x, pos.y, grid.tile * .31);
      polygon(g, [[pos.x, pos.y - 11], [pos.x + 10, pos.y], [pos.x, pos.y + 11], [pos.x - 10, pos.y]], 0x183d3d, PALETTE.teal, .9);
      g.fillStyle(PALETTE.paper, .9);
      g.fillCircle(pos.x, pos.y, 2.3);
      g.fillStyle(PALETTE.muted, .78);
      g.fillRect(pos.x - 25, pos.y + grid.tile * .48, 50, 1);
    }

    drawBoss(g, run, now) {
      const pos = cellCenter(run, run.boss.x, run.boss.y);
      const grid = layout(run.size);
      const active = currentSeal(run);
      const pulse = this.motion ? (Math.sin(now * .0034) + 1) * .5 : .25;
      g.fillStyle(PALETTE.coral, .08 + pulse * .05);
      g.fillCircle(pos.x, pos.y, grid.tile * .63);
      g.lineStyle(1.6, PALETTE.coral, .57 + pulse * .2);
      g.strokeCircle(pos.x, pos.y, grid.tile * .5 + pulse * 1.7);
      g.lineStyle(1, 0xf0a093, .6);
      g.strokeCircle(pos.x, pos.y, grid.tile * .34);
      polygon(g, [[pos.x, pos.y - 15], [pos.x + 13, pos.y - 5], [pos.x + 9, pos.y + 11], [pos.x, pos.y + 15], [pos.x - 9, pos.y + 11], [pos.x - 13, pos.y - 5]], 0x342128, PALETTE.coral, .98);
      polygon(g, [[pos.x, pos.y - 7], [pos.x + 6, pos.y], [pos.x, pos.y + 7], [pos.x - 6, pos.y]], 0x121820, 0xffc6ab, .92);
      if (active) {
        const d = targetSideVector(active);
        const tx = pos.x + d.x * grid.tile * .43;
        const ty = pos.y + d.y * grid.tile * .43;
        g.fillStyle(PALETTE.gold, .2 + pulse * .1);
        g.fillCircle(tx, ty, 7 + pulse * 2);
        g.lineStyle(1.5, PALETTE.gold, .95);
        g.strokeCircle(tx, ty, 5.5 + pulse * 1.2);
        g.fillStyle(PALETTE.gold, 1);
        g.fillCircle(tx, ty, 1.8);
      }
    }

    drawInteraction(g, run, view) {
      if (!view) return;
      const grid = layout(run.size);
      if (view.pendingMove?.path?.length) {
        const path = view.pendingMove.path;
        g.lineStyle(4, PALETTE.teal, .22);
        for (let i = 0; i < path.length; i += 1) {
          const pos = cellCenter(run, path[i].x, path[i].y);
          g.fillStyle(PALETTE.teal, .17 + i / path.length * .08);
          g.fillCircle(pos.x, pos.y, grid.tile * .3);
          g.lineStyle(1, PALETTE.teal, .42);
          g.strokeCircle(pos.x, pos.y, grid.tile * .3);
          g.fillStyle(PALETTE.teal, .88);
          g.fillCircle(pos.x, pos.y, 2.3);
        }
      }
      if (view.mode === "fire" && view.selectedPilot) {
        const pilot = run.pilots.find((item) => item.id === view.selectedPilot);
        if (pilot && !run.acted.includes(pilot.id) && !run.shotUsed) {
          const origin = cellCenter(run, pilot.x, pilot.y);
          const active = currentSeal(run);
          if (active) {
            const vector = DIRECTIONS[active];
            g.lineStyle(1.5, PALETTE.gold, .24);
            const target = cellCenter(run, run.boss.x, run.boss.y);
            g.lineBetween(origin.x, origin.y, target.x, target.y);
            g.fillStyle(PALETTE.gold, .5);
            g.fillCircle(target.x + vector.x * grid.tile * .45, target.y + vector.y * grid.tile * .45, 4);
          }
        }
      }
      if (this.hoverCell && view.pendingMove?.path) {
        const selected = view.pendingMove.path.some((item) => item.x === this.hoverCell.x && item.y === this.hoverCell.y);
        if (selected) {
          const pos = cellCenter(run, this.hoverCell.x, this.hoverCell.y);
          g.lineStyle(2, PALETTE.paper, .8);
          g.strokeCircle(pos.x, pos.y, grid.tile * .34);
        }
      }
    }

    drawPilots(g, run, view) {
      const grid = layout(run.size);
      for (const pilot of run.pilots) {
        const definition = PILOTS.find((item) => item.id === pilot.id);
        if (!definition) continue;
        const pos = cellCenter(run, pilot.x, pilot.y);
        const color = Phaser.Display.Color.HexStringToColor(definition.color).color;
        const selected = view?.selectedPilot === pilot.id;
        const acted = run.acted.includes(pilot.id);
        if (selected) {
          g.lineStyle(2, color, .88);
          g.strokeCircle(pos.x, pos.y, grid.tile * .43);
          g.fillStyle(color, .12);
          g.fillCircle(pos.x, pos.y, grid.tile * .37);
        }
        g.fillStyle(0x07131a, .92);
        g.fillCircle(pos.x, pos.y, grid.tile * .26);
        g.lineStyle(1.8, color, acted ? .35 : .94);
        g.strokeCircle(pos.x, pos.y, grid.tile * .25);
        g.fillStyle(color, acted ? .46 : .91);
        if (definition.id === "rail") {
          polygon(g, [[pos.x, pos.y - 8], [pos.x + 7, pos.y + 6], [pos.x - 7, pos.y + 6]], color, color, acted ? .5 : .95);
        } else if (definition.id === "prism") {
          polygon(g, [[pos.x, pos.y - 8], [pos.x + 8, pos.y], [pos.x, pos.y + 8], [pos.x - 8, pos.y]], color, color, acted ? .5 : .95);
        } else if (definition.id === "ward") {
          polygon(g, [[pos.x - 7, pos.y - 5], [pos.x + 7, pos.y - 5], [pos.x + 5, pos.y + 5], [pos.x, pos.y + 8], [pos.x - 5, pos.y + 5]], color, color, acted ? .5 : .95);
        } else {
          g.fillTriangle(pos.x, pos.y - 8, pos.x + 8, pos.y + 6, pos.x - 8, pos.y + 6);
        }
        if (acted) {
          g.lineStyle(1, 0x07131a, .9);
          g.lineBetween(pos.x - 4, pos.y - 4, pos.x + 4, pos.y + 4);
          g.lineBetween(pos.x + 4, pos.y - 4, pos.x - 4, pos.y + 4);
        }
        g.fillStyle(color, .96);
        g.fillRect(pos.x - grid.tile * .32, pos.y + grid.tile * .33, grid.tile * .64, 1.5);
        g.fillStyle(0xc6d1c9, .9);
        g.fillCircle(pos.x, pos.y + grid.tile * .33, 1.2);
      }
    }

    drawFrame(g, run) {
      const grid = layout(run.size);
      g.fillStyle(PALETTE.muted, .72);
      for (let i = 0; i < run.size; i += 1) {
        if (i % 2 === 0 || run.size <= 7) {
          const x = grid.x + i * grid.tile + grid.tile / 2;
          const y = grid.y + i * grid.tile + grid.tile / 2;
          g.fillCircle(x, grid.y - 23, 1.7);
          g.fillCircle(grid.x - 22, y, 1.7);
          g.fillCircle(x, grid.y + grid.width + 23, 1.7);
          g.fillCircle(grid.x + grid.width + 22, y, 1.7);
        }
      }
      const top = { x: grid.x + grid.width / 2, y: grid.y - 34 };
      g.lineStyle(1, PALETTE.gold, .5);
      g.lineBetween(top.x - 21, top.y, top.x + 21, top.y);
      g.fillStyle(PALETTE.gold, .82);
      g.fillCircle(top.x, top.y, 2.3);
      g.fillStyle(PALETTE.muted, .62);
      g.fillRect(WIDTH / 2 - 18, HEIGHT - 28, 36, 1);
    }
  };
}
