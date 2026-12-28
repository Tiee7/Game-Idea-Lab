const wrap = x => ((x % 60) + 60) % 60;

export function shift(track, dx) {
  track.offset = wrap(track.offset + dx);
}

export function aligned({mask, offset}) {
  return mask.every((gap, x) => gap === mask[wrap(x + offset)]);
}

function scramble(track, index) {
  // Repeated gaps have several solutions. Stay within half a period of one.
  let period = 1;
  while (period < 60 && !aligned({mask: track.mask, offset: period})) period++;
  const distance = Math.min(Math.floor(period / 2), 5 + (track.rows[0] + index * 7) % 11);
  shift(track, index % 2 ? -distance : distance);
}

export function puzzle(board) {
  const counts = board.map(row => row.filter(Boolean).length);
  let sum = 0, best = 0, end = 0;
  for (let y = 0; y < counts.length; y++) {
    sum += counts[y];
    if (y >= 6) sum -= counts[y - 6];
    if (sum >= best) {
      best = sum;
      end = y;
    }
  }
  if (!best) return null;

  const rows = [], groups = new Map();
  for (let y = Math.max(0, end - 5); y <= end; y++) {
    if (!counts[y]) continue;
    rows.push(y);
    const mask = Array.from(board[y], cell => !cell);
    const key = mask.map(Number).join("");
    if (!groups.has(key)) groups.set(key, {mask, rows: [], offset: 0});
    groups.get(key).rows.push(y);
  }
  const tracks = [...groups.values()];
  tracks.forEach(scramble);
  return {rows, tracks};
}
