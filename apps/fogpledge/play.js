import "../fullscreen.js";
import { sound } from "../sound.js";
import { BUILDS, HEROES, WAVES, chooseBuild, create, deploy, placeBuild, removeHero, selectHero, start, step } from "./game.js";
import { createView } from "./scene.js";

const $ = (id) => document.getElementById(id);
const stage = $("stage");
let run = create();
let paused = false;
let heldMove = null;
let attackHeld = false;
let attackQueued = false;
let timer = null;
let view;
let renderedHeroKey = null;

function heroCard(hero) {
  const selected = run.party.some((item) => item.id === hero.id);
  const button = document.createElement("button");
  button.type = "button"; button.className = `hero-card${selected ? " selected" : ""}`;
  button.style.setProperty("--hero-color", hero.color);
  button.setAttribute("aria-pressed", String(selected));
  button.disabled = run.phase !== "draft" || (!selected && run.party.length >= 2);
  const sigil = document.createElement("span"); sigil.className = "hero-sigil"; sigil.textContent = hero.mark;
  const copy = document.createElement("span"); copy.className = "hero-copy";
  const name = document.createElement("strong"); name.textContent = hero.name;
  const trait = document.createElement("small"); trait.textContent = hero.trait;
  const stat = document.createElement("span"); stat.className = "hero-stat"; stat.textContent = `R ${hero.range}`;
  copy.append(name, trait); button.append(sigil, copy, stat);
  button.addEventListener("click", () => {
    run = selected ? removeHero(run, hero.id) : selectHero(run, hero.id);
    render();
  });
  return button;
}

function renderHeroSelect() {
  const list = $("hero-select");
  const key = `${run.phase}:${run.party.map((hero) => hero.id).join(",")}`;
  if (key !== renderedHeroKey) {
    list.replaceChildren(...HEROES.map(heroCard));
    renderedHeroKey = key;
  }
  $("party-count").textContent = `${String(run.party.length).padStart(2, "0")} / 02`;
  $("party-readout").textContent = run.party.length
    ? `已集结 · ${run.party.map((hero) => hero.name).join(" + ")}`
    : "尚未集结 · 选两名同伴";
  $("deploy").disabled = run.party.length !== 2;
}

function renderBuilds() {
  const panel = $("build-panel");
  panel.hidden = !["buildPick", "place"].includes(run.phase);
  if (!panel.hidden && $("build-select").childElementCount === 0) {
    for (const item of BUILDS) {
      const button = document.createElement("button"); button.type = "button"; button.className = "build-card";
      button.style.setProperty("--build-color", item.color);
      const sigil = document.createElement("span"); sigil.className = "build-sigil"; sigil.textContent = item.symbol;
      const copy = document.createElement("span"); const name = document.createElement("strong"); name.textContent = item.name;
      const detail = document.createElement("small"); detail.textContent = item.detail; copy.append(name, detail); button.append(sigil, copy);
      button.addEventListener("click", () => {
        if (run.phase !== "buildPick") return;
        run = chooseBuild(run, item.id); sound("select"); render();
      });
      $("build-select").append(button);
    }
  }
  for (const button of $("build-select").querySelectorAll("button")) {
    button.disabled = run.phase !== "buildPick";
    button.setAttribute("aria-pressed", String(run.pendingBuild === BUILDS.find((item) => item.name === button.querySelector("strong")?.textContent)?.id));
  }
  const toast = $("toast");
  toast.hidden = run.phase !== "place";
  if (run.phase === "place") toast.textContent = `${BUILDS.find((item) => item.id === run.pendingBuild)?.name}：点网格空位落下。`;
}

function renderOverlay() {
  const overlay = $("overlay");
  const title = $("overlay-title"); const copy = $("overlay-copy"); const kicker = $("overlay-kicker");
  const deployButton = $("deploy"); const next = $("next-wave"); const again = $("again");
  const show = paused || ["draft", "brief", "won", "lost"].includes(run.phase);
  overlay.hidden = !show;
  deployButton.hidden = run.phase !== "draft";
  next.hidden = run.phase !== "brief";
  again.hidden = !["won", "lost"].includes(run.phase);
  if (paused) {
    kicker.textContent = "FIELD COMMAND · HOLD"; title.textContent = "暂停整备";
    copy.textContent = "雾门、敌军和守备设施都已停住。继续后战场从原状态推进。";
    return;
  }
  if (run.phase === "draft") {
    kicker.textContent = `OATH FORMATION · ${String(run.party.length).padStart(2, "0")} / 02`;
    title.textContent = run.party.length === 2 ? "编队已经集结" : "雾门尚未开启";
    copy.textContent = run.party.length === 2
      ? "阵位已就绪。部署后敌军会持续向雾心推进；走位补上同伴的射程空隙。"
      : "选两位同伴建立不同射程的交叉火力，再亲自补上覆盖空隙。";
  } else if (run.phase === "brief") {
    kicker.textContent = `KEEP REINFORCEMENT · ${String(run.wave + 1).padStart(2, "0")} / 03`;
    title.textContent = `第 ${run.wave + 1} 轮整备`;
    copy.textContent = `设施已落位。${WAVES[run.wave].name}即将开始；守誓者恢复 1 点生命。`;
  } else if (run.phase === "won") {
    kicker.textContent = "OATH FULFILLED · LAST KEEP"; title.textContent = "三道雾门封闭"; copy.textContent = run.message;
  } else if (run.phase === "lost") {
    kicker.textContent = "KEEP FALLEN · RETREAT"; title.textContent = "雾心失守"; copy.textContent = run.message;
  }
}

