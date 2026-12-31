import "../game-guide.js";
import { createMatch, startMatch, step, TEAM_IDS, TEAM_META, orderLabel, connectedBelts, winnerText } from "./game.js";
import { createYard } from "./scene.js";

const $ = (id) => document.getElementById(id);
let state = createMatch(109);
let mode = "drive";
let covered = true;
let orderRevealed = false;
let yard = null;
let webgl = false;
let cellButtons = [];

const modeHints = {
  drive: "驾驶：点击相邻空格，或按方向键 / WASD。",
  belt: "铺线：从动力台或已通电线段拖到相邻空格，也可点选目标。",
  jump: "越障：点击同一行或列、距离两格的落点，中间要有货箱。",
  remove: "拆线：点选本队空闲的线路，返还一枚铆钉。",
};

function teamLabel(teamId) { return TEAM_META[teamId].name; }

function makeCellControls() {
  const container = $("cellControls");
  container.replaceChildren();
  for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) {
    const button = document.createElement("button");
    button.className = "cell-button";
    button.type = "button";
    button.dataset.cell = `${x},${y}`;
    button.setAttribute("role", "gridcell");
    button.setAttribute("aria-label", `货场第 ${y + 1} 行第 ${x + 1} 列`);
    button.addEventListener("click", () => applyCell({ x, y }));
    container.append(button);
    cellButtons.push(button);
  }
}

function renderCells() {
  for (const button of cellButtons) {
    const [x, y] = button.dataset.cell.split(",").map(Number);
    const cell = { x, y };
    const classes = ["cell-button"];
    const teamHere = TEAM_IDS.find((id) => state.teams[id].x === x && state.teams[id].y === y);
    const groundCargo = state.freight.find((item) => item.status === "ground" && item.x === x && item.y === y);
    const obstacle = state.obstacles.some((item) => item.x === x && item.y === y);
    const belt = TEAM_IDS.find((id) => state.belts[id].some((item) => item.x === x && item.y === y));
    const goalHere = orderRevealed && !covered && TEAM_META[state.current].side === x && state.teams[state.current].orderY === y;
    if (teamHere) classes.push(`is-player-${teamHere}`);
    if (groundCargo) classes.push("is-freight");
    if (obstacle) classes.push("is-obstacle");
    if (belt) classes.push(`is-belt-${belt}`);
    if (goalHere) classes.push("is-target");
    button.className = classes.join(" ");
    button.textContent = teamHere ? (teamHere === "copper" ? "铜" : "青") : groundCargo ? "货" : obstacle ? "障" : belt ? "线" : goalHere ? "口" : `${x + 1}${y + 1}`;
    const tags = [teamHere ? `${teamLabel(teamHere)}叉车` : "", groundCargo ? "中立货箱" : "", obstacle ? "障碍货箱" : "", belt ? `${teamLabel(belt)}输送带` : "", goalHere ? "本队密令收货口" : ""].filter(Boolean);
    button.setAttribute("aria-label", `第 ${y + 1} 行第 ${x + 1} 列${tags.length ? `，${tags.join("，")}` : "，空格"}`);
    button.disabled = state.phase !== "active" || covered;
  }
  const fallback = $("fallbackBoard");
  if (fallback.hidden) return;
  fallback.replaceChildren();
  const grid = document.createElement("div");
  grid.className = "fallback-grid";
  for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) {
    const source = cellButtons[y * 5 + x];
    const button = source.cloneNode(true);
    button.addEventListener("click", () => applyCell({ x, y }));
    grid.append(button);
  }
  fallback.append(grid);
}

function renderCover() {
  const layer = $("coverLayer");
  const title = $("coverTitle");
  const text = $("coverText");
  const button = $("coverButton");
  if (state.phase === "ready") {
    layer.hidden = false;
    title.textContent = "轨道待接通";
    text.textContent = "两支本地小队轮流行动。先看自己的密令，铺好收货线路，再争抢中转货箱。";
    button.textContent = "开始货运赛　→";
    return;
  }
  if (state.phase === "finished") {
    layer.hidden = false;
    title.textContent = winnerText(state);
    text.textContent = `${state.teams.copper.score} : ${state.teams.teal.score}　·　三波线路结算完成。`;
    button.textContent = "重新开赛　→";
    return;
  }
  layer.hidden = !covered;
  if (!covered) return;
  title.textContent = `${teamLabel(state.current)}接班`;
  text.textContent = "上一队的密令已收起。交接设备后再打开控制台。";
  button.textContent = `打开${teamLabel(state.current)}控制台　→`;
}

