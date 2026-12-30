import { sites } from './game.js';
const colors={amber:'#ffbd57',aqua:'#69eee0',red:'#e96d4f',foam:'#bdc8ba'};
function rr(c,x,y,w,h,r){c.beginPath();c.roundRect(x,y,w,h,r);}
export function createMap(canvas){const c=canvas.getContext('2d');return function paint(s,t,who){const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(2,devicePixelRatio||1);if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h);c.fillStyle='#102323';c.fillRect(0,0,w,h);
 const X=x=>w*(.5+x/29),Z=z=>h*(.49+z/21),scale=Math.min(w/29,h/21);c.save();c.translate(w*.5,h*.49);c.scale(scale,scale);c.translate(0,0);const sx=x=>x,sz=z=>z;
 // Deep water contour and separated rock shelves.
 for(const [x,z,r] of [[0,0,5.4],[-9.1,-2.7,3.7],[9.1,-2.5,3.7],[0,9,3.7]]){c.fillStyle='#34413c';c.beginPath();c.ellipse(x,z,r*1.14,r*.82,0,0,Math.PI*2);c.fill();c.fillStyle='#687154';c.beginPath();c.ellipse(x,z,r,r*.77,0,0,Math.PI*2);c.fill();c.strokeStyle='#ba813d';c.lineWidth=.075;c.beginPath();c.ellipse(x,z,r*.9,r*.69,0,0,Math.PI*2);c.stroke();}
 c.fillStyle='#46504b';for(const [x,z,l,a] of [[-6.5,-2.7,4.5,0],[6.5,-2.5,4.5,0],[0,6.1,4.2,Math.PI/2]]){c.save();c.translate(x,z);c.rotate(a);rr(c,-l/2,-1.15,l,2.3,.18);c.fill();c.restore();}
 // Signal circle spreads as its relays are recovered.
 c.strokeStyle=colors.aqua;c.globalAlpha=.56;c.lineWidth=.06;c.beginPath();c.arc(0,0,s.range,0,Math.PI*2);c.stroke();c.globalAlpha=1;
 for(let i=0;i<sites.length;i++){const p=sites[i],q=s.sites[i];c.fillStyle=q.secured?colors.aqua:'#d29546';c.strokeStyle=q.active?'#d7a65c':'#d55d4c';c.lineWidth=.13;c.fillRect(p.x-.39,p.z-.39,.78,.78);c.strokeRect(p.x-.56,p.z-.56,1.12,1.12);}
 for(const p of s.cells){if(p.found||(!s.sites[p.site].active))continue;c.save();c.translate(p.x,p.z);c.rotate(t*.8);c.fillStyle=colors.aqua;c.fillRect(-.26,-.26,.52,.52);c.fillStyle='#173a38';c.fillRect(-.13,-.13,.26,.26);c.restore();}
 for(const e of s.raiders){c.fillStyle=e.flash>0?'#fff0d0':colors.red;c.beginPath();c.arc(e.x,e.z,e.kind==='breaker'?.46:.34,0,Math.PI*2);c.fill();c.strokeStyle='#30251e';c.lineWidth=.09;c.stroke();if(e.attack>0){c.strokeStyle=colors.red;c.lineWidth=.055;c.beginPath();c.arc(0,0,5.1,0,Math.PI*2);c.stroke();}}
 for(let i=0;i<s.vehicles.length;i++){const v=s.vehicles[i];c.save();c.translate(v.x,v.z);c.rotate(-v.a);c.fillStyle=i?colors.aqua:colors.amber;c.beginPath();c.moveTo(0,-.58);c.lineTo(.44,.4);c.lineTo(0,.23);c.lineTo(-.44,.4);c.closePath();c.fill();c.restore();}
 c.fillStyle='#d2b270';c.beginPath();c.arc(0,0,.33,0,Math.PI*2);c.fill();c.restore();};}
