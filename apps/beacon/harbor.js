import * as T from "../vendor/three.module.min.js";
import { buildQuay, loadMaterials } from "./quay.js";
import { batch, halo } from "../three-shapes.js";
import { createCarbine } from "./carbine.js";
import { distance, cover, aimed, bearing, visible, clamp, pad } from "./game.js";

const PI=Math.PI, axisY=new T.Vector3(0,1,0);
const dark=0x17232b, pearl=0xb0b6ad, brass=0xff6e21;
const armor=new T.MeshStandardMaterial({roughness:.47,metalness:.31});
const unlit=new T.MeshBasicMaterial({toneMapped:false});
const cylinder=new T.CylinderGeometry(.5,.5,1,12);
const round=new T.SphereGeometry(.5,14,8);
const torus=new T.TorusGeometry(.231,.043,6,20);
function mesh(root,geo,mat,x=0,y=0,z=0) {
  const m=new T.Mesh(geo,mat);
  m.position.set(x,y,z);
  root.add(m);
  return m;
}
function glow(root,map,color,size,x,y,z) {
  const glow=new T.Sprite(new T.SpriteMaterial({
    map, color, transparent:true,depthWrite:false, blending:T.AdditiveBlending,toneMapped:false
  }));
  glow.position.set(x,y,z);
  glow.scale.setScalar(size);
  root.add(glow);
  return glow;
}