function render() {
  const current = state.teams[state.current];
  const active = state.phase === "active" && !covered;
  $("status").textContent = state.phase === "ready" ? "待开场" : state.phase === "finished" ? winnerText(state) : `${teamLabel(state.current)}行动`;
  $("statusLamp").dataset.live = String(state.phase === "active" && !covered);
  $("statusLamp").dataset.danger = String(state.phase === "active" && current.actions >= 4);
  $("waveLabel").textContent = `第 ${state.wave} 波 · 夜班码头`;
  $("waveMetric").innerHTML = `${String(state.wave).padStart(2, "0")} <small>/ 03</small>`;
  $("copperMetric").textContent = String(state.teams.copper.score).padStart(2, "0");
  $("tealMetric").textContent = String(state.teams.teal.score).padStart(2, "0");
  $("actionMetric").innerHTML = `${String(Math.max(0, 6 - current.actions)).padStart(2, "0")} <small>/ 06</small>`;
  $("boltCount").textContent = `铆钉 ${String(current.bolts).padStart(2, "0")}`;
  $("teamBadge").textContent = teamLabel(state.current);
  $("teamBadge").className = `team-badge ${state.current}`;
  $("message").textContent = state.message;
  $("sceneHint").textContent = covered ? "控制台已锁定 · 等待当前队接班" : modeHints[mode];
  $("controlHint").textContent = modeHints[mode];

  const canUseTools = state.phase === "active" && !covered;
  document.querySelectorAll("[data-mode]").forEach((button) => {
    const selected = button.dataset.mode === mode;
    button.classList.toggle("is-active", selected);
    button.setAttribute("aria-pressed", String(selected));
    button.disabled = !canUseTools;
  });
  $("charge").disabled = !canUseTools;
  $("pass").disabled = !canUseTools;
  $("revealOrder").disabled = !canUseTools;
  $("revealOrder").hidden = orderRevealed;
  $("orderCard").hidden = !orderRevealed || covered;
  $("orderText").textContent = orderLabel(state);
  $("orderTip").textContent = current.cargoId ? "货物已装车。抵达收货口时会自动交付。" : "动力台到收货口必须有连续通电线路。";
  $("rules").open = false;
  renderCells();
  renderCover();
  if (yard) yard.update(state, orderRevealed && !covered);
}

function applyCell(cell, gesture = {}) {
  if (state.phase !== "active" || covered) return;
  let action;
  if (mode === "drive") action = { type: "move", ...cell };
  else if (mode === "belt") {
    if (gesture.dragged) {
      const team = state.teams[state.current];
      const base = { x: TEAM_META[state.current].side, y: 2 };
      const connected = connectedBelts(state, state.current);
      const fromIsLive = gesture.from && ((gesture.from.x === base.x && gesture.from.y === base.y) || connected.has(`${gesture.from.x},${gesture.from.y}`));
      const adjacent = gesture.from && Math.abs(gesture.from.x - cell.x) + Math.abs(gesture.from.y - cell.y) === 1;
      if (!fromIsLive || !adjacent) {
        state = { ...state, message: "线路要从动力台或已通电线段拖到相邻格。" };
        render();
        return;
      }
      if (team.bolts < 1) {
        state = { ...state, message: "铆钉不足。回动力台补产能，或先驾驶去取货。" };
        render();
        return;
      }
    }
    action = { type: "belt", ...cell };
  }
  else if (mode === "jump") action = { type: "jump", ...cell };
  else action = { type: "dismantle", ...cell };
  const previous = state;
  const next = step(state, action);
  const consumed = next.lastAction !== previous.lastAction || next.wave !== previous.wave || next.phase !== previous.phase;
  state = next;
  if (consumed) {
    covered = next.phase !== "finished";
    orderRevealed = false;
    mode = "drive";
  }
  render();
}

function reset() {
  state = createMatch(109);
  mode = "drive";
  covered = true;
  orderRevealed = false;
  render();
}

function initFallback() {
  $("world").hidden = true;
  $("fallbackBoard").hidden = false;
  webgl = false;
  renderCells();
}

function initScene() {
  try {
    yard = createYard($("world"), applyCell);
    webgl = true;
  } catch (error) {
    console.warn("Three.js view unavailable; using the responsive yard board", error);
    initFallback();
  }
}

$("coverButton").addEventListener("click", () => {
  if (state.phase === "ready") {
    state = startMatch(state);
    covered = false;
    orderRevealed = false;
  } else if (state.phase === "finished") {
    reset();
    return;
  } else {
    covered = false;
    orderRevealed = false;
  }
  render();
});
$("reset").addEventListener("click", reset);
$("revealOrder").addEventListener("click", () => { orderRevealed = true; render(); });
document.querySelectorAll("[data-mode]").forEach((button) => button.addEventListener("click", () => {
  if (covered || state.phase !== "active") return;
  mode = button.dataset.mode;
  render();
}));
$("charge").addEventListener("click", () => {
  if (covered || state.phase !== "active") return;
  const previous = state;
  state = step(state, { type: "charge" });
  if (state.lastAction !== previous.lastAction || state.wave !== previous.wave) { covered = state.phase !== "finished"; orderRevealed = false; mode = "drive"; }
  render();
});
$("pass").addEventListener("click", () => {
  if (covered || state.phase !== "active") return;
  state = step(state, { type: "pass" });
  covered = state.phase !== "finished";
  orderRevealed = false;
  mode = "drive";
  render();
});

document.addEventListener("keydown", (event) => {
  if (covered || state.phase !== "active") return;
  const key = event.key.toLowerCase();
  if (key === "b") mode = "belt";
  else if (key === "j") mode = "jump";
  else if (key === "x") mode = "remove";
  else if (key === " " && !["BUTTON", "INPUT", "SUMMARY"].includes(event.target.tagName)) {
    event.preventDefault();
    $("pass").click();
    return;
  } else {
    const directions = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
    if (directions[key] && mode === "drive") {
      event.preventDefault();
      const [dx, dy] = directions[key];
      const current = state.teams[state.current];
      applyCell({ x: current.x + dx, y: current.y + dy });
      return;
    }
    return;
  }
  render();
});

makeCellControls();
initScene();
render();
