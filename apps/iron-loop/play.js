import "../game-guide.js";
import { actionLabel, createRun, guard, interact, objective, parry, startRun, tick, ZONES } from "./game.js";
import { sound } from "../sound.js";

const $ = (id) => document.getElementById(id);
const keys = new Set();
let run = createRun();
let paused = false;
let lastEvent = run.event;
let updateClock = 0;

const scene = Object.assign(new Phaser.Scene({ key: "rail" }), {
  create() {
    this.base = this.add.graphics();
    this.dynamic = this.add.graphics();
    this.drawBase();
    this.stationLabels = Array.from({ length: 8 }, (_, i) => {
      const p = pointAt(i, 1);
      return this.add.text(p.x, p.y + 26, String(i), {
        fontFamily: "system-ui", fontSize: "12px", color: "#a2b0ab", fontStyle: "bold",
      }).setOrigin(0.5).setAlpha(0.78);
    });
    this.draw();
  },
  drawBase() {
    const g = this.base;
    const w = 1000, h = 690, cx = 500, cy = 347;
    g.fillStyle(0x0b1219, 1).fillRect(0, 0, w, h);
    g.fillStyle(0x111d24, 1).fillRect(15, 16, 970, 658);
    g.lineStyle(2, 0x2c4448, 0.9).strokeRect(23, 24, 954, 642);
    g.lineStyle(1, 0x20343b, 0.85);
    for (let x = 45; x < 970; x += 54) g.lineBetween(x, 26, x, 53);
    for (let y = 42; y < 650; y += 54) g.lineBetween(25, y, 50, y);

    // Exterior bulkheads, riveted plates and coolant pipes.
    for (let side = 0; side < 2; side++) {
      const x = side ? 882 : 58;
      for (let j = 0; j < 6; j++) {
        const y = 92 + j * 94;
        g.fillStyle(0x17252b, 1).fillRoundedRect(x, y, 60, 72, 6);
        g.fillStyle(0x263a3e, 0.9).fillRoundedRect(x + 7, y + 7, 46, 58, 4);
        g.fillStyle(0x0a1117, 1).fillRect(x + 14, y + 15, 32, 37);
        for (let n = 0; n < 4; n++) {
          g.fillStyle(0x587173, 0.7).fillCircle(x + 8 + n * 14, y + 6, 1.7);
          g.fillStyle(0x587173, 0.7).fillCircle(x + 8 + n * 14, y + 66, 1.7);
        }
      }
    }
    // Subtle dust and reflected light, stable across renders.
    for (let i = 0; i < 145; i++) {
      const x = 70 + ((i * 137) % 860), y = 55 + ((i * 71) % 580);
      g.fillStyle(i % 5 === 0 ? 0x7eb3a2 : 0x54727a, i % 5 === 0 ? 0.23 : 0.12);
      g.fillCircle(x, y, i % 9 === 0 ? 1.5 : 0.8);
    }

    // Raised oval rail: dark inner bed, warm alloy outer lip, segmented lane.
    g.fillStyle(0x091015, 1).fillEllipse(cx, cy + 8, 870, 596);
    g.fillStyle(0x26343a, 1).fillEllipse(cx, cy, 850, 582);
    g.fillStyle(0x111a20, 1).fillEllipse(cx, cy, 780, 512);
    g.lineStyle(2, 0x819093, 0.74).strokeEllipse(cx, cy, 848, 580);
    g.lineStyle(2, 0x0a1014, 1).strokeEllipse(cx, cy, 784, 516);
    g.lineStyle(2, 0xa98250, 0.66).strokeEllipse(cx, cy, 642, 412);
    g.lineStyle(2, 0x99a7a0, 0.38).strokeEllipse(cx, cy, 540, 316);
    g.lineStyle(2, 0x090e12, 1).strokeEllipse(cx, cy, 520, 296);
    // Radial service markings break the oval into readable eight-station sectors.
    for (let i = 0; i < 64; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 32;
      const x1 = cx + Math.cos(a) * 318, y1 = cy + Math.sin(a) * 202;
      const x2 = cx + Math.cos(a) * (i % 4 === 0 ? 384 : 372);
      const y2 = cy + Math.sin(a) * (i % 4 === 0 ? 247 : 240);
      g.lineStyle(i % 4 === 0 ? 2 : 1, i % 4 === 0 ? 0xc3a676 : 0x769092, i % 4 === 0 ? 0.55 : 0.31);
      g.lineBetween(x1, y1, x2, y2);
    }
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 4;
      const p = pointAt(i, 0.92);
      const q = pointAt(i, 1.09);
      g.lineStyle(2, 0x809195, 0.56).lineBetween(p.x, p.y, q.x, q.y);
    }

    // Reactor dais with layered bevels, stator vanes and a recessed glass core.
    g.fillStyle(0x05090c, 0.82).fillEllipse(cx + 6, cy + 23, 436, 236);
    g.fillStyle(0x25333a, 1).fillEllipse(cx, cy + 8, 408, 222);
    g.lineStyle(3, 0x8b7a5d, 0.78).strokeEllipse(cx, cy + 8, 402, 218);
    g.fillStyle(0x111b20, 1).fillEllipse(cx, cy, 376, 198);
    g.lineStyle(2, 0x4f7472, 0.8).strokeEllipse(cx, cy, 362, 184);
    g.fillStyle(0x0a1116, 1).fillEllipse(cx, cy, 306, 148);
    for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8;
      const x1 = cx + Math.cos(a) * 117, y1 = cy + Math.sin(a) * 53;
      const x2 = cx + Math.cos(a) * 151, y2 = cy + Math.sin(a) * 73;
      g.lineStyle(4, i % 2 ? 0x657d7d : 0x405d61, 0.82).lineBetween(x1, y1, x2, y2);
    }
    g.fillStyle(0x1a3335, 1).fillEllipse(cx, cy - 3, 190, 100);
    g.lineStyle(3, 0x71d3bf, 0.66).strokeEllipse(cx, cy - 3, 186, 96);
    g.fillStyle(0x0d2024, 1).fillEllipse(cx, cy - 8, 132, 68);
    g.lineStyle(2, 0x75e0c8, 0.52).strokeEllipse(cx, cy - 8, 128, 64);
    g.fillStyle(0x90e6cf, 0.1).fillEllipse(cx, cy - 10, 88, 42);
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      g.fillStyle(0xc5a574, 0.85).fillCircle(cx + Math.cos(a) * 185, cy + Math.sin(a) * 93, 3.2);
    }
    // Small engraved arrows along the rail reinforce the clockwise route.
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI / 2 + (i + 0.45) * Math.PI / 4;
      const p = { x: cx + Math.cos(a) * 350, y: cy + Math.sin(a) * 223 };
      const tangent = { x: -Math.sin(a) * 6, y: Math.cos(a) * 4 };
      g.lineStyle(2, 0x91a59e, 0.55).lineBetween(p.x - tangent.x, p.y - tangent.y, p.x + tangent.x, p.y + tangent.y);
    }
  },
  draw() {
    const g = this.dynamic;
    const t = this.time.now / 1000;
    g.clear();
    const color = run.zone === "reactor" ? 0xff766b : run.zone === "foundry" ? 0xf0b56e : 0x70ddc5;
    const pulse = run.pulse;
    const beat = (Math.sin(t * 2.8) + 1) / 2;

    // Eight raised station plates. Their lamp and top face communicate the route state.
    for (let i = 0; i < 8; i++) {
      const p = pointAt(i, 1);
      const installed = run.relays[run.zone].includes(i);
      const anchor = ZONES[run.zone].anchors.includes(i);
      const targeted = pulse?.target === i;
      const base = [[p.x, p.y + 12], [p.x + 29, p.y + 2], [p.x, p.y - 11], [p.x - 29, p.y + 2]];
      const top = [[p.x, p.y + 2], [p.x + 29, p.y - 8], [p.x, p.y - 22], [p.x - 29, p.y - 8]];
      g.fillStyle(0x030609, 0.8).fillPoints(base.map(([x, y]) => ({ x: x + 4, y: y + 7 })), true);
      g.fillStyle(0x233138, 1).fillPoints(base.map(([x, y]) => ({ x, y })), true);
      g.lineStyle(1.5, installed ? color : anchor ? 0xc59962 : 0x51666b, installed ? 0.95 : 0.7).strokePoints(base.map(([x, y]) => ({ x, y })), true);
      if (installed) {
        g.fillStyle(color, 0.14 + beat * 0.08).fillEllipse(p.x, p.y - 5, 94 + beat * 6, 44 + beat * 4);
        g.fillStyle(0x12272a, 1).fillPoints(top.map(([x, y]) => ({ x, y })), true);
        g.lineStyle(2, color, 0.92).strokePoints(top.map(([x, y]) => ({ x, y })), true);
        g.fillStyle(color, 0.18).fillCircle(p.x, p.y - 10, 16 + beat * 2);
        g.fillStyle(0xc1ffea, 1).fillCircle(p.x, p.y - 10, 4.2);
        g.lineStyle(1.5, 0xa8f3dc, 0.78).lineBetween(p.x - 12, p.y - 11, p.x + 12, p.y - 11);
      } else if (anchor) {
        g.fillStyle(0x141e22, 1).fillPoints(top.map(([x, y]) => ({ x, y })), true);
        g.lineStyle(targeted ? 3 : 1.8, targeted ? 0xff615b : 0x9f8b68, targeted ? 0.95 : 0.72).strokePoints(top.map(([x, y]) => ({ x, y })), true);
        g.fillStyle(targeted ? 0xff554d : 0xdbab68, targeted ? 0.93 : 0.75).fillCircle(p.x, p.y - 10, targeted ? 4 + beat * 2 : 3);
      } else {
        g.fillStyle(0x151f24, 1).fillPoints(top.map(([x, y]) => ({ x, y })), true);
        g.lineStyle(1, 0x506266, 0.6).strokePoints(top.map(([x, y]) => ({ x, y })), true);
      }
      this.stationLabels[i].setColor(installed ? "#bff8e6" : "#a2b0ab");
    }

    // The incoming pulse is a visible, segmented shot from a station toward the core.
    if (pulse) {
      const target = pointAt(pulse.target, 0.88);
      const cx = 500, cy = 347;
      g.lineStyle(12, 0xfb5148, 0.12 + beat * 0.12).lineBetween(target.x, target.y, cx, cy);
      const segments = 13;
      for (let i = 0; i < segments; i++) {
        if (i % 2) continue;
        const a = i / segments, b = Math.min(1, a + 0.055);
        g.lineStyle(3, pulse.guarded ? 0x78dcca : 0xff7468, 0.82).lineBetween(target.x + (cx - target.x) * a, target.y + (cy - target.y) * a, target.x + (cx - target.x) * b, target.y + (cy - target.y) * b);
      }
      g.fillStyle(pulse.guarded ? 0x72dcca : 0xff665e, 0.12 + beat * 0.1).fillCircle(target.x, target.y, 54 + beat * 9);
      g.lineStyle(3, pulse.guarded ? 0x80ecd9 : 0xff6d65, 0.85).strokeCircle(target.x, target.y, 42 + beat * 3);
    }

    // Player is a compact rail pod with shadow, turbine tail and lit cockpit.
    const p = pointAt(run.position, 0.91);
    const a = -Math.PI / 2 + run.position * Math.PI / 4;
    let fx = -Math.sin(a) * run.facing, fy = Math.cos(a) * 0.66 * run.facing;
    const len = Math.hypot(fx, fy) || 1; fx /= len; fy /= len;
    const nx = -fy, ny = fx;
    const body = (front, back, half) => [
      { x: p.x + fx * front + nx * half, y: p.y + fy * front + ny * half },
      { x: p.x + fx * front - nx * half, y: p.y + fy * front - ny * half },
      { x: p.x - fx * back - nx * half * 0.72, y: p.y - fy * back - ny * half * 0.72 },
      { x: p.x - fx * back + nx * half * 0.72, y: p.y - fy * back + ny * half * 0.72 },
    ];
    g.fillStyle(0x000000, 0.65).fillEllipse(p.x + 4, p.y + 11, 48, 25);
    g.fillStyle(0xf39b4e, 0.16 + beat * 0.1).fillCircle(p.x - fx * 18, p.y - fy * 18, 17 + beat * 4);
    g.fillStyle(0x1f3035, 1).fillPoints(body(22, 18, 15), true);
    g.lineStyle(2, 0xb5c1ae, 0.88).strokePoints(body(22, 18, 15), true);
    g.fillStyle(0xe18444, 1).fillPoints(body(12, 9, 10), true);
    g.fillStyle(0xafe7df, 0.95).fillPoints([
      { x: p.x + fx * 4 + nx * 7, y: p.y + fy * 4 + ny * 7 },
      { x: p.x + fx * 4 - nx * 7, y: p.y + fy * 4 - ny * 7 },
      { x: p.x - fx * 6 - nx * 6, y: p.y - fy * 6 - ny * 6 },
      { x: p.x - fx * 6 + nx * 6, y: p.y - fy * 6 + ny * 6 },
    ], true);
    g.fillStyle(0xffd291, 0.96).fillCircle(p.x + fx * 21, p.y + fy * 21, 3.8);
    g.fillStyle(0x081015, 1).fillCircle(p.x - fx * 16 + nx * 13, p.y - fy * 16 + ny * 13, 3.2);
    g.fillStyle(0x081015, 1).fillCircle(p.x - fx * 16 - nx * 13, p.y - fy * 16 - ny * 13, 3.2);

    if (run.flash > 0) {
      g.lineStyle(3, color, run.flash * 0.9).strokeCircle(500, 347, 115 + (0.7 - run.flash) * 45);
    }
  },
  update(_time, delta) {
    const dt = Math.min(delta, 100) / 1000;
    if (!paused && run.phase === "playing") tick(run, { move: direction() }, dt);
    this.draw();
    updateClock += dt;
    if (updateClock >= 0.08) {
      updateClock = 0;
      syncHud();
    }
  },
});

