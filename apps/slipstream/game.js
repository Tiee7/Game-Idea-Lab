export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function create(seed=1){return {status:'ready',seed,player:{x:0,z:0,hp:100},heat:0,shotCd:0,charge:0,shots:0,kills:0,wave:1,time:0,slide:0,move:0,objective:0,enemies:[{x:-6,z:7,hp:2,alive:true,fire:1.5},{x:6,z:8,hp:2,alive:true,fire:2.5}],rng:(seed>>>0)||1};}
export function start(s){if(s.status==='ready'||s.status==='paused')s.status='running';}
export function toggle(s){s.status=s.status==='running'?'paused':'running';}
export function reset(s){Object.assign(s,create(s.seed+1));}
export function step(s,input={},dt=1/60){if(s.status!=='running')return;s.time+=dt;const p=s.player;let dx=input.x||0,dz=input.z||0;const moving=Math.hypot(dx,dz)>.1;s.slide=Math.max(0,s.slide-dt);if(input.slide&&moving)s.slide=Math.min(1,s.slide+dt*3);const speed=s.slide>0?9:4.1,mag=Math.max(1,Math.hypot(dx,dz));p.x=clamp(p.x+dx/mag*speed*dt,-12,12);p.z=clamp(p.z+dz/mag*speed*dt,-10,12);s.move=moving?speed:0;
// A cooling lane cuts through the route. Sliding across it turns built-up heat into charge.
const lane=Math.abs(p.x)<1.15&&(p.z>-9&&p.z<10);if(lane&&s.slide>0){s.heat=Math.max(0,s.heat-dt*100);s.charge=Math.min(100,s.charge+dt*78);}else if(moving)s.heat=Math.min(100,s.heat+dt*(s.slide>0?25:11));else s.heat=Math.max(0,s.heat-dt*9);
if(s.heat>=100){p.hp=Math.max(0,p.hp-dt*13);if(!p.hp)s.status='lost';}
// Aim is the center-screen reticle: select the closest hostile inside a narrow forward firing lane.
if(input.fire&&s.shotCd<=0){s.shots++;s.shotCd=.34;const aimX=p.x+(input.aimX||0)*4;const e=s.enemies.filter(e=>e.alive&&e.z>=p.z-1&&e.z<=p.z+15&&Math.abs(e.x-aimX)<1.65).sort((a,b)=>a.z-b.z)[0];if(e){e.hp-=s.charge>=55?2:1;if(s.charge>=55)s.charge-=55;if(e.hp<=0){e.alive=false;s.kills++;if(s.enemies.every(x=>!x.alive)){if(s.wave===1){s.wave=2;s.enemies=[{x:-7,z:9,hp:3,alive:true,fire:1},{x:7,z:9,hp:3,alive:true,fire:1.8},{x:0,z:11,hp:2,alive:true,fire:2.3}];}else{s.status='won';s.objective=1;}}}}}
s.shotCd=Math.max(0,s.shotCd-dt);for(const e of s.enemies){if(!e.alive)continue;e.fire-=dt;const d=Math.hypot(e.x-p.x,e.z-p.z);if(e.fire<=0&&d<13){p.hp=Math.max(0,p.hp-(s.slide>0?2:6));e.fire=2.7;if(!p.hp)s.status='lost';}if(d>5){e.x+=Math.sign(p.x-e.x)*dt*.42;e.z+=Math.sign(p.z-e.z)*dt*.42;}}}
