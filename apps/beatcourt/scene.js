const WIDTH = 800;
const HEIGHT = 620;
const COLORS = {
  ink: 0x07131a,
  deep: 0x0c1d23,
  tile: 0x164047,
  tileLight: 0x28616a,
  tileDark: 0x0c2930,
  gold: 0xf0bd69,
  coral: 0xff654f,
  aqua: 0x71e5d0,
  white: 0xf1f5e9,
  muted: 0x91b2b2,
};

function tileWidth(size) {
  return Math.min(140, 700 / size);
}

function cellPoint(state, x, y) {
  const tileW = tileWidth(state.size);
  const tileH = tileW * 0.53;
  return {
    x: WIDTH / 2 + (x - y) * tileW / 2,
    y: 310 + (x + y - (state.size - 1)) * tileH / 2,
    tileW,
    tileH,
  };
}

function polygon(graphics, points, fill, alpha = 1, stroke = null, lineWidth = 1) {
  graphics.fillStyle(fill, alpha);
  graphics.beginPath();
  graphics.moveTo(points[0][0], points[0][1]);
  for (const [x, y] of points.slice(1)) graphics.lineTo(x, y);
  graphics.closePath();
  graphics.fillPath();
  if (stroke !== null) {
    graphics.lineStyle(lineWidth, stroke, Math.min(1, alpha + 0.18));
    graphics.strokePath();
  }
}

function diamond(point, inset = 0) {
  const w = point.tileW / 2 - inset;
  const h = point.tileH / 2 - inset * 0.45;
  return [[point.x, point.y - h], [point.x + w, point.y], [point.x, point.y + h], [point.x - w, point.y]];
}

function drawBackground(g, state) {
  g.fillGradientStyle(0x071219, 0x071219, 0x10272a, 0x09171e, 1);
  g.fillRect(0, 0, WIDTH, HEIGHT);
  for (let i = 0; i < 44; i++) {
    const x = (i * 151 + 39) % WIDTH;
    const y = (i * 83 + 17) % HEIGHT;
    const alpha = 0.1 + (i % 4) * 0.035;
    g.fillStyle(i % 3 ? COLORS.aqua : COLORS.gold, alpha);
    g.fillCircle(x, y, i % 9 === 0 ? 2.2 : 1.15);
  }
  g.lineStyle(1, 0x245156, 0.23);
  for (let y = 0; y < HEIGHT; y += 38) g.lineBetween(0, y, WIDTH, y);
  g.lineStyle(1, 0x1b444a, 0.16);
  for (let x = 0; x < WIDTH; x += 58) g.lineBetween(x, 0, x, HEIGHT);

  const boardW = state.size * tileWidth(state.size);
  const boardH = boardW * 0.53;
  const center = [WIDTH / 2, 310];
  polygon(g, [[center[0], center[1] - boardH / 2 - 20], [center[0] + boardW / 2 + 52, center[1]], [center[0], center[1] + boardH / 2 + 20], [center[0] - boardW / 2 - 52, center[1]]], 0x0d242a, 0.58, 0x38808a, 2);
  g.lineStyle(1, COLORS.aqua, 0.2);
  g.strokeEllipse(WIDTH / 2, HEIGHT - 4, 388, 118);
  g.strokeEllipse(WIDTH / 2, HEIGHT - 4, 310, 88);
}

