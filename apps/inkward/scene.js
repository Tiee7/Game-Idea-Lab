import { previewSlide } from "./game.js";

const WIDTH = 720;
const HEIGHT = 620;
const COLORS = {
  sea: 0x101820,
  seaLight: 0x182b34,
  white: 0xded8c6,
  whiteEdge: 0xf4ecd5,
  black: 0x202b32,
  blackEdge: 0x44525a,
  ink: 0x11191f,
  red: 0xe86e53,
  gold: 0xf0bd69,
  cyan: 0x77d1c3,
  muted: 0x8b9ba0,
};

function cellBox(size, x, y) {
  const unit = Math.min(70, 456 / size);
  const board = unit * size;
  const left = (WIDTH - board) / 2;
  const top = (HEIGHT - board) / 2 + 6;
  return { x: left + x * unit, y: top + y * unit, unit, centerX: left + (x + 0.5) * unit, centerY: top + (y + 0.5) * unit };
}

function polygon(g, points, fill, alpha = 1, line = null, width = 1) {
  g.fillStyle(fill, alpha);
  g.beginPath();
  g.moveTo(points[0][0], points[0][1]);
  for (const [x, y] of points.slice(1)) g.lineTo(x, y);
  g.closePath();
  g.fillPath();
  if (line !== null) {
    g.lineStyle(width, line, Math.min(1, alpha + 0.15));
    g.strokePath();
  }
}

function drawSea(g) {
  g.fillGradientStyle(COLORS.sea, COLORS.sea, COLORS.seaLight, 0x0d151b, 1);
  g.fillRect(0, 0, WIDTH, HEIGHT);
  for (let i = 0; i < 52; i++) {
    const x = (i * 131 + 23) % WIDTH;
    const y = (i * 79 + 39) % HEIGHT;
    g.lineStyle(i % 5 === 0 ? 1.5 : 1, i % 4 === 0 ? COLORS.gold : COLORS.cyan, 0.08 + i % 3 * 0.025);
    g.lineBetween(x, y, x + 12 + (i % 4) * 5, y - 3);
  }
  g.lineStyle(1, COLORS.cyan, 0.11);
  g.strokeEllipse(WIDTH / 2, HEIGHT / 2, 580, 492);
  g.strokeEllipse(WIDTH / 2, HEIGHT / 2, 532, 442);
}

function tilePhase(x, y, chapter) {
  return (x + Math.floor(y / 2) + chapter) % 2 === 0 ? "white" : "black";
}

function drawIsland(g, state) {
  const a = cellBox(state.size, 0, 0);
  const extent = a.unit * state.size;
  const left = a.x - 15;
  const top = a.y - 15;
  polygon(g, [[WIDTH / 2, top], [left + extent + 15, HEIGHT / 2], [WIDTH / 2, top + extent + 36], [left - 15, HEIGHT / 2]], 0x18252b, 1, 0x47575d, 2);
  g.lineStyle(2, 0x52636a, 0.55);
  g.lineBetween(left - 15, HEIGHT / 2, WIDTH / 2, top + extent + 36);
  g.lineBetween(left + extent + 15, HEIGHT / 2, WIDTH / 2, top + extent + 36);
  for (let y = 0; y < state.size; y++) {
    for (let x = 0; x < state.size; x++) {
      const box = cellBox(state.size, x, y);
      const light = tilePhase(x, y, state.chapter) === "white";
      const fill = light ? COLORS.white : COLORS.black;
      const edge = light ? COLORS.whiteEdge : COLORS.blackEdge;
      g.fillStyle(fill, 1);
      g.fillRoundedRect(box.x + 1, box.y + 1, box.unit - 2, box.unit - 2, Math.max(3, box.unit * 0.08));
      g.lineStyle(1, edge, light ? 0.72 : 0.8);
      g.strokeRoundedRect(box.x + 1, box.y + 1, box.unit - 2, box.unit - 2, Math.max(3, box.unit * 0.08));
      g.fillStyle(light ? 0x818279 : 0xc0c9c6, light ? 0.14 : 0.13);
      g.fillCircle(box.x + box.unit * 0.2, box.y + box.unit * 0.22, Math.max(1.2, box.unit * 0.025));
      g.fillCircle(box.x + box.unit * 0.78, box.y + box.unit * 0.78, Math.max(1, box.unit * 0.018));
    }
  }
}

