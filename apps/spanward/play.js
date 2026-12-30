import {
  brace, buildPair, canJump, chooseUpgrade, create, edgeCrossesRival, jump,
  levels, nodeAt, nodePoint, pause, retryChapter, safeLoad, secureCore, start,
} from "./game.js";
import { HEIGHT, WIDTH, nodeXY, paint } from "./art.js";
import { sound } from "../sound.js";

const $ = (id) => document.getElementById(id);
const SAVE_KEY = "spanward-campaign-v1";
let saved = null;
try { saved = safeLoad(localStorage.getItem(SAVE_KEY) || ""); } catch {}
let s = saved || create(62);
let mode = "build", selectedNode = null, scene, clock = 0, motion = null, rivalMotion = null;
let lastRivalNode = s.rival.route[s.rival.progress];
const nodeButtons = [];
const neighbors = (n) => {
  const [x, y] = nodePoint(n), out = [];
  if (x > 0) out.push(nodeAt(x - 1, y));
  if (x < 8) out.push(nodeAt(x + 1, y));
  if (y > 0) out.push(nodeAt(x, y - 1));
  if (y < 6) out.push(nodeAt(x, y + 1));
  return out;
};
const isAdjacent = (a, b) => neighbors(a).includes(b);
const safeMessage = (text) => { s.message = text; $("message").textContent = text; };
function persist() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch { $("message").textContent = "浏览器未开放本机存档；本次页面内仍可继续游玩。"; }
}
function button(label, fn, hot = false) {
  const b = document.createElement("button");
  b.className = "chip" + (hot ? " hot" : "");
  b.textContent = label;
  b.onclick = fn;
  return b;
}
function showPanel(kicker, title, copy, actions) {
  $("veil").hidden = false;
  $("panel-kicker").textContent = kicker;
  $("panel-title").textContent = title;
  $("panel-copy").textContent = copy;
  $("panel-actions").replaceChildren(...actions.map(([label, fn, hot]) => button(label, fn, hot)));
}
function setMode(next) {
  if (s.phase !== "live") return;
  mode = next;
  selectedNode = null;
  sound("select");
  sync();
}
function hotNodes() {
  const hot = new Set();
  if (s.phase !== "live") return hot;
  if (mode === "jump") {
    for (let n = 0; n < 63; n++) if (canJump(s, n)) hot.add(n);
  } else if (selectedNode === null) {
    for (const n of neighbors(s.frontier))
      if (n !== s.core && !s.playerNodes.includes(n) && !edgeCrossesRival(s, s.frontier, n)) hot.add(n);
  } else {
    hot.add(selectedNode);
    for (const n of neighbors(selectedNode))
      if (!s.playerNodes.includes(n) && !edgeCrossesRival(s, selectedNode, n)) hot.add(n);
  }
  return hot;
}
function buildClick(n) {
  if (s.phase !== "live") return;
  if (selectedNode === null) {
    if (!isAdjacent(s.frontier, n) || n === s.core || s.playerNodes.includes(n) || edgeCrossesRival(s, s.frontier, n)) {
      safeMessage("先从当前蓝色栈桥末端选择一座相邻平台。橙线不可穿越。");
      sync();
      return;
    }
    selectedNode = n;
    safeMessage("中继平台已选。再点相邻终点，吊装会一次放下两段栈桥。");
    sync();
    return;
  }
  const via = selectedNode;
  selectedNode = null;
  if (!buildPair(s, via, n)) {
    safeMessage("这组跨距无法安装：检查相邻关系、已有路线和橙色对手线。再选一组平台。");
    sync();
    return;
  }
  sound("lock");
  if (s.rival.progress !== lastRivalNode) {
    rivalMotion = { from: lastRivalNode, to: s.rival.route[s.rival.progress], at: clock, duration: 380 };
    lastRivalNode = s.rival.route[s.rival.progress];
  }
  persist();
  sync();
}
function hitNode(n) {
  if (s.phase !== "live") return;
  if (mode === "build") return buildClick(n);
  const from = s.player;
  if (!jump(s, n)) {
    safeMessage("只能跳到蓝色栈桥连着的相邻平台。");
    sync();
    return;
  }
  motion = { from, to: n, at: clock, duration: 430 };
  sound("step");
  if (s.rival.route[s.rival.progress] !== lastRivalNode) {
    rivalMotion = { from: lastRivalNode, to: s.rival.route[s.rival.progress], at: clock, duration: 380 };
    lastRivalNode = s.rival.route[s.rival.progress];
  }
  persist();
  sync();
}
function createTargets() {
  for (let n = 0; n < 63; n++) {
    const p = nodeXY(n), b = document.createElement("button");
    b.type = "button";
    b.className = "node-hit";
    b.id = `node-${n}`;
    b.style.left = `${(p.x / WIDTH) * 100}%`;
    b.style.top = `${(p.y / HEIGHT) * 100}%`;
    b.setAttribute("aria-label", `平台 ${p.x < 0 ? "" : `${nodePoint(n)[0] + 1}列，${nodePoint(n)[1] + 1}层`}`);
    b.onclick = () => hitNode(n);
    $("targets").append(b);
    nodeButtons.push(b);
  }
}
function sync() {
  const live = s.phase === "live";
  $("foundry").dataset.phase = s.phase;
  $("chapter").textContent = `${String(s.chapter + 1).padStart(2, "0")} / 03 · ${s.name}`;
  $("meter").textContent = `行动 ${s.actions} / ${s.budget}　对手 ${s.rival.progress} / ${s.rival.route.length - 1}`;
  $("wards").textContent = s.wardCharges;
  $("message").textContent = s.message;
  $("build").disabled = !live;
  $("jump").disabled = !live;
  $("build").setAttribute("aria-pressed", mode === "build");
  $("jump").setAttribute("aria-pressed", mode === "jump");
  $("brace").disabled = !live || s.wardCharges <= 0;
  $("secure").disabled = !live || s.player !== s.core || s.coreProtected;
  $("pause").disabled = !["live", "paused"].includes(s.phase);
  $("pause").textContent = s.phase === "paused" ? "继续" : "暂停";
  $("restart").disabled = s.phase === "interlude";
  const hot = hotNodes();
  for (let n = 0; n < nodeButtons.length; n++) {
    const b = nodeButtons[n], enabled = hot.has(n);
    b.disabled = !enabled;
    b.tabIndex = enabled ? 0 : -1;
    b.dataset.hot = String(enabled);
    b.setAttribute("aria-label", `平台 ${nodePoint(n)[0] + 1}列，${nodePoint(n)[1] + 1}层${n === s.player ? "，工长所在" : ""}${n === s.core ? "，能源炉心" : ""}${enabled ? mode === "jump" ? "，可跳至" : "，可建造" : ""}`);
  }
  const mobile = window.matchMedia("(max-width:700px)").matches;
  const mobilePicks = $("mobile-picks");
  mobilePicks.replaceChildren();
  if (mobile && live) {
    const choices = [...hot].filter((n) => n !== selectedNode);
    for (const n of choices) {
      const [x, y] = nodePoint(n);
      const label = mode === "jump" ? "起跳" : selectedNode === null ? "中继" : "终点";
      mobilePicks.append(button(`${x + 1}列 · ${y + 1}层 ${label}`, () => hitNode(n), true));
    }
    mobilePicks.setAttribute("aria-label", mode === "jump" ? "可跳跃平台" : "可建造平台");
  }
  $("foundry").dataset.engine = "phaser";
  $("foundry").dataset.chapter = String(s.chapter + 1);
  $("foundry").dataset.actions = String(s.actions);
  $("foundry").dataset.rival = String(s.rival.progress);
  $("foundry").dataset.player = String(s.player);
  $("foundry").dataset.core = String(s.core);
  $("foundry").dataset.protected = String(s.coreProtected);
  $("foundry").dataset.mode = mode;
  const copy = { time: clock, motion, rivalMotion, hot, selected: selectedNode };
  if (scene?.graphics) paint(scene.graphics, s, copy);
  if (s.phase === "ready") {
    showPanel(`CHAPTER ${String(s.chapter + 1).padStart(2, "0")} / 03`, s.name, "规划蓝色双跨，赶在对手抵达前跳到炉心。造桥与跳跃都会消耗行动配额。", [["开始本章", () => { start(s); selectedNode = null; persist(); sound("cast"); sync(); }, true]]);
  } else if (s.phase === "paused") {
    showPanel("PAUSED", "施工暂停", "工人、对手和行动配额都保持原位。", [["继续施工", () => { pause(s); sync(); }, true]]);
  } else if (s.phase === "interlude") {
    showPanel("ISLAND SECURED", "选择工坊储备", "下一座岛只带一项储备：多两次行动，或多一组配重护梁。", [
      ["扩建甲板 · +2行动", () => { chooseUpgrade(s, "deck"); mode = "build"; selectedNode = null; persist(); sound("rune"); sync(); }, true],
      ["配重护梁 · +1次阻挡", () => { chooseUpgrade(s, "counterweight"); mode = "build"; selectedNode = null; persist(); sound("rune"); sync(); }, false],
    ]);
  } else if (s.phase === "lost") {
    showPanel("ROUTE LOST", s.failure === "rival" ? "对手先到炉心" : "行动配额耗尽", s.message, [
      ["重试本章", () => { retryChapter(s); mode = "build"; selectedNode = null; lastRivalNode = s.rival.route[s.rival.progress]; persist(); sync(); }, true],
      ["新战役", newCampaign, false],
    ]);
  } else if (s.phase === "won") {
    showPanel("THREE ISLANDS LINKED", "群岛能源线贯通", "三座炉岛都已架桥、抵达并锁定。你的战役进度保留在本机。", [["再开一轮", newCampaign, true]]);
  } else {
    $("veil").hidden = true;
  }
}
function newCampaign() {
  s = create(62);
  mode = "build";
  selectedNode = null;
  motion = rivalMotion = null;
  lastRivalNode = s.rival.route[0];
  persist();
  sync();
}
function action(fn, soundName = "lock") {
  if (s.phase !== "live") return;
  const oldRival = s.rival.route[s.rival.progress];
  if (!fn(s)) return;
  sound(soundName);
  const nextRival = s.rival.route[s.rival.progress];
  if (nextRival !== oldRival) rivalMotion = { from: oldRival, to: nextRival, at: clock, duration: 380 };
  lastRivalNode = nextRival;
  selectedNode = null;
  persist();
  sync();
}

