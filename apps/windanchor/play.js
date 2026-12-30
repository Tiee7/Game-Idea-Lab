import { sound } from "../sound.js";
import { createPeer } from "../partner.js";
import {
  beatPeriod,
  chooseUpgrade,
  command,
  create,
  islandNames,
  isBeat,
  restart,
  safeLoad,
  start,
  step,
  takeLoot,
  togglePause,
  validState,
} from "./game.js";
import { createView } from "./scene.js";

const $ = (id) => document.getElementById(id);
const canvas = $("world");
const stage = $("arena");
const saveKey = "windanchor-campaign-v1";
const bestKey = "windanchor-best-v1";
let state = restore() || create();
let best = readBest();
let view;
let fireHeld = false;
let pendingOrder = null;
let selectedTarget = null;
let replaceSlot = -1;
let aim = null;
let aimDirection = { x: 0, z: -1 };
let stick = { x: 0, z: 0, id: null, center: null };
let aimPointer = null;
let firePointer = null;
let keys = new Set();
let lastTime = performance.now();
let accumulator = 0;
let lastHud = 0;
let lastPersist = 0;
let seq = 0;
let lastSeq = 0;
let lastSync = 0;
let seat = -1;
let targetSignature = "";
let priorKills = state.kills;
let priorHp = state.hp;
let priorArmor = state.actor.armor;
let shotWasActive = false;

