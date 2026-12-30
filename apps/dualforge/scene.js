import { rotatePoint } from "./game.js";

const { Phaser } = window;

function polygon(graphics, points, fill, stroke, line = 2, alpha = 1) {
  graphics.fillStyle(fill, alpha);
  graphics.lineStyle(line, stroke, Math.min(1, alpha + 0.18));
  graphics.beginPath();
  graphics.moveTo(points[0].x, points[0].y);
  for (const point of points.slice(1)) graphics.lineTo(point.x, point.y);
  graphics.closePath();
  graphics.fillPath();
  graphics.strokePath();
}

function cellPoint(cell, x0, y0, size) {
  return { x: x0 + (cell.x + 0.5) * size, y: y0 + (cell.y + 0.5) * size };
}

function bolt(g, x, y, color) {
  g.fillStyle(color, 0.9).fillCircle(x, y, 2.1);
  g.lineStyle(1, 0x202725, 0.8).lineBetween(x - 1.2, y, x + 1.2, y);
}

function drawWall(g, x, y, size, color = 0x62645b, alpha = 1) {
  const inset = size * 0.13;
  g.fillStyle(0x101617, 0.58 * alpha).fillRoundedRect(x + inset + 2, y + inset + 3, size - inset * 2, size - inset * 2, 4);
  g.fillStyle(color, alpha).fillRoundedRect(x + inset, y + inset, size - inset * 2, size - inset * 2, 4);
  g.lineStyle(1.4, 0xd4c49b, 0.48 * alpha).strokeRoundedRect(x + inset, y + inset, size - inset * 2, size - inset * 2, 4);
  const step = Math.max(5, size * 0.19);
  for (let offset = -size; offset < size; offset += step) {
    const x1 = Math.max(x + inset + 1, x + inset + offset);
    const y1 = y + inset + size - inset * 2 - Math.max(0, -offset);
    const x2 = Math.min(x + size - inset - 1, x + inset + offset + size - inset * 2);
    const y2 = y + size - inset - Math.max(0, offset);
    if (x2 > x1 && y2 > y + inset && y1 > y + inset) {
      g.lineStyle(1, 0x181e1d, 0.24 * alpha).lineBetween(x1, y1, x2, y2);
    }
  }
  bolt(g, x + inset + 4, y + inset + 4, 0xe5d7b4);
  bolt(g, x + size - inset - 4, y + size - inset - 4, 0xe5d7b4);
}

function drawVent(g, x, y, size, time, ghost = false) {
  const cx = x + size / 2, cy = y + size / 2;
  const radius = size * 0.37;
  const pulse = ghost ? 0.3 : .76 + .2 * Math.sin(time / 190);
  g.fillStyle(0x201718, ghost ? .28 : .9).fillCircle(cx, cy, radius + 4);
  g.lineStyle(2.4, ghost ? 0x83bed0 : 0xf15d42, pulse).strokeCircle(cx, cy, radius);
  g.lineStyle(1.2, ghost ? 0x83bed0 : 0xffaa61, pulse * .8).strokeCircle(cx, cy, radius * .64);
  g.fillStyle(ghost ? 0x83bed0 : 0xff6346, pulse * .72).fillCircle(cx, cy, radius * .2);
  const dash = size * .22;
  for (let i = -1; i <= 1; i += 1) g.lineStyle(2, ghost ? 0x83bed0 : 0xffd09a, pulse * .65).lineBetween(cx - dash, cy + i * 4, cx + dash, cy + i * 4);
}

