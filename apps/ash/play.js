import {create,commit,extend,districts,possible,front,row,total,safe,budget,boost} from './game.js';
import {sound} from '../sound.js';
import {createMap} from './map.js';
const $=sel=>document.querySelector(sel);
const saved='ash-relief-v1';
let records={},s,tiles=[];
try {records=JSON.parse(localStorage.getItem(saved))||{};}catch{}
const draw=createMap($('canvas'));
$('canvas').addEventListener("webglcontextrestored",()=>requestAnimationFrame(render));
function menu(){
  $('#district').replaceChildren();
  districts.forEach(([name],i)=>$('#district').add(new Option((records[i]?'✓ ':'')+'0'+(i+1)+' / '+name,i)));
  $('#district').value=s.index;
}
function setup(i){
  s=create(i);menu();
  tiles=[...s.cells].map((_,id)=>{
    const el=document.createElement('button');
    el.type='button';el.dataset.id=id;
    el.onclick=()=>{if(extend(s,id)){sound('select');render();}};
    return el;
  });
  $('#board').replaceChildren(...tiles);
  render();
}
function dispatch(){
  if(!commit(s))return;
  if(s.status==='won'){
    records[s.index]=Math.min(records[s.index]||Infinity,s.wave);
    try {localStorage.setItem(saved,JSON.stringify(records));}catch{}
    menu();
  }
  sound(s.status==='won'?'win':s.status==='lost'?'loss':'rune');
  render();
}
function render(){
  const coords=draw(s);
  const over=s.status!=='plan',won=s.status==='won';
  $('#yard').dataset.state=s.status;
  $('#yard').dataset.wave=s.wave;
  $('#turn').textContent='第 '+s.wave+' 轮　铺轨 '+s.order.length+'/'+budget(s);
  $('#rescued').textContent='已撤 '+safe(s)+' / '+total(s);
  $('#record').textContent='完工 '+Object.keys(records).length+' / 8'+(records[s.index]?'　最快 '+records[s.index]+' 轮':'');
  $('#undo').disabled=!s.order.length||over;
  $('#boost').disabled=s.spent||s.order.length>3||over;
  $('#boost').setAttribute('aria-pressed',s.boost);
  $('#boost').textContent=s.spent?'已加急':s.boost?'取消加急':'加急 +2';
  $('#send').disabled=!s.order.length||over;
  $('#send').textContent='发车';
  for(const [id,el] of tiles.entries()){
    const site=s.sites.find(x=>x.id===id),built=s.rails.includes(id),planned=s.order.includes(id);
    const days=row(s,id)-front(s)+1;
    el.className='tile'+(built?' built':planned?' planned':s.cells[id]==='#'?' blocked':'')+(days<=0?' closed':'');
    el.disabled=!possible(s,id);
    el.style.left=coords[id].x+'%';el.style.top=coords[id].y+'%';
    const tag=id===s.base?'总站':site?site.people+'人 · '+(built?'已撤':days+'轮'):planned?'拟建':built?'通车':el.disabled?'':'可铺轨';
    el.setAttribute('aria-label',(row(s,id)+1)+'行'+(id%s.width+1)+'列 '+tag);
    el.innerHTML=id===s.base?'<small class="home">总站</small>':
      site?(built?'<small class="safe">✓</small>':'<small class="'+(days<=1?'warning':'')+'">'+(planned?'✓ ':site.people+' · ')+Math.max(0,days)+'</small>'):
      planned?'<b>✓</b>':el.disabled?'':'<b>+</b>';
  }
  const n=s.sites.filter(g=>s.order.includes(g.id)).reduce((sum,g)=>sum+g.people,0);
  const urgent=s.sites.some(g=>!s.rescued.includes(g.id)&&!s.order.includes(g.id)&&row(s,g.id)<=front(s));
  $('#log').textContent=over?won?'本区已全部撤离。':'可换一条干线，再试一次。':
    (urgent?'发车后有工厂将被封锁！':n?'发车可接回 '+n+' 人。':'橙色标记为人数与剩余轮次。')+
    (s.boost?'加急后下轮仅 1 格。':s.debt?'本轮偿还借用轨道。':!s.spent?'加急可借下轮 2 格。':'');
  $('#end').hidden=!over;
  if(over){
    $('#report').textContent=s.name+'　/　'+s.wave+' 轮';
    $('#end h2').textContent=won?'全员撤离':'灰潮封锁';
    $('#end p').textContent=won?'救出 '+total(s)+' 人 · 本区最短 '+records[s.index]+' 轮':
      '还有 '+(total(s)-safe(s))+' 人滞留。试着先向北修支线。';
    $('#again').textContent=won?(s.index===7?'回到首区':'进入下一区'):'重新规划';
  }
}
$('#district').onchange=e=>setup(Number(e.target.value));
$('#reset').onclick=()=>setup(s.index);
$('#again').onclick=()=>setup(s.status==='won'?(s.index+1)%districts.length:s.index);
$('#send').onclick=dispatch;
$('#undo').onclick=()=>{s.order.pop();render()};
$('#boost').onclick=()=>{if(boost(s))render()};
addEventListener('keydown',e=>{
 if(e.target.matches('select')||e.altKey||e.ctrlKey||e.metaKey)return;
 if(e.code==='KeyR')return setup(s.index);
 if(s.status!=='plan')return;
 const enabled=tiles.filter(b=>!b.disabled);
 if(e.code==='Space' && (!e.target.matches('button')||e.target.matches('.tile'))) {
   e.preventDefault();dispatch();
 } else if(e.key.startsWith('Arrow')&&enabled.length) {
   const dir=['ArrowUp','ArrowLeft'].includes(e.key)?-1:1;
   e.preventDefault();
   enabled[(enabled.indexOf(document.activeElement)+dir+enabled.length)%enabled.length].focus();
 }
});
setup(0);
