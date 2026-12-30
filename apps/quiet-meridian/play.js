import { createGame, start, togglePause, setMode, shoot, reload, step, status } from './game.js';

function wrap(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }
function project(s, o, w, h) {
  const p=s.player, dx=o.x-p.x, dz=o.z-p.z, d=Math.hypot(dx,dz);
  const rel=wrap(Math.atan2(dx,dz)-p.yaw), fov=1.35;
  if(d<1.5||Math.abs(rel)>fov) return null;
  const x=w*(.5+rel/(fov*2));
  const scale=Math.min(h*.32, h*1.65/d);
  const y=h*.42 + h*.38/Math.max(1,d);
  return {x,y,scale,d,rel};
}
function polygon(ctx, pts, color) { ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(...pts[0]);pts.slice(1).forEach(p=>ctx.lineTo(...p));ctx.closePath();ctx.fill(); }

function render(ctx, s, w, h) {
  ctx.clearRect(0,0,w,h);
  const horizon=h*.42;
  const sky=ctx.createLinearGradient(0,0,0,horizon);sky.addColorStop(0,'#07121e');sky.addColorStop(1,'#20443f');ctx.fillStyle=sky;ctx.fillRect(0,0,w,horizon);
  ctx.fillStyle='#b8eaa2';ctx.globalAlpha=.7;ctx.beginPath();ctx.arc(w*.78,h*.14,h*.028,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
  // The escort corridor is drawn as a forward perspective lane.
  const floor=ctx.createLinearGradient(0,horizon,0,h);floor.addColorStop(0,'#233b3b');floor.addColorStop(1,'#111d24');ctx.fillStyle=floor;ctx.fillRect(0,horizon,w,h-horizon);
  polygon(ctx,[[w*.38,horizon],[w*.62,horizon],[w*.84,h],[w*.16,h]],'#253a37');
  ctx.strokeStyle='rgba(180,221,188,.19)';ctx.lineWidth=1;
  for(let i=1;i<9;i++){const t=i/9,y=horizon+(h-horizon)*t*t;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
  for(const x of [.16,.38,.62,.84]){ctx.beginPath();ctx.moveTo(w*.5,horizon);ctx.lineTo(w*x,h);ctx.stroke();}
  // Scan towers flank the convoy lane and remain visible as usable targets.
  const objects=[...s.pylons.map(q=>({kind:'pylon',o:q})),...s.enemies.filter(e=>e.alive).map(e=>({kind:'enemy',o:e}))];
  objects.map(item=>({...item, proj:project(s,item.o,w,h)})).filter(item=>item.proj).sort((a,b)=>b.proj.d-a.proj.d).forEach(({kind,o,proj})=>{
    const {x,y,scale}=proj;
    if(kind==='pylon'){
      const ww=scale*.48, hh=scale*1.25, ready=o.ready<=s.time;
      ctx.save();ctx.shadowColor=ready?(s.mode==='long'?'#ffbb66':'#99f38a'):'#59716d';ctx.shadowBlur=ready?22:5;
      ctx.fillStyle=ready?(s.mode==='long'?'#bd8e4d':'#75b478'):'#465957';ctx.fillRect(x-ww/2,y-hh,ww,hh);
      ctx.fillStyle='#d6e9c7';ctx.fillRect(x-ww*.3,y-hh*.82,ww*.6,hh*.12);
      ctx.strokeStyle='#ccebbf';ctx.lineWidth=Math.max(1,scale*.035);ctx.beginPath();ctx.moveTo(x,y-hh);ctx.lineTo(x,y-hh-scale*.25);ctx.stroke();
      ctx.restore();
      if(scale>20){ctx.fillStyle='#d6eacc';ctx.font=`700 ${Math.max(10,Math.min(15,scale*.13))}px system-ui`;ctx.textAlign='center';ctx.fillText(o.id==='west'?'WEST UPLINK':'EAST UPLINK',x,y-hh-scale*.32);}
    } else {
      const r=scale*.24;ctx.save();ctx.shadowColor='#ff765f';ctx.shadowBlur=10;ctx.fillStyle='#e66c5b';ctx.beginPath();ctx.arc(x,y-scale*.72,r,0,Math.PI*2);ctx.fill();ctx.fillRect(x-r*.72,y-scale*.58,r*1.44,scale*.6);ctx.fillStyle='#26343a';ctx.fillRect(x-r,y-scale*.08,r*2,scale*.08);ctx.fillStyle='#a5ef8b';ctx.fillRect(x-r*.88,y-scale*.075,r*1.76*(o.hp/2),scale*.045);ctx.restore();
    }
  });
  // Convoy vehicle anchors the protection objective at the far end of the lane.
  const vehicleX=w*.5, vehicleY=h*.66, vehicleScale=h*.13;
  ctx.fillStyle='#18292a';ctx.fillRect(vehicleX-vehicleScale*.9,vehicleY,vehicleScale*1.8,vehicleScale*.72);
  ctx.fillStyle='#8cae81';ctx.fillRect(vehicleX-vehicleScale*.68,vehicleY+vehicleScale*.12,vehicleScale*1.36,vehicleScale*.31);
  ctx.fillStyle='#d8e6be';ctx.fillRect(vehicleX-vehicleScale*.5,vehicleY+vehicleScale*.19,vehicleScale*.28,vehicleScale*.14);ctx.fillRect(vehicleX+vehicleScale*.22,vehicleY+vehicleScale*.19,vehicleScale*.28,vehicleScale*.14);
  ctx.fillStyle='#11191a';for(const x of [-.58,.58])for(const y of [.05,.64]){ctx.beginPath();ctx.arc(vehicleX+x*vehicleScale,vehicleY+y*vehicleScale,vehicleScale*.14,0,Math.PI*2);ctx.fill();}
  // First-person rifle silhouette confirms the camera perspective.
  polygon(ctx,[[w*.67,h],[w*.69,h*.84],[w*.77,h*.77],[w*.92,h*.81],[w,h],[w*.67,h]],'#151e22');
  polygon(ctx,[[w*.76,h*.84],[w*.79,h*.72],[w*.89,h*.74],[w*.92,h*.87]],'#65806a');
  ctx.fillStyle='#b9d2b2';ctx.fillRect(w*.82,h*.76,w*.08,h*.025);
  if(s.jam>0){ctx.strokeStyle=`rgba(165,239,139,${Math.min(.35,.14+s.jam*.02)})`;ctx.lineWidth=2;ctx.strokeRect(w*.02,h*.03,w*.96,h*.91);}
}

const $ = selector => document.querySelector(selector);
const stage=$('.stage'), canvas=$('#view'), ctx=canvas.getContext('2d');
let game=createGame(), running=false, keys=new Set(), last=0, frame=0, pausedBefore=false, dragging=false;
function resize(){const r=canvas.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(r.width*d);canvas.height=Math.round(r.height*d);ctx.setTransform(d,0,0,d,0,0);draw();}
function draw(){render(ctx,game,canvas.clientWidth,canvas.clientHeight);}
function refresh(){
  const st=status(game);$('#convoy').textContent=`车队 ${st.integrity}%`;$('#route').textContent=`路线 ${st.progress}%`;$('#hostiles').textContent=`侦察机 ${st.hostiles}`;$('#ammo').textContent=game.reload>0?`换弹 ${game.reload.toFixed(1)}s`:`弹匣 ${st.ammo}`;
  $('#short').setAttribute('aria-pressed',String(game.mode==='short'));$('#long').setAttribute('aria-pressed',String(game.mode==='long'));
  $('#log').textContent=game.events.slice(-2).join('　/　');stage.dataset.status=game.status;
  if(game.status==='won'||game.status==='lost'){running=false;$('#banner').hidden=false;$('#result').textContent=game.reason==='CONVOY EXTRACTED'?'车队抵达安全区。':'车队信号中断。';$('#start').textContent='再跑一趟 ↻';}
}
function loop(now){if(!running)return;frame=requestAnimationFrame(loop);const dt=Math.min(.05,(now-last)/1000||0);last=now;if(game.status==='running'){
  const turn=(keys.has('ArrowRight')?1:0)-(keys.has('ArrowLeft')?1:0), forward=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0), side=(keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0);
  step(game,{turn,forward,side},dt);
}draw();refresh();}
function begin(){if(game.status==='won'||game.status==='lost'){game=createGame();}start(game);$('#banner').hidden=true;running=true;last=performance.now();cancelAnimationFrame(frame);frame=requestAnimationFrame(loop);canvas.focus?.();}
function fire(){shoot(game);draw();refresh();}
function choose(mode){setMode(game,mode);refresh();draw();}
$('#start').addEventListener('click',begin);$('#fire').addEventListener('click',fire);$('#short').addEventListener('click',()=>choose('short'));$('#long').addEventListener('click',()=>choose('long'));
$('#restart').addEventListener('click',()=>{game=createGame();running=false;cancelAnimationFrame(frame);$('#banner').hidden=false;$('#result').textContent='扫描信号正在锁定车队。';$('#start').textContent='开始护送 ▶';draw();refresh();});
$('#pause').addEventListener('click',()=>{if(game.status==='ready'||game.status==='won'||game.status==='lost')return;togglePause(game);$('#pause').textContent=game.status==='paused'?'继续':'暂停';});
$('#reload').addEventListener('click',()=>{reload(game);refresh();});
window.addEventListener('keydown',e=>{if(['Space','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code))e.preventDefault();if(e.repeat)return;keys.add(e.code);if(e.code==='Space')fire();if(e.code==='KeyZ')choose('short');if(e.code==='KeyX')choose('long');if(e.code==='KeyR'){reload(game);refresh();}if(e.code==='KeyP'&&game.status==='running'){togglePause(game);$('#pause').textContent='继续';}else if(e.code==='KeyP'&&game.status==='paused'){togglePause(game);$('#pause').textContent='暂停';}});
window.addEventListener('keyup',e=>keys.delete(e.code));
let pointerX=0;canvas.addEventListener('pointerdown',e=>{dragging=true;pointerX=e.clientX;canvas.setPointerCapture(e.pointerId);});canvas.addEventListener('pointermove',e=>{if(!dragging)return;const dx=e.clientX-pointerX;pointerX=e.clientX;game.player.yaw+=dx*.006;draw();});canvas.addEventListener('pointerup',()=>dragging=false);canvas.addEventListener('click',e=>{if(e.detail)fire();});
new ResizeObserver(resize).observe(canvas);resize();refresh();
