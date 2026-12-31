import "../game-guide.js";
import { createRun, nextStorm, nextWave, rivalNext, start, step } from "./game.js";

const $ = (id) => document.getElementById(id);
const SAVE_KEY = "game-idea-lab-tidal-harbor-111";
let run = createRun(111);
let selected = 1;
let paused = false;
let selectedUpgrade = "repair";
let renderedSize = 0;
let engine;
let engineScene;

try {
  const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
  if (saved?.run && Array.isArray(saved.run.nodes) && saved.run.size === saved.run.nodes.length) {
    run = saved.run;
    paused = run.phase === "play";
  }
} catch {
  try { localStorage.removeItem(SAVE_KEY); } catch { /* Storage may be unavailable in private browsing. */ }
}

function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify({ run, savedAt: Date.now() })); } catch { /* The game remains playable if storage is disabled. */ }
}

function nodeName(index) { return index === 0 ? "A" : String(index).padStart(2, "0"); }
function label(index) { return `${nodeName(index)} 泊位`; }
function active() { return run.phase === "play" && !paused; }
function roundCost(target) {
  if (target === run.dock) return 0;
  const cw = (target - run.dock + run.size) % run.size;
  return Math.min(cw, run.size - cw);
}

function createNodeButtons() {
  const ring = $("ring");
  ring.replaceChildren();
  for (let index = 0; index < run.size; index++) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "node";
    button.dataset.node = String(index);
    const angle = -Math.PI / 2 + (index * Math.PI * 2) / run.size;
    button.style.left = `${50 + Math.cos(angle) * 33}%`;
    button.style.top = `${50 + Math.sin(angle) * 37}%`;
    button.setAttribute("aria-label", label(index));
    button.addEventListener("click", () => {
      selected = index;
      render();
    });
    ring.append(button);
  }
  renderedSize = run.size;
}

function description(node, index) {
  if (index === run.exit) return "安全出口 A";
  if (!node.revealed) return "未扫描节点";
  return ({ cargo: "浮货", hazard: "风暴碎片", cache: "备用工票箱", empty: "空泊位", collected: "已回收", stolen: "对手已占货", "spent-hazard": "已清除碎片雷" })[node.kind] || "泊位";
}

function renderNodes() {
  if (renderedSize !== run.size) createNodeButtons();
  const storm = nextStorm(run);
  for (let index = 0; index < run.size; index++) {
    const button = $("ring").querySelector(`[data-node="${index}"]`);
    const node = run.nodes[index];
    const kind = node.revealed ? node.kind : "unknown";
    const mark = index === run.exit ? "A" : !node.revealed ? "?" : ({ cargo: "◆", hazard: "!", cache: "+", empty: "·", collected: "✓", stolen: "×", "spent-hazard": "·" })[node.kind] || "·";
    button.className = `node ${kind}${index === selected ? " selected" : ""}${index === run.dock ? " dock" : ""}${index === run.rivalIndex ? " rival" : ""}${run.phase === "play" && index === storm ? " storm-target" : ""}`;
    button.replaceChildren();
    const id = document.createElement("span");
    id.className = "node-id";
    id.textContent = nodeName(index);
    const symbol = document.createElement("span");
    symbol.className = "node-mark";
    symbol.setAttribute("aria-hidden", "true");
    symbol.textContent = mark;
    button.append(id, symbol);
    const occupant = [];
    if (index === run.dock) occupant.push("拖");
    if (index === run.rivalIndex) occupant.push("竞");
    if (occupant.length) {
      const badge = document.createElement("small");
      badge.textContent = occupant.join("·");
      button.append(badge);
    }
    const status = [description(node, index)];
    if (index === run.dock) status.push("拖船所在");
    if (index === run.rivalIndex) status.push("竞争船长所在");
    if (run.phase === "play" && index === storm) status.push("下次风暴目标");
    button.setAttribute("aria-label", `${label(index)} · ${status.join("、")}`);
    button.title = `${label(index)} · ${status.join("、")}`;
  }
}

