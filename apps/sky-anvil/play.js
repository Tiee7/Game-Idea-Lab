import "../fullscreen.js";
import { sound } from "../sound.js";
import { HEROES, ISLANDS, UPGRADES, act, chooseUpgrade, create, removeHero, selectHero, setActive, start, tick } from "./game.js";
import { createView } from "./scene.js";

const $ = (id) => document.getElementById(id);
const SAVE_KEY = "game-idea-lab.sky-anvil.record.v1";
let run = create(); let paused = false; let view; let renderedRoster = ""; let lastDraw = 0;
const held = { x: 0, y: 0, mine: false, attack: false }; let targetPoint = null;
try { run.record = Math.max(0, Number(localStorage.getItem(SAVE_KEY)) || 0); } catch {}

const active = () => run.crew.find((u) => u.id === run.activeId && u.hp > 0);
const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
const map = () => ISLANDS[run.island];
const nodeKey = (n) => `${Math.round(n.x*10)/10},${Math.round(n.y*10)/10}`;
function nearNode() { const unit=active();return unit&&map().nodes.some(n=>!run.mined.some(m=>m.id===nodeKey(n))&&distance(unit,n)<=.8); }
function canExtract() { const unit=active();return Boolean(unit&&!run.enemies.length&&run.mined.length===map().nodes.length&&distance(unit,map().exit)<=.82); }
function heroCard(hero, selected, live = false) {
  const button = document.createElement("button"); button.type="button";button.className=`crew-card${selected?" selected":""}`;button.style.setProperty("--sigil",hero.color);button.setAttribute("aria-pressed",String(selected));
  button.disabled=live?hero.hp<=0:run.phase!=="draft"||(!selected&&run.crew.length>=3);
  const sigil=document.createElement("span");sigil.className="sigil";sigil.textContent=hero.sigil;
  const copy=document.createElement("span");copy.className="crew-copy";const name=document.createElement("strong");name.textContent=hero.name;
  const meta=document.createElement("small");meta.textContent=live?`${hero.hp?`生命 ${hero.hp}/${hero.maxHp}`:"倒下"} · ${hero.role}`:hero.trait;copy.append(name,meta);button.append(sigil,copy);
  button.addEventListener("click",()=>{if(live){run=setActive(run,hero.id);targetPoint=null;render();}else{run=selected?removeHero(run,hero.id):selectHero(run,hero.id);render();}});return button;
}
function renderRoster(){
  const signature=`${run.phase}:${run.crew.map(u=>`${u.id}:${u.hp}`).join(",")}:${run.activeId}`;if(signature===renderedRoster)return;renderedRoster=signature;
  const list=$("roster");list.replaceChildren();const live=run.phase==="live";
  if(live){run.crew.forEach(hero=>list.append(heroCard(hero,hero.id===run.activeId,true)));$("crew-count").textContent=`${run.crew.filter(u=>u.hp>0).length} / 03 存活`;$("crew-line").textContent="点队员头像切换主控；其余队员自动跟随。";}
  else{HEROES.forEach(hero=>list.append(heroCard(hero,run.crew.some(u=>u.id===hero.id))));$("crew-count").textContent=`${String(run.crew.length).padStart(2,"0")} / 03`;$("crew-line").textContent=run.crew.length?`已选 · ${run.crew.map(u=>u.name).join(" + ")}`:"尚未编队 · 选择三名队员";}
  $("deploy").disabled=run.crew.length!==3;
}
function targetButton(item){
  const button=document.createElement("button");button.type="button";button.className="target-card";button.style.setProperty("--target",item.color);
  const mark=document.createElement("span");mark.className="target-mark";mark.textContent=item.sigil;const copy=document.createElement("span");const title=document.createElement("strong");title.textContent=item.name;const subtitle=document.createElement("small");subtitle.textContent=item.text;copy.append(title,subtitle);button.append(mark,copy);
  button.addEventListener("click",()=>{run=chooseUpgrade(run,item.id);sound("rune");render();});return button;
}
function renderTargets(){
  const box=$("targets");box.replaceChildren();box.hidden=run.phase!=="upgrade";if(run.phase!=="upgrade")return;
  for(const item of UPGRADES)box.append(targetButton(item));
}
function renderActions(){
  const unit=active();const live=run.phase==="live"&&!paused;$("action-panel").hidden=paused||["draft","won","lost"].includes(run.phase);
  if(!live||!unit){$("active-order").textContent=run.phase==="upgrade"?"整备改装":run.phase==="draft"?"待起航":"远征结束";$("operator-name").textContent=run.phase==="upgrade"?"航路改装":run.phase==="draft"?"选择队员":"小队待命";$("operator-trait").textContent=run.phase==="upgrade"?"在下一座浮岛前选择一项永久改装。":"点队员头像切换操控角色；其余队员会自动协同。";return;}
  $("active-order").textContent=`${unit.role} · ${run.island+1}/3`;$("operator-name").textContent=unit.name;$("operator-trait").textContent=unit.trait;
  for(const button of document.querySelectorAll("[data-action]")){
    const action=button.dataset.action;let disabled=!live;
    if(action==="guard")disabled||=unit.id!=="tor"||unit.guard>0;
    if(action==="heal")disabled||=unit.id!=="nemea"||unit.healCd>0||!run.crew.some(u=>u.hp>0&&u.hp<u.maxHp&&distance(unit,u)<=2.5);
    if(action==="mine")disabled||=!nearNode();
    if(action==="extract")disabled||=!canExtract();
    button.disabled=disabled;
    if(action==="mine"||action==="attack")button.setAttribute("aria-pressed",String(held[action]));
  }
}
function renderOverlay(){
  const overlay=$("overlay");const visible=paused||["draft","won","lost"].includes(run.phase);overlay.hidden=!visible;
  $("deploy").hidden=run.phase!=="draft"||paused;$("continue").hidden=true;$("again").hidden=!(["won","lost"].includes(run.phase));
  if(paused){$("overlay-kicker").textContent="FLIGHT HOLD / P";$("overlay-title").textContent="航路暂停";$("overlay-copy").textContent="队员与敌人都停在当前状态。点击继续即可恢复实时战斗。";return;}
  if(run.phase==="draft"){$("overlay-kicker").textContent=`FLIGHT CREW / ${String(run.crew.length).padStart(2,"0")} · 03`;$ ("overlay-title").textContent=run.crew.length===3?"小队装配完成":"远征队待命";$("overlay-copy").textContent=run.crew.length===3?"起航后亲自走位与攻击，两名同伴会自动跟随；清敌和采矿顺序由你选择。":"从五名队员中选三位。用实时走位拉开威胁，再抓空档采集晶脉。";}
  else if(run.phase==="won"){$("overlay-kicker").textContent="CLOUD ANVIL / ROUTE COMPLETE";$("overlay-title").textContent="三座浮岛已贯通";$("overlay-copy").textContent=run.message;}
  else if(run.phase==="lost"){$("overlay-kicker").textContent="FLIGHT ABORTED / CREW RETREAT";$("overlay-title").textContent="远征中断";$("overlay-copy").textContent=run.message;}
}
function timeLabel(value){const sec=Math.ceil(value);return `${String(Math.floor(sec/60)).padStart(2,"0")}:${String(sec%60).padStart(2,"0")}`;}
function render(){
  const island=map();const unit=active();$("island").innerHTML=`${String(run.island+1).padStart(2,"0")} <i>/ 03</i>`;$("island-name").textContent=island.name;
  $("round").textContent=timeLabel(run.time);$("alloy").textContent=String(run.alloy).padStart(2,"0");$("score").textContent=String(run.score).padStart(5,"0");$("record").textContent=String(run.record).padStart(5,"0");
  $("relics").textContent=`${String(run.mined.length).padStart(2,"0")} / 02`;$("enemies").textContent=String(run.enemies.length).padStart(2,"0");
  const hp=run.crew.reduce((sum,u)=>sum+Math.max(0,u.hp),0),maxHp=run.crew.reduce((sum,u)=>sum+u.maxHp,0);$("health").textContent=`${String(hp).padStart(2,"0")} / ${String(maxHp).padStart(2,"0")}`;
  $("round-progress").style.width=`${Math.max(0,Math.min(100,(1-run.time/island.timeLimit)*100))}%`;
  $("message").textContent=paused?"行动暂停 · 所有单位停在原位。":run.message;
  const warningCount=run.warnings.length;$("aim-count").textContent=`敌方蓄势 ${warningCount}`;$("aim-copy").textContent=run.phase!=="live"?"等候部署":warningCount?"离开红色落点":"当前安全";
  $("pause").disabled=run.phase!=="live";$("pause").textContent=paused?"继续":"暂停";$("pause").setAttribute("aria-pressed",String(paused));
  $("order-hint").textContent=unit?`主控 ${unit.name} · WASD 移动，空格攻击；按住 E 在晶脉上采矿。`:"小队将在起航后跟随主控队员。";
  $("operator-name").dataset.active=unit?.id??"none";$("stage").dataset.phase=paused?"paused":run.phase;
  renderRoster();renderActions();renderTargets();renderOverlay();
  if(view){$("stage").dataset.engine=view.fallback?"flat":"three";$("engine-status").textContent=view.fallback?"ISLAND MAP / 2D MODE":"THREE.JS / SKY ISLANDS";const drawState={...run,active:unit};view.render(drawState,"inspect");}
}
function doAction(action){if(paused||run.phase!=="live")return;const before=run;const next=act(run,action);if(next===before)return;
  if(next.kills>before.kills)sound(next.phase==="won"?"win":"kill");else if(next.phase!==before.phase)sound(next.phase==="lost"?"loss":"rune");else sound(action==="dash"?"dodge":action==="attack"?"slash":"cast");
  run=next;if(run.phase==="won"){run.record=Math.max(run.record,run.score);try{localStorage.setItem(SAVE_KEY,String(run.record));}catch{}}render();
}
function reset(){let record=run.record;try{record=Math.max(record,Number(localStorage.getItem(SAVE_KEY))||0);}catch{}run=create();run.record=record;paused=false;held.x=held.y=0;held.mine=false;held.attack=false;targetPoint=null;renderedRoster="";render();}
function setDirection(x,y){held.x=x;held.y=y;targetPoint=null;}
function onCell(x,y){if(run.phase!=="live"||paused)return;targetPoint={x,y};}

