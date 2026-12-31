import {
  BEAT_MS,
  SOCKETS,
  advance,
  connectedBarriers,
  coverage,
  create,
  isWindowOpen,
  restore,
  start,
  stateValid,
  step,
} from "./game.js";

const $ = (id) => document.getElementById(id);
const canvas = $("field");
const ctx = canvas.getContext("2d", { alpha: true });
const sides = ["north", "east", "south", "west"];
const sideName = { north: "北门", east: "东门", south: "南门", west: "西门" };
const modeName = { glide: "滑行", build: "搭幕", tune: "调相", dismantle: "拆幕", surge: "冲刺" };
const phaseName = { white: "白相", black: "黑相" };
const storeKey = "game-idea-lab.prismwarden.110";
let saveMessage = "本机进度会自动保存";
let state = create(110);
try {
  const stored = JSON.parse(localStorage.getItem(storeKey));
  if (stateValid(stored) && stored.phase !== "ready") {
    state = restore(stored, performance.now());
    saveMessage = "已从本机存档续接";
  }
} catch {
  saveMessage = "无法读取本机存档";
}
let mode = "glide";
let hover = null;
let frame = null;
let hiddenAt = null;
let geometry = { x: 0, y: 0, tile: 0, gap: 0 };
const palette = {
  ink: "#e7e8e2",
  muted: "#82909a",
  white: "#e4d9b6",
  black: "#c7a5f0",
  amber: "#e3b678",
  danger: "#e98d80",
  green: "#8ed0bc",
};

function roundRect(c, x, y, w, h, r) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  c.beginPath();
  c.moveTo(x + radius, y);
  c.arcTo(x + w, y, x + w, y + h, radius);
  c.arcTo(x + w, y + h, x, y + h, radius);
  c.arcTo(x, y + h, x, y, radius);
  c.arcTo(x, y, x + w, y, radius);
  c.closePath();
}

function polygon(c, points) {
  c.beginPath();
  c.moveTo(points[0][0], points[0][1]);
  for (const point of points.slice(1)) c.lineTo(point[0], point[1]);
  c.closePath();
}

function center(point) {
  const pitch = geometry.tile + geometry.gap;
  return { x: geometry.x + point.x * pitch + geometry.tile / 2, y: geometry.y + point.y * pitch + geometry.tile / 2 };
}

function resize() {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
  const width = Math.max(1, rect.width);
  const height = Math.max(1, rect.height);
  if (rect.width < 32 || rect.height < 32) return false;
  if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const side = Math.max(104, Math.min(width - 40, height - 64, 510));
  const gap = Math.max(3, Math.min(6, side * 0.012));
  const tile = (side - gap * 6) / 7;
  geometry = { x: (width - side) / 2, y: (height - side) / 2 - 5, tile, gap };
  canvas.dataset.gridX = String(geometry.x);
  canvas.dataset.gridY = String(geometry.y);
  canvas.dataset.tileSize = String(tile);
  canvas.dataset.tileGap = String(gap);
  return true;
}

