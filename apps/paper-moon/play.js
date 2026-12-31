import "../fullscreen.js";
import { sound } from "../sound.js";
import {
  CHAPTERS,
  DIRECTIONS,
  UPGRADES,
  WAVES,
  advanceWave,
  castWard,
  chooseUpgrade,
  createRun,
  endTurn,
  fire,
  hasWardLoop,
  insight,
  legalMoves,
  movePilot,
  previewShot,
  startCampaign,
  toggleNode,
  validateRun,
} from "./game.js";
import { createPaperMoonScene } from "./scene.js";

const $ = (id) => document.getElementById(id);
const SAVE_KEY = "game-idea-lab.paper-moon.v1";
const RING = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]];
const keys = new Set();
let run = createRun();
let savedRun = null;
let mode = "drive";
let aim = "E";
let paused = false;
let scene = null;
let lastMessage = "";

try {
  const stored = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
  if (validateRun(stored) && ["playing", "camp", "upgrade"].includes(stored.phase)) savedRun = stored;
} catch {}

function persist() {
  if (["playing", "camp", "upgrade"].includes(run.phase)) {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(run)); } catch {}
  } else if (["won", "lost"].includes(run.phase)) {
    try { localStorage.removeItem(SAVE_KEY); } catch {}
  }
}

function blurActive() {
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}

function playSound(message) {
  if (message === lastMessage) return;
  if (/命中|散去/.test(message)) sound("slash");
  else if (/翻转|闭环|相位/.test(message)) sound("rune");
  else if (/冲击|耐久 -1|熄灭|没有可走/.test(message)) sound("hurt");
  else if (/拾得|驶到|护幕|显形/.test(message)) sound("select");
  lastMessage = message;
}

function setRun(next, effect = true) {
  if (next === run) return;
  run = next;
  if (effect) playSound(run.message);
  persist();
  render();
}

function loopCount() {
  if (!run.nodes.length) return 0;
  const c = Math.floor(run.size / 2);
  return RING.reduce((count, [dx, dy]) => count + (run.nodes[(c + dy) * run.size + c + dx] === 0 ? 1 : 0), 0);
}

