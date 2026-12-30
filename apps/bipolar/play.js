import { sound } from "../sound.js";
import { createPeer } from "../partner.js";
import {
  apply,
  beaconOwners,
  chapters,
  controlCount,
  cpuAction,
  create,
  legalActions,
  maxStamina,
  roleNames,
  start,
  togglePause,
  validState,
} from "./game.js";

const $ = (id) => document.getElementById(id);
let s = create();
let seat = 0;
let selected = "A1";
let intent = "";
let waiting = false;
let cpuThinking = false;
let seq = 0;
let lastSeq = -1;
let scene = null;
let net = { connected: false, host: false, send: () => false };

function canControl() {
  if (s.phase !== "live" || waiting || cpuThinking) return false;
  if (net.connected) return seat === s.turn;
  return s.mode === "practice" && s.turn === 0;
}

function broadcast() {
  if (net.connected && net.host) net.send({ seq: ++seq, state: s });
}

function selectedUnit() {
  return s.units.find((unit) => unit.id === selected) || s.units.find((unit) => unit.team === s.turn) || null;
}

function updateSelection() {
  const own = s.units.filter((unit) => unit.team === s.turn);
  if (!own.some((unit) => unit.id === selected)) selected = own[0]?.id || "";
}

function targetCommand(kind, target) {
  const options = legalActions(s, s.turn, selected);
  if (kind === "move" || kind === "dash") return options.find((option) => option.kind === kind && option.to === target);
  if (kind === "strike") return options.find((option) => option.kind === kind && option.target === target);
  if (kind === "tune") return options.find((option) => option.kind === kind && option.beacon === target);
  if (kind === "guard" && target) return options.find((option) => option.kind === kind && option.target === target);
  if (kind === "guard") {
    const guards = options.filter((option) => option.kind === kind);
    return guards.find((option) => option.target === selected) || guards[0];
  }
  return options.find((option) => option.kind === kind);
}

function playCue(command, previousPhase) {
  if (s.phase === "won" && previousPhase !== "won") {
    sound("win");
    return;
  }
  sound(({ move: "lock", dash: "dodge", strike: "hit", tune: "cast", guard: "parry", rest: "select" })[command.kind] || "select");
}

function takeCommand(command, remote = false) {
  if (!command || s.phase !== "live") return false;
  const previousPhase = s.phase;
  if (!apply(s, command)) return false;
  waiting = false;
  intent = "";
  updateSelection();
  playCue(command, previousPhase);
  refresh();
  if (!remote) broadcast();
  if (!net.connected && s.mode === "practice" && s.phase === "live" && s.turn === 1) scheduleCpu();
  return true;
}

function scheduleCpu() {
  if (cpuThinking || net.connected || s.mode !== "practice" || s.turn !== 1 || s.phase !== "live") return;
  cpuThinking = true;
  refresh();
  setTimeout(() => {
    if (net.connected || s.mode !== "practice" || s.turn !== 1 || s.phase !== "live") {
      cpuThinking = false;
      refresh();
      return;
    }
    const command = cpuAction(s);
    cpuThinking = false;
    if (command) takeCommand(command);
    else refresh();
  }, 520);
}

net = createPeer({
  id: "bipolar",
  tip: "房主执极昼，加入者执极夜。手动交换邀请与回执后，以回合命令同步战局。",
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun.cloudflare.com:3478" },
  ],
  open(host) {
    seat = host ? 0 : 1;
    waiting = !host;
    intent = "";
    s = create("online");
    selected = host ? "A1" : "B1";
    lastSeq = -1;
    if (host) broadcast();
    refresh();
  },
  close() {
    seat = 0;
    waiting = false;
    cpuThinking = false;
    intent = "";
    if (s.phase === "live") s.phase = "paused";
    s.mode = "practice";
    selected = s.turn === 0 ? "A1" : "B1";
    refresh();
  },
  receive(message) {
    if (net.host) {
      if (message?.order && typeof message.order.unit === "string" && message.revision === s.revision && s.phase === "live" &&
        s.turn === 1 && message.order.unit.startsWith("B")) {
        if (takeCommand(message.order, true)) broadcast();
      }
      return;
    }
    if (message?.state && Number.isSafeInteger(message.seq) && message.seq > lastSeq && validState(message.state)) {
      lastSeq = message.seq;
      s = message.state;
      waiting = false;
      intent = "";
      updateSelection();
      refresh();
    }
  },
});

