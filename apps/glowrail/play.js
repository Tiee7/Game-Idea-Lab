import { sound } from "../sound.js";
import {
  HOME,
  activeBounds,
  advance,
  assignTarget,
  buyUpgrade,
  connectedNodes,
  create,
  gateFor,
  hazardAt,
  hazardTrack,
  isActive,
  isBlocked,
  linkNodes,
  newRun,
  nextHazardAt,
  placeWard,
  scan,
  start,
  togglePause,
  wellAt,
} from "./game.js";

const $ = (id) => document.getElementById(id);
const SAVE_KEY = "game-idea-lab-glowrail-v1";
const CHAPTERS = ["雾庭", "折光滩", "星陨环"];
const COLORS = { ink: 0x0a171f, line: 0x34505a, dim: 0x507078, mint: 0x9cebd8, gold: 0xe4c184, rust: 0xff856f };
let meta = loadMeta();
let state = create(meta.seed, meta);
let tool = "link";
let pendingFrom = null;
let selectedUnit = "seer";
let focusNode = HOME;
let autoTimer = 0;
let scene = null;
let lastCue = "";

function loadMeta() {
  try {
    const value = JSON.parse(localStorage.getItem(SAVE_KEY) || "{}");
    return {
      memory: Math.max(0, Number(value.memory) || 0),
      startBonus: Math.min(4, Math.max(0, Number(value.startBonus) || 0)),
      wardBonus: Math.min(2, Math.max(0, Number(value.wardBonus) || 0)),
      seed: Math.max(107, Number(value.seed) || 107),
    };
  } catch {
    return { memory: 0, startBonus: 0, wardBonus: 0, seed: 107 };
  }
}

function nextSeed() {
  meta.seed = (meta.seed + 1) >>> 0;
  if (meta.seed < 107) meta.seed = 107;
  return meta.seed;
}

function persist() {
  meta = { ...state.meta, seed: meta.seed };
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(meta)); } catch { /* private browsing may disable storage */ }
}

function stopAuto(pause = false) {
  if (autoTimer) window.clearInterval(autoTimer);
  autoTimer = 0;
  $("auto").setAttribute("aria-pressed", "false");
  $("auto").textContent = "自动巡航";
  if (pause && state.phase === "running") state = togglePause(state);
}

function connected() { return connectedNodes(state); }

function income() {
  const online = connected();
  return state.wells.reduce((total, well) => total + (well.stage <= state.stage && online.has(well.node) ? well.yield : 0), 0);
}

function unitName(unit) {
  if (!unit.target) return "未派任务";
  if (unit.target === gateFor(state)) return `星门 · ${unit.target}`;
  const well = wellAt(state, unit.target);
  return well ? `星井 · +${well.yield}` : `节点 · ${unit.target}`;
}

