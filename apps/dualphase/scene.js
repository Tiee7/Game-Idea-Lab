const WHITE = 0xdcebf0;
const BLACK = 0xb39bff;
const CYAN = 0x72d9d1;
const AMBER = 0xf2bd73;
const RED = 0xff7767;
const MUTED = 0x536575;

const labelOf = (type) => ({
  core: "炉心", station: "换轨站", forge: "铸造", relay: "中继", junction: "汇流",
  archive: "封存库", cache: "熔芯仓", gate: "旧闸", boss: "监工", "dead-end": "支线",
}[type] || "站点");

class FoundryScene extends Phaser.Scene {
  constructor() {
    super("foundry");
    this.run = null;
    this.activeUnit = "captain";
    this.command = "move";
    this.onNode = () => {};
    this.targets = new Set();
  }

  create() {
    this.backdrop = this.add.graphics();
    this.ink = this.add.graphics();
    this.labels = this.add.container(0, 0);
    this.nodes = this.add.container(0, 0);
    this.unitMarks = this.add.container(0, 0);
    this.drawBackdrop();
    this.scale.on("resize", () => this.drawBackdrop());
    this.draw();
    const queued = this.game.registry.get("dualphase-state");
    if (queued) this.setState(queued.run, queued.unit, queued.command, queued.targets, queued.onNode);
  }

  drawBackdrop() {
    const w = this.scale.width;
    const h = this.scale.height;
    this.backdrop.clear();
    this.backdrop.fillStyle(0x0b131b, 1).fillRect(0, 0, w, h);
    this.backdrop.lineStyle(1, 0x20313d, 0.35);
    for (let x = 0; x <= w; x += 34) this.backdrop.lineBetween(x, 0, x, h);
    for (let y = 0; y <= h; y += 34) this.backdrop.lineBetween(0, y, w, y);
    this.backdrop.lineStyle(1, 0x70b9c2, 0.11);
    for (let y = 26; y < h; y += 34) this.backdrop.lineBetween(0, y, w, y);
    this.backdrop.fillStyle(0x6ecac5, 0.08).fillCircle(w * 0.5, h * 0.49, Math.min(w, h) * 0.44);
  }

  setState(run, activeUnit, command, targets, onNode) {
    this.run = run;
    this.activeUnit = activeUnit;
    this.command = command;
    this.targets = new Set(targets);
    this.onNode = onNode;
    this.draw();
  }

  position(node) {
    const sx = this.scale.width / 800;
    const sy = this.scale.height / 600;
    return { x: node.x * sx, y: node.y * sy, sx, sy };
  }