const W = 1000;
const H = 700;
const centre = { x: 500, y: 350 };
function angleFor(pos, nodes) {
  return -Math.PI / 2 + pos * Math.PI * 2 / nodes;
}
function pointFor(pos, nodes, radius = 300) {
  const angle = angleFor(pos, nodes);
  return { x: centre.x + Math.cos(angle) * radius, y: centre.y + Math.sin(angle) * radius };
}
function distance(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

class CircuitScene extends Phaser.Scene {
  constructor() {
    super("circuit");
    this.state = s;
    this.picked = selected;
    this.command = "";
  }
  create() {
    scene = this;
    this.g = this.add.graphics();
    this.nodeLabels = Array.from({ length: 12 }, (_, index) => this.add.text(0, 0, String(index + 1).padStart(2, "0"), {
      fontFamily: "monospace", fontSize: "9px", color: "#70818a", fontStyle: "bold",
    }).setOrigin(0.5));
    this.unitLabels = Object.fromEntries(this.state.units.map((unit) => [unit.id, this.add.text(0, 0, unit.id.slice(1), {
      fontFamily: "monospace", fontSize: "11px", color: "#071319", fontStyle: "bold",
    }).setOrigin(0.5)]));
    this.beaconLabels = this.state.beacons.map((beacon) => this.add.text(0, 0, beacon.id, {
      fontFamily: "monospace", fontSize: "9px", color: "#eaf0ed", fontStyle: "bold",
    }).setOrigin(0.5));
    this.coreTitle = this.add.text(centre.x, centre.y - 8, "PRESSURE", {
      fontFamily: "monospace", fontSize: "13px", color: "#dce9e4", fontStyle: "bold", letterSpacing: 2,
    }).setOrigin(0.5);
    this.coreState = this.add.text(centre.x, centre.y + 14, "07   /   07", {
      fontFamily: "monospace", fontSize: "11px", color: "#91a4a9", fontStyle: "bold",
    }).setOrigin(0.5);
    this.input.on("pointerdown", (pointer) => this.onBoardPointer(pointer));
    this.drawBoard(0);
    refresh();
  }
  setView(state, picked, command) {
    this.state = state;
    this.picked = picked;
    this.command = command;
  }
  onBoardPointer(pointer) {
    if (!canControl()) return;
    const click = { x: pointer.x, y: pointer.y };
    const displayScale = this.game.canvas.getBoundingClientRect().width / W;
    const hitRadius = Math.max(36, 22 / Math.max(displayScale, 0.2));
    const unitHit = this.state.units.map((unit) => ({ unit, p: pointFor(unit.pos, this.state.nodes) }))
      .map((item) => ({ ...item, d: distance(click, item.p) }))
      .sort((a, b) => a.d - b.d)[0];
    const beaconHit = this.state.beacons.map((beacon) => ({ beacon, p: pointFor(beacon.pos, this.state.nodes, 160) }))
      .map((item) => ({ ...item, d: distance(click, item.p) }))
      .sort((a, b) => a.d - b.d)[0];
    const nearestNode = Array.from({ length: this.state.nodes }, (_, pos) => ({ pos, p: pointFor(pos, this.state.nodes) }))
      .map((item) => ({ ...item, d: distance(click, item.p) }))
      .sort((a, b) => a.d - b.d)[0];

    if (this.command === "strike" && unitHit?.d < hitRadius && unitHit.unit.team !== this.state.turn) {
      runTarget("strike", unitHit.unit.id);
      return;
    }
    if (this.command === "tune" && beaconHit?.d < hitRadius) {
      runTarget("tune", beaconHit.beacon.id);
      return;
    }
    if (this.command === "guard" && unitHit?.d < hitRadius && unitHit.unit.team === this.state.turn) {
      runTarget("guard", unitHit.unit.id);
      return;
    }
    if ((this.command === "move" || this.command === "dash") && nearestNode?.d < hitRadius) {
      runTarget(this.command, nearestNode.pos);
      return;
    }
    if (unitHit?.d < hitRadius && unitHit.unit.team === this.state.turn) {
      selected = unitHit.unit.id;
      intent = "";
      refresh();
      sound("select");
      return;
    }
    if (beaconHit?.d < hitRadius) {
      const owner = beaconOwners(this.state)[this.state.beacons.indexOf(beaconHit.beacon)];
      $("status").textContent = `${beaconHit.beacon.id} · ${beaconHit.beacon.phase === 0 ? "极昼相" : "极夜相"} · ${owner === null ? "当前无人控制" : `由${owner === 0 ? "极昼" : "极夜"}控制`}`;
    }
  }
  drawBoard(time) {
    const state = this.state;
    const g = this.g;
    if (!g) return;
    const nodes = state.nodes;
    const radius = 300;
    const selectedUnit = state.units.find((unit) => unit.id === this.picked);
    const options = selectedUnit && state.phase === "live" ? legalActions(state, state.turn, selectedUnit.id) : [];
    const held = beaconOwners(state);
    g.clear();
    g.fillStyle(0x0a1118, 0.42);
    g.fillCircle(centre.x, centre.y, 297);
    g.lineStyle(1, 0x233541, 0.48);
    g.strokeCircle(centre.x, centre.y, 380);
    g.strokeCircle(centre.x, centre.y, 356);
    g.lineStyle(1, 0x22333d, 0.6);
    g.strokeCircle(centre.x, centre.y, 182);
    g.strokeCircle(centre.x, centre.y, 146);

    const rail = Array.from({ length: nodes }, (_, pos) => pointFor(pos, nodes));
    for (let index = 0; index < nodes; index++) {
      const a = rail[index];
      const b = rail[(index + 1) % nodes];
      const mid = angleFor(index + 0.5, nodes);
      const team = Math.cos(mid) > 0 ? 0x3c6d68 : 0x6c4942;
      g.lineStyle(18, 0x0d171e, 1);
      g.lineBetween(a.x, a.y, b.x, b.y);
      g.lineStyle(2, team, 0.87);
      g.lineBetween(a.x, a.y, b.x, b.y);
      g.lineStyle(1, 0x789099, 0.12);
      g.lineBetween(a.x, a.y, b.x, b.y);
    }

    const pulse = 0.5 + (Math.sin(time / 420) + 1) * 0.5;
    for (let pos = 0; pos < nodes; pos++) {
      const p = rail[pos];
      const target = options.some((option) => option.to === pos && ["move", "dash"].includes(option.kind) && option.kind === this.command);
      g.fillStyle(target ? 0x78d9c7 : 0x1c2d37, target ? 0.26 : 0.92);
      g.fillCircle(p.x, p.y, target ? 25 : 20);
      g.lineStyle(target ? 2.5 : 1.2, target ? 0x9cf1dc : 0x4a606b, target ? 0.9 : 0.7);
      g.strokeCircle(p.x, p.y, target ? 22 + pulse * 2 : 17);
      g.fillStyle(0x8fa1a7, 0.84);
      g.fillCircle(p.x, p.y, 2.5);
      const labelPoint = pointFor(pos, nodes, 340);
      const label = this.nodeLabels[pos];
      label.setPosition(labelPoint.x, labelPoint.y);
      label.setColor(target ? "#c5f6e8" : "#70818a");
      label.setVisible(true);
    }
    for (let pos = nodes; pos < 12; pos++) this.nodeLabels[pos].setVisible(false);

    const beaconCenters = [];
    state.beacons.forEach((beacon, index) => {
      const p = pointFor(beacon.pos, nodes, 160);
      const railP = pointFor(beacon.pos, nodes, 205);
      const color = beacon.phase === 0 ? 0x7de4ce : 0xff936e;
      const label = this.beaconLabels[index];
      beaconCenters.push(p);
      g.lineStyle(1, color, 0.27);
      g.lineBetween(p.x, p.y, railP.x, railP.y);
      g.fillStyle(color, 0.12 + pulse * 0.04);
      g.fillCircle(p.x, p.y, 28 + pulse * 2);
      g.fillStyle(color, 0.23);
      g.fillCircle(p.x, p.y, 19);
      const size = 12;
      g.fillPoints([
        { x: p.x, y: p.y - size }, { x: p.x + size, y: p.y },
        { x: p.x, y: p.y + size }, { x: p.x - size, y: p.y },
      ], true);
      g.lineStyle(1.5, color, 0.9);
      g.strokePoints([
        { x: p.x, y: p.y - size }, { x: p.x + size, y: p.y },
        { x: p.x, y: p.y + size }, { x: p.x - size, y: p.y },
      ], true);
      if (held[index] !== null) {
        g.lineStyle(2, held[index] === 0 ? 0xb3ffe9 : 0xffb192, 0.92);
        g.strokeCircle(p.x, p.y, 27);
      }
      label.setPosition(p.x, p.y + 31).setColor(beacon.phase === 0 ? "#b8f4e4" : "#ffc3aa");
    });

    const haloAngle = -Math.PI / 2 + ((time / 9000) % 1) * Math.PI * 2;
    const halo = { x: centre.x + Math.cos(haloAngle) * radius, y: centre.y + Math.sin(haloAngle) * radius };
    g.fillStyle(0xe1c276, 0.8);
    g.fillCircle(halo.x, halo.y, 3.2);

    g.lineStyle(1, 0x516973, 0.44);
    g.strokeCircle(centre.x, centre.y, 113);
    g.lineStyle(2, state.turn === 0 ? 0x3b766b : 0x7d4f44, 0.85);
    g.strokeCircle(centre.x, centre.y, 98 + pulse * 2);
    g.fillStyle(0x101c24, 0.94);
    g.fillCircle(centre.x, centre.y, 88);
    g.lineStyle(1, 0x566b72, 0.52);
    g.strokeCircle(centre.x, centre.y, 80);
    this.coreState.setText(`${String(state.cores[0]).padStart(2, "0")}     ${String(state.cores[1]).padStart(2, "0")}`);

    for (const unit of state.units) {
      const p = pointFor(unit.pos, nodes);
      const color = unit.team === 0 ? 0x7de4ce : 0xff936e;
      const isActive = unit.id === this.picked;
      if (unit.guard) {
        g.lineStyle(2, color, 0.68);
        g.strokeCircle(p.x, p.y, 31);
        g.fillStyle(color, 0.88);
        g.fillPoints([
          { x: p.x + 12, y: p.y - 23 }, { x: p.x + 19, y: p.y - 18 },
          { x: p.x + 17, y: p.y - 7 }, { x: p.x + 12, y: p.y - 4 },
          { x: p.x + 7, y: p.y - 7 }, { x: p.x + 5, y: p.y - 18 },
        ], true);
      }
      if (isActive) {
        g.lineStyle(2.2, color, 0.55 + pulse * 0.25);
        g.strokeCircle(p.x, p.y, 30 + pulse * 2);
      }
      g.fillStyle(unit.team === 0 ? 0x143b38 : 0x492922, 0.95);
      g.fillCircle(p.x, p.y, 23);
      g.fillStyle(color, 0.93);
      g.fillCircle(p.x, p.y, 18);
      g.fillStyle(unit.team === 0 ? 0x183f3c : 0x4d302a, 0.92);
      g.fillCircle(p.x, p.y, 12);
      g.lineStyle(1.2, unit.team === 0 ? 0xc4ffed : 0xffd5c6, 0.9);
      g.strokeCircle(p.x, p.y, 20);
      const label = this.unitLabels[unit.id];
      label.setPosition(p.x, p.y + 0.5).setColor(unit.team === 0 ? "#a9f6e4" : "#ffbba3");
      for (let i = 0; i < maxStamina; i++) {
        g.fillStyle(i < unit.stamina ? color : 0x26363b, i < unit.stamina ? 0.95 : 0.7);
        g.fillRoundedRect(p.x - 12 + i * 9, p.y + 26, 6, 3, 1.5);
      }
    }

    if (this.command === "strike") {
      for (const option of options.filter((item) => item.kind === "strike")) {
        const target = this.state.units.find((unit) => unit.id === option.target);
        if (!target) continue;
        const p = pointFor(target.pos, nodes);
        g.lineStyle(2, 0xffb076, 0.85);
        g.strokeCircle(p.x, p.y, 34 + pulse * 2);
      }
    }
    if (this.command === "tune") {
      for (const option of options.filter((item) => item.kind === "tune")) {
        const beacon = this.state.beacons.find((item) => item.id === option.beacon);
        if (!beacon) continue;
        const p = pointFor(beacon.pos, nodes, 160);
        g.lineStyle(2, 0xf3d891, 0.85);
        g.strokeCircle(p.x, p.y, 35 + pulse * 2);
      }
    }
  }
  update(time) {
    this.drawBoard(time);
  }
}

const phaser = new Phaser.Game({
  type: Phaser.CANVAS,
  parent: "board",
  width: W,
  height: H,
  backgroundColor: "#0b141c",
  antialias: true,
  render: { pixelArt: false, roundPixels: false },
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: W, height: H },
  audio: { noAudio: true },
  banner: false,
  scene: [CircuitScene],
});

