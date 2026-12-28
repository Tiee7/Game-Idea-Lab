import * as T from "../vendor/three.module.min.js";
import {batch,halo} from "../three-shapes.js";
import {possible,row,neighbors,front} from "./game.js";
const ink=0x15202a, steel=0x495868, amber=0xffb449, mint=0x5ef7d2, red=0xed4c33;
const V=T.Vector3;
function paintSurface() {
  const c=document.createElement('canvas');c.width=c.height=512;
  const ctx=c.getContext('2d');
  let r=1054;const rand=()=>((r=Math.imul(r,16807)>>>0)/4294967296);
  ctx.fillStyle='#d8d9db';ctx.fillRect(0,0,512,512);
  for(let i=0;i<27000;i++) {
    ctx.fillStyle=rand()<.55?'#181e2821':'#f8fcff63';
    ctx.fillRect(rand()*512,rand()*512,.6+rand()*5,rand()*5);
  }
  for(let j=0;j<80;j++){
    ctx.fillStyle='#17354729';ctx.fillRect(rand()*512,rand()*512,rand()*122,1.2);
  }
  const surface=new T.CanvasTexture(c);
  surface.colorSpace=T.SRGBColorSpace;
  return surface;
}
export function createMap(canvas) {
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:true});
  const render=gl?new T.WebGLRenderer({canvas,context:gl}):null;
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-5,5,3.4,-3.4,.01,56);
  scene.background=new T.Color(0x101b26);
  scene.fog=new T.Fog(0x0e1923,14.5,22);
  const sunlight=new T.DirectionalLight(0xffdcad,3.7);
  sunlight.position.set(-4,6,-3);sunlight.castShadow=true;
  Object.assign(sunlight.shadow.camera,{left:-6,right:6,bottom:-6,top:6});
  sunlight.shadow.mapSize.set(1024,1024);
  sunlight.shadow.bias=-.0006;sunlight.shadow.normalBias=.006;
  scene.add(new T.HemisphereLight(0xcde3ff,0x839cc2,1.89),sunlight);
  if(render) {
    render.setSize(1176,800,false);render.shadowMap.enabled=true;render.shadowMap.type=T.PCFShadowMap;
  }
  camera.position.set(2.8,11.6,8.75);camera.lookAt(0,.16,0);
  const stone=new T.MeshStandardMaterial({map:paintSurface(),metalness:.15,roughness:.78});
  const e=new T.MeshBasicMaterial();
  const road=new T.MeshLambertMaterial();
  const column=new T.CylinderGeometry(.5,.5,1,12);
  const cap=new T.SphereGeometry(.49,12,8);
  const haloMap=halo();
  const glowColors=[amber,mint,red].map(color=>new T.SpriteMaterial({
    color,map:haloMap,blending:T.AdditiveBlending,transparent:true,depthWrite:false
  }));
  const group=new T.Group();scene.add(group);
  function clear(){
    for(const m of group.children)if(m.isInstancedMesh)m.dispose();
    group.clear();
  }
  function draw(s) {
    clear();
    camera.zoom=s.size===35?1.035:.93;
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    let seed=4030243+s.index;
    const rand=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296);
    const {box,add,rod,finish}=batch(group);
    const coords=[];
    const lights=[];
    const nx=id=>id%s.width-3,nz=id=>row(s,id)-(s.size/s.width-1)/2;
    const tint=(x,y,z,i,size)=>{
      lights.push([x,y,z,i,size]);
    };
    function tube(x,y,z,rad,h,col,mat=stone){
      add(column,mat,col,[x,y,z],[2*rad,h,2*rad]);
    }
    function refinery(x,z,h,tone){
      tube(x,h*.5,z,.077,h,ink);
      for(let n=0;n<4;n++)tube(x,h*(.5+.14*n),z,.079,h*.13,n%2?0xc05239:0xcad3da);
      tube(x,h,z,.092,.022,steel);tube(x,h+.016,z,.061,.02,0xff683c,e);
      tint(x,h,z,2,.39);
      box(stone,tone,x-.136,.15,z+.032,.21,.31,.23);
      box(stone,steel,x-.136,.32,z+.032,.24,.022,.26);
      for(let i=0;i<4;i++)box(road,ink,x-.206+i*.046,.17,z+.154,.018,.27,.01);
    }
    function factory(x,z,h,color){
      box(stone,color,x,h/2,z,.27,h,.32);
      box(stone,steel,x,h,z,.3,.028,.35);
      box(stone,ink,x-.06,h+.035,z,.104,.066,.11);
      for(let i=0;i<4;i++) {
        box(road,ink,x-.092+i*.064,.47*h,z+.163,.028,h*.6,.01);
        box(e,i%2?0xedeacb:0xff9249,x-.092+i*.064,.7*h,z+.17,.022,.046,.008);
      }
      box(road,0x8796a2,x+.14,h*.44,z,.025,h*.8,.029);
    }
    function tanks(x,z){
      for(const d of [-1,1]){
        tube(x+d*.15,.164,z,.134,.33,0x647b86);
        tube(x+d*.15,.23,z,.137,.04,0xd37441);
        add(cap,stone,0xc1d1d1,[x+d*.15,.323,z],[.27,.09,.27]);
        tube(x+d*.15,.36,z,.051,.02,steel);
      }
    }
    // Shipyard underneath the map. Leave intersections and switches unobstructed.
    box(road,0x141f28,0,-.79,0,36,.09,30);
    for(let k=0;k<210;k++){
      const x=rand()*16-8,z=rand()*13-6.5;
      if(Math.abs(x)<4.25&&Math.abs(z)<s.size/14+.89)continue;
      const h=.29+rand()*1.3;
      box(stone,0x1e343e,x,-.75+h/2,z,.43+rand()*.32,h,.51);
      box(road,0x081421,x,h-.74,z,.33,.049,.32);
      if(k%4===0)box(e,0xe28046,x,h-.88,z+.265,.21,.025,.014);
      if(k%3===0){
        tube(x,h-.72,z,.13,.145,0x485a65);
        box(e,0x67bcc1,x,h-.645,z,.12,.018,.044);
      }
      for(let j=0;j<3;j++) box(road,ink,x+.15*j-.17,h-.97,z+.26,.066,.37,.016);
    }
    for(const d of [-1,1]){
      for(let n=0;n<4;n++){
        rod(stone,n===1?0x756453:steel,[4*d+n*.08,-.34,-7],[4*d+n*.08,-.34,7],.061,true);
        rod(stone,steel,[-9,-.25,s.size/14*d+.31+n*.09],[9,-.25,s.size/14*d+.31+n*.09],.062,true);
      }
    }
    for (const d of [-1,1]) {
      for(let j=0;j<12;j++){
        const z=j*.67-3.61;
        box(road,ink,4.11*d,-.334,z,.62,.12,.056);
        box(stone,steel,3.64*d,-.11,z,.14,.25,.53);
        box(e,j%3?0x76949a:amber,3.61*d,.024,z,.06,.018,.24);
        if(j%3===0)tint(3.61*d,.052,z,0,.39);
      }
      for(let j=0;j<16;j++){
        const x=j*.54-4.04,z=(s.size/14+.25)*d;
        box(stone,0x556875,x,-.05,z,.52,.055,.33);
        box(road,ink,x,-.012,z,.42,.025,.24);
        for(let k=-2;k<=2;k++)box(road,steel,x+.08*k,.001,z,.027,.026,.21);
      }
    }
    for(let n=0;n<27;n++){
      tint(-4+8*rand(),.24,-s.size/14-.3+rand()*.3,2,rand()*.9+.4);
    }
    const network=[...s.order,...s.rails];
    for(let id=0;id<s.size;id++){
      const x=nx(id),z=nz(id),planned=s.order.includes(id),active=network.includes(id);
      const site=s.sites.find(v=>v.id===id);
      const closed=row(s,id)<front(s),blocked=s.cells[id]==='#';
      const danger=row(s,id)===front(s);
      const color=planned?amber:active?mint:site?amber:red;
      const center=new V(x,.03,z).project(camera);
      coords.push({x:(center.x+1)*50,y:(1-center.y)*50});
      box(stone,0x091923,x,-.26,z,.979,.47,.979);
      box(stone,closed?0x461f1b:danger?0x833b2f:blocked?0x25313a:active?0x236068:0x455c6b,
        x,-.035,z,.954,.065,.95);
      for(const sign of [-1,1]){
        box(road,0x263744,x+.33*sign,.004,z,.008,.007,.93);
        box(road,0x263744,x,.004,z+.33*sign,.945,.007,.008);
        if(possible(s,id)||active||site){
          const edge=active?color:site?amber:0x88d8e0;
          box(e,edge,x+.409*sign,.016,z-.4*sign,.062,.016,.017);
          box(e,edge,x+.409*sign,.016,z-.379*sign,.017,.016,.062);
        }
      }
      if(danger||closed){
        for(let i=0;i<9;i++)box(e,closed?0x813629:0xff7043,x-.39+i*.1,.015,z-.409,.048,.016,.091,[0,-.48,0]);
        tint(x,.18,z,2,.85);
      }
      if(blocked) {
        refinery(x+.2,z-.19,.59,steel);tanks(x,z+.2);
        continue;
      }
      if(id===s.base) {
        factory(x-.24,z-.13,.33,0x607980);
        refinery(x+.28,z-.19,.45,0x407479);
        box(stone,ink,x,.065,z+.113,.7,.09,.31);
        box(e,mint,x,.125,z+.113,.53,.03,.046);tint(x,.19,z,1,1.09);
      } else if(site) {
        for(let j=0;j<site.people/80;j++){
          factory(x-.19+j*.215,z-.13+j*.076,.37+.135*j,active?0x36776f:0xb97036);
        }
        box(e,color,x,.036,z+.29,.47,.026,.051);
        tube(x+.289,.219,z-.245,.073,.45,0xb56535);
        tube(x+.289,.441,z-.245,.078,.064,color,e);
        tint(x,.23,z+.192,active?1:0,.86);
      } else if(!active){
        // Access hatches, inlaid conduits and bolt heads vary by tile but stay fixed across orders.
        const form=(Math.imul(id+39,43)+s.index*71)%7;
        const ventX=x+(form%2?.24:-.21),ventZ=z+.23;
        if(form<=2) {
          box(road,0x142531,ventX,.008,ventZ,.276,.015,.15);
          for(let j=-2;j<=2;j++)box(stone,0x506675,ventX+j*.049,.021,ventZ,.026,.013,.121);
        }
        if(form===3||form===6) {
          tube(x-.18,.007,z-.16,.104,.015,ink);tube(x-.18,.017,z-.16,.083,.016,0x637582);
          box(road,ink,x-.18,.028,z-.16,.104,.014,.019);
        }
        if(form===5) {
          for(let j=0;j<3;j++)box(stone,0xa8bcb8,x-.26+j*.081,.014,z-.21,.047,.009,.21,[0,-.58,0]);
        }
        for(const u of [-1,1])for(const v of [-1,1])box(road,0x88989b,x+u*.397,.01,z+v*.399,.023,.019,.023);
      }
      if(active){
        tube(x,.044,z,.163,.057,ink);tube(x,.079,z,.11,.01,color,e);
        tube(x,.087,z,.077,.013,ink);
        tint(x,.11,z,planned?0:1,.45);
        for (const n of neighbors(s,id)){
          if(n<id || !network.includes(n))continue;
          const sign=planned||s.order.includes(n)?amber:mint;
          const a=[x,.055,z],b=[nx(n),.055,nz(n)];
          rod(road,ink,a,b,.121);
          rod(e,sign,[x,.124,z],[nx(n),.124,nz(n)],.038);
          for(let j=1;j<=4;j++){
            const x0=x+(nx(n)-x)*j/5,z0=z+(nz(n)-z)*j/5;
            box(road,0x7c8a91,x0,.045,z0,nx(n)===x?.244:.05,.055,nx(n)===x?.05:.244);
          }
        }
      }
    }
    finish();
    for(const [x,y,z,i,size] of lights){
      const lamp=new T.Sprite(glowColors[i]);
      lamp.position.set(x,y,z);lamp.scale.set(size,size*.63,1);group.add(lamp);
    }
    if(render)render.render(scene,camera);
    else {
      // The overlaid HTML buttons remain the complete, operable map without WebGL.
      canvas.parentElement.classList.add("flat");
      coords.forEach((p,i)=>Object.assign(p,{x:8+(i%s.width)*14,y:10+row(s,i)*80/(s.size/s.width-1)}));
    }
    return coords;
  }
  return draw;
}
