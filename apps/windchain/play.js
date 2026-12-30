import {
  canGuard,
  chooseUpgrade,
  createRun,
  guard,
  move,
  previewAttack,
  previewLink,
  previewMove,
  placeLink,
  restart,
  safeLoad,
  serializable,
  start,
  strike,
  switchPolarity,
  togglePause,
} from "./game.js";
import { boot } from "./scene.js";

const $ = (id) => document.getElementById(id);
const STORE = "game-idea-lab.windchain.v1";
const saved = safeLoad(localStorage.getItem(STORE));
const run = saved || createRun();
if (run.status === "playing") run.status = "paused";
const view = boot($("world"));

const labelDirection = (direction) => ({ up: "北向", down: "南向", left: "西向", right: "东向" })[direction] || "东向";
const phaseLabels = {
  ready: "船长待命",
  playing: "灯塔交锋",
  paused: "航路暂停",
  intermission: "波间整备",
  lost: "灯塔失守",
  won: "群岛守住",
};

function persist() {
  try {
    if (["ready", "lost", "won"].includes(run.status)) {
      localStorage.removeItem(STORE);
      return;
    }
    localStorage.setItem(STORE, serializable(run));
  } catch {}
}

function setOverlay() {
  const veil = $("veil");
  const draft = $("draft");
  draft.hidden = run.status !== "intermission";
  veil.hidden = !["ready", "paused", "lost", "won"].includes(run.status);
  const content = {
    ready: ["灯塔被盯上了", "滑到断桥边缘，按 L 铺风链接岛。黑帆打黑甲、白帆打白甲伤害更高。每次有效动作后，敌船沿虚线航路向灯塔推进。", "起航守灯　↗"],
    paused: ["行动已暂停", "敌船停在当前航标，灯塔损伤与预算都已冻结。准备好后继续巡航。", "继续巡航　↗"],
    lost: ["本波没有守住", run.event, "重新起航　↺"],
    won: ["群岛守住了", "三波敌船都已击退，灯塔仍照亮浮岛。换一种铺链和补给次序，再试一次。", "再跑一局　↺"],
  }[run.status];
  if (content) {
    $("veil-title").textContent = content[0];
    $("veil-copy").textContent = content[1];
    $("start").textContent = content[2];
    $("veil-kicker").textContent = run.status === "ready" ? "WAVE 01 · THE BROKEN BRIDGE" : run.status === "won" ? "CAMPAIGN COMPLETE · THREE WAVES" : "WINDCHAIN ISLES · " + phaseLabels[run.status].toUpperCase();
  }
}

function updateEnemyList() {
  const list = $("enemy-list");
  list.replaceChildren();
  if (!run.enemies.length) {
    const clear = document.createElement("div");
    clear.className = "enemy-card";
    clear.textContent = run.status === "won" ? "航路清空 · 灯塔安全" : "航路清空 · 选择下一波补给";
    list.append(clear);
    return;
  }
  for (const enemy of run.enemies) {
    const card = document.createElement("div");
    card.className = "enemy-card";
    card.dataset.polarity = enemy.polarity;
    const symbol = document.createElement("span");
    symbol.className = "enemy-symbol";
    symbol.textContent = enemy.polarity === "black" ? "●" : "○";
    const detail = document.createElement("div");
    const title = document.createElement("b");
    title.textContent = enemy.name;
    const next = enemy.route[enemy.routeIndex + 1];
    const steps = enemy.route.length - 1 - enemy.routeIndex;
    const path = document.createElement("small");
    path.textContent = next ? "距灯塔 " + steps + " 步 · 下一格 " + (next.x + 1) + "," + (next.y + 1) : "即将抵达灯塔";
    detail.append(title, path);
    const hp = document.createElement("strong");
    hp.className = "enemy-hp";
    hp.textContent = enemy.hp + " / " + enemy.maxHp;
    card.append(symbol, detail, hp);
    list.append(card);
  }
}

