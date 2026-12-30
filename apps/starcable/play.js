import "../fullscreen.js";
import { sound } from "../sound.js";
import { NODE_LAYOUT, ROLES, UPGRADES, act, chooseUpgrade, createRun, distance, start } from "./game.js";
import { createStarScene } from "./scene.js";

const $ = (id) => document.getElementById(id);
let run = createRun(102);
let paused = false;
let selectedRole = "pilot";
let intent = "move";
let selectedNode = "core";
let feedback = "";
let scene;
const nodeButtons = new Map();
const defaultIntent = { pilot: "move", scout: "scan", warden: "strike" };

function soundFor(message) {
  if (/星芯|改装|第 .* 波/.test(message)) sound("rune");
  else if (/击散|攻击|冲角|伤害/.test(message)) sound("slash");
  else if (/裂隙|冲击|熄灭|失败/.test(message)) sound("hurt");
  else if (/揭示|测绘|压制/.test(message)) sound("select");
  else sound("hit");
}

function setRun(next, playEffect = true) {
  const changed = next !== run;
  run = next;
  if (changed && playEffect) soundFor(run.message);
  if (scene) scene.setRun(run);
  render();
}

function beginIntent(role, action) {
  if (paused || run.phase !== "play") return;
  if (run.actions.includes(role)) {
    feedback = ROLES.find((item) => item.id === role).name + "本轮已行动。等下一轮再选它。";
    render();
    return;
  }
  selectedRole = role;
  intent = action;
  feedback = "";
  render();
}

function failureHint(role, action, target) {
  if (!target) return "请先选择一个目标航点。";
  const node = run.nodes[target];
  const enemy = run.enemies.find((item) => item.id === target || item.node === target);
  if (role === "pilot") {
    if (node && node.content === "rift") return "红色断纹是公开裂隙，驶入就会终止本局。";
    return "目标不在安全航程内，或敌影仍挡在航点上。";
  }
  if (action === "scan") return run.charge < (run.upgrades.includes("deep-scan") ? 0 : 1) ? "辉流不足；先靠岸星铸台补给。" : "该航点已知，或超出测绘范围。";
  if (action === "jam") return enemy ? "目标过远，或辉流不足以启动压制。" : "这里没有可压制的敌影。";
  if (action === "strike") return enemy ? "敌影不在近距范围内。" : "这里没有敌影。";
  return "当前行动无法执行。";
}

function perform(role, action, target = null) {
  if (paused || run.phase !== "play") return;
  const next = act(run, role, action, target);
  if (next === run) {
    feedback = failureHint(role, action, target);
    render();
    return;
  }
  feedback = "";
  intent = null;
  const unused = ROLES.find((item) => !next.actions.includes(item.id));
  if (unused) selectedRole = unused.id;
  setRun(next);
}

function onNode(id) {
  selectedNode = id;
  if (!intent) {
    const node = run.nodes[id];
    const enemy = run.enemies.find((item) => item.node === id);
    let label = "未知航点";
    if (enemy) label = "敌影，护甲 " + enemy.hp;
    else if (node.known) {
      if (node.content === "fragment") label = "星芯";
      else if (node.content === "forge") label = "星铸台";
      else if (node.content === "rift") label = "裂隙";
      else if (node.content === "core") label = "归灯塔";
      else label = "已测绘航点";
    }
    feedback = node.name + " · " + label + "。";
    render();
    return;
  }
  let target = id;
  if (intent === "strike" || intent === "jam") {
    const enemy = run.enemies.find((item) => item.node === id);
    if (enemy) target = enemy.id;
  }
  perform(selectedRole, intent, target);
}

function makeNodeButtons() {
  const box = $("node-buttons");
  box.replaceChildren();
  for (const [id, layout] of Object.entries(NODE_LAYOUT)) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "node-button";
    button.dataset.node = id;
    button.style.left = (layout.x / 800 * 100) + "%";
    button.style.top = (layout.y / 620 * 100) + "%";
    const mark = document.createElement("span");
    mark.className = "node-mark";
    const name = document.createElement("span");
    name.className = "node-name";
    const hp = document.createElement("span");
    hp.className = "node-hp";
    hp.hidden = true;
    button.append(mark, name, hp);
    button.addEventListener("click", () => onNode(id));
    box.append(button);
    nodeButtons.set(id, button);
  }
}