view=createView($("world"),$("fallback"),onCell);
$("deploy").addEventListener("click",()=>{run=start(run);sound("rune");render();});$("again").addEventListener("click",reset);$("reset").addEventListener("click",reset);
$("pause").addEventListener("click",()=>{if(run.phase==="live"){paused=!paused;held.x=held.y=0;held.mine=false;held.attack=false;targetPoint=null;render();}});
document.querySelectorAll("[data-action]").forEach(button=>{
  const action=button.dataset.action;
  if(button.dataset.hold){const input=button.dataset.hold;button.addEventListener("pointerdown",event=>{if(button.disabled)return;event.preventDefault();held[input]=true;button.setPointerCapture(event.pointerId);renderActions();});
    const release=()=>{held[input]=false;renderActions();};button.addEventListener("pointerup",release);button.addEventListener("pointercancel",release);button.addEventListener("lostpointercapture",release);
  }else button.addEventListener("click",()=>doAction(action));
});
document.querySelectorAll("[data-step]").forEach(button=>{
  const delta={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]}[button.dataset.step];
  const down=event=>{event.preventDefault();setDirection(delta[0],delta[1]);button.setPointerCapture?.(event.pointerId);};const up=()=>setDirection(0,0);
  button.addEventListener("pointerdown",down);button.addEventListener("pointerup",up);button.addEventListener("pointercancel",up);button.addEventListener("lostpointercapture",up);
});
const keyMap={arrowup:[0,-1],w:[0,-1],arrowdown:[0,1],s:[0,1],arrowleft:[-1,0],a:[-1,0],arrowright:[1,0],d:[1,0]};
window.addEventListener("keydown",event=>{
  if(event.target instanceof HTMLElement&&["INPUT","TEXTAREA","SELECT"].includes(event.target.tagName))return;const key=event.key.toLowerCase();
  if(keyMap[key]){setDirection(...keyMap[key]);event.preventDefault();return;}
  if(key==="p"){ $("pause").click();event.preventDefault();return;}if(key==="x"){reset();event.preventDefault();return;}
  if(key==="tab"&&run.phase==="live"&&!paused){const aliveCrew=run.crew.filter(hero=>hero.hp>0);const currentIndex=aliveCrew.findIndex(hero=>hero.id===run.activeId);const next=aliveCrew[(currentIndex+1)%aliveCrew.length];if(next)run=setActive(run,next.id);targetPoint=null;render();event.preventDefault();return;}
  if(key===" "){held.attack=true;event.preventDefault();return;}if(key==="shift"&&!event.repeat){doAction("dash");event.preventDefault();return;}
  if(key==="e"){held.mine=true;event.preventDefault();return;}if(key==="q"&&!event.repeat){doAction("guard");event.preventDefault();return;}if(key==="h"&&!event.repeat){doAction("heal");event.preventDefault();return;}
  if(key==="enter"&&!event.repeat){doAction("extract");event.preventDefault();}
});
window.addEventListener("keyup",event=>{const key=event.key.toLowerCase();if(keyMap[key]){setDirection(0,0);event.preventDefault();}if(key==="e"){held.mine=false;event.preventDefault();}if(key===" "){held.attack=false;event.preventDefault();}});
document.addEventListener("visibilitychange",()=>{if(document.hidden&&run.phase==="live"&&!paused){paused=true;held.x=held.y=0;held.mine=false;held.attack=false;targetPoint=null;render();}});
window.addEventListener("pagehide",()=>view?.dispose());
let lastTime=performance.now();let lastRender=0;
function frame(now){requestAnimationFrame(frame);const dt=Math.min(.08,(now-lastTime)/1000);lastTime=now;
  if(run.phase==="live"&&!paused){let dx=held.x,dy=held.y;if(targetPoint){const unit=active();if(unit){const vx=targetPoint.x-unit.x,vy=targetPoint.y-unit.y,d=Math.hypot(vx,vy);if(d<.19)targetPoint=null;else{dx=vx/d;dy=vy/d;}}else targetPoint=null;}
    const previous=run;run=tick(run,{dx,dy,mine:held.mine,attack:held.attack},dt);
    if(run.kills>previous.kills)sound("kill");else if(run.enemies.some(enemy=>previous.enemies.find(old=>old.id===enemy.id)?.hp>enemy.hp))sound("slash");
    if(run.phase==="lost")sound("loss");
  }
  if(now-lastRender>105){lastRender=now;render();}
}
render();requestAnimationFrame(frame);