function render() {
  const wave = WAVES[run.wave];
  $("wave").innerHTML = `${String(run.wave + 1).padStart(2, "0")} <i>/ 03</i>`;
  $("wave-title").textContent = wave.name;
  $("core").textContent = String(run.core);
  $("core-meter").style.width = `${Math.max(0, run.core / run.coreMax * 100)}%`;
  $("operator-hp").textContent = String(run.player.hp);
  $("operator-meter").style.width = `${Math.max(0, run.player.hp / run.player.hpMax * 100)}%`;
  $("score").textContent = String(run.score).padStart(5, "0");
  $("enemy-count").textContent = `${run.enemies.length} / ${wave.count}`;
  $("kills").textContent = String(run.kills).padStart(2, "0");
  $("build-count").textContent = String(run.builds.length).padStart(2, "0");
  const progress = (run.wave + Math.min(1, run.spawnIndex / wave.count)) / WAVES.length * 100;
  $("wave-progress").style.width = `${progress}%`;
  $("stage-message").textContent = paused ? "指挥暂停 · 所有行动已冻结。" : run.message;
  $("pause").disabled = !["live"].includes(run.phase);
  $("pause").textContent = paused ? "继续" : "暂停";
  $("pause").setAttribute("aria-pressed", String(paused));
  stage.dataset.phase = paused ? "paused" : run.phase;
  if (view) {
    stage.dataset.engine = view.fallback ? "flat" : "three";
    $("engine-status").textContent = view.fallback ? "TACTICAL MAP / 2D MODE" : "THREE.JS / LOW-POLY KEEP";
    view.render(run);
  }
  renderHeroSelect(); renderBuilds(); renderOverlay();
}

function setRun(next) {
  if (run.kills !== next.kills) sound(next.phase === "won" ? "win" : "kill");
  else if (run.core > next.core || run.player.hp > next.player.hp) sound("hurt");
  run = next;
  render();
}

function direction() {
  return heldMove;
}

function pause() {
  if (run.phase !== "live") return;
  paused = !paused; heldMove = null; attackHeld = false; attackQueued = false; render();
}

function reset() {
  if (timer) clearInterval(timer);
  timer = null; paused = false; heldMove = null; attackHeld = false; attackQueued = false;
  run = create(); renderedHeroKey = null; $("build-select").replaceChildren(); render();
}

function tick() {
  if (paused || run.phase !== "live" || document.hidden) return;
  const previousPhase = run.phase; const beforeKills = run.kills;
  const didAttack = attackHeld || attackQueued;
  const next = step(run, { move: direction(), attack: didAttack }); attackQueued = false;
  if (didAttack && run.player.attackCd <= 1) sound("slash");
  if (beforeKills === next.kills && next.phase === previousPhase) run = next;
  else setRun(next);
  render();
}

function startTimer() {
  if (!timer) timer = setInterval(tick, 100);
}

function begin() {
  if (run.phase !== "draft" || run.party.length !== 2) return;
  run = start(run); paused = false; sound("rune"); startTimer(); render();
}
function nextWave() { run = deploy(run); paused = false; sound("rune"); render(); }
function placeAt(x, y) {
  const next = placeBuild(run, x, y);
  if (next !== run) { run = next; sound("cast"); render(); }
}

view = createView($("world"), $("fallback"), placeAt);
$("deploy").addEventListener("click", begin);
$("next-wave").addEventListener("click", nextWave);
$("again").addEventListener("click", reset);
$("pause").addEventListener("click", pause);
$("reset").addEventListener("click", reset);
$("attack").addEventListener("pointerdown", (event) => { event.preventDefault(); attackHeld = true; attackQueued = true; });
for (const event of ["pointerup", "pointercancel", "pointerleave"]) $("attack").addEventListener(event, () => { attackHeld = false; });
document.querySelectorAll("[data-move]").forEach((button) => {
  const directions = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
  button.addEventListener("pointerdown", (event) => { event.preventDefault(); heldMove = directions[button.dataset.move]; });
  for (const event of ["pointerup", "pointercancel", "pointerleave"]) button.addEventListener(event, () => { if (heldMove === directions[button.dataset.move]) heldMove = null; });
});
window.addEventListener("keydown", (event) => {
  if (event.target instanceof HTMLElement && ["INPUT", "TEXTAREA", "SELECT"].includes(event.target.tagName)) return;
  const key = event.key.toLowerCase();
  if (key === "p") { pause(); event.preventDefault(); return; }
  if (key === "x") { reset(); event.preventDefault(); return; }
  if (key === " " || key === "spacebar") { attackHeld = true; attackQueued = true; event.preventDefault(); return; }
  const directions = { arrowup: { x: 0, y: -1 }, w: { x: 0, y: -1 }, arrowdown: { x: 0, y: 1 }, s: { x: 0, y: 1 }, arrowleft: { x: -1, y: 0 }, a: { x: -1, y: 0 }, arrowright: { x: 1, y: 0 }, d: { x: 1, y: 0 } };
  if (directions[key]) { heldMove = directions[key]; event.preventDefault(); }
});
window.addEventListener("keyup", (event) => {
  const key = event.key.toLowerCase();
  if (key === " " || key === "spacebar") attackHeld = false;
  if (["arrowup", "w", "arrowdown", "s", "arrowleft", "a", "arrowright", "d"].includes(key)) heldMove = null;
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && run.phase === "live" && !paused) pause();
});
window.addEventListener("pagehide", () => { if (timer) clearInterval(timer); view?.dispose(); });
render();
