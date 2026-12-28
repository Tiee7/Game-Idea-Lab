// Wind Court. Paint the distant scroll and tile maps once, then project them
// onto the courtyard and sky. The placement of the lanterns drives the wet floor.
import * as T from "../vendor/three.module.min.js";

const tau = Math.PI * 2;
function dice(start) {
  return () => ((start = (Math.imul(start, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
}
export function texture(w, h, fn) {
  const image = document.createElement("canvas");
  image.width = w;
  image.height = h;
  fn(image.getContext("2d"), w, h);
  const t = new T.CanvasTexture(image);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
function mist(c, x, y, w, h, color) {
  c.save();
  c.translate(x, y);
  c.scale(w, h);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + "00");
  c.fillStyle = g;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}
function backdrop(c, w, h) {
  const r = dice(180),
    floor = 390;
  const g = c.createLinearGradient(0, 150, 0, floor + 45);
  for (const [u, col] of [
    [0, "#0b1631"],
    [0.47, "#294571"],
    [0.71, "#8796b6"],
    [0.87, "#d89891"],
    [1, "#47293f"],
  ])
    g.addColorStop(u, col);
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 800; i++) {
    c.fillStyle = r() > 0.6 ? "#b7daef80" : "#f7e0c54d";
    c.fillRect(r() * w, 100 + r() * 200, r() * 1.6, 1);
  }
  mist(c, 1680, 320, 295, 208, "#8ed5fbdf");
  mist(c, 1680, 320, 115, 105, "#cbfcffe6");
  c.fillStyle = "#fff8dd";
  c.beginPath();
  c.arc(1680, 320, 35, 0, tau);
  c.fill();
  c.save();
  c.clip();
  for (let i = 0; i < 40; i++)
    mist(c, 1650 + r() * 60, 290 + r() * 60, r() * 16, 6 + r() * 22, "#ad967228");
  c.restore();
  for (let i = 0; i < 280; i++) {
    const x = r() * w,
      y = r() * 150 + 193;
    mist(c, x, y, 40 + r() * 180, 4 + r() * 9, r() > 0.45 ? "#15254c3c" : "#c3daef2b");
  }
  // Successive ridges and a pine line, interrupted by pagoda silhouettes.
  function peak(x, y, d, col) {
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(x - d, y);
    c.quadraticCurveTo(x - d * 0.55, y + d * 0.08, x, y - d * 0.39);
    c.quadraticCurveTo(x + d * 0.55, y + d * 0.08, x + d, y);
    c.lineTo(x + d * 0.7, y + d * 0.16);
    c.lineTo(x - d * 0.7, y + d * 0.16);
    c.fill();
  }
  function shrine(x, y, n, size, col) {
    c.save();
    c.translate(x, y);
    c.scale(size, size);
    for (let j = 0; j < n; j++) {
      const d = 50 - j * 5;
      c.fillStyle = col;
      c.fillRect(-d * 0.55, -21, d * 1.1, 32);
      for (let a = -2; a <= 2; a++) {
        c.fillStyle = r() > 0.3 ? "#ffd790" : "#693747";
        c.fillRect(a * d * 0.19 - 1, -13, 2, 6);
      }
      peak(0, -23, d, col);
      c.fillRect(-d, -27, 1, 5);
      c.fillRect(d, -27, 1, 5);
      c.translate(0, -25);
    }
    c.fillRect(-1, -34, 2, 29);
    for (let z = 0; z < 4; z++) c.fillRect(-2, -22 + z * 3, 4, 1);
    c.restore();
  }
  for (let layer = 0; layer < 4; layer++) {
    const color = ["#5c6e98", "#354574", "#25315a", "#28294a"][layer];
    for (let x = 0, y = 0; x < w; x += 2) {
      y = y * 0.97 + r() * 4 - 2;
      const v = Math.min(1, Math.abs(x - 1680) / 110);
      const top =
        369 +
        layer * 18 -
        v *
          (22 +
            21 * Math.sin(x * 0.023 + layer * 11) +
            12 * Math.sin(x * 0.047 + layer) +
            6 * Math.cos(x * 0.157) +
            y);
      c.fillStyle = color;
      c.fillRect(x, top, 2, 500 - top);
      if (layer > 0 && r() < 0.32) {
        const d = 3 + r() * 10;
        c.beginPath();
        c.moveTo(x - d * 0.33, top + 4);
        c.lineTo(x, top - d);
        c.lineTo(x + d * 0.33, top + 4);
        c.fill();
      }
      if (layer > 1 && r() > 0.9) {
        c.fillStyle = "#ffca8b";
        c.fillRect(x, top + 5 + r() * 13, 1 + r() * 2, 1.5);
      }
    }
    if (layer === 1)
      for (const x of [295, 910, 1375, 1832, 2200, 2980, 3490]) shrine(x, 372, 5, 0.68, "#263257");
    if (layer === 2)
      for (const x of [400, 1130, 1550, 1903, 2650, 2940, 3725]) shrine(x, 393, 3, 0.52, "#1a2445");
    for (let j = 0; j < 70; j++)
      mist(c, r() * w, 360 + layer * 17 + r() * 18, 70 + r() * 170, 15 + r() * 15, "#b7d6f440");
  }
}

function cherry(c) {
  const r = dice(901);
  c.translate(130, 115);
  c.scale(0.66, 0.85);
  function branch(x, y, a, d, w) {
    const dx = x + Math.sin(a) * d,
      dy = y - Math.cos(a) * d;
    c.lineCap = "round";
    c.strokeStyle = "#171727";
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + (dx - x) * 0.3 + (r() - 0.5) * d * 0.4, y + (dy - y) * 0.7, dx, dy);
    c.stroke();
    if (w > 2) {
      branch(dx, dy, a * 0.79 + r() - 0.55, d * 0.79, w * 0.62);
      branch(dx, dy, a + 0.5 + r() * 0.6, d * 0.66, w * 0.66);
      if (w > 6) branch(dx, dy, a - 0.7 - r() * 0.6, d * 0.75, w * 0.54);
    } else {
      for (let j = 0; j < 40; j++) {
        const p = r() * tau,
          z = r() * 33;
        c.fillStyle = ["#351b39", "#5b2242", "#871d40", "#a43758", "#d35b74", "#ff9c99"][
          Math.floor(1.8 * (1 - Math.sin(p)) + r() * 2.35)
        ];
        c.beginPath();
        c.ellipse(
          dx + Math.cos(p) * z * 1.25,
          dy + Math.sin(p) * z * 0.6,
          1 + r() * 6,
          1 + r() * 3,
          p,
          0,
          tau,
        );
        c.fill();
      }
    }
  }
  branch(365, 755, -0.37, 168, 44);
  branch(318, 599, 0.65, 99, 27);
  branch(327, 640, -1, 109, 20);
}

function paving(c, w, h) {
  // Fine grit over several scales of staining, worn edges, and brass inlays.
  const r = dice(407);
  c.fillStyle = "#444354";
  c.fillRect(0, 0, w, h);
  const stride = w / 24;
  for (let j = 0; j < 24; j++) {
    for (let i = 0; i < 24; i++) {
      const x = i * stride,
        y = j * stride,
        b = 64 + Math.round(r() * 13);
      c.fillStyle = "rgb(" + b + "," + (b + 9) + "," + (b + 24) + ")";
      c.fillRect(x + 1, y + 1, stride - 2, stride - 2);
      c.fillStyle = "#9fadc599";
      c.fillRect(x + 1, y + 1, stride - 1, 1);
      if (r() > 0.66) {
        c.strokeStyle = "#262238a0";
        c.beginPath();
        c.moveTo(x, y);
        for (let k = 1; k < 6; k++) c.lineTo(x + k * 3 + 5 * r(), y + k * 4 + 4 * r());
        c.stroke();
      }
    }
  }
  for (const radius of [6, 6.08, 6.35, 7.5, 7.53, 1.4, 1.46, 1.76]) {
    c.strokeStyle = "#dab685a1";
    c.lineWidth = radius === 6 ? 3 : 1.5;
    c.beginPath();
    c.arc(w / 2, h / 2, (radius * w) / 24, 0, tau);
    c.stroke();
  }
  for (let j = 0; j < 4700; j++) {
    const x = r() * w,
      y = r() * w;
    if (j < 900) mist(c, x, y, 10 + r() * 146, 5 + r() * 52, "#15152c30");
    const q = Math.hypot(x / w - 0.5, y / w - 0.5);
    if (q < 0.28 && r() < 0.86) continue;
    c.fillStyle = r() > 0.2 ? "#da5877ba" : "#ffb9a7bd";
    c.beginPath();
    c.ellipse(x, y, 1 + r() * 2, 0.5 + r() * 1.2, tau * r(), 0, tau);
    c.fill();
  }
  const raw = c.getImageData(0, 0, w, h),
    p = raw.data;
  for (let k = 0; k < p.length; k += 4) {
    const u = 26 * r() - 13;
    p[k] += u;
    p[k + 1] += u;
    p[k + 2] += u;
  }
  c.putImageData(raw, 0, 0);
}

function stone(sky) {
  // Project the sky and lantern light onto the wet paving in reflection space.
  return new T.ShaderMaterial({
    uniforms: { paving: { value: texture(1024, 1024, paving) }, panorama: { value: sky } },
    vertexShader: `
      varying vec3 world;
      void main(){
        world=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader: `
      varying vec3 world;
      uniform sampler2D paving, panorama;
      void main(){
        vec3 base=texture2D(paving,world.xz/24.+.5).rgb;
        vec3 v=normalize(world-cameraPosition);
        float ripple=base.g*1.5-.065;
        vec2 ref=vec2(.5+atan(v.x,-v.z)*.159155+ripple*.08,
                      .238-v.y*1.274+ripple*.42);
        vec3 light=texture2D(panorama,ref).rgb;
        float angle=atan(world.x,world.z), d=length(world.xz);
        vec2 lamp=sin(round(angle*2.54648)*.392699+vec2(0.,1.570796))*10.3;
        vec2 path=world.xz-lamp;
        float across=dot(path,vec2(v.z,-v.x));
        float gleam=exp(-6.*abs(across+ripple))*smoothstep(2.,9.,d);
        vec3 lit=base*.9+light*(.05+base.g*2.0)*(1.-smoothstep(.25,.6,-v.y));
        lit+=vec3(1.,.245,.078)*(.5*gleam+3./(2.+dot(path,path)))*base.r*9.;
        gl_FragColor=vec4(lit,1.);
        #include <colorspace_fragment>
      }`,
  });
}

function lantern(c) {
  mist(c, 128, 128, 128, 128, "#ff4218ab");
  mist(c, 128, 128, 64, 72, "#ff943eda");
  c.fillStyle = "#160e22";
  c.fillRect(117, 100, 22, 56);
  c.fillStyle = "#ff5926";
  c.beginPath();
  c.roundRect(111, 104, 34, 48, 9);
  c.fill();
  c.fillStyle = "#ffebb0";
  c.beginPath();
  c.roundRect(115, 106, 26, 43, 8);
  c.fill();
  for (let v = 108; v < 150; v += 4) {
    c.fillStyle = "#b73f225d";
    c.fillRect(112, v, 32, 1);
  }
}
export function courtyard(scene) {
  const sky = texture(4096, 512, backdrop);
  sky.wrapS = T.RepeatWrapping;
  sky.repeat.x = -1;
  const scroll = new T.Mesh(
    new T.CylinderGeometry(80, 80, (80 * tau) / 8, 128, 1, true),
    new T.MeshBasicMaterial({ map: sky, side: T.BackSide }),
  );
  scroll.position.y = (80 * (390 - 256) * tau) / 4096;
  scene.add(scroll);
  const ground = new T.Mesh(new T.PlaneGeometry(24, 24), stone(sky));
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
  const blossoms = new T.MeshBasicMaterial({
    map: texture(768, 768, cherry),
    alphaTest: 0.35,
    side: T.DoubleSide,
  });
  const light = new T.SpriteMaterial({ map: texture(256, 256, lantern), depthWrite: false });
  const timber = new T.MeshLambertMaterial({ color: 0xad301d });
  const lacquer = new T.MeshLambertMaterial({ color: 0x231b2c });
  const boxes = [];
  function beam(root, x, y, z, width, height, depth, material = timber) {
    boxes.push([root, x, y, z, width, height, depth, material]);
  }
  for (let i = 0; i < 32; i++) {
    const a = (i * tau) / 32,
      root = new T.Group();
    root.rotation.y = a;
    scene.add(root);
    for (const y of [0.1, 0.44, 0.82])
      beam(root, 0, y, 10.3, 2.1, 0.07, 0.09, y === 0.1 ? lacquer : timber);
    beam(root, 0, 0.45, 10.26, 0.14, 0.98, 0.14);
    beam(root, 0, 0.99, 10.26, 0.24, 0.1, 0.24, lacquer);
    if (i % 2 === 0) {
      const lamp = new T.Sprite(light);
      lamp.position.set(0, 1.47, 10.26);
      lamp.scale.setScalar(3.4);
      root.add(lamp);
      beam(root, 0, 1.085, 10.26, 0.18, 0.18, 0.18, lacquer);
    }
    if ([3, 8, 10, 12, 15, 21, 23, 26, 29, 31].includes(i)) {
      const tree = new T.Mesh(new T.PlaneGeometry(10, 10), blossoms);
      tree.scale.x = i % 2 ? -1 : 1;
      tree.position.set(0, 4.7, 14 + (i % 3));
      root.add(tree);
    }
    if ([6, 14, 23, 30].includes(i)) {
      for (const side of [-1, 1]) {
        beam(root, 3 * side, 2.4, 14, 0.38, 5.4, 0.38);
        beam(root, 3 * side, 0.4, 14, 0.5, 0.94, 0.5, lacquer);
        beam(root, 3 * side, 5.07, 14, 0.5, 0.18, 0.5, lacquer);
        beam(root, 3 * side, 2.05, 14, 0.65, 0.08, 0.65, lacquer);
        const lamp = new T.Sprite(light);
        lamp.position.set(side * 2.3, 3.15, 14);
        lamp.scale.setScalar(4);
        root.add(lamp);
        beam(root, side * 2.3, 3.84, 14, 0.028, 0.72, 0.028, lacquer);
      }
      beam(root, 0, 4.2, 14, 7.9, 0.23, 0.27);
      beam(root, 0, 4.58, 14, 0.55, 0.82, 0.28, lacquer);
      for (let k = -5; k <= 5; k++) {
        beam(root, k * 0.92, 5 + k * k * 0.012, 14, 0.94, 0.32, 0.48);
        beam(root, k * 0.92, 5.25 + k * k * 0.013, 14, 0.95, 0.18, 0.74, lacquer);
      }
    }
  }
  // Reduce the repeated fence and gate hardware to two static draw calls.
  for (const mat of [lacquer, timber]) {
    const parts = boxes.filter((b) => b.at(-1) === mat);
    const batch = new T.InstancedMesh(new T.BoxGeometry(), mat, parts.length);
    parts.forEach(([group, x, y, z, w, h, d], i) => {
      group.updateMatrix();
      const m = new T.Matrix4().makeScale(w, h, d).setPosition(x, y, z);
      batch.setMatrixAt(i, m.premultiply(group.matrix));
    });
    scene.add(batch);
  }
  const r = dice(33);
  const leaves = new T.InstancedMesh(new T.OctahedronGeometry(0.037), new T.MeshBasicMaterial(), 290);
  const leaf = new T.Object3D();
  const wind = Array.from({ length: leaves.count }, (_, i) => {
    leaves.setColorAt(i, new T.Color(i % 3 ? 0xffb6bd : 0xf34872));
    return [r() * 16 - 8, r() * 6, r() * 16 - 8];
  });
  scene.add(leaves);
  return (cam, time) => {
    scroll.position.x = cam.position.x;
    scroll.position.z = cam.position.z;
    wind.forEach(([x, y, z], i) => {
      leaf.position.set(
        ((x + 8 + time * 0.55) % 16) - 8,
        (y + Math.cos(i + time) * 0.15 - ((time * 0.67) % 6) + 6.2) % 6,
        z + 0.5 * Math.sin(i + time),
      );
      leaf.rotation.set(y + time, x + time * 4, z + time * 3);
      leaf.scale.set(1, 0.55, 0.09);
      leaf.updateMatrix();
      leaves.setMatrixAt(i, leaf.matrix);
    });
    leaves.instanceMatrix.needsUpdate = true;
  };
}