function drawTile(g, state, x, y) {
  const point = cellPoint(state, x, y);
  const cell = state.cells.find((entry) => entry.x === x && entry.y === y);
  const top = diamond(point);
  const side = [[top[1][0], top[1][1]], [top[2][0], top[2][1]], [top[2][0], top[2][1] + 12], [top[1][0], top[1][1] + 12]];
  const left = [[top[2][0], top[2][1]], [top[3][0], top[3][1]], [top[3][0], top[3][1] + 12], [top[2][0], top[2][1] + 12]];
  polygon(g, left, 0x0a2228, 0.98, 0x19434b, 1);
  polygon(g, side, 0x102b31, 1, 0x1b454d, 1);
  const base = cell?.danger ? 0x532f35 : cell?.mirror ? 0x19484b : 0x164047;
  polygon(g, top, base, 0.98, cell?.danger ? 0xb94a4b : cell?.mirror ? 0x5fcdb9 : 0x367079, 1.3);
  const inset = diamond(point, 5);
  polygon(g, inset, cell?.danger ? 0x812f38 : cell?.mirror ? 0x206e6c : 0x1d4e55, 0.68, null);
  g.lineStyle(1, 0x87c5bb, 0.13);
  g.lineBetween(point.x - point.tileW * 0.31, point.y, point.x + point.tileW * 0.31, point.y);

  if (cell?.danger) {
    g.fillStyle(COLORS.coral, 0.88);
    g.fillCircle(point.x, point.y - 1, 4.2);
    g.lineStyle(1.5, COLORS.coral, 0.82);
    g.strokeCircle(point.x, point.y - 1, 11);
    g.lineBetween(point.x - 9, point.y + 7, point.x + 8, point.y - 8);
  }
  if (cell?.mirror) {
    g.lineStyle(2.2, COLORS.aqua, 0.9);
    g.strokeCircle(point.x, point.y - 1, 12);
    g.fillStyle(0xcafaf0, 0.94);
    polygon(g, [[point.x, point.y - 10], [point.x + 7, point.y - 1], [point.x, point.y + 8], [point.x - 7, point.y - 1]], 0x9dfff0, 0.86, 0xd0fff8, 1);
  }
}

function drawTelegraph(g, state) {
  if (!state.intent) return;
  if (state.lastReflected) {
    for (const cell of state.lastReflected.cells) {
      const point = cellPoint(state, cell.x, cell.y);
      polygon(g, diamond(point, 5), 0xe0bc70, 0.16, 0xf3d88e, 1.2);
    }
  }
  for (let i = 0; i < state.intent.cells.length; i++) {
    const cell = state.intent.cells[i];
    const point = cellPoint(state, cell.x, cell.y);
    const pulse = state.intent.mirrored ? 0.2 : 0.12;
    polygon(g, diamond(point, 2), 0xff463e, 0.26 + pulse, 0xff7769, 2.4);
    g.lineStyle(2, 0xff9b80, 0.72);
    g.strokeCircle(point.x, point.y - 1, i === 0 ? 13 : 9);
    if (i === 0) {
      g.lineBetween(point.x - 18, point.y, point.x - 12, point.y);
      g.lineBetween(point.x + 12, point.y, point.x + 18, point.y);
      g.lineBetween(point.x, point.y - 18, point.x, point.y - 12);
      g.lineBetween(point.x, point.y + 12, point.x, point.y + 18);
    }
  }
}

function drawFighter(g, state, actor, isPlayer) {
  const point = cellPoint(state, actor.x, actor.y);
  const x = point.x;
  const y = point.y - 13;
  const primary = isPlayer ? COLORS.aqua : COLORS.coral;
  const dark = isPlayer ? 0x178e83 : 0xb43b38;
  g.fillStyle(0x02080a, 0.32);
  g.fillEllipse(x + 2, point.y + 5, 50, 21);
  polygon(g, [[x, point.y - 5], [x + 22, point.y + 4], [x, point.y + 13], [x - 22, point.y + 4]], isPlayer ? 0x195b5b : 0x60383b, 1, primary, 1.6);
  g.lineStyle(3, dark, 1);
  g.lineBetween(x - 6, y + 14, x - 9, y + 28);
  g.lineBetween(x + 6, y + 14, x + 9, y + 28);
  polygon(g, [[x - 13, y - 4], [x + 13, y - 4], [x + 11, y + 15], [x, y + 21], [x - 11, y + 15]], primary, 1, 0xdaf9ec, 1);
  polygon(g, [[x + 1, y - 1], [x + 13, y - 4], [x + 10, y + 14], [x + 1, y + 19]], dark, 0.82, null);
  g.fillStyle(isPlayer ? 0xe6fff7 : 0xffe4be, 1);
  g.fillCircle(x, y - 12, 8.5);
  g.fillStyle(isPlayer ? 0x103d43 : 0x50292f, 1);
  g.fillCircle(x + (isPlayer ? 2 : -2), y - 12, 2.4);
  g.lineStyle(3, primary, 0.94);
  g.lineBetween(x - 12, y + 1, x - 20, y + 7);
  g.lineBetween(x + 12, y + 1, x + 19, y - 8);
  g.lineStyle(2.4, isPlayer ? 0xe5f8e8 : 0xffc77b, 0.9);
  g.lineBetween(x + 18, y - 8, x + 27, y - 16);
  g.fillStyle(primary, 0.78);
  g.fillCircle(x, y - 12, 2.2);
  if (!isPlayer && actor.exposed) {
    g.lineStyle(2, 0xf0bd69, 0.85);
    g.strokeCircle(x, y - 18, 27);
    g.lineBetween(x - 17, y - 40, x - 25, y - 48);
    g.lineBetween(x + 18, y - 40, x + 26, y - 48);
  }
}

