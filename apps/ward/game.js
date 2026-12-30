export const sites = [
  [-5.62, 0],
  [-3.14, -2.21],
  [-3.14, 2.21],
  [0, -3.24],
  [0, 0],
  [0, 3.24],
  [3.14, -2.21],
  [3.14, 2.21],
  [5.62, 0],
];
export const routes = [
  [0, 1, 1],
  [0, 2, 2],
  [1, 3, 2],
  [1, 4, 2],
  [2, 4, 1],
  [2, 5, 2],
  [3, 6, 2],
  [4, 6, 3],
  [4, 7, 2],
  [5, 7, 2],
  [6, 8, 1],
  [7, 8, 1],
  [3, 4, 2],
  [4, 5, 2],
];
export const chapters = [
  { name: "初月", flowers: [3], danger: [[2], [4], [7], [6], [1]], mana: 6, budget: 6 },
  { name: "清露", flowers: [2, 4], danger: [[1], [4], [3], [7], [5], [1]], mana: 4, budget: 7 },
  {
    name: "寒潭",
    flowers: [3, 5],
    danger: [
      [2, 4],
      [0, 4],
      [5, 6],
      [1, 2],
      [0, 8],
      [4, 7],
    ],
    mana: 7,
    budget: 9,
  },
  {
    name: "迷雾",
    flowers: [1, 4, 7],
    danger: [
      [1, 2],
      [6, 7],
      [3, 4],
      [2, 5],
      [4, 7],
      [5, 8],
    ],
    mana: 2,
    budget: 8,
  },
  {
    name: "盈月",
    flowers: [1, 2, 3, 5],
    danger: [
      [2, 3],
      [0, 5],
      [3, 4],
      [6, 8],
      [2, 7],
      [4, 5],
    ],
    mana: 4,
    budget: 11,
  },
];
export const storm = (s) => chapters[s.level].danger[s.round % chapters[s.level].danger.length];
export function create(level = 0) {
  return {
    level,
    status: "build",
    here: 0,
    mana: chapters[level].mana,
    bridges: [],
    bloom: [],
    forge: false,
    round: 0,
    history: [],
    event: "",
  };
}
export function links(s) {
  const result = [];
  routes.forEach(([a, b, price], id) => {
    if (a !== s.here && b !== s.here) return;
    const to = s.here === a ? b : a,
      built = s.bridges.includes(id),
      cost = Math.max(1, price - Number(s.forge));
    result.push({
      id,
      to,
      cost,
      built,
      risk: storm(s).includes(to),
      enabled: s.status === "build" ? !built && s.mana >= cost : s.status === "sail" && built,
    });
  });
  return result.sort((a, b) => a.to - b.to);
}
export function act(s, choice) {
  if (s.status === "build") {
    if (choice === "charge") {
      s.mana += 2;
      s.event = "charge";
    } else if (choice === "forge") {
      if (s.forge || s.mana < 1) return false;
      s.forge = true;
      s.mana--;
      s.event = "forge";
    } else {
      const edge = links(s).find((e) => e.to === choice && e.enabled);
      if (!edge) return false;
      s.mana -= edge.cost;
      s.bridges.push(edge.id);
      s.event = "build";
    }
    s.status = "sail";
  } else if (s.status === "sail") {
    if (choice === "dodge") s.event = "safe";
    else {
      const edge = links(s).find((e) => e.to === choice && e.enabled);
      if (!edge) return false;
      if (edge.risk) {
        s.status = "lost";
        s.event = "storm";
        s.history.push(choice);
        return true;
      }
      s.here = choice;
      s.event = "sail";
      if (chapters[s.level].flowers.includes(choice) && !s.bloom.includes(choice)) {
        s.bloom.push(choice);
        s.mana++;
        s.event = "bloom";
      }
    }
    s.round++;
    s.status =
      s.here === 8 && s.bloom.length === chapters[s.level].flowers.length
        ? "won"
        : s.round >= chapters[s.level].budget
          ? "lost"
          : "build";
  } else return false;
  s.history.push(choice);
  return true;
}
export function resume(level, history) {
  if (
    !Number.isInteger(level) ||
    !chapters[level] ||
    !Array.isArray(history) ||
    history.length > 2 * chapters[level].budget
  )
    return;
  const s = create(level);
  for (const move of history) if (!act(s, move)) return;
  return s;
}
