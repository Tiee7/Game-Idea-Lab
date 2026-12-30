import { core, groupCells, height, map, width } from "./game.js";

const CW = 760, CH = 588, CELL = 64, OX = 92, OY = 56;
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const center = (p) => ({ x: OX + p.x * CELL + CELL / 2, y: OY + p.y * CELL + CELL / 2 });
const line = (g, a, b, w, color, alpha = 1) => g.lineStyle(w, color, alpha).lineBetween(a.x, a.y, b.x, b.y);
const circle = (g, p, r, w, color, alpha = 1) => g.lineStyle(w, color, alpha).strokeCircle(p.x, p.y, r);

function roundRect(g, x, y, w, h, r, fill, stroke = null, sw = 1, alpha = 1) {
  g.fillStyle(fill, alpha).fillRoundedRect(x, y, w, h, r);
  if (stroke !== null) g.lineStyle(sw, stroke, alpha).strokeRoundedRect(x, y, w, h, r);
}

function drawWall(g, x, y) {
  const px = OX + x * CELL, py = OY + y * CELL;
  roundRect(g, px + 4, py + 4, CELL - 8, CELL - 8, 7, 0x202e33, 0x536368, 1.2);
  roundRect(g, px + 9, py + 10, CELL - 18, CELL - 20, 4, 0x131d22, 0x2d4147, 1);
  for (const dx of [13, CELL - 14]) for (const dy of [13, CELL - 14]) {
    g.fillStyle(0x8a9690, 0.6).fillCircle(px + dx, py + dy, 1.6);
  }
  g.lineStyle(1, 0x6c7a7b, 0.35).lineBetween(px + 17, py + 19, px + CELL - 18, py + CELL - 18);
  g.lineStyle(1, 0x6c7a7b, 0.25).lineBetween(px + CELL - 18, py + 19, px + 17, py + CELL - 18);
}

function padColor(kind) {
  return kind === "ammo" ? 0xdfad58 : kind === "arc" ? 0x75c9c2 : 0x91a9da;
}

class BuslineScene extends Phaser.Scene {
  constructor(hooks) { super("busline"); this.hooks = hooks; this.clock = 0; this.fx = []; this.eventCount = 0; this.waveDrawn = -1; }

  create() {
    this.static = this.add.graphics();
    this.dynamic = this.add.graphics();
    this.drawWave(0);
    this.input.on("pointermove", (pointer) => {
      if (!pointer.isDown && pointer.wasTouch) return;
      const state = this.hooks.state();
      if (state.phase !== "live") return;
      const p = state.players[state.active];
      const cell = this.toCell(pointer.worldX, pointer.worldY);
      if (!p || !cell || (cell.x === p.x && cell.y === p.y)) return;
      const dx = cell.x - p.x, dy = cell.y - p.y;
      const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
      this.hooks.aim(state.active, dir);
    });
    this.input.on("pointerdown", (pointer) => {
      const cell = this.toCell(pointer.worldX, pointer.worldY);
      if (!cell) return;
      const state = this.hooks.state();
      if (state.phase !== "live") return;
      const p = state.players[state.active];
      if (!p) return;
      const dx = cell.x - p.x, dy = cell.y - p.y;
      if (Math.abs(dx) + Math.abs(dy) === 1) {
        this.hooks.command({ type: "move", dir: dx > 0 ? "right" : dx < 0 ? "left" : dy > 0 ? "down" : "up" });
      } else {
        const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
        this.hooks.aim(state.active, dir);
        this.hooks.command({ type: "fire", dir });
      }
    });
    this.hooks.ready(this);
  }

  toCell(x, y) {
    const cx = Math.floor((x - OX) / CELL), cy = Math.floor((y - OY) / CELL);
    return cx >= 0 && cx < width && cy >= 0 && cy < height ? { x: cx, y: cy } : null;
  }

