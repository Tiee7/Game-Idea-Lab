export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function create(seed=1){
 const lane=(seed>>>0)%2;
 return {status:'ready',time:0,player:{x:lane?-5:5,z:-8,hp:100,angle:lane?.23:-.23}, enemies:[{x:-4,z:8,hp:2,alive:true,fire:1.4},{x:4,z:8,hp:2,alive:true,fire:2.2},{x:0,z:11,hp:2,alive:true,fire:2.8}], panels:[{x:-4,z:0,hp:2,broken:false},{x:0,z:0,hp:2,broken:false},{x:4,z:0,hp:2,broken:false}],shots:0,shotCd:0,kills:0,rng:(seed>>>0)||1};
}
export function start(s){if(s.status==='ready'||s.status==='paused')s.status='running'}
export function toggle(s){s.status=s.status==='running'?'paused':s.status==='paused'?'running':s.status}
export function bearing(a,b){return Math.atan2(b.x-a.x,b.z-a.z)}
export function segmentHitsPanel(a,b,p){if(p.broken)return false;const dx=b.x-a.x,dz=b.z-a.z;if(Math.abs(dx)<1e-8)return Math.abs(p.x-a.x)<.72&&((p.z-a.z)*dz>=0)&&((p.z-b.z)*dz<=0);const t=(p.x-a.x)/dx;return t>0&&t<1&&Math.abs(a.z+dz*t-p.z)<.72}
export function aimed(s){const p=s.player,dx=Math.sin(p.angle),dz=Math.cos(p.angle);let best=null,bt=Infinity;for(const e of s.enemies)if(e.alive){const t=(e.x-p.x)*dx+(e.z-p.z)*dz,side=Math.abs((e.x-p.x)*dz-(e.z-p.z)*dx);if(t>0&&side<.8&&t<bt){best=e;bt=t}}if(!best)return null;for(const panel of s.panels)if(segmentHitsPanel(p,best,panel))return null;return best}
export function shoot(s){if(s.status!=='running'||s.shotCd>0)return null;s.shotCd=.32;s.shots++;const p=s.player,dx=Math.sin(p.angle),dz=Math.cos(p.angle),far={x:p.x+dx*30,z:p.z+dz*30};let hit=null,bt=Infinity;for(const panel of s.panels)if(segmentHitsPanel(p,far,panel)){const d=dist(p,panel);if(d<bt){hit=panel;bt=d}}if(hit){hit.hp--;if(hit.hp<=0){hit.broken=true;return {type:'panel-broken',target:hit}}return {type:'panel-hit',target:hit}}const e=aimed(s);if(e){e.hp--;if(e.hp<=0){e.alive=false;s.kills++;if(s.kills===s.enemies.length)s.status='won'}return {type:'enemy',target:e}}return {type:'miss'} }
export function step(s,input={},dt=1/60){if(s.status!=='running')return;s.time+=dt;s.shotCd=Math.max(0,s.shotCd-dt);const p=s.player;p.angle+=((input.turn||0)*2.5)*dt;const f=input.forward||0,side=input.side||0,n=Math.max(1,Math.hypot(f,side)),speed=4.8*dt/n;p.x=clamp(p.x+(Math.sin(p.angle)*f+Math.cos(p.angle)*side)*speed,-8,8);p.z=clamp(p.z+(Math.cos(p.angle)*f-Math.sin(p.angle)*side)*speed,-11,13);if(input.fire)shoot(s);for(const e of s.enemies){if(!e.alive)continue;e.fire-=dt;if(e.fire<=0){let clear=true;for(const q of s.panels)if(segmentHitsPanel(e,p,q))clear=false;if(clear){p.hp=Math.max(0,p.hp-12);if(p.hp===0)s.status='lost'}e.fire=2.3+(e.x*e.z%0.4)}}}
export function exposed(s){return s.enemies.filter(e=>e.alive&&s.panels.every(p=>!segmentHitsPanel(s.player,e,p))).length}
