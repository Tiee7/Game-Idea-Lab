// Deterministic rules for Ringweld. Coordinates address floor cells; a wire
// path runs along the integer grid intersections around those cells.
export const DIRECTIONS = Object.freeze({
  up: Object.freeze({ x: 0, y: -1 }),
  right: Object.freeze({ x: 1, y: 0 }),
  down: Object.freeze({ x: 0, y: 1 }),
  left: Object.freeze({ x: -1, y: 0 }),
});

export const SPECIES = Object.freeze([
  { id: "lumen-moth", name: "金纱灵蛾", form: "moth", color: 0x50d7cc, accent: 0xf7c36f, skill: "seer", gift: "下一波自动识纹" },
  { id: "kiln-otter", name: "炉背獭", form: "otter", color: 0xe49a59, accent: 0x66d8e8, skill: "foundry", gift: "扩场时多补四段线材" },
  { id: "ward-ram", name: "影篁角兽", form: "ram", color: 0x78946e, accent: 0xe1d69b, skill: "ward", gift: "每波抵消一次热口事故" },
  { id: "rain-heron", name: "雨纹鹭", form: "heron", color: 0x6489c5, accent: 0xb9e2ee, skill: "seer", gift: "下一波自动识纹" },
  { id: "brass-lynx", name: "铜鬃山猫", form: "lynx", color: 0xd28b55, accent: 0x63cab7, skill: "foundry", gift: "扩场时多补四段线材" },
  { id: "hush-ray", name: "静潮飞鳐", form: "ray", color: 0x8b71b8, accent: 0xf3d38b, skill: "ward", gift: "每波抵消一次热口事故" },
  { id: "glass-stag", name: "琉璃鹿", form: "stag", color: 0x7ba99a, accent: 0xd2bf83, skill: "seer", gift: "下一波自动识纹" },
  { id: "cinder-fox", name: "灰烬狐", form: "fox", color: 0xc77460, accent: 0x7cc9b5, skill: "foundry", gift: "扩场时多补四段线材" },
  { id: "moss-tortoise", name: "青苔甲灵", form: "tortoise", color: 0x73916d, accent: 0xe5b66f, skill: "ward", gift: "每波抵消一次热口事故" },
]);

const STAGES = [
  {
    size: 7,
    pairs: [
      [[1, 1], [2, 1]],
      [[4, 1], [5, 1]],
      [[1, 4], [3, 5]],
    ],
    vent: [5, 4],
    forge: [1, 5],
  },
  {
    size: 9,
    pairs: [
      [[1, 1], [2, 1]],
      [[5, 1], [6, 2]],
      [[1, 6], [3, 7]],
    ],
    vent: [7, 5],
    forge: [2, 7],
  },
  {
    size: 11,
    pairs: [
      [[2, 2], [3, 2]],
      [[7, 2], [8, 3]],
      [[2, 7], [4, 8]],
    ],
    vent: [7, 7],
    forge: [3, 7],
  },
];

const clone = (value) => structuredClone(value);
const pointKey = (point) => `${point.x},${point.y}`;
const samePoint = (a, b) => a.x === b.x && a.y === b.y;
const distance = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const speciesById = new Map(SPECIES.map((species) => [species.id, species]));

function transformCell(point, size, turns, mirror) {
  let [x, y] = point;
  if (mirror) x = size - 1 - x;
  for (let turn = 0; turn < turns; turn++) [x, y] = [size - 1 - y, x];
  return { x, y };
}

function arenaFor(seed, wave, captainSkill = null) {
  const template = STAGES[wave - 1];
  const turns = (Math.abs(seed) + wave * 3) % 4;
  const mirror = ((Math.abs(seed) >>> (wave + 1)) & 1) === 1;
  const firstSpecies = (wave - 1) * 3;
  const hiddenIndex = (Math.abs(seed) + wave) % 3;
  const pairs = template.pairs.map((cells, index) => {
    const species = SPECIES[firstSpecies + index];
    const revealed = index !== hiddenIndex || captainSkill === "seer";
    return {
      id: `w${wave}-p${index}`,
      speciesId: species.id,
      cells: cells.map((cell) => transformCell(cell, template.size, turns, mirror)),
      revealed,
      captured: false,
      escaped: false,
    };
  });
  const creatures = pairs.flatMap((pair) => pair.cells.map((cell, index) => ({
    id: `${pair.id}-${index}`,
    pairId: pair.id,
    speciesId: pair.speciesId,
    ...cell,
  })));
  return {
    size: template.size,
    pairs,
    creatures,
    vent: { ...transformCell(template.vent, template.size, turns, mirror), warning: true },
    forge: transformCell(template.forge, template.size, turns, mirror),
  };
}