  drawWave(index) {
    if (this.waveDrawn === index) return;
    this.waveDrawn = index;
    for (const label of this.padLabels || []) label.destroy();
    this.padLabels = [];
    const s = this.hooks.state();
    const level = map({ ...s, wave: index });
    const g = this.static.clear();
    g.fillStyle(0x0c151b).fillRect(0, 0, CW, CH);
    // Fine blueprint fields and low industrial lamp pools.
    g.fillStyle(0x102027, 0.68).fillEllipse(350, 290, 700, 510);
    for (let x = 16; x < CW; x += 24) g.lineStyle(1, 0x9dc4c0, x % 96 ? 0.035 : 0.07).lineBetween(x, 0, x, CH);
    for (let y = 12; y < CH; y += 24) g.lineStyle(1, 0x9dc4c0, y % 96 ? 0.03 : 0.065).lineBetween(0, y, CW, y);
    roundRect(g, OX - 9, OY - 9, width * CELL + 18, height * CELL + 18, 10, 0x101a20, 0x66777a, 1.2);

    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const px = OX + x * CELL, py = OY + y * CELL;
      const alt = (x + y) % 2 ? 0x17262c : 0x192a30;
      roundRect(g, px + 2, py + 2, CELL - 4, CELL - 4, 4, alt, 0x2d4145, 0.8, 0.96);
      g.lineStyle(1, 0xa4b6ae, 0.09).lineBetween(px + 7, py + 8, px + CELL - 8, py + 8);
      g.fillStyle(0xc3d4c8, 0.22).fillCircle(px + 8, py + CELL - 8, 1.2);
      if ((x + y * 3) % 5 === 0) {
        g.lineStyle(1, 0x859795, 0.16).lineBetween(px + 12, py + CELL - 14, px + 25, py + CELL - 14);
      }
    }

    // The linked factory bus is a diagram with physical plate rails.
    for (const group of level.groups) {
      const isX = group.axis === "x";
      for (let k = group.low; k <= group.high + 1; k++) {
        const p = isX ? { x: k, y: group.lane } : { x: group.lane, y: k };
        const c = center(p);
        g.lineStyle(7, 0x091216, 0.85).lineBetween(c.x, c.y, c.x + (isX ? CELL : 0), c.y + (isX ? 0 : CELL));
        g.lineStyle(2, 0x6c7d78, 0.74).lineBetween(c.x, c.y, c.x + (isX ? CELL : 0), c.y + (isX ? 0 : CELL));
        g.fillStyle(0xc0c8b8, 0.56).fillCircle(c.x, c.y, 2.2);
      }
      const target = groupCells({ ...group, start: group.target });
      const a = center(target[0]), b = center(target[1]);
      roundRect(g, Math.min(a.x, b.x) - 21, Math.min(a.y, b.y) - 20, Math.abs(a.x - b.x) + 42, Math.abs(a.y - b.y) + 40, 7, 0x131e22, padColor(group.kind), 1.4, 0.65);
      g.lineStyle(2, padColor(group.kind), 0.35).lineBetween(a.x, a.y, b.x, b.y);
      for (const p of target) {
        const c = center(p);
        g.lineStyle(1, padColor(group.kind), 0.65).strokeRect(c.x - 13, c.y - 13, 26, 26);
      }
      const label = this.add.text((a.x + b.x) / 2, (a.y + b.y) / 2 - 25, group.id, {
        fontFamily: "monospace", fontSize: "9px", color: "#e5c883", fontStyle: "bold",
      }).setOrigin(0.5);
      this.padLabels.push(label);
    }

