import { beatLength, chapters, height, maxWaves, width } from "./game.js";

const centerX = width / 2;
const centerY = height / 2;
const ringRadius = 158;
const TAU = Math.PI * 2;
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const colors = {
  ink: 0x080b13,
  floor: 0x101722,
  line: 0x697688,
  pale: 0xe9e0c7,
  gold: 0xe7b968,
  blue: 0x77dbe0,
  red: 0xe06b6d,
  violet: 0xa68be9,
};

function polygon(count, radius, offset = -Math.PI / 2) {
  return Array.from({ length: count }, (_, i) => {
    const angle = offset + (i * TAU) / count;
    return { x: centerX + Math.cos(angle) * radius, y: centerY + Math.sin(angle) * radius };
  });
}

function fillPolygon(g, points, color, alpha = 1) {
  g.fillStyle(color, alpha);
  g.fillPoints(points, true);
}

function strokePolygon(g, points, color, alpha = 1, lineWidth = 1) {
  g.lineStyle(lineWidth, color, alpha);
  g.strokePoints(points, true);
}

function path(g, points, color, alpha = 1, lineWidth = 1) {
  if (points.length < 2) return;
  g.lineStyle(lineWidth, color, alpha);
  g.beginPath();
  g.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) g.lineTo(points[i].x, points[i].y);
  g.strokePath();
}

function nodeAt(i, radius = ringRadius) {
  const angle = -Math.PI / 2 + (i * TAU) / 8;
  return { x: centerX + Math.cos(angle) * radius, y: centerY + Math.sin(angle) * radius };
}

function drawBackground(g, run, time) {
  g.fillStyle(colors.ink, 1).fillRect(0, 0, width, height);
  const chapter = Math.ceil(run.wave / 2);
  const haze = [0x90664e, 0x40798a, 0x635684][chapter - 1] || 0x90664e;
  g.fillStyle(haze, 0.09).fillEllipse(centerX, centerY, 750, 430);
  g.lineStyle(1, 0x8792a1, 0.07);
  for (let x = 26; x < width; x += 36) g.lineBetween(x, 0, x, height);
  for (let y = 22; y < height; y += 36) g.lineBetween(0, y, width, y);

  const outer = polygon(12, 264);
  fillPolygon(g, outer, colors.floor, 0.92);
  strokePolygon(g, outer, 0xc5ad83, 0.48, 1.6);
  strokePolygon(g, polygon(12, 252), 0x8995aa, 0.28, 1);
  strokePolygon(g, polygon(8, 212, -Math.PI / 2 + Math.PI / 8), 0x909eb1, 0.12, 1);

  for (let i = 0; i < 8; i++) {
    const n = nodeAt(i);
    const outerNode = nodeAt(i, 242);
    const gatePoint = nodeAt(i, 226);
    g.lineStyle(i % 2 ? 1 : 1.5, i % 2 ? 0x657184 : 0xb69b70, i % 2 ? 0.17 : 0.28);
    g.lineBetween(centerX, centerY, outerNode.x, outerNode.y);
    g.lineStyle(1, 0x758096, 0.28).lineBetween(gatePoint.x, gatePoint.y, n.x, n.y);
    g.fillStyle(0xc8ad79, 0.18).fillCircle(gatePoint.x, gatePoint.y, 5);
  }
  for (let ring = 70; ring <= 205; ring += 34) {
    g.lineStyle(1, ring === 138 ? 0xd9c59b : 0x8290a6, ring === 138 ? 0.24 : 0.14);
    g.strokeEllipse(centerX, centerY, ring * 2, ring * 1.54);
  }
  g.lineStyle(1, colors.gold, 0.17).strokeEllipse(centerX, centerY, 374, 286);
  g.lineStyle(1, colors.blue, 0.1).strokeEllipse(centerX, centerY, 334, 254);

  // Fine compass marks make the ward diagram readable without obscuring units.
  for (let i = 0; i < 32; i++) {
    const angle = -Math.PI / 2 + (i * TAU) / 32;
    const r1 = i % 4 === 0 ? 234 : 240;
    const r2 = 247;
    const x1 = centerX + Math.cos(angle) * r1;
    const y1 = centerY + Math.sin(angle) * r1 * 0.77;
    const x2 = centerX + Math.cos(angle) * r2;
    const y2 = centerY + Math.sin(angle) * r2 * 0.77;
    g.lineStyle(i % 4 === 0 ? 1.4 : 0.7, colors.pale, i % 4 === 0 ? 0.34 : 0.18).lineBetween(x1, y1, x2, y2);
  }

  if (!reduced) {
    const drift = time * 0.001;
    for (let i = 0; i < 28; i++) {
      const phase = i * 2.399 + drift * (0.2 + (i % 3) * 0.12);
      const radius = 32 + ((i * 47) % 230);
      const x = centerX + Math.cos(phase) * radius;
      const y = centerY + Math.sin(phase) * radius * 0.74;
      g.fillStyle(i % 4 === 0 ? colors.gold : colors.blue, 0.11 + ((i + Math.floor(time / 900)) % 4) * 0.035).fillCircle(x, y, i % 6 === 0 ? 1.8 : 1);
    }
  }
}

