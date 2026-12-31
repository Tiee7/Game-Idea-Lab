import {
  MAX_HULL,
  SIGILS,
  canAim,
  createRun,
  currentPair,
  currentWeakness,
  fire,
  guard,
  move,
  pairSigils,
  pause,
  resume,
  start,
  stateValid,
  warningCells,
  warningName,
} from "./game.js";
import { sound } from "../sound.js";

const $ = (id) => document.getElementById(id);
const canvas = $("field");
const ctx = canvas.getContext("2d", { alpha: true });
const STORE_KEY = "game-idea-lab.sigil-hunt.112";
const byId = Object.fromEntries(SIGILS.map((sigil) => [sigil.id, sigil]));
let state = createRun(112);
let feedback = "";
let feedbackTimer = 0;
let hoverCell = null;
let drag = null;
let frame = 0;
let geometry = { x: 0, y: 0, pitch: 0, tile: 0, size: 0 };

try {
  const saved = JSON.parse(localStorage.getItem(STORE_KEY));
  if (stateValid(saved) && saved.phase !== "ready") {
    state = saved.phase === "active" ? { ...saved, phase: "paused", message: "本机战局已续接并暂停。" } : saved;
    feedback = state.phase === "paused" ? "本机战局已续接，点继续后从当前命令格接着行动。" : "上次战局已记录；可重开固定阵盘。";
  }
} catch {
  feedback = "本机存档不可读；重开会建立新阵盘。";
}

function save() {
  if (state.phase === "ready") {
    localStorage.removeItem(STORE_KEY);
    return;
  }
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch { feedback = "浏览器未允许保存战局。"; }
}

function setFeedback(message) {
  feedback = message;
  feedbackTimer = performance.now() + 2600;
  renderHud();
}

function update(next) {
  if (next === state) return false;
  const previous = state;
  state = next;
  save();
  feedback = "";
  if (next.phase === "won") sound("win");
  else if (next.phase === "lost") sound("loss");
  else if (next.player.hull < previous.player.hull) sound("hurt");
  else if (next.rival.armor < previous.rival.armor) sound("shot");
  else if (next.pairedCount > previous.pairedCount) sound("rune");
  else if (next.player.x !== previous.player.x || next.player.y !== previous.player.y) sound("dodge");
  else if (next.shield !== previous.shield) sound("cast");
  else sound("select");
  renderHud();
  draw(performance.now());
  return true;
}

function reset(seed = state.seed) {
  state = createRun(seed);
  feedback = "";
  drag = null;
  save();
  renderHud();
  draw(performance.now());
}

function round2(value) { return String(value).padStart(2, "0"); }
function pointKey(point) { return `${point.x},${point.y}`; }
function same(a, b) { return a.x === b.x && a.y === b.y; }

function endpointAt(point) {
  for (const pair of state.pairs) {
    const index = pair.cells.findIndex((cell) => same(cell, point));
    if (index >= 0) return { id: pair.id, index, linked: pair.linked };
  }
  return null;
}

function cellsAlignedForAim(target) {
  return canAim(state, target);
}

function renderPairs() {
  const list = $("pairList");
  list.replaceChildren();
  for (const sigil of SIGILS) {
    const pair = currentPair(state, sigil.id);
    const button = document.createElement("button");
    button.className = "pair-button";
    button.type = "button";
    button.dataset.pair = sigil.id;
    button.dataset.linked = String(pair.linked);
    button.dataset.ready = String(state.ammo[sigil.id] > 0);
    button.style.setProperty("--sigil", sigil.color);
    button.disabled = state.phase !== "active" || pair.linked || state.actionsLeft < 1;
    const heading = document.createElement("span");
    heading.className = "pair-head";
    heading.innerHTML = `<span aria-hidden="true">${sigil.glyph}</span><span class="pair-count">弹 × ${state.ammo[sigil.id]}</span>`;
    const name = document.createElement("span");
    name.className = "pair-name";
    name.textContent = sigil.name;
    const status = document.createElement("span");
    status.className = "pair-status";
    status.textContent = pair.linked ? "已接通 · 已装填" : "连接双印 · 产出 1 弹";
    button.append(heading, name, status);
    button.addEventListener("click", () => {
      if (!pair.linked && update(pairSigils(state, sigil.id))) return;
      setFeedback("这一组星印已经接通，或当前没有可用命令。重开后可重新装填。");
    });
    list.append(button);
  }
}