    // The protected furnace and its four bus couplers.
    const reactor = center(core);
    g.fillStyle(0x74c8bf, 0.07).fillCircle(reactor.x, reactor.y, 53);
    g.lineStyle(3, 0x76cfc2, 0.25).strokeCircle(reactor.x, reactor.y, 45);
    for (const [x, y] of level.walls) drawWall(g, x, y);
    roundRect(g, reactor.x - 27, reactor.y - 27, 54, 54, 9, 0x25363a, 0xd9b66b, 2);
    g.fillStyle(0xd9b66b, 0.16).fillCircle(reactor.x, reactor.y, 21);
    g.lineStyle(2, 0x88d8cb, 0.92).strokeCircle(reactor.x, reactor.y, 17);
    g.fillStyle(0xd5ecde).fillCircle(reactor.x, reactor.y, 5);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2;
      const p = { x: reactor.x + Math.cos(a) * 33, y: reactor.y + Math.sin(a) * 33 };
      g.fillStyle(0x99aaa0).fillCircle(p.x, p.y, 2);
    }

    // Legend and blueprint coordinate marks.
    for (let x = 0; x < width; x++) {
      const c = center({ x, y: 0 });
      const label = this.add.text(c.x, OY - 19, String(x + 1).padStart(2, "0"), { fontFamily: "monospace", fontSize: "8px", color: "#658084" }).setOrigin(0.5);
      this.padLabels.push(label);
    }
    this.padLabels.push(this.add.text(18, CH - 22, `NET // ${String(index + 1).padStart(2, "0")}   •   09 × 07`, { fontFamily: "monospace", fontSize: "9px", color: "#718487", letterSpacing: 1 }).setOrigin(0, 0.5));
    this.padLabels.push(this.add.text(CW - 18, CH - 22, "BUS / LIVE", { fontFamily: "monospace", fontSize: "9px", color: "#c8a763", letterSpacing: 1 }).setOrigin(1, 0.5));
  }

  setState(s) {
    if (this.waveDrawn !== s.wave) this.drawWave(s.wave);
    const newest = s.events.at(-1);
    if (newest && newest !== this.lastEvent) {
      this.lastEvent = newest;
      if (newest.type === "shot" && newest.from && newest.to) this.fx.push({ type: "shot", from: newest.from, to: newest.to, at: this.clock });
      if (newest.type === "push" && newest.powered) this.fx.push({ type: "power", at: this.clock, groupId: newest.groupId });
      if (newest.type === "hurt") this.fx.push({ type: "hurt", at: this.clock });
    }
    this.state = s;
    this.paint(s);
  }

  paint(s) {
    const g = this.dynamic.clear();
    const level = map(s);
    const reactor = center(core);
    const pulse = reduce ? 0 : Math.sin(this.clock * 2.2) * 1.5;
    g.lineStyle(1, 0x87cec4, 0.1).strokeCircle(reactor.x, reactor.y, 35 + pulse);
    g.fillStyle(s.coreHp > 2 ? 0x8bd7c7 : 0xd6765d, 0.1).fillCircle(reactor.x, reactor.y, 24 + pulse);
    if (s.coreShield) {
      g.lineStyle(4, 0x8bc8e2, 0.7).strokeCircle(reactor.x, reactor.y, 40);
      for (let i = 0; i < s.coreShield; i++) {
        const a = this.clock * 0.7 + i * Math.PI * 2 / s.coreShield;
        g.fillStyle(0xb2e5ee).fillCircle(reactor.x + Math.cos(a) * 39, reactor.y + Math.sin(a) * 39, 2.7);
      }
    }

    // Dotted enemy routes remain readable without revealing hidden decisions.
    for (const enemy of s.enemies) {
      const p = center(enemy);
      const c = center(core);
      g.lineStyle(1.3, enemy.kind === "ram" ? 0xd47a55 : 0x86a69e, 0.22)
        .lineBetween(p.x, p.y, c.x, c.y);
      const angle = Math.atan2(c.y - p.y, c.x - p.x);
      const end = { x: p.x + Math.cos(angle) * 14, y: p.y + Math.sin(angle) * 14 };
      line(g, p, end, 2, enemy.kind === "ram" ? 0xd47a55 : 0x86a69e, 0.6);
    }

    for (const group of s.groups) {
      const list = groupCells(group);
      const color = padColor(group.kind);
      const ta = center(groupCells({ ...group, start: group.target })[0]);
      if (group.powered) {
        g.lineStyle(3, color, 0.85).lineBetween(ta.x, ta.y, reactor.x, reactor.y);
        g.fillStyle(color, 0.11).fillCircle(ta.x, ta.y, 31 + pulse);
      }
      for (const cell of list) {
        const c = center(cell);
        const scale = group.powered ? 0.7 : 1;
        g.fillStyle(0x03090d, 0.7).fillRoundedRect(c.x - 25, c.y - 22, 50, 46, 7);
        roundRect(g, c.x - 23 * scale, c.y - 25 * scale, 46 * scale, 48 * scale, 7, group.powered ? 0x405152 : 0x314149, color, 1.5);
        g.fillStyle(color, 0.19).fillRoundedRect(c.x - 16 * scale, c.y - 18 * scale, 32 * scale, 36 * scale, 4);
        g.lineStyle(2, color, 0.8).strokeCircle(c.x, c.y, 8 * scale);
        g.fillStyle(0xdce8df, group.powered ? 0.85 : 0.35).fillCircle(c.x, c.y, 2.3 * scale);
        for (const dx of [-16, 16]) for (const dy of [-18, 18]) g.fillStyle(0xb1b7aa, 0.55).fillCircle(c.x + dx * scale, c.y + dy * scale, 1.6);
      }
      if (list.length === 2) {
        const a = center(list[0]), b = center(list[1]);
        g.lineStyle(4, 0x081116, 0.9).lineBetween(a.x, a.y, b.x, b.y);
        g.lineStyle(2, color, group.powered ? 0.35 : 0.95).lineBetween(a.x, a.y, b.x, b.y);
      }
    }

    for (const enemy of s.enemies) this.drawEnemy(g, enemy, s);
    for (const p of s.players) if (p.hp > 0) this.drawPilot(g, p, p.id === s.active && s.phase === "live");
    this.drawFx(g);
  }

  drawEnemy(g, enemy, s) {
    const p = center(enemy);
    const heavy = enemy.kind === "ram";
    const r = heavy ? 20 : 15;
    g.fillStyle(0x03080b, 0.65).fillCircle(p.x + 2, p.y + 4, r + 4);
    g.fillStyle(heavy ? 0x51372e : 0x38494a).fillCircle(p.x, p.y, r + 2);
    g.lineStyle(2, heavy ? 0xd98a65 : 0x8ea9a0, 0.95).strokeCircle(p.x, p.y, r + 1);
    if (heavy) {
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3;
        g.fillStyle(0x2a2927).fillRect(p.x + Math.cos(a) * 17 - 3, p.y + Math.sin(a) * 17 - 3, 6, 6);
      }
      g.fillStyle(0xe3a06d, 0.18).fillCircle(p.x, p.y, r - 4);
    }
    g.fillStyle(heavy ? 0xffb17a : 0xa9ddd0).fillEllipse(p.x + 1, p.y - 1, heavy ? 11 : 9, 5);
    g.lineStyle(1.3, 0x0b1317).lineBetween(p.x - 5, p.y + 7, p.x + 6, p.y + 7);
    const hpW = heavy ? 30 : 22;
    g.fillStyle(0x0a1215, 0.9).fillRoundedRect(p.x - hpW / 2, p.y - r - 8, hpW, 3.5, 2);
    g.fillStyle(heavy ? 0xe49368 : 0x95cfc0).fillRoundedRect(p.x - hpW / 2, p.y - r - 8, hpW * Math.max(0, enemy.hp / enemy.maxHp), 3.5, 2);
  }

  drawPilot(g, p, active) {
    const c = center(p), blue = p.id === 0;
    const color = blue ? 0x77c6e2 : 0xe8b25c;
    const d = { up: { x: 0, y: -1 }, right: { x: 1, y: 0 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 } }[p.aim];
    g.fillStyle(color, active ? 0.11 : 0.045).fillCircle(c.x, c.y, active ? 29 + (reduce ? 0 : Math.sin(this.clock * 4) * 2) : 25);
    g.fillStyle(0x02080b, 0.55).fillEllipse(c.x + 2, c.y + 7, 41, 29);
    g.fillStyle(blue ? 0x244d59 : 0x59462b).fillRoundedRect(c.x - 17, c.y - 17, 34, 35, 8);
    g.lineStyle(active ? 3 : 2, color, active ? 1 : 0.65).strokeRoundedRect(c.x - 17, c.y - 17, 34, 35, 8);
    g.fillStyle(blue ? 0x6fb6d2 : 0xe0ab53).fillRoundedRect(c.x - 11, c.y - 9, 22, 18, 5);
    g.fillStyle(0x091216).fillRoundedRect(c.x - 7, c.y - 6, 14, 8, 3);
    g.fillStyle(0xd9eee7, 0.9).fillRect(c.x - 4, c.y - 5, 8, 2);
    g.lineStyle(4, 0x0b1115).lineBetween(c.x, c.y + 4, c.x + d.x * 25, c.y + d.y * 25);
    g.lineStyle(2.3, color).lineBetween(c.x + d.x * 8, c.y + d.y * 8, c.x + d.x * 26, c.y + d.y * 26);
    for (let i = 0; i < Math.min(2, p.hp); i++) {
      g.fillStyle(color).fillCircle(c.x - 7 + i * 14, c.y + 23, 2.2);
    }
    if (active) {
      g.lineStyle(1.5, color, 0.84).strokeCircle(c.x, c.y, 25);
      const tip = { x: c.x + d.x * 30, y: c.y + d.y * 30 };
      g.fillStyle(color).fillTriangle(tip.x + d.y * 4, tip.y - d.x * 4, tip.x - d.y * 4, tip.y + d.x * 4, tip.x + d.x * 6, tip.y + d.y * 6);
    }
  }

  drawFx(g) {
    this.fx = this.fx.filter((fx) => this.clock - fx.at < (fx.type === "hurt" ? 0.5 : 0.26));
    for (const fx of this.fx) {
      const t = (this.clock - fx.at) / (fx.type === "hurt" ? 0.5 : 0.26);
      if (fx.type === "shot") {
        const a = center(fx.from), b = center(fx.to);
        line(g, a, b, 7, 0xeebd64, (1 - t) * 0.24);
        line(g, a, b, 2.5, 0xf5ead0, 1 - t);
        circle(g, b, 3 + t * 12, 2, 0xf2c877, 1 - t);
      } else if (fx.type === "power") {
        const group = this.state.groups.find((x) => x.id === fx.groupId);
        if (!group) continue;
        for (const cell of groupCells(group, group.target)) {
          const c = center(cell);
          circle(g, c, 18 + t * 25, 2, 0xf0cc7d, 1 - t);
        }
      } else if (fx.type === "hurt") {
        g.fillStyle(0xeb6e56, (1 - t) * 0.12).fillRect(0, 0, CW, CH);
      }
    }
  }

  update(_, dt) {
    this.clock += Math.min(0.06, dt / 1000);
    if (this.state) this.paint(this.state);
  }
}

export function boot(hooks) {
  return new Phaser.Game({
    type: Phaser.CANVAS,
    parent: "field",
    width: CW,
    height: CH,
    backgroundColor: "#0c151b",
    banner: false,
    audio: { noAudio: true },
    input: { keyboard: false, mouse: { target: "field" }, touch: { capture: true } },
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: CW, height: CH },
    render: { antialias: true, roundPixels: true, transparent: false },
    scene: new BuslineScene(hooks),
  });
}