function drawCore(g, run, time) {
  const { shield } = run.core;
  const pulse = reduced ? 0 : Math.sin(time * 0.003) * 3;
  g.fillStyle(0x05070c, 0.74).fillEllipse(centerX, centerY + 6, 126, 70);
  g.lineStyle(2.5, colors.gold, 0.3 + shield * 0.1).strokeEllipse(centerX, centerY, 112 + pulse, 87 + pulse * 0.6);
  g.lineStyle(1.1, colors.blue, 0.25).strokeEllipse(centerX, centerY, 94 - pulse * 0.4, 70 - pulse * 0.3);
  g.lineStyle(2, 0x9a8194, 0.56).strokePoints(polygon(8, 48 + pulse * 0.5), true);
  const gem = [
    { x: centerX, y: centerY - 31 - pulse },
    { x: centerX + 24, y: centerY - 9 },
    { x: centerX + 17, y: centerY + 26 },
    { x: centerX, y: centerY + 35 + pulse },
    { x: centerX - 18, y: centerY + 24 },
    { x: centerX - 25, y: centerY - 10 },
  ];
  fillPolygon(g, gem, 0x18323a, 0.96);
  strokePolygon(g, gem, colors.blue, 0.9, 1.7);
  fillPolygon(g, [{ x: centerX, y: centerY - 24 }, { x: centerX + 13, y: centerY - 6 }, { x: centerX, y: centerY + 2 }], 0xf4db9c, 0.86);
  fillPolygon(g, [{ x: centerX, y: centerY - 24 }, { x: centerX - 13, y: centerY - 6 }, { x: centerX, y: centerY + 2 }], 0x90d7d5, 0.64);
  fillPolygon(g, [{ x: centerX, y: centerY + 2 }, { x: centerX + 13, y: centerY - 6 }, { x: centerX + 15, y: centerY + 18 }], 0xe39f66, 0.56);
  fillPolygon(g, [{ x: centerX, y: centerY + 2 }, { x: centerX - 13, y: centerY - 6 }, { x: centerX - 16, y: centerY + 16 }], 0x597e93, 0.62);
  for (let i = 0; i < 3; i++) {
    const active = i < shield;
    g.lineStyle(active ? 2.4 : 1, active ? colors.blue : 0x556171, active ? 0.8 : 0.34);
    const a = (-0.78 + i * 0.42) * Math.PI;
    const b = (-0.22 + i * 0.42) * Math.PI;
    g.beginPath();
    g.arc(centerX, centerY, 58, a, b, false);
    g.strokePath();
  }
  g.lineStyle(1, colors.gold, 0.42).strokeCircle(centerX, centerY, 8);
  g.fillStyle(colors.gold, 0.9).fillCircle(centerX, centerY, 2.6);
}