function runTarget(kind, target) {
  if (!canControl()) return;
  const command = targetCommand(kind, target);
  if (!command) {
    $("status").textContent = "这条路径被占位者阻断，或行动者已没有对应体力。";
    sound("select");
    return;
  }
  submit(command);
}

function submit(command) {
  if (!canControl()) return;
  if (net.connected && !net.host) {
    waiting = true;
    intent = "";
    refresh();
    if (!net.send({ revision: s.revision, order: command })) {
      waiting = false;
      $("status").textContent = "命令没有送出，请检查联机状态后重试。";
      refresh();
    }
    return;
  }
  takeCommand(command);
}

function fillOperators() {
  const holder = $("operators");
  holder.replaceChildren();
  const active = s.units.filter((unit) => unit.team === s.turn);
  for (const unit of active) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `operator ${unit.team === 1 ? "enemy" : ""} ${unit.id === selected ? "active" : ""}`;
    button.disabled = !canControl();
    const name = `${unit.team === 0 ? "昼" : "夜"} ${unit.id.slice(1)} · ${roleNames[unit.role]}`;
    const guarded = unit.guard ? " · 护盾" : "";
    button.innerHTML = `<b>${name}</b><small>体力 ${unit.stamina} / ${maxStamina}${guarded}</small><span class="pips">${Array.from({ length: maxStamina }, (_, i) => `<i class="${i < unit.stamina ? "on" : ""}"></i>`).join("")}</span>`;
    button.setAttribute("aria-pressed", String(unit.id === selected));
    button.addEventListener("click", () => {
      if (!canControl()) return;
      selected = unit.id;
      intent = "";
      sound("select");
      refresh();
    });
    holder.append(button);
  }
}

