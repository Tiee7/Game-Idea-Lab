// Deterministic, DOM-free rules for the local logistics race.
export const BOARD_SIZE = 5;
export const WAVES = 3;
export const ACTIONS_PER_WAVE = 6;
export const TEAM_IDS = ["copper", "teal"];
export const TEAM_META = {
  copper: { name: "铜队", color: "#f58b4b", side: 0, start: { x: 1, y: 2 } },
  teal: { name: "青队", color: "#52c6b4", side: 4, start: { x: 3, y: 2 } },
};

const clone = (value) => structuredClone(value);
const same = (a, b) => a.x === b.x && a.y === b.y;
const inBounds = ({ x, y }) => x >= 0 && x < BOARD_SIZE && y >= 0 && y < BOARD_SIZE;
const keyOf = ({ x, y }) => `${x},${y}`;
const otherTeam = (team) => team === "copper" ? "teal" : "copper";

function orderFor(seed, wave, team) {
  const bit = (Math.abs(seed) + wave + (team === "teal" ? 1 : 0)) % 2;
  return bit === 0 ? 1 : 3;
}

function obstaclesFor(seed, wave) {
  const patterns = [
    [{ x: 1, y: 1 }, { x: 3, y: 3 }],
    [{ x: 1, y: 3 }, { x: 3, y: 1 }],
    [{ x: 2, y: 2 }, { x: 1, y: 1 }],
  ];
  return patterns[(Math.abs(seed) + wave - 1) % patterns.length].map((cell) => ({ ...cell }));
}

function newTeams(seed, wave, previous = null) {
  return Object.fromEntries(TEAM_IDS.map((id) => {
    const meta = TEAM_META[id];
    const old = previous?.[id];
    return [id, {
      id,
      x: meta.start.x,
      y: meta.start.y,
      score: old?.score ?? 0,
      deliveries: old?.deliveries ?? 0,
      bolts: old?.bolts ?? 3,
      cargoId: null,
      orderY: orderFor(seed, wave, id),
      actions: 0,
    }];
  }));
}

function newFreight(wave) {
  const upper = wave % 2 === 1;
  return [
    { id: `w${wave}-north`, x: 2, y: upper ? 1 : 3, status: "ground", owner: null },
    { id: `w${wave}-south`, x: 2, y: upper ? 3 : 1, status: "ground", owner: null },
  ];
}

export function createMatch(seed = 109) {
  const normalizedSeed = Number.isFinite(seed) ? Math.trunc(seed) : 109;
  return {
    seed: normalizedSeed,
    wave: 1,
    phase: "ready",
    current: "copper",
    actions: { copper: 0, teal: 0 },
    teams: newTeams(normalizedSeed, 1),
    belts: { copper: [], teal: [] },
    obstacles: obstaclesFor(normalizedSeed, 1),
    freight: newFreight(1),
    message: "两队各有六次行动。先接通本队收货口，再把中立货箱带回去。",
    lastAction: null,
  };
}

export function startMatch(state) {
  if (state.phase !== "ready") return state;
  return { ...state, phase: "active", message: "铜队先行。查看密令后，选驾驶、铺线或越障。" };
}

export function connectedBelts(state, teamId) {
  const meta = TEAM_META[teamId];
  const belts = new Set(state.belts[teamId].map(keyOf));
  const connected = new Set();
  const queue = [{ x: meta.side, y: 2 }];
  const seen = new Set(queue.map(keyOf));
  while (queue.length) {
    const here = queue.shift();
    for (const delta of [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]) {
      const next = { x: here.x + delta.x, y: here.y + delta.y };
      const key = keyOf(next);
      if (inBounds(next) && belts.has(key) && !seen.has(key)) {
        connected.add(key);
        seen.add(key);
        queue.push(next);
      }
    }
  }
  return connected;
}

export function hasRoute(state, teamId) {
  const team = state.teams[teamId];
  const port = { x: TEAM_META[teamId].side, y: team.orderY };
  return connectedBelts(state, teamId).has(keyOf(port));
}