function installArena(state, wave, captainSkill = null) {
  const arena = arenaFor(state.seed, wave, captainSkill);
  state.wave = wave;
  state.size = arena.size;
  state.pairs = arena.pairs;
  state.creatures = arena.creatures;
  state.vent = arena.vent;
  state.forge = arena.forge;
  state.selectedPair = null;
  state.path = [];
  state.capturedThisWave = 0;
  state.scansLeft = captainSkill === "seer" ? 0 : 1;
  state.guardAvailable = captainSkill === "ward";
}

export function createRun(seed = 104) {
  const safeSeed = Number.isSafeInteger(seed) ? Math.abs(seed) || 104 : 104;
  const state = {
    seed: safeSeed,
    phase: "ready",
    wave: 1,
    size: 7,
    wire: 22,
    maxWire: 30,
    score: 0,
    pairs: [],
    creatures: [],
    vent: null,
    forge: null,
    collected: [],
    escaped: [],
    selectedPair: null,
    path: [],
    capturedThisWave: 0,
    captainId: null,
    captainSkill: null,
    scansLeft: 1,
    guardAvailable: false,
    reason: "",
    message: "选一组双生灵兽，亲手铸起一条不交叉的铜环。",
  };
  installArena(state, 1);
  return state;
}

export function start(state) {
  if (state.phase !== "ready") return state;
  const next = clone(state);
  next.phase = "build";
  next.message = "红色热口已标明。选一组双生灵兽，再从格点起环。";
  return next;
}

export function selectPair(state, pairId) {
  if (state.phase !== "build" || state.path.length) return state;
  const pair = state.pairs.find((item) => item.id === pairId && !item.captured && !item.escaped);
  if (!pair) return state;
  const next = clone(state);
  next.selectedPair = pairId;
  const species = speciesById.get(pair.speciesId);
  next.message = pair.revealed
    ? `围捕 ${species.name}：闭环内只能有这两只。`
    : "这组谱系尚未识纹；可先探查，或保留未知风险直接起环。";
  return next;
}

export function scanPair(state, pairId = state.selectedPair) {
  if (state.phase !== "build" || state.scansLeft <= 0 || state.path.length) return state;
  const pair = state.pairs.find((item) => item.id === pairId && !item.captured && !item.escaped);
  if (!pair || pair.revealed) return state;
  const next = clone(state);
  const target = next.pairs.find((item) => item.id === pairId);
  target.revealed = true;
  next.scansLeft -= 1;
  next.selectedPair = pairId;
  const species = speciesById.get(pair.speciesId);
  next.message = `识纹完成：${species.name}，队长被动为「${species.gift}」。`;
  return next;
}

export function beginLoop(state) {
  if (state.phase !== "build" || state.path.length) return state;
  const pair = state.pairs.find((item) => item.id === state.selectedPair && !item.captured && !item.escaped);
  if (!pair) return state;
  const minX = Math.min(...pair.cells.map((cell) => cell.x));
  const minY = Math.min(...pair.cells.map((cell) => cell.y));
  const next = clone(state);
  next.path = [{ x: minX, y: minY }];
  next.message = "线头已落下。逐段搭起闭环；退一步可撤回，Escape 可取消整条线。";
  return next;
}