function getNodeMark(node, enemy) {
  if (enemy) return String(enemy.hp);
  if (node.id === "core") return "✧";
  if (node.content === "rift") return "×";
  if (!node.known) return "?";
  if (node.content === "fragment" && !node.collected) return "✦";
  if (node.content === "forge") return "▥";
  return "·";
}

function targetable(id) {
  const node = run.nodes[id];
  const enemy = run.enemies.find((item) => item.node === id);
  if (!intent || paused || run.phase !== "play") return false;
  if (intent === "move") {
    const range = run.upgrades.includes("overdrive") ? 2 : 1;
    return id !== run.ship && distance(run.ship, id) <= range;
  }
  if (intent === "scan") {
    const range = run.upgrades.includes("deep-scan") ? 3 : 2;
    return distance(run.ship, id) <= range && (node.known || run.charge >= (run.upgrades.includes("deep-scan") ? 0 : 1));
  }
  if (intent === "strike") return !!enemy && distance(run.ship, id) <= 1;
  if (intent === "jam") return !!enemy && distance(run.ship, id) <= 2;
  return false;
}

function renderNodes() {
  for (const [id, button] of nodeButtons) {
    const node = run.nodes[id];
    const enemy = run.enemies.find((item) => item.node === id);
    button.querySelector(".node-mark").textContent = getNodeMark(node, enemy);
    button.querySelector(".node-name").textContent = node.name;
    const hp = button.querySelector(".node-hp");
    hp.hidden = !enemy;
    hp.textContent = enemy ? enemy.stalled ? "Z" : String(enemy.hp) : "";
    button.dataset.known = String(node.known);
    button.dataset.content = node.known || node.content === "rift" ? node.content : "hidden";
    button.dataset.ship = String(run.ship === id);
    button.dataset.distance = String(distance(run.ship, id));
    button.classList.toggle("current", selectedNode === id && !!intent);
    button.classList.toggle("has-enemy", !!enemy);
    button.classList.toggle("targetable", targetable(id));
    button.disabled = run.phase !== "play" || paused;
    let description = !node.known ? "未知航点" : node.content === "fragment" && !node.collected ? "星芯信号"
      : node.content === "forge" ? "星铸台" : node.content === "rift" ? "裂隙，驶入会立即失败"
      : node.content === "core" ? "归灯塔，完整度 " + run.core + "/" + run.maxCore : "已测绘航点";
    if (enemy) description = (enemy.kind === "brute" ? "重甲影" : enemy.kind === "skimmer" ? "掠影" : "敌影")
      + "，护甲 " + enemy.hp + (enemy.stalled ? "，受压制" : "");
    button.setAttribute("aria-label", node.name + " · " + description + (run.ship === id ? " · 飞舟当前泊位" : ""));
    button.title = node.name + " · " + description;
  }
}

function renderRoles() {
  for (const role of ROLES) {
    const button = $("role-" + role.id);
    const used = run.actions.includes(role.id);
    button.classList.toggle("active", selectedRole === role.id && !used);
    button.classList.toggle("used", used);
    button.setAttribute("aria-pressed", String(selectedRole === role.id));
    button.disabled = run.phase !== "play" || paused || used;
    button.querySelector(".crew-state").textContent = used ? "已行动" : role.id === selectedRole ? "当前" : "待命";
  }
  for (const button of document.querySelectorAll(".action-button")) {
    const role = button.dataset.role;
    const action = button.dataset.action;
    const used = run.actions.includes(role);
    button.disabled = run.phase !== "play" || paused || used;
    button.classList.toggle("active", intent === action && selectedRole === role);
  }
}