function render() {
  persist();
  const size = 5 + state.stage * 2;
  $("arena").dataset.phase = state.phase;
  $("arena").dataset.stage = String(state.stage);
  $("arena").dataset.pulse = String(state.pulses);
  $("arena").dataset.lumen = String(state.lumen);
  $("arena").dataset.memory = String(state.meta.memory);
  $("startVeil").hidden = state.phase !== "ready";
  $("resultVeil").hidden = state.phase !== "won" && state.phase !== "lost";
  $("runState").textContent = ({ ready: "待值守", running: "巡航中", paused: "计划已冻结", won: "三层送达", lost: "本趟熄灯" })[state.phase];
  $("chapter").textContent = `${["第一层", "第二层", "第三层"][state.stage] || "完成"} · ${CHAPTERS[state.stage] || "归航"}`;
  $("boundary").textContent = `边界 ${size} × ${size}`;
  $("pulseCount").textContent = String(state.pulses).padStart(2, "0");
  $("gateName").textContent = state.stage === 0 ? "西侧" : state.stage === 1 ? "西北" : "最外环";
  $("lumen").textContent = String(state.lumen);
  $("memory").textContent = String(state.meta.memory);
  $("wards").textContent = String(state.wardCharges);
  $("rate").textContent = `+${income()} / 巡航`;
  const trackLength = Math.max(1, hazardTrack(state).length - 1);
  $("riftMeter").style.width = `${Math.min(100, (state.hazardIndex / trackLength) * 100)}%`;
  $("riftCopy").textContent = `裂隙当前在 ${hazardAt(state)} · 下一格 ${nextHazardAt(state)}；红线每 3 次巡航推进一格。`;
  $("status").textContent = state.message;
  for (const unit of state.units) {
    $(`${unit.id}Route`).textContent = unitName(unit);
    $(`${unit.id}Pos`).classList.toggle("active", Boolean(unit.target));
    $(`${unit.id}Card`).classList.toggle("selected", selectedUnit === unit.id);
    $(`${unit.id}Card`).setAttribute("aria-pressed", String(selectedUnit === unit.id));
  }
  $("start").disabled = !scene;
  $("pulse").disabled = state.phase === "ready" || state.phase === "won" || state.phase === "lost";
  $("auto").disabled = state.phase === "ready" || state.phase === "won" || state.phase === "lost";
  $("pause").disabled = state.phase === "ready" || state.phase === "won" || state.phase === "lost";
  $("pause").textContent = state.phase === "paused" ? "继续" : "暂停";
  $("pause").setAttribute("aria-pressed", String(state.phase === "paused"));
  $("upgradeLumen").disabled = state.meta.memory < 2 || state.meta.startBonus >= 4;
  $("upgradeWard").disabled = state.meta.memory < 2 || state.meta.wardBonus >= 2;
  $("lumenLevel").textContent = `${state.meta.startBonus} / 4`;
  $("wardLevel").textContent = `${state.meta.wardBonus} / 2`;
  $("resultLabel").textContent = state.phase === "won" ? "STAR MAP STABLE" : "VOYAGE ENDED";
  $("resultTitle").textContent = state.phase === "won" ? "三层星门送达" : "灯塔需要重整";
  $("resultCopy").textContent = `${state.message} · 已送达 ${state.deliveries} 道星门 · 保存 ${state.meta.memory} 点星图记忆。`;
  if (scene) scene.drawMap();
}

function modeHint() {
  const hints = {
    link: pendingFrom ? `起点 ${pendingFrom} 已选；点它的相邻节点完成一段星线。` : "点亮一个已接入节点，再点相邻节点铺线；每段消耗 1 点辉光。",
    dispatch: `已选 ${selectedUnit === "seer" ? "杳星" : "烛心"}；点一个已接入星井或本层星门。`,
    scan: "点一个直线可见的「？」星井，杳星会揭示它每脉冲的产量。",
    ward: "点一个已接入节点部署结界；它会吸收一次裂隙碰撞。",
  };
  $("actionHint").textContent = hints[tool];
  for (const id of ["link", "dispatch", "scan", "ward"]) $(`${id}Mode`).classList.toggle("active", tool === id);
}

function setPlanningMode(nextTool) {
  stopAuto(true);
  tool = nextTool;
  pendingFrom = null;
  modeHint();
  render();
}

function handleNode(node) {
  if (!isActive(state, node) || isBlocked(node)) return;
  focusNode = node;
  if (autoTimer) stopAuto(true);
  if (tool === "link") {
    if (!pendingFrom) {
      if (!connected().has(node)) {
        state = { ...state, message: "起点必须是已点亮的网络节点。" };
      } else pendingFrom = node;
    } else {
      const previous = state;
      state = linkNodes(state, pendingFrom, node);
      if (state !== previous && state.lumen < previous.lumen) sound("lock");
      pendingFrom = null;
    }
  } else if (tool === "dispatch") {
    const previous = state;
    state = assignTarget(state, selectedUnit, node);
    if (state !== previous && state.units.find((unit) => unit.id === selectedUnit)?.target === node) sound("select");
  } else if (tool === "scan") {
    const previous = state;
    state = scan(state, node);
    if (state !== previous && state.lumen < previous.lumen) sound("cast");
    tool = "link";
    pendingFrom = null;
  } else if (tool === "ward") {
    const previous = state;
    state = placeWard(state, node);
    if (state !== previous && state.wardCharges < previous.wardCharges) sound("parry");
    tool = "link";
    pendingFrom = null;
  }
  modeHint();
  render();
}