function setMode(next) {
  mode = next;
  document.querySelectorAll("[data-mode]").forEach((button) => {
    const active = button.dataset.mode === mode;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  $("mode-status").textContent = mode === "drive" ? "行驶" : mode === "toggle" ? "翻相" : "月针";
  render();
}

function getView() { return { mode, aim, hover: scene?.hover ?? null }; }

function openRun() {
  savedRun = null;
  paused = false;
  setRun(startCampaign(createRun()));
  setMode("drive");
  blurActive();
}

function resumeRun() {
  if (!savedRun) return;
  paused = false;
  setRun(savedRun, false);
  savedRun = null;
}

function resetRun() {
  try { localStorage.removeItem(SAVE_KEY); } catch {}
  savedRun = null;
  paused = false;
  setRun(createRun(), false);
  setMode("drive");
}

function chooseNode(point) {
  if (paused || run.phase !== "playing") return;
  if (mode === "toggle") {
    setRun(toggleNode(run, point.x, point.y));
    return;
  }
  if (mode === "drive") {
    setRun(movePilot(run, point.x, point.y));
    return;
  }
  const dx = point.x - run.pilot.x;
  const dy = point.y - run.pilot.y;
  const direction = dx === 0 && dy < 0 ? "N" : dx > 0 && dy === 0 ? "E" : dx === 0 && dy > 0 ? "S" : dx < 0 && dy === 0 ? "W" : null;
  if (direction) setRun(fire(run, direction));
}

function directionalAction(direction) {
  if (paused || run.phase !== "playing") return;
  if (mode === "fire") {
    setRun(fire(run, direction));
  } else if (mode === "toggle") {
    setRun(toggleNode(run, run.pilot.x, run.pilot.y));
  } else {
    const vector = DIRECTIONS[direction];
    setRun(movePilot(run, run.pilot.x + vector.x, run.pilot.y + vector.y));
  }
}

function setAim(direction) {
  aim = direction;
  document.querySelectorAll("[data-aim]").forEach((button) => button.classList.toggle("aim-selected", button.dataset.aim === direction));
  directionalAction(direction);
}

function upgradeCards() {
  const box = $("upgrade-cards");
  box.replaceChildren();
  box.hidden = run.phase !== "upgrade" || paused;
  if (run.phase !== "upgrade") return;
  for (const item of UPGRADES) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "upgrade-card";
    button.dataset.upgrade = item.id;
    const mark = document.createElement("span");
    mark.textContent = item.mark;
    const name = document.createElement("strong");
    name.textContent = item.name;
    const copy = document.createElement("small");
    copy.textContent = item.copy;
    button.append(mark, name, copy);
    button.addEventListener("click", () => setRun(chooseUpgrade(run, item.id)));
    box.append(button);
  }
}

function renderOverlay() {
  const opening = run.phase === "opening" && !paused;
  const camp = run.phase === "camp" && !paused;
  const upgrade = run.phase === "upgrade" && !paused;
  const ended = ["won", "lost"].includes(run.phase) && !paused;
  const visible = paused || opening || camp || upgrade || ended;
  $("overlay").hidden = !visible;
  $("launch").hidden = !opening || Boolean(savedRun);
  $("resume").hidden = !((opening && savedRun) || paused);
  $("continue").hidden = !camp;
  $("again").hidden = !ended;
  $("upgrade-cards").hidden = !upgrade;
  if (paused) {
    $("overlay-kicker").textContent = "PAUSE / P";
    $("overlay-title").textContent = "海图暂停";
    $("overlay-copy").textContent = "敌影、月舟和命令配额停在当前状态。继续后从剩余命令接着航行。";
    $("resume").textContent = "继续航行　→";
  } else if (opening) {
    $("overlay-kicker").textContent = "FOUR VOLUMES / TWELVE ENCOUNTERS";
    $("overlay-title").textContent = savedRun ? "手记保存到这里" : "月舟待命";
    $("overlay-copy").textContent = savedRun ? `从《${CHAPTERS[savedRun.chapter].title}》第 ${savedRun.wave + 1} 波继续；灯城耐久、改装和当前星图都已保存。` : "归航灯城被海雾隔开。每轮下两道命令；修复围绕灯城的闭环，让来敌无法穿过核心。";
    $("launch").textContent = "装配完成 · 启航　→";
  } else if (camp) {
    $("overlay-kicker").textContent = `VOLUME ${String(run.chapter + 1).padStart(2, "0")} / WAVE ${String(run.wave + 1).padStart(2, "0")}`;
    $("overlay-title").textContent = "潮声稍歇";
    $("overlay-copy").textContent = "记下刚才的星线变化。下一波会带来新方向的墨影，现有资源和灯城耐久继续保留。";
  } else if (upgrade) {
    $("overlay-kicker").textContent = `VOLUME ${String(run.chapter + 1).padStart(2, "0")} COMPLETE / REFIT`;
    $("overlay-title").textContent = "改装月舟";
    $("overlay-copy").textContent = "扩张后的星图会打开新的路线；选择一项长期改装。";
  } else if (run.phase === "won") {
    $("overlay-kicker").textContent = "PAPER MOON / COMPLETE";
    $("overlay-title").textContent = "月背灯城重新点亮";
    $("overlay-copy").textContent = `四卷旅程完成。灯城还剩 ${run.integrity}/${run.maxIntegrity} 耐久，共选过 ${run.upgrades.length} 次改装。`;
  } else if (run.phase === "lost") {
    $("overlay-kicker").textContent = "VOYAGE INTERRUPTED / RETRY";
    $("overlay-title").textContent = run.integrity <= 0 ? "归航灯城失去灯火" : "月舟困在断线星海";
    $("overlay-copy").textContent = `${run.message} 重开后可先修闭环、预留调相符，或选择另一项改装。`;
  }
  upgradeCards();
}

function render() {
  const center = Math.floor(run.size / 2);
  const filled = loopCount();
  $("chapter-label").textContent = run.phase === "opening" ? "待启" : `${String(run.chapter + 1).padStart(2, "0")} / 04`;
  $("wave-label").textContent = run.phase === "opening" ? "—" : `${run.wave + 1} / 3 · ${WAVES[run.wave]}`;
  $("integrity-label").textContent = `${"● ".repeat(run.integrity)}${"○ ".repeat(Math.max(0, run.maxIntegrity - run.integrity))}`.trim();
  $("resource-label").textContent = `${run.spark} / ${run.seals}`;
  $("orders-label").textContent = run.phase === "playing" ? `${2 - run.ordersLeft} / 2` : "—";
  $("scene-title").textContent = run.phase === "opening" ? "月图尚未铺开" : CHAPTERS[run.chapter].title;
  $("board-size").textContent = run.phase === "opening" ? "—" : `${run.size} × ${run.size} / 相位星网`;
  $("chapter-name").textContent = run.phase === "opening" ? "月舟待命" : CHAPTERS[run.chapter].title;
  $("chapter-copy").textContent = run.phase === "opening" ? "归航灯城在海雾另一端。先沿同相星线行驶，再翻转邻站来修复绕城闭环。" : CHAPTERS[run.chapter].subtitle;
  $("volume-kicker").textContent = run.phase === "opening" ? "PAPER / 00" : `PAPER / ${String(run.chapter + 1).padStart(2, "0")}`;
  $("loop-count").textContent = run.nodes.length ? `${filled} / 8 节点` : "0 / 8 节点";
  $("loop-fill").style.width = `${filled / 8 * 100}%`;
  $("signal-note").textContent = run.phase === "playing"
    ? run.enemies.some((enemy) => !enemy.revealed) ? "海雾遮住敌影。观星读兆会显示来敌所在象限和完整位置。" : run.enemies.length ? `来敌已显形 ${run.enemies.length} 个；被闭环隔开的敌人会停在环外。` : "这一波已清空，前往航海手记继续。"
    : "每轮两道命令。观星读兆会揭开本波墨影位置。";
  $("message").textContent = paused ? "航行暂停。" : run.message;
  $("pause").disabled = run.phase === "opening" || ["won", "lost"].includes(run.phase);
  $("pause").setAttribute("aria-pressed", String(paused));
  $("insight").disabled = paused || run.phase !== "playing" || run.insightUsed;
  $("ward").disabled = paused || run.phase !== "playing" || run.seals <= 0 || run.ward >= run.maxWard;
  $("end-turn").disabled = paused || run.phase !== "playing" || run.ordersLeft <= 0;
  document.querySelectorAll("[data-aim]").forEach((button) => {
    const preview = previewShot(run, button.dataset.aim);
    const vector = DIRECTIONS[button.dataset.aim];
    const canDrive = legalMoves(run).some((point) => point.x === run.pilot.x + vector.x && point.y === run.pilot.y + vector.y);
    const blocked = mode === "drive" ? !canDrive : mode === "toggle" ? run.seals <= 0 : !preview.valid;
    button.disabled = paused || run.phase !== "playing" || blocked;
    const actionName = mode === "drive" ? "行驶" : mode === "toggle" ? "翻转当前星站" : preview.valid ? `瞄准 ${preview.target.name}` : "当前无有效目标";
    button.setAttribute("aria-label", `${DIRECTIONS[button.dataset.aim].name}方，${actionName}`);
    button.classList.toggle("aim-selected", button.dataset.aim === aim);
  });
  document.querySelectorAll("[data-mode]").forEach((button) => {
    button.disabled = paused || run.phase !== "playing";
  });
  renderOverlay();
}

function togglePause() {
  if (run.phase === "opening" || ["won", "lost"].includes(run.phase)) return;
  paused = !paused;
  render();
}

$("launch").addEventListener("click", openRun);
$("resume").addEventListener("click", () => {
  if (paused) { paused = false; render(); }
  else if (savedRun) { setRun(savedRun, false); savedRun = null; }
  blurActive();
});
$("continue").addEventListener("click", () => { setRun(advanceWave(run)); blurActive(); });
$("again").addEventListener("click", () => { resetRun(); blurActive(); });
$("reset").addEventListener("click", resetRun);
$("pause").addEventListener("click", togglePause);
$("end-turn").addEventListener("click", () => setRun(endTurn(run)));
$("insight").addEventListener("click", () => setRun(insight(run)));
$("ward").addEventListener("click", () => setRun(castWard(run)));
document.querySelectorAll("[data-mode]").forEach((button) => button.addEventListener("click", () => setMode(button.dataset.mode)));
document.querySelectorAll("[data-aim]").forEach((button) => button.addEventListener("click", () => setAim(button.dataset.aim)));

document.addEventListener("keydown", (event) => {
  if (keys.has(event.code) || event.repeat) return;
  keys.add(event.code);
  const direction = ({ ArrowUp: "N", ArrowRight: "E", ArrowDown: "S", ArrowLeft: "W" })[event.key];
  if (direction && !paused && run.phase === "playing") {
    event.preventDefault();
    directionalAction(direction);
  } else if (event.key.toLowerCase() === "i" && !paused) {
    setRun(insight(run));
  } else if (event.key.toLowerCase() === "g" && !paused) {
    setRun(castWard(run));
  } else if (event.key === "Enter" && !paused) {
    setRun(endTurn(run));
  } else if (event.key.toLowerCase() === "p" || event.key === "Escape") {
    togglePause();
  } else if (event.key.toLowerCase() === "t" && run.phase === "playing") {
    setMode("toggle");
  } else if (event.key.toLowerCase() === "f" && run.phase === "playing") {
    setMode("fire");
  } else if (event.key.toLowerCase() === "m" && run.phase === "playing") {
    setMode("drive");
  }
});
document.addEventListener("keyup", (event) => keys.delete(event.code));
window.addEventListener("blur", () => keys.clear());
document.addEventListener("visibilitychange", () => {
  if (document.hidden && run.phase === "playing" && !paused) {
    paused = true;
    render();
  }
});

const sceneClass = createPaperMoonScene({ getRun: () => run, getView, onNode: chooseNode });
new Phaser.Game({
  type: Phaser.CANVAS,
  width: 760,
  height: 760,
  parent: "arena",
  backgroundColor: "#131a1b",
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  render: { antialias: true, pixelArt: false, roundPixels: false },
  scene: [sceneClass],
  callbacks: { postBoot: (game) => { scene = game.scene.getScene("PaperMoonChart"); render(); } },
});

render();
$("launch").disabled = false;