function pointAt(station, scale = 1) {
  const angle = -Math.PI / 2 + station * Math.PI / 4;
  return { x: 500 + Math.cos(angle) * 354 * scale, y: 347 + Math.sin(angle) * 222 * scale };
}
function direction() {
  return Number(keys.has("ArrowRight") || keys.has("KeyD")) - Number(keys.has("ArrowLeft") || keys.has("KeyA"));
}
function syncHud() {
  $("zone").textContent = ZONES[run.zone].title;
  $("objective").textContent = objective(run);
  $("score").textContent = String(run.score);
  $("charge").textContent = String(run.charge);
  $("parts").textContent = String(run.parts);
  $("guards").textContent = String(run.guards);
  $("coreReadout").textContent = `${Math.max(0, run.core)} / ${run.maxCore}`;
  $("coreBar").style.setProperty("--value", Math.max(0, run.core) / run.maxCore);
  $("event").textContent = run.event;
  $("interact").textContent = actionLabel(run);
  $("interact").disabled = run.phase !== "playing" || actionLabel(run) === "靠近接口";
  $("parry").disabled = run.phase !== "playing";
  $("guard").disabled = run.phase !== "playing" || run.guards <= 0 || !run.pulse;
  $("pause").disabled = !["playing", "paused"].includes(run.phase);
  $("pause").textContent = paused ? "继续" : "暂停";
  $("pulse").textContent = run.pulse ? `脉冲 ${Math.max(0, run.pulse.remaining).toFixed(1)}s · 节点 ${run.pulse.target}${run.pulse.guarded ? " · 护卫已部署" : ""}` : "弹反窗口：脉冲出现后最后 0.58 秒";
  $("startLayer").hidden = run.phase !== "ready";
  $("resultLayer").hidden = !["won", "lost"].includes(run.phase);
  $("resultTitle").textContent = run.phase === "won" ? "回路闭合" : "线路中断";
  $("resultText").textContent = run.event;
  if (run.event !== lastEvent) {
    if (/时机正好|弹回管线/.test(run.event)) sound("parry");
    else if (/接通|闭合|耦合器上线/.test(run.event)) sound("rune");
    else if (/冲击穿过|核心熄灭/.test(run.event)) sound("hurt");
    else if (/脉冲锁定/.test(run.event)) sound("lock");
    lastEvent = run.event;
  }
}
function action(fn, effect) {
  if (run.phase !== "playing") return;
  fn(run);
  if (effect) sound(effect);
  syncHud();
}
function reset() {
  keys.clear(); paused = false; run = createRun(); lastEvent = run.event; syncHud();
}

