import * as THREE from "../vendor/three.module.min.js";
import { batch, painted, label } from "./mesh.js";

// The paint reflects broad sunset bands and the passing gantry lights. The
// clear coat and rear glass each use the same moving highway environment.
function paint(distance) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { distanceAlong: distance },
    vertexShader: `
    attribute vec3 color;
    varying vec3 tint, n, eye, positionWorld;
    void main(){
      tint=color; n=normalMatrix*normal;
      vec4 p=modelViewMatrix*vec4(position,1.);
      positionWorld=(modelMatrix*vec4(position,1.)).xyz;
      eye=-p.xyz;gl_Position=projectionMatrix*p;
    }`,
    fragmentShader: `
    varying vec3 tint,n,eye,positionWorld;
    uniform float distanceAlong;
    void main(){
      vec3 N=normalize(n), V=normalize(eye), R=reflect(-V,N);
      float f=pow(1.-abs(dot(N,V)),3.);
      float sky=smoothstep(-.04,.34,R.y);
      vec3 light=mix(vec3(.092,.11,.17),vec3(.62,.78,.99),sky);
      light+=vec3(1.,.55,.22)*exp(-abs(R.y-.12)*12.);
      float phase=R.x*1.5+positionWorld.x*.024;
      float posts=pow(.5+.5*cos(phase*37.),19.);
      vec3 lines=vec3(.46,.82,1.)*posts*.4*sky;
      float row=R.z*5.+.7*(positionWorld.z-distanceAlong);
      lines+=vec3(1.,.74,.45)*pow(abs(cos(row*.38)),28.)*.94*sky;
      float gloss=1.-smoothstep(.016,.23,tint.r);
      vec3 c=tint*(.28+abs(N.y)*1.22+.23*R.x)+
        (light*.47+lines)*(.18+f*.63+.23*gloss);
      c+=vec3(1.,.74,.39)*pow(max(0.,dot(R,normalize(vec3(-.56,.25,-.57)))),47.)*1.35;
      c+=vec3(.42,.037,.014)*exp(-abs(positionWorld.y-.74)*19.)*.36;
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
  });
}
export function coupe(scene, distance) {
  const car = new THREE.Group();
  scene.add(car);
  const body = batch(),
    trim = batch(),
    led = batch();
  const copper = 0xe83e14,
    scarlet = 0x9e2315,
    carbon = 0x10121c,
    black = 0x080912;
  const glass = 0x0b1321,
    steel = 0x777d8c,
    dark = 0x252639;
  // Longitudinal loft. Crest, shoulder, bumper, rear haunch and side skirts
  // follow distinct contour lines, giving the GT a low, very wide silhouette.
  const rings = [
    [-2.21, 0.86, 0.54],
    [-1.93, 0.99, 0.7],
    [-1.54, 1.03, 0.85],
    [-1.07, 1.01, 0.86],
    [-0.37, 0.97, 0.8],
    [0.35, 1, 0.83],
    [0.95, 1.08, 0.92],
    [1.44, 1.126, 0.97],
    [1.78, 1.105, 0.937],
    [2.06, 1.028, 0.875],
    [2.14, 0.978, 0.775],
  ];
  function rim([z, w, h], side) {
    return [
      [0, h + 0.01, z],
      [side * w * 0.65, h + 0.001, z],
      [side * w * 0.92, h + 0.046, z],
      [side * w, h - 0.031, z],
      [side * w * 1.01, 0.54, z],
      [side * w * 0.983, 0.42, z],
      [side * w * 0.93, 0.25, z],
      [side * w * 0.89, 0.173, z],
      [0, 0.17, z],
    ];
  }
  function window([z, w, h], side) {
    return [
      [0, h + 0.018, z],
      [side * w * 0.8, h, z],
      [side * w * 0.967, h - 0.032, z],
      [side * w, h - 0.092, z],
      [side * 0.92, 0.789, z],
      [side * 0.82, 0.682, z],
    ];
  }
  function loft(list, profile, finish) {
    for (const side of [-1, 1])
      for (let i = 1; i < list.length; i++) {
        const a = profile(list[i - 1], side),
          b = profile(list[i], side);
        for (let j = 1; j < a.length; j++) body.quad(a[j - 1], a[j], b[j], b[j - 1], finish(i, j));
      }
  }
  loft(rings, rim, (_, j) => [0, copper, copper, copper, scarlet, scarlet, copper, carbon, black][j]);
  loft(
    [
      [-1.29, 0.845, 0.83],
      [-0.44, 0.686, 1.24],
      [-0.18, 0.677, 1.294],
      [0.43, 0.68, 1.31],
      [0.61, 0.688, 1.295],
      [1.51, 0.82, 0.92],
    ],
    window,
    (i, j) => (j >= 4 || i === 1 || i === 5 ? glass : carbon),
  );
  for (const side of [-1, 1]) {
    // Rear buttresses and louvers. The centre glass catches the sky.
    const p = side;
    body.quad(
      [p * 0.67, 1.278, 0.58],
      [p * 0.773, 0.944, 1.48],
      [p * 0.96, 0.926, 1.54],
      [p * 0.786, 1.067, 0.76],
      copper,
    );
    body.quad(
      [p * 0.786, 1.067, 0.76],
      [p * 0.96, 0.926, 1.54],
      [p * 0.919, 0.806, 1.32],
      [p * 0.81, 0.8, 0.35],
      scarlet,
    );
    body.pipe(steel, [p * 0.67, 1.28, 0.57], [p * 0.816, 0.942, 1.48], 0.014);
    trim.box(carbon, p * 0.949, 0.876, -0.64, 0.27, 0.08, 0.094);
    body.box(copper, p * 1.078, 0.94, -0.64, 0.22, 0.102, 0.208, [0, p * 0.29, 0]);
    trim.box(black, p * 1.077, 0.936, -0.527, 0.169, 0.067, 0.012, [0, p * 0.29, 0]);
    for (const z of [-1.42, 1.41]) {
      trim.mesh(
        new THREE.CylinderGeometry(0.342, 0.342, 0.355, 20),
        black,
        [p * 0.975, 0.346, z],
        [0, 0, Math.PI / 2],
        true,
      );
      trim.mesh(
        new THREE.CylinderGeometry(0.24, 0.24, 0.036, 20),
        dark,
        [p * 1.147, 0.346, z],
        [0, 0, Math.PI / 2],
        true,
      );
      for (let j = 0; j < 6; j++)
        trim.box(steel, p * 1.175, 0.346, z, 0.025, 0.397, 0.036, [(j * Math.PI) / 6, 0, 0]);
      for (let j = 0; j < 18; j++) {
        const a = (j * Math.PI) / 18,
          b = ((j + 1) * Math.PI) / 18;
        const wheel = (t) => [p * 1.147, 0.343 + 0.4 * Math.sin(t), z + 0.4 * Math.cos(t)];
        trim.pipe(carbon, wheel(a), wheel(b), 0.024, 4);
      }
    }
    // Blocked-out rear corner vents and cut-back arches.
    body.quad(
      [p * 0.971, 0.773, 2.155],
      [p * 1.112, 0.841, 1.753],
      [p * 1.081, 0.298, 1.733],
      [p * 0.973, 0.279, 2.093],
      scarlet,
    );
    body.quad(
      [p * 0.973, 0.277, 2.093],
      [p * 1.081, 0.298, 1.733],
      [p * 1.139, 0.132, 1.721],
      [p * 1.021, 0.138, 2.113],
      carbon,
    );
    trim.box(black, p * 0.878, 0.44, 2.162, 0.277, 0.371, 0.029, [0, p * 0.14, 0]);
    for (let i = 0; i < 5; i++)
      trim.box(dark, p * 0.872, 0.323 + i * 0.053, 2.186, 0.242, 0.016, 0.038, [
        0.18,
        p * 0.14,
        0.03 * p,
      ]);
    body.box(copper, p * 0.703, 0.411, 2.177, 0.068, 0.25, 0.06, [0, 0, -0.42 * p]);
    for (const z of [0.93, 1.06, 1.19, 1.32])
      trim.box(carbon, p * 0.913, 0.96 + (z - 1.08) * 0.13, z, 0.207, 0.034, 0.069, [0.13, 0, 0]);
    // Wide pressure wing, fine trailing line and separate uprights.
    body.box(carbon, p * 0.708, 0.968, 1.844, 0.048, 0.3, 0.192, [-0.21, 0, 0]);
    body.box(carbon, p * 1.108, 1.102, 1.936, 0.027, 0.176, 0.402, [0.17, 0, 0]);
    led.box(0xffbd65, p * 1.127, 1.131, 1.89, 0.013, 0.03, 0.291);
    trim.box(black, p * 0.444, 0.199, 2.209, 0.39, 0.157, 0.1);
    for (let j = 0; j < 2; j++) {
      const x = p * (0.409 + j * 0.185);
      trim.mesh(
        new THREE.CylinderGeometry(0.082, 0.082, 0.16, 16),
        steel,
        [x, 0.204, 2.332],
        [Math.PI / 2, 0, 0],
      );
      trim.mesh(
        new THREE.CylinderGeometry(0.066, 0.066, 0.011, 16),
        black,
        [x, 0.204, 2.427],
        [Math.PI / 2, 0, 0],
      );
    }
    for (let j = 0; j < 3; j++)
      trim.box(black, p * (0.057 + j * 0.088), 0.174, 2.22, 0.027, 0.179, 0.26);
    // Two long lamps and a set of inset individual cells.
    for (let i = 0; i < 10; i++) {
      const x = 0.375 + i * 0.056;
      led.box(i === 0 ? 0xff7f45 : 0xff1518, p * x, 0.687, 2.221, 0.031, 0.076, 0.013, [
        0,
        0,
        -p * 0.31,
      ]);
    }
    led.box(0xff3e2a, p * 0.926, 0.672, 2.198, 0.042, 0.17, 0.052, [0, 0, -0.21 * p]);
    led.box(0xff3e29, p * 1.038, 0.716, 1.972, 0.031, 0.06, 0.325, [-0.146, 0.32 * p, 0]);
  }
  for (let i = 0; i < 6; i++)
    trim.box(
      carbon,
      0,
      1.264 - i * 0.057,
      0.747 + i * 0.134,
      1.386 + i * 0.035,
      0.024,
      0.065,
      [0.25, 0, 0],
    );
  body.box(carbon, 0, 1.113, 1.915, 2.203, 0.055, 0.366, [-0.07, 0, 0]);
  trim.box(steel, 0, 1.129, 2.096, 2.17, 0.012, 0.012);
  body.box(copper, 0, 0.796, 2.037, 1.95, 0.159, 0.27);
  trim.box(black, 0, 0.675, 2.142, 1.943, 0.206, 0.084);
  trim.box(0x36131d, 0, 0.697, 2.191, 1.857, 0.14, 0.034);
  led.box(0xff2a12, 0, 0.748, 2.221, 1.875, 0.052, 0.014);
  led.box(0xffede1, 0, 0.753, 2.232, 1.813, 0.014, 0.009);
  led.box(0xff3d37, 0, 0.609, 2.204, 1.864, 0.017, 0.015);
  body.box(scarlet, 0, 0.43, 2.103, 1.95, 0.3, 0.121);
  body.box(copper, 0, 0.544, 2.17, 1.62, 0.054, 0.06);
  trim.box(carbon, 0, 0.39, 2.174, 1.1, 0.248, 0.038);
  for (let i = 0; i < 26; i++) trim.box(dark, -0.48 + i * 0.038, 0.39, 2.196, 0.011, 0.19, 0.013);
  trim.box(black, 0, 0.161, 2.146, 2.034, 0.093, 0.184);
  trim.box(steel, 0, 0.415, 2.308, 0.554, 0.166, 0.02);
  const plate = painted(512, 144, (ctx, w, h) => {
    ctx.fillStyle = "#f4bb5f";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#100e11";
    ctx.textAlign = "center";
    ctx.font = "900 112px monospace";
    ctx.fillText("RLY·026", w / 2, 115);
  });
  label(car, plate, 0.536, 0.152, 0, 0.416, 2.341);
  const badge = painted(512, 92, (ctx, w, h) => {
    ctx.fillStyle = "#f5f0d8";
    ctx.font = "bold 76px monospace";
    ctx.textAlign = "center";
    ctx.fillText("N O V A", w / 2, 74);
  });
  label(car, badge, 0.621, 0.111, 0, 0.662, 2.224);
  // Pinstriped deck lid.
  for (const x of [-0.34, 0.34]) {
    trim.box(carbon, x, 0.931, 1.881, 0.117, 0.041, 0.4, [0.235, 0, 0]);
    trim.box(carbon, x, 0.878, 2.087, 0.117, 0.023, 0.199);
    trim.box(carbon, x, 0.811, 2.175, 0.117, 0.13, 0.02);
  }
  body.bake(car, paint(distance));
  trim.bake(car);
  led.bake(car);
  const lamp = painted(256, 128, (c, w, h) => {
    c.translate(w / 2, h / 2);
    c.scale(2, 1);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 64);
    g.addColorStop(0, "#ff3517");
    g.addColorStop(0.16, "#ff240c88");
    g.addColorStop(0.51, "#ff0d0133");
    g.addColorStop(1, "#ff1e0000");
    c.fillStyle = g;
    c.fillRect(-64, -64, 128, 128);
  });
  const glows = [-0.643, 0.643].map((x) => {
    const glow = label(car, lamp, 1.68, 0.56, x, 0.734, 2.247);
    glow.material.blending = THREE.AdditiveBlending;
    return glow;
  });
  const jets = [-0.492, 0.492].map((x) => {
    const glow = label(car, lamp, 1.07, 0.74, x, 0.225, 2.384);
    glow.material.blending = THREE.AdditiveBlending;
    return glow;
  });
  return (s) => {
    car.position.set(s.x, 0.011 * Math.sin(s.distance * 1.23), 0);
    car.rotation.set(
      s.braking ? -0.024 : s.boosting ? 0.016 : 0,
      -s.lateral * 0.014,
      -s.lateral * 0.008,
    );
    for (const glow of glows) glow.material.opacity = s.braking ? 1 : 0.54;
    for (const jet of jets) jet.visible = s.boosting;
  };
}