function makeDrone(scene,map,base) {
  const rig=new T.Group();
  if(!base) {
    const b=batch(rig);
    b.add(round,armor,dark,[0,0,0],[.91,.55,.61]);
    for(const sign of [-1,1]) {
      b.box(armor,pearl,.16*sign,.11,.03,.42,.19,.48,[0,.22*sign,-.16*sign]);
      b.box(armor,brass,.22*sign,.18,.088,.125,.1,.38,[0,0,-.16*sign]);
      b.box(armor,dark,sign*.31,-.06,.193,.127,.135,.27);
      b.box(unlit,0xff4b12,sign*.311,-.045,.331,.093,.039,.021);
      b.rod(armor,dark,[sign*.15,-.11,0],[sign*.29,-.35,-.06],.032,true);
      b.rod(armor,dark,[sign*.29,-.35,-.13],[sign*.29,-.35,.06],.034,true);
      for(const front of [-1,1]){
        const x=sign*.56,z=.335*front,h=front===1?.054:.194;
        b.rod(armor,dark,[sign*.21,.061,0],[x,h,z],.086);
        b.add(torus,armor,dark,[x,h,z],[1,1,1],[PI/2,0,0]);
        b.add(torus,armor,pearl,[x,h+.028,z],[.99,.99,.99],[PI/2,0,0]);
        b.add(cylinder,armor,0x364049,[x,h,z],[.13,.17,.13]);
        b.add(cylinder,unlit,brass,[x,h-.082,z],[.107,.024,.107]);
        b.add(cylinder,armor,0x48545c,[x,h,z],[.423,.017,.423]);
        for(let j=-3;j<=3;j++)b.box(armor,dark,x+j*.044,h+.031,z,.013,.024,.34);
      }
    }
    b.add(cylinder,armor,dark,[0,-.023,.244],[.336,.243,.336],[PI/2,0,0]);
    b.add(cylinder,armor,brass,[0,-.023,.37],[.254,.045,.254],[PI/2,0,0]);
    b.add(cylinder,unlit,0xff2615,[0,-.023,.394],[.193,.05,.193],[PI/2,0,0]);
    b.add(cylinder,unlit,0xfff7c9,[0,-.023,.42],[.123,.019,.123],[PI/2,0,0]);
    b.finish();
    for(const group of rig.children) group.castShadow=false;
  } else {
    for(const part of base.rig.children) if(part.isInstancedMesh)rig.add(part.clone());
  }
  const eye=glow(rig,map,0xff3717,1.2,0,-.023,.46);
  const flare=glow(rig,map,0xffb349,2,0,0,.52);
  const shadow=mesh(scene,new T.PlaneGeometry(3.5,2.4),
    new T.MeshBasicMaterial({map,transparent:true,color:0x06090f,depthWrite:false,opacity:1.8}));
  shadow.rotation.x=-PI/2;
  const beam=mesh(scene,cylinder,new T.MeshBasicMaterial({color:0xff2814,toneMapped:false}));
  const mark=mesh(scene,new T.RingGeometry(.95,1.015,36),beam.material);
  mark.rotation.x=-PI/2;
  scene.add(rig);
  function paint(d,s) {
    rig.visible=shadow.visible=!!d;
    mark.visible=beam.visible=!!d?.lock;
    if(!d)return;
    rig.position.set(d.x,1.61+Math.sin(3.1*s.time+d.id*5.4)*.106,-d.z);
    rig.rotation.set(.074*Math.cos(2*s.time+1),Math.PI-bearing(d,s.player),d.flash*.7+.096*Math.sin(3*s.time+d.id),"YXZ");
    shadow.position.set(d.x,.033,-d.z);
    eye.scale.setScalar(d.lock?1.84:.73); flare.visible=d.flash>0;flare.material.opacity=d.flash*8;
    if(d.lock) {
      const a=rig.position.clone(),b=new T.Vector3(d.lock.x,.037,-d.lock.z);
      mark.position.copy(b);
      beam.position.lerpVectors(a,b,.5);
      beam.scale.set(.025,a.distanceTo(b),.025);
      beam.quaternion.setFromUnitVectors(axisY,b.sub(a).normalize());
    }
  }
  return {rig,paint};
}
function effects(scene,halo) {
  const motes=[];
  for(let n=0;n<3;n++){
    const geo=new T.BoxGeometry(.026,.026,.16);
    const flash=glow(scene,halo,0xff8a31,4,0,0,0);
    const spark=new T.InstancedMesh(geo,unlit,38),obj=new T.Object3D();
    for(let i=0;i<spark.count;i++)spark.setColorAt(i,new T.Color(i%3?0xffaf46:0xfff8de));
    spark.frustumCulled=false;scene.add(spark);
    motes.push(e=>{
      flash.visible=spark.visible=!!e;
      if(!e)return;
      const t=.56-e.life;
      flash.position.set(e.x,1.55,-e.z);
      flash.material.opacity=Math.min(1,2*e.life)*1.46;flash.scale.setScalar(6*e.life+.65);
      for(let i=0;i<spark.count;i++){
        const a=i*42.53,k=1+(i%11)/3;
        obj.position.set(e.x+Math.cos(a)*t*k,1.55+Math.sin(i*2.05)*t*k+t*(2-6*t),-e.z+Math.sin(a)*t*k);
        obj.rotation.set(Math.sin(i),a+t*6,0);obj.scale.setScalar(e.life*2);
        obj.updateMatrix();spark.setMatrixAt(i,obj.matrix);
      }
      spark.instanceMatrix.needsUpdate=true;
    });
  }
  return s=>{
    const bits=s.effects.filter(e=>e.type==='burst');
    motes.forEach((m,i)=>m(bits[i]));
  };
}
function medBay(scene,map) {
  const rig=new T.Group();
  const mat=new T.MeshBasicMaterial({color:0x44ffce,toneMapped:false});
  for(const size of [[1.3,.025,.36],[.36,.026,1.3]])mesh(rig,new T.BoxGeometry(...size),mat);
  const circle=mesh(rig,new T.RingGeometry(1.27,1.34,48),mat);
  circle.rotation.x=-PI/2;
  const mist=glow(rig,map,0x49ffbb,3.2,0,.14,0);
  rig.position.set(pad.x,.026,-pad.z);scene.add(rig);
  return s=>{rig.visible=s.repair;mist.material.opacity=.31+.1*Math.sin(s.time*4)};
}
function hud(canvas){
  const layer=document.createElement("canvas");
  layer.id="visor";layer.setAttribute("aria-hidden","true");
  layer.width=1200;layer.height=720;
  canvas.after(layer);
  const c=layer.getContext("2d"),cx=600,cy=360;
  const gold="#ffc371",white="#f4f7f2",mint="#85ffe0";
  function label(value,size,x,y,color=white,align="left"){
    c.fillStyle=color;c.font="bold "+size+"px monospace";c.textAlign=align;c.fillText(value,x,y);
  }
  function line(x,y,x1,y1,w,color) {
    c.lineWidth=w;c.strokeStyle=color;
    c.beginPath();c.moveTo(x,y);c.lineTo(x1,y1);c.stroke();
  }
  function dot(x,y,r,col){
    c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,2*PI);c.fill();
  }
  const vignette=c.createRadialGradient(cx,cy,245,cx,cy,691);
  vignette.addColorStop(0,"#050c1500");vignette.addColorStop(1,"#040c167d");
  return (s,ads)=>{
    const {player:p}=s;
    c.clearRect(0,0,1200,720);
    c.fillStyle=vignette;c.fillRect(0,0,1200,720);
    if(s.damage||s.heal){
      c.strokeStyle=s.damage?'#ed422d':'#4cffe4';c.lineWidth=16;
      c.shadowColor=c.strokeStyle;c.shadowBlur=78;
      c.globalAlpha=s.damage?s.damage*1.9:s.heal;
      c.strokeRect(0,0,1200,720); c.shadowBlur=0;c.globalAlpha=1;
    }
    c.save(); c.translate(108,109);dot(0,0,79,"#08131ac9");
    c.strokeStyle="#ffffff64";c.lineWidth=1.4;c.stroke();
    c.beginPath();c.moveTo(0,0);c.arc(0,0,78,-PI*.739,-PI*.261);c.closePath();c.fillStyle="#8ce4dc25";c.fill();
    c.rotate(-p.angle);c.fillStyle="#7995a5";
    for(const [x,z,r,f] of cover)c.fillRect(x*4,-f*4,(r-x)*4,(f-z)*4);
    if(s.repair)label("+",22,pad.x*4,-pad.z*4+7,mint,"center");
    for(const d of s.drones)dot(d.x*4,-d.z*4,d.lock?6:4.3,d.lock?white:"#ff6844");
    dot(p.x*4,-p.z*4,6,mint);line(p.x*4,-p.z*4,p.x*4+Math.sin(p.angle)*15,-p.z*4-Math.cos(p.angle)*15,3,mint);
    c.restore();
    c.fillStyle="#0b171fdc"; c.fillRect(975,34,190,44);
    label("WAVE",18,993,63,gold);
    label("0"+s.wave+" / 03",21,1147,64,white,"right");
    c.fillStyle="#0b171fd5";c.fillRect(34,626,244,60);c.fillRect(34,626,5,60);
    label("+",33,49,668,mint);label(String(s.hp).padStart(3,"0"),31,77,667);
    for(let j=0;j<10;j++){
      c.fillStyle=s.hp>j*10?(s.hp<32?"#ff624a":mint):"#5c6c77";c.fillRect(150+j*11.3,648,8,17);
    }
    const gap=10+s.burst*124;
    const target=aimed(s);
    for(const k of [-1,1]){
      const color=target?gold:white;
      if(ads<.5){
        for(const [w,col] of [[5,"#08141b9e"],[2.6,color]]){
          line(cx+k*gap,cy,cx+k*(gap+14),cy,w,col);
          line(cx,cy+k*gap,cx,cy+k*(gap+14),w,col);
        }
      }
      if(s.hit)for(const u of [-1,1])line(cx+12*k,cy+12*u,cx+26*k,cy+26*u,4,"#ff5c36");
    }
    if(ads<.45)dot(cx,cy,2.5,white);
    const locks=s.drones.filter(d=>d.lock && distance(d.lock,p)<1.05 && visible(p,d));
    if(locks.length) {
      const d=locks.reduce((a,b)=>a.charge<b.charge?a:b),a=bearing(p,d)-p.angle;
      c.save();c.translate(cx,cy);c.rotate(a);
      c.lineWidth=6;c.strokeStyle="#ff4a32";
      c.beginPath();c.arc(0,0,114,-1.91,-1.23);c.stroke();c.restore();
      c.fillStyle="#410d0fdc";c.fillRect(cx-100,107,200,35);
      label('锁定  /  横移',20,cx,132,"#ffd3af","center");
    }
    if(s.reload||s.between||s.heal) {
      c.fillStyle="#0c171de6";c.fillRect(480,462,240,46);
      label(s.reload?"更换弹匣":s.heal?"装甲已修复":"下一波即将抵达",21,cx,493,mint,"center");
      if(s.reload)line(480,506,480+240*(1-s.reload/1.3),506,4,gold);
    }
  };
}
// Software WebGL is fill-rate limited. Keep the depth of the last stationary view
// so moving drones can still pass behind cargo while the quay stays cached.
function scenePainter(renderer, scene, camera, slow) {
  if (!slow) return () => renderer.render(scene, camera);
  const quay = new T.Scene();
  quay.background = scene.background;
  quay.backgroundIntensity=scene.backgroundIntensity;
  quay.backgroundRotation.copy(scene.backgroundRotation);
  quay.fog=scene.fog;
  scene.background=null;
  for(const node of [...scene.children]){
    if(node.isLight) scene.add(node.clone());
    quay.add(node);
  }
  const depthTexture=new T.DepthTexture(1,1);
  const target=new T.WebGLRenderTarget(1,1,{depthTexture,generateMipmaps:false,
    type:renderer.extensions.has('EXT_color_buffer_float') ? T.HalfFloatType : T.UnsignedByteType});
  const screen=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{backdrop:{value:target.texture},distances:{value:depthTexture}},
    depthFunc:T.AlwaysDepth,
    vertexShader:'varying vec2 tex; void main(){tex=uv; gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`uniform sampler2D backdrop;
      uniform sampler2D distances;
      varying vec2 tex;
      void main(){
        gl_FragDepth=texture2D(distances,tex).r;
        gl_FragColor=texture2D(backdrop,tex);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  screen.frustumCulled=false;
  screen.renderOrder=-100;
  scene.add(screen);
  let last="";
  renderer.domElement.addEventListener("webglcontextrestored",()=>{last=""});
  return ()=>{
    const {width,height}=renderer.domElement;
    const {x,y,z}=camera.position;
    const {x:pitch,y:yaw,z:roll}=camera.rotation;
    const view=[x,y,z,pitch,yaw,roll,camera.fov.toFixed(2),width].join();
    if(view!==last){
      target.setSize(width,height);
      renderer.setRenderTarget(target);
      renderer.render(quay,camera);
      renderer.setRenderTarget(null);
      last=view;
    }
    renderer.render(scene,camera);
  };
}

export async function harbor(canvas,gl) {
  const renderer=new T.WebGLRenderer({canvas,context:gl,antialias:false,alpha:false});
  const debug=gl.getExtension("WEBGL_debug_renderer_info");
  const slow=!!(debug && /swiftshader|llvmpipe/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)));
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=slow?T.BasicShadowMap:T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
  canvas.addEventListener("webglcontextrestored",()=>{renderer.shadowMap.needsUpdate=true});
  const width=slow?824:Math.round(clamp(canvas.clientWidth*devicePixelRatio,960,1720));
  renderer.setSize(width,Math.round(width*.6),false);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(63,5/3,.045,140);
  const textures=await loadMaterials(slow);
  buildQuay(scene,textures,slow);
  const paintView=scenePainter(renderer,scene,camera,slow);
  const map=halo(),drone=makeDrone(scene,map);
  const drones=[drone,makeDrone(scene,map,drone),makeDrone(scene,map,drone)];
  const medic=medBay(scene,map),explosions=effects(scene,map);
  const weapon=createCarbine(),drawHUD=hud(canvas);
  let time=0,ads=0,quality=1,hot=0;
  const maxRate=1;
  const still=slow || matchMedia("(prefers-reduced-motion:reduce)").matches;
  const flash=new T.PointLight(0xff9940,0,8);
  scene.add(flash);
  return (s,focus=false)=>{
    const dt=clamp(s.time-time,0,.1);time=s.time;
    if(s.status==='running' && dt>.043 && ++hot>10){
      quality=Math.max(slow?.62:.73,quality*.84);
      hot=0;
    }
    if(s.status!=='running'){quality=1;hot=0}
    const size=Math.round(width*(s.status==='running'?Math.min(quality,maxRate):1));
    if(canvas.width!==size)renderer.setSize(size,Math.round(size*.6),false);
    const p=s.player;
    ads=s.status==='ready'?0:ads+(Number(focus&&!s.reload)-ads)*(1-Math.exp(-dt*17));
    const bob=still?0:Math.sin(s.steps*2)*.016;
    camera.position.set(p.x,1.61+bob,-p.z);
    camera.rotation.set((p.pitch||0)+(still?0:s.burst*.088),-p.angle,still?0:s.damage*.023,"YXZ");
    camera.fov=63-ads*22;camera.updateProjectionMatrix();
    flash.position.copy(camera.position);flash.intensity=s.burst*480;
    drones.forEach((o,i)=>o.paint(s.drones[i],s));
    medic(s);explosions(s);
    paintView();
    weapon(renderer,s,dt,ads);
    drawHUD(s,ads);
  };
}
