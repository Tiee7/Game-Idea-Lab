const WORLDS = {
  dock: ['GANTRY', 'cargo stacks'], orbital: ['AIRLOCK', 'station ribs'], foundry: ['FURNACE', 'slag vents'],
  ice: ['GLACIER', 'ice columns'], temple: ['SANCTUM', 'stone pillars']
};
const poly = (ctx, points, fill) => { ctx.fillStyle=fill;ctx.beginPath();ctx.moveTo(...points[0]);points.slice(1).forEach(p=>ctx.lineTo(...p));ctx.closePath();ctx.fill(); };
export function render(ctx, s, width, height) {
  const c=s.config, p=s.player, pal=c.palette, horizon=height*.43; ctx.clearRect(0,0,width,height);
  const sky=ctx.createLinearGradient(0,0,0,horizon);sky.addColorStop(0,pal.sky);sky.addColorStop(1,'#25374b');ctx.fillStyle=sky;ctx.fillRect(0,0,width,horizon);
  ctx.fillStyle='#dbe8f1';ctx.globalAlpha=.8;ctx.beginPath();ctx.arc(width*.79,height*.12,Math.max(14,width*.018),0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
  // Deep architectural silhouettes establish a forward-facing 3D corridor.
  const architecture={dock:'#263d50',orbital:'#2e455a',foundry:'#4d3432',ice:'#31516a',temple:'#51483d'}[c.world];
  for(let i=0;i<5;i++){const x=i*width/4;const w=width/8;poly(ctx,[[x,horizon*.86],[x+w*.28,horizon*.48],[x+w*.75,horizon*.48],[x+w,horizon*.86]],architecture);ctx.fillStyle='rgba(6,12,22,.65)';ctx.fillRect(x+w*.35,horizon*.55,w*.27,horizon*.29);}
  const floor=ctx.createLinearGradient(0,horizon,0,height);floor.addColorStop(0,'#354555');floor.addColorStop(1,pal.ground);ctx.fillStyle=floor;ctx.fillRect(0,horizon,width,height-horizon);
  poly(ctx,[[0,horizon],[width*.46,horizon],[width*.5,height],[0,height]],'rgba(12,22,34,.22)');poly(ctx,[[width*.54,horizon],[width,horizon],[width,height],[width*.5,height]],'rgba(12,22,34,.22)');
  ctx.strokeStyle='rgba(175,206,225,.20)';ctx.lineWidth=1;for(let i=1;i<9;i++){let t=i/9,y=horizon+(height-horizon)*t*t;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(width,y);ctx.stroke();}for(let i=-5;i<=5;i++){ctx.beginPath();ctx.moveTo(width*.5,horizon);ctx.lineTo(width*(.5+i*.16),height);ctx.stroke();}
  const worldName=WORLDS[c.world][0];ctx.fillStyle='rgba(210,230,240,.22)';ctx.font=`700 ${Math.max(13,width*.018)}px system-ui`;ctx.fillText(worldName,width*.04,height*.16);
  // Objective asset appears in-world as a protected/collectible/exit focus.
  if(c.objective==='protect'){ctx.fillStyle='#f2c36b';ctx.fillRect(width*.45,height*.58,width*.1,height*.11);ctx.fillStyle=pal.hazard;ctx.fillRect(width*.46,height*.56,width*.08,height*.018);}
  if(c.objective==='extract'){ctx.strokeStyle=pal.accent;ctx.lineWidth=3;ctx.strokeRect(width*.84,height*.45,width*.12,height*.34);ctx.fillStyle=pal.accent;ctx.font='bold 12px system-ui';ctx.fillText('EXTRACT',width*.85,height*.48);}
  if(c.objective==='collect')s.pickups.filter(q=>!q.taken).forEach(q=>{const depth=.38+q.z*.62,y=horizon+(height-horizon)*q.z*.78,x=width*(.5+(q.x-.5)*depth*1.45);ctx.fillStyle='#f7d26a';ctx.beginPath();ctx.arc(x,y,Math.max(3,width*.006*depth),0,Math.PI*2);ctx.fill();});
  const shown=s.time<s.echoUntil;
  s.enemies.filter(e=>e.alive).forEach(e=>{const depth=.38+e.z*.62, x=width*(.5+(e.x-.5)*depth*1.45), y=horizon+(height-horizon)*(.18+e.z*.68), size=(height*.105)*(depth*.78);if(c.mechanic==='echo'&&!shown)return;
    ctx.save();ctx.translate(x,y);if(c.mechanic==='echo'&&shown){ctx.strokeStyle=pal.accent;ctx.globalAlpha=.8;ctx.beginPath();ctx.arc(0,-size*.55,size*.48,0,Math.PI*2);ctx.stroke();}ctx.fillStyle=c.mechanic==='phase'?'#b9b6ff':pal.hazard;
    ctx.beginPath();ctx.arc(0,-size*.77,size*.22,0,Math.PI*2);ctx.fill();ctx.fillRect(-size*.18,-size*.57,size*.36,size*.6);ctx.fillRect(-size*.34,-size*.45,size*.16,size*.38);ctx.fillRect(size*.18,-size*.45,size*.16,size*.38);ctx.fillStyle='#111c28';ctx.fillRect(-size*.28,-size*.12,size*.56,size*.1);ctx.fillStyle=pal.accent;ctx.fillRect(-size*.27,-size*.11,size*.54*e.hp/(1+(e.id%4===3?1:0)),size*.07);if(e.attack-s.time<2.5){ctx.fillStyle='#ffd166';ctx.font=`bold ${Math.max(10,size*.5)}px system-ui`;ctx.textAlign='center';ctx.fillText('!',0,-size*1.25);}ctx.restore();});
  const cx=width*p.x, cy=height*.51;ctx.strokeStyle='rgba(235,246,255,.82)';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(cx-10,cy);ctx.lineTo(cx-3,cy);ctx.moveTo(cx+3,cy);ctx.lineTo(cx+10,cy);ctx.moveTo(cx,cy-10);ctx.lineTo(cx,cy-3);ctx.moveTo(cx,cy+3);ctx.lineTo(cx,cy+10);ctx.stroke();
  if(c.perspective==='fps'){
    poly(ctx,[[width*.64,height],[width*.68,height*.79],[width*.83,height*.72],[width*.97,height*.82],[width,height],[width*.64,height]],'#263847');poly(ctx,[[width*.74,height*.81],[width*.79,height*.69],[width*.9,height*.72],[width*.92,height*.88]],'#637789');poly(ctx,[[width*.83,height*.73],[width*.88,height*.68],[width*.93,height*.71],[width*.91,height*.77]],'#182737');
  } else {
    // Behind-player silhouette anchors TPS depth without becoming a map view.
    const sx=width*p.x, sy=height*(.5+p.z*.36);ctx.fillStyle='#172635';ctx.beginPath();ctx.arc(sx,sy-height*.075,width*.022,0,Math.PI*2);ctx.fill();ctx.fillRect(sx-width*.027,sy-height*.063,width*.054,height*.105);ctx.fillRect(sx-width*.055,sy-height*.035,width*.11,height*.018);ctx.fillRect(sx-width*.023,sy+height*.032,width*.018,height*.09);ctx.fillRect(sx+width*.005,sy+height*.032,width*.018,height*.09);ctx.strokeStyle='#c6d8e3';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(sx+width*.03,sy-height*.03);ctx.lineTo(sx+width*.11,sy-height*.09);ctx.stroke();
  }
  if(c.mechanic==='wind'){ctx.strokeStyle=pal.accent;ctx.globalAlpha=.75;for(let i=0;i<4;i++){let y=height*(.27+i*.055), drift=s.wind*width*.08;ctx.beginPath();ctx.moveTo(width*.08+drift,y);ctx.lineTo(width*.18+drift,y);ctx.stroke();}ctx.globalAlpha=1;}
  if(c.mechanic==='phase'&&p.phase){ctx.fillStyle='rgba(120,115,255,.14)';ctx.fillRect(0,0,width,height);}
}