function drawBackground(width, height, now) {
  const wash = ctx.createRadialGradient(width * 0.5, height * 0.45, 8, width * 0.5, height * 0.5, Math.max(width, height) * 0.68);
  wash.addColorStop(0, "rgba(58,67,78,.43)");
  wash.addColorStop(0.56, "rgba(23,31,40,.3)");
  wash.addColorStop(1, "rgba(8,13,19,.18)");
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, width, height);

  const { x, y, tile, gap } = geometry;
  const pitch = tile + gap;
  const board = pitch * 7 - gap;
  const pulse = (Math.sin(now / 780) + 1) / 2;
  ctx.save();
  ctx.shadowColor = "rgba(190,174,226,.16)";
  ctx.shadowBlur = 20 + pulse * 9;
  ctx.strokeStyle = "rgba(179,192,207,.21)";
  ctx.lineWidth = 1;
  roundRect(ctx, x - 12, y - 12, board + 24, board + 24, 12);
  ctx.stroke();
  ctx.restore();

  for (let row = 0; row < 7; row += 1) {
    for (let col = 0; col < 7; col += 1) {
      const px = x + col * pitch;
      const py = y + row * pitch;
      const shade = (row + col) % 2 ? "#202832" : "#242d37";
      const tileGradient = ctx.createLinearGradient(px, py, px + tile, py + tile);
      tileGradient.addColorStop(0, shade);
      tileGradient.addColorStop(1, row === col ? "#1a222b" : "#1d252f");
      roundRect(ctx, px, py, tile, tile, Math.max(4, tile * 0.08));
      ctx.fillStyle = tileGradient;
      ctx.fill();
      ctx.strokeStyle = "rgba(204,216,226,.055)";
      ctx.lineWidth = 1;
      ctx.stroke();
      if ((col === 0 || col === 6) && (row === 0 || row === 6)) {
        ctx.fillStyle = "rgba(217,196,157,.42)";
        ctx.beginPath();
        ctx.arc(px + tile / 2, py + tile / 2, Math.max(1.5, tile * 0.035), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const label = ["A", "B", "C", "D", "E", "F", "G"];
  ctx.font = "9px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(174,188,198,.5)";
  for (let i = 0; i < 7; i += 1) {
    const at = x + i * pitch + tile / 2;
    ctx.fillText(label[i], at, y - 20);
    ctx.fillText(String(i + 1), x - 20, y + i * pitch + tile / 2);
  }
}

function drawSocket(side, point, now) {
  const at = center(point);
  const warning = state.warningSide === side;
  const live = coverage(state).sides.includes(side);
  const radius = geometry.tile * (warning ? 0.23 + Math.sin(now / 90) * 0.025 : 0.18);
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = warning ? "rgba(233,141,128,.16)" : "rgba(224,231,229,.045)";
  ctx.strokeStyle = warning ? palette.danger : live ? "rgba(227,182,120,.86)" : "rgba(168,181,191,.27)";
  ctx.lineWidth = warning ? 2 : 1;
  ctx.shadowColor = warning ? "rgba(233,141,128,.7)" : "transparent";
  ctx.shadowBlur = warning ? 14 : 0;
  ctx.beginPath();
  ctx.rect(-radius, -radius, radius * 2, radius * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = warning ? "#ffd4c4" : live ? "#eed6ad" : "rgba(191,202,208,.7)";
  ctx.font = `600 ${Math.max(8, geometry.tile * 0.13)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(side[0].toUpperCase(), at.x, at.y + 0.5);
}

function drawObstacle(point) {
  const at = center(point);
  const r = geometry.tile * 0.28;
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.shadowColor = "rgba(0,0,0,.42)";
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;
  polygon(ctx, [[-r * .75, -r * .55], [-r * .1, -r], [r * .8, -r * .62], [r, r * .32], [r * .35, r], [-r * .7, r * .72], [-r, -r * .12]]);
  const stone = ctx.createLinearGradient(-r, -r, r, r);
  stone.addColorStop(0, "#5b6269");
  stone.addColorStop(.48, "#353e47");
  stone.addColorStop(1, "#202932");
  ctx.fillStyle = stone;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = "rgba(205,214,218,.42)";
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.strokeStyle = "rgba(13,18,24,.7)";
  ctx.beginPath();
  ctx.moveTo(-r * .36, -r * .48);
  ctx.lineTo(r * .14, -r * .05);
  ctx.lineTo(-r * .04, r * .52);
  ctx.moveTo(r * .12, -r * .04);
  ctx.lineTo(r * .56, r * .22);
  ctx.stroke();
  ctx.restore();
}

function drawBarriers(now) {
  const connected = connectedBarriers(state);
  const points = state.barriers.map((item) => ({ item, at: center(item), key: `${item.x},${item.y}` }));
  const core = center({ x: 3, y: 3 });
  const byKey = new Map(points.map((entry) => [entry.key, entry]));
  const linked = new Set();
  ctx.save();
  ctx.lineWidth = Math.max(2.4, geometry.tile * 0.075);
  ctx.lineCap = "round";
  for (const { item, at, key } of points) {
    if (!connected.has(key)) continue;
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      const nx = item.x + dx;
      const ny = item.y + dy;
      const otherKey = `${nx},${ny}`;
      const touchesCore = nx === 3 && ny === 3;
      const other = byKey.get(otherKey);
      if (!touchesCore && !connected.has(otherKey)) continue;
      const edgeKey = [key, otherKey].sort().join("|");
      if (linked.has(edgeKey)) continue;
      linked.add(edgeKey);
      const destination = touchesCore ? core : other?.at;
      if (!destination) continue;
      ctx.beginPath();
      ctx.moveTo(at.x, at.y);
      ctx.lineTo(destination.x, destination.y);
      const phase = item.phase === "white" ? "rgba(228,217,182,.46)" : "rgba(199,165,240,.52)";
      ctx.strokeStyle = phase;
      ctx.shadowColor = item.phase === "white" ? "rgba(228,217,182,.46)" : "rgba(199,165,240,.58)";
      ctx.shadowBlur = 7;
      ctx.stroke();
    }
  }
  ctx.restore();

  for (const { item, at, key } of points) {
    const live = connected.has(key);
    const color = item.phase === "white" ? palette.white : palette.black;
    const radius = geometry.tile * 0.34;
    ctx.save();
    ctx.translate(at.x, at.y);
    ctx.rotate(Math.PI / 4);
    ctx.shadowColor = live ? color : "transparent";
    ctx.shadowBlur = live ? 17 : 0;
    ctx.fillStyle = item.phase === "white" ? "rgba(222,213,183,.88)" : "rgba(161,124,210,.9)";
    ctx.strokeStyle = live ? "rgba(255,246,224,.9)" : "rgba(207,211,220,.4)";
    ctx.lineWidth = 1.25;
    roundRect(ctx, -radius * .76, -radius * .76, radius * 1.52, radius * 1.52, 3);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = item.phase === "white" ? "#514c3c" : "#30253f";
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawCore(now) {
  const at = center({ x: 3, y: 3 });
  const radius = geometry.tile * 0.38;
  const pulse = (Math.sin(now / 260) + 1) / 2;
  const glow = ctx.createRadialGradient(at.x, at.y, radius * .1, at.x, at.y, radius * 1.7);
  glow.addColorStop(0, state.light === "white" ? "rgba(239,225,184,.5)" : "rgba(200,164,239,.45)");
  glow.addColorStop(1, "rgba(187,151,211,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(at.x, at.y, radius * 1.75, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.rotate(now / 2200);
  ctx.shadowColor = state.light === "white" ? "rgba(239,225,184,.65)" : "rgba(200,164,239,.75)";
  ctx.shadowBlur = 15 + pulse * 11;
  polygon(ctx, [[0, -radius], [radius * .77, -radius * .38], [radius * .58, radius * .74], [0, radius], [-radius * .68, radius * .48], [-radius * .78, -radius * .42]]);
  const prism = ctx.createLinearGradient(-radius, -radius, radius, radius);
  prism.addColorStop(0, "#f0e3bf");
  prism.addColorStop(.38, state.light === "white" ? "#b7a77d" : "#b6a0d8");
  prism.addColorStop(1, "#635f6d");
  ctx.fillStyle = prism;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "rgba(255,247,223,.88)";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -radius * .78);
  ctx.lineTo(0, radius * .76);
  ctx.moveTo(-radius * .65, -radius * .38);
  ctx.lineTo(radius * .55, radius * .42);
  ctx.strokeStyle = "rgba(54,53,62,.38)";
  ctx.stroke();
  ctx.restore();
}

function drawPlayer(point, now) {
  const at = center(point);
  const radius = geometry.tile * .29;
  const bob = Math.sin(now / 170) * 1.3;
  ctx.save();
  ctx.translate(at.x, at.y + bob);
  ctx.shadowColor = "rgba(226,185,126,.7)";
  ctx.shadowBlur = 13;
  ctx.fillStyle = "rgba(226,185,126,.12)";
  ctx.beginPath();
  ctx.arc(0, 0, radius * 1.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  polygon(ctx, [[0, -radius], [radius * .82, -radius * .42], [radius * .72, radius * .48], [0, radius], [-radius * .72, radius * .48], [-radius * .82, -radius * .42]]);
  const metal = ctx.createLinearGradient(-radius, -radius, radius, radius);
  metal.addColorStop(0, "#f0d6a9");
  metal.addColorStop(.47, "#b58a5c");
  metal.addColorStop(1, "#5f5147");
  ctx.fillStyle = metal;
  ctx.fill();
  ctx.strokeStyle = "rgba(255,236,198,.95)";
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = "#323239";
  ctx.beginPath();
  ctx.arc(0, 0, radius * .24, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGuard(now) {
  const open = state.phase === "active" && isWindowOpen(state, now);
  if (!open && !state.guarded) return;
  const at = center(state.player);
  const radius = geometry.tile * (state.guarded ? .45 : .4);
  ctx.save();
  ctx.strokeStyle = state.guarded ? "rgba(142,208,188,.95)" : "rgba(229,194,133,.8)";
  ctx.shadowColor = state.guarded ? "rgba(142,208,188,.84)" : "rgba(229,194,133,.62)";
  ctx.shadowBlur = state.guarded ? 14 : 8;
  ctx.lineWidth = state.guarded ? 2.2 : 1.4;
  if (!state.guarded) ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.arc(at.x, at.y, radius, 0, Math.PI * 2);
  ctx.stroke();
  if (state.guarded) {
    ctx.setLineDash([]);
    for (const angle of [-Math.PI / 2, Math.PI / 6, (5 * Math.PI) / 6]) {
      ctx.beginPath();
      ctx.moveTo(at.x + Math.cos(angle - .2) * radius * .88, at.y + Math.sin(angle - .2) * radius * .88);
      ctx.lineTo(at.x + Math.cos(angle) * radius * 1.12, at.y + Math.sin(angle) * radius * 1.12);
      ctx.lineTo(at.x + Math.cos(angle + .2) * radius * .88, at.y + Math.sin(angle + .2) * radius * .88);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawRival(point, now) {
  const at = center(point);
  const radius = geometry.tile * .29;
  const pulse = (Math.sin(now / 130) + 1) / 2;
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.rotate(Math.PI / 4);
  ctx.shadowColor = "rgba(197,150,237,.85)";
  ctx.shadowBlur = 9 + pulse * 11;
  ctx.fillStyle = "rgba(70,48,92,.92)";
  ctx.strokeStyle = "#d0a7f4";
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(0, -radius);
  ctx.lineTo(radius * .82, 0);
  ctx.lineTo(0, radius);
  ctx.lineTo(-radius * .82, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "rgba(246,227,255,.84)";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-radius * .37, -radius * .34);
  ctx.lineTo(radius * .37, radius * .34);
  ctx.moveTo(radius * .37, -radius * .34);
  ctx.lineTo(-radius * .37, radius * .34);
  ctx.stroke();
  ctx.restore();
}

function drawHover() {
  if (!hover || state.phase !== "active") return;
  const at = center(hover);
  const radius = geometry.tile * .41;
  ctx.save();
  ctx.strokeStyle = mode === "tune" ? "rgba(200,164,239,.9)" : "rgba(228,207,164,.9)";
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.arc(at.x, at.y, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function draw(now = performance.now()) {
  if (!resize()) return;
  const rect = canvas.getBoundingClientRect();
  ctx.clearRect(0, 0, rect.width, rect.height);
  drawBackground(rect.width, rect.height, now);
  for (const side of sides) drawSocket(side, SOCKETS[side], now);
  for (const point of state.obstacles) drawObstacle(point);
  drawBarriers(now);
  drawCore(now);
  drawRival(state.rival, now);
  drawPlayer(state.player, now);
  drawGuard(now);
  drawHover();
}

function selectMode(nextMode) {
  if (!modeName[nextMode]) return;
  mode = nextMode;
  document.querySelectorAll("[data-mode]").forEach((button) => {
    const active = button.dataset.mode === mode;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  $("modeBadge").textContent = modeName[mode];
  const hints = {
    glide: "方向键 / WASD：沿行列滑行。点棋盘也可朝相邻方向滑行。",
    build: "点一个空格搭幕；新棱幕必须贴住星核或已通电护幕。",
    tune: "点选一片棱幕，将它翻转到另一种相位。",
    dismantle: "点选一片棱幕拆除，并回收一格电容。",
    surge: "按方向或点棋盘选择方向：越过一格，每波一次。",
  };
  $("controlHint").textContent = hints[mode];
  draw();
}

function persist() {
  if (state.phase === "ready") return;
  try {
    localStorage.setItem(storeKey, JSON.stringify(state));
    saveMessage = "本机进度已自动保存";
  } catch {
    saveMessage = "此浏览器未允许本机存档";
  }
  $("saveStatus").textContent = saveMessage;
}

function updatePanel(now = performance.now()) {
  const labels = { ready: "待启印", active: "守印中", won: "守印完成", lost: "星核失守" };
  const active = state.phase === "active";
  const open = active && isWindowOpen(state, now);
  const coverageState = coverage(state);
  $("status").textContent = labels[state.phase];
  $("statusLamp").dataset.live = String(active);
  $("statusLamp").dataset.danger = String(state.phase === "lost" || state.core === 1);
  $("waveLabel").textContent = `冲击 ${String(Math.min(state.wave, 5)).padStart(2, "0")} / 05`;
  $("coreMetric").innerHTML = `${String(state.core).padStart(2, "0")} <small>/ 03</small>`;
  $("rivalMetric").innerHTML = `${String(state.rival.health).padStart(2, "0")} <small>/ 03</small>`;
  $("phaseMetric").textContent = phaseName[state.light];
  $("sparkMetric").innerHTML = `${String(state.spark).padStart(2, "0")} <small>/ 05</small>`;
  $("phaseStamp").dataset.phase = state.light;
  $("phaseStamp").innerHTML = `<i></i> ${state.light.toUpperCase()} PHASE`;
  $("message").textContent = state.message;
  $("coverageCount").textContent = `${coverageState.powered} / 4 接通`;
  $("beatMetric").textContent = `第 ${String(state.beat).padStart(2, "0")} 拍`;
  const windowText = state.guarded ? "守势已架" : open ? "守势窗口" : state.warningSide ? "冲击在途" : "等待蓄击";
  $("windowMetric").textContent = windowText;
  $("windowMetric").dataset.open = String(open);
  $("saveStatus").textContent = saveMessage;
  $("guard").classList.toggle("is-armed", state.guarded);
  $("guard").disabled = !open || !active || state.guarded;
  const distance = Math.abs(state.player.x - state.rival.x) + Math.abs(state.player.y - state.rival.y);
  $("strike").disabled = !open || !active || distance !== 1;
  $("surge").disabled = !active || state.surgeUsed || state.spark < 2;
  document.querySelectorAll(".tool-button").forEach((button) => { button.disabled = !active; });
  document.querySelectorAll(".direction-pad button").forEach((button) => { button.disabled = !active; });
  $("coverLayer").hidden = active;
  if (state.phase === "won") {
    $("coverTitle").textContent = "星核稳定";
    $("coverText").textContent = state.message;
    $("start").innerHTML = "再守一次 <span>↻</span>";
  } else if (state.phase === "lost") {
    $("coverTitle").textContent = "棱幕失守";
    $("coverText").textContent = `${state.message} 调整建幕或反击节奏后可以重新挑战。`;
    $("start").innerHTML = "重新守印 <span>↻</span>";
  } else if (state.phase === "ready") {
    $("coverTitle").textContent = "棱幕待启";
    $("coverText").textContent = "镜面斗士每四拍冲击当前侧门。接入棱幕、读准闪灯，在节拍窗口里守势或反击。";
    $("start").innerHTML = "开始守印 <span>→</span>";
  }
  $("sealList").replaceChildren(...sides.map((side) => {
    const item = state.barriers.find((barrier) => barrier.x === SOCKETS[side].x && barrier.y === SOCKETS[side].y);
    const connected = item && coverageState.powered > 0 && connectedBarriers(state).has(`${item.x},${item.y}`);
    const current = state.warningSide === side;
    const el = document.createElement("div");
    el.className = "seal";
    el.dataset.powered = String(Boolean(connected));
    el.dataset.active = String(current);
    el.dataset.phase = item?.phase || "";
    const sideText = document.createElement("span");
    sideText.textContent = sideName[side];
    const phaseText = document.createElement("span");
    phaseText.textContent = item ? `${item.phase === "white" ? "白" : "黑"}${connected ? " · 通电" : " · 断路"}` : "空缺";
    el.append(sideText, phaseText);
    return el;
  }));
  draw(now);
}

function act(command) {
  if (state.phase !== "active") return;
  state = step(state, command, performance.now());
  persist();
  updatePanel();
}

function directionFor(point) {
  const dx = point.x - state.player.x;
  const dy = point.y - state.player.y;
  if (dx === 0 && dy === 0) return null;
  if (Math.abs(dx) >= Math.abs(dy)) return dx < 0 ? "west" : "east";
  return dy < 0 ? "north" : "south";
}

function targetFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  const x = event.clientX - rect.left - geometry.x;
  const y = event.clientY - rect.top - geometry.y;
  const pitch = geometry.tile + geometry.gap;
  const col = Math.floor(x / pitch);
  const row = Math.floor(y / pitch);
  if (col < 0 || col > 6 || row < 0 || row > 6) return null;
  const localX = x - col * pitch;
  const localY = y - row * pitch;
  if (localX > geometry.tile || localY > geometry.tile) return null;
  return { x: col, y: row };
}

function boardAction(point) {
  if (!point || state.phase !== "active") return;
  if (mode === "glide" || mode === "surge") {
    const direction = directionFor(point);
    if (direction) act({ type: mode, direction });
    return;
  }
  act({ type: mode, x: point.x, y: point.y });
}

function reset() {
  try {
    localStorage.removeItem(storeKey);
    saveMessage = "已重开，本机进度已清除";
  } catch {
    saveMessage = "此浏览器未允许清除本机存档";
  }
  state = create(110);
  selectMode("glide");
  updatePanel();
}

function tick() {
  if (document.visibilityState === "visible") {
    const next = advance(state, performance.now());
    if (next !== state) {
      state = next;
      persist();
    }
    updatePanel();
  }
  frame = window.setTimeout(tick, 70);
}

$("start").addEventListener("click", () => {
  if (state.phase === "won" || state.phase === "lost") state = create(110);
  state = start(state, performance.now());
  persist();
  updatePanel();
});
$("reset").addEventListener("click", reset);
document.querySelectorAll("[data-mode]").forEach((button) => button.addEventListener("click", () => selectMode(button.dataset.mode)));
document.querySelectorAll("[data-direction]").forEach((button) => button.addEventListener("click", () => {
  if (state.phase !== "active") return;
  const direction = button.dataset.direction;
  act({ type: mode === "surge" ? "surge" : "glide", direction });
}));
$("guard").addEventListener("click", () => act({ type: "guard" }));
$("strike").addEventListener("click", () => act({ type: "strike" }));
canvas.addEventListener("pointermove", (event) => {
  hover = targetFromEvent(event);
  draw();
});
canvas.addEventListener("pointerleave", () => { hover = null; draw(); });
canvas.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  boardAction(targetFromEvent(event));
});
window.addEventListener("keydown", (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
  const directions = { ArrowUp: "north", KeyW: "north", ArrowRight: "east", KeyD: "east", ArrowDown: "south", KeyS: "south", ArrowLeft: "west", KeyA: "west" };
  if (directions[event.code] && state.phase === "active") {
    event.preventDefault();
    const direction = directions[event.code];
    act({ type: mode === "surge" ? "surge" : "glide", direction });
  } else if (event.code === "Space" && state.phase === "active") {
    event.preventDefault();
    act({ type: "guard" });
  } else if (event.code === "KeyF" && state.phase === "active") {
    event.preventDefault();
    act({ type: "strike" });
  } else if (event.code === "KeyB") selectMode("build");
  else if (event.code === "KeyT") selectMode("tune");
  else if (event.code === "KeyX") selectMode("dismantle");
  else if (event.code === "Digit2") selectMode(mode === "surge" ? "glide" : "surge");
  else if (event.code === "Escape" && state.phase === "active") reset();
});
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") {
    hiddenAt = performance.now();
    return;
  }
  if (hiddenAt !== null && state.phase === "active") {
    const pauseDuration = performance.now() - hiddenAt;
    state.lastBeatAt += pauseDuration;
    if (Number.isFinite(state.windowAt)) state.windowAt += pauseDuration;
  }
  hiddenAt = null;
  updatePanel();
});
window.addEventListener("resize", draw, { passive: true });

selectMode("glide");
updatePanel();
frame = window.setTimeout(tick, Math.max(1, BEAT_MS / 13));