function renderOverlay() {
  const overlay = $("overlay");
  const draft = run.phase === "draft";
  const ended = run.phase === "won" || run.phase === "lost";
  const opening = run.phase === "opening";
  overlay.hidden = !paused && !draft && !ended && !opening;
  $("start").hidden = !opening;
  $("resume").hidden = !paused;
  $("again").hidden = !ended;
  $("shuffle").hidden = !ended;
  $("upgrade-cards").hidden = !draft;
  if (paused) {
    $("overlay-kicker").textContent = "PAUSED / P";
    $("overlay-title").textContent = "星缆暂停";
    $("overlay-copy").textContent = "敌影停在当前航点。继续后，从尚未行动的队员接着守夜。";
  } else if (opening) {
    $("overlay-kicker").textContent = "NIGHT WATCH / 01";
    $("overlay-title").textContent = "归灯塔失去联络";
    $("overlay-copy").textContent = "三名队员，各有一个行动。先后顺序由你安排；每轮结束后，敌影沿星缆向核心推进。";
  } else if (draft) {
    $("overlay-kicker").textContent = "WAVE " + String(run.wave).padStart(2, "0") + " / FIELD REPAIR";
    $("overlay-title").textContent = "敌影暂退 · 选择改装";
    $("overlay-copy").textContent = "选一项永久模块，改变下一波的移动、侦测、守备或资源节奏。";
  } else if (run.phase === "won") {
    $("overlay-kicker").textContent = "CONSTELLATION WATCH / COMPLETE";
    $("overlay-title").textContent = "归灯塔重新点亮";
    $("overlay-copy").textContent = run.fragments + "/" + run.fragmentGoal + " 枚星芯已归位；核心完整度 "
      + run.core + "/" + run.maxCore + "。换一张星图试试另一条探索路线。";
  } else {
    $("overlay-kicker").textContent = "NIGHT WATCH / LOST";
    $("overlay-title").textContent = run.core <= 0 ? "归灯塔熄灭" : run.message.includes("裂隙") ? "飞舟失联" : "星芯尚未集齐";
    $("overlay-copy").textContent = run.message + "重开保留这张星图；换图会改变星芯、星铸台和裂隙位置。";
  }
  const cards = $("upgrade-cards");
  cards.replaceChildren();
  if (draft) {
    for (const id of run.offers) {
      const item = UPGRADES.find((upgrade) => upgrade.id === id);
      const button = document.createElement("button");
      button.type = "button";
      button.className = "upgrade-card";
      button.dataset.upgrade = id;
      const mark = document.createElement("span");
      mark.textContent = item.mark;
      const title = document.createElement("strong");
      title.textContent = item.name;
      const copy = document.createElement("small");
      copy.textContent = item.copy;
      button.append(mark, title, copy);
      button.addEventListener("click", () => setRun(chooseUpgrade(run, id)));
      cards.append(button);
    }
  }
}

function renderLog() {
  const box = $("event-log");
  box.replaceChildren();
  for (const line of run.log.slice(0, 4)) {
    const p = document.createElement("p");
    p.textContent = line;
    box.append(p);
  }
}

function render() {
  const phase = paused ? "paused" : run.phase;
  $("board").dataset.phase = phase;
  $("wave-label").innerHTML = String(run.wave).padStart(2, "0") + " <i>/ " + String(run.round).padStart(2, "0") + "</i>";
  $("fragment-label").innerHTML = String(run.fragments).padStart(2, "0") + " <i>/ " + String(run.fragmentGoal).padStart(2, "0") + "</i>";
  $("core-label").innerHTML = String(run.core).padStart(2, "0") + " <i>/ " + String(run.maxCore).padStart(2, "0") + "</i>";
  $("charge-label").innerHTML = String(run.charge).padStart(2, "0") + " <i>/ " + String(run.maxCharge).padStart(2, "0") + "</i>";
  $("round-label").textContent = "SECTOR " + String(run.seed).slice(-4).padStart(4, "0") + " / " + phase.toUpperCase();
  $("actions-left").textContent = (3 - run.actions.length) + " / 3 行动";
  $("status-title").textContent = paused ? "星缆暂停" : run.phase === "opening" ? "编队就绪"
    : run.phase === "draft" ? "短暂整备" : run.phase === "won" ? "守夜完成"
    : run.phase === "lost" ? "本局结束" : "第 " + run.round + " 轮 · " + ROLES.find((item) => item.id === selectedRole).name + "待命";
  $("status-copy").textContent = paused ? "继续后，行动顺序和敌影位置都会保持不变。"
    : run.phase === "play" ? "三名队员都行动后，敌影才沿红色箭头推进。"
    : run.phase === "draft" ? "从三项改装中挑一项，影响后续整场。" : run.message;
  $("target-help").textContent = feedback || (paused ? "暂停中。"
    : intent === "move" ? "驾驶：点一条相连安全航路。裂隙节点会立即结束本局。"
    : intent === "scan" ? "扫描：点两段内未知航点花辉流；已知点可回收一点辉流。"
    : intent === "jam" ? "压制：点两段内可见敌影，使它跳过一次推进。"
    : intent === "strike" ? "攻击：点当前泊位相邻的敌影。" : "行动顺序没有固定答案。");
  $("scene-message").textContent = paused ? "暂停中 · 按 P 或点继续" : feedback || run.message;
  $("shield-label").textContent = "穹顶 " + String(run.shield).padStart(2, "0");
  $("pause").disabled = run.phase !== "play" && !paused;
  $("pause").textContent = paused ? "继续" : "暂停";
  $("pause").setAttribute("aria-pressed", String(paused));
  for (let index = 0; index < 3; index++) $("pip-" + (index + 1)).classList.toggle("used", index < run.actions.length);
  renderNodes();
  renderRoles();
  renderOverlay();
  renderLog();
  if (scene) scene.setRun(run);
}