function refresh() {
  updateSelection();
  const teamNames = ["极昼", "极夜"];
  const owners = beaconOwners(s);
  $("arena").dataset.phase = s.phase;
  $("arena").dataset.turn = String(s.turn);
  $("arena").dataset.round = String(s.round);
  $("arena").dataset.chapter = String(s.chapter);
  $("arena").dataset.nodes = String(s.nodes);
  $("chapter-name").textContent = chapters[s.chapter].name;
  $("chapter-count").textContent = `${String(s.chapter + 1).padStart(2, "0")} / 03 · ${String(s.nodes).padStart(2, "0")} 节`;
  $("round-label").textContent = s.phase === "ready" ? "演习准备" : `${s.sudden ? "决胜脉冲" : `轮 ${String(s.round + 1).padStart(2, "0")}`} · ${teamNames[s.turn]}行动`;
  $("online-label").textContent = net.connected ? `双人联机 · 你执${teamNames[seat]}${net.host ? " · 房主" : " · 加入者"}` : "单人演习 · 极夜由战术核心代打";
  $("core-dawn").textContent = String(s.cores[0]).padStart(2, "0");
  $("core-dusk").textContent = String(s.cores[1]).padStart(2, "0");
  $("pressure-dawn").textContent = String(s.pressure[0]);
  $("pressure-dusk").textContent = String(s.pressure[1]);
  $("beacon-score").textContent = `信标控制　极昼 ${controlCount(s, 0)}　·　极夜 ${controlCount(s, 1)}　·　中立 ${owners.filter((owner) => owner === null).length}`;
  $("turn-title").textContent = `${teamNames[s.turn]}行动`;
  $("turn-order").textContent = `${s.turn === 0 ? "先手" : "后手"} · 轮 ${String(s.round + 1).padStart(2, "0")}`;
  $("status").textContent = waiting ? "等待对方确认命令…" : cpuThinking ? "战术核心正在计算…" : s.message;
  $("unit-note").textContent = selectedUnit() ? `当前选择 ${selectedUnit().id} · ${roleNames[selectedUnit().role]}：${selectedUnit().stamina} / ${maxStamina} 点体力${selectedUnit().guard ? " · 已架盾" : ""}。每次结算后全队恢复一点。` : "选择当前行动方的一名操作员。";
  $("resolution").textContent = s.sudden
    ? "三章结束且耐压相同。下一次任何一方控制两座同相信标，即直接赢下对局。"
    : "每边行动一次后结算信标多数。控制两座或三座的一方，对敌方核心施加一点压力。";
  const active = canControl();
  const authorizedStart = !net.connected || net.host;
  const startButton = $("start");
  startButton.disabled = s.phase === "live" || !authorizedStart;
  startButton.textContent = s.phase === "paused" ? "继续演习" : net.connected ? "开始联机对局" : "开始演习";
  if (s.phase === "ready") {
    $("veil-title").textContent = net.connected ? "准备进行双人对局" : "夺取环域控制权";
    $("veil-copy").textContent = net.connected
      ? net.host ? "双方连接就绪。房主按开始后由极昼先手，之后严格轮流下令。" : "加入者执极夜。等待房主开始后，双方按回合轮流下令。"
      : "两队各三名操作员。站上与己方同相的信标，结算时控制两座即可对敌方核心造成一点压力。";
  } else if (s.phase === "paused") {
    $("veil-title").textContent = "对局已暂停";
    $("veil-copy").textContent = "战场状态已保留。继续后从当前行动方接着下令。";
  } else if (s.phase === "won") {
    $("veil-title").textContent = s.winner === null ? "对局结束" : `${teamNames[s.winner]}赢下环域`;
    $("veil-copy").textContent = s.message;
  }
  $("pause").disabled = !active && !(s.phase === "paused" && authorizedStart);
  $("pause").textContent = s.phase === "paused" ? "继续" : "暂停";
  $("restart").disabled = !authorizedStart;
  $("status").setAttribute("aria-live", "polite");

  const options = selectedUnit() && s.phase === "live" ? legalActions(s, s.turn, selected) : [];
  for (const button of document.querySelectorAll("[data-command]")) {
    const kind = button.dataset.command;
    const available = options.some((option) => option.kind === kind);
    button.disabled = !active || !available;
    button.classList.toggle("active", intent === kind);
  }
  $("command-hint").textContent = !active ? net.connected && waiting ? "等待对手回执" : "等待本方行动" : selectedUnit() ? `${selected} · 体力 ${selectedUnit().stamina}` : "先选操作员";
  $("action-detail").textContent = intent === "move" ? "已选步进：点击高亮的相邻空节点。" :
    intent === "dash" ? "已选闪避：点击高亮的第二节落点，中间节点必须为空。" :
    intent === "strike" ? "已选推击：点击高亮的相邻敌方队员；有盾时只消耗护盾。" :
    intent === "tune" ? "已选调相：点击高亮信标，翻转其极昼 / 极夜相位。调相师可隔一节改写信标。" :
    intent === "guard" ? "已选架盾：点选守环者自身或相邻队员；守环者护盾也会保护相邻队员。" :
    "飞步手每轮第一次闪避不耗体力；调相师可隔一节翻相；守环者护盾能掩护邻队。";

  fillOperators();
  if (scene?.setView) scene.setView(s, selected, intent);
}

