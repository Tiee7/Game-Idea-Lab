// A plant is a 5 x 5 induced graph. Orthogonal neighbours are physically
// joined; a full order alone does not guarantee that coolant can circulate.
export const letters = "ABCDE";
export function label(index) {
  return letters[index % 5] + (Math.floor(index / 5) + 1);
}
export function cell(name) {
  return letters.indexOf(name[0]) + 5 * (Number(name[1]) - 1);
}
export const indices = Array.from({ length: 25 }, (_, i) => i);
const adj = indices.map((i) =>
  indices.filter(
    (n) => Math.abs(n - i) === 5 || (Math.abs(n - i) === 1 && Math.floor(i / 5) === Math.floor(n / 5)),
  ),
);
export function neighbors(i) {
  return adj[i];
}
export const cases = [
  {
    title: "午夜冷却",
    serial: "01",
    date: "11.18",
    unit: "南堤冷轧厂",
    lead: "有人在夜班关停了冷却泵。责任人当时在岗，且持有故障柜的专用工具。",
    clues: [
      ["跳闸纸带", "冷却泵在 23:47 整停机。"],
      ["柜门压痕", "门闩上仅有蓝柄工具留下的漆屑。"],
    ],
    roster: [
      ["郭云", "23:10 至 23:55 在岗，领用黄柄工具。"],
      ["柳平", "23:35 至 00:15 在岗，领用蓝柄工具。"],
      ["程莘", "00:05 至 00:45 在岗，领用蓝柄工具。"],
    ],
    answer: 1,
    reason: "郭云的工具是黄柄。程莘在故障发生后才接班。柳平同时符合停机时间和工具痕迹。",
    rows: [3, 4, 2, 4, 3],
    cols: [3, 4, 2, 4, 3],
    fixed: ["B1", "D5", "A3", "E3"],
    seals: ["C1", "C5"],
    locks: ["B5", "E2", "C3", "A4", "D2", "B1", "D4", "B2", "A1", "C5", "E1", "C1", "A2", "D5"],
  },
  {
    title: "失踪的配重",
    serial: "02",
    date: "11.21",
    unit: "青砾机造厂",
    lead: "违规拆走一块配重后，旧机组被迫停机。找出实际承运这块配重的叉车班长。",
    clues: [
      ["地磅读数", "拆走的配重净重 840 千克，整块装在一辆车上。"],
      ["轮胎拓印", "出口只留下一组菱形胎纹。"],
    ],
    roster: [
      ["齐远", "所驾车辆额定载重 700 千克，菱形轮胎。"],
      ["韦原", "所驾车辆额定载重 1200 千克，条形轮胎。"],
      ["白卉", "所驾车辆额定载重 900 千克，菱形轮胎。"],
    ],
    answer: 2,
    reason: "站内车辆超载即锁止。齐远的车无法起步，韦原的胎纹不符，白卉的车可运走配重并留下菱形印。",
    condition: "车辆超载将立即锁止。",
    rows: [3, 4, 3, 3, 3],
    cols: [3, 4, 3, 3, 3],
    fixed: ["A1", "E2", "B3"],
    seals: ["A2", "C5"],
    locks: ["D5", "B1", "C2", "A3", "B5", "E4", "A1", "D2", "B4", "E3", "D4", "C3", "D2"],
  },
  {
    title: "返工指令",
    serial: "03",
    date: "12.03",
    unit: "东汊装配厂",
    lead: "一张伪造的返工单让整条产线停摆。核对送单人的身份和路程，还原送单经过。",
    clues: [
      ["收发登记", "从签出到送达共 9 分钟，途中核验用去 2 分钟。"],
      ["门房回执", "送单人进门时出示了临时证。"],
    ],
    roster: [
      ["江禾", "持临时证，直达通道步行 7 分钟。"],
      ["吴工", "持正式证，直达通道步行 7 分钟。"],
      ["沈岑", "持临时证，直达通道步行 9 分钟。"],
    ],
    answer: 0,
    reason: "扣除核验耗时，步行恰为 7 分钟。吴工持正式证，沈岑还需多走两分钟，只有江禾符合全部记录。",
    condition: "所有人沿各自直达通道步行送单。",
    rows: [4, 3, 3, 3, 3],
    cols: [4, 3, 3, 3, 3],
    fixed: ["B1", "E3", "C5"],
    seals: ["C1", "A4"],
    locks: ["A3", "A5", "A2", "D3", "B5", "C4", "E1", "A5", "D1", "C3", "E2", "C5", "B2"],
  },
];
export function create(index = 0) {
  const file = cases[index];
  return {
    index,
    pipes: file.fixed.map(cell),
    seals: file.seals.map(cell),
    status: "build",
    turn: 0,
    block: cell(file.locks[0]),
    capacity: 1,
    energy: 6,
    reason: "",
    accused: null,
  };
}
export function quota(s) {
  const rows = [0, 0, 0, 0, 0],
    cols = [0, 0, 0, 0, 0];
  for (const i of s.pipes) {
    rows[Math.floor(i / 5)]++;
    cols[i % 5]++;
  }
  return { rows, cols };
}
function degree(s, i) {
  return adj[i].reduce((d, n) => d + Number(s.pipes.includes(n)), 0);
}
export function loop(s) {
  if (!s.pipes.length || s.pipes.some((i) => degree(s, i) !== 2)) return false;
  const seen = new Set([s.pipes[0]]);
  for (const i of seen) for (const n of adj[i]) if (s.pipes.includes(n)) seen.add(n);
  return seen.size === s.pipes.length;
}
export function lock(s, offset = 0) {
  if (!offset) return s.block;
  // The rival first targets its patrol route. When we occupy it early the
  // rival switches to an exposed seal. A committed target cannot be retaken.
  const list = cases[s.index].locks;
  const preferred = cell(list[(s.turn + 1) % list.length]);
  if (!blocked(s, preferred)) return preferred;
  const options = moves(s);
  return options.find((i) => jump(s, i)) ?? options[0] ?? preferred;
}
// A surveyor launches from a built unit, lands on a free square and retrieves
// a seal in between. The source unit remains part of the production circuit.
export function jump(s, i) {
  if (!adj[i] || s.pipes.includes(i) || s.seals.includes(i)) return null;
  for (const middle of adj[i]) {
    if (!s.seals.includes(middle)) continue;
    const source = middle * 2 - i;
    if (adj[middle].includes(source) && s.pipes.includes(source)) return { source, middle };
  }
  return null;
}
export function blocked(s, i) {
  if (s.status !== "build" || !adj[i]) return "当前无法施工。";
  if (s.pipes.includes(i)) return "此处已有机组，可从这里派出勘查车。";
  if (s.seals.includes(i)) return "红色封条不能直接拆。请点封条另一侧的空位，派车越过取证。";
  if (lock(s) === i) return "对手封锁了 " + label(i) + "，下一回合再来。";
  const { rows, cols } = quota(s),
    file = cases[s.index],
    r = Math.floor(i / 5),
    c = i % 5;
  if (rows[r] >= file.rows[r] || cols[c] >= file.cols[c]) return "所在行或列已满。";
  if (degree(s, i) > 2 || adj[i].some((n) => s.pipes.includes(n) && degree(s, n) >= 2))
    return "此处会出现岔路，闭环要求每个机组只接两段。";
  if (!jump(s, i) && s.energy < 3) return "电量不足。选择带箭头的空位，免费越过封条。";
  return "";
}
export function moves(s) {
  return indices.filter((i) => !blocked(s, i));
}

