import { ACTION_ORDER, CHAPTERS } from "./game.js";

const COLORS = {
  bg: 0x111714, panel: 0x1a221d, rail: 0x62736a, pale: 0xb5d2c3,
  amber: 0xe3b36f, red: 0xde7562, mint: 0x8ed0b9, soot: 0x292e29,
};
const X0 = 100;
const DX = 80;
const Y = [282, 438];
const px = (x) => X0 + x * DX;

export function createRailScene(initialRun, onNode) {
  let run = initialRun;
  let paused = false;
  let game;
  const scene = Object.assign(new window.Phaser.Scene({ key: "blackrail" }), {
    create() {
      this.background = this.add.graphics();
      this.dynamic = this.add.graphics();
      this.labels = new Map();
      this.visibleLabels = new Set();
      this.drawBackdrop();
      this.drawDynamic();
      this.input.on("pointerdown", (pointer) => {
        if (paused || run.phase !== "playing") return;
        const lane = Math.abs(pointer.y - Y[0]) < Math.abs(pointer.y - Y[1]) ? 0 : 1;
        const node = Math.round((pointer.x - X0) / DX);
        if (node >= 0 && node <= CHAPTERS[run.chapter].length && Math.abs(pointer.x - px(node)) < DX * 0.42) onNode(node, lane);
      });
    },
    drawBackdrop() {
      const g = this.background;
      g.fillStyle(COLORS.bg, 1).fillRect(0, 0, 1000, 600);
      g.fillStyle(0x1b221e, 1).fillRect(0, 0, 1000, 185);
      g.fillStyle(0x202820, 0.75).fillCircle(810, 144, 125);
      g.fillStyle(0x3d392b, 0.34).fillCircle(810, 144, 86);
      g.fillStyle(0xb38956, 0.12).fillCircle(810, 144, 55);
      // Furnace rooftops and chimney stacks, placed as a quiet industrial skyline.
      const towers = [
        [0, 138, 55, 87], [54, 115, 44, 110], [111, 149, 63, 76], [192, 97, 54, 128],
        [255, 128, 75, 98], [347, 107, 46, 123], [409, 150, 92, 80], [523, 119, 63, 111],
        [604, 91, 56, 139], [679, 142, 72, 88], [758, 103, 78, 127], [854, 123, 80, 107],
      ];
      for (const [x, top, w, h] of towers) {
        g.fillStyle(0x252c26, 0.95).fillRect(x, top, w, h);
        g.fillStyle(0x111613, 1).fillRect(x + 7, top + 13, w - 14, h - 14);
        g.fillStyle(0x40473c, 0.72).fillRect(x + 4, top + 5, w - 8, 4);
        for (let wy = top + 22; wy < top + h - 10; wy += 24) {
          for (let wx = x + 12; wx < x + w - 8; wx += 19) {
            g.fillStyle((wx + wy) % 3 ? 0xb08955 : 0x7ea99a, (wx + wy) % 3 ? 0.34 : 0.24).fillRect(wx, wy, 4, 7);
          }
        }
      }
      // Smoked glass and a low warm horizon set depth without covering route information.
      g.fillStyle(0x0b100e, 0.54).fillRect(0, 185, 1000, 118);
      g.fillStyle(0xb08352, 0.06).fillRect(0, 212, 1000, 4);
      for (let i = 0; i < 72; i++) {
        const x = (i * 149 + 39) % 990;
        const y = 64 + ((i * 71) % 193);
        g.fillStyle(i % 7 === 0 ? 0xd8a76d : 0x9eb4a6, i % 7 === 0 ? 0.32 : 0.12).fillCircle(x, y, i % 5 === 0 ? 1.8 : 1);
      }
      // Distant furnace stack and its hanging service cables.
      g.fillStyle(0x171d19, 1).fillRect(905, 46, 42, 196);
      g.fillStyle(0x353b31, 1).fillRect(898, 45, 56, 9);
      g.fillStyle(0x0c120f, 1).fillRect(914, 62, 24, 126);
      g.fillStyle(0x9e7145, 0.35).fillRect(920, 85, 12, 77);
      g.lineStyle(2, 0x626d60, 0.55).lineBetween(50, 191, 1000, 191);
      for (let x = 35; x < 1000; x += 66) {
        g.lineStyle(1, 0x5f695f, 0.36).lineBetween(x, 191, x, 231);
        g.fillStyle(0x8d7958, 0.44).fillCircle(x, 191, 2.2);
      }
      // The two elevated lines are visibly separate; only the marked switches connect them.
      for (let lane = 0; lane < 2; lane++) {
        const y = Y[lane];
        g.fillStyle(lane === 0 ? 0x202c26 : 0x171c19, 0.97).fillRoundedRect(42, y - 62, 916, 124, 8);
        g.lineStyle(1, lane === 0 ? 0x506255 : 0x424740, 0.72).strokeRoundedRect(42, y - 62, 916, 124, 8);
        g.fillStyle(lane === 0 ? 0x8eac9b : 0x636861, lane === 0 ? 0.09 : 0.08).fillRect(58, y - 55, 884, 12);
        for (let x = 58; x < 953; x += 36) {
          g.fillStyle(0x777f73, 0.31).fillRoundedRect(x, y - 3, 23, 7, 2);
          g.fillStyle(0x080c0a, 0.64).fillRect(x + 2, y - 2, 19, 3);
        }
        g.lineStyle(6, lane === 0 ? 0x9cbcab : 0x586058, 0.94).lineBetween(62, y - 18, 944, y - 18);
        g.lineStyle(6, lane === 0 ? 0x799080 : 0x747970, 0.9).lineBetween(62, y + 18, 944, y + 18);
        g.lineStyle(1, 0xd5ddcf, 0.15).lineBetween(63, y - 20, 943, y - 20);
        g.lineStyle(1, 0xd5ddcf, 0.12).lineBetween(63, y + 16, 943, y + 16);
        for (let i = 0; i <= 10; i++) {
          const x = px(i);
          g.fillStyle(lane === 0 ? 0xa1c9b5 : 0x777b71, 0.15).fillCircle(x, y, 24);
          g.fillStyle(lane === 0 ? 0xc0d7c4 : 0x8b8d81, 0.78).fillCircle(x, y, 3.1);
          g.fillStyle(0x7e8c7e, 0.64).fillCircle(x - 9, y + 31, 1.7);
          g.fillStyle(0x7e8c7e, 0.64).fillCircle(x + 9, y + 31, 1.7);
        }
      }
      // Lower gantry throws a slow amber reflection under the rails.
      g.fillStyle(0x0b100d, 0.9).fillRect(0, 538, 1000, 62);
      g.fillStyle(0x65543c, 0.38).fillRect(0, 542, 1000, 2);
      for (let x = 15; x < 1000; x += 47) {
        g.fillStyle(0x4c564b, 0.31).fillRect(x, 553, 24, 1);
        g.fillStyle(0xb18b5c, 0.16).fillCircle(x + 8, 576, 1.5);
      }
    },
    drawDynamic() {
      const g = this.dynamic;
      if (!g) return;
      g.clear();
      this.visibleLabels.clear();
      const t = this.time.now / 1000;
      const data = CHAPTERS[run.chapter];
      const beat = (Math.sin(t * 2.1) + 1) / 2;
      // Fixed non-crossing transfer bridges.
      for (const station of data.switches) {
        const x = px(station);
        g.fillStyle(0x18251f, 0.94).fillRoundedRect(x - 12, Y[0] + 31, 24, Y[1] - Y[0] - 62, 4);
        g.lineStyle(3, 0x96c6af, 0.76).lineBetween(x - 7, Y[0] + 35, x - 7, Y[1] - 35);
        g.lineStyle(3, 0xb2b7a7, 0.5).lineBetween(x + 7, Y[0] + 35, x + 7, Y[1] - 35);
        g.fillStyle(0x8cd5b8, 0.24 + beat * 0.11).fillCircle(x, (Y[0] + Y[1]) / 2, 16 + beat * 2);
        g.lineStyle(2, 0xa8dcc3, 0.8).strokeCircle(x, (Y[0] + Y[1]) / 2, 11);
        g.fillStyle(0xc3e1ce, 0.95).fillCircle(x, (Y[0] + Y[1]) / 2, 3);
      }
      // Route progress mark and station numbering.
      for (let node = 0; node <= data.length; node++) {
        const x = px(node);
        g.fillStyle(node <= run.engine.x ? 0xb4d0bf : 0x667268, node <= run.engine.x ? 0.9 : 0.44);
        g.fillCircle(x, 548, node === run.engine.x ? 4 : 2.3);
        if (node < data.length) {
          g.fillStyle(node < run.engine.x ? 0x88c9ad : 0x69756b, node < run.engine.x ? 0.54 : 0.18);
          g.fillRect(x + 8, 547, DX - 16, 2);
        }
        g.fillStyle(0x9aa79a, 0.66).fillCircle(x, Y[0] - 45, 2);
        g.fillStyle(0x969c91, 0.55).fillCircle(x, Y[1] + 46, 2);
        if (node === 0 || node === data.length || data.switches.includes(node)) {
          g.fillStyle(0xd1d3c5, 0.6);
          this.label(`route-${node}`, String(node).padStart(2, "0"), x, 213, {
            fontFamily: "ui-monospace, monospace", fontSize: "10px", color: node === run.engine.x ? "#f0cf94" : "#8b978b",
          });
        }
      }
      // Enemy intent trails show their exact movement distance before it happens.
      for (const enemy of run.enemies) {
        const x = px(enemy.x), y = Y[enemy.lane];
        const nextX = Math.max(run.engine.x, enemy.x - enemy.speed);
        g.lineStyle(2, COLORS.red, 0.42).lineBetween(x - 17, y, px(nextX) + 17, y);
        for (let j = 0; j < enemy.speed; j++) {
          const arrowX = x - 26 - j * 15;
          g.fillStyle(COLORS.red, 0.72).fillTriangle(arrowX - 4, y - 4, arrowX + 4, y, arrowX - 4, y + 4);
        }
        const radius = 21 + beat * 2;
        g.fillStyle(0x632e28, 0.38).fillCircle(x, y, radius + 8);
        g.fillStyle(enemy.kind === "runner" ? 0xa64f40 : 0x873f38, 1).fillCircle(x, y, radius);
        g.lineStyle(2, enemy.kind === "runner" ? 0xffa07d : 0xd98a68, 0.94).strokeCircle(x, y, radius);
        g.fillStyle(0x1b1512, 1).fillTriangle(x - 10, y + 2, x, y - 12, x + 9, y + 3);
        g.fillStyle(0xe9c59b, 0.94).fillCircle(x, y - 5, 2);
        g.fillStyle(0x261a16, 1).fillRect(x - 12, y + 7, 24, 4);
        g.fillStyle(0xe8b06c, 0.92).fillRect(x - 11, y + 8, 22, 2);
        g.fillStyle(0xddd1ba, 0.94);
        this.label(`enemy-${enemy.id}`, enemy.kind === "runner" ? "快攻" : "拆轨", x, y + 32, {
          fontFamily: "system-ui", fontSize: "10px", fontStyle: "bold", color: "#e0bca0",
        });
      }
      // Rail pickups use distinct silhouettes so resource type does not rely on color alone.
      for (const pickup of run.pickups) {
        const x = px(pickup.x), y = Y[pickup.lane];
        const color = pickup.kind === "coal" ? 0xe1ac65 : pickup.kind === "patch" ? 0x8bd0b7 : 0xb8b8a5;
        g.fillStyle(color, 0.13 + beat * 0.06).fillCircle(x, y, 19 + beat * 3);
        if (pickup.kind === "coal") {
          g.fillStyle(0x171716, 1).fillRect(x - 8, y - 8, 16, 16);
          g.lineStyle(2, color, 1).strokeRect(x - 8, y - 8, 16, 16);
          g.fillStyle(color, 0.9).fillCircle(x, y, 3);
        } else if (pickup.kind === "patch") {
          g.fillStyle(0x23463b, 1).fillRoundedRect(x - 10, y - 8, 20, 16, 3);
          g.lineStyle(2, color, 1).strokeRoundedRect(x - 10, y - 8, 20, 16, 3);
          g.lineStyle(3, color, 1).lineBetween(x - 5, y, x + 5, y);
          g.lineStyle(3, color, 1).lineBetween(x, y - 5, x, y + 5);
        } else {
          g.fillStyle(0x31372f, 1).fillTriangle(x, y - 11, x + 11, y + 8, x - 11, y + 8);
          g.lineStyle(2, color, 1).strokeTriangle(x, y - 11, x + 11, y + 8, x - 11, y + 8);
        }
      }
      // Vanguard and guardian miniatures, with their roles expressed through tool silhouettes.
      for (const [id, unit] of Object.entries(run.crew)) {
        const x = px(unit.x), y = Y[unit.lane];
        const active = run.phase === "playing" && ACTION_ORDER[run.actionIndex] === id;
        const color = id === "vanguard" ? COLORS.amber : COLORS.mint;
        g.fillStyle(0x070a08, 0.78).fillEllipse(x + 4, y + 13, 42, 15);
        g.fillStyle(color, active ? 0.18 + beat * 0.09 : 0.11).fillCircle(x, y, active ? 32 + beat * 3 : 27);
        g.fillStyle(id === "vanguard" ? 0x6f5335 : 0x31594d, 1).fillCircle(x, y, 19);
        g.lineStyle(active ? 3 : 2, active ? color : 0x9ca89d, active ? 1 : 0.72).strokeCircle(x, y, 19);
        g.fillStyle(0x1b201b, 1).fillCircle(x, y - 2, 13);
        g.fillStyle(color, 1).fillTriangle(x, y - 13, x + 9, y + 7, x - 8, y + 7);
        g.fillStyle(0x101512, 1).fillTriangle(x, y - 7, x + 3, y + 4, x - 3, y + 4);
        if (id === "vanguard") {
          g.lineStyle(3, 0xe8ce9d, 0.95).lineBetween(x + 9, y - 8, x + 18, y - 19);
          g.fillStyle(0xead6ad, 1).fillTriangle(x + 18, y - 19, x + 13, y - 16, x + 21, y - 12);
        } else {
          g.lineStyle(2, 0xb7eee0, 0.88).strokeCircle(x, y - 2, 13);
          g.fillStyle(0xb7eee0, 0.95).fillCircle(x, y - 2, 3);
        }
        g.fillStyle(0xd4ded0, 0.96);
        this.label(`crew-${id}`, id === "vanguard" ? "岚" : "澄", x, y + 33, {
          fontFamily: "Noto Serif SC, Songti SC, sans-serif", fontSize: "11px", fontStyle: "bold", color: id === "vanguard" ? "#f1d39b" : "#a8dfce",
        });
      }
      // Engine body is built from plate, bevel, lamp, steam, and wheel components.
      const engineX = px(run.engine.x), engineY = Y[run.engine.lane];
      g.fillStyle(0x050907, 0.8).fillEllipse(engineX + 4, engineY + 31, 96, 25);
      g.fillStyle(0xc28b54, 0.13 + beat * 0.1).fillCircle(engineX, engineY, 51 + beat * 5);
      g.fillStyle(0x272d28, 1).fillRoundedRect(engineX - 43, engineY - 28, 86, 50, 8);
      g.fillStyle(0x596358, 1).fillRoundedRect(engineX - 38, engineY - 27, 75, 39, 6);
      g.fillStyle(0x191f1b, 1).fillRoundedRect(engineX - 30, engineY - 22, 57, 26, 4);
      g.fillStyle(0x806544, 1).fillRoundedRect(engineX + 11, engineY - 29, 26, 20, 3);
      g.fillStyle(0xdca463, 0.82).fillRoundedRect(engineX + 17, engineY - 25, 16, 9, 2);
      g.fillStyle(0x8bc8b4, 0.95).fillCircle(engineX - 20, engineY - 9, 6);
      g.fillStyle(0x1c2721, 1).fillCircle(engineX - 20, engineY - 9, 3);
      g.fillStyle(0xe4b56f, 0.98).fillCircle(engineX + 37, engineY - 4, 4.2);
      g.fillStyle(0x222924, 1).fillCircle(engineX - 25, engineY + 17, 7);
      g.lineStyle(2, 0xa1a995, 0.88).strokeCircle(engineX - 25, engineY + 17, 7);
      g.fillStyle(0x222924, 1).fillCircle(engineX + 24, engineY + 17, 7);
      g.lineStyle(2, 0xa1a995, 0.88).strokeCircle(engineX + 24, engineY + 17, 7);
      g.lineStyle(1, 0x0b100d, 1).lineBetween(engineX - 39, engineY - 14, engineX + 39, engineY - 14);
      g.fillStyle(0xe6ddc5, 0.95);
      this.label("engine", "炉车", engineX, engineY - 39, {
        fontFamily: "system-ui", fontSize: "10px", fontStyle: "bold", color: "#f1d4a0",
      });
      if (run.shield > 0) {
        g.lineStyle(3, 0x8ce1c7, 0.8).strokeCircle(engineX, engineY, 56 + beat * 3);
        g.lineStyle(1, 0xc0f1dd, 0.45).strokeCircle(engineX, engineY, 62 + beat * 2);
      }
      if (run.core <= 3) {
        g.lineStyle(2, 0xdf705c, 0.14 + beat * 0.12).strokeRect(1, 1, 998, 598);
      }
      for (const [key, label] of this.labels) if (!this.visibleLabels.has(key)) label.setVisible(false);
    },
    label(key, value, x, y, style) {
      let label = this.labels.get(key);
      if (!label) {
        label = this.add.text(x, y, value, style).setOrigin(0.5).setDepth(4);
        this.labels.set(key, label);
      }
      label.setText(value).setPosition(x, y).setColor(style.color).setVisible(true);
      this.visibleLabels.add(key);
    },
    update() { this.drawDynamic(); },
  });
  game = new window.Phaser.Game({
    type: window.Phaser.CANVAS,
    parent: "world",
    width: 1000,
    height: 600,
    backgroundColor: "#111714",
    render: { antialias: true, pixelArt: false, roundPixels: false },
    scale: { mode: window.Phaser.Scale.FIT, autoCenter: window.Phaser.Scale.CENTER_BOTH, width: 1000, height: 600 },
    scene,
  });
  return {
    setRun(value) { run = value; if (scene.drawDynamic) scene.drawDynamic(); },
    setPaused(value) { paused = value; },
    destroy() { game?.destroy(true); },
  };
}