function renderHud() {
  const active = state.phase === "active";
  const paused = state.phase === "paused";
  const currentColor = byId[currentWeakness(state)];
  $("roundLabel").textContent = `回合 ${round2(state.round)} / ${round2(state.maxRounds)}`;
  $("fieldHint").textContent = `阵号 ${state.seed} · 拖接同纹 · 沿线瞄准`;
  $("hullMetric").innerHTML = `${round2(state.player.hull)} <small>/ 03</small>`;
  $("armorMetric").innerHTML = `${round2(state.rival.armor)} <small>/ 03</small>`;
  $("weakMetric").textContent = currentColor.name;
  $("weakMetric").style.color = currentColor.color;
  $("actionsMetric").innerHTML = `${round2(state.actionsLeft)} <small>次</small>`;
  $("warningBadge").textContent = state.phase === "ready" ? "预告待启" : warningName(state.warning);
  $("rivalState").textContent = `${state.rival.armor} 层镜甲 · ${state.pairedCount}/3 组星印已接通`;
  $("shieldState").textContent = state.shield ? "护盾待结算" : "护盾未启";
  $("shieldState").dataset.active = String(state.shield);
  $("pairCount").textContent = `${state.pairedCount} / 3 组接通`;
  $("status").textContent = state.phase === "ready" ? "待启航" : state.phase === "active" ? "交火中" : state.phase === "paused" ? "已暂停" : state.phase === "won" ? "星盘静默" : "护航失败";
  $("statusLamp").dataset.live = String(active);
  $("statusLamp").dataset.danger = String(state.phase === "lost");
  $("modeBadge").textContent = state.phase === "ready" ? "待命" : active ? "交火" : paused ? "暂停" : state.phase === "won" ? "完成" : "重整";
  $("message").textContent = feedbackTimer > performance.now() && feedback ? feedback : state.message;
  $("fireCopy").textContent = state.ammo[currentWeakness(state)] > 0 ? `已装填 ${state.ammo[currentWeakness(state)]} 枚 · 当前弱点匹配` : "无匹配弹 · 拖接同纹星印";
  $("fire").disabled = !active || state.ammo[currentWeakness(state)] < 1 || !canAim(state);
  $("guard").disabled = !active || state.shield;
  document.querySelectorAll("[data-move]").forEach((button) => { button.disabled = !active; });
  $("pause").disabled = !active && !paused;
  $("pause").textContent = paused ? "继续" : "暂停";
  $("coverLayer").hidden = active;
  if (state.phase === "ready") {
    $("coverTitle").textContent = "镜甲待击";
    $("coverText").textContent = "每轮有两次命令。先读红色预告线，再拖接两枚同纹星印装填；对准骑士当前露出的弱点颜色开火。";
    $("start").textContent = "开始巡弋　→";
  } else if (paused) {
    $("coverTitle").textContent = "战局暂停";
    $("coverText").textContent = `第 ${state.round} 轮还有 ${state.actionsLeft} 次命令。符艇坐标、星印和当前预告线都已保存在本机。`;
    $("start").textContent = "继续巡弋　→";
  } else {
    $("coverTitle").textContent = state.phase === "won" ? "星盘重归静默" : "符艇需要整备";
    $("coverText").textContent = state.phase === "won" ? "三层镜甲已碎。固定阵盘可以重开，也可先复盘你如何安排装填与闪避。" : "耐久耗尽或镜甲尚未击穿。重新读预告线，提前装入下一种弱点颜色。";
    $("start").textContent = "重排阵盘　↻";
  }
  const log = $("eventLog");
  log.replaceChildren();
  for (const entry of state.log.slice(0, 4)) {
    const line = document.createElement("p");
    line.textContent = entry;
    log.append(line);
  }
  renderPairs();
}