const game = new Phaser.Game({
  type: Phaser.CANVAS,
  parent: "world",
  width: 1000,
  height: 690,
  backgroundColor: "#0b1219",
  render: { antialias: true, pixelArt: false, roundPixels: false },
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: 1000, height: 690 },
  scene,
});
void game;

$("start").onclick = () => { startRun(run); syncHud(); sound("select"); };
$("reset").onclick = reset;
$("interact").onclick = () => action(interact, "select");
$("parry").onclick = () => action(parry, "slash");
$("guard").onclick = () => action(guard, "select");
$("pause").onclick = () => {
  if (run.phase !== "playing" && run.phase !== "paused") return;
  paused = !paused;
  run.phase = paused ? "paused" : "playing";
  syncHud();
};
$("startOver").onclick = () => { reset(); startRun(run); syncHud(); };

for (const button of document.querySelectorAll("[data-drive]")) {
  const stop = () => { keys.delete(button.dataset.drive); };
  button.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    button.setPointerCapture(e.pointerId);
    keys.add(button.dataset.drive);
  });
  button.addEventListener("pointerup", stop);
  button.addEventListener("pointercancel", stop);
  button.addEventListener("lostpointercapture", stop);
  button.addEventListener("contextmenu", (e) => e.preventDefault());
}
window.addEventListener("keydown", (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if (["ArrowLeft", "ArrowRight"].includes(event.code)) event.preventDefault();
  if (event.repeat) { if (["ArrowLeft", "ArrowRight", "KeyA", "KeyD"].includes(event.code)) keys.add(event.code); return; }
  if (["ArrowLeft", "ArrowRight", "KeyA", "KeyD"].includes(event.code)) keys.add(event.code);
  if (event.code === "KeyE" || event.code === "Enter") action(interact, "select");
  if (event.code === "Space") { event.preventDefault(); action(parry, "slash"); }
  if (event.code === "KeyQ") action(guard, "select");
  if (event.code === "KeyP") $("pause").click();
  if (event.code === "KeyR" && ["lost", "won"].includes(run.phase)) reset();
});
window.addEventListener("keyup", (event) => keys.delete(event.code));
window.addEventListener("blur", () => { keys.clear(); if (run.phase === "playing") $("pause").click(); });
document.addEventListener("visibilitychange", () => { keys.clear(); if (document.hidden && run.phase === "playing") $("pause").click(); });

syncHud();
