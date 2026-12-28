// Directions clockwise from east. A switch can rotate several mirrors at once.
export const cols = 7,
  rows = 5;
const dx = [1, 0, -1, 0],
  dy = [0, 1, 0, -1];
export function trace(board, bits, source) {
  const [first, dir] = source;
  let x = first % cols,
    y = Math.floor(first / cols),
    d = dir;
  const points = [[x - dx[d] * 0.75, y - dy[d] * 0.75]],
    used = [],
    seen = new Set();
  while (x >= 0 && x < cols && y >= 0 && y < rows) {
    const pos = x + y * cols,
      key = 4 * pos + d;
    if (seen.has(key)) return { points, used, exit: -1 };
    seen.add(key);
    const mirror = board.cells.indexOf(pos);
    if (mirror >= 0) {
      used.push(mirror);
      points.push([x, y]);
      d ^= bits & (1 << mirror) ? 1 : 3;
    }
    x += dx[d];
    y += dy[d];
  }
  x -= dx[d];
  y -= dy[d];
  points.push([x + 0.75 * dx[d], y + 0.75 * dy[d]]);
  return { points, used, exit: (x + y * cols) * 4 + d };
}
export function turn(board, bits, i) {
  if (!Number.isInteger(i) || i < 0 || i >= board.cells.length) return bits;
  const group = board.pairs.find((a) => a.includes(i)) ?? [i];
  return group.reduce((n, k) => n ^ (1 << k), bits);
}
export function beams(board, bits) {
  return board.sources.map((src, i) => {
    const beam = trace(board, bits, src);
    return { ...beam, hit: beam.exit === board.targets[i] };
  });
}
export const boards = [
  {
    cells: [33, 12, 30, 16, 6, 2, 1],
    sources: [
      [14, 0],
      [20, 2],
    ],
    pairs: [],
    targets: [137, 114],
    start: 79,
    limit: 3,
  },
  {
    cells: [0, 8, 30, 14, 1, 28, 2, 24, 22],
    sources: [
      [14, 0],
      [20, 2],
    ],
    pairs: [],
    targets: [52, 2],
    start: 332,
    limit: 4,
  },
  {
    cells: [0, 4, 24, 32, 15, 34, 14, 30, 1, 22],
    sources: [
      [0, 0],
      [20, 2],
    ],
    pairs: [[0, 1]],
    targets: [15, 121],
    start: 359,
    limit: 4,
  },
  {
    cells: [21, 0, 34, 6, 14, 27, 5, 32, 33, 1, 20],
    sources: [
      [0, 0],
      [20, 2],
    ],
    pairs: [[0, 1]],
    targets: [113, 108],
    start: 1762,
    limit: 5,
  },
  {
    cells: [9, 30, 17, 2, 25, 24, 13, 27, 1, 20, 8, 4],
    sources: [
      [0, 0],
      [6, 2],
    ],
    pairs: [
      [0, 2],
      [1, 3],
    ],
    targets: [136, 129],
    start: 1732,
    limit: 5,
  },
  {
    cells: [29, 7, 5, 4, 12, 19, 10, 15, 14, 28, 21, 20, 34],
    sources: [
      [7, 0],
      [13, 2],
    ],
    pairs: [
      [0, 2],
      [1, 3],
    ],
    targets: [133, 129],
    start: 1384,
    limit: 6,
  },
];
