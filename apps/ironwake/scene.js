import * as T from '../vendor/three.module.min.js';
import { sites } from './game.js';
const gold=0xe19a38, ivory=0xe8d6a9, cyan=0x53e5dc, rust=0xc44b35;
function mat(color,rough=.72,metal=.12,extra={}){return new T.MeshStandardMaterial({color,roughness:rough,metalness:metal,...extra});}
function box(g,x,y,z,sx,sy,sz,m){const o=new T.Mesh(new T.BoxGeometry(sx,sy,sz),m);o.castShadow=true;o.receiveShadow=true;o.position.set(x,y,z);g.add(o);return o;}
function cyl(g,x,y,z,r1,r2,h,m,n=16){const o=new T.Mesh(new T.CylinderGeometry(r1,r2,h,n),m);o.castShadow=true;o.receiveShadow=true;o.position.set(x,y,z);g.add(o);return o;}
function sphere(g,x,y,z,r,m){const o=new T.Mesh(new T.SphereGeometry(r,12,8),m);o.castShadow=true;o.receiveShadow=true;o.position.set(x,y,z);g.add(o);return o;}
function group(g,x=0,y=0,z=0){const a=new T.Group();a.position.set(x,y,z);g.add(a);return a;}
function floorIsland(root,x,z,r,seed,center=false){
 const g=group(root,x,-.13,z), rock=mat(center?0x394140:0x3b4640,.92), turf=mat(center?0x59624e:0x67704e,.96), edge=mat(0x242e31,.88), slab=mat(0x4d5350,.82,.28), line=mat(0xc8863b,.53,.22,{emissive:0x351900});
 cyl(g,0,-.19,0,r*1.1,r*1.08,.66,edge,48);cyl(g,0,.03,0,r,r*.95,.28,rock,48);cyl(g,0,.18,0,r*.92,r*.94,.11,turf,48);
 for(let i=0;i<18;i++){const a=(i*2.4+seed)%6.28,d=r*(.63+(i%4)*.085),sz=.16+(i%3)*.11;const b=cyl(g,Math.cos(a)*d,.1,Math.sin(a)*d,sz*1.4,sz,.15, i%3?rock:slab,7); b.rotation.z=(i%2?.08:-.08);}
 for(let i=0;i<8;i++){const a=i*Math.PI/4;const x0=Math.cos(a)*r*.72,z0=Math.sin(a)*r*.72;const p=box(g,x0,.26,z0,.34,.04,.085,line);p.rotation.y=-a;}
 return g;
}
function tower(root,x,z,index){
 const g=group(root,x,0,z), steel=mat(0x394b4b,.48,.47), light=mat(index===2?cyan:gold,.38,.35,{emissive:index===2?0x16413c:0x58300a,emissiveIntensity:.7}), black=mat(0x20282a,.7,.4);
 cyl(g,0,.35,0,.72,.86,.58,steel,12);cyl(g,0,.77,0,.49,.62,.3,black,12);cyl(g,0,1.1,0,.12,.3,.42,steel,10);cyl(g,0,1.38,0,.07,.07,.26,light,10);
 for(let i=0;i<4;i++){const a=i*Math.PI/2;const p=box(g,Math.cos(a)*.53,.57,Math.sin(a)*.53,.09,.63,.09,light);p.rotation.y=-a;}
 const beacon=cyl(g,0,1.6,0,.025,.025,.28,light,8);beacon.rotation.z=.3;
 return {g,light,beacon};
}
function vehicle(root,color,accent){
 const g=group(root), body=mat(color,.43,.48), trim=mat(accent,.38,.38,{emissive:accent,emissiveIntensity:.14}), dark=mat(0x182125,.84,.14), glass=mat(0x62aaa4,.23,.62,{transparent:true,opacity:.74}), metal=mat(0x8c9690,.41,.62);
 const tracks=[];
 for(const z of [-.48,.48]){const t=box(g,0,.25,z,1.55,.45,.25,dark);tracks.push(t);for(let i=0;i<5;i++)cyl(g,-.58+i*.29,.22,z*1.17,.13,.13,.06,metal,10).rotation.x=Math.PI/2;}
 const hull=box(g,0,.51,0,1.25,.5,.92,body);box(g,-.1,.79,0,.54,.31,.68,trim);box(g,-.32,.82,0,.12,.18,.47,glass);cyl(g,.2,.81,0,.39,.44,.22,dark,12);
 const turret=group(g,.2,.91,0);cyl(turret,0,0,0,.34,.37,.22,body,12);const gun=box(turret,0,.04,.48,.16,.15,.94,metal);box(turret,0,-.08,.85,.22,.22,.16,trim);
 for(let i=-1;i<2;i++){const l=box(g,-.54,.55,i*.28,.07,.075,.19,trim);}
 g.userData={turret,tracks,gun};return g;
}
function raider(root,heavy=false){
 const g=group(root), red=mat(heavy?0x8e3329:0xb34531,.5,.34), hot=mat(0xff694b,.35,.2,{emissive:0x97210d,emissiveIntensity:1.6}), dark=mat(0x242627,.82,.14), metal=mat(0x77766d,.56,.45);
 if(heavy){box(g,0,.4,0,1.2,.65,1.05,red);box(g,0,.8,.12,.58,.28,.6,dark);for(const x of [-.48,.48]){cyl(g,x,.5,.15,.28,.28,.2,metal,10).rotation.x=Math.PI/2;}box(g,0,.78,.67,.22,.18,.72,metal);}
 else {const core=sphere(g,0,.48,0,.46,red);core.scale.set(1.1,.8,1);cyl(g,0,.52,0,.2,.35,.45,dark,8);for(let i=0;i<3;i++){const a=i*Math.PI*2/3;box(g,Math.cos(a)*.48,.24,Math.sin(a)*.48,.18,.28,.46,metal).rotation.y=-a;}}
 sphere(g,0,.91,.11,.11,hot);
 for(let i=0;i<4;i++){const a=i*Math.PI/2;const arm=box(g,Math.cos(a)*.5,.54,Math.sin(a)*.5,.1,.12,.62,red);arm.rotation.y=-a;}
 g.userData={hot,red};return g;
}
function cell(root){const g=group(root),goldMat=mat(0xf0b44a,.32,.38,{emissive:0x713c08,emissiveIntensity:.5}),black=mat(0x283330,.5,.35),glow=mat(0x6ce8dc,.21,.38,{emissive:0x1daca3,emissiveIntensity:1.3});
 cyl(g,0,.14,0,.43,.43,.22,black,8);box(g,0,.42,0,.48,.4,.48,goldMat);box(g,0,.42,.25,.22,.15,.025,glow);for(const x of [-.31,.31])box(g,x,.42,0,.05,.47,.53,black);return g;}
