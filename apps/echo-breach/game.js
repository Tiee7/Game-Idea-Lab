export const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
export const dist = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
export function create(seed=1){
  const spots=[[-7,5],[6,8],[8,-4],[-5,-8],[1,10],[10,2]];
  const shift=((seed>>>0)%spots.length);
  return {status:'ready', player:{x:0,z:-11,angle:0,hp:100}, enemies:spots.map((p,i)=>({x:p[0],z:p[1],hp:2,alive:true,phase:i%2?'search':'idle',cool:1.1+i*.32})),ammo:12,kills:0,time:0,scanCd:0,reveal:0,alert:0,seed:shift,shots:0,damage:0,rng:(seed>>>0)||1};
}
export function start(s){if(s.status==='ready'||s.status==='paused')s.status='running';}
export function toggle(s){if(s.status==='running')s.status='paused';else start(s);}
export function scan(s){if(s.status!=='running'||s.scanCd>0)return false;s.scanCd=5.2;s.reveal=2.8;s.alert=Math.min(1,s.alert+.58);for(const e of s.enemies)if(e.alive)e.phase='hunting';return true;}
export function shoot(s){if(s.status!=='running'||s.ammo<=0)return false;s.ammo--;s.shots++;let best=null,b=Infinity;for(const e of s.enemies){if(!e.alive)continue;let dx=e.x-s.player.x,dz=e.z-s.player.z,d=Math.hypot(dx,dz),a=Math.atan2(dx,dz)-s.player.angle;a=Math.atan2(Math.sin(a),Math.cos(a));if(Math.abs(a)<.09&&d<b){best=e;b=d;}}if(best){best.hp--;if(!best.hp){best.alive=false;s.kills++;if(s.kills===s.enemies.length)s.status='won';}}return !!best;}
export function step(s,input={},dt=1/60){if(s.status!=='running')return;s.time+=dt;s.scanCd=Math.max(0,s.scanCd-dt);s.reveal=Math.max(0,s.reveal-dt);s.alert=Math.max(0,s.alert-dt*.11);const p=s.player;p.angle+=((input.turn||0)*2.35)*dt;const f=input.forward||0,side=input.side||0,mag=Math.max(1,Math.hypot(f,side)),speed=4.2*dt/mag;p.x=clamp(p.x+(Math.sin(p.angle)*f+Math.cos(p.angle)*side)*speed,-13,13);p.z=clamp(p.z+(Math.cos(p.angle)*f-Math.sin(p.angle)*side)*speed,-13,13);if(input.scan)scan(s);if(input.fire)shoot(s);for(const e of s.enemies){if(!e.alive)continue;e.cool-=dt;const d=dist(p,e),a=Math.atan2(p.x-e.x,p.z-e.z);if(s.alert>.2){e.phase='hunting';const v=dt*(.45+s.alert*.62);e.x+=Math.sin(a)*v;e.z+=Math.cos(a)*v;}else if(s.reveal<=0)e.phase='search';if(e.cool<=0&&d<12&&Math.abs(Math.atan2(Math.sin(a-p.angle),Math.cos(a-p.angle)))<2.25){const hit=s.alert>.2?.32:.18;s.rng=(1664525*s.rng+1013904223)>>>0;if(s.rng/4294967296<hit){p.hp=Math.max(0,p.hp-8);s.damage+=8;if(!p.hp)s.status='lost';}e.cool=(s.alert>.2?1.05:2.05)+((e.x*17+e.z*31)%0.4);}}}
export function visibleEnemies(s){return s.enemies.filter(e=>e.alive&&(s.reveal>0||s.alert>.2));}