function panelMessage() {
  if (run.phase === "ready") return "接单后，每一张工票都会推进风暴；对手每三次有效工单移动一泊位。";
  if (run.phase === "play") return paused ? "班次已暂停；拖船、风暴与竞争船长都停在目前状态。" : `下一个风暴目标在 ${label(nextStorm(run))}；竞争船长预计移到 ${label(rivalNext(run))}。`;
  if (run.phase === "break") return "选一项整备，再进入更大的环站。每段工票重新补充，船体与护罩会延续。";
  if (run.phase === "won") return "三段泊務都已交班。可重開固定種子，嘗試縮短航程并保住更多船体。";
  return "班次已中止。重開固定種子，提前讀风暴、少做遠距扫描，或把护罩留給争貨。";
}

function configureOverlay() {
  const overlay = $("overlay");
  const ready = run.phase === "ready";
  const pausedGame = run.phase === "play" && paused;
  const between = run.phase === "break";
  const ended = run.phase === "won" || run.phase === "lost";
  overlay.hidden = !(ready || pausedGame || between || ended);
  $("upgrade-cards").hidden = !between;
  $("start").hidden = !ready;
  $("resume").hidden = !pausedGame;
  $("next").hidden = !between;
  $("again").hidden = !ended;
  if (ready) {
    $("overlay-kicker").textContent = "TIDAL HARBOR / OPERATIONS";
    $("overlay-title").textContent = "潮汐翻轉前，帶回夠用的浮货";
    $("overlay-copy").textContent = `第 1 段：外環 ${run.size} 個泊位，回收至少 ${run.goal} 件浮货，再回 A 出口交班。`;
  } else if (pausedGame) {
    $("overlay-kicker").textContent = `SHIFT ${String(run.wave).padStart(2, "0")} / PAUSED`;
    $("overlay-title").textContent = "班次已暫停";
    $("overlay-copy").textContent = run.message;
  } else if (between) {
    $("overlay-kicker").textContent = `SHIFT ${String(run.wave).padStart(2, "0")} / SECURED`;
    $("overlay-title").textContent = "安全交班，選擇下一段整備";
    $("overlay-copy").textContent = `已安全护送 ${run.secured} 件浮货，泊務信用 ${run.credits}。环站將擴大到 ${run.size + 2} 個泊位。`;
  } else if (ended) {
    $("overlay-kicker").textContent = run.phase === "won" ? "CAMPAIGN / COMPLETE" : "SHIFT / CLOSED";
    $("overlay-title").textContent = run.phase === "won" ? "三段泊務安全收官" : "這班次沒有安全交班";
    $("overlay-copy").textContent = run.message;
  }
}

function renderUpgradeCards() {
  const box = $("upgrade-cards");
  if (run.phase !== "break") return;
  box.replaceChildren();
  const cards = [
    ["repair", "修復船体", "恢復 1 点耐久，最多 3 点"],
    ["work", "加派工票", "下一段增加 2 張工票"],
    ["shield", "備用护罩", "增加 1 层护罩，最多 2 层"],
  ];
  for (const [key, title, copy] of cards) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "upgrade-card";
    button.setAttribute("aria-pressed", String(key === selectedUpgrade));
    const strong = document.createElement("strong");
    strong.textContent = title;
    const small = document.createElement("small");
    small.textContent = copy;
    button.append(strong, small);
    button.addEventListener("click", () => {
      selectedUpgrade = key;
      renderUpgradeCards();
    });
    box.append(button);
  }
}