function drawUnit(g, member, x0, y0, size, active, time) {
  const p = cellPoint(member, x0, y0, size);
  const r = size * .29;
  if (active) {
    g.lineStyle(2, 0xe8c773, .78 + .2 * Math.sin(time / 170)).strokeCircle(p.x, p.y, r + 8);
    g.fillStyle(0xd2ad62, .12).fillCircle(p.x, p.y, r + 10);
  }
  const points = member.polarity === "black"
    ? [{ x:p.x-r,y:p.y-r*.55 },{ x:p.x-r*.35,y:p.y-r },{ x:p.x+r*.7,y:p.y-r*.82 },{ x:p.x+r,y:p.y-r*.05 },{ x:p.x+r*.62,y:p.y+r*.84 },{ x:p.x-r*.68,y:p.y+r*.82 }]
    : [{ x:p.x-r*.7,y:p.y-r },{ x:p.x+r*.7,y:p.y-r },{ x:p.x+r,y:p.y-r*.25 },{ x:p.x+r*.58,y:p.y+r },{ x:p.x-r*.58,y:p.y+r },{ x:p.x-r,y:p.y-r*.25 }];
  polygon(g, points, member.polarity === "black" ? 0x151b1c : 0xe5e1d2, member.polarity === "black" ? 0xece6d6 : 0x202728, 2.4);
  g.fillStyle(member.polarity === "black" ? 0xece6d6 : 0x1b2223, .94).fillCircle(p.x, p.y - 2, r * .32);
  const direction = { up:[0,-1],down:[0,1],left:[-1,0],right:[1,0] }[member.facing] || [1,0];
  const wx = p.x + direction[0] * r * .72, wy = p.y + direction[1] * r * .72;
  g.lineStyle(3.5, member.polarity === "black" ? 0xd8bd7e : 0x596567, .98).lineBetween(p.x, p.y, wx, wy);
  if (member.polarity === "black") {
    g.lineStyle(4, 0xd8bd7e).lineBetween(wx - 3, wy - 4, wx + 3, wy + 4);
  } else {
    g.lineStyle(2.8, 0x596567).strokeCircle(wx, wy, 5);
  }
  const barW = size * .48, barY = p.y + r + 7;
  g.fillStyle(0x101415, .92).fillRoundedRect(p.x - barW / 2, barY, barW, 4, 2);
  g.fillStyle(member.polarity === "black" ? 0xe4d7b1 : 0xa9c8cb, .98).fillRoundedRect(p.x - barW / 2, barY, barW * Math.max(0, member.hp / member.maxHp), 4, 2);
}

function drawEnemy(g, enemy, x0, y0, size, time) {
  const p = cellPoint(enemy, x0, y0, size), r = size * .25;
  if (enemy.intent) {
    const target = cellPoint(enemy.intent, x0, y0, size);
    g.lineStyle(1.7, 0xf06852, .72).lineBetween(p.x, p.y, target.x, target.y);
    g.fillStyle(0xf06852, .8).fillCircle(target.x, target.y, size * (.08 + .018 * Math.sin(time / 130)));
  }
  polygon(g, [
    {x:p.x-r,y:p.y-r*.62},{x:p.x+r*.55,y:p.y-r},{x:p.x+r,y:p.y-r*.18},
    {x:p.x+r*.82,y:p.y+r*.78},{x:p.x-r*.72,y:p.y+r*.78},{x:p.x-r,y:p.y-r*.12},
  ], 0x313838, enemy.polarity === "black" ? 0xe1d1a1 : 0xd8e3de, 2);
  g.fillStyle(enemy.polarity === "black" ? 0x171c1d : 0xdedbcf, .96).fillRoundedRect(p.x-r*.48,p.y-r*.23,r*.96,r*.58,2);
  g.lineStyle(1.2, enemy.polarity === "black" ? 0xe1d1a1 : 0x263031, .95).lineBetween(p.x-r*.4,p.y,p.x+r*.4,p.y);
  const barW = size * .43;
  g.fillStyle(0x101415, .95).fillRect(p.x-barW/2,p.y+r+5,barW,3);
  g.fillStyle(enemy.polarity === "black" ? 0xe0c87e : 0xb9d7d4, .98).fillRect(p.x-barW/2,p.y+r+5,barW * enemy.hp / enemy.maxHp,3);
}