function restore() {
  try {
    const saved = safeLoad(localStorage.getItem(saveKey) || "");
    if (saved?.phase === "live") {
      saved.phase = "paused";
    }
    return saved;
  } catch {
    return null;
  }
}
function readBest() {
  try { return Number(localStorage.getItem(bestKey)) || 0; } catch { return 0; }
}
function persist() {
  if (net?.connected && !net.host) return;
  try { localStorage.setItem(saveKey, JSON.stringify(state)); } catch {}
}
function shareState() {
  if (!net.connected || !net.host || performance.now() - lastSync < 75) return;
  lastSync = performance.now();
  net.send({ type: "state", seq: ++seq, state });
}
function setMessage(value) {
  $("log").textContent = value;
}
function enemyName(enemy) {
  return enemy.kind === "bulwark" ? "岩甲破潮者" : enemy.kind === "glider" ? "掠风翼兽" : "雾礁斥候";
}
function targetId() {
  if (selectedTarget !== null && state.enemies.some((e) => e.id === selectedTarget && e.hp > 0)) return selectedTarget;
  const point = aim || { x: state.actor.x + aimDirection.x * 15, z: state.actor.z + aimDirection.z * 15 };
  return [...state.enemies].filter((e) => e.hp > 0).sort((a,b) =>
    Math.hypot(a.x - point.x,a.z - point.z) - Math.hypot(b.x - point.x,b.z - point.z))[0]?.id ?? null;
}
function issue(mode) {
  const id = mode === "focus" ? targetId() : null;
  if (net.connected && !net.host) {
    net.send({ type: "order", mode, targetId: id });
    setMessage(mode === "focus" ? "已将集火标记发给游侠。" : "已下达守点口令，翼阵回防风锚。");
    return;
  }
  pendingOrder = { mode, targetId: id };
}
function routeGraph() {
  const nodeX = [24,69,114];
  const core = `<circle class="route-core" cx="69" cy="55" r="8"/><text x="61" y="58">锚</text>`;
  const lines = [0,1,2].map((i) => `<path class="route-line" d="M${nodeX[i]} 14L69 55"/><circle class="route-node" cx="${nodeX[i]}" cy="14" r="6"/><text x="${nodeX[i]-4}" y="17">${String.fromCharCode(65+i)}</text>`).join("");
  $("route-graph").innerHTML = `<svg viewBox="0 0 138 110" aria-hidden="true">${lines}${core}</svg>`;
}
function bars(container, count, max, type) {
  const nodes = [];
  for (let i = 0; i < max; i++) {
    const bar = document.createElement("b");
    if (i < count) bar.className = "on";
    bar.setAttribute("aria-hidden", "true");
    nodes.push(bar);
  }
  container.replaceChildren(...nodes);
}
function inventoryMarkup() {
  const box = $("bag");
  box.replaceChildren(...Array.from({ length: 3 }, (_, i) => {
    const item = state.bag[i];
    const b = document.createElement("button");
    b.type = "button";
    b.className = `bag-slot ${item || ""} ${item ? "full" : ""} ${replaceSlot === i ? "selected" : ""}`;
    b.dataset.slot = String(i);
    b.textContent = item ? item === "alloy" ? "合金" : "辉玻" : `空位 ${i+1}`;
    b.setAttribute("aria-label", item ? `${i+1}号格 ${item === "alloy" ? "合金" : "辉玻"}` : `${i+1}号空位`);
    return b;
  }));
  const nearby = state.drops
    .map((item) => ({ ...item, distance: Math.hypot(item.x-state.actor.x,item.z-state.actor.z) }))
    .filter((item) => item.distance <= 5.2)
    .sort((a,b)=>a.distance-b.distance).slice(0,3);
  const loot = $("loot-list");
  loot.replaceChildren(...nearby.map((item) => {
    const row = document.createElement("div");
    row.className = "loot-pick";
    const name = document.createElement("span");
    name.textContent = `${item.kind === "alloy" ? "合金" : "辉玻"} · ${item.distance.toFixed(1)}m`;
    row.append(name);
    const action = document.createElement("button");
    action.type = "button";
    action.textContent = state.bag.length < 3 ? "未接近" : replaceSlot >= 0 ? `换第 ${replaceSlot+1} 格` : "选替换格";
    action.disabled = state.bag.length < 3 || replaceSlot < 0;
    action.onclick = () => {
      if (takeLoot(state,item.id,replaceSlot)) {
        replaceSlot = -1;
        refresh();
      }
    };
    row.append(action);
    return row;
  }));
  if (!nearby.length) {
    const hint=document.createElement("small");
    hint.className="loot-empty";
    hint.textContent=state.bag.length<3?"拾起敌人掉落的材料。":"靠近物资后选一格替换。";
    loot.append(hint);
  }
}
function upgradeMarkup() {
  const box = $("supply-options");
  const options = [
    ["wing", "增产翼阵", "合金 × 2", state.wingLevel >= 2 || count("alloy") < 2],
    ["rifle", "调校锚弩", "合金 × 1 · 辉玻 × 1", state.weaponLevel >= 2 || count("alloy") < 1 || count("glass") < 1],
    ["beacon", "修复风锚", "辉玻 × 1", state.hp >= state.hpMax || count("glass") < 1],
  ];
  box.replaceChildren(...options.map(([id,title,cost,disabled]) => {
    const b=document.createElement("button");
    b.type="button";
    b.disabled=disabled;
    b.dataset.upgrade=id;
    const name=document.createElement("b"); name.textContent=title;
    const price=document.createElement("small"); price.textContent=cost;
    b.append(name,price);
    b.onclick=()=>{
      if(net.connected&&!net.host) {
        if(net.send({type:"upgrade",choice:id})) setMessage("整备选择已发给房主。");
        else setMessage("指令暂未送达，请重试。");
        return;
      }
      if(chooseUpgrade(state,id)){ setMessage("整备完成，资源已经投入生产。"); persist(); refresh(); shareState(); sound("lock"); }
    };
    return b;
  }));
}
function count(kind) { return state.bag.filter((item)=>item===kind).length; }
function renderTargets() {
  const enemies=state.enemies.filter((e)=>e.hp>0);
  const signature=enemies.map((e)=>`${e.id}:${e.hp}`).join("|")+`/${selectedTarget}`;
  if(signature===targetSignature)return;
  targetSignature=signature;
  $("target-list").replaceChildren(...enemies.map((enemy)=>{
    const b=document.createElement("button");
    b.type="button";
    b.className=`target-choice ${selectedTarget===enemy.id?"selected":""}`;
    b.dataset.enemy=String(enemy.id);
    const label=document.createElement("span");label.textContent=enemyName(enemy);
    const hp=document.createElement("small");hp.textContent=`装甲 ${enemy.hp}`;
    b.append(label,hp);
    b.onclick=()=>{selectedTarget=enemy.id;targetSignature="";renderTargets();};
    return b;
  }));
}
function refresh() {
  stage.dataset.phase=state.phase;
  stage.dataset.wave=String(state.wave+1);
  stage.dataset.island=String(state.island);
  stage.dataset.mode=state.mode;
  stage.dataset.crew=net.connected?"2":"1";
  stage.dataset.actor=`${state.actor.x.toFixed(2)},${state.actor.z.toFixed(2)}`;
  stage.dataset.enemies=String(state.enemies.filter((e)=>e.hp>0).length);
  stage.dataset.beat=isBeat(state)?"perfect":"wait";
  $("core-value").textContent=`${state.hp} / ${state.hpMax}`;
  bars($("core-bars"),state.hp,state.hpMax,"core");
  bars($("armor-bars"),state.actor.armor,3,"armor");
  $("island-name").textContent=islandNames[state.island];
  $("wave-label").textContent=`WAVE ${String(state.wave+1).padStart(2,"0")} / 09`;
  $("mode-label").textContent=state.mode==="focus"?"集火": "守点";
  $("score").textContent=String(state.score).padStart(6,"0");
  $("best").textContent=best?String(best).padStart(6,"0"):"000000";
  $("phase-status").textContent=state.phase==="live"?"攻势进行中":state.phase==="intermission"?"岛间整备":state.phase==="paused"?"调度暂停":state.phase==="won"?"战役完成":state.phase==="lost"?"防线失守":"准备部署";
  const copy=state.phase==="ready"?"读出敌群路线，准备在雾灯岛接下第一波。"
    :state.phase==="paused"?"调度已经冻结。继续后，敌群和风场都会从原位恢复。"
    :state.phase==="intermission"?"选择翼阵、锚弩或风锚整备；也可以保留材料。下一波将转入新的岛屿航道。"
    :state.phase==="won"?`九波守备完成。得分 ${state.score}，最高纪录已保存。`
    :state.phase==="lost"?`${state.reason}。从雾灯岛重新组织守备。`:"";
  $("state-copy").textContent=copy;
  $("state-title").textContent=state.phase==="ready"?"接下风锚守备":state.phase==="paused"?"战术暂停":state.phase==="intermission"?`${islandNames[state.island]}已守住`:state.phase==="won"?"三岛九波，信标仍在":"风锚防线失守";
  $("state-kicker").textContent=state.phase==="intermission"?`ISLAND ${String(state.island+1).padStart(2,"0")} · SUPPLY WINDOW`:`OPERATION 055 · ISLE ${String(state.island+1).padStart(2,"0")}`;
  $("launch").textContent=state.phase==="ready"?"开始守备":state.phase==="paused"?"继续守备":state.phase==="intermission"?"投入下一波":state.phase==="won"?"新开战役":"重试战役";
  $("launch").disabled=net.connected&&!net.host;
  $("veil").hidden=state.phase==="live";
  $("pause").disabled=!(["live","paused"].includes(state.phase))||(net.connected&&!net.host);
  $("pause").textContent=state.phase==="paused"?"继续　P":"暂停　P";
  $("restart").disabled=net.connected&&!net.host;
  $("focus-command").classList.toggle("active",state.mode==="focus");
  $("guard-command").classList.toggle("active",state.mode==="guard");
  $("focus-command").disabled=$("guard-command").disabled=state.phase!=="live"||state.orderCD>0;
  renderTargets();
  inventoryMarkup();
  upgradeMarkup();
  if(state.messageTime>0) $("toast").textContent=state.message;
  $("toast").classList.toggle("on",state.messageTime>0);
  const phase=(state.time%beatPeriod)/beatPeriod;
  $("beat-fill").style.width=`${phase*100}%`;
  $("beat-fill").classList.toggle("window",isBeat(state));
  $("beat-state").textContent=isBeat(state)?"齐射窗口":"等待下一拍";
  $("beat-state").classList.toggle("perfect",isBeat(state));
  $("heat-fill").style.width=`${state.actor.heat/state.heatLimit*100}%`;
  $("heat-fill").classList.toggle("jammed",state.actor.jam>0);
  $("heat-state").textContent=state.actor.jam>0?"散热中":state.actor.heat>.78?"热量偏高":"顺发";
  $("heat-state").classList.toggle("jammed",state.actor.jam>0);
  $("hazard-label").hidden=state.hazard.stage==="idle";
  $("hazard-label").dataset.active=String(state.hazard.stage==="active");
  $("hazard-label").textContent=state.hazard.stage==="active"?"侧风推移中 · 离开亮线":"侧风预告 · 离开亮线";
  routeGraph();
  setMessage(state.message || (state.mode==="focus"?"翼阵已锁定集火目标。":"左侧虚线是预告路线，翼阵齐射会同步改变两架翼艇。"));
}