function advanceOne() {
  if (state.phase === "ready") state = start(state);
  if (state.phase === "paused") state = togglePause(state);
  if (state.phase === "running") {
    const before = state;
    state = advance(state);
    if (state.phase === "won") sound("win");
    else if (state.phase === "lost") sound("hit");
    else if (state.totalPulses !== before.totalPulses) sound("select");
  }
  render();
}

function toggleAuto() {
  if (autoTimer) {
    stopAuto(true);
    render();
    return;
  }
  if (state.phase === "ready") state = start(state);
  if (state.phase === "paused") state = togglePause(state);
  if (state.phase !== "running") return;
  $("auto").setAttribute("aria-pressed", "true");
  $("auto").textContent = "停止自动";
  autoTimer = window.setInterval(() => {
    if (state.phase !== "running") {
      stopAuto();
      render();
      return;
    }
    const before = state;
    state = advance(state);
    if (state.totalPulses !== before.totalPulses) sound("select");
    if (state.phase === "lost") sound("hit");
    if (state.phase === "won") sound("win");
    if (state.phase === "won" || state.phase === "lost") stopAuto();
    render();
  }, 1500);
  render();
}

function mapPoint(node) {
  const [x, y] = node.split(",").map(Number);
  const bounds = activeBounds(state.stage);
  const span = bounds.max - bounds.min;
  const dx = Math.min(102, 460 / span);
  const dy = Math.min(77, 360 / span);
  return { x: 400 + (x - 4) * dx, y: 300 + (y - 4) * dy };
}

function gridNode(x, y) { return `${x},${y}`; }

class ChartScene extends Phaser.Scene {
  constructor() { super("star-chart"); this.pool = []; this.lastDraw = 0; this.animTime = 0; }

  create() {
    scene = this;
    this.g = this.add.graphics();
    this.input.mouse.disableContextMenu();
    this.input.on("pointerdown", (pointer) => {
      const bounds = activeBounds(state.stage);
      let target = null;
      let distance = Infinity;
      for (let y = bounds.min; y <= bounds.max; y++) {
        for (let x = bounds.min; x <= bounds.max; x++) {
          const node = gridNode(x, y);
          const point = mapPoint(node);
          const nextDistance = Phaser.Math.Distance.Between(pointer.x, pointer.y, point.x, point.y);
          if (nextDistance < distance) { distance = nextDistance; target = node; }
        }
      }
      if (target && distance <= 28) {
        handleNode(target);
      }
    });
    this.game.canvas.tabIndex = 0;
    this.game.canvas.setAttribute("aria-label", "星渡驿网星图；方向键选节点，Enter 执行当前调度工具");
    this.drawMap();
    $("start").disabled = false;
    render();
  }

  label(text, x, y, color = "#a6c4c2", fontSize = "10px", originX = 0.5) {
    let item = this.pool[this.labelIndex++];
    if (!item) {
      item = this.add.text(x, y, text, { fontFamily: "monospace", fontSize, color, fontStyle: "bold", letterSpacing: 1 });
      item.setOrigin(originX, 0.5);
      this.pool[this.labelIndex - 1] = item;
    }
    item.setText(text).setPosition(x, y).setColor(color).setFontSize(fontSize).setOrigin(originX, 0.5).setVisible(Boolean(text));
  }