function drawWorker(g, cell, x0, y0, size, time) {
  const p = cellPoint(cell, x0, y0, size), r = size * .18;
  g.fillStyle(0xe1aa57, .14 + .04 * Math.sin(time/220)).fillCircle(p.x,p.y,r*1.9);
  polygon(g,[{x:p.x,y:p.y-r},{x:p.x+r*.76,y:p.y},{x:p.x,y:p.y+r},{x:p.x-r*.76,y:p.y}],0xb47837,0xf1c77c,2);
  g.lineStyle(2,0x282521).lineBetween(p.x-r*.35,p.y,p.x+r*.35,p.y);
  g.lineStyle(1.3,0xf4d28f,.9).lineBetween(p.x,p.y-r*.43,p.x,p.y+r*.43);
}

export function boot(parent) {
  let activeScene = null;
  let currentRun = null;
  class ForgeScene extends Phaser.Scene {
    constructor() { super("dualforge"); }
    create() {
      activeScene = this;
      this.g = this.add.graphics();
      this.scale.on("resize", () => this.drawWorld(currentRun, performance.now()));
    }
    update(time) {
      if (currentRun && time - (this.lastPaint || 0) > 70) {
        this.lastPaint = time;
        this.drawWorld(currentRun, time);
      }
    }
    drawWorld(run, time = 0) {
      if (!run || !this.g) return;
      const g = this.g;
      const width = this.scale.width, height = this.scale.height;
      g.clear();
      g.fillStyle(0x111617).fillRect(0,0,width,height);
      for (let x=0;x<width;x+=48) {
        g.lineStyle(1,0x4e554c,.08).lineBetween(x,0,x,height);
      }
      for (let y=0;y<height;y+=48) {
        g.lineStyle(1,0x4e554c,.08).lineBetween(0,y,width,y);
      }
      const marginX = Math.max(28,width*.055), marginY = Math.max(44,height*.105);
      const size = Math.min((width-marginX*2)/run.cols,(height-marginY*2)/run.rows,76);
      const x0 = Math.round((width-size*run.cols)/2), y0 = Math.round((height-size*run.rows)/2+5);
      g.fillStyle(0x080d0e,.8).fillRoundedRect(x0-7,y0-7,size*run.cols+14,size*run.rows+14,6);
      g.lineStyle(1,0x837e69,.5).strokeRoundedRect(x0-7,y0-7,size*run.cols+14,size*run.rows+14,6);

      const pulse = .22 + .06*Math.sin(time/360);
      for (let y=0;y<run.rows;y++) for (let x=0;x<run.cols;x++) {
        const px=x0+x*size, py=y0+y*size;
        g.fillStyle((x+y)%2===0?0x222a29:0x1e2626,1).fillRect(px,py,size,size);
        g.lineStyle(1,0x708078,.22).strokeRect(px+.5,py+.5,size-1,size-1);
        g.lineStyle(1,0x0b1010,.3).lineBetween(px+4,py+size-4,px+size-4,py+size-4);
      }

      const plate=run.plate;
      const plateX=x0+plate.x*size, plateY=y0+plate.y*size, plateSize=plate.size*size;
      g.fillStyle(0x55564b,.12).fillRect(plateX,plateY,plateSize,plateSize);
      g.lineStyle(2.1,0xd0b66c,.72).strokeRect(plateX+3,plateY+3,plateSize-6,plateSize-6);
      g.lineStyle(1,0xdbc987,.26).strokeRect(plateX+8,plateY+8,plateSize-16,plateSize-16);
      const centerX=plateX+plateSize/2,centerY=plateY+plateSize/2;
      g.lineStyle(2,0xd8c27f,.48).strokeCircle(centerX,centerY,size*.38);
      const angle = time/1300;
      const arrowR=size*.34;
      g.lineStyle(2.2,0xd3bc76,.72).lineBetween(centerX,centerY,centerX+Math.cos(angle)*arrowR,centerY+Math.sin(angle)*arrowR);

      const exitUnlocked=run.enemies.length===0 && run.worker.rescued;
      for (let y=run.exit.y;y<run.exit.y+run.exit.height;y++) for (let x=run.exit.x;x<run.exit.x+run.exit.width;x++) {
        const px=x0+x*size,py=y0+y*size;
        g.fillStyle(exitUnlocked?0x425b4e:0x3d3a2f,.45).fillRect(px+3,py+3,size-6,size-6);
        g.lineStyle(1.5,exitUnlocked?0x96d2a3:0xd5ae60,.65).strokeRect(px+4,py+4,size-8,size-8);
        for(let k=0;k<3;k++) {
          const sx=px+size*(.22+k*.28);
          g.lineStyle(2,exitUnlocked?0x9cd5a1:0xd2b26b,.44).lineBetween(sx,py+size*.18,sx+size*.12,py+size*.82);
        }
      }

      for (const rail of run.rails) {
        const p=cellPoint(rail,x0,y0,size), span=size*.22;
        g.lineStyle(2,0x79a9a5,.64);
        if(rail.direction==="horizontal") {
          g.lineBetween(p.x-span,p.y,p.x+span,p.y);g.lineBetween(p.x+span-5,p.y-4,p.x+span,p.y);g.lineBetween(p.x+span-5,p.y+4,p.x+span,p.y);
        } else {
          g.lineBetween(p.x,p.y-span,p.x,p.y+span);g.lineBetween(p.x-4,p.y+span-5,p.x,p.y+span);g.lineBetween(p.x+4,p.y+span-5,p.x,p.y+span);
        }
      }
      for (const wall of run.walls) drawWall(g,x0+wall.x*size,y0+wall.y*size,size);
      for (const vent of run.vents) drawVent(g,x0+vent.x*size,y0+vent.y*size,size,time);

      if(run.previewMove && run.previewMove.x>=0 && run.previewMove.x<run.cols && run.previewMove.y>=0 && run.previewMove.y<run.rows) {
        const p=run.previewMove, px=x0+p.x*size,py=y0+p.y*size;
        g.fillStyle(p.hazard?0xe55540:0xb0d2cc,.22).fillRect(px+2,py+2,size-4,size-4);
        g.lineStyle(2,p.hazard?0xff7457:0xcde2d5,.85).strokeRect(px+3,py+3,size-6,size-6);
      }
      if(run.previewRotation) {
        const previewWalls=run.walls.map((item)=>rotatePoint(item,run.plate,run.previewRotation));
        const previewVents=run.vents.map((item)=>rotatePoint(item,run.plate,run.previewRotation));
        for(const cell of previewWalls) drawWall(g,x0+cell.x*size,y0+cell.y*size,size,0x87b3bc,.5);
        for(const cell of previewVents) drawVent(g,x0+cell.x*size,y0+cell.y*size,size,time,true);
      }

      if(!run.worker.rescued) drawWorker(g,run.worker,x0,y0,size,time);
      else {
        const carrier=run.units.find((member)=>member.id===run.worker.carrierId);
        if(carrier) {
          const p=cellPoint(carrier,x0,y0,size);
          g.lineStyle(2,0xe1aa57,.9).strokeCircle(p.x,p.y,size*.42);
          drawWorker(g,{x:carrier.x,y:carrier.y-0.38},x0,y0,size,time);
        }
      }
      for(const enemy of run.enemies) drawEnemy(g,enemy,x0,y0,size,time);
      for(let i=0;i<run.units.length;i++) drawUnit(g,run.units[i],x0,y0,size,i===run.active,time);

      g.fillStyle(0xb8b9a7,.42).fillRect(x0,y0-12,size*run.cols,1);
      g.fillStyle(0xb8b9a7,.42).fillRect(x0,y0+size*run.rows+11,size*run.cols,1);
    }
  }
  const game = new Phaser.Game({
    type: Phaser.CANVAS,
    width: 1000,
    height: 640,
    parent,
    backgroundColor: "#111617",
    render: { antialias: true, pixelArt: false, roundPixels: true },
    scale: { mode: Phaser.Scale.RESIZE, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: ForgeScene,
  });
  return {
    render(run) { currentRun = run; if(activeScene) activeScene.drawWorld(run,performance.now()); },
    destroy() { game.destroy(true); activeScene = null; currentRun = null; },
  };
}