function drawNode(g, node, index, run) {
  const p = nodeAt(index);
  const active = index === run.partner.node;
  g.fillStyle(active ? 0x54bfcb : 0x131923, active ? 0.18 : 0.76).fillCircle(p.x, p.y, active ? 20 : 13);
  g.lineStyle(active ? 2 : 1, active ? colors.blue : 0x8a95a3, active ? 0.92 : 0.38).strokeCircle(p.x, p.y, active ? 15 : 8);
  if (active) {
    g.lineStyle(1, colors.gold, 0.65).strokeCircle(p.x, p.y, 21);
    const diamond = [
      { x: p.x, y: p.y - 5 }, { x: p.x + 5, y: p.y },
      { x: p.x, y: p.y + 5 }, { x: p.x - 5, y: p.y },
    ];
    fillPolygon(g, diamond, 0xcaf4ea, 0.92);
  } else {
    g.fillStyle(0x9ba5b3, 0.6).fillCircle(p.x, p.y, 2.2);
  }
}

function drawTether(g, run, time) {
  const a = run.player;
  const b = run.partner;
  const active = Math.hypot(a.x - b.x, a.y - b.y) <= (run.build.includes("reach") ? 360 : 306);
  const color = active ? 0x77e4db : 0xa56967;
  const alpha = active ? 0.32 : 0.18;
  g.lineStyle(12, color, alpha * 0.22).lineBetween(a.x, a.y, b.x, b.y);
  g.lineStyle(2, color, alpha + (run.lastPulse?.quality === "perfect" && time - run.lastPulse.time < 0.18 ? 0.65 : 0)).lineBetween(a.x, a.y, b.x, b.y);
  if (active) {
    const length = Math.hypot(a.x - b.x, a.y - b.y) || 1;
    const nx = (b.x - a.x) / length;
    const ny = (b.y - a.y) / length;
    for (let t = 0.16; t < 0.98; t += 0.14) {
      const travel = ((time / 1450 + t) % 1 + 1) % 1;
      const x = a.x + (b.x - a.x) * travel;
      const y = a.y + (b.y - a.y) * travel;
      g.fillStyle(colors.pale, 0.65).fillCircle(x + nx * 0.2, y + ny * 0.2, 1.6);
    }
  }
}

function drawWarden(g, actor, kind, time, invulnerable = false) {
  const wave = reduced ? 0 : Math.sin(time * 0.007 + (kind === "partner" ? 2.1 : 0)) * 2;
  const x = actor.x;
  const y = actor.y + wave;
  const player = kind === "player";
  const color = player ? 0xe4be81 : 0x76d5d2;
  g.fillStyle(0x000000, 0.43).fillEllipse(x, y + 14, 39, 15);
  if (invulnerable && Math.floor(time / 75) % 2) return;
  // Cloak and split mantle use separate facets to keep direction readable.
  const cloak = [
    { x: x, y: y - 15 }, { x: x + 15, y: y - 5 }, { x: x + 17, y: y + 12 },
    { x: x + 8, y: y + 18 }, { x: x - 9, y: y + 16 }, { x: x - 17, y: y + 8 }, { x: x - 13, y: y - 7 },
  ];
  fillPolygon(g, cloak, player ? 0x28313b : 0x1c373b, 0.98);
  strokePolygon(g, cloak, color, 0.92, 1.5);
  const mantle = player
    ? [{ x, y: y - 10 }, { x: x + 10, y: y - 2 }, { x: x + 4, y: y + 13 }, { x: x - 3, y: y + 7 }]
    : [{ x, y: y - 11 }, { x: x - 9, y: y - 2 }, { x: x - 2, y: y + 13 }, { x: x + 4, y: y + 7 }];
  fillPolygon(g, mantle, player ? 0x97704d : 0x4e8f8a, 0.92);
  g.lineStyle(1.3, color, 0.88).strokeCircle(x, y - 10, 7.5);
  g.fillStyle(player ? 0xf0d9ad : 0xa6f0e4, 0.95).fillCircle(x, y - 10, 3.2);
  const faceX = x + Math.cos(actor.facing ?? -Math.PI / 2) * 3;
  const faceY = y - 10 + Math.sin(actor.facing ?? -Math.PI / 2) * 2;
  g.fillStyle(colors.ink, 0.92).fillCircle(faceX + 2.6, faceY, 1.3);
  if (player) {
    const staffX = x + Math.cos(actor.facing) * 20;
    const staffY = y - 3 + Math.sin(actor.facing) * 20;
    g.lineStyle(2, 0xd4c5a0, 0.85).lineBetween(x + 5, y, staffX, staffY);
    g.fillStyle(colors.gold, 0.96).fillCircle(staffX, staffY, 3.2);
  }
}

