// Coordinates use a 100 × 100 viewBox. Each shore pair carries mail in one tide.
export const islands = [
  [14, 20],
  [49, 12],
  [84, 23],
  [22, 48],
  [57, 45],
  [88, 55],
  [12, 79],
  [49, 87],
  [79, 82],
];
export const routes = [
  [0, 1, 1],
  [1, 2, 0],
  [0, 3, 0],
  [1, 4, 0],
  [2, 5, 1],
  [3, 4, 1],
  [4, 5, 0],
  [3, 6, 0],
  [4, 7, 1],
  [5, 8, 0],
  [6, 7, 0],
  [7, 8, 1],
  [5, 7, 1],
];
export const start = { served: [0], left: 3, tide: 0, status: "playing" };
function neighbors(k, tide) {
  return routes.flatMap(([a, b, t]) =>
    tide !== undefined && t !== tide ? [] : a === k ? [b] : b === k ? [a] : [],
  );
}
export function options(s) {
  return islands
    .map((_, k) => k)
    .filter(
      (k) =>
        s.status === "playing" &&
        !s.served.includes(k) &&
        neighbors(k).some((i) => s.served.includes(i)),
    );
}
export function move(s, k) {
  if (!options(s).includes(k)) return s;
  const served = [...new Set([...s.served, k, ...neighbors(k, s.tide)])];
  const left = s.left - 1;
  return {
    served,
    left,
    tide: 1 - s.tide,
    status:
      served.length === islands.length ? "won" : left ? "playing" : "lost",
  };
}

// Recompute the result before including a saved route in the local report.
export function replay(path) {
  let state = start;
  for (const k of path) {
    const next = move(state, k);
    if (next === state) throw Error("路线包含非法操作");
    state = next;
  }
  return state.status;
}