function drawRocks(g, state) {
  for (const rock of state.rocks) {
    const box = cellBox(state.size, rock.x, rock.y);
    const r = box.unit * 0.34;
    g.fillStyle(0x080d11, 0.28);
    g.fillEllipse(box.centerX + 4, box.centerY + 7, r * 2.2, r * 1.28);
    g.fillStyle(0x26343b, 1);
    g.fillCircle(box.centerX, box.centerY - 2, r);
    g.lineStyle(2, 0x6a7b7d, 0.74);
    g.strokeCircle(box.centerX, box.centerY - 2, r);
    g.lineStyle(1, 0x819096, 0.32);
    g.lineBetween(box.centerX - r * 0.52, box.centerY - 4, box.centerX + r * 0.4, box.centerY - r * 0.42);
  }
}

function drawCore(g, state) {
  const box = cellBox(state.size, state.coreAt.x, state.coreAt.y);
  const r = box.unit * 0.39;
  g.fillStyle(COLORS.red, 0.13);
  g.fillCircle(box.centerX, box.centerY, r * 1.65);
  g.lineStyle(3, COLORS.red, 0.74);
  g.strokeCircle(box.centerX, box.centerY, r * 1.28);
  g.lineStyle(1, COLORS.gold, 0.85);
  g.strokeCircle(box.centerX, box.centerY, r * 0.92);
  g.fillStyle(COLORS.gold, 1);
  polygon(g, [[box.centerX, box.centerY - r * 0.62], [box.centerX + r * 0.45, box.centerY], [box.centerX, box.centerY + r * 0.62], [box.centerX - r * 0.45, box.centerY]], COLORS.gold, 0.96, 0xffe2a1, 1);
  g.fillStyle(0xffffff, 0.78);
  g.fillCircle(box.centerX - r * 0.12, box.centerY - r * 0.15, Math.max(1.5, r * 0.12));
}

function drawEnemy(g, state, enemy) {
  const box = cellBox(state.size, enemy.x, enemy.y);
  const r = box.unit * 0.27;
  g.fillStyle(0x0b1217, 0.34);
  g.fillEllipse(box.centerX + 3, box.centerY + r * 0.7, r * 2.35, r * 1.1);
  g.lineStyle(enemy.armored ? 4 : 2, enemy.shield === "white" ? COLORS.whiteEdge : COLORS.cyan, enemy.stunned ? 0.34 : 0.84);
  g.strokeCircle(box.centerX, box.centerY, r * 1.34);
  g.fillStyle(enemy.role === "raider" ? 0x262f35 : 0x402f2d, 1);
  g.fillCircle(box.centerX, box.centerY, r);
  g.lineStyle(1.5, enemy.role === "raider" ? COLORS.whiteEdge : COLORS.red, 0.92);
  g.strokeCircle(box.centerX, box.centerY, r);
  g.fillStyle(COLORS.whiteEdge, 0.96);
  polygon(g, [[box.centerX - r * 0.46, box.centerY - r * 0.12], [box.centerX + r * 0.4, box.centerY - r * 0.38], [box.centerX + r * 0.18, box.centerY + r * 0.42]], COLORS.whiteEdge, 0.96);
  const barWidth = r * 2;
  g.fillStyle(0x101820, 0.86);
  g.fillRoundedRect(box.centerX - barWidth / 2, box.centerY + r * 1.26, barWidth, 4, 2);
  g.fillStyle(enemy.armored ? COLORS.gold : COLORS.red, 0.94);
  g.fillRoundedRect(box.centerX - barWidth / 2, box.centerY + r * 1.26, barWidth * Math.max(0, enemy.hp) / 3, 4, 2);
}