function drawEnemy(g, enemy, time) {
  const { x, y, radius } = enemy;
  if (enemy.type === "shard") {
    g.fillStyle(0x000000, 0.35).fillEllipse(x, y + 12, radius * 2.5, radius * 0.95);
    const points = [0, 1, 2, 3, 4].map((i) => {
      const a = enemy.angle + i * (TAU / 5);
      const r = i === 0 ? radius * 1.32 : radius * (i % 2 ? 0.72 : 1.1);
      return { x: x + Math.cos(a) * r, y: y + Math.sin(a) * r };
    });
    fillPolygon(g, points, enemy.flash ? 0xf8e2ba : 0x51353d, 0.96);
    strokePolygon(g, points, enemy.flash ? 0xffffff : 0xd47977, 0.9, 1.35);
    g.fillStyle(0xf4b7a1, 0.9).fillCircle(x + Math.cos(enemy.angle) * 2, y + Math.sin(enemy.angle) * 2, 2.7);
  } else if (enemy.type === "veil") {
    const phase = reduced ? 0 : Math.sin(time * 0.006 + x) * 5;
    const pts = [
      { x, y: y - radius * 1.4 - phase }, { x: x + radius * 1.1, y },
      { x, y: y + radius * 1.2 + phase }, { x: x - radius * 1.1, y },
    ];
    fillPolygon(g, pts, enemy.flash ? 0xffffff : 0x293847, 0.9);
    strokePolygon(g, pts, 0x80c9d4, 0.82, 1.3);
    g.lineStyle(1, 0x9edbe1, 0.68).strokeEllipse(x, y, radius * 1.35, radius * 0.8);
    g.fillStyle(0xb9f2e7, 0.95).fillCircle(x, y, 3.4);
  } else if (enemy.type === "brute") {
    const pts = Array.from({ length: 6 }, (_, i) => {
      const a = -Math.PI / 2 + (i * TAU) / 6;
      return { x: x + Math.cos(a) * radius, y: y + Math.sin(a) * radius * 0.94 };
    });
    fillPolygon(g, pts, enemy.flash ? 0xf7e0cf : 0x31313a, 1);
    strokePolygon(g, pts, 0xc18464, 0.95, 2);
    g.lineStyle(1, 0xdea584, 0.56).strokeCircle(x, y, radius * 0.6);
    g.fillStyle(0xe8a879, 0.9).fillCircle(x, y, 4);
  } else {
    const spin = reduced ? 0 : time * 0.00045;
    g.fillStyle(0x03050a, 0.62).fillCircle(x, y, radius * 1.55);
    g.lineStyle(2.5, colors.violet, 0.8).strokeCircle(x, y, radius * 1.08);
    g.lineStyle(1.2, colors.gold, 0.65).strokeCircle(x, y, radius * 0.73);
    const pts = Array.from({ length: 8 }, (_, i) => {
      const a = spin + (i * TAU) / 8;
      return { x: x + Math.cos(a) * radius, y: y + Math.sin(a) * radius };
    });
    fillPolygon(g, pts, enemy.flash ? 0xffffff : 0x25243a, 1);
    strokePolygon(g, pts, 0xb0a2df, 0.96, 1.8);
    g.lineStyle(1, 0xa2d3d1, 0.65).lineBetween(x - radius * 0.5, y, x + radius * 0.5, y);
    g.lineStyle(1, 0xa2d3d1, 0.65).lineBetween(x, y - radius * 0.5, x, y + radius * 0.5);
    g.fillStyle(0xe5d29a, 0.95).fillCircle(x, y, 4);
    for (let i = 0; i < enemy.shell; i++) {
      const a = spin - Math.PI / 2 + (i * TAU) / 3;
      const bx = x + Math.cos(a) * radius * 1.57;
      const by = y + Math.sin(a) * radius * 1.57;
      g.fillStyle(colors.gold, 0.92).fillPoints([
        { x: bx, y: by - 5 }, { x: bx + 4, y: by }, { x: bx, y: by + 5 }, { x: bx - 4, y: by },
      ], true);
    }
  }
  if (enemy.max > 1) {
    const barW = enemy.type === "nullstar" ? 52 : 30;
    g.fillStyle(0x090b10, 0.84).fillRoundedRect(x - barW / 2, y - radius - 12, barW, 4, 2);
    g.fillStyle(enemy.type === "nullstar" ? 0xb6a0eb : 0xe0a276, 0.92).fillRoundedRect(x - barW / 2, y - radius - 12, Math.max(0, barW * enemy.hp / enemy.max), 4, 2);
  }
}

