import { CENTER, OPERATORS, WORLD } from "./game.js";

const C = {
  dark: 0x11191d,
  plate: 0x172126,
  steel: 0x304045,
  steelLight: 0x5a6c6d,
  paper: 0xe8e3d5,
  cyan: 0x83d6d1,
  amber: 0xe6b66e,
  red: 0xf06b53,
  white: 0xf0ede3,
  black: 0x253035,
  muted: 0x8c9b9a,
};
const TAU = Math.PI * 2;

function pathPolygon(g, points, color, alpha = 1, stroke = null, width = 1) {
  g.fillStyle(color, alpha);
  g.beginPath();
  g.moveTo(points[0][0], points[0][1]);
  for (const [x, y] of points.slice(1)) g.lineTo(x, y);
  g.closePath();
  g.fillPath();
  if (stroke !== null) {
    g.lineStyle(width, stroke, Math.min(1, alpha + 0.2));
    g.strokePath();
  }
}

function regularPoints(x, y, radius, count, start = -Math.PI / 2) {
  return Array.from({ length: count }, (_, i) => {
    const a = start + (TAU * i) / count;
    return [x + Math.cos(a) * radius, y + Math.sin(a) * radius];
  });
}

function drawBackdrop(g, time) {
  g.fillGradientStyle(0x172126, 0x11191d, 0x11191d, 0x0e1519, 1);
  g.fillRect(0, 0, WORLD, WORLD);
  for (let i = 0; i < 13; i++) {
    const x = 34 + i * 54;
    g.lineStyle(1, i % 3 === 0 ? C.cyan : C.steel, i % 3 === 0 ? 0.075 : 0.1);
    g.lineBetween(x, 0, x - 120, WORLD);
  }
  for (let y = 30; y < WORLD; y += 48) {
    g.lineStyle(1, C.steel, 0.09);
    g.lineBetween(0, y, WORLD, y);
  }
  g.fillStyle(C.cyan, 0.14);
  for (let i = 0; i < 42; i++) {
    const x = (i * 137 + 29) % WORLD;
    const y = (i * 83 + 41) % WORLD;
    g.fillCircle(x, y, i % 7 === 0 ? 1.8 : 1);
  }

  g.lineStyle(1, C.steelLight, 0.26);
  g.strokeCircle(CENTER, CENTER, 318);
  g.lineStyle(1, C.steel, 0.55);
  g.strokeCircle(CENTER, CENTER, 287);
  g.lineStyle(10, 0x253136, 0.92);
  g.strokeCircle(CENTER, CENTER, 272);
  g.lineStyle(1, C.steelLight, 0.8);
  g.strokeCircle(CENTER, CENTER, 263);
  g.lineStyle(3, 0x202c30, 0.95);
  g.strokeCircle(CENTER, CENTER, 116);
  g.lineStyle(1, C.steelLight, 0.46);
  g.strokeCircle(CENTER, CENTER, 104);
  g.strokeCircle(CENTER, CENTER, 83);

  for (let lane = 0; lane < 6; lane++) {
    const a = -Math.PI / 2 + lane * Math.PI / 3;
    const inner = 126;
    const outer = 262;
    const cx = Math.cos(a);
    const cy = Math.sin(a);
    const warm = lane % 2 === 0;
    g.lineStyle(2, warm ? C.red : C.amber, warm ? 0.29 : 0.21);
    g.lineBetween(CENTER + cx * inner, CENTER + cy * inner, CENTER + cx * outer, CENTER + cy * outer);
    for (let t = 0; t < 4; t++) {
      const r = 157 + t * 29;
      const tx = CENTER + cx * r;
      const ty = CENTER + cy * r;
      g.lineStyle(t === 3 ? 2 : 1, warm ? C.red : C.cyan, 0.22 + (t === 3 ? 0.1 : 0));
      g.lineBetween(tx - Math.sin(a) * 7, ty + Math.cos(a) * 7, tx + Math.sin(a) * 7, ty - Math.cos(a) * 7);
    }
    const gateX = CENTER + cx * 294;
    const gateY = CENTER + cy * 294;
    g.fillStyle(warm ? C.red : C.cyan, 0.24 + (lane % 2) * 0.03);
    g.fillCircle(gateX, gateY, 5.5);
    g.lineStyle(1, warm ? C.red : C.cyan, 0.72);
    g.strokeCircle(gateX, gateY, 10);
  }

  for (let i = 0; i < 30; i++) {
    const angle = (i / 30) * TAU + time * 0.012;
    const radius = 286;
    const x = CENTER + Math.cos(angle) * radius;
    const y = CENTER + Math.sin(angle) * radius;
    const major = i % 5 === 0;
    const tangentX = -Math.sin(angle);
    const tangentY = Math.cos(angle);
    g.lineStyle(major ? 2 : 1, major ? C.amber : C.steelLight, major ? 0.72 : 0.45);
    g.lineBetween(x - tangentX * (major ? 7 : 3), y - tangentY * (major ? 7 : 3), x + tangentX * (major ? 7 : 3), y + tangentY * (major ? 7 : 3));
  }
  g.fillStyle(C.paper, 0.48);
  g.fillRect(38, 42, 34, 2);
  g.fillRect(WORLD - 72, WORLD - 44, 34, 2);
}