export function canBuildBelt(state, teamId, cell) {
  if (!TEAM_IDS.includes(teamId) || !inBounds(cell)) return false;
  const team = state.teams[teamId];
  if (same(cell, { x: TEAM_META[teamId].side, y: 2 })) return false;
  if (team.bolts < 1 || state.obstacles.some((item) => same(item, cell))) return false;
  if (state.freight.some((item) => item.status === "ground" && same(item, cell))) return false;
  if (TEAM_IDS.some((id) => same(state.teams[id], cell))) return false;
  if (TEAM_IDS.some((id) => state.belts[id].some((item) => same(item, cell)))) return false;
  const connected = connectedBelts(state, teamId);
  const neighbors = [{ x: cell.x + 1, y: cell.y }, { x: cell.x - 1, y: cell.y }, { x: cell.x, y: cell.y + 1 }, { x: cell.x, y: cell.y - 1 }];
  return neighbors.some((item) => inBounds(item) && (same(item, { x: TEAM_META[teamId].side, y: 2 }) || connected.has(keyOf(item))));
}

function cellOccupied(state, cell, ignoreTeam = null) {
  return state.obstacles.some((item) => same(item, cell))
    || TEAM_IDS.some((id) => id !== ignoreTeam && same(state.teams[id], cell));
}

function dropCargo(state, teamId, cell) {
  const team = state.teams[teamId];
  if (!team.cargoId) return;
  const freight = state.freight.find((item) => item.id === team.cargoId);
  if (freight) {
    freight.status = "ground";
    freight.owner = null;
    freight.x = cell.x;
    freight.y = cell.y;
  }
  team.cargoId = null;
}

function pickupAt(state, teamId) {
  const team = state.teams[teamId];
  if (team.cargoId) return false;
  const freight = state.freight.find((item) => item.status === "ground" && item.x === team.x && item.y === team.y);
  if (!freight) return false;
  freight.status = "carried";
  freight.owner = teamId;
  team.cargoId = freight.id;
  return true;
}

function checkDelivery(state, teamId) {
  const team = state.teams[teamId];
  const port = { x: TEAM_META[teamId].side, y: team.orderY };
  if (!team.cargoId || !same(team, port) || !hasRoute(state, teamId)) return false;
  const freight = state.freight.find((item) => item.id === team.cargoId);
  if (freight) {
    freight.status = "delivered";
    freight.owner = teamId;
  }
  team.cargoId = null;
  team.score += 1;
  team.deliveries += 1;
  team.bolts = Math.min(5, team.bolts + 2);
  state.message = `${TEAM_META[teamId].name}交付成功，产线积分 +1，并获得 2 枚铆钉。`;
  return true;
}

function endWave(state) {
  if (state.wave >= WAVES) {
    state.phase = "finished";
    const copper = state.teams.copper.score;
    const teal = state.teams.teal.score;
    state.winner = copper === teal ? "draw" : copper > teal ? "copper" : "teal";
    state.message = copper === teal ? `三波结束，${copper} : ${teal} 平局。` : `${TEAM_META[state.winner].name}以 ${Math.max(copper, teal)} : ${Math.min(copper, teal)} 赢下三波货运赛。`;
    return;
  }
  const nextWaveNumber = state.wave + 1;
  const oldTeams = state.teams;
  state.wave = nextWaveNumber;
  state.actions = { copper: 0, teal: 0 };
  state.teams = newTeams(state.seed, nextWaveNumber, oldTeams);
  state.obstacles = obstaclesFor(state.seed, nextWaveNumber);
  state.freight = newFreight(nextWaveNumber);
  state.current = "copper";
  state.message = `第 ${nextWaveNumber} 波进场：密令已轮换，已有输送带保留。`;
}

function finishAction(state, actor, label) {
  const team = state.teams[actor];
  team.actions += 1;
  state.actions[actor] = team.actions;
  if (connectedBelts(state, actor).size && team.bolts < 5) team.bolts += 1;
  state.lastAction = { team: actor, label };
  const allFreightDelivered = state.freight.every((item) => item.status === "delivered");
  const allOut = TEAM_IDS.every((id) => state.actions[id] >= ACTIONS_PER_WAVE);
  if (allFreightDelivered || allOut) {
    endWave(state);
    return;
  }
  const next = otherTeam(actor);
  state.current = state.actions[next] < ACTIONS_PER_WAVE ? next : actor;
}

function invalid(state, message) {
  return { ...state, message };
}

