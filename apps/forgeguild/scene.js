import { route } from "./game.js";

const W = 720;
const PAD = 72;
const SPAN = W - PAD * 2;
const POINT = (x, y, size) => ({ x: PAD + (x + .5) * size, y: PAD + (y + .5) * size });
const COLORS = {
  ink: 0x111a16,
  floorA: [0x31382d, 0x30362d, 0x33372e, 0x2c362e],
  floorB: [0x282f28, 0x292f29, 0x2a302a, 0x252e28],
  seam: 0x8a8a6b,
  copper: 0xd4a768,
  mint: 0x8ed5bb,
  coral: 0xe8876c,
  gold: 0xe4c174,
};

export function createForgeScene(initialRun) {
  let run = initialRun;
  return Object.assign(new window.Phaser.Scene({ key: "forgeguild" }), {
    create() {
      this.base = this.add.graphics().setDepth(0);
      this.frame = this.add.graphics().setDepth(1);
      this.dynamic = this.add.graphics().setDepth(2);
      this.drawBase();
      this.drawState();
    },
    setRun(next) {
      const changedLayout = next.size !== run.size || next.stage !== run.stage || next.seed !== run.seed;
      run = next;
      if (changedLayout) this.drawBase();
      if (this.dynamic) this.drawState();
    },
    update(time) {
      if (!this.dynamic || time - (this.lastDraw ?? 0) < 100) return;
      this.lastDraw = time;
      this.drawState();
    },
    drawBase() {
      const g = this.base;
      const f = this.frame;
      const n = run.size;
      const center = run.center;
      const cell = SPAN / n;
      g.clear();
      f.clear();
      g.fillStyle(0x111714, 1).fillRect(0, 0, W, W);
      g.fillStyle(0x68705a, .055).fillCircle(W * .5, W * .5, 305);
      g.fillStyle(0x9c7245, .035).fillCircle(W * .52, W * .49, 239);

      // Riveted outer deck and two concentric foundry rails.
      g.fillStyle(0x171e19, 1).fillRoundedRect(38, 38, W - 76, W - 76, 8);
      g.lineStyle(1, 0x9c9a78, .22).strokeRoundedRect(45, 45, W - 90, W - 90, 6);
      g.lineStyle(2, 0x646650, .3).strokeRect(58, 58, W - 116, W - 116);

      for (let y = 0; y < n; y++) {
        for (let x = 0; x < n; x++) {
          const quadrant = (x < center ? 0 : 1) + (y < center ? 0 : 2);
          const x0 = PAD + x * cell;
          const y0 = PAD + y * cell;
          const tint = (x * 11 + y * 7 + run.stage * 3) % 5 === 0 ? COLORS.floorA[quadrant] : COLORS.floorB[quadrant];
          g.fillStyle(tint, 1).fillRect(x0 + 1, y0 + 1, cell - 2, cell - 2);
          g.lineStyle(1, COLORS.seam, .17).strokeRect(x0 + 1.5, y0 + 1.5, cell - 3, cell - 3);
          g.fillStyle(0xa3a085, .1).fillRect(x0 + 5, y0 + 5, Math.max(4, cell * .14), 1);
          g.fillStyle(0xa3a085, .075).fillRect(x0 + cell - 7, y0 + cell - 6, 2, 2);
          if ((x * 3 + y + run.stage) % 7 === 0) {
            g.lineStyle(1, 0xa69872, .12).lineBetween(x0 + cell * .34, y0 + cell * .67, x0 + cell * .72, y0 + cell * .67);
          }
        }
      }

      const wallX = PAD + (center + 1) * cell;
      const wallY = PAD + (center + 1) * cell;
      const gapsY = new Set(run.gates.verticalY);
      const gapsX = new Set(run.gates.horizontalX);
      for (let row = 0; row < n; row++) {
        if (gapsY.has(row)) {
          const y0 = PAD + row * cell;
          g.fillStyle(0x7cc7ab, .1).fillRect(wallX - 2, y0 + 2, 4, cell - 4);
          g.lineStyle(1, COLORS.mint, .62).lineBetween(wallX, y0 + 7, wallX, y0 + cell - 7);
          g.fillStyle(COLORS.gold, .75).fillCircle(wallX, y0 + 8, 2);
          g.fillStyle(COLORS.gold, .75).fillCircle(wallX, y0 + cell - 8, 2);
        } else {
          const y0 = PAD + row * cell;
          g.fillStyle(0x121a16, .98).fillRect(wallX - 5, y0, 10, cell);
          g.lineStyle(1, 0x999476, .65).lineBetween(wallX - 3, y0 + 2, wallX - 3, y0 + cell - 2);
          g.lineStyle(1, 0x565b49, .7).lineBetween(wallX + 3, y0 + 2, wallX + 3, y0 + cell - 2);
        }
      }
      for (let col = 0; col < n; col++) {
        if (gapsX.has(col)) {
          const x0 = PAD + col * cell;
          g.fillStyle(0x7cc7ab, .1).fillRect(x0 + 2, wallY - 2, cell - 4, 4);
          g.lineStyle(1, COLORS.mint, .62).lineBetween(x0 + 7, wallY, x0 + cell - 7, wallY);
          g.fillStyle(COLORS.gold, .75).fillCircle(x0 + 8, wallY, 2);
          g.fillStyle(COLORS.gold, .75).fillCircle(x0 + cell - 8, wallY, 2);
        } else {
          const x0 = PAD + col * cell;
          g.fillStyle(0x121a16, .98).fillRect(x0, wallY - 5, cell, 10);
          g.lineStyle(1, 0x999476, .65).lineBetween(x0 + 2, wallY - 3, x0 + cell - 2, wallY - 3);
          g.lineStyle(1, 0x565b49, .7).lineBetween(x0 + 2, wallY + 3, x0 + cell - 2, wallY + 3);
        }
      }

      // Small forged corner braces, with stage serial marks.
      f.lineStyle(2, 0x989273, .56).strokeRect(PAD - 8, PAD - 8, SPAN + 16, SPAN + 16);
      for (const [x, y, sx, sy] of [[53, 53, 1, 1], [667, 53, -1, 1], [53, 667, 1, -1], [667, 667, -1, -1]]) {
        f.lineStyle(2, 0xd3ad6d, .55).lineBetween(x, y, x + sx * 17, y).lineBetween(x, y, x, y + sy * 17);
        f.fillStyle(0xe4c174, .8).fillCircle(x, y, 2.2);
      }
      f.fillStyle(0x1b231d, .95).fillRoundedRect(278, 28, 164, 24, 3);
      f.lineStyle(1, 0x867a55, .52).strokeRoundedRect(278, 28, 164, 24, 3);
      f.fillStyle(0x293027, .85).fillRoundedRect(281, 672, 158, 20, 3);
      f.lineStyle(1, 0x65654e, .4).strokeRoundedRect(281, 672, 158, 20, 3);
    },
    drawState() {
      const g = this.dynamic;
      const n = run.size;
      const cell = SPAN / n;
      const now = this.time?.now ?? 0;
      const pulse = .72 + (Math.sin(now / 390) + 1) * .14;
      g.clear();

      // Central hearth and boss anchor carry the campaign’s visual focus.
      const core = POINT(run.core.x, run.core.y, cell);
      g.fillStyle(0x5cb39a, .08 + pulse * .07).fillCircle(core.x, core.y, cell * .49);
      g.lineStyle(2, 0x8ee0bd, .7).strokeCircle(core.x, core.y, cell * .34);
      g.lineStyle(1, 0xc4d8a2, .45).strokeCircle(core.x, core.y, cell * .4);
      g.fillStyle(0x425b49, .98).fillRoundedRect(core.x - cell * .17, core.y - cell * .22, cell * .34, cell * .44, 5);
      g.fillStyle(0xbfdcaa, .9).fillRoundedRect(core.x - cell * .105, core.y - cell * .155, cell * .21, cell * .31, 3);
      g.fillStyle(0xe6c779, .92).fillTriangle(core.x, core.y - cell * .34, core.x + cell * .11, core.y - cell * .19, core.x - cell * .11, core.y - cell * .19);
      if (run.core.shield > 0) {
        g.lineStyle(2, 0x9de6c3, .78).strokeCircle(core.x, core.y, cell * (.45 + Math.sin(now / 280) * .012));
        g.lineStyle(1, 0xc4f0c6, .28).strokeCircle(core.x, core.y, cell * .5);
      }

      const boss = POINT(run.boss.x, run.boss.y, cell);
      g.fillStyle(0xd16d53, .09 + pulse * .06).fillCircle(boss.x, boss.y, cell * .44);
      g.fillStyle(0x4b3027, .98).fillCircle(boss.x, boss.y, cell * .28);
      g.lineStyle(2, 0xe68b67, .82).strokeCircle(boss.x, boss.y, cell * .3);
      g.lineStyle(1, 0xf0c37a, .62).strokeCircle(boss.x, boss.y, cell * .36);
      g.fillStyle(0xf0a36f, .95).fillTriangle(boss.x, boss.y - cell * .24, boss.x + cell * .14, boss.y - cell * .05, boss.x - cell * .14, boss.y - cell * .05);
      g.fillStyle(0xf0a36f, .92).fillRoundedRect(boss.x - cell * .14, boss.y - cell * .06, cell * .28, cell * .21, 3);
      for (let i = 0; i < Math.max(0, run.boss.armor); i++) {
        g.fillStyle(0xe6c175, .96).fillCircle(boss.x - cell * .12 + i * cell * .24, boss.y + cell * .22, Math.max(2, cell * .025));
      }

      // The vent stays visible during warning and remains a lethal, no-entry cell when hot.
      const vent = POINT(run.hazard.x, run.hazard.y, cell);
      g.fillStyle(run.hazard.warning ? 0xe1bb69 : 0xe96759, .12 + pulse * .08).fillCircle(vent.x, vent.y, cell * .37);
      g.lineStyle(2, run.hazard.warning ? 0xe6cb78 : 0xf27c62, .88).strokeCircle(vent.x, vent.y, cell * (.28 + pulse * .025));
      g.lineStyle(1, run.hazard.warning ? 0xeacb83 : 0xff9a79, .76).lineBetween(vent.x - cell * .16, vent.y, vent.x + cell * .16, vent.y);
      g.lineStyle(1, run.hazard.warning ? 0xeacb83 : 0xff9a79, .76).lineBetween(vent.x, vent.y - cell * .16, vent.x, vent.y + cell * .16);
      g.fillStyle(run.hazard.warning ? 0xeaca7b : 0xec705c, .95).fillCircle(vent.x, vent.y, cell * .055);

      const site = POINT(run.powerSite.x, run.powerSite.y, cell);
      g.fillStyle(0xd7ae67, run.siteUsed ? .08 : .12).fillCircle(site.x, site.y, cell * .25);
      g.lineStyle(1, 0xd9b879, run.siteUsed ? .3 : .8).strokeCircle(site.x, site.y, cell * .2);
      g.lineStyle(2, 0xe0be7a, run.siteUsed ? .28 : .72).lineBetween(site.x - cell * .1, site.y, site.x + cell * .1, site.y);
      g.lineStyle(2, 0xe0be7a, run.siteUsed ? .28 : .72).lineBetween(site.x, site.y - cell * .1, site.x, site.y + cell * .1);

      // Project every raider’s next legal step as a red line before it moves.
      for (const enemy of run.enemies) {
        const blocked = new Set([
          ...Object.values(run.units).map((unit) => `${unit.x},${unit.y}`),
          ...run.enemies.filter((item) => item.id !== enemy.id).map((item) => `${item.x},${item.y}`),
          `${run.core.x},${run.core.y}`,
        ]);
        const path = route(run, enemy, run.core, blocked);
        if (path?.length > 1) {
          const from = POINT(enemy.x, enemy.y, cell);
          const to = POINT(path[1].x, path[1].y, cell);
          g.lineStyle(4, 0xe16c59, .13).lineBetween(from.x, from.y, to.x, to.y);
          g.lineStyle(1.5, 0xf2876d, .82).lineBetween(from.x, from.y, to.x, to.y);
          const angle = Math.atan2(to.y - from.y, to.x - from.x);
          const len = cell * .12;
          g.fillStyle(0xffa181, .94).fillTriangle(
            to.x, to.y,
            to.x - Math.cos(angle - .52) * len, to.y - Math.sin(angle - .52) * len,
            to.x - Math.cos(angle + .52) * len, to.y - Math.sin(angle + .52) * len,
          );
        }
        const point = POINT(enemy.x, enemy.y, cell);
        g.fillStyle(0xc46351, .14 + pulse * .05).fillCircle(point.x, point.y, cell * .32);
        g.fillStyle(0x532f2b, .97).fillCircle(point.x, point.y, cell * .21);
        g.lineStyle(2, 0xe58769, .9).strokeCircle(point.x, point.y, cell * .22);
        g.fillStyle(0xe98c6a, .96).fillTriangle(point.x, point.y - cell * .12, point.x + cell * .1, point.y + cell * .09, point.x - cell * .1, point.y + cell * .09);
      }

      const crew = [
        ["driver", 0xd9a55f], ["striker", 0x8ed5bf], ["warden", 0xe38a6d],
      ];
      for (const [id, color] of crew) {
        const unit = run.units[id];
        const point = POINT(unit.x, unit.y, cell);
        const radius = cell * .2;
        g.fillStyle(0x070a08, .55).fillEllipse(point.x + 1, point.y + cell * .15, radius * 2.1, radius * .63);
        g.fillStyle(color, .12 + pulse * .07).fillCircle(point.x, point.y, cell * .33);
        g.fillStyle(0x18201a, .98).fillCircle(point.x, point.y, radius * 1.2);
        g.lineStyle(2, color, .95).strokeCircle(point.x, point.y, radius * 1.2);
        g.lineStyle(1, 0xf1e5c5, .43).strokeCircle(point.x, point.y, radius * .78);
        if (id === "driver") {
          g.fillStyle(color, .96).fillTriangle(point.x, point.y - radius * .7, point.x + radius * .75, point.y + radius * .6, point.x - radius * .75, point.y + radius * .6);
          g.fillStyle(0x29352a, .96).fillRoundedRect(point.x - radius * .55, point.y + radius * .24, radius * 1.1, radius * .55, 3);
        } else if (id === "striker") {
          g.lineStyle(3, color, .94).lineBetween(point.x - radius * .62, point.y + radius * .5, point.x + radius * .56, point.y - radius * .55);
          g.fillStyle(0xd9f2df, .95).fillCircle(point.x, point.y - radius * .2, radius * .18);
        } else {
          g.fillStyle(color, .92).fillRoundedRect(point.x - radius * .72, point.y - radius * .52, radius * 1.44, radius * 1.2, 4);
          g.lineStyle(2, 0xf0d4ad, .79).lineBetween(point.x - radius * .5, point.y - radius * .18, point.x + radius * .5, point.y - radius * .18);
        }
      }

      // The array heat clock and foundry conduits frame the arena without hiding cells.
      g.lineStyle(1, 0xd0aa68, .24).lineBetween(100, 60, 243, 60);
      g.lineStyle(1, 0xd0aa68, .24).lineBetween(477, 60, 620, 60);
      for (let i = 0; i < 9; i++) {
        const x = 160 + i * 50;
        g.fillStyle(i < run.round % 9 ? COLORS.copper : 0x606452, i < run.round % 9 ? .62 : .3).fillRect(x, 681, 19, 2);
      }
    },
  });
}