function drawBeat(g, run, time) {
  const phase = run.elapsed % beatLength;
  const ratio = phase / beatLength;
  const radius = 44 + ratio * 22;
  const quality = run.lastPulse && time - run.lastPulse.time < 0.24 ? run.lastPulse.quality : "";
  const color = quality === "perfect" ? colors.gold : quality === "good" ? colors.blue : 0x9e91ab;
  g.lineStyle(2, color, 0.2 + (1 - ratio) * 0.5).strokeCircle(centerX, centerY, radius);
  g.lineStyle(1, colors.pale, 0.16).strokeCircle(centerX, centerY, 37);
  for (let i = 0; i < 8; i++) {
    const angle = -Math.PI / 2 + i * TAU / 8;
    const major = i % 2 === 0;
    const r = major ? 82 : 78;
    const x = centerX + Math.cos(angle) * r;
    const y = centerY + Math.sin(angle) * r * 0.78;
    g.fillStyle(major ? colors.gold : 0x8d99ad, major ? 0.66 : 0.38).fillCircle(x, y, major ? 2 : 1.2);
  }
}

function drawEffects(g, run) {
  const fxColors = { perfect: colors.gold, good: colors.blue, early: colors.red, late: colors.red, shell: colors.violet, shatter: colors.gold, gold: colors.gold, blue: colors.blue, ember: colors.red, breach: colors.red };
  for (const fx of run.effects) {
    const progress = fx.age / fx.life;
    const radius = fx.size * (0.3 + progress * 0.9);
    g.lineStyle(fx.kind === "perfect" ? 3 : 1.6, fxColors[fx.kind] || colors.pale, (1 - progress) * 0.76);
    g.strokeCircle(fx.x, fx.y, radius);
    if (fx.kind === "perfect" || fx.kind === "good") {
      for (let i = 0; i < 8; i++) {
        const a = -Math.PI / 2 + i * TAU / 8 + progress * 0.18;
        const r = radius * 0.8;
        g.fillStyle(fxColors[fx.kind], (1 - progress) * 0.8).fillCircle(fx.x + Math.cos(a) * r, fx.y + Math.sin(a) * r, 2.4 * (1 - progress * 0.55));
      }
    }
  }
}

