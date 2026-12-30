import {asset} from "../assets.js";
import * as T from "../vendor/three.module.min.js";
import { cover } from "./game.js";
const pi=Math.PI;
import { batch, texture } from "../three-shapes.js";
const plane = new T.PlaneGeometry();
const flat = new T.MeshStandardMaterial({roughness:.65,metalness:.26});
const far = new T.MeshLambertMaterial();
const lit = new T.MeshBasicMaterial({toneMapped:false});
const shadow = new T.MeshBasicMaterial({ color:0x0b141c,transparent:true,opacity:.13,depthWrite:false });
function stencil(i) {
  const ink=texture(1024,512,c=>{
    c.fillStyle="#fff6de";
    c.font="bold 30px monospace";
    c.fillText("GHU 29"+(7183+i*353)+"  /  42G1",32,61);
    c.font="bold 17px monospace";
    c.fillText("MAX. GROSS     32,500 KG",32,97);
    c.fillText("TARE            3,970 KG",32,123);
    c.fillText("NET            28,530 KG",32,149);
    c.fillText("CU.CAP.         76.5 CBM",32,175);
    c.font="bold 96px sans-serif";
    c.fillText(i%2?"RLG":"PORT",45,376);
    c.font="bold 43px monospace";
    c.fillText(i%2?"物流部":"S  /  0"+(i+1),52,438);
    c.textAlign="right";
    c.font="bold 285px sans-serif";
    c.fillText(('0'+(i+1)).slice(-2),985,323);
    c.clearRect(548,205,475,7);
    c.fillStyle="#ffb937";
    for(let j=0;j<9;j++) {
      const x=949-j*41;
      c.beginPath();c.moveTo(x,378);c.lineTo(x+20,378);c.lineTo(x-6,426);c.lineTo(x-26,426);c.fill();
    }
    c.globalCompositeOperation="destination-out";
    let seed=173;
    const r=()=> (seed=Math.imul(seed,16807)>>>0)/4294967296;
    for(let j=0;j<11600;j++) c.fillRect(r()*1024,r()*512,r()*3.1,r()*4.8);
  });
  return new T.MeshStandardMaterial({map:ink,alphaTest:.42,roughness:.88,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
}
export async function loadMaterials(slow) {
  const loader=new T.TextureLoader(), assets={};
  const list=['sky',...['metal','oxide','quay'].flatMap(n=>['Diffuse','nor_gl','Rough'].map(k=>n+'-'+k))];
  await Promise.all(list.map(async name=>{
    const map=await loader.loadAsync(asset('materials/'+name+'.webp'));
    if(name==='sky'||name.endsWith('Diffuse')) map.colorSpace=T.SRGBColorSpace;
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.anisotropy=slow?1:4;
    assets[name]=map;
  }));
  const pbr=(n,repeatX,repeatY,roughness,metalness,strength)=>{
    const maps=[assets[n+'-Diffuse'],assets[n+'-nor_gl'],assets[n+'-Rough']];
    for(const map of maps) map.repeat.set(repeatX,repeatY);
    if(slow)return new T.MeshLambertMaterial({map:maps[0]});
    return new T.MeshStandardMaterial({map:maps[0],normalMap:maps[1],roughnessMap:maps[2],
      normalScale:new T.Vector2(strength,strength),metalness,roughness});
  };
  return {
    sky:assets.sky, steel:pbr('metal',1.3,1,.78,.37),
    rust:pbr('oxide',2.6,1,.85,.3),
    concrete:pbr('quay',6,6,.58,.13),
  };
}
export function buildQuay(scene,tex,slow) {
  let seed=98304;
  const rand=()=> (seed=Math.imul(seed,48271)>>>0)/4294967296;
  const {box,rod,add,finish}=batch(scene,far);
  const iron=0x394450, charcoal=0x252d36, yellow=0xe49024, rope=0x22262b;
  const {steel,rust,concrete,sky}=tex;
  // Camera and physics agree on +x, with north converted from +z into Three's -z.
  if(slow){
    const pano=document.createElement("canvas");pano.width=1024;pano.height=512;
    pano.getContext("2d").drawImage(sky.image,0,0,1024,512);sky.image=pano;sky.needsUpdate=true;
  }
  sky.mapping=T.EquirectangularReflectionMapping;
  scene.background=sky;
  scene.backgroundRotation.set(-.08,-.64,0);
  scene.backgroundIntensity=1.27;
  scene.fog=new T.FogExp2(0xc4d2d9,.021);
  const light=new T.HemisphereLight(0xe2f2ff,0x938680,1.83);
  scene.add(light);
  const sun=new T.DirectionalLight(0xffd49b,3.8);
  sun.position.set(-14,15,-19);
  sun.castShadow=true;
  const size=slow?768:2048;
  sun.shadow.mapSize.set(size,size);
  Object.assign(sun.shadow.camera,{left:-21,right:21,bottom:-21,top:21,near:.2,far:63});
  sun.shadow.bias=-.00036;sun.shadow.normalBias=.018;
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun);
  const fill=new T.DirectionalLight(0xabe4ff,.98);
  fill.position.set(3,3,4);scene.add(fill);
  const ground=new T.Mesh(plane,concrete);
  ground.scale.set(40,40,1);ground.rotation.x=-pi/2;ground.receiveShadow=true;
  concrete.color.setRGB(1.12,1.47,1.84);
  scene.add(ground);
  // Worn road paint and drainage runs lie flat on the textured quay.
  const paint = new T.MeshStandardMaterial({transparent:true,opacity:.72,depthWrite:false,
    map:texture(256,256,c=>{
      c.fillStyle='white'; c.fillRect(0,0,256,256);c.globalCompositeOperation='destination-out';
      for(let i=0;i<7600;i++) c.clearRect(rand()*256,rand()*256,rand()*3,rand()*2);
    })});
  function stripe(x,z,w,d,color,angle=0,y=.009,mat=paint){
    add(plane,mat,color,[x,y,z],[w,d,1],[-pi/2,0,angle]);
  }
  for(const sign of [-1,1]) {
    stripe(2.15*sign,0,.105,27,0xffbe43);
    stripe(2.4*sign,0,.048,27,0xf4ede2);
    stripe(0,2.7*sign,27,.088,0xffdc8a);
    for(let j=-9;j<=9;j++) {
      stripe(2.83*sign,j*1.48,.118,.78,0xe5d399,-sign*.64);
      stripe(j*1.47,2.96*sign,.68,.12,0xe7dbbb);
    }
    box(flat,charcoal,sign*3.32,.004,0,.27,.018,28);
    for(let j=0;j<164;j++) box(flat,0x626769,sign*3.32,.016,13.88-j*.17,.256,.016,.053);
    for(let j=0;j<3;j++) {
      for(let k=0;k<6;k++) {
        const z=12-k*4+rand()*.45;
        stripe(sign*(1.13+j*.053)+z*.006,z,.032,3.05+rand(),0x343336,.007);
      }
    }
  }
  for (let j=0;j<8;j++) {
    stripe(0,14-j*4,28,.025,0x282828);
    stripe(14-j*4,0,.02,28,0x282828);
  }
  const inks=cover.map((_,i)=>stencil(i));
  for(const [i,[l,n,r,f,h,kind]] of cover.entries()) {
    const x=(l+r)/2,z=-(f+n)/2,w=r-l,d=f-n, oxide=kind==="rust";
    const col=oxide?0x9c4632:kind==="aqua"?0x257180:0x34516f;
    const material=oxide?rust:steel;
    const tint=oxide?0xffdcba:kind==="aqua"?0x9efff1:0xbed6ff;
    const layers=h>4?2:1;
    for(let layer=0;layer<layers;layer++) {
      const height=h/layers,base=layer*height,y=base+height*.5;
      box(material,tint,x,y,z,w-.08,height-.03,d-.08);
      for(const sign of [-1,1]){
        const front=z+sign*d*.5;
        for(const edge of [-1,1]) {
          const tx=x+edge*(w*.5-.055);
          box(flat,col,tx,y,front,.12,height,.105);
          for(const yy of [base+.12,base+height-.12]) {
            box(flat,iron,tx,yy,front,.17,.22,.17);
            box(flat,0x181b20,tx,yy,front+sign*.092,.066,.11,.02);
          }
        }
        for(const yy of [base+.055,base+height-.055]){
          box(flat,col,x,yy,front,w,.12,.088);
          box(flat,col,x+sign*(w*.5-.03),yy,z,.108,.12,d);
        }
        // Restraining rods, collars and cam latches on the double doors.
        for(const u of [-.414,-.066,.066,.414]) {
          const tx=x+u*w;
          rod(flat,0x9a9994,[tx,base+.14,front+sign*.04],[tx,base+height-.14,front+sign*.04],.045,true);
          for(const v of [.14,.39,.74,.905]) box(flat,iron,tx,base+v*height,front+sign*.04,.10,.075,.077);
          box(flat,0xa9a79f,tx+.078,base+.38*height,front+sign*.092,.232,.041,.028);
        }
        box(flat,charcoal,x,y,front,.024,height-.15,.055);
        add(plane,inks[i],0xffffff,[x,y,front+sign*.006],[w*.9,height*.85,1],[0,sign===1?0:pi,0]);
        add(plane,inks[i],0xefe5ca,[x+sign*(w/2+.004),y,z],[d*.87,height*.84,1],[0,sign*pi/2,0]);
        for(let j=0;j<Math.floor(d/.23);j++){
          box(flat,col,x+sign*(w/2-.022),y,z-d/2+.13+j*.23,.028,height-.19,.036);
        }
        for (let j=0;j<4;j++){
          const yy=base+.34+j*(height-.55)/4;
          box(flat,0x958675,x+w*.46,y+(yy-y),front+sign*.05,.17,.085,.10);
        }
      }
    }
    for (let n=0;n<5;n++) stripe(x,z,w+.06+n*.17,d+.06+n*.17,0xffffff,0,.014+n*.0007,shadow);
  }
  // A continuous breakwater defines the walkable perimeter.
  for (let i=0;i<4;i++) {
    const turn=i*pi/2, co=Math.cos(turn), si=Math.sin(turn);
    const wall=(m,c,x,y,z,w,h,d)=>box(m,c,x*co+z*si,y,z*co-x*si,w,h,d,[0,turn,0]);
    wall(flat,0x535f68,0,.32,-14.15,28.8,.64,.31);
    for(let j=0;j<14;j++) {
      wall(flat,iron,j*2-14,1,-14.08,.085,.99,.085);
      wall(flat,j%2?charcoal:yellow,j*2-13,.63,-14.08,2,.15,.26);
    }
    wall(flat,0x907c51,0,1.48,-14.12,29,.07,.075);
    wall(flat,iron,0,1.14,-14.12,29,.04,.035);
    for(let j=-6;j<=6;j++){
      const x=j*4.6;
      for(let n=0;n<1+Math.floor(rand()*3);n++)
        if(j!==0 && (Math.abs(j)>1||i%2))
          wall(far,[0x4c5d61,0x7f4437,0x5b7072,0x303b4b][Math.floor(rand()*4)],x,1.16+n*2.32,-19,4.49,2.29,3.15);
      const h=(j===0 || j===1 ? 1.8 : 4)+rand()*(j===0||j===1?1.8:7);
      wall(far,0x515f66,x*2,h*.5,-32-rand()*12,8.9,h,9);
      wall(far,0x314357,x*2,h,-35,9,.25,13);
      for(let u=-3;u<=3;u++)wall(far,0x34434c,x*2+u*1.22,h*.5,-27.02,.14,h,.16);
      wall(far,0x364853,x*2,h+.25,-35,3.2,.89,2.1);
      for (let k=-1;k<2;k++) {
        wall(far,0x263139,x*2+k*2.5,h*.58,-27.5,2.2,.8,.06);
        if(rand()>.37)wall(lit,0xffc77e,x*2+k*2.5,h*.58,-27.42,1.89,.188,.05);
      }
      if(rand()<.135 && Math.abs(j)>1) {
        const height=h+6+rand()*14;
        rod(far,0x8b493a,[x*2,0,-36],[x*2,height,-36],1.21,true);
        for (const k of [1,3])rod(far,0xe9ddc3,[x*2,height-k,-36],[x*2,height-k+.86,-36],1.23,true);
      }
    }
  }
  function crane(x,z,s,dir,col) {
    const point=(a,b,c=0)=>[x+a*s*dir,b*s,z+c*s];
    const truss=(a,b,w=.18,c=col)=>rod(far,c,point(...a),point(...b),w*s);
    const part=(a,b,c,w,h,d,color=col)=>box(far,color,...point(a,b,c),w*s,h*s,d*s);
    for(const u of [-1,1]){
      for(const q of [-1,1]) {
        truss([u*3.4,0,q*2],[u*1.84,10.8,q*1.3],.64);
        truss([u*1.85,10.8,q*1.3],[u,17.3,q*.82],.34);
        truss([u,17.3,q*.82],[12,11,q*.75],.059,rope);
        truss([u,17.3,q*.82],[-5,11,q*.75],.055,rope);
      }
      truss([-5.8,11,u*.83],[15.4,11,u*.83],.36);
      truss([-5.8,12,u*.83],[15.4,12,u*.83],.11);
      for(let j=0;j<21;j++)truss([j-5.86,11,u*.83],[j-5.86,12,u*.83],.08);
      truss([9+u*.88,11],[9+u*.6,6.1],.035,rope);
      truss([u*3.18,2.3,2],[u*1.9,10.2,-1.35],.19);
    }
    part(2,10.83,0,17,.4,2);part(0,17.3,0,2.32,.32,2.04);
    part(9,6.1,0,1.83,.35,.9,0xf39228);part(-4.26,12.14,0,3.8,1.95,2.34);
    part(3,9.81,0,2.2,1.77,2.4,0xe9ddd0);part(3,10,.02,2.28,.67,2.54,0x263d49);
    part(0,17.66,0,.11,.18,.11,0xe21d11);
  }
  crane(-12,-25,.95,1,0xa44b2e);crane(18,-29,1.26,-1,0x725248);
  crane(-34,-9,1.18,1,0x59646c);crane(34,5,1.42,-1,0xb95127);crane(-16,29,1.15,1,0x8c4c36);
  for(const [x,z] of [[-13,-13],[13,-9],[-12,12],[13,12],[-18,0],[18,3]]) {
    const h=7.6;
    rod(flat,iron,[x,0,z],[x,h,z],.114,true);
    box(flat,charcoal,x,h,z,1.52,.56,.28);
    for(let j=-1;j<=1;j++) box(lit,0xfff6d1,x+.48*j,h,z,.38,.31,.29);
  }
  finish();
}