function inputForFrame() {
  if(net.connected && !net.host) return {};
  const moveX=stick.id!==null?stick.x:Number(keys.has("KeyD")||keys.has("ArrowRight"))-Number(keys.has("KeyA")||keys.has("ArrowLeft"));
  const moveZ=stick.id!==null?stick.z:Number(keys.has("KeyS")||keys.has("ArrowDown"))-Number(keys.has("KeyW")||keys.has("ArrowUp"));
  const order=pendingOrder;
  pendingOrder=null;
  const fallback={x:state.actor.x+aimDirection.x*18,z:state.actor.z+aimDirection.z*18};
  return { moveX,moveZ,fire:fireHeld||keys.has("Space"),aimX:(aim||fallback).x,aimZ:(aim||fallback).z,order:order?.mode,targetId:order?.targetId };
}

function keyDown(event) {
  if(event.target.closest?.("button,input,textarea,summary,select,.partner")) return;
  if(["Space","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(event.code)) event.preventDefault();
  if(event.repeat) return;
  keys.add(event.code);
  if(event.code==="KeyQ") issue("focus");
  else if(event.code==="KeyE") issue("guard");
  else if(event.code==="KeyP") {
    if((!net.connected||net.host)&&togglePause(state)) { persist(); refresh(); }
  } else if(event.code==="KeyR") {
    if(!net.connected||net.host) { restart(state,Date.now()>>>0);persist();refresh();shareState(); }
  } else if(event.code==="Digit1"||event.code==="Digit2") {
    const enemies=state.enemies.filter((e)=>e.hp>0);
    selectedTarget=enemies[Number(event.code==="Digit2")%Math.max(enemies.length,1)]?.id??selectedTarget;
    refresh();
  }
}
function keyUp(event) { keys.delete(event.code); }
function pointerAim(event) {
  const point=view?.aimPoint(event.clientX,event.clientY);
  if(point) {
    aim=point;
    const dx=point.x-state.actor.x,dz=point.z-state.actor.z,len=Math.hypot(dx,dz)||1;
    aimDirection={x:dx/len,z:dz/len};
  }
  const rect=stage.getBoundingClientRect();
  $("reticle").style.left=`${event.clientX-rect.left}px`;
  $("reticle").style.top=`${event.clientY-rect.top}px`;
}
function updateStick(event) {
  if(stick.id!==event.pointerId||!stick.center) return;
  const dx=event.clientX-stick.center.x,dy=event.clientY-stick.center.y;
  const length=Math.hypot(dx,dy)||1, scale=Math.min(1,34/length);
  stick.x=dx/34*scale;
  stick.z=dy/34*scale;
  const knob=$("move-pad").querySelector("b");
  knob.style.transform=`translate(${stick.x*29}px,${stick.z*29}px)`;
}

const net=createPeer({
  id:"windanchor",
  tip:"房主扮演游侠，同伴独立控制翼阵集火/守点与岛间整备。房主模拟战场并同步状态；双方需要可直连的浏览器。",
  open(host) {
    seat=host?0:1;
    selectedTarget=null;
    if(host) { const saved=restore(); if(saved)state=saved; }
    else state=create();
    $("role").textContent=host?"游侠 · 房主":"战术官 · 同伴";
    $("net-state").textContent="已连接";
    refresh();
    persist();
  },
  close() {
    seat=-1;
    $("role").textContent="单人指挥";
    $("net-state").textContent="本机";
    if(state.phase==="live")togglePause(state);
    refresh();
  },
  receive(message) {
    if(net.host) {
      if(message?.type==="order"&&["focus","guard"].includes(message.mode)) command(state,message.mode,Number.isSafeInteger(message.targetId)?message.targetId:null);
      else if(message?.type==="upgrade"&&typeof message.choice==="string"&&chooseUpgrade(state,message.choice)) {
        persist();
        refresh();
        shareState();
      }
    } else if(message?.type==="state"&&Number.isSafeInteger(message.seq)&&message.seq>lastSeq&&message.state&&Number.isInteger(message.state.wave)) {
      if(!validState(message.state))return;
      lastSeq=message.seq;
      state=message.state;
      targetSignature="";
      if(state.phase==="won"&&state.score>best) saveRecord(state.score);
      refresh();
    }
  },
});

function saveRecord(score) {
  best=Math.max(best,score);
  try { localStorage.setItem(bestKey,String(best)); } catch {}
}

$("launch").onclick=()=>{
  if(net.connected&&!net.host)return;
  if(state.phase==="won"||state.phase==="lost")restart(state,Date.now()>>>0);
  start(state);
  persist();
  refresh();
  sound("lock");
};
$("pause").onclick=()=>{
  if(net.connected&&!net.host)return;
  if(togglePause(state)) { persist();refresh(); }
};
$("restart").onclick=()=>{ if(net.connected&&!net.host)return;restart(state,Date.now()>>>0);persist();refresh();shareState(); };
$("focus-command").onclick=()=>issue("focus");
$("guard-command").onclick=()=>issue("guard");
$("bag").onclick=(event)=>{
  const slot=event.target.closest?.("[data-slot]");
  if(slot&&state.bag[Number(slot.dataset.slot)]){replaceSlot=Number(slot.dataset.slot);inventoryMarkup();}
};
$("online").onclick=()=>{
  const details=document.querySelector("details.partner");
  if(details){details.open=!details.open;details.scrollIntoView({block:"nearest",behavior:"smooth"});}
};

canvas.addEventListener("pointermove",(event)=>{
  if(event.pointerType==="mouse") pointerAim(event);
});
canvas.addEventListener("pointerdown",(event)=>{
  if(event.pointerType!=="mouse") return;
  event.preventDefault();
  pointerAim(event);
  canvas.setPointerCapture(event.pointerId);
  if(event.button===0)fireHeld=true;
});
canvas.addEventListener("pointerup",(event)=>{
  if(event.pointerType==="mouse"&&event.button===0)fireHeld=false;
});
canvas.addEventListener("pointercancel",()=>{fireHeld=false;});
$("move-pad").addEventListener("pointerdown",(event)=>{
  if(event.pointerType==="mouse")return;
  event.preventDefault();
  stick.id=event.pointerId;
  const rect=$("move-pad").getBoundingClientRect();
  stick.center={x:rect.left+rect.width/2,y:rect.top+rect.height/2};
  $("move-pad").setPointerCapture(event.pointerId);
  updateStick(event);
});
$("move-pad").addEventListener("pointermove",updateStick);
function clearStick(event) {
  if(stick.id!==event.pointerId)return;
  stick={x:0,z:0,id:null,center:null};
  $("move-pad").querySelector("b").style.transform="";
}
$("move-pad").addEventListener("pointerup",clearStick);
$("move-pad").addEventListener("pointercancel",clearStick);
$("aim-pad").addEventListener("pointerdown",(event)=>{
  if(event.pointerType==="mouse")return;
  event.preventDefault();
  aimPointer=event.pointerId;
  $("aim-pad").setPointerCapture(event.pointerId);
  updateAimPad(event);
});
$("aim-pad").addEventListener("pointermove",(event)=>{if(event.pointerId===aimPointer)updateAimPad(event);});
function updateAimPad(event) {
  const rect=$("aim-pad").getBoundingClientRect();
  const dx=(event.clientX-(rect.left+rect.width/2))/(rect.width/2);
  const dz=(event.clientY-(rect.top+rect.height/2))/(rect.height/2);
  const len=Math.hypot(dx,dz)||1;
  aimDirection={x:dx/len,z:dz/len};
  $("aim-pad").querySelector("i").style.transform=`translate(${dx/len*23}px,${dz/len*23}px)`;
  aim={x:state.actor.x+aimDirection.x*18,z:state.actor.z+aimDirection.z*18};
}
function clearAim(event) {
  if(event.pointerId!==aimPointer)return;
  aimPointer=null;
  $("aim-pad").querySelector("i").style.transform="";
}
$("aim-pad").addEventListener("pointerup",clearAim);
$("aim-pad").addEventListener("pointercancel",clearAim);
$("fire").addEventListener("pointerdown",(event)=>{event.preventDefault();firePointer=event.pointerId;fireHeld=true;$("fire").setPointerCapture(event.pointerId);});
function clearFire(event){if(firePointer!==event.pointerId)return;firePointer=null;fireHeld=false;}
$("fire").addEventListener("pointerup",clearFire);
$("fire").addEventListener("pointercancel",clearFire);
document.addEventListener("keydown",keyDown);
document.addEventListener("keyup",keyUp);
window.addEventListener("blur",()=>{keys.clear();fireHeld=false;stick={x:0,z:0,id:null,center:null};if(state.phase==="live"&&(!net.connected||net.host)){togglePause(state);persist();refresh();shareState();}});
document.addEventListener("visibilitychange",()=>{if(document.hidden&&state.phase==="live"&&(!net.connected||net.host)){togglePause(state);persist();refresh();shareState();}});

try {
  view=createView(canvas);
  $("engine-mark").textContent="THREE.JS · SHOULDER VIEW";
  $("launch").disabled=false;
  stage.dataset.phase=state.phase;
  refresh();
} catch(error) {
  stage.dataset.phase="error";
  $("state-title").textContent="三维战场未能载入";
  $("state-copy").textContent="浏览器没有可用的 WebGL 画布。请在支持 WebGL 2 的现代浏览器中打开。";
  $("launch").disabled=true;
  setMessage(String(error?.message||error).slice(0,160));
}

function frame(now) {
  const delta=Math.min(0.1,Math.max(0,(now-lastTime)/1000));
  lastTime=now;
  accumulator=Math.min(0.1,accumulator+delta);
  if(view&&state.phase==="live") {
    while(accumulator>=1/60) {
      step(state,inputForFrame(),1/60);
      accumulator-=1/60;
    }
  } else accumulator=0;
  if(view) view.draw(state,aim,now);
  stage.dataset.enemies=String(state.enemies.filter((e)=>e.hp>0).length);
  stage.dataset.actor=`${state.actor.x.toFixed(2)},${state.actor.z.toFixed(2)}`;
  stage.dataset.time=state.time.toFixed(2);
  stage.dataset.beat=isBeat(state)?"perfect":"wait";
  stage.dataset.hazard=state.hazard.stage;
  const heatPercent=state.actor.heat/state.heatLimit*100;
  $("heat-fill").style.width=`${heatPercent}%`;
  $("heat-fill").classList.toggle("jammed",state.actor.jam>0);
  $("heat-state").textContent=state.actor.jam>0?"散热中":state.actor.heat>.78?"热量偏高":"顺发";
  $("heat-state").classList.toggle("jammed",state.actor.jam>0);
  $("hazard-label").hidden=state.hazard.stage==="idle";
  $("hazard-label").dataset.active=String(state.hazard.stage==="active");
  $("hazard-label").textContent=state.hazard.stage==="active"?"侧风推移中 · 离开亮线":"侧风预告 · 离开亮线";
  if(state.kills>priorKills)sound("kill");
  if(state.hp<priorHp||state.actor.armor<priorArmor)sound("hurt");
  const shotActive=state.actor.shotFlash>0;
  if(shotActive&&!shotWasActive)sound("shot");
  priorKills=state.kills;
  priorHp=state.hp;
  priorArmor=state.actor.armor;
  shotWasActive=shotActive;
  if(now-lastHud>90) {
    lastHud=now;
    if(state.phase==="won"&&state.score>best){saveRecord(state.score);persist();}
    if(state.phase!=="live"||state.messageTime>0)refresh();
    else {
      $("core-value").textContent=`${state.hp} / ${state.hpMax}`;
      bars($("core-bars"),state.hp,state.hpMax,"core");
      bars($("armor-bars"),state.actor.armor,3,"armor");
      $("score").textContent=String(state.score).padStart(6,"0");
      renderTargets();
      inventoryMarkup();
      $("mode-label").textContent=state.mode==="focus"?"集火":"守点";
      $("focus-command").disabled=$("guard-command").disabled=state.orderCD>0;
      $("beat-fill").style.width=`${(state.time%beatPeriod)/beatPeriod*100}%`;
      $("beat-fill").classList.toggle("window",isBeat(state));
      $("beat-state").textContent=isBeat(state)?"齐射窗口":"等待下一拍";
      $("beat-state").classList.toggle("perfect",isBeat(state));
      $("toast").classList.toggle("on",state.messageTime>0);
      if(state.messageTime>0)$("toast").textContent=state.message;
    }
    if(state.phase!=="live"||now-lastPersist>800) { persist();lastPersist=now; }
    shareState();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