createTargets();
$("build").onclick = () => setMode("build");
$("jump").onclick = () => setMode("jump");
$("brace").onclick = () => action(brace, "block");
$("secure").onclick = () => action(secureCore, "win");
$("pause").onclick = () => {
  if (!pause(s)) return;
  selectedNode = null;
  persist();
  sync();
};
$("restart").onclick = () => {
  if (!retryChapter(s)) return;
  mode = "build";
  selectedNode = null;
  motion = rivalMotion = null;
  lastRivalNode = s.rival.route[s.rival.progress];
  persist();
  sync();
};
window.addEventListener("keydown", (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || /INPUT|TEXTAREA|SELECT/.test(e.target?.tagName || "")) return;
  if (e.repeat) return;
  if (e.code === "KeyB") { e.preventDefault(); setMode("build"); }
  if (e.code === "KeyJ") { e.preventDefault(); setMode("jump"); }
  if (e.code === "KeyP") { e.preventDefault(); $("pause").click(); }
  if (e.code === "KeyR" && !$("restart").disabled) { e.preventDefault(); $("restart").click(); }
});
document.addEventListener("visibilitychange", () => { if (document.hidden && s.phase === "live") $("pause").click(); });
window.addEventListener("resize", () => sync());

function createScene() {
  this.graphics = this.add.graphics();
  this.cameras.main.setBackgroundColor("#08141b");
  scene = this;
  sync();
}
function updateScene(time) {
  clock = time;
  paint(this.graphics, s, { time, motion, rivalMotion, hot: hotNodes(), selected: selectedNode });
}
new Phaser.Game({
  type: Phaser.CANVAS,
  width: WIDTH,
  height: HEIGHT,
  parent: "world",
  backgroundColor: "#08141b",
  audio: { noAudio: true },
  render: { antialias: true, pixelArt: false, transparent: false },
  fps: { target: 45, forceSetTimeOut: true },
  scene: { create: createScene, update: updateScene },
  banner: false,
});