function ocean(){
 const texdata=new Uint8Array(128*128);let seed=2407;for(let i=0;i<texdata.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;texdata[i]=seed>>>24;}
 const tex=new T.DataTexture(texdata,128,128,T.RedFormat);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=tex.minFilter=T.LinearFilter;tex.needsUpdate=true;
 const m=new T.ShaderMaterial({uniforms:{noise:{value:tex},time:{value:0}},vertexShader:`varying vec2 v;void main(){vec4 w=modelMatrix*vec4(position,1.);v=w.xz;gl_Position=projectionMatrix*viewMatrix*w;}`,fragmentShader:`varying vec2 v;uniform sampler2D noise;uniform float time;void main(){float n=texture2D(noise,v*.036+vec2(time*.004,-time*.008)).r;float q=texture2D(noise,v*.092+vec2(-time*.009,time*.006)).r;float streak=pow(max(0.,q-.58)*2.3,2.);vec3 c=mix(vec3(.018,.075,.09),vec3(.075,.23,.24),n*.75+q*.22);c+=streak*vec3(.17,.23,.18);gl_FragColor=vec4(c,1.);}`});
 const p=new T.Mesh(new T.PlaneGeometry(60,46),m);p.rotation.x=-Math.PI/2;p.position.y=-.62;return p;
}
function arch(root,scene){
 // The middle bastion and its three separate industrial shelves form a branching perimeter.
 floorIsland(root,0,0,5.2,0,true);floorIsland(root,sites[0].x,sites[0].z,3.55,1);floorIsland(root,sites[1].x,sites[1].z,3.55,3);floorIsland(root,0,9,3.55,5);
 const concrete=mat(0x59605b,.7,.32),line=mat(0xd18b39,.4,.24,{emissive:0x5a310b,emissiveIntensity:.5});
 for(const [x,z,len,rot] of [[-6.65,-2.7,4.4,0],[6.65,-2.5,4.4,0],[0,6.15,4.2,Math.PI/2]]){const g=group(root,x,-.03,z);const a=box(g,0,0,0,len,.36,2.35,concrete);a.rotation.y=rot;for(const s of [-.86,.86]){const rail=box(g,0,.22,s,len,.055,.075,line);rail.rotation.y=rot;}}
 // Skerries, crane, pipeline racks and floodlights make the mainland read as a working coast.
 for(let i=0;i<8;i++){const x=(i%4-1.5)*2.1+ (i%2?.3:0),z= i<4?-7.4:7.5;const rock=group(root,x,-.4,z);const b=cyl(rock,0,0,0,.55+(i%3)*.18,.73,.68,mat(i%2?0x303a3a:0x46504a,.9),7);b.rotation.z=(i%2?.25:-.16);}
 const crane=group(root,-3.6,.15,-3.1),steel=mat(0x65716b,.5,.55),warn=mat(gold,.45,.3);
 box(crane,0,1.15,0,.23,2.3,.23,steel);box(crane,.95,2.18,0,2.15,.2,.22,warn);box(crane,-.03,2.18,0,.16,.14,.16,steel);cyl(crane,.93,1.33,0,.07,.07,1.6,steel,8);box(crane,.93,.58,0,.44,.28,.55,mat(0x566362,.5,.34));
 for(const [x,z,r] of [[-2.8,2.8,.72],[3.1,2.6,.95],[-3.6,1.1,.5],[3.6,-.5,.62]]){const pump=group(root,x,.12,z);cyl(pump,0,.5,0,r*.65,r,.88,mat(0x4f605b,.5,.55),12);cyl(pump,0,1.03,0,r*.7,r*.7,.13,warn,12);for(let j=0;j<4;j++){const a=j*Math.PI/2;const bar=box(pump,Math.cos(a)*r*.7,.27,Math.sin(a)*r*.7,.12,.37,.12,steel);bar.rotation.y=-a;}}
 // Center signal mast and four fuel conduits.
 const mast=group(root,0,.16,0),steel2=mat(0x66736d,.45,.62),cyanMat=mat(cyan,.3,.3,{emissive:0x1dbab4,emissiveIntensity:1.5});cyl(mast,0,.38,0,1.15,1.45,.55,mat(0x293435,.7,.5),12);cyl(mast,0,.72,0,.73,.88,.33,steel2,12);cyl(mast,0,1.35,0,.19,.3,1.18,steel2,8);cyl(mast,0,1.97,0,.34,.34,.11,cyanMat,12);cyl(mast,0,2.12,0,.08,.08,.25,cyanMat,10);
 for(let i=0;i<4;i++){const a=i*Math.PI/2;const pipe=box(mast,Math.cos(a)*2.1,.18,Math.sin(a)*2.1,2.35,.18,.2,steel2);pipe.rotation.y=-a;const lamp=sphere(mast,Math.cos(a)*3.2,.31,Math.sin(a)*3.2,.12,cyanMat);}
 const posts=[];for(let i=0;i<3;i++)posts.push(tower(root,sites[i].x,sites[i].z,i));return posts;
}
export function createView(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.65));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.17;
 const scene=new T.Scene();scene.background=new T.Color(0x142322);scene.fog=new T.FogExp2(0x1d2927,.014);
 const camera=new T.OrthographicCamera(-16,16,10,-10,.1,100);camera.position.set(0,31,24);camera.lookAt(0,0,0);
 scene.add(new T.HemisphereLight(0xc5dbd1,0x30302a,2.1));const sun=new T.DirectionalLight(0xffd79a,3.2);sun.position.set(-11,20,-4);sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);sun.shadow.camera.left=-19;sun.shadow.camera.right=19;sun.shadow.camera.top=18;sun.shadow.camera.bottom=-18;sun.shadow.bias=-.0004;scene.add(sun);
 scene.add(ocean());const root=new T.Group();scene.add(root);const posts=arch(root,scene);
 const vehicles=[vehicle(root,gold,0xffd387),vehicle(root,0x4098a4,0x8dfff2)];const raiders=new Map();const rings=[];
 for(let i=0;i<3;i++){const ring=new T.Mesh(new T.TorusGeometry(3.56,.05,6,72),mat(i===2?cyan:0xd79c47,.33,.28,{emissive:i===2?0x124441:0x382409,emissiveIntensity:.6}));ring.rotation.x=Math.PI/2;ring.position.set(sites[i].x,.38,sites[i].z);ring.scale.z=.76;root.add(ring);rings.push(ring);}
 const shield=new T.Mesh(new T.TorusGeometry(7.5,.045,6,120),new T.MeshBasicMaterial({color:cyan,transparent:true,opacity:.56}));shield.rotation.x=Math.PI/2;shield.position.y=.47;root.add(shield);const pulseRing=new T.Mesh(new T.TorusGeometry(1,.07,7,72),new T.MeshBasicMaterial({color:cyan,transparent:true,opacity:.7}));pulseRing.rotation.x=Math.PI/2;root.add(pulseRing);
 const beamLines=vehicles.map((v,i)=>{const line=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3()]),new T.LineBasicMaterial({color:i?cyan:gold,transparent:true,opacity:.9}));root.add(line);return line;});
 const gatePosts=[];for(const [x,z,ang] of [[0,4.3,0],[-5.45,.3,Math.PI/2],[5.45,.3,Math.PI/2]]){const g=group(root,x,.2,z);for(const a of [-1,1]){cyl(g,a*.66,.6,0,.11,.14,1.2,mat(0x53625c,.5,.5),8);sphere(g,a*.66,1.3,0,.15,mat(cyan,.2,.2,{emissive:0x27b8ab,emissiveIntensity:2}));}const bar=box(g,0,.52,0,1.35,.09,.09,mat(0x57665e,.5,.55));gatePosts.push({g,bar});}
 const placedCells=[];
 function ensure(s){for(const d of s.raiders)if(!raiders.has(d.id)){const m=raider(root,d.kind==='breaker'),shadow=new T.Mesh(new T.CircleGeometry(.8,16),new T.MeshBasicMaterial({color:0x060a0a,transparent:true,opacity:.42}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.015;root.add(shadow);raiders.set(d.id,{mesh:m,shadow});}while(placedCells.length<s.cells.length){const m=cell(root);placedCells.push(m);}}
 function draw(s,t){const size=Math.max(410,Math.min(1900,Math.round(canvas.clientWidth*Math.min(1.65,devicePixelRatio||1))));const h=Math.round(size*canvas.clientHeight/(canvas.clientWidth||1));if(canvas.width!==size||canvas.height!==h)renderer.setSize(size,h,false);scene.children.find(a=>a.material?.uniforms?.time).material.uniforms.time.value=t;
  ensure(s);const total=s.total;shield.scale.setScalar(s.range/7.5);shield.material.opacity=.48+(s.damage>0?.13:0);shield.material.color.set(s.damage>0?0xff7057:cyan);
  for(let i=0;i<3;i++){const ps=s.sites[i],p=posts[i],active=i<2||total>=2;p.g.visible=true;p.light.color.set(ps.secured?cyan:active?gold:0x59605b);p.beacon.visible=ps.secured;}
  gatePosts.forEach((g,i)=>{g.g.visible=i!==0||total>=2;g.bar.material.color.set(i===0&&total<2?0xff694f:cyan);g.bar.material.emissive.set(i===0&&total<2?0x6d1005:0x16524c);});
  for(let i=0;i<s.vehicles.length;i++){const v=s.vehicles[i],m=vehicles[i];m.visible=true;m.position.set(v.x,.29+Math.sin(t*4+i)*.025,v.z);m.rotation.y=v.a;m.userData.turret.rotation.y=v.yaw-v.a;m.userData.gun.position.z=.45-(v.burst>0?.2:0);}
  for(const a of raiders.values())a.mesh.visible=a.shadow.visible=false;for(const [i,d] of s.raiders.entries()){const a=raiders.get(d.id);a.mesh.visible=a.shadow.visible=true;a.mesh.position.set(d.x,.17+(d.kind==='breaker'?.02:Math.sin(t*7+i)*.045),d.z);a.mesh.rotation.y=d.angle;a.mesh.rotation.z=d.knock>.15?Math.sin(t*18)*.12:d.flash*.48;a.mesh.userData.hot.emissiveIntensity=d.stun>.1?.14:1.4;a.mesh.userData.red.emissive.setHex(d.flash>0?0xff3f20:0x000000);a.shadow.position.set(d.x,.015,d.z);a.shadow.scale.setScalar(d.kind==='breaker'?1.4:1);}
  for(let i=0;i<placedCells.length;i++){const m=placedCells[i],c=s.cells[i];m.visible=!c.found&&(c.site<2||total>=2);m.position.set(c.x,.32+Math.sin(t*2.3+i)*.12,c.z);m.rotation.y=t*.65+i*.9;}
  pulseRing.visible=!!s.pulse;if(s.pulse){const f=Math.min(1,s.pulse.age/.7);pulseRing.position.set(s.pulse.x,.36,s.pulse.z);pulseRing.scale.setScalar(1+6*f);pulseRing.material.opacity=.8*(1-f);}
  for(let i=0;i<beamLines.length;i++){const v=s.vehicles[i],line=beamLines[i];line.visible=!!v?.beam&&v.burst>.02;if(line.visible){const end=v.beam;line.geometry.setFromPoints([new T.Vector3(v.x,.84,v.z),new T.Vector3(end.x,.72,end.z)]);line.material.color.set(v.beam.hit?0xffedbd:(i?cyan:gold));line.material.opacity=Math.min(1,v.burst*5);}}
  vehicles.forEach((m,i)=>{m.visible=!!s.vehicles[i];});
  renderer.render(scene,camera);
 }
 return draw;
}