function segmentCrosses(a, b, c, d) {
  const aVertical = a.x === b.x;
  const cVertical = c.x === d.x;
  if (aVertical === cVertical) {
    if (aVertical) {
      if (a.x !== c.x) return false;
      return Math.max(Math.min(a.y, b.y), Math.min(c.y, d.y)) <= Math.min(Math.max(a.y, b.y), Math.max(c.y, d.y));
    }
    if (a.y !== c.y) return false;
    return Math.max(Math.min(a.x, b.x), Math.min(c.x, d.x)) <= Math.min(Math.max(a.x, b.x), Math.max(c.x, d.x));
  }
  const verticalA = aVertical ? a : c;
  const verticalB = aVertical ? b : d;
  const horizontalA = aVertical ? c : a;
  const horizontalB = aVertical ? d : b;
  const x = verticalA.x;
  const y = horizontalA.y;
  return x >= Math.min(horizontalA.x, horizontalB.x) && x <= Math.max(horizontalA.x, horizontalB.x)
    && y >= Math.min(verticalA.y, verticalB.y) && y <= Math.max(verticalA.y, verticalB.y);
}

export function pathReadyToClose(state) {
  return state.path.length >= 4 && distance(state.path[0], state.path.at(-1)) === 1;
}

export function stepPath(state, direction) {
  const delta = DIRECTIONS[direction];
  if (state.phase !== "build" || !state.path.length || !delta) return state;
  const nextPoint = { x: state.path.at(-1).x + delta.x, y: state.path.at(-1).y + delta.y };
  if (nextPoint.x < 0 || nextPoint.y < 0 || nextPoint.x > state.size || nextPoint.y > state.size) return state;
  if (state.path.length > 1 && samePoint(nextPoint, state.path.at(-2))) {
    const next = clone(state);
    next.path.pop();
    next.message = "撤回一段铜线。";
    return next;
  }
  if (samePoint(nextPoint, state.path[0])) {
    if (pathReadyToClose(state)) {
      const next = clone(state);
      next.message = "线头已接近起点；核对目标后点「闭合」。";
      return next;
    }
    return state;
  }
  if (state.path.some((point) => samePoint(point, nextPoint))) return state;
  const segmentStart = state.path.at(-1);
  for (let index = 0; index < state.path.length - 2; index++) {
    const a = state.path[index];
    const b = state.path[index + 1];
    if (segmentCrosses(segmentStart, nextPoint, a, b)) return state;
  }
  const next = clone(state);
  next.path.push(nextPoint);
  next.message = `铜线 ${Math.max(0, next.path.length - 1)} 段；闭环长度 ${next.path.length} 段。`;
  return next;
}

export function undoPath(state) {
  if (state.phase !== "build" || state.path.length <= 1) return state;
  const next = clone(state);
  next.path.pop();
  next.message = "退回上一处格点；材料尚未结算。";
  return next;
}

export function cancelLoop(state) {
  if (state.phase !== "build" || !state.path.length) return state;
  const next = clone(state);
  next.path = [];
  next.message = "整条线已回收。材料尚未消耗。";
  return next;
}

function insidePolygon(point, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i];
    const b = polygon[j];
    const crosses = (a.y > point.y) !== (b.y > point.y)
      && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x;
    if (crosses) inside = !inside;
  }
  return inside;
}

export function enclosedCells(path, size) {
  if (path.length < 4) return [];
  const polygon = [...path, path[0]];
  const cells = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (insidePolygon({ x: x + 0.5, y: y + 0.5 }, polygon)) cells.push({ x, y });
    }
  }
  return cells;
}

function pairsForCells(state, cells) {
  const keys = new Set(cells.map(pointKey));
  return state.pairs.filter((pair) => !pair.captured && !pair.escaped && pair.cells.every((point) => keys.has(pointKey(point))));
}