  drawMap() {
    if (!this.g || !state) return;
    this.labelIndex = 0;
    const g = this.g;
    const bounds = activeBounds(state.stage);
    const online = connected();
    const selected = state.units.find((unit) => unit.id === selectedUnit);
    g.clear();
    g.fillStyle(COLORS.ink, 0.18);
    g.fillRect(0, 0, 800, 600);

    for (let index = 0; index < 90; index++) {
      const x = 40 + ((index * 117 + state.seed * 13) % 720);
      const y = 22 + ((index * 71 + state.seed * 7) % 555);
      g.fillStyle(index % 8 === 0 ? 0xc9e7d2 : 0x86aab1, index % 8 === 0 ? 0.38 : 0.18);
      g.fillCircle(x, y, index % 8 === 0 ? 1.5 : 0.8);
    }

    const center = mapPoint(HOME);
    g.lineStyle(1, 0x7eb4b3, 0.09);
    for (const radius of [82, 164, 246]) g.strokeCircle(center.x, center.y, radius);
    const topLeft = mapPoint(gridNode(bounds.min, bounds.min));
    const bottomRight = mapPoint(gridNode(bounds.max, bounds.max));
    const dx = bottomRight.x - topLeft.x;
    const dy = bottomRight.y - topLeft.y;
    g.lineStyle(1, 0x83aeb0, 0.2);
    g.strokeRect(topLeft.x - dx / (bounds.max - bounds.min) / 2, topLeft.y - dy / (bounds.max - bounds.min) / 2, dx + dx / (bounds.max - bounds.min), dy + dy / (bounds.max - bounds.min));
    g.lineStyle(1, 0x85a8aa, 0.08);
    for (let x = bounds.min; x <= bounds.max; x++) {
      const a = mapPoint(gridNode(x, bounds.min));
      const b = mapPoint(gridNode(x, bounds.max));
      g.lineBetween(a.x, a.y, b.x, b.y);
    }
    for (let y = bounds.min; y <= bounds.max; y++) {
      const a = mapPoint(gridNode(bounds.min, y));
      const b = mapPoint(gridNode(bounds.max, y));
      g.lineBetween(a.x, a.y, b.x, b.y);
    }

    const path = state.units.find((unit) => unit.id === selectedUnit)?.route || [];
    if (path.length > 1 && selected?.target) {
      g.lineStyle(6, selectedUnit === "seer" ? 0x78dcca : 0xe2c080, 0.14);
      for (let index = 1; index < path.length; index++) {
        const a = mapPoint(path[index - 1]), b = mapPoint(path[index]);
        g.lineBetween(a.x, a.y, b.x, b.y);
      }
    }
    for (const edge of state.links) {
      const [aId, bId] = edge.split("|");
      const a = mapPoint(aId), b = mapPoint(bId);
      g.lineStyle(10, 0x082028, 0.78);
      g.lineBetween(a.x, a.y, b.x, b.y);
      g.lineStyle(3, 0x65c8b6, 0.74);
      g.lineBetween(a.x, a.y, b.x, b.y);
      const t = ((this.animTime / 1200) + (a.x + b.y) / 380) % 1;
      g.fillStyle(0xb9f5db, 0.9);
      g.fillCircle(Phaser.Math.Linear(a.x, b.x, t), Phaser.Math.Linear(a.y, b.y, t), 2.4);
    }

    const gate = gateFor(state);
    const candidate = new Set();
    for (const node of online) {
      const [x, y] = node.split(",").map(Number);
      for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) candidate.add(gridNode(x + dx, y + dy));
    }
    for (let y = bounds.min; y <= bounds.max; y++) {
      for (let x = bounds.min; x <= bounds.max; x++) {
        const node = gridNode(x, y);
        const point = mapPoint(node);
        if (isBlocked(node)) {
          g.fillStyle(0x18252a, 0.9);
          g.fillCircle(point.x, point.y, 11);
          g.lineStyle(1, 0x51636a, 0.55);
          g.strokeCircle(point.x, point.y, 12);
          this.label("雾", point.x, point.y + 1, "#748489", "8px");
          continue;
        }
        const isOnline = online.has(node);
        const available = candidate.has(node) && !isOnline;
        g.fillStyle(isOnline ? 0x8fe9d3 : available ? 0xb0c9bd : 0x4b6670, isOnline ? 0.95 : available ? 0.48 : 0.38);
        g.fillCircle(point.x, point.y, isOnline ? 4 : available ? 3.4 : 2.2);
        if (isOnline) {
          g.lineStyle(1, 0x93e6d2, 0.22);
          g.strokeCircle(point.x, point.y, 9 + ((this.animTime / 140) % 4));
        }
        if (pendingFrom === node) {
          g.lineStyle(2, 0xf4d291, 0.95);
          g.strokeCircle(point.x, point.y, 14);
        }
        if (focusNode === node) {
          g.lineStyle(1, 0xe4c184, 0.65);
          g.strokeCircle(point.x, point.y, 18);
        }
      }
    }