function sync() {
  $("arena").dataset.phase = run.status;
  $("arena").dataset.stage = String(run.stage);
  $("arena").dataset.turn = String(run.turn);
  $("arena").dataset.pilot = JSON.stringify({ x: run.pilot.x, y: run.pilot.y, polarity: run.pilot.polarity, facing: run.pilot.facing });
  $("arena").dataset.enemies = JSON.stringify(run.enemies.map(({ id, x, y, hp, polarity }) => ({ id, x, y, hp, polarity })));
  $("arena").dataset.links = JSON.stringify(run.links);
  $("phase-status").textContent = phaseLabels[run.status];
  $("stage-status").textContent = "第 " + String(run.stage + 1).padStart(2, "0") + " 波 / 03";
  $("budget-label").textContent = String(run.budget).padStart(2, "0");
  $("turn-label").textContent = String(run.budget).padStart(2, "0");
  $("grid-label").textContent = run.cols + " × " + run.rows;
  $("enemy-label").textContent = String(run.enemies.length).padStart(2, "0");
  $("link-label").textContent = String(run.linkSupply).padStart(2, "0");
  $("beacon-label").textContent = run.beacon.hp + " / " + run.beacon.maxHp;
  $("beacon-copy").textContent = run.beacon.hp + " / " + run.beacon.maxHp;
  $("beacon-fill").style.width = (100 * run.beacon.hp / run.beacon.maxHp) + "%";
  $("ward-label").textContent = run.beacon.ward ? "风障已升起 · 抵挡下一名到达者" : "风障未升起";
  $("pilot-card").dataset.polarity = run.pilot.polarity;
  $("pilot-mark").textContent = run.pilot.polarity === "black" ? "黑" : "白";
  $("pilot-name").textContent = (run.pilot.polarity === "black" ? "黑帆" : "白帆") + " · 破甲";
  $("facing-label").textContent = labelDirection(run.pilot.facing);
  $("event").textContent = run.event;
  $("status-title").textContent = ({
    ready: "先读航路，再决定第一步",
    playing: "每步行动都会让敌船前进",
    paused: "敌船与预算已冻结",
    intermission: "灯塔仍亮；决定下一波携带什么",
    lost: "查看剩余预算、来袭航路与灯火",
    won: "三波都已清空；下一局可换路线",
  })[run.status];
  const nearest = run.enemies.map((enemy) => enemy.route.length - 1 - enemy.routeIndex).filter((n) => n >= 0);
  $("enemy-intent").textContent = run.enemies.length
    ? "切帆不耗航令。最近敌船距灯塔 " + Math.min(...nearest) + " 步；敌船只在有效行动后前进。"
    : "航路已清空。清波后可增加风链，或修复灯塔一格。";
  updateEnemyList();
  setOverlay();
  const active = run.status === "playing";
  for (const button of document.querySelectorAll(".touch-actions button, .move-control")) {
    const action = button.dataset.action;
    let enabled = active;
    if (action === "link") enabled = active && Boolean(previewLink(run));
    if (action === "strike") enabled = active && Boolean(previewAttack(run));
    if (action === "guard") enabled = active && canGuard(run);
    if (action && action.indexOf("move-") === 0) enabled = active && previewMove(run, action.slice(5)).valid;
    if (action === "pause") enabled = ["playing", "paused"].includes(run.status);
    if (action === "restart") enabled = true;
    button.disabled = !enabled;
  }
  view.render(run);
  persist();
}

function clearPreview() {
  delete run.previewMove;
  delete run.previewBridge;
  $("preview").textContent = "方向键可预览滑行落点。";
  view.render(run);
}

