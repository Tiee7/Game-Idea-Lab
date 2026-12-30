import { distance, NODE_LAYOUT } from "./game.js";

const W = 800;
const H = 620;
const nodePoint = (id) => NODE_LAYOUT[id];

export function createStarScene(initialRun) {
  let run = initialRun;
  const scene = Object.assign(new window.Phaser.Scene({ key: "starcable" }), {
    create() {
      this.backdrop = this.add.graphics().setDepth(0);
      this.routes = this.add.graphics().setDepth(1);
      this.detail = this.add.graphics().setDepth(2);
      this.drawBackdrop();
      this.drawRoutes();
      this.drawState();
    },
    setRun(next) {
      run = next;
      if (this.detail) this.drawState();
    },
    update(time) {
      if (!this.detail || time - (this.lastGlow ?? 0) < 110) return;
      this.lastGlow = time;
      this.drawState();
    },
    drawBackdrop() {
      const g = this.backdrop;
      g.fillStyle(0x08141b, 1).fillRect(0, 0, W, H);
      g.fillStyle(0x184247, 0.16).fillEllipse(403, 318, 580, 420);
      g.fillStyle(0x232b53, 0.12).fillEllipse(270, 215, 370, 310);
      g.fillStyle(0x4b2844, 0.09).fillEllipse(645, 447, 320, 235);

      // Fine orbital charts and survey ticks make the board read as a mapped system.
      g.lineStyle(1, 0x38646a, 0.2).strokeCircle(500, 310, 174);
      g.lineStyle(1, 0x4c7070, 0.14).strokeCircle(500, 310, 228);
      g.lineStyle(1, 0x315157, 0.1).strokeCircle(500, 310, 287);
      for (let i = 0; i < 84; i++) {
        const x = (i * 149 + 31) % 790 + 5;
        const y = (i * 83 + 47) % 606 + 6;
        const size = i % 11 === 0 ? 2 : i % 3 === 0 ? 1.3 : .8;
        const color = i % 9 === 0 ? 0x9bd8ce : i % 5 === 0 ? 0xc2b991 : 0x7a9da0;
        g.fillStyle(color, i % 9 === 0 ? .56 : .22).fillCircle(x, y, size);
        if (i % 17 === 0) {
          g.lineStyle(1, color, .18).lineBetween(x - 7, y, x + 7, y);
          g.lineStyle(1, color, .18).lineBetween(x, y - 7, x, y + 7);
        }
      }
      // Three low contrast map seams sit behind the actual traversable cables.
      for (let i = 0; i < 4; i++) {
        const y = 132 + i * 100;
        g.lineStyle(1, 0x2f4d55, .13).lineBetween(25, y, 775, y + (i % 2 ? -14 : 12));
      }
      g.lineStyle(1, 0x89aca1, .16).strokeRect(12, 12, W - 24, H - 24);
      g.fillStyle(0x8ab2a8, .3);
      for (let x = 30; x < 780; x += 40) {
        g.fillRect(x, 19, 1, 5);
        g.fillRect(x, H - 24, 1, 5);
      }
    },
    drawRoutes() {
      const g = this.routes;
      g.clear();
      const rendered = new Set();
      for (const [id, item] of Object.entries(NODE_LAYOUT)) {
        for (const neighbor of item.neighbors) {
          const pair = [id, neighbor].sort().join("-");
          if (rendered.has(pair)) continue;
          rendered.add(pair);
          const a = nodePoint(id);
          const b = nodePoint(neighbor);
          g.lineStyle(12, 0x16343b, .54).lineBetween(a.x, a.y, b.x, b.y);
          g.lineStyle(6, 0x315c60, .83).lineBetween(a.x, a.y, b.x, b.y);
          g.lineStyle(1, 0x9cc8b9, .38).lineBetween(a.x, a.y, b.x, b.y);
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          for (const t of [.34, .66]) {
            const px = a.x + dx * t;
            const py = a.y + dy * t;
            g.fillStyle(0x7aa49a, .58).fillCircle(px, py, 2.2);
            g.fillStyle(0x12262d, .88).fillCircle(px, py, 1);
          }
        }
      }
      // The central ring is an additional landmark, not a shortcut route.
      g.lineStyle(1, 0x719890, .11).strokeCircle(500, 310, 132);
      g.lineStyle(2, 0x8cb9aa, .17).strokeCircle(500, 310, 136);
    },
    drawState() {
      const g = this.detail;
      g.clear();
      const time = this.time?.now ?? 0;
      const pulse = (Math.sin(time / 510) + 1) / 2;
      const threatened = new Set(run.enemies.map((enemy) => enemy.node));

      for (const enemy of run.enemies) {
        const from = nodePoint(enemy.node);
        const next = NODE_LAYOUT[enemy.node].neighbors
          .filter((id) => distance(id, "core") < distance(enemy.node, "core"))
          .sort((a, b) => distance(a, "core") - distance(b, "core"))[0];
        if (!next) continue;
        const to = nodePoint(next);
        g.lineStyle(3, enemy.stalled ? 0x75c9c3 : 0xe36f61, enemy.stalled ? .56 : .48).lineBetween(from.x, from.y, to.x, to.y);
        const mx = from.x + (to.x - from.x) * .62;
        const my = from.y + (to.y - from.y) * .62;
        const dx = to.x - from.x;
        const dy = to.y - from.y;
        const angle = Math.atan2(dy, dx);
        const head = 8;
        const side = 4.5;
        const bx = mx - Math.cos(angle) * head;
        const by = my - Math.sin(angle) * head;
        const sx = Math.cos(angle + Math.PI / 2) * side;
        const sy = Math.sin(angle + Math.PI / 2) * side;
        g.fillStyle(enemy.stalled ? 0x9fe8d9 : 0xff9a7c, .96)
          .fillTriangle(mx + Math.cos(angle) * head, my + Math.sin(angle) * head, bx + sx, by + sy, bx - sx, by - sy);
        if (enemy.speed > 1) {
          g.lineStyle(2, 0xffab81, .35).lineBetween(from.x, from.y + 5, to.x, to.y + 5);
        }
      }

      for (const node of Object.values(run.nodes)) {
        const point = nodePoint(node.id);
        const isCore = node.id === "core";
        const isShip = node.id === run.ship;
        const hasEnemy = threatened.has(node.id);
        const unknown = !node.known;
        const color = node.content === "rift" ? 0xf07162
          : node.content === "fragment" && node.known && !node.collected ? 0x7fe0ce
          : node.content === "forge" && node.known ? 0xe2b76c
          : hasEnemy ? 0xe87d69
          : isCore ? 0x92e0c9 : 0x8db6aa;
        g.fillStyle(color, (isShip || isCore ? .13 : .06) + pulse * (isShip || node.content === "rift" ? .08 : .03))
          .fillCircle(point.x, point.y, isCore ? 58 + pulse * 3 : isShip ? 48 + pulse * 3 : 37);
        g.fillStyle(0x08141b, .88).fillCircle(point.x, point.y, isCore ? 33 : 26);
        g.lineStyle(isCore ? 2 : 1.4, color, isShip || isCore || node.content === "rift" ? .82 : .38)
          .strokeCircle(point.x, point.y, isCore ? 36 : 28);
        g.lineStyle(1, color, .28).strokeCircle(point.x, point.y, isCore ? 44 : 33);

        if (node.content === "rift") {
          g.lineStyle(3, 0xf17667, .9).lineBetween(point.x - 13, point.y - 17, point.x + 10, point.y + 16);
          g.lineStyle(2, 0xffb081, .77).lineBetween(point.x + 7, point.y - 17, point.x - 8, point.y + 7);
          g.fillStyle(0x201820, .9).fillCircle(point.x, point.y, 11);
        } else if (!unknown && node.content === "fragment" && !node.collected) {
          g.fillStyle(0xa5f3df, .18 + pulse * .08).fillCircle(point.x, point.y, 17);
          g.fillStyle(0xa5f3df, .95).fillTriangle(point.x, point.y - 13, point.x + 11, point.y, point.x, point.y + 13);
          g.fillStyle(0xefffdf, .96).fillTriangle(point.x, point.y - 13, point.x - 11, point.y, point.x, point.y + 13);
          g.fillStyle(0x174744, 1).fillCircle(point.x, point.y, 3.5);
        } else if (!unknown && node.content === "forge") {
          g.fillStyle(0x493a27, .9).fillRoundedRect(point.x - 14, point.y - 12, 28, 24, 3);
          g.lineStyle(2, 0xf1c67e, .9).strokeRoundedRect(point.x - 14, point.y - 12, 28, 24, 3);
          g.lineStyle(2, 0xf1c67e, .82).lineBetween(point.x - 7, point.y + 6, point.x - 7, point.y - 5);
          g.lineStyle(2, 0xf1c67e, .82).lineBetween(point.x, point.y + 6, point.x, point.y - 8);
          g.lineStyle(2, 0xf1c67e, .82).lineBetween(point.x + 7, point.y + 6, point.x + 7, point.y - 3);
        } else if (isCore) {
          g.fillStyle(0x173d3e, 1).fillRoundedRect(point.x - 14, point.y - 18, 28, 34, 4);
          g.fillStyle(0x6ad0bc, .9).fillRoundedRect(point.x - 9, point.y - 11, 18, 20, 3);
          g.fillStyle(0xe8d19b, .96).fillTriangle(point.x, point.y - 29, point.x + 12, point.y - 12, point.x - 12, point.y - 12);
          g.fillStyle(0x152329, .94).fillRect(point.x - 2, point.y - 6, 4, 15);
          if (run.shield > 0) {
            g.lineStyle(2, 0xa1f1db, .83).strokeCircle(point.x, point.y, 51 + pulse * 2);
            g.lineStyle(1, 0xcbffdf, .35).strokeCircle(point.x, point.y, 57 + pulse * 2);
          }
        } else if (unknown) {
          g.lineStyle(2, 0xb4c9bf, .63).strokeCircle(point.x, point.y, 8);
          g.lineStyle(2, 0xb4c9bf, .63).lineBetween(point.x - 5, point.y + 12, point.x + 5, point.y + 12);
        } else {
          g.fillStyle(0x6b958c, .8).fillCircle(point.x, point.y, 3.5);
        }
      }

      // Small copper skiff, offset from its dock so the current node icon stays legible.
      const dock = nodePoint(run.ship);
      const shipX = dock.x + (run.ship === "h" ? -36 : 34);
      const shipY = dock.y - 30;
      g.fillStyle(0x03080b, .58).fillEllipse(shipX + 3, shipY + 10, 36, 11);
      g.fillStyle(0xc19354, .95).fillTriangle(shipX + 16, shipY, shipX - 11, shipY - 8, shipX - 7, shipY + 7);
      g.fillStyle(0x4cc7ba, .95).fillTriangle(shipX + 8, shipY, shipX - 8, shipY - 4, shipX - 6, shipY + 4);
      g.lineStyle(1, 0xffdb94, .95).lineBetween(shipX - 9, shipY - 8, shipX + 16, shipY);
      g.fillStyle(0x7cdbc8, .45).fillTriangle(shipX - 13, shipY + 1, shipX - 27, shipY - 3, shipX - 22, shipY + 4);
    },
  });
  return scene;
}
