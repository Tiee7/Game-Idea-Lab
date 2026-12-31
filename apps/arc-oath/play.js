import "../game-guide.js";
import { sound } from "../sound.js";
import {
  DIRECTIONS,
  PILOTS,
  UPGRADES,
  WAVES,
  act,
  advanceWave,
  chooseUpgrade,
  createRun,
  currentSeal,
  previewShot,
  previewSlide,
  retryWave,
  startCampaign,
  togglePause,
  validateRun,
} from "./game.js";
import { createArcOathScene } from "./scene.js";

const $ = (id) => document.getElementById(id);
const SAVE_KEY = "gil-arc-oath-run-v1";
const ORDER_LIMIT = 3;

function loadRun() {
  try {
    const value = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (!validateRun(value)) return createRun();
    if (value.phase === "live" && !value.paused) return togglePause(value, true);
    return value;
  } catch {
    return createRun();
  }
}

let run = loadRun();
let selectedPilot = run.pilots?.[0]?.id ?? "rail";
let mode = "glide";
let brakeArmed = false;
let pendingMove = null;
let selectedStop = 1;
let overlayMode = "";
let engineReady = false;
let game;

const view = () => ({ selectedPilot, mode, pendingMove });

function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(run)); } catch { /* The local campaign continues without storage. */ }
}

function setMode(next) {
  mode = next;
  brakeArmed = false;
  pendingMove = null;
  $("cancel-preview").hidden = true;
  $("mode-glide").classList.toggle("active", mode === "glide");
  $("mode-fire").classList.toggle("active", mode === "fire");
  $("mode-glide").setAttribute("aria-pressed", String(mode === "glide"));
  $("mode-fire").setAttribute("aria-pressed", String(mode === "fire"));
  render();
}

function pilotById(id) {
  return PILOTS.find((pilot) => pilot.id === id) ?? null;
}

function liveAvailable() {
  return run.phase === "live" && !run.paused;
}

function brakeReady() {
  const pilot = run.pilots.find((item) => item.id === selectedPilot);
  return Boolean(pilot && ((pilot.ability === "brake" && !pilot.brakeUsed) || (run.mods.includes("brake") && !run.specialUsed.brake)));
}