function drawHud(g, run) {
  const embers = run.embers;
  for (let i = 0; i < 3; i++) {
    const x = 35 + i * 21;
    const y = 32;
    g.lineStyle(1.2, i < embers ? colors.gold : 0x5a606b, i < embers ? 0.8 : 0.38);
    g.strokeCircle(x, y, 7);
    if (i < embers) g.fillStyle(colors.gold, 0.78).fillPoints([
      { x, y: y - 5 }, { x: x + 3, y }, { x, y: y + 5 }, { x: x - 3, y },
    ], true);
  }
  const dissonance = run.discord;
  for (let i = 0; i < 3; i++) {
    g.lineStyle(1, i < dissonance ? colors.red : 0x6d7380, 0.55);
    g.strokeRect(width - 87 + i * 18, 27, 11, 10);
    if (i < dissonance) g.fillStyle(colors.red, 0.75).fillRect(width - 86 + i * 18, 28, 9, 8);
  }
  const chapter = Math.min(chapters.length, Math.ceil(run.wave / 2));
  g.lineStyle(1, 0xd5c59f, 0.5).strokeRect(23, height - 38, width - 46, 12);
  g.fillStyle(0x94d7d0, 0.5).fillRect(25, height - 36, (width - 50) * ((run.wave - 1) / maxWaves + Math.min(0.98, run.waveElapsed / 12 / maxWaves)), 8);
  if (run.wave === 6 && run.enemies.some((e) => e.type === "nullstar")) {
    const boss = run.enemies.find((e) => e.type === "nullstar");
    g.lineStyle(1, colors.violet, 0.82).strokeRoundedRect(centerX - 138, 27, 276, 8, 3);
    g.fillStyle(0xb19be8, 0.9).fillRoundedRect(centerX - 136, 29, 272 * Math.max(0, boss.hp / boss.max), 4, 2);
  }
  // These small labels remain in the canvas fallback when the surrounding HUD is hidden.
  const chapterMark = ["I", "II", "III"][chapter - 1];
  g.lineStyle(1, colors.gold, 0.55).strokeCircle(width - 41, height - 47, 18);
  g.lineStyle(1, 0xaab3c3, 0.65).lineBetween(width - 50, height - 47, width - 32, height - 47);
  g.lineStyle(1, 0xaab3c3, 0.65).lineBetween(width - 41, height - 56, width - 41, height - 38);
  g.fillStyle(colors.pale, 0.8).fillCircle(width - 41, height - 47, 2.2);
  // No font is baked into the game canvas; chapter and wave names live in semantic HTML.
  void chapterMark;
}

class StarwardScene extends Phaser.Scene {
  constructor(host) {
    super("Starward");
    this.host = host;
    this.draw = null;
  }
  create() {
    this.draw = this.add.graphics();
    this.events.once("shutdown", () => this.draw?.destroy());
    this.host.ready();
  }
  update(time, delta) {
    const { run } = this.host.advance(delta);
    const g = this.draw;
    g.clear();
    drawBackground(g, run, time);
    drawBeat(g, run, time);
    for (let i = 0; i < 8; i++) drawNode(g, null, i, run);
    drawTether(g, run, time);
    drawCore(g, run, time);
    for (const enemy of run.enemies) drawEnemy(g, enemy, time);
    drawWarden(g, run.partner, "partner", time);
    drawWarden(g, run.player, "player", time, run.player.invulnerable > 0);
    drawEffects(g, run);
    drawHud(g, run);
    this.host.rendered(run);
  }
}

export function boot(parent, host) {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width,
    height,
    backgroundColor: "#080b13",
    transparent: false,
    antialias: true,
    powerPreference: "high-performance",
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width, height },
    scene: [new StarwardScene(host)],
    render: { pixelArt: false, antialias: true, roundPixels: false },
  });
  return game;
}
