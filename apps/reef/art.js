import { WIDTH, HEIGHT, UNIT, landing } from "./game.js";

const colors = {
  I: ["#43f7fa","#18bbd9","#0869ab","#ddffff"],
  J: ["#78aaff","#5380fa","#263ab4","#d7eeff"],
  S: ["#78ffbc","#2ad69a","#0b8a79","#e1ffcb"],
  O: ["#ffeb75","#ffbd38","#bd5b23","#ffffda"],
  L: ["#ffac59","#ff8046","#be3a2a","#fff1bd"],
  T: ["#da9bff","#b464f6","#632ec8","#fce8ff"],
  Z: ["#ff8fb7","#f24b86","#ae2558","#ffe9ec"],
};
const cell = 10;

// Neighbours of the same tile share a bevel. This still works after partial clears.
function paint(ctx, grid, kind, ghost = false) {
  grid.forEach((row, j) => row.forEach((tile, i) => {
    if (tile == null) return;
    const [light, mid, dark, shine] = colors[kind || tile.kind];
    const x = i * cell, y = j * cell;
    const above = grid[j - 1] && grid[j - 1][i];
    const below = grid[j + 1] && grid[j + 1][i];
    function fill(color, dx = 0, dy = 0, w = cell, h = cell) {
      ctx.fillStyle = color;
      ctx.fillRect(x + dx, y + dy, w, h);
    }
    if (ghost) {
      fill(mid + "3d", 1, 1, 9, 9);
      if (above == null) fill(light, 0, 0, 7, 3);
      if (below == null) fill(light, 0, 7, 7, 3);
      if (row[i - 1] == null) fill(light, 0, 0, 3, 7);
      if (row[i + 1] == null) fill(light, 7, 0, 3, 7);
      return;
    }
    fill(mid);
    fill(light, 0, 0, 10, 2);
    fill(light, 0, 0, 2, 10);
    fill(dark, 9, 0, 1, 10);
    fill(dark, 0, 9, 10, 1);
    if (above !== tile) {
      fill(shine, 0, 0, 10, 4);
      fill(light, 0, 4, 10, 4);
    }
    if (row[i - 1] !== tile) {
      fill(light, 0, 0, 5, 10);
      fill(shine, 0, 0, 2, 10);
      if (above !== tile) fill("#ffffff", 2, 2, 7, 7);
    }
    if (row[i + 1] !== tile) {
      fill(dark, 5, 0, 5, 10);
      fill("#071336", 8, 0, 2, 10);
    }
    if (below !== tile) {
      fill(dark, 0, 4, 10, 6);
      fill("#071336", 0, 8, 10, 2);
    }
  }));
}

function drawPiece(ctx, p, x, y, ghost = false) {
  const grid = Array.from({length: p.h}, () => []);
  for (const c of p.cells) grid[c.y][c.x] = c.tile;
  ctx.save();
  ctx.translate(x * cell, y * cell);
  paint(ctx, grid, p.kind, ghost);
  for (const c of p.cells) {
    if (!c.edge) continue;
    ctx.strokeStyle = ghost ? "#fff0a866" : "#fff0a8";
    ctx.lineWidth = 2;
    ctx.strokeRect(c.x * cell + 1, c.y * cell + 1, cell - 2, cell - 2);
  }
  ctx.restore();
}

export function preview(canvas, p) {
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  const scale = Math.min(canvas.width / 280, canvas.height / ((p.h + 1) * cell));
  ctx.translate((canvas.width - p.w * cell * scale) / 2, (canvas.height - p.h * cell * scale) / 2);
  ctx.scale(scale, scale);
  drawPiece(ctx, p, 0, 0);
  ctx.restore();
}

function water(ctx) {
  const { width, height } = ctx.canvas;
  const shade = ctx.createLinearGradient(0, 0, 0, height);
  shade.addColorStop(0, "#092554");
  shade.addColorStop(1, "#040f30");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < WIDTH; i++) {
    for (let j = 0; j < HEIGHT; j++) {
      ctx.fillStyle = "#90deff21";
      ctx.fillRect(i * cell, j * cell, 1.5, 1.5);
    }
  }
  ctx.fillStyle = "#3d609a60";
  for (let x = 0; x < width; x += UNIT * cell) ctx.fillRect(x, 0, 2, height);
  for (let y = 0; y < height; y += UNIT * cell) ctx.fillRect(0, y, width, 2);
}

// Redraw the static layer only when a piece settles.
export function renderer(canvas) {
  const ctx = canvas.getContext("2d");
  const base = document.createElement("canvas");
  base.width = canvas.width;
  base.height = canvas.height;
  const bg = base.getContext("2d");
  let lastBoard, danger = false;
  return (s, dim, flash, projected) => {
    if (lastBoard !== s.board) {
      water(bg);
      paint(bg, s.board);
      const top = s.board.findIndex(r => r.some(Boolean));
      danger = top >= 0 && top < UNIT * 4;
      lastBoard = s.board;
    }
    ctx.drawImage(base, 0, 0);
    if (danger && !s.over) {
      const lineY = UNIT * 4 * cell;
      ctx.fillStyle = "rgba(255,96,118,0.12)";
      ctx.fillRect(0, 0, canvas.width, lineY);
      ctx.fillStyle = "rgba(255,126,142,0.85)";
      for (let x = 0; x < canvas.width; x += 24) ctx.fillRect(x, lineY - 2, 14, 3);
    }
    if (!s.over) {
      const bottom = landing(s);
      if (bottom > s.y) drawPiece(ctx, s.active, s.x, bottom, true);
      drawPiece(ctx, s.active, s.x, s.y);
    }
    // Indicate exactly which small rows will clear if the player drops now.
    if (projected && !s.over) {
      ctx.fillStyle = "#9cffe92b";
      for (const y of projected.rows) ctx.fillRect(0, y * cell, canvas.width, cell);
      ctx.fillStyle = "#eeff99";
      for (const y of projected.rows) {
        ctx.fillRect(0, y * cell, 7, cell);
        ctx.fillRect(canvas.width - 7, y * cell, 7, cell);
      }
    }
    if (flash > 0) {
      ctx.fillStyle = 'rgba(179,255,250,' + flash * 0.8 + ')';
      for (const y of s.cleared) ctx.fillRect(0, y * cell, canvas.width, cell);
    }
    if (dim) {
      ctx.fillStyle = "#030d30cb";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  };
}