function previewAction(action) {
  if (run.status !== "playing") return;
  if (action.indexOf("move-") === 0) {
    const p = previewMove(run, action.slice(5));
    run.previewMove = p;
    delete run.previewBridge;
    $("preview").textContent = p.valid
      ? "预计停靠：" + (p.x + 1) + " 列、" + (p.y + 1) + " 行 · " + p.hops + " 段滑行"
      : "断岛拦住了航线；这次输入不会推进敌方。";
  } else if (action === "link") {
    const bridge = previewLink(run);
    run.previewBridge = bridge;
    delete run.previewMove;
    $("preview").textContent = bridge
      ? "风链将连接第 " + (bridge.from.x + 1) + " 列与第 " + (bridge.to.x + 1) + " 列的浮岛。"
      : "当前方向没有可连锚点，先滑到断桥边缘。";
  }
  view.render(run);
}

function act(action) {
  let changed = false;
  if (action.indexOf("move-") === 0) changed = move(run, action.slice(5));
  else if (action === "link") changed = placeLink(run);
  else if (action === "strike") changed = strike(run);
  else if (action === "switch") changed = switchPolarity(run);
  else if (action === "guard") changed = guard(run);
  else if (action === "pause") changed = togglePause(run);
  else if (action === "restart") {
    restart(run);
    changed = true;
  }
  clearPreview();
  sync();
  return changed;
}

function beginOrResume() {
  if (run.status === "ready") start(run);
  else if (run.status === "paused") togglePause(run);
  else if (run.status === "lost" || run.status === "won") {
    restart(run);
    start(run);
  }
  sync();
}

$("start").addEventListener("click", beginOrResume);
$("upgrade-chain").addEventListener("click", () => { chooseUpgrade(run, "chain"); sync(); });
$("upgrade-repair").addEventListener("click", () => { chooseUpgrade(run, "repair"); sync(); });
document.querySelectorAll("[data-action]").forEach((button) => {
  button.addEventListener("click", (event) => {
    event.preventDefault();
    act(button.dataset.action);
  });
  if (button.dataset.action.indexOf("move-") === 0 || button.dataset.action === "link") {
    button.addEventListener("pointerenter", () => previewAction(button.dataset.action));
    button.addEventListener("pointerleave", clearPreview);
    button.addEventListener("focus", () => previewAction(button.dataset.action));
    button.addEventListener("blur", clearPreview);
  }
});

const keyActions = {
  ArrowUp: "move-up", w: "move-up", W: "move-up",
  ArrowDown: "move-down", s: "move-down", S: "move-down",
  ArrowLeft: "move-left", a: "move-left", A: "move-left",
  ArrowRight: "move-right", d: "move-right", D: "move-right",
  l: "link", L: "link", j: "strike", J: "strike", " ": "strike",
  c: "switch", C: "switch", Tab: "switch", g: "guard", G: "guard",
};
let lastRepeat = 0;
document.addEventListener("keydown", (event) => {
  if (event.target instanceof HTMLElement && ["INPUT", "TEXTAREA", "SELECT"].includes(event.target.tagName)) return;
  if (event.key === "p" || event.key === "P") {
    event.preventDefault();
    act("pause");
    return;
  }
  if (event.key === "r" || event.key === "R") {
    event.preventDefault();
    act("restart");
    return;
  }
  const action = keyActions[event.key];
  if (!action) return;
  event.preventDefault();
  const now = performance.now();
  if (event.repeat && now - lastRepeat < 165) return;
  lastRepeat = now;
  act(action);
});

const fullscreen = $("fullscreen");
const fullText = fullscreen.querySelector("[data-fullscreen-text]");
function updateFullscreen() {
  const active = document.fullscreenElement === document.documentElement;
  fullscreen.setAttribute("aria-pressed", String(active));
  fullText.textContent = active ? "退出全屏" : "全屏";
}
fullscreen.addEventListener("click", async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    document.body.classList.toggle("app-fullscreen");
  }
  updateFullscreen();
});
document.addEventListener("fullscreenchange", updateFullscreen);
window.addEventListener("pagehide", persist);

sync();