function render() {
  if (selected >= run.size) selected = 1;
  $("board").dataset.phase = paused ? "paused" : run.phase;
  $("wave-label").innerHTML = `${String(run.wave).padStart(2, "0")} <i>/ 03</i>`;
  $("tickets-label").innerHTML = `${String(run.tickets).padStart(2, "0")} <i>可用</i>`;
  $("haul-label").innerHTML = `${String(run.haul).padStart(2, "0")} <i>/ ${String(run.goal).padStart(2, "0")}</i>`;
  $("hull-label").innerHTML = `${String(run.hull).padStart(2, "0")} <i>/ ${String(run.maxHull).padStart(2, "0")}</i>`;
  $("station-label").textContent = run.phase === "play" ? `第 ${run.wave} 段泊務` : run.phase === "break" ? "交班整備中" : "泊站待命";
  $("ring-code").textContent = `DRIFT RING / ${String(run.size).padStart(2, "0")} NODES`;
  $("scene-message").textContent = run.message;
  $("status-title").textContent = run.phase === "play" ? "外環航道正在漂移" : run.phase === "break" ? "上一段已完成撤離" : run.phase === "won" ? "环站戰役已收官" : run.phase === "lost" ? "班次中止 · 可以重排" : "泊站已接通調度台";
  $("status-copy").textContent = panelMessage();
  $("actions-left").textContent = `剩余 ${run.tickets} 张工票`;
  $("selected-label").textContent = nodeName(selected);
  $("dock-label").textContent = label(run.dock);
  $("dock-status").textContent = `${run.shield ? `护罩 ${run.shield} 层` : "拖船停靠"} · 船体 ${run.hull}/${run.maxHull}`;
  const forecast = nextStorm(run);
  $("storm-label").textContent = run.phase === "play" ? `下次风暴：${nodeName(forecast)}${forecast === run.dock ? " · 拖船受威脅" : ""}` : "下次风暴：—";
  $("storm-status").textContent = run.phase !== "play" ? "风暴信号待機" : forecast === run.dock ? "风暴正瞄準拖船" : `风暴目标 ${nodeName(forecast)}`;
  $("rival-label").textContent = run.phase === "play" ? `对手 ${nodeName(run.rivalIndex)} → ${nodeName(rivalNext(run))}` : "对手航向待定";
  $("evacuation-copy").textContent = run.dock !== run.exit ? `先回 A 泊位 · ${run.haul}/${run.goal} 件浮货` : run.haul < run.goal ? `還差 ${run.goal - run.haul} 件浮货` : "配額已達 · 消耗 1 工票撤離";
  renderNodes();
  renderUpgradeCards();
  configureOverlay();
  const log = $("event-log");
  log.replaceChildren();
  for (const entry of run.log.slice(0, 6)) {
    const item = document.createElement("li");
    item.textContent = entry;
    log.append(item);
  }

  const targetNode = run.nodes[selected];
  const playing = active();
  const cost = roundCost(selected);
  const rivalContested = selected === run.rivalIndex && (targetNode.kind === "cargo" || targetNode.kind === "stolen");
  $("target-help").textContent = !playing
    ? "点选外环泊位，再从下方发出工单。规则说明可展开查看；页面刷新后可续接本机班次。"
    : rivalContested
      ? "竞争船长占住此泊位。争夺花 2 张工票：会拿回浮货，同时消耗一层护罩或一点船体。"
      : targetNode.revealed
        ? `${label(selected)}：${description(targetNode, selected)}。派船按环上最短航程消耗工票，风暴目标已标出。`
        : `${label(selected)}尚未扫描。扫描花 1 张工票；派船会直接揭示节点并执行回收或承担风险。`;
  $("scan").disabled = !playing || targetNode.revealed || run.tickets < 1;
  $("dispatch").disabled = !playing || cost === 0 || run.tickets < cost || (rivalContested && targetNode.kind === "cargo");
  $("dispatch-cost").textContent = cost === 0 ? "拖船已停在此泊位" : rivalContested && targetNode.kind === "cargo" ? "对手占位 · 使用争奪工單" : `航程 ${cost} 格 · 消耗 ${cost} 張工票`;
  $("rotate-left").disabled = !playing || run.tickets < 1;
  $("rotate-right").disabled = !playing || run.tickets < 1;
  $("guard").disabled = !playing || run.tickets < 1 || run.shield >= 2;
  $("challenge").disabled = !playing || !rivalContested || run.tickets < 2;
  $("evacuate").disabled = !playing || run.dock !== run.exit || run.haul < run.goal || run.tickets < 1;
  $("pause").disabled = run.phase !== "play";
  $("pause").setAttribute("aria-pressed", String(paused));
  if (engineScene?.setRun) engineScene.setRun(run);
}