function drawPlayer(g, state) {
  const box = cellBox(state.size, state.player.x, state.player.y);
  const r = box.unit * 0.27;
  const color = state.paused ? COLORS.muted : COLORS.whiteEdge;
  g.fillStyle(COLORS.red, 0.18);
  g.fillCircle(box.centerX, box.centerY, r * 1.62);
  g.lineStyle(3, COLORS.cyan, 0.88);
  g.strokeCircle(box.centerX, box.centerY, r * 1.32);
  g.fillStyle(color, 1);
  g.fillCircle(box.centerX, box.centerY, r);
  g.lineStyle(2, 0xffffff, 0.82);
  g.strokeCircle(box.centerX, box.centerY, r);
  polygon(g, [[box.centerX - r * 0.1, box.centerY + r * 0.3], [box.centerX - r * 1.26, box.centerY + r * 0.75], [box.centerX - r * 0.45, box.centerY - r * 0.25]], COLORS.red, 1);
  g.fillStyle(0x172229, 1);
  g.fillCircle(box.centerX + r * 0.34, box.centerY - r * 0.1, Math.max(1.4, r * 0.14));
}

function drawOrders(g, state) {
  const targetOf = (enemy) => enemy.role === "raider" ? state.coreAt : state.player;
  for (const enemy of state.enemies) {
    const from = cellBox(state.size, enemy.x, enemy.y);
    const target = targetOf(enemy);
    const to = cellBox(state.size, target.x, target.y);
    const dx = to.centerX - from.centerX;
    const dy = to.centerY - from.centerY;
    const length = Math.hypot(dx, dy) || 1;
    const x1 = from.centerX + dx / length * from.unit * 0.37;
    const y1 = from.centerY + dy / length * from.unit * 0.37;
    const x2 = from.centerX + dx / length * from.unit * 0.66;
    const y2 = from.centerY + dy / length * from.unit * 0.66;
    g.lineStyle(2, enemy.role === "raider" ? COLORS.red : COLORS.gold, enemy.stunned ? 0.18 : 0.66);
    g.lineBetween(x1, y1, x2, y2);
  }
}

function drawPreview(g, state) {
  if (!state.preview) return;
  const plan = previewSlide(state, state.preview);
  const from = cellBox(state.size, state.player.x, state.player.y);
  const endpoint = cellBox(state.size, plan.impact?.x ?? plan.x, plan.impact?.y ?? plan.y);
  if (plan.steps > 0) {
    g.lineStyle(4, plan.pushBlocked ? COLORS.red : COLORS.cyan, 0.82);
    g.lineBetween(from.centerX, from.centerY, endpoint.centerX, endpoint.centerY);
    const radius = from.unit * (plan.collision ? 0.28 : 0.2);
    g.fillStyle(plan.pushBlocked ? COLORS.red : COLORS.cyan, 0.82);
    g.fillCircle(endpoint.centerX, endpoint.centerY, radius);
  }
}

function makeScene(Phaser) {
  return class InkwardScene extends Phaser.Scene {
    constructor() { super("inkward"); }
    create() {
      this.graphics = this.add.graphics();
      this.renderState = null;
      this.scale.on("resize", () => this.redraw());
      this.redraw();
    }
    updateState(state) {
      this.renderState = state;
      this.redraw();
    }
    redraw() {
      if (!this.graphics) return;
      const g = this.graphics;
      g.clear();
      drawSea(g);
      const state = this.renderState;
      if (!state) return;
      drawIsland(g, state);
      drawRocks(g, state);
      drawOrders(g, state);
      drawCore(g, state);
      state.enemies.forEach((enemy) => drawEnemy(g, state, enemy));
      drawPreview(g, state);
      drawPlayer(g, state);
    }
  };
}

export function createArenaView(parent) {
  const Phaser = window.Phaser;
  if (!Phaser) throw new Error("Phaser 3 did not load");
  const scene = makeScene(Phaser);
  const game = new Phaser.Game({
    type: Phaser.CANVAS,
    parent,
    backgroundColor: "#101820",
    scale: { mode: Phaser.Scale.RESIZE, width: WIDTH, height: HEIGHT },
    render: { antialias: true, pixelArt: false, roundPixels: true },
    scene,
  });
  return {
    update(state) {
      const active = game.scene.getScene("inkward");
      if (active?.sys?.isActive()) active.updateState(state);
    },
  };
}