    for (const well of state.wells.filter((item) => item.stage <= state.stage)) {
      const point = mapPoint(well.node);
      const isOnline = online.has(well.node);
      g.fillStyle(isOnline ? 0x514d33 : 0x172428, 0.95);
      g.fillCircle(point.x, point.y, 13);
      g.lineStyle(1.5, isOnline ? 0xe9d38c : 0x9aa37c, isOnline ? 0.9 : 0.58);
      g.strokeCircle(point.x, point.y, 13);
      g.lineStyle(1, 0xd8c68a, 0.95);
      g.lineBetween(point.x - 7, point.y, point.x + 7, point.y);
      g.lineBetween(point.x, point.y - 7, point.x, point.y + 7);
      this.label(well.known ? `+${well.yield}` : "?", point.x, point.y - 21, well.known ? "#efdb9b" : "#bcc8ac", "8px");
    }

    const gatePoint = mapPoint(gate);
    g.fillStyle(0x224c48, 0.98);
    g.fillPoints([
      { x: gatePoint.x, y: gatePoint.y - 14 }, { x: gatePoint.x + 14, y: gatePoint.y },
      { x: gatePoint.x, y: gatePoint.y + 14 }, { x: gatePoint.x - 14, y: gatePoint.y },
    ], true);
    g.lineStyle(2, 0xb1efdb, 0.96);
    g.strokePoints([
      { x: gatePoint.x, y: gatePoint.y - 14 }, { x: gatePoint.x + 14, y: gatePoint.y },
      { x: gatePoint.x, y: gatePoint.y + 14 }, { x: gatePoint.x - 14, y: gatePoint.y },
    ], true);
    this.label(`G${state.stage + 1}`, gatePoint.x, gatePoint.y + 1, "#d9fff1", "8px");

    const track = state.stage === 0 ? ["2,2", "2,3", "3,3", "4,3", HOME] : state.stage === 1 ? ["1,2", "1,3", "2,3", "3,3", "4,3", HOME] : ["0,2", "0,3", "1,3", "2,3", "3,3", "4,3", HOME];
    g.lineStyle(2, 0xff786e, 0.2);
    for (let index = 1; index < track.length; index++) {
      const a = mapPoint(track[index - 1]), b = mapPoint(track[index]);
      g.lineBetween(a.x, a.y, b.x, b.y);
    }
    for (const node of track) {
      const point = mapPoint(node);
      g.fillStyle(0xee786d, node === hazardAt(state) ? 0.2 : 0.07);
      g.fillCircle(point.x, point.y, node === hazardAt(state) ? 19 : 12);
    }
    const hazard = mapPoint(hazardAt(state));
    g.lineStyle(2, 0xff8776, 0.95);
    g.strokeCircle(hazard.x, hazard.y, 15 + (this.animTime % 700) / 180);
    g.fillStyle(0xff786e, 0.98);
    g.fillCircle(hazard.x, hazard.y, 4.5);
    const nextHazard = mapPoint(nextHazardAt(state));
    g.lineStyle(1, 0xffb07c, 0.7);
    g.strokeCircle(nextHazard.x, nextHazard.y, 9);