document.querySelectorAll("[data-command]").forEach((button) => {
  button.addEventListener("click", () => {
    if (!canControl()) return;
    const kind = button.dataset.command;
    if (kind === "guard" && selectedUnit()?.role === "warden") {
      intent = intent === kind ? "" : kind;
      refresh();
      return;
    }
    if (kind === "guard" || kind === "rest") {
      const command = targetCommand(kind);
      if (command) submit(command);
      return;
    }
    intent = intent === kind ? "" : kind;
    refresh();
  });
});

$("start").addEventListener("click", () => {
  if (s.phase === "paused") {
    if (net.connected && !net.host) return;
    togglePause(s);
  } else {
    if (net.connected && !net.host) return;
    if (!start(s)) return;
  }
  intent = "";
  refresh();
  broadcast();
});
$("pause").addEventListener("click", () => {
  if (net.connected && !net.host) return;
  if (togglePause(s)) {
    intent = "";
    refresh();
    broadcast();
  }
});
$("restart").addEventListener("click", () => {
  if (net.connected && !net.host) return;
  s = create(net.connected ? "online" : "practice", (s.seed + 1) >>> 0);
  selected = "A1";
  intent = "";
  waiting = false;
  refresh();
  broadcast();
});
$("together").addEventListener("click", () => {
  if (net.host && s.phase === "live") {
    togglePause(s);
    broadcast();
  }
  intent = "";
  refresh();
  const panel = document.querySelector(".partner");
  if (panel) {
    panel.open = true;
    panel.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }
});