  draw() {
    if (!this.run || !this.ink) return;
    this.ink.clear();
    this.labels.removeAll(true);
    this.nodes.removeAll(true);
    this.unitMarks.removeAll(true);
    const run = this.run;
    const network = run.network;
    const edgeColor = run.polarity === "white" ? WHITE : BLACK;
    const positions = new Map(Object.values(network.nodes).map((node) => [node.id, this.position(node)]));

    for (const edge of network.edges) {
      const a = positions.get(edge.a);
      const b = positions.get(edge.b);
      if (!a || !b) continue;
      const active = edge.lock === null || edge.lock === run.polarity || edge.lock === "key" && run.keys > run.sector;
      const color = active ? edgeColor : edge.lock === "white" ? 0x66717b : 0x5c5276;
      this.ink.lineStyle(active ? 3 : 1.5, color, active ? 0.76 : 0.36);
      if (active) this.ink.lineBetween(a.x, a.y, b.x, b.y);
      else {
        const pieces = 8;
        for (let i = 0; i < pieces; i += 2) {
          const t0 = i / pieces;
          const t1 = (i + 1) / pieces;
          this.ink.lineBetween(a.x + (b.x - a.x) * t0, a.y + (b.y - a.y) * t0, a.x + (b.x - a.x) * t1, a.y + (b.y - a.y) * t1);
        }
      }
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      if (edge.lock) {
        const tag = edge.lock === "key" ? "K" : edge.lock === "white" ? "W" : "B";
        this.addLabel(mx, my - 12, tag, edge.lock === "white" ? WHITE : edge.lock === "black" ? BLACK : AMBER, 10);
      }
    }

    for (const node of Object.values(network.nodes)) {
      const p = positions.get(node.id);
      const isBoss = node.type === "boss" && run.boss.hp > 0;
      const isCore = node.type === "core";
      const target = this.targets.has(node.id);
      const occupied = Object.entries(run.units).filter(([, id]) => id === node.id);
      const sentry = run.sentry?.hp > 0 && run.sentry.node === node.id;
      const color = isBoss ? RED : isCore ? AMBER : target ? CYAN : node.type === "archive" && run.keys > run.sector ? WHITE : edgeColor;
      const radius = isBoss ? 28 : isCore ? 25 : 19;
      this.ink.fillStyle(0x071019, 0.92).fillCircle(p.x, p.y + 4, radius + 7);
      this.ink.lineStyle(target ? 3 : 1.5, color, target ? 1 : 0.68).strokeCircle(p.x, p.y, radius + (target ? 6 : 3));
      this.ink.fillStyle(isBoss ? 0x552420 : isCore ? 0x342a20 : 0x13212b, 1).fillCircle(p.x, p.y, radius);
      this.drawGlyph(node, p.x, p.y, radius, color);
      if (isBoss) {
        this.ink.lineStyle(2.4, RED, 0.95).strokeRect(p.x - 12, p.y - 12, 24, 24);
        this.ink.lineBetween(p.x - 9, p.y - 9, p.x + 9, p.y + 9);
        this.ink.lineBetween(p.x + 9, p.y - 9, p.x - 9, p.y + 9);
      } else if (isCore) {
        this.ink.lineStyle(2, AMBER, 1).strokeCircle(p.x, p.y, 10);
        this.ink.lineBetween(p.x - 7, p.y, p.x + 7, p.y);
      } else {
        this.ink.fillStyle(color, 0.95).fillCircle(p.x, p.y, node.type === "relay" ? 5 : 3.5);
      }
      if (sentry) {
        this.ink.fillStyle(RED, 1).fillCircle(p.x + 15, p.y - 16, 7);
        this.addLabel(p.x + 15, p.y - 16, "!", 0x101318, 10);
      }
      if (occupied.length) {
        const names = { captain: "C", hauler: "H", warden: "W" };
        occupied.forEach(([unit], i) => {
          const offsets = [[-12, 11], [0, 14], [12, 11]];
          const [dx, dy] = offsets[i] || [0, 18];
          const active = unit === this.activeUnit;
          this.unitMarks.add(this.add.circle(p.x + dx, p.y + dy, active ? 10 : 8, active ? 0x112f35 : 0x111b25, 1)
            .setStrokeStyle(active ? 2 : 1, active ? CYAN : 0x9aa8b2, 0.95));
          this.addLabel(p.x + dx, p.y + dy, names[unit], active ? CYAN : WHITE, 8);
        });
      }
      const title = this.add.text(p.x, p.y + radius + 12, node.name, {
        color: "#d5e0e5", fontFamily: "Inter, Noto Sans SC, sans-serif", fontSize: "10px", fontStyle: "600",
      }).setOrigin(0.5, 0).setResolution(2);
      this.labels.add(title);
      const hitRadius = Math.max(40, radius + 18);
      const hit = this.add.circle(p.x, p.y, hitRadius, 0xffffff, 0.001).setInteractive({ useHandCursor: true });
      hit.on("pointerdown", () => this.onNode(node.id));
      this.nodes.add(hit);
    }

    if (run.boss.hp > 0) {
      const target = positions.get(run.boss.target);
      const boss = positions.get("boss");
      if (target && boss) {
        this.ink.lineStyle(2, RED, 0.8).lineBetween(boss.x, boss.y, target.x, target.y);
        this.ink.fillStyle(RED, 0.13).fillCircle(target.x, target.y, 38 + (2 - run.boss.windup) * 9);
      }
    }
    this.addLabel(24, this.scale.height - 22, `SECTOR ${String(run.sector + 1).padStart(2, "0")}  /  PHASE ${run.polarity.toUpperCase()}`, edgeColor, 12, 0);
    this.addLabel(this.scale.width - 24, 24, `BEAT ${String(run.boss.windup).padStart(2, "0")}`, RED, 12, 1);
  }

  addLabel(x, y, text, color, size = 11, originX = 0.5) {
    const item = this.add.text(x, y, text, {
      color: `#${color.toString(16).padStart(6, "0")}`,
      fontFamily: "Inter, Noto Sans SC, sans-serif", fontSize: `${size}px`, fontStyle: "700",
      stroke: "#081018", strokeThickness: 3,
    }).setOrigin(originX, 0.5).setResolution(2);
    this.labels.add(item);
    return item;
  }

