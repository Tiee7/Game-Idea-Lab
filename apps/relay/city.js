import * as THREE from "../vendor/three.module.min.js";
import { batch, painted } from "./mesh.js";

function dice(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}

// The distant harbor is a continuous, seeded matte behind the 3D bridge.
export function sky() {
  const rnd = dice(51);
  return painted(2048, 1152, (ctx, W, H) => {
    const xSun = W * 0.533,
      ySun = H * 0.244;
    function rect(x, y, w, h, color) {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    }
    function line(x, y, u, v, color, width = 1) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(u, v);
      ctx.stroke();
    }
    function glow(x, y, r, color) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color);
      g.addColorStop(1, "#ff6c3400");
      rect(x - r, y - r, r * 2, r * 2, g);
    }
    const grade = ctx.createLinearGradient(0, 0, 0, H * 0.55);
    for (const [t, c] of [
      [0, "#142b4e"],
      [0.22, "#46446a"],
      [0.44, "#965879"],
      [0.59, "#ef755e"],
      [0.74, "#ffc579"],
      [1, "#82516c"],
    ])
      grade.addColorStop(t, c);
    rect(0, 0, W, H, grade);
    glow(xSun, ySun, 445, "#ff9829c9");
    glow(xSun, ySun, 194, "#ffad4de3");
    ctx.beginPath();
    ctx.arc(xSun, ySun, 89, 0, Math.PI * 2);
    ctx.fillStyle = "#fff5c5";
    ctx.fill();
    for (let i = 0; i < 88; i++) {
      const top = rnd() * 426,
        left = rnd() * W,
        len = rnd() * 260 + 13;
      const col = top < 280 ? "#4f3a633b" : "#f272573e";
      for (let n = 0; n < 12; n++) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.ellipse(
          left + rnd() * len,
          top - rnd() ** 2 * len * 0.038,
          rnd() * len * 0.53 + 1,
          rnd() * len * 0.018 + 0.5,
          -0.014,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
      line(left, top + 2, left + len * 1.2, top - 0.5, "#ffcfac61", 0.86);
    }
    for (let j = 0; j < 4; j++) {
      let x = -28;
      while (x < W) {
        const w = 12 + rnd() * (26 + j * 13),
          k = clamp(Math.abs(x / W - 0.55) * 4.6);
        const h = 32 + (45 + rnd() ** 1.7 * 267) * (j * 0.19 + 0.5) * k + rnd() * 41;
        const y = H * 0.488 - h + j * 11;
        const dark = ["#b2686c", "#895374", "#493e65", "#222d4d"][j];
        const side = ["#d87e65", "#955572", "#6a4263", "#3c395c"][j];
        rect(x, y, w, h + 120, dark);
        rect(x + (x < xSun ? w * 0.66 : 0), y, w * 0.34, h + 120, side);
        rect(x + (x < xSun ? w - 0.3 : 0), y, 1.8, h, "#fc8d5b98");
        if (rnd() < 0.35) {
          rect(x + w * 0.13, y - 12, w * 0.67, 12, dark);
          line(x + w * 0.37, y - 12, x + w * 0.37, y - 51, dark, 2);
          rect(x + w * 0.37 - 1, y - 54, 3, 4, "#ff5437");
        }
        for (let tx = 5; tx < w - 5; tx += 5) {
          if (j > 1 && rnd() < 0.07) rect(x + tx, y + 4, 1, h * 0.83, "#ff9d53ce");
          for (let ty = 6; ty < h; ty += 5)
            if (rnd() < 0.23) rect(x + tx, y + ty, 3, 2, rnd() < 0.71 ? "#ffd08f93" : "#74dcff7b");
        }
        x += w + 2 + rnd() * 24;
      }
    }
    glow(xSun, ySun + 150, 258, "#ff7f3966");
    // Cargo crane trusses silhouetted against the water.
    for (const [cx, cy, sign] of [
      [730, 362, 1],
      [1410, 316, -1],
      [470, 224, 1],
    ]) {
      const c = "#24243d";
      rect(cx - 12, cy, 24, 267, c);
      rect(cx - 18, cy, 36, 25, c);
      line(cx, cy, cx - sign * 42, cy - 73, c, 8);
      line(cx - sign * 42, cy - 73, cx + sign * 24, cy, c, 6);
      for (let y of [cy, cy - 13]) line(cx - sign * 92, y, cx + sign * 160, y, c, 4);
      for (let j = -6; j < 11; j++) {
        const x = cx + j * sign * 14;
        line(x, cy, x + sign * 7, cy - 13, c, 2);
        line(x + sign * 7, cy - 13, x + sign * 14, cy, c, 2);
      }
      for (const d of [-91, 48, 124, 156]) line(cx - sign * 42, cy - 72, cx + d * sign, cy - 11, c, 2);
      const hook = cx + sign * 117;
      line(hook, cy, hook, cy + 52, c, 2);
      line(hook + 6, cy, hook + 6, cy + 52, c, 2);
      rect(hook - 2, cy + 48, 11, 7, c);
      glow(cx - sign * 42, cy - 73, 11, "#ff0800");
    }
    for (let i = 0; i < 33; i++) {
      const scale = 1 + rnd() * 5,
        x = rnd() * W,
        y = 70 + rnd() * 300;
      line(x - scale, y - 1, x, y + 1, "#342136");
      line(x, y + 1, x + scale, y - 2, "#342136");
    }
  });
}
const clamp = (x) => Math.min(1, Math.max(0, x));