function resize() {
  const rect = canvas.getBoundingClientRect();
  if (rect.width < 32 || rect.height < 32) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (canvas.width !== Math.round(rect.width * dpr) || canvas.height !== Math.round(rect.height * dpr)) {
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const size = Math.max(150, Math.min(rect.width - 44, rect.height - 68, 510));
  const pitch = size / 7;
  geometry = { x: (rect.width - size) / 2, y: (rect.height - size) / 2 - 2, pitch, tile: pitch * 0.87, size };
  canvas.dataset.gridX = String(geometry.x);
  canvas.dataset.gridY = String(geometry.y);
  canvas.dataset.tileSize = String(geometry.tile);
  canvas.dataset.tileGap = String(geometry.pitch - geometry.tile);
  canvas.dataset.boardSize = String(geometry.size);
  draw(performance.now());
}

function center(point) {
  return { x: geometry.x + (point.x + 0.5) * geometry.pitch, y: geometry.y + (point.y + 0.5) * geometry.pitch };
}

function gridPoint(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const x = clientX - rect.left;
  const y = clientY - rect.top;
  const col = Math.floor((x - geometry.x) / geometry.pitch);
  const row = Math.floor((y - geometry.y) / geometry.pitch);
  if (col < 0 || col >= 7 || row < 0 || row >= 7) return null;
  return { x: col, y: row };
}

function rounded(c, x, y, w, h, r) {
  c.beginPath();
  c.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
}

function polygon(c, points) {
  c.beginPath();
  c.moveTo(points[0].x, points[0].y);
  for (const point of points.slice(1)) c.lineTo(point.x, point.y);
  c.closePath();
}

function line(c, a, b, color, width = 1, dash = []) {
  c.beginPath();
  c.moveTo(a.x, a.y);
  c.lineTo(b.x, b.y);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.setLineDash(dash);
  c.stroke();
  c.setLineDash([]);
}

function drawBackplate(w, h, now) {
  const glow = ctx.createRadialGradient(w * .52, h * .43, 15, w * .52, h * .5, Math.max(w, h) * .72);
  glow.addColorStop(0, "rgba(62,80,90,.27)");
  glow.addColorStop(.54, "rgba(25,34,44,.18)");
  glow.addColorStop(1, "rgba(7,11,17,.5)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 64; i += 1) {
    const seed = (i * 73 + 19) % 997;
    const x = (seed * 31 % 997) / 997 * w;
    const y = (seed * 71 % 991) / 991 * h;
    const pulse = .32 + ((Math.sin(now / 880 + i * 1.7) + 1) / 2) * .44;
    ctx.fillStyle = `rgba(202,214,221,${pulse * .33})`;
    ctx.beginPath();
    ctx.arc(x, y, i % 9 === 0 ? 1.1 : .65, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBoard(now) {
  const { x, y, pitch, tile, size } = geometry;
  const pulse = (Math.sin(now / 640) + 1) / 2;
  const outer = size + 30;
  ctx.save();
  ctx.shadowColor = `rgba(131,213,199,${.12 + pulse * .11})`;
  ctx.shadowBlur = 24 + pulse * 10;
  ctx.strokeStyle = "rgba(182,202,211,.25)";
  ctx.lineWidth = 1;
  rounded(ctx, x - 15, y - 15, outer, outer, 12);
  ctx.stroke();
  ctx.restore();

  const corners = [
    [{ x: x - 21, y: y + 12 }, { x: x - 21, y: y - 21 }, { x: x + 12, y: y - 21 }],
    [{ x: x + size - 12, y: y - 21 }, { x: x + size + 21, y: y - 21 }, { x: x + size + 21, y: y + 12 }],
    [{ x: x - 21, y: y + size - 12 }, { x: x - 21, y: y + size + 21 }, { x: x + 12, y: y + size + 21 }],
    [{ x: x + size - 12, y: y + size + 21 }, { x: x + size + 21, y: y + size + 21 }, { x: x + size + 21, y: y + size - 12 }],
  ];
  for (const points of corners) {
    polygon(ctx, points);
    ctx.strokeStyle = "rgba(219,183,131,.52)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(x + size / 2, y + size / 2);
  ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = "rgba(165,190,198,.075)";
  ctx.lineWidth = 1;
  ctx.strokeRect(-size * .44, -size * .44, size * .88, size * .88);
  ctx.restore();

  for (let row = 0; row < 7; row += 1) {
    for (let col = 0; col < 7; col += 1) {
      const px = x + col * pitch + (pitch - tile) / 2;
      const py = y + row * pitch + (pitch - tile) / 2;
      const isWarning = warningCells(state.warning).some((point) => point.x === col && point.y === row);
      const isHover = hoverCell && hoverCell.x === col && hoverCell.y === row;
      const fill = ctx.createLinearGradient(px, py, px + tile, py + tile);
      fill.addColorStop(0, (row + col) % 2 === 0 ? "#27313a" : "#222c35");
      fill.addColorStop(1, (row * 3 + col) % 4 === 0 ? "#18212b" : "#1c2630");
      rounded(ctx, px, py, tile, tile, Math.max(3, pitch * .09));
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = isWarning ? `rgba(231,131,124,${.3 + pulse * .35})` : "rgba(202,217,222,.075)";
      ctx.lineWidth = isWarning ? 1.15 : .75;
      ctx.stroke();
      if (isWarning) {
        ctx.fillStyle = `rgba(213,93,92,${.04 + pulse * .075})`;
        rounded(ctx, px, py, tile, tile, Math.max(3, pitch * .09));
        ctx.fill();
        if (col === Math.floor(state.warning.value) || row === Math.floor(state.warning.value)) {
          ctx.fillStyle = "rgba(231,131,124,.65)";
          ctx.beginPath();
          ctx.arc(px + tile - 5, py + 5, 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (isHover && state.phase === "active") {
        ctx.strokeStyle = "rgba(236,218,177,.43)";
        ctx.lineWidth = 1;
        rounded(ctx, px + 2, py + 2, tile - 4, tile - 4, Math.max(2, pitch * .07));
        ctx.stroke();
      }
    }
  }

  ctx.save();
  ctx.fillStyle = "rgba(158,177,186,.52)";
  ctx.font = `${Math.max(7, pitch * .17)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let i = 0; i < 7; i += 1) {
    ctx.fillText(String.fromCharCode(65 + i), x + (i + .5) * pitch, y - 9);
    ctx.fillText(String(i + 1), x - 10, y + (i + .5) * pitch);
  }
  ctx.restore();
}

function drawWarning(now) {
  if (state.phase === "ready") return;
  const cells = warningCells(state.warning);
  if (cells.length < 2) return;
  const first = center(cells[0]);
  const last = center(cells[cells.length - 1]);
  const pulse = .52 + (Math.sin(now / 270) + 1) * .16;
  ctx.save();
  ctx.shadowColor = `rgba(231,131,124,${pulse})`;
  ctx.shadowBlur = 14;
  line(ctx, first, last, `rgba(237,128,119,${pulse})`, 2.5, [5, 5]);
  ctx.restore();
  for (const point of [first, last]) {
    ctx.beginPath();
    ctx.arc(point.x, point.y, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = "#e58179";
    ctx.fill();
  }
}

function drawObelisk(point, now) {
  const at = center(point);
  const r = geometry.pitch * .22;
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.shadowColor = "rgba(170,183,192,.25)";
  ctx.shadowBlur = 12;
  polygon(ctx, [{ x: 0, y: -r * 1.05 }, { x: r * .82, y: -.1 * r }, { x: r * .62, y: r }, { x: -r * .62, y: r }, { x: -r * .82, y: -.1 * r }]);
  const metal = ctx.createLinearGradient(-r, -r, r, r);
  metal.addColorStop(0, "#9a9e9a");
  metal.addColorStop(.42, "#424c55");
  metal.addColorStop(1, "#242e38");
  ctx.fillStyle = metal;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "rgba(226,216,185,.45)";
  ctx.lineWidth = 1;
  ctx.stroke();
  line(ctx, { x: -r * .48, y: r * .52 }, { x: 0, y: -r * .55 }, "rgba(224,224,206,.52)", .9);
  line(ctx, { x: 0, y: -r * .55 }, { x: r * .48, y: r * .52 }, "rgba(139,214,204,.42)", .9);
  ctx.fillStyle = `rgba(206,222,216,${.55 + Math.sin(now / 460 + point.x) * .18})`;
  ctx.beginPath(); ctx.arc(0, -r * .17, Math.max(1.3, r * .11), 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawSigils(now) {
  for (const pair of state.pairs) {
    const sigil = byId[pair.id];
    const color = sigil.color;
    if (pair.linked) {
      const a = center(pair.cells[0]);
      const b = center(pair.cells[1]);
      ctx.save();
      ctx.shadowColor = color;
      ctx.shadowBlur = 12;
      line(ctx, a, b, `${color}70`, 1.7, [4, 5]);
      ctx.restore();
    }
    for (let i = 0; i < pair.cells.length; i += 1) {
      const point = pair.cells[i];
      const at = center(point);
      const r = geometry.pitch * .24;
      const selected = drag?.kind === "pair" && same(drag.point, point);
      const alpha = pair.linked ? .64 : .86 + (Math.sin(now / 520 + point.x * 2) + 1) * .06;
      ctx.save();
      ctx.translate(at.x, at.y);
      ctx.rotate(Math.PI / 4);
      ctx.shadowColor = color;
      ctx.shadowBlur = (selected ? 19 : 10) + Math.sin(now / 400) * 2;
      ctx.strokeStyle = `${color}${Math.floor(alpha * 255).toString(16).padStart(2, "0")}`;
      ctx.fillStyle = pair.linked ? "rgba(13,23,29,.76)" : "rgba(13,21,28,.92)";
      ctx.lineWidth = 1.45;
      ctx.beginPath();
      ctx.rect(-r * .78, -r * .78, r * 1.56, r * 1.56);
      ctx.fill();
      ctx.stroke();
      ctx.rotate(-Math.PI / 4);
      ctx.shadowBlur = 5;
      ctx.fillStyle = color;
      ctx.font = `600 ${Math.max(12, r * 1.2)}px Georgia,serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(sigil.glyph, 0, 1);
      ctx.restore();
      if (pair.linked) {
        ctx.fillStyle = "rgba(227,238,230,.8)";
        ctx.font = `7px ui-monospace,monospace`;
        ctx.textAlign = "center";
        ctx.fillText("LINK", at.x, at.y + r * 1.3);
      }
      if (i === 0 && !pair.linked) {
        ctx.fillStyle = "rgba(208,220,221,.54)";
        ctx.font = `7px ui-monospace,monospace`;
        ctx.textAlign = "center";
        ctx.fillText("A", at.x, at.y + r * 1.3);
      } else if (!pair.linked) {
        ctx.fillStyle = "rgba(208,220,221,.54)";
        ctx.font = `7px ui-monospace,monospace`;
        ctx.textAlign = "center";
        ctx.fillText("B", at.x, at.y + r * 1.3);
      }
    }
  }
}

function drawPlayer(now) {
  const at = center(state.player);
  const r = geometry.pitch * .29;
  const threat = state.phase === "active" && isWarningCellForPlayer();
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.rotate(-Math.PI / 2 + (Math.sin(now / 550) * .035));
  ctx.shadowColor = threat ? "rgba(231,131,124,.86)" : "rgba(131,213,199,.78)";
  ctx.shadowBlur = 17;
  polygon(ctx, [
    { x: r * 1.4, y: 0 }, { x: r * .2, y: -r * .8 }, { x: -r * .85, y: -r * .72 },
    { x: -r * .56, y: 0 }, { x: -r * .85, y: r * .72 }, { x: r * .2, y: r * .8 },
  ]);
  const hull = ctx.createLinearGradient(-r, -r, r, r);
  hull.addColorStop(0, "#e1d1ad");
  hull.addColorStop(.37, "#8abfb5");
  hull.addColorStop(1, "#31525a");
  ctx.fillStyle = hull;
  ctx.fill();
  ctx.strokeStyle = "rgba(239,238,222,.82)";
  ctx.lineWidth = 1.05;
  ctx.stroke();
  ctx.shadowBlur = 0;
  polygon(ctx, [{ x: r * .64, y: 0 }, { x: r * .03, y: -r * .37 }, { x: -r * .42, y: -r * .3 }, { x: -r * .18, y: 0 }, { x: -r * .42, y: r * .3 }, { x: r * .03, y: r * .37 }]);
  ctx.fillStyle = "#243943";
  ctx.fill();
  ctx.strokeStyle = "rgba(210,234,219,.55)";
  ctx.stroke();
  ctx.fillStyle = "rgba(231,245,220,.85)";
  ctx.beginPath(); ctx.ellipse(-r * .08, 0, r * .2, r * .34, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  for (let i = 0; i < MAX_HULL; i += 1) {
    ctx.beginPath();
    ctx.arc(at.x - r * .6 + i * r * .6, at.y + r * 1.12, 1.45, 0, Math.PI * 2);
    ctx.fillStyle = i < state.player.hull ? "#90d9cc" : "rgba(155,171,177,.25)";
    ctx.fill();
  }
}

function isWarningCellForPlayer() {
  return warningCells(state.warning).some((point) => same(point, state.player));
}

function drawRival(now) {
  const at = center(state.rival);
  const r = geometry.pitch * .31;
  const weak = byId[currentWeakness(state)];
  const pulse = (Math.sin(now / 390) + 1) / 2;
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.shadowColor = weak.color;
  ctx.shadowBlur = 15 + pulse * 9;
  ctx.strokeStyle = `${weak.color}99`;
  ctx.lineWidth = 1.15;
  for (let i = 0; i < Math.max(0, state.rival.armor); i += 1) {
    const start = -Math.PI * .72 + i * Math.PI * .55;
    ctx.beginPath(); ctx.arc(0, 0, r * (1.45 + (i % 2) * .14), start, start + Math.PI * .34); ctx.stroke();
  }
  polygon(ctx, [{ x: 0, y: -r * 1.15 }, { x: r * .94, y: -r * .36 }, { x: r * .72, y: r * .8 }, { x: 0, y: r * 1.08 }, { x: -r * .72, y: r * .8 }, { x: -r * .94, y: -r * .36 }]);
  const shell = ctx.createLinearGradient(-r, -r, r, r);
  shell.addColorStop(0, "#8d7d93");
  shell.addColorStop(.44, "#3c3948");
  shell.addColorStop(1, "#1a222d");
  ctx.fillStyle = shell;
  ctx.fill();
  ctx.strokeStyle = "rgba(225,198,166,.83)";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.shadowBlur = 0;
  polygon(ctx, [{ x: 0, y: -r * .65 }, { x: r * .55, y: -.1 * r }, { x: r * .35, y: r * .55 }, { x: 0, y: r * .72 }, { x: -r * .35, y: r * .55 }, { x: -r * .55, y: -.1 * r }]);
  ctx.fillStyle = "#222a34";
  ctx.fill();
  ctx.strokeStyle = "rgba(188,207,213,.56)";
  ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-r * .42, r * .05); ctx.lineTo(0, -r * .1); ctx.lineTo(r * .42, r * .05); ctx.strokeStyle = weak.color; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.fillStyle = weak.color;
  ctx.beginPath(); ctx.arc(0, r * .14, r * .08, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawAim(now) {
  if (!drag || drag.kind !== "aim" || !hoverCell) return;
  const from = center(state.player);
  const to = center(hoverCell);
  const valid = canAim(state, hoverCell);
  ctx.save();
  ctx.shadowColor = valid ? "rgba(131,213,199,.8)" : "rgba(231,131,124,.7)";
  ctx.shadowBlur = 11;
  line(ctx, from, to, valid ? "rgba(131,213,199,.87)" : "rgba(231,131,124,.77)", 1.7, [3, 4]);
  ctx.restore();
  ctx.beginPath();
  ctx.arc(to.x, to.y, 5 + Math.sin(now / 150) * 1.1, 0, Math.PI * 2);
  ctx.strokeStyle = valid ? "#9be4d5" : "#e68a83";
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

function draw(now = performance.now()) {
  if (!canvas.clientWidth || !canvas.clientHeight) return;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  ctx.clearRect(0, 0, width, height);
  drawBackplate(width, height, now);
  drawBoard(now);
  drawWarning(now);
  for (const obstacle of state.obstacles) drawObelisk(obstacle, now);
  drawSigils(now);
  drawAim(now);
  drawRival(now);
  drawPlayer(now);
}

function animate(now) {
  draw(now);
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) frame = requestAnimationFrame(animate);
}

function doStart() {
  if (state.phase === "ready") update(start(state));
  else if (state.phase === "paused") update(resume(state));
  else reset();
}

$("start").addEventListener("click", doStart);
$("reset").addEventListener("click", () => reset());
$("newPattern").addEventListener("click", () => reset(state.seed + 1));
$("pause").addEventListener("click", () => {
  if (state.phase === "active") update(pause(state));
  else if (state.phase === "paused") update(resume(state));
});
$("fire").addEventListener("click", () => {
  if (!update(fire(state))) setFeedback("当前没有同色弹药，或射线被 obelisk 挡住；拖接星印或换到无遮挡射线。".replace("obelisk", "石碑"));
});
$("guard").addEventListener("click", () => {
  if (!update(guard(state))) setFeedback("护盾已升起，或当前没有可用命令。 ");
});
document.querySelectorAll("[data-move]").forEach((button) => {
  button.addEventListener("click", () => {
    const [dx, dy] = button.dataset.move.split(",").map(Number);
    if (!update(move(state, dx, dy))) setFeedback("这格无法驶入；检查棋盘边缘、石碑和剩余命令。 ");
  });
});

function onCanvasDown(event) {
  event.preventDefault();
  if (state.phase !== "active") return;
  const point = gridPoint(event.clientX, event.clientY);
  if (!point) return;
  const endpoint = endpointAt(point);
  if (endpoint && !endpoint.linked) {
    drag = { kind: "pair", point, endpoint };
  } else if (same(point, state.player)) {
    drag = { kind: "aim", point };
  } else if (same(point, state.rival)) {
    if (!update(fire(state, point))) setFeedback("先装填骑士当前弱点颜色，并确认射线没有被石碑挡住。 ");
    return;
  } else {
    drag = { kind: "move", point: { x: state.player.x, y: state.player.y } };
  }
  canvas.setPointerCapture(event.pointerId);
  draw(performance.now());
}

function onCanvasMove(event) {
  const point = gridPoint(event.clientX, event.clientY);
  hoverCell = point;
  if (drag) draw(performance.now());
}

function onCanvasUp(event) {
  if (!drag) return;
  event.preventDefault();
  const target = gridPoint(event.clientX, event.clientY);
  const source = drag;
  drag = null;
  if (!target) { draw(performance.now()); return; }
  if (source.kind === "pair") {
    const endpoint = endpointAt(target);
    if (endpoint && endpoint.id === source.endpoint.id && endpoint.index !== source.endpoint.index && !endpoint.linked) {
      if (!update(pairSigils(state, endpoint.id, source.endpoint.index, endpoint.index))) setFeedback("这组星印已接通，或本轮已经用完两次命令。 ");
    } else if (!same(target, source.point)) {
      setFeedback("请将拖线落在同组的另一枚星印上；错误配对不会消耗命令。 ");
    }
  } else if (source.kind === "aim") {
    if (same(target, state.rival) || canAim(state, target)) {
      if (!update(fire(state, target))) setFeedback("射线有效，但还没有装入当前弱点颜色的符弹。 ");
    } else if (!same(target, source.point)) {
      setFeedback("瞄准线需与骑士共处横、竖或四十五度直线，并避开石碑。 ");
    }
  } else {
    const dx = target.x - source.point.x;
    const dy = target.y - source.point.y;
    if (Math.abs(dx) + Math.abs(dy) === 1) {
      if (!update(move(state, dx, dy))) setFeedback("这格无法驶入；检查棋盘边缘、石碑和剩余命令。 ");
    } else if (same(target, state.rival) && canAim(state, target)) {
      if (!update(fire(state, target))) setFeedback("先装填骑士当前弱点颜色的符弹。 ");
    } else {
      setFeedback("点相邻格驾驶一格；从符艇格起拖动可瞄准骑士。 ");
    }
  }
  draw(performance.now());
}

canvas.addEventListener("pointerdown", onCanvasDown);
canvas.addEventListener("pointermove", onCanvasMove);
canvas.addEventListener("pointerup", onCanvasUp);
canvas.addEventListener("pointercancel", () => { drag = null; draw(performance.now()); });
canvas.addEventListener("pointerleave", () => { hoverCell = null; draw(performance.now()); });

window.addEventListener("keydown", (event) => {
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
  const keys = { ArrowUp: [0, -1], w: [0, -1], W: [0, -1], ArrowDown: [0, 1], s: [0, 1], S: [0, 1], ArrowLeft: [-1, 0], a: [-1, 0], A: [-1, 0], ArrowRight: [1, 0], d: [1, 0], D: [1, 0] };
  if (keys[event.key]) {
    event.preventDefault();
    const [dx, dy] = keys[event.key];
    update(move(state, dx, dy));
  } else if (event.key.toLowerCase() === "f") {
    event.preventDefault();
    if (!update(fire(state))) setFeedback("先装填当前弱点颜色的符弹，并确保符艇与骑士处于无遮挡射线上。 ");
  } else if (event.key.toLowerCase() === "g") {
    event.preventDefault();
    update(guard(state));
  } else if (event.key.toLowerCase() === "p") {
    event.preventDefault();
    if (state.phase === "active") update(pause(state));
    else if (state.phase === "paused") update(resume(state));
  } else if (event.key.toLowerCase() === "r") {
    event.preventDefault();
    reset();
  } else if (event.key === "Enter" && state.phase !== "active") {
    event.preventDefault();
    doStart();
  }
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden && state.phase === "active") update(pause(state));
});
window.addEventListener("resize", resize);
if ("ResizeObserver" in window) new ResizeObserver(resize).observe($("stage"));
renderHud();
resize();
if (matchMedia("(prefers-reduced-motion: reduce)").matches) draw(performance.now());
else frame = requestAnimationFrame(animate);