function safeText(text) {
  return String(text).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function renderCrew() {
  const container = $("crew");
  const pilots = run.pilots.length
    ? run.pilots.map((pilot) => ({ ...pilotById(pilot.id), ...pilot }))
    : PILOTS.map((pilot) => ({ ...pilot, acted: false }));
  container.innerHTML = pilots.map((pilot) => {
    const used = run.acted.includes(pilot.id);
    const active = selectedPilot === pilot.id;
    const state = run.phase === "roster" ? "就位" : used ? "已下令" : active ? "待命" : "可下令";
    return `<button class="pilot-card${active ? " selected" : ""}${used ? " acted" : ""}" type="button" data-pilot="${pilot.id}" aria-pressed="${active}" ${run.phase !== "live" || used || !liveAvailable() ? "disabled" : ""} style="--pilot-color:${pilot.color}">
      <span class="pilot-mark" aria-hidden="true">${pilot.mark}</span><span class="pilot-card-copy"><b>${safeText(pilot.name)}</b><small>${safeText(pilot.callsign)} · ${safeText(pilot.abilityTitle)}</small></span><span class="pilot-state">${state}</span>
    </button>`;
  }).join("");
  container.querySelectorAll("[data-pilot]").forEach((button) => {
    button.addEventListener("click", () => {
      selectedPilot = button.dataset.pilot;
      brakeArmed = false;
      pendingMove = null;
      render();
    });
  });
}

function renderSeals() {
  const wave = WAVES[run.wave];
  if (!wave || run.phase === "roster") {
    $("seal-track").innerHTML = [0, 1, 2].map((index) => `<span class="seal-step${index === 0 ? " current" : ""}"><b>0${index + 1}</b><i>—</i></span>`).join("");
    return;
  }
  const directionName = { N: "北", E: "东", S: "南", W: "西" };
  $("seal-track").innerHTML = wave.seals.map((side, index) => {
    const cls = index < run.sealIndex ? "done" : index === run.sealIndex ? "current" : "";
    const mark = index < run.sealIndex ? "✓" : directionName[side];
    return `<span class="seal-step ${cls}"><b>0${index + 1}</b><i>${mark}</i></span>`;
  }).join("");
}

function renderOverlay() {
  const dialog = $("overlay");
  const upgrades = $("overlay-upgrades");
  const primary = $("primary");
  const secondary = $("secondary");
  upgrades.hidden = true;
  primary.hidden = false;
  secondary.hidden = true;
  primary.disabled = false;
  if (overlayMode === "restart") {
    $("overlay-kicker").textContent = "RESET / 确认";
    $("overlay-title").textContent = "重新开始整段战役？";
    $("overlay-copy").textContent = "当前队员、改装和进度将从第一场重新开始。";
    primary.textContent = "清空并重开　→";
    secondary.textContent = "继续当前战役";
    secondary.hidden = false;
  } else if (run.phase === "roster") {
    $("overlay-kicker").textContent = "FIELD BRIEF / 121";
    $("overlay-title").textContent = "四方星图，三道命令";
    $("overlay-copy").textContent = "四名职能不同的星图员全员参战。每轮只给其中三人各下一道命令：一人破印、一人守炬，第三道命令用来机动或读招。谁待命由你决定。六场决斗会将星图从 7×7 扩至 11×11。";
    primary.textContent = engineReady ? "开始战役　→" : "星图校准中…";
    primary.disabled = !engineReady;
    secondary.hidden = true;
  } else if (run.phase === "live" && run.paused) {
    $("overlay-kicker").textContent = `PAUSED / DUEL 0${run.wave + 1}`;
    $("overlay-title").textContent = "战斗已暂停";
    $("overlay-copy").textContent = "当前队员与命令顺序已保存。继续后仍是同一轮。";
    primary.textContent = "继续交锋　→";
    secondary.hidden = true;
  } else if (run.phase === "upgrade") {
    $("overlay-kicker").textContent = `INTERMISSION / ACT 0${run.chapter + 1}`;
    $("overlay-title").textContent = "改装已解锁";
    $("overlay-copy").textContent = "中枢恢复一格。选择一项永久能力，它会保留到战役结束。";
    upgrades.hidden = false;
    primary.hidden = true;
    upgrades.querySelectorAll("[data-upgrade]").forEach((button) => {
      const upgrade = UPGRADES.find((item) => item.id === button.dataset.upgrade);
      button.disabled = !upgrade || run.mods.includes(button.dataset.upgrade);
      if (upgrade) button.innerHTML = `<strong>${safeText(upgrade.title)}</strong><span>${safeText(upgrade.copy)}</span>`;
      button.onclick = () => {
        run = chooseUpgrade(run, button.dataset.upgrade);
        selectedPilot = run.pilots[0]?.id ?? selectedPilot;
        overlayMode = "";
        save();
        render();
      };
    });
    secondary.hidden = true;
  } else if (run.phase === "between") {
    $("overlay-kicker").textContent = `CLEAR / DUEL 0${run.wave + 1}`;
    $("overlay-title").textContent = "护印崩解";
    $("overlay-copy").textContent = "这场决斗已结束。检查下一场的星图，再调整你下令的顺序。";
    primary.textContent = "进入下一场　→";
    secondary.hidden = true;
  } else if (run.phase === "lost") {
    $("overlay-kicker").textContent = `SIGNAL LOST / DUEL 0${run.wave + 1}`;
    $("overlay-title").textContent = "本场失序";
    $("overlay-copy").textContent = `${run.message} 剩余共鸣复起：${run.retries}。`;
    primary.textContent = run.retries > 0 ? "消耗共鸣复起　→" : "重新开始战役　→";
    secondary.textContent = "重新开始战役";
    secondary.hidden = false;
  } else if (run.phase === "won") {
    $("overlay-kicker").textContent = "CAMPAIGN COMPLETE / 06";
    $("overlay-title").textContent = "弧域仍然明亮";
    $("overlay-copy").textContent = `六场决斗全部胜利，中枢剩余 ${run.core} 格耐久。换一套命令顺序再走一遍。`;
    primary.textContent = "再次出发　→";
    secondary.hidden = false;
    secondary.textContent = "留在战场";
  } else {
    if (dialog.open) dialog.close();
    return;
  }
  if (!dialog.open) dialog.showModal();
}

function render() {
  const wave = WAVES[run.wave];
  $("chapter-name").textContent = run.phase === "roster" ? "集结" : `第 ${run.chapter + 1} 幕`;
  $("wave-count").textContent = run.phase === "roster" ? "待启" : `0${Math.min(run.wave + 1, 6)} / 06`;
  $("core-status").textContent = `${"● ".repeat(run.core)}${"○ ".repeat(Math.max(0, 5 - run.core))}`.trim();
  $("round-status").textContent = run.phase === "roster" ? "—" : `${String(run.round).padStart(2, "0")} / 05`;
  $("order-status").textContent = run.phase === "roster" ? "0 / 3" : `${run.acted.length} / ${ORDER_LIMIT}`;
  $("phase-label").textContent = run.phase === "roster" ? "星图尚未展开" : wave?.title ?? "战役结算";
  $("board-label").textContent = run.phase === "roster" ? "7 × 7 / 安全航道" : `${run.size} × ${run.size} / ${run.phase === "live" ? "交锋中" : "星图记录"}`;
  $("rival-name").textContent = run.phase === "roster" ? "未接敌" : wave?.rival ?? "归航";
  $("pattern-name").textContent = run.phase === "roster" ? "未接敌" : wave?.pattern ?? "战役完成";
  $("rival-copy").textContent = run.phase === "roster" ? "三枚护印必须按序击穿。" : `第 ${Math.min(run.wave + 1, 6)} 场 · ${wave?.title ?? "终域"}`;
  $("opponent-mark").textContent = run.phase === "roster" ? "◈" : ["◈", "⌘", "⟐", "◇", "⬡", "⌬"][run.wave] ?? "◈";
  if (run.phase === "roster") {
    $("intent-copy").textContent = "红线会显示对手下一束脉冲的方向。";
    $("formation-note").textContent = "四方编队 · 每轮三道命令";
  } else {
    const side = { N: "北", E: "东", S: "南", W: "西" }[run.boss.side];
    const forecast = run.forecast.length ? ` 后续：${run.forecast.map((item) => ({ N: "北", E: "东", S: "南", W: "西" }[item])).join(" → ")}` : "";
    $("intent-copy").textContent = `${run.paused ? "暂停中。" : `本轮脉冲从${side}侧穿向中枢；失守损伤 ${wave?.pulseDamage ?? 1}。`}${forecast}`;
    $("formation-note").textContent = `中枢耐久 ${run.core} · 共鸣复起 ${run.retries}`;
  }
  renderSeals();
  renderCrew();
  const selected = run.pilots.find((pilot) => pilot.id === selectedPilot);
  const definition = pilotById(selectedPilot);
  $("selected-label").textContent = selected ? `${selected.name} · ${selected.acted ? "本轮已行动" : "待下令"}` : definition?.name ?? "先选一位队员";
  $("message").textContent = run.message;
  $("crew-count").textContent = run.phase === "roster" ? "四人 · 三道命令" : `${run.acted.length ? `${run.acted.length} 人已行动` : "新一轮"} · 1 人待命`;
  const canAct = liveAvailable() && Boolean(selected) && !run.acted.includes(selectedPilot);
  document.querySelectorAll(".dpad [data-dir]").forEach((button) => { button.disabled = !canAct; });
  $("guard").disabled = !canAct || run.guarded;
  $("insight").disabled = !canAct;
  $("mode-glide").disabled = !canAct;
  $("mode-fire").disabled = !canAct || run.shotUsed;
  $("pause").disabled = run.phase !== "live";
  $("pause").textContent = run.paused ? "继续" : "暂停";
  $("pause").setAttribute("aria-pressed", String(run.paused));
  const canBrake = canAct && brakeReady();
  $("brake-tools").hidden = !canBrake;
  $("brake-toggle").disabled = !canBrake && !pendingMove;
  $("brake-toggle").setAttribute("aria-pressed", String(brakeArmed || Boolean(pendingMove)));
  if (pendingMove) {
    $("brake-toggle").textContent = `确认第 ${selectedStop} 格　→`;
    $("cancel-preview").hidden = false;
  } else {
    $("brake-toggle").textContent = brakeArmed ? "刹停已就绪 · 选方向" : "选择途中停点";
    $("cancel-preview").hidden = true;
  }
  if (run.phase === "live" && !run.paused) {
    overlayMode = "";
    if ($("overlay").open) $("overlay").close();
  } else {
    renderOverlay();
  }
  save();
}

function selectNextPilot() {
  if (run.phase !== "live") return;
  const next = run.pilots.find((pilot) => !run.acted.includes(pilot.id));
  if (next) selectedPilot = next.id;
}

function commit(command) {
  if (!liveAvailable()) return;
  const previous = run;
  run = act(run, selectedPilot, command);
  if (run.history.length > previous.history.length) {
    if (command.type === "fire") {
      const hit = run.sealIndex > previous.sealIndex;
      sound(hit ? "hit" : "shot");
    } else if (command.type === "guard") {
      sound("parry");
    } else if (command.type === "glide") {
      sound("dodge");
    } else {
      sound("select");
    }
  }
  if (run.phase === "won") sound("win");
  if (run.phase === "lost") sound("loss");
  pendingMove = null;
  brakeArmed = false;
  if (run.phase === "live" && !run.acted.includes(selectedPilot)) selectNextPilot();
  else if (run.phase === "live") selectNextPilot();
  overlayMode = "";
  save();
  render();
}

function directionTo(from, to) {
  if (from.x === to.x && from.y !== to.y) return from.y > to.y ? "N" : "S";
  if (from.y === to.y && from.x !== to.x) return from.x > to.x ? "W" : "E";
  return null;
}

function moveByDirection(direction) {
  if (!liveAvailable()) return;
  if (mode === "fire") {
    commit({ type: "fire", direction });
    return;
  }
  if (brakeArmed && brakeReady()) {
    const preview = previewSlide(run, selectedPilot, direction);
    if (!preview.valid) {
      run = { ...run, message: "这条滑轨没有可用落点。" };
      render();
      return;
    }
    pendingMove = { pilotId: selectedPilot, direction, path: preview.path };
    const range = $("stop-after");
    range.min = "1";
    range.max = String(preview.path.length);
    selectedStop = Math.max(1, Math.ceil(preview.path.length / 2));
    range.value = String(selectedStop);
    range.disabled = preview.path.length < 2;
    run = { ...run, message: `点选预览中的途中格，或确认第 ${selectedStop} 格停下。` };
    render();
    return;
  }
  commit({ type: "glide", direction });
}

function finishBrake() {
  if (!pendingMove) {
    brakeArmed = !brakeArmed;
    render();
    return;
  }
  commit({ type: "glide", direction: pendingMove.direction, stopAfter: selectedStop });
}

function onCell(cell) {
  if (run.phase !== "live" || run.paused) return;
  if (pendingMove) {
    const index = pendingMove.path.findIndex((item) => item.x === cell.x && item.y === cell.y);
    if (index >= 0) {
      commit({ type: "glide", direction: pendingMove.direction, stopAfter: index + 1 });
      return;
    }
  }
  const unit = run.pilots.find((pilot) => pilot.x === cell.x && pilot.y === cell.y);
  if (unit) {
    if (run.acted.includes(unit.id)) {
      run = { ...run, message: `${unit.name} 本轮已经行动；请选择另一位队员。` };
      render();
      return;
    }
    selectedPilot = unit.id;
    render();
    return;
  }
  const pilot = run.pilots.find((item) => item.id === selectedPilot);
  if (!pilot) return;
  const direction = directionTo(pilot, cell);
  if (!direction) return;
  if (mode === "fire") commit({ type: "fire", direction });
  else commit({ type: "glide", direction });
}

function onPrimary() {
  if (overlayMode === "restart") {
    run = createRun();
    selectedPilot = "rail";
    overlayMode = "";
  } else if (run.phase === "roster") {
    run = startCampaign(run);
    selectedPilot = run.pilots[0].id;
  } else if (run.phase === "live" && run.paused) {
    run = togglePause(run, false);
  } else if (run.phase === "between") {
    run = advanceWave(run);
    selectedPilot = run.pilots[0].id;
  } else if (run.phase === "lost" && run.retries > 0) {
    run = retryWave(run);
    selectedPilot = run.pilots[0].id;
  } else if (run.phase === "lost" || run.phase === "won") {
    run = createRun();
    selectedPilot = "rail";
  }
  save();
  render();
}

$("primary").addEventListener("click", onPrimary);
$("secondary").addEventListener("click", () => {
  if (overlayMode === "restart" || run.phase === "lost" || run.phase === "won") {
    overlayMode = "";
    if (run.phase === "won") {
      if ($("overlay").open) $("overlay").close();
    } else if (run.phase === "lost") {
      run = createRun();
      selectedPilot = "rail";
      render();
    } else {
      overlayMode = "";
      render();
    }
  }
});

$("pause").addEventListener("click", () => {
  if (run.phase !== "live") return;
  run = togglePause(run);
  save();
  render();
});
$("restart").addEventListener("click", () => {
  overlayMode = "restart";
  renderOverlay();
});
$("mode-glide").addEventListener("click", () => setMode("glide"));
$("mode-fire").addEventListener("click", () => setMode("fire"));
$("guard").addEventListener("click", () => commit({ type: "guard" }));
$("insight").addEventListener("click", () => commit({ type: "insight" }));
$("brake-toggle").addEventListener("click", finishBrake);
$("cancel-preview").addEventListener("click", () => {
  pendingMove = null;
  brakeArmed = false;
  render();
});
$("stop-after").addEventListener("input", (event) => {
  selectedStop = Number(event.target.value);
  if (pendingMove) {
    run = { ...run, message: `将停在第 ${selectedStop} 格。点击该格或确认停点。` };
    render();
  }
});
document.querySelectorAll(".dpad [data-dir]").forEach((button) => {
  button.addEventListener("click", () => moveByDirection(button.dataset.dir));
});

window.addEventListener("keydown", (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const target = event.target;
  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return;
  const key = event.key.toLowerCase();
  const directions = { arrowup: "N", w: "N", arrowright: "E", d: "E", arrowdown: "S", s: "S", arrowleft: "W", a: "W" };
  if (directions[key]) {
    event.preventDefault();
    moveByDirection(directions[key]);
  } else if (key === "f") {
    event.preventDefault();
    setMode(mode === "fire" ? "glide" : "fire");
  } else if (key === "g") {
    event.preventDefault();
    commit({ type: "guard" });
  } else if (key === "i") {
    event.preventDefault();
    commit({ type: "insight" });
  } else if (key === "p" || key === "escape") {
    if (run.phase === "live") {
      event.preventDefault();
      run = togglePause(run);
      render();
    }
  } else if (/^[1-4]$/.test(key)) {
    const pilot = run.pilots[Number(key) - 1];
    if (pilot && !run.acted.includes(pilot.id)) {
      selectedPilot = pilot.id;
      render();
    }
  }
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden && run.phase === "live" && !run.paused) {
    run = togglePause(run, true);
    save();
    render();
  }
});
addEventListener("pagehide", save);

if (!globalThis.Phaser) {
  $("arena").innerHTML = "<p class='engine-error'>本地星图引擎没有加载，请刷新页面重试。</p>";
  run = { ...run, message: "星图引擎未加载。" };
} else {
  const ArcOathScene = createArcOathScene({ getRun: () => run, getView: view, onCell });
  game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: "arena",
    width: 760,
    height: 760,
    backgroundColor: "#08131c",
    antialias: true,
    scene: [ArcOathScene],
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    render: { powerPreference: "high-performance", roundPixels: true },
  });
  game.events.once(Phaser.Core.Events.READY, () => {
    engineReady = true;
    $("message").textContent = run.message;
    render();
  });
}

render();
