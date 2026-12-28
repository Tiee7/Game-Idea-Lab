import * as T from "./vendor/three.module.min.js";
const V=T.Vector3;
const cube=new T.BoxGeometry(),pipe=new T.CylinderGeometry(.5,.5,1,10);
export function texture(w,h,paint) {
  const surface=document.createElement("canvas");
  surface.width=w; surface.height=h;
  paint(surface.getContext("2d"),w,h);
  const t = new T.CanvasTexture(surface);
  t.colorSpace=T.SRGBColorSpace;
  t.anisotropy=1;
  return t;
}
export function halo() {
  return texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    for (const [p,a] of [[0,1],[.08,.8],[.23,.33],[.51,.089],[1,0]])g.addColorStop(p,'rgba(255,255,255,'+a+')');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  });
}
// One static draw call per geometry/material pair, including the skyline.
export function batch(root, unshadowed) {
  const pool=new Map();
  function add(geo,mat,color,pos,scale,rotation) {
    const k=geo.id+':'+mat.id;
    if (!pool.has(k)) pool.set(k,{geo,mat,instances:[]});
    const rot=rotation?.isQuaternion ? rotation : new T.Quaternion().setFromEuler(new T.Euler(...(rotation||[0,0,0])));
    pool.get(k).instances.push([new T.Matrix4().compose(new V(...pos),rot,new V(...scale)),new T.Color(color)]);
  }
  function box(m,c,x,y,z,w,h,d,r) {add(cube,m,c,[x,y,z],[w,h,d],r)}
  function rod(m,c,a,b,w,round=false) {
    const start=new V(...a),end=new V(...b),length=start.distanceTo(end);
    add(round?pipe:cube,m,c,start.clone().lerp(end,.5).toArray(),[w,length,w],
      new T.Quaternion().setFromUnitVectors(new V(0,1,0),end.sub(start).normalize()));
  }
  function finish() {
    for (const {geo,mat,instances} of pool.values()) {
      const mesh=new T.InstancedMesh(geo,mat,instances.length);
      instances.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)});
      mesh.castShadow = mat!==unshadowed && !mat.transparent && !mat.isMeshBasicMaterial && geo.type!=="PlaneGeometry";
      mesh.receiveShadow = mat!==unshadowed && !mat.isMeshBasicMaterial;
      root.add(mesh);
    }
    pool.clear();
  }
  return {box,rod,add,finish};
}