function drawLabels(scene, state) {
  for (const object of scene.labels) object.destroy();
  scene.labels = [];
  const p = cellPoint(state, state.player.x, state.player.y);
  const r = cellPoint(state, state.rival.x, state.rival.y);
  const player = scene.add.text(p.x - 34, p.y + 19, "断浪", { fontFamily: "Arial, sans-serif", fontSize: "14px", fontStyle: "bold", color: "#d8fff6", stroke: "#07151a", strokeThickness: 3 }).setOrigin(0.5);
  const rival = scene.add.text(r.x - 44, r.y + 19, state.rival.exposed ? "破绽" : "镜面武者", { fontFamily: "Arial, sans-serif", fontSize: "14px", fontStyle: "bold", color: state.rival.exposed ? "#f2c976" : "#ffd8bf", stroke: "#07151a", strokeThickness: 3 }).setOrigin(0.5);
  scene.labels.push(player, rival);
}

export function createArenaView(onCell = () => {}) {
  let current = null;
  class ArenaScene extends Phaser.Scene {
    constructor() {
      super("beatcourt-arena");
      this.labels = [];
      this.pauseLabel = null;
    }
    create() {
      this.g = this.add.graphics();
      this.input.on("pointerdown", (pointer) => {
        if (!current) return;
        const size = current.size;
        const tileW = tileWidth(size);
        const tileH = tileW * 0.53;
        const baseY = 310 - (size - 1) * tileH / 2;
        const dx = (pointer.worldX - WIDTH / 2) / (tileW / 2);
        const dy = (pointer.worldY - baseY) / (tileH / 2);
        const x = Math.round((dx + dy) / 2);
        const y = Math.round((dy - dx) / 2);
        if (!inside(size, x, y)) return;
        const point = cellPoint(current, x, y);
        const nx = Math.abs(pointer.worldX - point.x) / (point.tileW / 2);
        const ny = Math.abs(pointer.worldY - point.y) / (point.tileH / 2);
        if (nx + ny <= 1.1) onCell(x, y, current);
      });
      if (this.pendingState) {
        const state = this.pendingState;
        this.pendingState = null;
        this.draw(state);
      }
    }
    draw(state) {
      current = state;
      const g = this.g;
      g.clear();
      drawBackground(g, state);
      const tiles = [];
      for (let y = 0; y < state.size; y++) for (let x = 0; x < state.size; x++) tiles.push([x, y]);
      tiles.sort((a, b) => a[0] + a[1] - (b[0] + b[1]) || a[0] - b[0]);
      for (const [x, y] of tiles) drawTile(g, state, x, y);
      drawTelegraph(g, state);
      drawFighter(g, state, state.rival, false);
      drawFighter(g, state, state.player, true);
      drawLabels(this, state);
      if (state.phase === "paused") {
        g.fillStyle(0x061115, 0.58);
        g.fillRect(0, 0, WIDTH, HEIGHT);
        this.pauseLabel = this.add.text(WIDTH / 2, HEIGHT / 2, "PAUSED  /  节拍已冻结", { fontFamily: "Arial, sans-serif", fontSize: "24px", fontStyle: "bold", color: "#d5fff4", backgroundColor: "#0b282e", padding: { x: 18, y: 12 } }).setOrigin(0.5).setDepth(3);
      }
    }
  }
  const scene = new ArenaScene();
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: "world",
    width: WIDTH,
    height: HEIGHT,
    backgroundColor: "#071219",
    antialias: true,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: WIDTH, height: HEIGHT },
    scene,
  });
  return {
    update(state) {
      if (!scene.g) { scene.pendingState = state; return; }
      scene.pauseLabel?.destroy();
      scene.pauseLabel = null;
      scene.draw(state);
    },
    destroy() { game.destroy(true); },
  };
}
