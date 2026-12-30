// Axial coordinates on a radius-two hex board. The two command bases cannot
// change allegiance. Neutral territory is not affected by a pulse.
export const hexes = [];
for (let r = -2; r <= 2; r++) for (let q = -2; q <= 2; q++) if (Math.abs(q + r) <= 2) hexes.push([q, r]);
export const home = 17,
  enemy = 1;
export const missions = [
  { name: "霜环", turns: 12, shelters: [5, 8], mines: [2, 10, 12, 14], enemy: [0, 1, 2, 4] },
  { name: "双极湾", turns: 14, shelters: [3, 6], mines: [4, 8, 10, 13], enemy: [0, 1, 2, 4, 5, 9] },
  {
    name: "静海边境",
    turns: 15,
    shelters: [0, 11, 7],
    mines: [5, 9, 12, 15],
    enemy: [0, 1, 2, 3, 4, 5, 6],
  },
];
export function distance(i, j) {
  const [q, r] = hexes[i],
    [a, b] = hexes[j];
  return Math.max(Math.abs(q - a), Math.abs(r - b), Math.abs(q + r - a - b));
}
export const neighbors = hexes.map((_, i) => hexes.map((_, j) => j).filter((j) => distance(i, j) === 1));
export const codes = hexes.map(
  (p, i) => String.fromCharCode(67 + p[1]) + (hexes.slice(0, i).filter((k) => k[1] === p[1]).length + 1),
);
export function begin(id = 0) {
  const m = missions[id];
  const owner = hexes.map((_, i) => (i === home ? 1 : m.enemy.includes(i) ? -1 : 0));
  return {
    id,
    unit: home,
    owner,
    visible: [home, enemy, ...neighbors[home], ...neighbors[enemy]],
    rescued: [],
    power: 7,
    industry: 0,
    hull: 3,
    left: m.turns,
    phase: "plan",
    message: "金色信号是待救生舱。点相邻地块预览，再确认推进。",
  };
}
export function economy(s) {
  const territory = s.owner.filter((q) => q === 1).length;
  const mines = missions[s.id].mines.filter((i) => s.owner[i] === 1).length;
  const tax = Math.floor(territory / 4);
  return { territory, mines, tax, output: Math.max(1, 2 + mines + s.industry - tax) };
}
function reveal(s, i) {
  s.visible = Array.from(new Set([...s.visible, i, ...neighbors[i]]));
}
export function pending(s) {
  return missions[s.id].shelters.filter((i) => !s.rescued.includes(i));
}
export function intent(s) {
  if (s.phase !== "plan") return null;
  const targets = pending(s);
  const candidates = hexes
    .map((_, i) => i)
    .filter((i) => i !== home && s.owner[i] !== -1 && neighbors[i].some((j) => s.owner[j] === -1));
  function score(i) {
    const pod = targets.includes(i);
    return (
      (i === s.unit ? 17 : 0) +
      (pod ? 12 : 0) +
      (s.owner[i] === 1 ? 6 : 0) -
      distance(i, s.unit) * 1.9 -
      distance(i, home) * 0.6
    );
  }
  return candidates.sort((a, b) => score(b) - score(a) || a - b)[0] ?? null;
}
export function affected(s, i) {
  if (!Number.isInteger(i) || !s.visible.includes(i)) return [];
  return [i, ...neighbors[i]].filter(
    (j) => j !== home && j !== enemy && s.owner[j] !== 0 && s.visible.includes(j),
  );
}
export function price(s, id) {
  return s.owner[id] === 1 ? 1 : s.owner[id] === -1 ? 4 : 2;
}
export function allowed(s, kind, i) {
  if (s.phase !== "plan") return false;
  if (kind === "move") return i !== enemy && neighbors[s.unit].includes(i) && s.power >= price(s, i);
  if (kind === "pulse") return s.power >= 3 && affected(s, i).some((j) => s.owner[j] === -1);
  if (kind === "build") return s.industry < 3 && s.power >= 5;
  return kind === "rest";
}
export function act(s, kind, i) {
  if (!allowed(s, kind, i)) return false;
  const strike = intent(s),
    m = missions[s.id];
  let msg;
  if (kind === "move") {
    s.power -= price(s, i);
    s.unit = i;
    s.owner[i] = 1;
    reveal(s, i);
    msg = "占领 " + codes[i] + "。";
    if (pending(s).includes(i)) {
      s.rescued.push(i);
      msg = "已接回 " + codes[i] + " 生舱。";
    }
  } else if (kind === "pulse") {
    const cells = affected(s, i);
    for (const j of cells) s.owner[j] *= -1;
    msg = "联动翻转 " + cells.length + " 个据点。";
  } else if (kind === "build") {
    s.industry++;
    s.power -= 5;
    msg = "反应堆扩建，每回合多产 1 能源。";
  } else {
    s.power = Math.min(14, s.power + 4);
    msg = "舰队整备，补充 4 能源。";
  }
  s.left--;
  // Home extraction precedes the opposing strike and the turn limit.
  if (s.unit === home && s.rescued.length === m.shelters.length) {
    s.phase = "won";
    s.message = "全员登舰，撤离成功。";
    return true;
  }
  if (strike !== null && neighbors[strike].some((j) => s.owner[j] === -1)) {
    s.owner[strike] = -1;
    if (strike === s.unit) {
      s.hull--;
      msg += "舰体受损，护甲 −1。";
    } else msg += "对手进占 " + codes[strike] + "。";
  } else if (strike !== null) msg += "对手补给线被切断。";
  s.power = Math.min(14, s.power + economy(s).output);
  s.message = msg;
  if (!s.hull || !s.left) {
    s.phase = "lost";
    s.message = !s.hull ? "护甲耗尽，救援舰失联。" : "撤离窗口关闭，未能按时返航。";
  }
  return true;
}
export function restore(raw) {
  if (
    !raw ||
    !Number.isInteger(raw.id) ||
    !missions[raw.id] ||
    !Number.isInteger(raw.unit) ||
    !hexes[raw.unit] ||
    raw.unit === enemy
  )
    return null;
  if (
    !Array.isArray(raw.owner) ||
    raw.owner.length !== hexes.length ||
    raw.owner.some((x) => ![-1, 0, 1].includes(x)) ||
    raw.owner[home] !== 1 ||
    raw.owner[enemy] !== -1
  )
    return null;
  if (
    !Array.isArray(raw.visible) ||
    raw.visible.some((i) => !Number.isInteger(i) || !hexes[i]) ||
    !raw.visible.includes(raw.unit)
  )
    return null;
  if (
    !Array.isArray(raw.rescued) ||
    raw.rescued.some((i) => !missions[raw.id].shelters.includes(i)) ||
    new Set(raw.rescued).size !== raw.rescued.length
  )
    return null;
  for (const [v, max] of [
    [raw.left, missions[raw.id].turns],
    [raw.hull, 3],
    [raw.industry, 3],
    [raw.power, 14],
  ])
    if (!Number.isInteger(v) || v < 0 || v > max) return null;
  if (!["plan", "won", "lost"].includes(raw.phase)) return null;
  return structuredClone(raw);
}