function drawCore(g, state, time) {
  const pulse = 1 + Math.sin(time * 0.003) * 0.025;
  g.fillStyle(C.amber, 0.045);
  g.fillCircle(CENTER, CENTER, 75 * pulse);
  g.fillStyle(0x10171a, 0.95);
  pathPolygon(g, regularPoints(CENTER, CENTER, 64, 8), 0x1b282c, 1, C.steelLight, 2);
  g.lineStyle(2, state.core > 1 ? C.amber : C.red, 0.88);
  g.strokeCircle(CENTER, CENTER, 52 * pulse);
  g.lineStyle(1, C.cyan, 0.5);
  g.strokeCircle(CENTER, CENTER, 38);
  pathPolygon(g, regularPoints(CENTER, CENTER, 30 * pulse, 6), 0x354244, 1, C.paper, 1.1);
  pathPolygon(g, regularPoints(CENTER, CENTER, 15, 4, Math.PI / 4), C.amber, 0.96, 0xffe4ad, 1);
  g.fillStyle(C.paper, 0.88);
  g.fillCircle(CENTER, CENTER, 4);
  for (let i = 0; i < state.maxCore; i++) {
    const angle = -Math.PI / 2 + (TAU * i) / state.maxCore;
    g.fillStyle(i < state.core ? C.amber : C.steel, i < state.core ? 0.96 : 0.48);
    g.fillCircle(CENTER + Math.cos(angle) * 72, CENTER + Math.sin(angle) * 72, 3.3);
  }
}

function drawEnemy(g, enemy, time) {
  const cold = enemy.phase === "white";
  const hitColor = cold ? C.white : C.cyan;
  const edgeColor = cold ? C.amber : C.cyan;
  const x = enemy.x;
  const y = enemy.y;
  const breathe = 1 + Math.sin(time * 0.004 + enemy.lane) * 0.045;
  const radius = enemy.radius * breathe;
  const targetX = enemy.kind === "breaker" ? CENTER : x + (enemy.x < CENTER ? 32 : -32);
  const targetY = enemy.kind === "breaker" ? CENTER : y + (enemy.y < CENTER ? 28 : -28);
  g.lineStyle(enemy.kind === "breaker" ? 1.5 : 1, enemy.kind === "breaker" ? C.red : C.amber, 0.3);
  g.lineBetween(x, y, targetX, targetY);
  g.fillStyle(enemy.kind === "breaker" ? C.red : C.amber, 0.1);
  g.fillCircle(x, y, radius * 1.85);
  g.lineStyle(enemy.kind === "breaker" ? 3 : 2, edgeColor, enemy.stun > 0 ? 0.35 : 0.9);
  g.strokeCircle(x, y, radius * 1.42);
  const points = enemy.kind === "breaker"
    ? regularPoints(x, y, radius, 6, Math.PI / 6)
    : regularPoints(x, y, radius, 4, Math.PI / 4);
  pathPolygon(g, points, cold ? 0xdedbcf : 0x202a2e, 1, hitColor, 1.5);
  pathPolygon(g, regularPoints(x, y, radius * 0.42, 3), cold ? 0x384448 : C.cyan, 1, cold ? C.paper : C.cyan, 0.7);
  const barWidth = radius * 2.3;
  g.fillStyle(0x10171a, 0.94);
  g.fillRoundedRect(x - barWidth / 2, y + radius + 6, barWidth, 3.5, 2);
  g.fillStyle(enemy.hp > 1 ? C.amber : C.red, 0.95);
  g.fillRoundedRect(x - barWidth / 2, y + radius + 6, barWidth * enemy.hp / 2, 3.5, 2);
  g.fillStyle(edgeColor, 0.85);
  g.fillCircle(x, y - radius - 9, 2.6);
}