document.addEventListener("keydown", (event) => {
  if (event.target.closest?.("button,textarea,input,summary,select")) return;
  if (event.code === "Escape") {
    intent = "";
    refresh();
  } else if (["Digit1", "Digit2", "Digit3"].includes(event.code) && canControl()) {
    const id = `${s.turn === 0 ? "A" : "B"}${event.code.slice(-1)}`;
    if (s.units.some((unit) => unit.id === id)) {
      selected = id;
      refresh();
    }
  } else if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.code) && canControl()) {
    event.preventDefault();
    const unit = selectedUnit();
    const dash = ["ArrowUp", "ArrowDown"].includes(event.code);
    const direction = ["ArrowLeft", "ArrowUp"].includes(event.code) ? -1 : 1;
    const distance = dash ? 2 : 1;
    const to = (unit.pos + direction * distance + s.nodes) % s.nodes;
    const command = legalActions(s, s.turn, unit.id).find((option) => option.kind === (dash ? "dash" : "move") && option.to === to);
    if (command) submit(command);
  } else if (["KeyJ", "KeyF", "KeyG", "KeyR"].includes(event.code) && canControl()) {
    const map = { KeyJ: "strike", KeyF: "tune", KeyG: "guard", KeyR: "rest" };
    const command = targetCommand(map[event.code]);
    if (command) submit(command);
  } else if (event.code === "KeyP" && s.phase === "live" && (!net.connected || net.host)) {
    togglePause(s);
    refresh();
  }
});

refresh();
