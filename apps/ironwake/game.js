export const dt = 1 / 60;
export const sites = [
  { name: "西闸坡", x: -9.1, z: -2.7, tier: 0, quota: 2, cells: [[-9.5,-4.3],[-7.7,-1.4]] },
  { name: "东炉台", x: 9.1, z: -2.5, tier: 0, quota: 2, cells: [[9.5,-4.2],[7.7,-1.3]] },
  { name: "北潮脊", x: 0, z: 9, tier: 1, quota: 2, cells: [[-1.1,8.5],[1.2,9.6]] },
];
export const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
export const dist = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
export function cellsFor() {
  return sites.flatMap((site, i) => site.cells.map(([x,z], j) => ({ x,z,site:i,id:j,found:false,visible:i<2 })));
}
export function accessible(x,z,expanded=true) {
  if (Math.abs(x)<5.05 && Math.abs(z)<5.05) return true;
  for (let i=0;i<sites.length;i++) {
    if (i===2 && !expanded) continue;
    const p=sites[i]; if (dist({x,z},p)<3.15) return true;
  }
  if (x>-7.1 && x<-4.6 && z>-4.7 && z<0.7) return true;
  if (x>4.6 && x<7.1 && z>-4.6 && z<0.7) return true;
  if (x>-1.45 && x<1.45 && z>4.5 && z<7.3) return expanded;
  return false;
}
function vehicle(i) {
  return { x:i ? 1.65 : -1.65,z:-3.35,a:i ? Math.PI/5 : -Math.PI/5,vx:0,vz:0,yaw:0,heat:0,jam:0,fireCD:0,ramCD:0,ram:0,ramHeld:false,burst:0,beam:null,drive:false,flash:0 };
}
function spawn(s) {
  const options = s.total < 2 ? [0,1] : s.total < 4 ? [0,1,2] : [0,1,2];
  const i = options[s.wave % options.length];
  const site=sites[i], sign=((s.wave*2)%2)?-1:1;
  const t=s.wave++;
  const heavy = s.hard && t%3===2 || t>=7 && t%4===3;
  return { x:site.x+sign*1.5,z:site.z+sign*0.55,hp:heavy?3:2,max:heavy?3:2,kind:heavy?"breaker":"runner",speed:heavy?1.48:2.1,clock:2.8,stun:0,flash:0,knock:0,vx:0,vz:0,attack:0,id:t,angle:Math.atan2(-site.x,-site.z) };
}
export function create(hard=false,duo=false) {
  const s={ status:"ready",hard,time:0,left:hard?70:90,hp:hard?4:6,max:hard?4:6,total:0,kills:0,pulses:2,pulse:null,damage:0,notice:"",ttl:0,range:7.5,wave:0,spawnClock:2.8,towerCD:0,vehicles:duo?[vehicle(0),vehicle(1)]:[vehicle(0)],sites:sites.map((p,i)=>({active:i<2,secured:false,count:0})),cells:cellsFor(),raiders:[] };
  s.raiders.push(spawn(s),spawn(s));
  return s;
}
export function toggle(s){if(s.status==="ready"||s.status==="paused")s.status="live";else if(s.status==="live")s.status="paused";}
export function siteActive(s,i){return i<2||s.total>=2;}
export function target(s,v,aim){
  let best=null,rank=Infinity;
  for(const d of s.raiders){
    if(d.hp<=0||d.stun>0) continue;
    const distance=dist(v,d); if(distance>14) continue;
    let cost=distance;
    if(aim){const dx=aim.x-v.x,dz=aim.z-v.z,cross=dx*(d.z-v.z)-dz*(d.x-v.x);if(dx*(d.x-v.x)+dz*(d.z-v.z)<0||Math.abs(cross)>Math.hypot(dx,dz)*.13)continue;cost=distance+Math.abs(cross)*.045;}
    else if(d.attack>0) cost-=6;
    if(cost<rank){best=d;rank=cost;}
  }
  return best;
}
function steer(v,u,i,s){
  let x=clamp(u.x||0,-1,1),z=clamp(u.z||0,-1,1),m=Math.hypot(x,z); if(m>1){x/=m;z/=m;}
  const boost=v.ram>0?1.48:1;
  v.vx+=(x*8.4*boost-v.vx)*.2; v.vz+=(z*8.4*boost-v.vz)*.2;
  if(Math.hypot(v.vx,v.vz)>.25)v.a=Math.atan2(v.vx,v.vz);
  const ox=v.x,oz=v.z;
  v.x=clamp(v.x+v.vx*dt,-13.6,13.6);v.z=clamp(v.z+v.vz*dt,-9.5,10.8);
  const open=s.total>=2;
  if(!accessible(v.x,v.z,open)){v.x=ox;v.z=oz;v.vx*=-.15;v.vz*=-.15;}
  v.drive=m>.12;
}
function shoot(s,v,u){
  v.flash=Math.max(0,v.flash-dt);v.burst=Math.max(0,v.burst-dt);v.fireCD=Math.max(0,v.fireCD-dt);v.jam=Math.max(0,v.jam-dt);v.heat=Math.max(0,v.heat-dt*(u.fire?.13:.62));
  const d=target(s,v,u.aim); const point=d||u.aim;
  if(point)v.yaw=Math.atan2(point.x-v.x,point.z-v.z);else v.yaw=v.a;
  if(!u.fire||v.fireCD||v.jam||!point)return;
  v.heat=Math.min(1,v.heat+.13);v.fireCD=.16;v.burst=.13; if(v.heat>=.99)v.jam=1.2;
  v.beam={x:point.x,z:point.z,hit:!!d};
  if(d){d.flash=.16;if(--d.hp<=0){d.hp=0;s.kills++;s.notice=d.kind==="breaker"?"重装机被击破":"截击车被击毁";s.ttl=1.1;}}
}
function activateRam(s,v){
  if(v.ramCD>0)return;
  v.ram=.38;v.ramCD=2.15;v.burst=.25;v.heat=Math.max(0,v.heat-.16);
  const dx=Math.sin(v.a),dz=Math.cos(v.a);
  for(const d of s.raiders){
    const x=d.x-v.x,z=d.z-v.z,along=x*dx+z*dz,cross=Math.abs(x*dz-z*dx);
    if(d.hp>0&&along>-1&&along<3.6&&cross<2.25){d.hp-=2;d.flash=.22;d.knock=.66;d.vx=dx*7.2;d.vz=dz*7.2;if(d.hp<=0){d.hp=0;s.kills++;s.notice="冲撞击退入侵者";s.ttl=1.1;}}
  }
}
function attackCore(s,d){
  const core={x:0,z:0};
  if(dist(d,core)>5.1){d.attack=0;return;}
  if(d.attack<=0){d.attack=1.4;d.angle=Math.atan2(-d.x,-d.z);return;}
  d.attack-=dt;
  if(d.attack<=0){s.hp=Math.max(0,s.hp-1);s.damage=.35;d.attack=2.8;s.notice="信标遭到冲击";s.ttl=1.3;}
}
function updateRaider(s,d){
  d.flash=Math.max(0,d.flash-dt);d.stun=Math.max(0,d.stun-dt);d.knock=Math.max(0,d.knock-dt);
  if(d.hp<=0||d.stun>0)return;
  if(d.knock>0){d.x+=d.vx*dt;d.z+=d.vz*dt;d.vx*=.91;d.vz*=.91;return;}
  const a=Math.atan2(-d.x,-d.z),dx=-d.x,dz=-d.z,r=Math.hypot(dx,dz)||1;
  if(r>4.7){d.x+=dx/r*d.speed*dt;d.z+=dz/r*d.speed*dt;d.angle=a;d.attack=0;}
  else attackCore(s,d);
}
function tower(s){
  s.towerCD=Math.max(0,s.towerCD-dt);if(s.towerCD>0)return;
  const d=s.raiders.filter(q=>q.hp>0&&q.stun<=0&&dist(q,{x:0,z:0})<s.range).sort((a,b)=>dist(a,{x:0,z:0})-dist(b,{x:0,z:0}))[0];
  if(d){d.hp--;d.flash=.12;s.towerCD=2.85;if(d.hp<=0){d.hp=0;s.kills++;s.notice="信标炮塔拦截成功";s.ttl=.8;}}
}
function collect(s){
  for(const c of s.cells){if(c.found||!siteActive(s,c.site))continue;
    const v=s.vehicles.find(q=>dist(q,c)<1.2);if(!v)continue;
    c.found=true;s.total++;s.sites[c.site].count++;s.sites.forEach((p,i)=>p.active=siteActive(s,i));s.hp=Math.min(s.max,s.hp+1);
    if(s.sites[c.site].count===2){s.sites[c.site].secured=true;s.range=Math.min(15.8,7.5+Math.ceil(s.total/2)*2.7);s.notice=sites[c.site].name+"控制台接入 · 防线外扩";}
    else s.notice="拾取防线电芯";
    s.ttl=1.9;
  }
  if(s.total===6&&s.status==="live")s.status="won";
}
export function tick(s,inputs=[]){
 if(s.status!=="live")return;
 s.time+=dt;s.left=Math.max(0,s.left-dt);s.damage=Math.max(0,s.damage-dt);s.ttl=Math.max(0,s.ttl-dt);if(s.pulse&& (s.pulse.age+=dt)>.7)s.pulse=null;
 for(let i=0;i<s.vehicles.length;i++){
  const v=s.vehicles[i],u=inputs[i]||{};v.ramCD=Math.max(0,v.ramCD-dt);v.ram=Math.max(0,v.ram-dt);steer(v,u,i,s);
  if(u.ram&&!v.ramHeld)activateRam(s,v);v.ramHeld=!!u.ram;
  if(u.pulse&&!v.pulseHeld&&s.pulses>0){s.pulses--;v.pulseHeld=true;s.pulse={x:v.x,z:v.z,age:0};for(const d of s.raiders)if(d.hp>0&&dist(d,v)<8.2){d.stun=2.35;d.attack=0;}}
  if(!u.pulse)v.pulseHeld=false;
  shoot(s,v,u);
 }
 for(const d of s.raiders)updateRaider(s,d);
 s.raiders=s.raiders.filter(d=>d.hp>0);
 tower(s);collect(s);
 s.spawnClock-=dt;
 if(s.spawnClock<=0&&s.raiders.length<7&&s.status==="live"){
  s.raiders.push(spawn(s));s.spawnClock=(s.hard?4.9:6.1)+(s.wave%3)*.24;
 }
 if(s.status==="live"&&(!s.hp||s.left<1e-8))s.status="lost";
}