export function closeLoop(state) {
  if (state.phase !== "build" || !state.selectedPair || !pathReadyToClose(state)) return state;
  const cost = state.path.length;
  if (cost > state.wire) {
    const next = clone(state);
    next.message = `闭环需要 ${cost} 段线材，目前只有 ${state.wire} 段。退一步或选择较近的双生体。`;
    return next;
  }
  const enclosed = enclosedCells(state.path, state.size);
  const next = clone(state);
  const ventInside = enclosed.some((cell) => samePoint(cell, state.vent));
  if (ventInside && next.guardAvailable) {
    next.guardAvailable = false;
    next.wire = Math.max(0, next.wire - 6);
    next.path = [];
    next.selectedPair = null;
    next.message = "护栖队长挡下热口冲击；线轴损失 6 段，远征继续。";
    return next;
  }
  if (ventInside) {
    next.phase = "lost";
    next.reason = "vent";
    next.path = [];
    next.message = "热口被围入环中，铜线过载。远征结束；红色危险区在闭环前一直可见。";
    return next;
  }
  const selected = state.pairs.find((pair) => pair.id === state.selectedPair);
  const enclosedCreatures = state.creatures.filter((creature) => enclosed.some((cell) => samePoint(cell, creature)));
  const matching = enclosedCreatures.length === 2 && enclosedCreatures.every((creature) => creature.pairId === selected.id);
  if (!matching) {
    next.wire = Math.max(0, next.wire - 2);
    next.path = [];
    next.selectedPair = null;
    next.message = `环内有 ${enclosedCreatures.length} 只灵兽；需要恰好围住所选的两只同谱伙伴。失去 2 段线材。`;
    return next;
  }
  const forgeInside = enclosed.some((cell) => samePoint(cell, state.forge));
  const species = speciesById.get(selected.speciesId);
  const refund = 6 + (forgeInside ? 4 : 0) + (state.captainSkill === "foundry" && forgeInside ? 2 : 0);
  next.wire = Math.min(next.maxWire, next.wire - cost + refund);
  next.score += Math.max(30, 150 + (forgeInside ? 40 : 0) - cost * 5);
  next.collected.push({ speciesId: species.id, pairId: selected.id, wave: state.wave });
  next.pairs.find((pair) => pair.id === selected.id).captured = true;
  next.creatures = next.creatures.filter((creature) => creature.pairId !== selected.id);
  next.capturedThisWave += 1;
  next.path = [];
  next.selectedPair = null;
  next.message = `${species.name} 已收录。${forgeInside ? "铜炉回收了额外线材。" : "线材回收完成。"} 本波还需收录 ${Math.max(0, 2 - next.capturedThisWave)} 组。`;
  if (next.capturedThisWave >= 2) {
    next.pairs = next.pairs.map((pair) => pair.captured ? pair : { ...pair, escaped: true });
    next.creatures = [];
    if (next.wave === 3) {
      next.phase = "won";
      next.message = "三层灵境已安置六组双生体；围场稳定，远征完成。";
    } else {
      next.phase = "choose-captain";
      next.message = "本波灵兽迁居完毕。选一组已收录伙伴领队，再进入扩张围场。";
    }
  }
  return next;
}

export function chooseCaptain(state, pairId) {
  if (state.phase !== "choose-captain") return state;
  const pair = state.collected.find((item) => item.pairId === pairId);
  if (!pair) return state;
  const species = speciesById.get(pair.speciesId);
  const next = clone(state);
  next.captainId = pairId;
  next.captainSkill = species.skill;
  next.wire = Math.min(next.maxWire, next.wire + 8 + (species.skill === "foundry" ? 4 : 0));
  installArena(next, state.wave + 1, species.skill);
  next.phase = "build";
  next.message = species.skill === "seer"
    ? `${species.name} 领队：雾影双生体已识纹。围场扩至 ${next.size}×${next.size}。`
    : species.skill === "foundry"
      ? `${species.name} 领队：扩场补入四段线材。围场扩至 ${next.size}×${next.size}。`
      : `${species.name} 领队：本波可挡下一次热口事故。围场扩至 ${next.size}×${next.size}。`;
  return next;
}

export function statusFor(state) {
  if (state.phase === "ready") return "待启程";
  if (state.phase === "build") return `第 ${state.wave} / 3 波 · ${state.size} × ${state.size}`;
  if (state.phase === "choose-captain") return "扩场 · 任命领队";
  if (state.phase === "won") return "灵境已安置";
  if (state.phase === "lost") return "远征中止";
  return "已暂停";
}

export function speciesInfo(id) {
  return speciesById.get(id) ?? null;
}