function settle(s) {
  const file = cases[s.index];
  const full = s.pipes.length === file.rows.reduce((a, b) => a + b, 0);
  if (full && !s.seals.length && loop(s)) {
    s.status = "deduce";
    return;
  }
  if (!moves(s).length) {
    s.status = "lost";
    s.reason = full
      ? "配额已满，回路却没有连成一圈。"
      : s.energy < 3
        ? "电量耗尽，也没有可以越过封条的勘查车。"
        : "已无合法空位。换个落点，或把对手下回合要封的格子提前接通。";
  }
}

export function place(s, i) {
  if (blocked(s, i)) return null;
  const leap = jump(s, i),
    planned = lock(s, 1);
  s.pipes.push(i);
  s.block = planned;
  if (leap) {
    s.seals = s.seals.filter((v) => v !== leap.middle);
    s.capacity++;
  } else s.energy -= 3;
  s.energy = Math.min(9, s.energy + s.capacity);
  s.turn++;
  settle(s);
  return { i, leap };
}

export function accuse(s, index) {
  if (s.status !== "deduce" || !cases[s.index].roster[index]) return false;
  s.accused = index;
  s.status = index === cases[s.index].answer ? "won" : "wrong";
  return true;
}

// Generate only rows satisfying the order, then verify column totals and
// the single-cycle invariant. Recovery suggestions use legal game actions,
// including energy changes and the rival's actual countermoves.
const diagrams = new Map();
function layouts(index) {
  if (diagrams.has(index)) return diagrams.get(index);
  const f = cases[index],
    fixed = f.fixed.map(cell),
    list = [];
  const rowChoices = f.rows.map((wanted, r) => {
    const options = [];
    for (let mask = 1; mask < 32; mask++) {
      const row = indices.slice(5 * r, 5 * r + 5).filter((i) => (mask >> i % 5) & 1);
      if (row.length === wanted && fixed.every((i) => Math.floor(i / 5) !== r || row.includes(i)))
        options.push(row);
    }
    return options;
  });
  function add(r, pipes, cols) {
    if (r === 5) {
      if (loop({ pipes })) list.push(pipes);
      return;
    }
    for (const row of rowChoices[r]) {
      const total = cols.map((n, c) => n + Number(row.includes(r * 5 + c)));
      if (total.some((n, c) => n > f.cols[c] || n + 4 - r < f.cols[c])) continue;
      add(r + 1, pipes.concat(row), total);
    }
  }
  add(0, [], [0, 0, 0, 0, 0]);
  diagrams.set(index, list);
  return list;
}
export function hint(s) {
  const seen = new Set();
  function route(game, target) {
    if (game.status === "deduce") return true;
    if (game.status !== "build") return null;
    const key =
      game.pipes.reduce((n, i) => n | (1 << i), 0) +
      "/" +
      game.seals +
      "/" +
      game.energy +
      "/" +
      game.block;
    if (seen.has(key)) return null;
    seen.add(key);
    const choices = moves(game).filter((i) => target.includes(i));
    choices.sort((a, b) => Number(!!jump(game, b)) - Number(!!jump(game, a)));
    for (const i of choices) {
      const copy = { ...game, pipes: game.pipes.slice() };
      place(copy, i);
      if (route(copy, target) !== null) return i;
    }
    return null;
  }
  for (const target of layouts(s.index)) {
    if (s.pipes.some((i) => !target.includes(i))) continue;
    seen.clear();
    const next = route(s, target);
    if (next !== null && next !== true) return next;
  }
  return null;
}