function setRun(next) {
  if (next === run) {
    $("target-help").textContent = "此工單現在不能执行。確認節点、护罩或剩余工票後再試。";
    return;
  }
  run = next;
  save();
  render();
}

function act(action) {
  if (!active()) return;
  const target = action === "evacuate" ? run.exit : selected;
  const next = step(run, action, target);
  if (next !== run) setRun(next);
}

$("start").addEventListener("click", () => {
  paused = false;
  setRun(start(run));
});
$("resume").addEventListener("click", () => {
  paused = false;
  render();
});
$("next").addEventListener("click", () => {
  const next = nextWave(run, selectedUpgrade);
  if (next !== run) {
    paused = false;
    setRun(start(next));
  }
});
$("again").addEventListener("click", () => {
  run = createRun(111);
  selected = 1;
  paused = false;
  save();
  render();
});
$("reset").addEventListener("click", () => {
  run = createRun(111);
  selected = 1;
  paused = false;
  save();
  render();
});
$("pause").addEventListener("click", () => {
  if (run.phase !== "play") return;
  paused = !paused;
  render();
});
$("scan").addEventListener("click", () => act("scan"));
$("dispatch").addEventListener("click", () => act("dispatch"));
$("rotate-left").addEventListener("click", () => act("rotate-left"));
$("rotate-right").addEventListener("click", () => act("rotate-right"));
$("guard").addEventListener("click", () => act("guard"));
$("challenge").addEventListener("click", () => act("challenge"));
$("evacuate").addEventListener("click", () => act("evacuate"));

document.addEventListener("visibilitychange", () => {
  if (document.hidden && run.phase === "play" && !paused) {
    paused = true;
    render();
  }
});

function createBackdrop() {
  if (!window.Phaser) return;
  const scene = {
    create() {
      engineScene = this;
      this.points = Array.from({ length: 62 }, (_, index) => {
        const seed = (index * 47 + 31) % 997;
        return { x: (seed * 53) % 800, y: (seed * 97) % 560, r: index % 9 === 0 ? 1.8 : .7, a: .12 + (index % 5) * .035 };
      });
      this.glow = this.add.graphics();
      this.setRun = scene.setRun.bind(this);
      this.setRun(run);
      this.scale.on("resize", () => this.setRun(run));
    },
    setRun(model) {
      const width = this.scale.width || 800;
      const height = this.scale.height || 560;
      const x = width / 2;
      const y = height / 2;
      const r = Math.min(width * .32, height * .39);
      this.glow.clear();
      for (const point of this.points || []) this.glow.fillStyle(0xa0e5c1, point.a).fillCircle(point.x / 800 * width, point.y / 560 * height, point.r);
      this.glow.lineStyle(1, 0x79c59e, .23).strokeCircle(x, y, r).lineStyle(1, 0x70b993, .12).strokeCircle(x, y, r * .66);
      this.glow.lineStyle(1, 0x82c6a0, .12);
      for (let i = 0; i < model.size; i++) {
        const angle = -Math.PI / 2 + i * Math.PI * 2 / model.size;
        this.glow.lineBetween(x + Math.cos(angle) * r * .66, y + Math.sin(angle) * r * .66, x + Math.cos(angle) * r, y + Math.sin(angle) * r);
      }
      if (model.phase === "play") {
        const angle = -Math.PI / 2 + nextStorm(model) * Math.PI * 2 / model.size;
        this.glow.lineStyle(2, 0xe7aa64, .29).lineBetween(x, y, x + Math.cos(angle) * r, y + Math.sin(angle) * r);
      }
    },
  };
  engine = new window.Phaser.Game({
    type: window.Phaser.CANVAS,
    parent: "phaser-backdrop",
    width: 800,
    height: 560,
    transparent: true,
    antialias: true,
    scale: { mode: window.Phaser.Scale.RESIZE, width: 800, height: 560 },
    scene,
    render: { transparent: true, antialias: true },
  });
}

createBackdrop();
render();
save();
$("start").disabled = false;
$("reset").disabled = false;
document.documentElement.dataset.gameReady = "true";