function partyPositions(state, angle, time) {
  const positions = [{ x: state.player.x, y: state.player.y, active: true, operator: state.operator }];
  for (let i = 1; i <= 2; i++) {
    const a = angle + (i === 1 ? 2.45 : -2.45) + Math.sin(time * 0.002 + i) * 0.08;
    positions.push({
      x: state.player.x + Math.cos(a) * 43,
      y: state.player.y + Math.sin(a) * 43,
      active: false,
      operator: (state.operator + i) % OPERATORS.length,
    });
  }
  return positions;
}

function drawParty(g, state, angle, time) {
  const crew = partyPositions(state, angle, time);
  const shades = [C.amber, C.cyan, C.paper];
  for (const member of crew.slice(1)) {
    const color = shades[member.operator];
    g.lineStyle(1.2, color, 0.3);
    g.lineBetween(state.player.x, state.player.y, member.x, member.y);
    g.fillStyle(color, 0.13);
    g.fillCircle(member.x, member.y, 18);
    pathPolygon(g, regularPoints(member.x, member.y, 10.5, member.operator === 0 ? 3 : member.operator === 1 ? 4 : 6), 0x19262a, 1, color, 1.5);
    g.fillStyle(color, 0.92);
    g.fillCircle(member.x, member.y, 2.4);
  }
  const color = shades[state.operator];
  if (state.player.invulnerable > 0 && Math.floor(time / 70) % 2) return;
  g.fillStyle(color, 0.1);
  g.fillCircle(state.player.x, state.player.y, 28);
  g.lineStyle(2.4, color, 0.96);
  g.strokeCircle(state.player.x, state.player.y, 20);
  pathPolygon(g, regularPoints(state.player.x, state.player.y, 13, state.operator === 0 ? 3 : state.operator === 1 ? 4 : 6, angle), 0x1d292c, 1, C.paper, 1.3);
  const tipX = state.player.x + Math.cos(angle) * 25;
  const tipY = state.player.y + Math.sin(angle) * 25;
  g.lineStyle(3, C.paper, 0.9);
  g.lineBetween(state.player.x + Math.cos(angle) * 8, state.player.y + Math.sin(angle) * 8, tipX, tipY);
  g.fillStyle(C.paper, 0.98);
  g.fillCircle(tipX, tipY, 2.4);
}

function drawAim(g, state, angle) {
  if (state.phase !== "play") return;
  const operator = state.operator;
  const reach = (operator === 1 ? 304 : operator === 0 ? 136 : 120) + state.rangeBonus;
  g.lineStyle(1, C.paper, 0.28);
  g.lineBetween(state.player.x, state.player.y, state.player.x + Math.cos(angle) * reach, state.player.y + Math.sin(angle) * reach);
  if (operator === 0) {
    g.lineStyle(1, C.amber, 0.18);
    g.beginPath();
    g.moveTo(state.player.x, state.player.y);
    g.arc(state.player.x, state.player.y, reach, angle - 0.94, angle + 0.94, false);
    g.closePath();
    g.strokePath();
  } else if (operator === 2) {
    g.lineStyle(1, C.cyan, 0.22);
    g.strokeCircle(state.player.x, state.player.y, reach * 0.72);
  }
}