    for (const ward of state.wards) {
      const point = mapPoint(ward);
      g.lineStyle(2, 0x97d9ff, 0.95);
      g.strokeCircle(point.x, point.y, 18);
      this.label("护", point.x + 16, point.y - 14, "#b9e8ff", "8px", 0);
    }

    const unitOffsets = new Map();
    for (const unit of state.units) {
      const node = unit.route[unit.cursor] || HOME;
      const same = unitOffsets.get(node) || 0;
      unitOffsets.set(node, same + 1);
      const point = mapPoint(node);
      const x = point.x + (same ? 13 : -8);
      const y = point.y - (same ? 10 : -9);
      const color = unit.id === "seer" ? 0x81e4d0 : 0xe5bc7d;
      g.fillStyle(color, 0.18);
      g.fillCircle(x, y, 18);
      g.fillStyle(color, 0.94);
      g.fillCircle(x, y, 10);
      if (selectedUnit === unit.id) {
        g.lineStyle(2, 0xf4f1df, 0.92);
        g.strokeCircle(x, y, 15);
      }
      this.label(unit.id === "seer" ? "杳" : "烛", x, y, "#0b1b20", "9px");
    }
    this.label("中央灯塔", center.x, center.y + 24, "#94cfc1", "8px");
    for (let index = this.labelIndex; index < this.pool.length; index++) this.pool[index].setVisible(false);
  }

  update(time, delta) {
    this.animTime += delta;
    if (time - this.lastDraw > 105) {
      this.lastDraw = time;
      this.drawMap();
    }
  }
}

$("start").onclick = () => {
  state = start(state);
  render();
  sound("select");
};
$("newRun").onclick = () => {
  stopAuto();
  state = newRun(state, nextSeed());
  tool = "link";
  pendingFrom = null;
  focusNode = HOME;
  modeHint();
  render();
};
$("linkMode").onclick = () => setPlanningMode("link");
$("dispatchMode").onclick = () => setPlanningMode("dispatch");
$("scanMode").onclick = () => setPlanningMode("scan");
$("wardMode").onclick = () => setPlanningMode("ward");
$("seerCard").onclick = () => { stopAuto(true); selectedUnit = "seer"; modeHint(); render(); };
$("keeperCard").onclick = () => { stopAuto(true); selectedUnit = "keeper"; modeHint(); render(); };
$("pulse").onclick = advanceOne;
$("auto").onclick = toggleAuto;
$("pause").onclick = () => { stopAuto(); state = togglePause(state); render(); };
$("upgradeLumen").onclick = () => { state = buyUpgrade(state, "lumen"); render(); sound("cast"); };
$("upgradeWard").onclick = () => { state = buyUpgrade(state, "ward"); render(); sound("parry"); };

window.addEventListener("keydown", (event) => {
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLSelectElement) return;
  const bounds = activeBounds(state.stage);
  const [x, y] = focusNode.split(",").map(Number);
  if (event.key === "p" || event.key === "P") {
    event.preventDefault();
    stopAuto();
    state = togglePause(state);
    render();
    return;
  }
  const delta = ({ ArrowLeft: [-1,0], a: [-1,0], ArrowRight: [1,0], d: [1,0], ArrowUp: [0,-1], w: [0,-1], ArrowDown: [0,1], s: [0,1] })[event.key];
  if (delta) {
    event.preventDefault();
    focusNode = `${Math.max(bounds.min, Math.min(bounds.max, x + delta[0]))},${Math.max(bounds.min, Math.min(bounds.max, y + delta[1]))}`;
    if (scene) scene.drawMap();
  } else if (event.key === "Enter" && !$("rules").matches(":focus-within")) {
    event.preventDefault();
    handleNode(focusNode);
  }
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden && autoTimer) {
    stopAuto(true);
    render();
  }
});

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "map",
  width: 800,
  height: 600,
  backgroundColor: "#0a171f",
  antialias: true,
  transparent: false,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [ChartScene],
});
window.addEventListener("pagehide", () => {
  stopAuto();
  game.destroy(true);
});

modeHint();
render();
