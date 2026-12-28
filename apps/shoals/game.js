// Six island doors form a ring. A shared pearl travels with the active diver.
// The tide changes hands on every dive, so even a cheap detour has a cost.
export const marks = ["菱", "月", "日"];
export const glyphs = ["◇", "☾", "☀"];
export const layers = ["蓝帘礁", "流萤渊", "落星庭", "无光井", "回声窟"];
export const relics = [
  { name: "活泉", detail: "用 5 氧换每次潜入多产 1 氧，上限为 2" },
  { name: "鲸囊", detail: "立即恢复 6 氧，上限为 14" },
  { name: "珊瑚冠", detail: "每次潜入多得 35 分，可以叠加" },
];
export const loot = [
  { hint: "气泡", label: "回氧 2", air: 2, points: 0 },
  { hint: "微光", label: "琥珀 +110 分", air: 0, points: 110 },
  { hint: "气泡", label: "蓝晶 +60 分 · 回氧 1", air: 1, points: 60 },
  { hint: "微光", label: "古珠 +45 分 · 回氧 1", air: 1, points: 45 },
];
export function generate(seed, layer) {
  let state = seed * 1231 + layer * 6521;
  const step = () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(step() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  const symbols = shuffle([0, 1, 2, 0, 1, 2]),
    items = shuffle([0, 1, 2, 3, 1, layer < 2 ? 0 : 2]);
  const harsh = new Set(shuffle([0, 1, 2, 3, 4, 5]).slice(0, layer + 1));
  return symbols.map((mark, i) => ({ mark, item: items[i], deep: harsh.has(i) }));
}
export function begin(seed = 1) {
  return {
    seed,
    layer: 0,
    position: null,
    claimed: [],
    scan: [false, false],
    revealed: [],
    air: 9,
    score: 0,
    gear: [0, 0, 0],
    phase: "dive",
    message: "选一座礁岛，确认潜入前可以使用声呐。",
  };
}
export function player(s) {
  return s.claimed.length % 2;
}
export function set(s) {
  return s.claimed
    .slice(s.claimed.length - (s.claimed.length % 3))
    .map((i) => generate(s.seed, s.layer)[i].mark);
}
export function yieldOxygen(s) {
  return 1 + s.gear[0];
}
export function routes(s) {
  const found = new Set(set(s));
  return generate(s.seed, s.layer).map(({ mark, item, deep }, i) => {
    const delta = s.position === null ? 0 : (i - s.position + 6) % 6;
    const distance = Math.min(delta, 6 - delta);
    const upstream = player(s) === 0 ? delta > 3 : delta < 3 && delta > 0;
    const cost = Math.max(1, distance) + Number(upstream) + Number(deep);
    const done = s.claimed.includes(i),
      conflict = found.has(mark);
    return {
      i,
      mark,
      cost,
      upstream,
      deep,
      done,
      conflict,
      hint: loot[item].hint,
      reward: s.revealed.includes(i) || done ? loot[item].label : null,
      valid: s.phase === "dive" && !done && !conflict && cost <= s.air,
    };
  });
}
export function scan(s, i) {
  if (!Number.isInteger(i) || !routes(s)[i]?.valid || s.scan[player(s)] || s.revealed.includes(i))
    return false;
  s.scan[player(s)] = true;
  s.revealed.push(i);
  s.message = "声呐识别出" + routes(s)[i].reward + "，可以改选其他礁岛。";
  return true;
}
function check(s) {
  if (s.phase === "dive" && !routes(s).some((q) => q.valid)) {
    s.phase = "lost";
    s.message = "没有氧气可达且印记不重复的礁岛，母珠失去保护。";
  }
}
export function dive(s, i) {
  if (!Number.isInteger(i)) return false;
  const entry = routes(s)[i];
  if (!entry?.valid) return false;
  const reward = loot[generate(s.seed, s.layer)[i].item];
  s.claimed.push(i);
  s.position = i;
  const sealed = s.claimed.length % 3 === 0;
  s.air = Math.min(14, s.air - entry.cost + yieldOxygen(s) + reward.air + Number(sealed));
  const income = 20 + reward.points + 35 * s.gear[2] + (sealed ? 130 : 0) + (entry.upstream ? 30 : 0);
  s.score += income;
  s.message =
    marks[entry.mark] +
    "印 · " +
    reward.label +
    "。本次共得 " +
    income +
    " 分。" +
    (sealed ? "三印齐备，母珠回氧 1。" : "");
  if (s.claimed.length === 6) {
    s.phase = s.layer === layers.length - 1 ? "won" : "draft";
    if (s.phase === "won") s.score += s.air * 20;
  }
  check(s);
  return true;
}
export function canEquip(s, i) {
  if (s.phase !== "draft") return false;
  return i === 0 ? s.gear[0] === 0 && s.air > 5 : i === 1 ? s.air < 14 : i === 2;
}
export function equip(s, i) {
  if (!canEquip(s, i)) return false;
  s.gear[i]++;
  if (i === 0) s.air -= 5;
  if (i === 1) s.air = Math.min(14, s.air + 6);
  s.layer++;
  s.claimed = [];
  s.position = null;
  s.phase = "dive";
  s.scan = [false, false];
  s.revealed = [];
  s.message = layers[s.layer] + "，已装配" + relics[i].name + "。";
  check(s);
  return true;
}
export function restore(raw) {
  if (
    !raw ||
    !Number.isInteger(raw.seed) ||
    raw.seed < 1 ||
    raw.seed > 999 ||
    !Number.isInteger(raw.layer) ||
    !layers[raw.layer]
  )
    return null;
  if (
    !Number.isInteger(raw.air) ||
    raw.air < 1 ||
    raw.air > 14 ||
    !Number.isInteger(raw.score) ||
    raw.score < 0
  )
    return null;
  if (
    !["dive", "lost", "draft", "won"].includes(raw.phase) ||
    !Array.isArray(raw.gear) ||
    raw.gear.length !== 3 ||
    raw.gear[0] > 1 ||
    raw.gear.some((v) => !Number.isInteger(v) || v < 0) ||
    raw.gear.reduce((a, b) => a + b, 0) !== raw.layer
  )
    return null;
  for (const list of [raw.revealed, raw.claimed]) {
    if (
      !Array.isArray(list) ||
      list.some((i) => !Number.isInteger(i) || i < 0 || i > 5) ||
      new Set(list).size !== list.length
    )
      return null;
  }
  if (
    !Array.isArray(raw.scan) ||
    raw.scan.length !== 2 ||
    raw.scan.filter(Boolean).length !== raw.revealed.length
  )
    return null;
  const done = raw.claimed.length === 6;
  if (
    done !== (raw.phase === "draft" || raw.phase === "won") ||
    raw.position !== (raw.claimed.at(-1) ?? null)
  )
    return null;
  const islands = generate(raw.seed, raw.layer);
  for (let i = 0; i < 6; i += 3) {
    const marks = raw.claimed.slice(i, i + 3).map((id) => islands[id].mark);
    if (marks.length !== new Set(marks).size) return null;
  }
  const s = structuredClone(raw);
  check(s);
  return s;
}