export function step(state, action) {
  if (state.phase !== "active") return state;
  const teamId = action?.team ?? state.current;
  if (teamId !== state.current) return invalid(state, "这回合属于另一队。先交接控制权。");
  if (!TEAM_IDS.includes(teamId)) return invalid(state, "无效队伍。");
  const next = clone(state);
  const team = next.teams[teamId];
  const point = { x: Number(action.x), y: Number(action.y) };

  if (action.type === "move") {
    if (!inBounds(point) || Math.abs(point.x - team.x) + Math.abs(point.y - team.y) !== 1) return invalid(state, "叉车每次只能直行一格。选择相邻空格。");
    if (cellOccupied(next, point)) return invalid(state, "该格被货箱或叉车挡住。使用越障或换条路线。");
    team.x = point.x; team.y = point.y;
    const picked = pickupAt(next, teamId);
    const delivered = checkDelivery(next, teamId);
    if (!delivered) next.message = picked ? `${TEAM_META[teamId].name}装上货箱。把货送到本队亮起的收货口。` : `${TEAM_META[teamId].name}叉车推进一格。`;
    finishAction(next, teamId, picked ? "取货" : "驾驶");
    return next;
  }

  if (action.type === "jump") {
    if (!inBounds(point) || (Math.abs(point.x - team.x) + Math.abs(point.y - team.y)) !== 2 || (point.x !== team.x && point.y !== team.y)) return invalid(state, "越障落点要在同一行或列，距离两格。");
    const middle = { x: (team.x + point.x) / 2, y: (team.y + point.y) / 2 };
    if (!next.obstacles.some((item) => same(item, middle))) return invalid(state, "越障要跨过货箱障碍，普通移动请选相邻格。");
    if (team.bolts < 1) return invalid(state, "铆钉不足。先铺线补产能，或改走普通通道。");
    if (cellOccupied(next, point)) return invalid(state, "落点被挡住。");
    next.obstacles = next.obstacles.filter((item) => !same(item, middle));
    team.bolts -= 1;
    team.x = point.x; team.y = point.y;
    const picked = pickupAt(next, teamId);
    const delivered = checkDelivery(next, teamId);
    if (!delivered) next.message = picked ? `${TEAM_META[teamId].name}越过障碍并装货。` : `${TEAM_META[teamId].name}越过障碍，清出一条直道。`;
    finishAction(next, teamId, "越障清箱");
    return next;
  }

  if (action.type === "belt") {
    if (!canBuildBelt(state, teamId, point)) return invalid(state, "这里无法接入：需要相邻已通电线路、空地和 1 枚铆钉。");
    team.bolts -= 1;
    next.belts[teamId].push(point);
    const connected = connectedBelts(next, teamId).has(keyOf(point));
    next.message = connected ? `${TEAM_META[teamId].name}接入一段输送带。产线已通电。` : `${TEAM_META[teamId].name}铺设了输送带。`;
    finishAction(next, teamId, "铺设输送带");
    return next;
  }

  if (action.type === "dismantle") {
    const index = next.belts[teamId].findIndex((item) => same(item, point));
    if (index < 0 || TEAM_IDS.some((id) => same(next.teams[id], point))) return invalid(state, "只能拆除本队空闲的输送带。");
    next.belts[teamId].splice(index, 1);
    team.bolts = Math.min(5, team.bolts + 1);
    next.message = `${TEAM_META[teamId].name}回收一段输送带，返还 1 枚铆钉。`;
    finishAction(next, teamId, "回收输送带");
    return next;
  }

  if (action.type === "charge") {
    if (team.x !== TEAM_META[teamId].side || team.y !== 2) return invalid(state, "只有回到本队动力台才能补充铆钉。");
    if (team.bolts >= 5) return invalid(state, "铆钉仓已满。");
    team.bolts = Math.min(5, team.bolts + 2);
    next.message = `${TEAM_META[teamId].name}在动力台补充 2 枚铆钉。`;
    finishAction(next, teamId, "补充产能");
    return next;
  }

  if (action.type === "pass") {
    next.message = `${TEAM_META[teamId].name}放弃本次行动，进入下一队。`;
    finishAction(next, teamId, "让出行动");
    return next;
  }

  return invalid(state, "未知行动。选择驾驶、越障、铺线、拆线或补充铆钉。");
}

export function orderLabel(state, teamId = state.current) {
  const y = state.teams[teamId].orderY;
  return y === 1 ? "北侧收货符门" : "南侧收货符门";
}

export function actionLabel(state, teamId = state.current) {
  return `${ACTIONS_PER_WAVE - state.actions[teamId]} / ${ACTIONS_PER_WAVE} 次行动`;
}

export function winnerText(state) {
  if (state.phase !== "finished") return "";
  return state.winner === "draw" ? "双方平局" : `${TEAM_META[state.winner].name}胜出`;
}