function drawEffects(g, state) {
  for (const effect of state.effects) {
    const alpha = Math.max(0, effect.life / 0.32);
    const color = effect.type === "slash" ? C.amber : effect.type === "pulse" ? C.cyan : C.red;
    if (effect.type === "slash") {
      const radius = 104 + state.rangeBonus;
      const a = effect.angle;
      g.lineStyle(7, color, alpha * 0.72);
      g.beginPath();
      g.arc(effect.x, effect.y, radius, a - 0.88, a + 0.88, false);
      g.strokePath();
      g.lineStyle(1.5, C.paper, alpha * 0.84);
      g.beginPath();
      g.arc(effect.x, effect.y, radius + 9, a - 0.82, a + 0.82, false);
      g.strokePath();
    } else if (effect.type === "lance") {
      g.lineStyle(8, C.cyan, alpha * 0.5);
      g.lineBetween(effect.x, effect.y, effect.x + Math.cos(effect.angle) * 288, effect.y + Math.sin(effect.angle) * 288);
      g.lineStyle(2, C.paper, alpha * 0.88);
      g.lineBetween(effect.x, effect.y, effect.x + Math.cos(effect.angle) * 288, effect.y + Math.sin(effect.angle) * 288);
    } else if (effect.type === "pulse") {
      const radius = 180 * (1 - alpha * 0.22);
      g.lineStyle(5, color, alpha * 0.64);
      g.strokeCircle(effect.x, effect.y, radius);
      g.lineStyle(1.5, C.paper, alpha * 0.75);
      g.strokeCircle(effect.x, effect.y, radius - 8);
    } else {
      g.fillStyle(color, alpha * 0.22);
      g.fillCircle(effect.x, effect.y, 54 * (1 + (1 - alpha) * 0.6));
      g.lineStyle(3, color, alpha * 0.9);
      g.strokeCircle(effect.x, effect.y, 44 * (1 + (1 - alpha) * 0.5));
    }
  }
}

function makeScene(Phaser) {
  return class RingbladeScene extends Phaser.Scene {
    constructor() { super("ringblade"); this.state = null; this.angle = -Math.PI / 2; this.clock = 0; }
    create() {
      this.graphics = this.add.graphics();
      this.scale.on("resize", () => this.draw());
      this.draw();
    }
    update(time, delta) {
      this.clock = time;
      if (this.state) this.draw();
    }
    updateState(state, angle) {
      this.state = state;
      if (Number.isFinite(angle)) this.angle = angle;
    }
    draw() {
      const g = this.graphics;
      if (!g) return;
      g.clear();
      const scale = Math.min(this.scale.width, this.scale.height) / WORLD;
      g.setPosition((this.scale.width - WORLD * scale) / 2, (this.scale.height - WORLD * scale) / 2);
      g.setScale(scale);
      drawBackdrop(g, this.clock);
      if (!this.state) return;
      drawCore(g, this.state, this.clock);
      for (const enemy of this.state.enemies) drawEnemy(g, enemy, this.clock);
      drawAim(g, this.state, this.angle);
      drawEffects(g, this.state);
      drawParty(g, this.state, this.angle, this.clock);
    }
  };
}

export function createArenaView(parent, onReady = () => {}) {
  const Phaser = window.Phaser;
  if (!Phaser) throw new Error("Phaser 3 did not load");
  const scene = makeScene(Phaser);
  const game = new Phaser.Game({
    type: Phaser.CANVAS,
    parent,
    backgroundColor: "#11191d",
    scale: { mode: Phaser.Scale.RESIZE, width: WORLD, height: WORLD },
    render: { antialias: true, pixelArt: false, roundPixels: true },
    scene,
  });
  game.events.once("ready", () => onReady());
  return {
    update(state, angle) {
      const active = game.scene.getScene("ringblade");
      if (active?.sys?.isActive()) active.updateState(state, angle);
    },
  };
}