function selectRole(role) {
  selectedRole = role;
  intent = defaultIntent[role];
  feedback = "";
  render();
}

function togglePause() {
  if (run.phase !== "play" && !paused) return;
  paused = !paused;
  feedback = "";
  render();
}

function resetRun(seed = run.seed, startNow = false) {
  paused = false;
  selectedRole = "pilot";
  intent = "move";
  selectedNode = "core";
  feedback = "";
  run = createRun(seed);
  if (startNow) run = start(run);
  scene?.setRun(run);
  render();
}

function launch() {
  feedback = "";
  selectedRole = "pilot";
  intent = "move";
  setRun(start(run));
  sound("select");
}

function navigateFocus(key) {
  const current = NODE_LAYOUT[selectedNode];
  const directions = { ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1],
    ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0] };
  const vector = directions[key];
  if (!vector) return false;
  const candidates = NODE_LAYOUT[selectedNode].neighbors.map((id) => {
    const point = NODE_LAYOUT[id];
    const dx = point.x - current.x;
    const dy = point.y - current.y;
    const dot = dx * vector[0] + dy * vector[1];
    return { id, dot, offAxis: Math.abs(dx * vector[1] - dy * vector[0]) };
  }).filter((item) => item.dot > 0).sort((a, b) => (a.offAxis / a.dot) - (b.offAxis / b.dot));
  if (!candidates.length) return false;
  selectedNode = candidates[0].id;
  nodeButtons.get(selectedNode)?.focus({ preventScroll: true });
  render();
  return true;
}

makeNodeButtons();
scene = createStarScene(run);
const game = new Phaser.Game({
  type: Phaser.CANVAS,
  parent: "world",
  width: 800,
  height: 620,
  backgroundColor: "#08141b",
  render: { antialias: true, pixelArt: false, roundPixels: false },
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: 800, height: 620 },
  scene,
  audio: { noAudio: true },
  banner: false,
});
void game;

$("start").addEventListener("click", launch);
$("resume").addEventListener("click", togglePause);
$("again").addEventListener("click", () => resetRun(run.seed, true));
$("shuffle").addEventListener("click", () => {
  let seed = Math.floor(Math.random() * 0xffffffff) >>> 0;
  if (!seed || seed === run.seed) seed = (run.seed + 7919) >>> 0 || 1;
  resetRun(seed, true);
});
$("reset").addEventListener("click", () => resetRun(run.seed, false));
$("pause").addEventListener("click", togglePause);
for (const button of document.querySelectorAll(".crew-card[data-role]")) {
  button.addEventListener("click", () => selectRole(button.dataset.role));
}
for (const button of document.querySelectorAll(".action-button")) {
  button.addEventListener("click", () => {
    const role = button.dataset.role;
    const action = button.dataset.action;
    if (action === "brace") perform(role, action);
    else beginIntent(role, action);
  });
}

window.addEventListener("keydown", (event) => {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(key)) {
    if (navigateFocus(key)) event.preventDefault();
    return;
  }
  if (key === "1" || key === "2" || key === "3") {
    selectRole(["pilot", "scout", "warden"][Number(key) - 1]);
  } else if (key === "m") beginIntent("pilot", "move");
  else if (key === "q") beginIntent("scout", "scan");
  else if (key === "j") beginIntent("scout", "jam");
  else if (key === "f") beginIntent("warden", "strike");
  else if (key === "g") perform("warden", "brace");
  else if (key === "p") togglePause();
  else if (key === "r" && (run.phase === "won" || run.phase === "lost")) resetRun(run.seed, true);
});

render();