  drawGlyph(node, x, y, r, color) {
    const g = this.ink;
    const c = 0xa9bbc4;
    if (node.type === "core") {
      g.lineStyle(1.2, AMBER, 0.96).strokeCircle(x, y, r - 6).strokeCircle(x, y, r - 11);
      g.lineStyle(1.3, AMBER, 0.9).lineBetween(x - 13, y, x + 13, y).lineBetween(x, y - 13, x, y + 13);
      g.fillStyle(AMBER, 0.95).fillCircle(x, y, 3);
    } else if (node.type === "forge") {
      g.lineStyle(1.5, color, 0.95).strokeRect(x - 11, y - 9, 22, 18);
      g.lineStyle(1, c, 0.68).lineBetween(x - 7, y - 5, x - 7, y + 5).lineBetween(x - 2, y - 5, x - 2, y + 5).lineBetween(x + 3, y - 5, x + 3, y + 5);
      g.lineStyle(2, AMBER, 0.95).lineBetween(x - 9, y - 12, x + 9, y - 12);
    } else if (node.type === "relay") {
      g.lineStyle(1.4, color, 0.98).lineBetween(x, y - 13, x + 13, y).lineBetween(x + 13, y, x, y + 13).lineBetween(x, y + 13, x - 13, y).lineBetween(x - 13, y, x, y - 13);
      g.lineStyle(1.2, c, 0.82).lineBetween(x - 8, y, x + 8, y).lineBetween(x, y - 8, x, y + 8);
    } else if (node.type === "archive") {
      g.lineStyle(1.35, color, 0.95).strokeRect(x - 10, y - 9, 20, 18);
      g.lineStyle(1, c, 0.72).lineBetween(x - 5, y - 5, x - 5, y + 5).lineBetween(x - 1, y - 6, x - 1, y + 6).lineBetween(x + 3, y - 5, x + 3, y + 5).lineBetween(x + 6, y - 4, x + 6, y + 4);
    } else if (node.type === "cache") {
      g.lineStyle(1.4, color, 0.95).strokeRect(x - 10, y - 8, 20, 16);
      g.lineStyle(1.1, c, 0.75).lineBetween(x - 10, y - 2, x + 10, y - 2).lineBetween(x - 5, y - 8, x - 5, y + 8).lineBetween(x + 5, y - 8, x + 5, y + 8);
      g.fillStyle(AMBER, 0.9).fillRect(x - 2, y - 2, 4, 4);
    } else if (node.type === "gate") {
      g.lineStyle(2, color, 0.95).lineBetween(x - 10, y - 11, x - 10, y + 11).lineBetween(x + 10, y - 11, x + 10, y + 11).lineBetween(x - 10, y - 8, x + 10, y - 8);
      g.lineStyle(1.1, c, 0.7).lineBetween(x - 5, y - 5, x - 5, y + 8).lineBetween(x, y - 5, x, y + 8).lineBetween(x + 5, y - 5, x + 5, y + 8);
    } else if (node.type === "junction") {
      g.lineStyle(1.5, color, 0.95).lineBetween(x, y + 9, x, y - 3).lineBetween(x, y - 3, x - 9, y - 11).lineBetween(x, y - 3, x + 9, y - 11);
      g.fillStyle(color, 0.95).fillCircle(x, y + 9, 2.5).fillCircle(x - 9, y - 11, 2.5).fillCircle(x + 9, y - 11, 2.5);
    } else if (node.type === "station") {
      g.lineStyle(1.4, color, 0.9).lineBetween(x, y - 12, x + 10, y + 8).lineBetween(x + 10, y + 8, x - 10, y + 8).lineBetween(x - 10, y + 8, x, y - 12);
      g.fillStyle(color, 0.9).fillCircle(x, y, 3);
    } else if (node.type === "dead-end") {
      g.lineStyle(1.4, color, 0.9).lineBetween(x - 9, y - 7, x + 9, y + 7).lineBetween(x + 9, y - 7, x - 9, y + 7);
    }
  }
}

export function createFoundryView(parent, onNode) {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    backgroundColor: "#0b131b",
    transparent: false,
    antialias: true,
    scale: { mode: Phaser.Scale.RESIZE, width: 800, height: 600, min: { width: 320, height: 300 } },
    scene: [FoundryScene],
    render: { pixelArt: false, antialias: true, roundPixels: false },
  });
  game.events.once("ready", () => {
    const scene = game.scene.getScene("foundry");
    scene.onNode = onNode;
  });
  return {
    update(run, unit, command, targets) {
      const payload = { run, unit, command, targets, onNode };
      game.registry.set("dualphase-state", payload);
      const scene = game.scene.getScene("foundry");
      if (scene?.sys?.isActive()) scene.setState(run, unit, command, targets, onNode);
    },
    destroy() { game.destroy(true); },
  };
}
