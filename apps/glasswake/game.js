export const arena = { w: 900, h: 560 };
const panelStarts = [
  { x: 360, y: 205, angle: 0, integrity: 2 },
  { x: 530, y: 340, angle: 1, integrity: 2 },
  { x: 385, y: 410, angle: 0, integrity: 2 },
];
const targetStarts = [
  { x: 665, y: 170 }, { x: 690, y: 390 }, { x: 760, y: 280 },
];
export function create() {
  return { status: "ready", wave: 1, score: 0, hp: 100, player: {x: 140,y: 280}, panels: structuredClone(panelStarts), targets: targetStarts.map((p,i)=>({...p,hp:2,alive:true,id:i,attack:2+i*.65})), time: 0, shot: 0, invuln: 0, route: 0 };
}
export function start(s) { if (s.status === "ready" || s.status === "won" || s.status === "lost") s.status = "running"; }
export function reset(s) { Object.assign(s, create()); }
export function vulnerability(s) {
  const alive = s.targets.filter(t=>t.alive);
  if (!alive.length) return -1;
  return alive[s.route % alive.length].id;
}
export function rotatePanel(s, index) {
  const p=s.panels[index]; if(!p || p.integrity<=0 || s.status!=="running") return false;
  p.angle=(p.angle+1)%4; s.route=(s.route+1)%Math.max(1,s.targets.filter(t=>t.alive).length); return true;
}
export function breakPanel(s,index) {
  const p=s.panels[index]; if(!p || p.integrity<=0 || s.status!=="running") return false;
  p.integrity--; if(p.integrity===0) s.route=(s.route+1)%Math.max(1,s.targets.filter(t=>t.alive).length); return true;
}
export function shootPanel(s,index,breakIt=false) {
  const p=s.panels[index]; if(!p || p.integrity<=0 || s.status!=="running") return false;
  if(breakIt) return breakPanel(s,index);
  return rotatePanel(s,index);
}
export function step(s,input={},dt=0.016) {
  if(s.status!=="running") return s;
  s.time+=dt; s.shot=Math.max(0,s.shot-dt); s.invuln=Math.max(0,s.invuln-dt);
  s.player.x=Math.max(50,Math.min(850,s.player.x+(input.x||0)*190*dt));
  s.player.y=Math.max(55,Math.min(505,s.player.y+(input.y||0)*190*dt));
  if(input.fire && s.shot<=0) {
    s.shot=.24;
    const id=vulnerability(s), target=s.targets.find(t=>t.id===id);
    if(target && target.alive && Math.hypot(target.x-s.player.x,target.y-s.player.y)<590) {
      target.hp--; if(target.hp<=0){target.alive=false;s.score++;}
    }
  }
  for(const t of s.targets) if(t.alive && s.time>=t.attack) {
    t.attack=s.time+2.3;
    if(s.invuln<=0 && Math.hypot(t.x-s.player.x,t.y-s.player.y)<430) { s.hp=Math.max(0,s.hp-16); s.invuln=.8; }
  }
  if(s.targets.every(t=>!t.alive)) {
    if(s.wave>=3) s.status="won";
    else { s.wave++; s.panels=structuredClone(panelStarts); s.route=(s.route+1)%3; s.targets=targetStarts.map((p,i)=>({...p,x:p.x-(s.wave-1)*26,y:p.y+(i-1)*(s.wave-1)*20,hp:2+s.wave-1,alive:true,id:i,attack:s.time+1.2+i*.55})); }
  }
  if(s.hp<=0) s.status="lost";
  return s;
}