function wetRoad(scene, environment, uniforms) {
  const noise = painted(512, 512, (ctx, w, h) => {
    const rnd = dice(282),
      data = ctx.createImageData(w, h);
    for (let i = 0; i < data.data.length; i += 4) {
      const g = Math.floor(rnd() * 255);
      data.data.set([g, g, g, 255], i);
    }
    ctx.putImageData(data, 0, 0);
  });
  noise.colorSpace = THREE.NoColorSpace;
  noise.wrapS = noise.wrapT = THREE.RepeatWrapping;
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(14.4, 255),
    new THREE.ShaderMaterial({
      uniforms: { ...uniforms, environment: { value: environment }, grain: { value: noise } },
      vertexShader: `
      varying vec3 wp;
      void main(){
        wp=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
      }`,
      fragmentShader: `
      varying vec3 wp;
      uniform sampler2D environment,grain;
      uniform float distanceAlong,carX,brake,boost,extend;
      float band(float d,float w) {
        float aa=min(.31,fwidth(d));
        return 1.-smoothstep(w-aa*.45,w+aa*.55+.0001,abs(d));
      }
      void main() {
        float x=wp.x, z=wp.z-distanceAlong, d=abs(x);
        vec2 uv=vec2(x,z);
        float fine=texture2D(grain,uv*.085).r;
        float n=texture2D(grain,uv*vec2(.009,.032)).r;
        float shifts=texture2D(grain,uv*vec2(.002,.005)).r;
        float wet=smoothstep(.21,.89,shifts+fine*.09);
        vec3 eye=normalize(wp-cameraPosition);
        vec2 env=vec2(.5+eye.x*.54,.564-eye.y*-.6+(n-.5)*.086+(fine-.5)*.038);
        vec3 sky=texture2D(environment,env).rgb;
        vec3 asphalt=vec3(.021,.027,.056)*(.48+.8*n+.79*fine);
        vec3 c=asphalt+sky*mix(.10,.355,wet)*(.88+.71*(n-.52));
        c+=vec3(.345,.082,.021)*exp(-abs(x-1.4+(n-.5)*2.)*1.1)*wet;
        float pylon=pow(1.-abs(fract((z+4.)/20.)-.5)*2.,4.);
        float lamps=exp(-abs(d-4.85+.96*(n-.5))*1.8)*wet;
        c+=lamps*(.05+pylon)*vec3(1.,.43,.13);
        c+=vec3(.05,.55,1.)*wet*exp(-abs(d-5.89+n*.33)*1.9)*.46;
        c*=1.-.17*band(abs(x-3.85*floor(x/3.85+.5))-.81,.21);
        float dash=step(3.,mod(z+1.,7.8));
        float paint=band(d-1.925,.083)*dash+band(d-5.78,.063)+band(d-5.99,.038);
        c+=vec3(.81,.76,.78)*paint*(.31+.43*fine);
        c+=vec3(.85,.17,.03)*band(d-6.46,.135)*step(.55,fract((z+d)*.85));
        c*=1.-.33*band(mod(z+2.,12.)-6.,.022);
        c*=1.-.13*band(mod(x+3.,4.82)-2.41,.012);
        float edge=band(d-6.94,.07);
        c+=edge*vec3(.09,.68,1.);
        float lanePulse=1.-smoothstep(0.,1.,abs(mod(z,5.)-2.5));
        c+=vec3(.32,.8,1.)*.65*lanePulse*band(d-5.45,.032);
        float tail=abs(wp.x-carX)+.13*(n-.5);
        c*=1.-.91*(1.-smoothstep(.94,1.68,tail))*(1.-smoothstep(2.13,2.94,abs(wp.z)));
        if(wp.z>1.) {
          float reflec=exp(-abs(tail-.66)*3.25)*exp(-abs(wp.z-2.32)*1.15);
          c+=vec3(1.,.017,.019)*reflec*(.46+brake*.7+boost*.62)*(.4+wet*.71);
        }
        float grid=max(band(mod(x,1.925)-.9625,.018),band(mod(z,3.)-1.5,.03));
        c+=vec3(.07,.65,.8)*grid*max(extend*.83,smoothstep(34.,76.,-wp.z));
        c=mix(c,vec3(.52,.19,.135),smoothstep(32.,200.,-wp.z)*.53);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
  road.position.set(0, 0, -119);
  road.rotation.x = -Math.PI / 2;
  scene.add(road);
}

function waterfront() {
  const mesh = batch(),
    { box, pipe, quad } = mesh;
  const black = 0x101524,
    rim = 0x465474,
    steel = 0x242f46;
  for (const side of [-1, 1]) {
    const x = (v) => v * side;
    box(black, x(7.17), -0.16, -20, 0.57, 1.45, 40);
    box(rim, x(7.05), 0.6, -20, 0.36, 0.11, 40);
    box(0x25ceff, x(6.85), 0.54, -20, 0.032, 0.045, 40);
    box(0x0c0e1f, x(7.22), 1.258, -20, 0.18, 0.136, 40);
    box(rim, x(7.22), 1.337, -20, 0.21, 0.043, 40);
    box(steel, x(7.18), 0.94, -20, 0.11, 0.068, 40);
    for (let i = 0; i < 10; i++) {
      const z = -4 * i - 0.47;
      box(steel, x(7.15), 0.949, z, 0.16, 0.75, 0.17);
      box(0x8299b0, x(6.88), 0.31, z, 0.11, 0.34, 0.18);
      box(0x7cefff, x(6.799), 0.39, z, 0.066, 0.096, 0.145);
      box(0x176f96, x(6.88), 0.335, z - 2, 0.022, 0.05, 2.5);
      box(0xff8438, x(6.83), 0.28, z - 1.8, 0.066, 0.071, 0.69);
    }
    for (const z of [-2, -22]) {
      box(black, x(7.7), 3.59, z, 0.19, 8, 0.24);
      box(rim, x(7.6), 4.04, z, 0.06, 7.97, 0.07);
      pipe(steel, [x(7.74), 7.45, z], [x(6.34), 8.27, z], 0.113, 4);
      box(black, x(5.83), 8.27, z, 1.8, 0.15, 0.33);
      box(0xffe8ba, x(5.84), 8.186, z + 0.02, 1.68, 0.065, 0.29);
      box(0xff8732, x(7.58), 3.11, z + 0.09, 0.068, 1.92, 0.128);
      box(0xe9decc, x(7.52), 0.89, z, 0.39, 1.49, 0.51);
      for (let k = 0; k < 5; k++)
        box(black, x(7.34), 0.31 + k * 0.304, z, 0.086, 0.17, 0.544, [0.48, 0, 0]);
    }
    box(black, x(8.95), 0.12, -20, 0.45, 0.34, 40);
    box(0x273953, x(8.95), 0.28, -20, 0.45, 0.04, 40);
    for (let i = 0; i < 5; i++) {
      const z = -i * 8.01;
      pipe(black, [x(9), 0.18, z], [x(9), -2.85, z + 4], 0.24, 4);
      pipe(black, [x(9), -2.85, z + 4], [x(9), 0.18, z + 8], 0.24, 4);
      const k = x(7.04);
      for (let j = 0; j < 2; j++) {
        const p = z - j * 0.55;
        quad([k, 0.78, p], [k, 0.78, p - 0.22], [k, 1.005, p - 0.58], [k, 1.005, p - 0.36], 0xffbb63);
        quad([k, 1.23, p], [k, 1.23, p - 0.22], [k, 1.005, p - 0.58], [k, 1.005, p - 0.36], 0xffbb63);
      }
    }
  }
  return mesh;
}

function arch() {
  const m = batch(),
    { box, pipe } = m;
  const dark = 0x171825,
    rim = 0x403d52;
  for (const side of [-1, 1]) {
    const x = (v) => side * v;
    box(dark, x(9.32), 5.1, 0, 2.26, 26.7, 2.14);
    box(rim, x(9.36), 8.2, 1.09, 1.82, 20.5, 0.062);
    box(0x111428, x(9.32), 8.2, 1.14, 0.89, 20.5, 0.05);
    box(0xff7137, x(9.32), 10, 1.17, 0.14, 15, 0.041);
    box(0xfa4d32, x(9.32), 18.64, 0, 0.21, 0.33, 0.23);
    box(0xffb245, x(8.93), 18.12, 1.17, 0.61, 0.16, 0.05);
    for (const z of [-1, 1]) {
      pipe(rim, [x(8.7), 7.1, z * 0.77], [x(4.63), 11.47, z * 0.77], 0.45, 4);
      pipe(0xe47444, [x(8.41), 7.15, z * 0.96], [x(4.52), 11.23, z * 0.96], 0.065, 6);
      for (let i = 0; i < 8; i++) {
        const top = 17.83 - i * 0.81;
        pipe(
          i % 3 ? dark : rim,
          [x(8.34), top, z * 0.88],
          [x(7.55), 1.073, z * (10 + i * 4.1)],
          0.055,
          4,
        );
      }
    }
    for (const h of [1.77, 6.57, 12.41, 17.11]) box(0x282b36, x(9.32), h, 0, 2.56, 0.32, 2.5);
    box(0xf78a34, x(8.11), 4, 0.24, 0.22, 2.25, 1.6);
  }
  box(dark, 0, 11.65, 0, 18.7, 1.012, 2.17);
  box(0xd88152, 0, 11.281, 1.1, 17, 0.103, 0.054);
  box(dark, 0, 13.29, 0, 18.75, 0.28, 0.26);
  for (let i = -8; i <= 8; i++) {
    pipe(rim, [i - 0.52, 12.03, 0.1], [i, 13.29, 0.1], 0.073, 4);
    pipe(rim, [i + 0.52, 12.03, 0.1], [i, 13.29, 0.1], 0.073, 4);
  }
  return m;
}

function officeTower(seed) {
  const m = batch(),
    { box, quad } = m,
    rnd = dice(seed);
  for (const sign of [-1, 1])
    for (let i = 0; i < 6; i++) {
      const x = sign * (19 + rnd() * 13),
        z = -i * 15 - 7,
        h = 4 + rnd() * 28;
      const y = h - 4,
        w = rnd() * 4 + 4,
        d = 4.47;
      const color = rnd() > 0.5 ? 0x10192a : 0x141d33;
      box(color, x, y / 2 - 4, z, w * 2, y + 8, d * 2);
      box(0x151728, x - 1, y + 1, z, w, 2, d);
      box(0x141527, x, y + 2.44, z, 0.08, 4.92, 0.077);
      box(0xff5640, x, y + 5, z, 0.172, 0.18, 0.171);
      const tx = x - sign * (w + 0.024);
      for (let j = 1; j < h; j += 1.39) {
        box(0x28334c, tx, y - j + 0.22, z, 0.07, 0.054, d * 2);
        box(0x28324a, x, y - j + 0.22, z + d + 0.04, w * 2, 0.05, 0.09);
        for (let k = 0; k < 6; k++) {
          const v = y - j;
          const col = rnd() < 0.34 ? 0xfda65d : rnd() < 0.26 ? 0x3091bb : 0x2a3d54;
          const a = z - d + 0.72 + i * 0.11 + k * 1.28;
          quad([tx, v, a], [tx, v, a + 0.71], [tx, v - 0.48, a + 0.71], [tx, v - 0.48, a], col, rnd());
          if (rnd() < 0.66)
            box(col, x - w + 1 + k * w * 0.31, v - 0.2, z + d + 0.02, w * 0.186, 0.411, 0.081);
        }
      }
      for (let i = 0; i < 5; i++)
        box(0x090b18, x - w + 0.7 + i * w * 0.43, y * 0.5 - 2, z + d + 0.13, 0.115, y + 4, 0.16);
      if (rnd() < 0.64) box(rnd() < 0.54 ? 0x40bbe6 : 0xff724d, tx, y / 2, z + d - 0.62, 0.12, y, 0.11);
    }
  return m;
}

export function city(scene, distanceAlong) {
  const skyMap = sky();
  scene.background = skyMap;
  scene.fog = new THREE.FogExp2(0xce7771, 0.00875);
  const uniforms = {
    distanceAlong,
    carX: { value: 0 },
    brake: { value: 0 },
    boost: { value: 0 },
    extend: { value: 0 },
  };
  wetRoad(scene, skyMap, uniforms);
  function repeat(mesh, length, C, offset) {
    const first = mesh.bake(scene),
      copies = [first];
    for (let i = 1; i < C; i++) {
      const copy = first.clone();
      scene.add(copy);
      copies.push(copy);
    }
    return (dist) => {
      const shift = (((dist + offset) % length) + length) % length;
      for (let i = 0; i < C; i++) copies[i].position.z = shift - length * i;
    };
  }
  const rail = repeat(waterfront(), 40, 6, 6);
  const bridge = repeat(arch(), 94, 4, 71);
  const skyline = repeat(officeTower(7), 90, 4, 4);
  return (s) => {
    rail(s.distance);
    bridge(s.distance);
    skyline(s.distance);
    uniforms.carX.value = s.x;
    uniforms.brake.value = Number(s.braking);
    uniforms.boost.value = Number(s.boosting);
    uniforms.extend.value = s.index > 0 && s.index % 2 === 0 ? s.flash : 0;
  };
}
