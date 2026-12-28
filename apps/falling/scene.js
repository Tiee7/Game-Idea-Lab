import * as T from "../vendor/three.module.min.js";
import { batch, texture, halo } from "../three-shapes.js";
import { cluster } from "./game.js";
const PI = Math.PI,
  base = -2.61;
const palette = { A: 0x00baa9, B: 0x9f53ea, C: 0xf89929, R: 0xff2337, P: 0x7ae7ff };
const runes = { A: "◇", B: "✦", C: "△", R: "×", P: "♢" };
function seal(type) {
  return texture(192, 192, (c) => {
    c.translate(96, 96);
    const ink = { A: "#bdfff0", B: "#f2d8ff", C: "#fff1b0", R: "#ffdfb3", P: "#ffffff" }[type];
    const fill = { A: "#0baca8", B: "#9155de", C: "#eb881c", R: "#e82336", P: "#25aed5" }[type];
    c.fillStyle = fill;
    c.strokeStyle = ink;
    c.lineWidth = 5;
    c.lineJoin = "round";
    c.lineCap = "round";
    function path(points, solid = false) {
      c.beginPath();
      c.moveTo(...points[0]);
      for (const p of points.slice(1)) c.lineTo(...p);
      if (solid) {
        c.closePath();
        c.fill();
      } else c.stroke();
    }
    const glaze = c.createLinearGradient(0, -96, 0, 96);
    glaze.addColorStop(0, "#ffffff55");
    glaze.addColorStop(0.57, "#ffffff00");
    glaze.addColorStop(1, "#14042041");
    c.fillRect(-96, -96, 192, 192);
    c.fillStyle = glaze;
    c.fillRect(-96, -96, 192, 192);
    for (let i = 0; i < 4; i++) {
      c.rotate(PI / 2);
      path([
        [59, 77],
        [77, 77],
        [77, 59],
      ]);
    }
    c.fillStyle = ink;
    c.lineWidth = 11;
    if (type === "A") {
      path([
        [0, -57],
        [47, 0],
        [0, 57],
        [-47, 0],
        [0, -57],
      ]);
      path(
        [
          [0, -24],
          [17, 0],
          [0, 24],
          [-17, 0],
        ],
        true,
      );
    } else if (type === "B") {
      const points = [];
      for (let j = 0; j < 8; j++) {
        const r = j % 2 ? 23 : 66;
        points.push([r * Math.cos((j * PI) / 4), r * Math.sin((j * PI) / 4)]);
      }
      path(points, true);
    } else if (type === "C") {
      path([
        [0, -55],
        [54, 43],
        [-54, 43],
        [0, -55],
      ]);
      c.lineWidth = 8;
      path([
        [-44, 13],
        [44, 13],
      ]);
    } else if (type === "R") {
      c.lineWidth = 23;
      path([
        [-44, -44],
        [44, 44],
      ]);
      path([
        [44, -44],
        [-44, 44],
      ]);
    } else {
      c.fillStyle = "#ffffff";
      for (let i = 0; i < 2; i++) {
        c.scale(-1, 1);
        for (let j = 0; j < 3; j++)
          path(
            [
              [11, 6 + 18 * j],
              [84 - 13 * j, -54 + 25 * j],
              [66 - j * 11, -11 + 25 * j],
              [12, 24 + 18 * j],
            ],
            true,
          );
      }
      path(
        [
          [0, -31],
          [18, 4],
          [0, 49],
          [-18, 4],
        ],
        true,
      );
    }
  });
}
function night(c, w, h) {
  let seed = 7;
  const rand = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
  const g = c.createLinearGradient(0, 0, 0, h);
  for (const [y, color] of [
    [0, "#0a0f24"],
    [0.36, "#482966"],
    [0.8, "#1e1028"],
    [1, "#090a15"],
  ])
    g.addColorStop(y, color);
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 830; i++) {
    const x = rand() * w,
      y = rand() * h,
      d = rand() * 13 + 1;
    const star = c.createRadialGradient(x, y, 0, x, y, d);
    star.addColorStop(0, "#ffe49fd9");
    star.addColorStop(0.13, "#fd76869c");
    star.addColorStop(1, "#e6389200");
    c.fillStyle = star;
    c.fillRect(x - d, y - d, d * 2, d * 2);
  }
}
export function build(canvas) {
  const gl = canvas.getContext("webgl2", { antialias: true });
  if (!gl) return flat(canvas);
  const r = new T.WebGLRenderer({ canvas, context: gl }),
    cam = new T.PerspectiveCamera(32, 1.6, 0.1, 80);
  cam.position.set(0, 0.52, 17.6);
  cam.lookAt(0, 0.04, 0);
  cam.updateMatrixWorld();
  const back = new T.Scene(),
    scene = new T.Scene(),
    buffer = new T.WebGLRenderTarget(2, 2, { samples: 4 });
  buffer.texture.colorSpace = T.SRGBColorSpace;
  back.background = texture(1280, 800, night);
  const metal = new T.MeshPhongMaterial({ specular: 0x947358, shininess: 37 }),
    stone = new T.MeshLambertMaterial({ flatShading: true }),
    light = new T.MeshBasicMaterial();
  for (const root of [back, scene]) {
    const key = new T.DirectionalLight(0xfff2d8, 2.67);
    key.position.set(-4, 7, 4);
    const fill = new T.DirectionalLight(0x9b88ff, 1.47);
    fill.position.set(6, 2, 1);
    root.add(new T.HemisphereLight(0xffe8fb, 0x75639a, 1.3), key, fill);
  }
  const glow = halo(),
    ink = 0x151125,
    bronze = 0x93553a,
    gold = 0xffbe56,
    sky = 0x59fff1;
  const disk = new T.CylinderGeometry(0.5, 0.5, 1, 24),
    chip = new T.OctahedronGeometry(1);
  const b = batch(back);
  const rx = [PI / 2, 0, 0];
  function shine(parent, col, x, y, z, w) {
    const s = new T.Sprite(
      new T.SpriteMaterial({
        map: glow,
        color: col,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
    s.scale.setScalar(w);
    s.position.set(x, y, z);
    parent.add(s);
    return s;
  }
  b.box(stone, ink, 0, 0.41, -0.646, 8.54, 7.52, 0.42);
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 7; j++) {
      const x = i - 3.5,
        y = base + j;
      b.box(stone, (i + j) % 2 ? 0x2a213c : 0x211937, x, y, -0.381, 0.953, 0.947, 0.089);
      b.add(chip, metal, 0x53405e, [x, y, -0.316], [0.073, 0.109, 0.036]);
    }
  }
  for (const i of [-1, 1]) {
    const x = i * 4.229;
    b.box(metal, bronze, x, 0.364, -0.133, 0.42, 7.58, 0.493);
    b.box(metal, 0x362638, x, 0.38, 0.125, 0.276, 7.692, 0.091);
    b.box(metal, gold, x + i * 0.145, 0.38, 0.172, 0.034, 7.69, 0.085);
    b.box(light, 0xedd695, x - i * 0.141, 0.386, 0.197, 0.023, 7.48, 0.036);
    for (let j = 0; j < 8; j++) {
      const y = j - 3.034;
      b.box(metal, gold, x, y, 0.202, 0.292, 0.309, 0.068, [0, 0, 0.785]);
      b.add(chip, metal, 0x533641, [x, y, 0.283], [0.141, 0.141, 0.101]);
    }
    for (let j = 0; j < 6; j++) {
      const q = i * (5.31 + j * 0.572),
        height = 8.21 + Math.sin(j) * 1.18;
      b.box(metal, 0x30213f, q, -0.86, -1.91, 0.441, height, 0.354);
      b.box(metal, bronze, q + 0.146, -0.86, -1.689, 0.041, height, 0.056);
      b.add(chip, metal, 0x452b53, [q, height * 0.5 - 0.86, -1.83], [0.324, 0.945, 0.143]);
      b.add(chip, light, 0xff7ab8, [q, height * 0.5 - 0.86, -1.676], [0.052, 0.32, 0.043]);
    }
    for (let j = 0; j < 5; j++) {
      const q = i * (5.409 + 0.787 * (j % 2)),
        y = (j - 2) * 2.381,
        d = j % 2 ? 1.27 : 0.946;
      for (const [radius, z, col] of [
        [d, -1.069, bronze],
        [0.92 * d, -1.01, 0x342341],
        [0.61 * d, -0.926, gold],
        [0.531 * d, -0.91, 0x452641],
      ]) {
        b.add(disk, metal, col, [q, y, z], [radius * 2, 0.083, radius * 2], rx);
      }
      for (let k = 0; k < 24; k++) {
        const a = (2 * k * PI) / 24;
        b.box(metal, bronze, q + Math.sin(a) * d, y + Math.cos(a) * d, -1.064, 0.136, 0.158, 0.121, [
          0,
          0,
          -a,
        ]);
        if (!(k % 3))
          b.rod(
            metal,
            bronze,
            [q, y, -0.79],
            [q + Math.sin(a) * d * 0.872, y + Math.cos(a) * d * 0.872, -0.79],
            0.041,
          );
      }
      b.add(disk, metal, gold, [q, y, -0.741], [0.552, 0.094, 0.552], rx);
      b.add(chip, light, 0xff9442, [q, y, -0.645], [0.182, 0.282, 0.16]);
      shine(back, 0xff731b, q, y, -0.522, 1.379);
    }
    for (let k = 0; k < 8; k++) {
      const x = i * (4.727 + 0.286 * k);
      b.add(
        chip,
        metal,
        k % 2 ? 0x734688 : 0xa4439f,
        [x, -4.118 + 0.457 * Math.sin(k), 0.616],
        [0.303, 1 + 0.823 * Math.sin(k * 16), 0.183],
        [0, 0, -i * 0.47],
      );
    }
  }
  for (const y of [-3.236, 4.016]) {
    b.box(metal, bronze, 0, y, -0.132, 8.872, 0.292, 0.371);
    b.box(metal, gold, 0, y, 0.053, 8.174, 0.054, 0.134);
    for (const j of [-1, 1]) {
      b.add(disk, metal, bronze, [j * 4.2, y, 0.069], [0.692, 0.443, 0.692], rx);
      b.add(disk, metal, gold, [j * 4.2, y, 0.221], [0.49, 0.22, 0.49], rx);
      b.add(chip, metal, 0x613b45, [j * 4.2, y, 0.344], [0.201, 0.244, 0.159]);
    }
  }
  b.box(light, 0xff8540, 0, -3.121, 0.145, 7.98, 0.039, 0.054);
  b.box(metal, ink, 0, -4.316, -0.273, 8.716, 0.244, 0.55);
  b.box(metal, bronze, 0, -4.257, 0.018, 8.593, 0.063, 0.065);
  for (let j = 0; j < 8; j++) b.box(metal, gold, j - 3.5, -4.225, 0.049, 0.084, 0.162, 0.084);
  b.finish();
  const weapon = new T.Group();
  scene.add(weapon);
  const w = batch(weapon);
  w.box(metal, bronze, 0, 0, 0, 1.19, 0.312, 0.691);
  w.add(disk, metal, gold, [0, 0.239, 0.212], [0.937, 0.376, 0.937], rx);
  w.add(disk, metal, ink, [0, 0.239, 0.391], [0.768, 0.167, 0.768], rx);
  w.add(chip, light, sky, [0, 0.237, 0.536], [0.213, 0.292, 0.114]);
  w.add(disk, metal, 0x4a3947, [0, 0.629, 0], [0.536, 0.663, 0.536]);
  for (const y of [0.711, 0.83, 0.97]) w.add(disk, metal, gold, [0, y, 0], [0.693, 0.072, 0.693]);
  w.add(disk, light, sky, [0, 0.909, 0], [0.566, 0.058, 0.566]);
  for (const j of [-1, 1]) {
    w.add(chip, metal, gold, [j * 0.423, 0.5, 0.063], [0.163, 0.392, 0.221], [0, 0, -j * 0.327]);
    w.add(chip, metal, 0x305c73, [j * 0.43, 0.49, 0.231], [0.102, 0.281, 0.126], [0, 0, -j * 0.327]);
  }
  w.finish();
  shine(weapon, sky, 0, 0.314, 0.598, 0.991);
  const bolt = shine(weapon, 0xffbc54, 0, 1.126, 0.12, 2.988);
  function bevel() {
    const shape = new T.Shape();
    for (let i = 0; i < 8; i++) {
      const a = (PI / 4) * Math.floor(i / 2) * 2 + (i % 2 ? 0.712 : -0.712);
      const x = Math.sin(a) * 0.531,
        y = Math.cos(a) * 0.531;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();
    return new T.ExtrudeGeometry(shape, {
      depth: 0.323,
      bevelEnabled: true,
      bevelSize: 0.071,
      bevelThickness: 0.116,
      bevelSegments: 1,
    });
  }
  const gem = bevel(),
    face = new T.PlaneGeometry(0.674, 0.674),
    glint = new T.RingGeometry(0.092, 0.142, 6);
  const marks = new T.InstancedMesh(new T.RingGeometry(0.557, 0.619, 4, 1, PI / 4), light, 56);
  marks.frustumCulled = false;
  scene.add(marks);
  const meshes = {};
  for (const [id, color] of Object.entries(palette)) {
    const core = new T.InstancedMesh(
      gem,
      new T.MeshPhongMaterial({ color, specular: 0xd6d0ff, shininess: 34, flatShading: true }),
      56,
    );
    const mark = new T.InstancedMesh(face, new T.MeshBasicMaterial({ map: seal(id) }), 56);
    core.frustumCulled = mark.frustumCulled = false;
    meshes[id] = { core, mark };
    scene.add(core, mark);
  }
  const sparks = new T.InstancedMesh(glint, new T.MeshBasicMaterial({ color: 0xffedbd }), 80);
  sparks.frustumCulled = false;
  scene.add(sparks);
  const pose = new T.Matrix4(),
    scale = 1;
  let cache = 0,
    span = 0;
  // A restored context has no copy of the offscreen layer, even at the same size.
  canvas.addEventListener("webglcontextrestored", () => {
    cache = 0;
  });
  function draw(s, anim) {
    if (gl.isContextLost() || !canvas.clientWidth || !canvas.clientHeight) return;
    const ratio = canvas.clientWidth / canvas.clientHeight;
    if (cache !== ratio + canvas.clientWidth) {
      cache = ratio + canvas.clientWidth;
      cam.aspect = ratio;
      cam.updateProjectionMatrix();
      const height = Math.min(665, Math.max(414, Math.round(canvas.clientHeight * 1.124)));
      r.setSize(Math.round(height * ratio), height, false);
      buffer.setSize(canvas.width, canvas.height);
      r.setRenderTarget(buffer);
      r.render(back, cam);
      r.setRenderTarget(null);
      scene.background = buffer.texture;
      span = new T.Vector3(4, 0, 0.337).project(cam).x;
    }
    const cells = anim ? anim.cells : s.stack,
      focus = new Set(cluster(s, s.aim).map(([x, y]) => x + y * 8));
    for (const item of Object.values(meshes)) item.core.count = item.mark.count = 0;
    marks.count = sparks.count = 0;
    cells.forEach((col, x) => {
      let fall = 0;
      col.forEach((type, y) => {
        let shrink = 1,
          dist = 0;
        if (anim) {
          if (anim.gone.has(x + y * 8)) {
            if (type === "P") {
              dist = y * anim.f * anim.f;
              shrink = 1 - Math.pow(anim.f, 3);
            } else {
              shrink = Math.max(0, 1 - anim.f * 2.7);
              fall++;
            }
          } else dist = fall * Math.pow(Math.max(0, (anim.f - 0.18) / 0.82), 2);
        }
        const { core, mark } = meshes[type];
        if (shrink <= 0) return;
        const cx = x - 3.5,
          cy = base + y - dist;
        core.setMatrixAt(
          core.count++,
          pose.makeScale(shrink, shrink, scale).setPosition(cx, cy, -0.238),
        );
        mark.setMatrixAt(mark.count++, pose.makeScale(shrink, shrink, scale).setPosition(cx, cy, 0.211));
        if (!anim && focus.has(x + y * 8)) {
          marks.setColorAt(marks.count, new T.Color(0xfffa92));
          marks.setMatrixAt(marks.count++, pose.makeScale(1.096, 1.096, 1).setPosition(cx, cy, 0.222));
        }
      });
    });
    if (anim)
      for (const [x, y] of anim.group) {
        for (let i = 0; i < 6 && sparks.count < 80; i++) {
          const a = i * 2.49 + y,
            dist = anim.f * 1.42,
            k = 1 - anim.f;
          sparks.setMatrixAt(
            sparks.count++,
            pose
              .makeScale(k, k, 1)
              .setPosition(
                x - 3.5 + dist * Math.cos(a),
                base + y + dist * Math.sin(a) - anim.f * anim.f,
                0.683,
              ),
          );
        }
      }
    marks.instanceMatrix.needsUpdate = sparks.instanceMatrix.needsUpdate = true;
    if (marks.instanceColor) marks.instanceColor.needsUpdate = true;
    for (const { core, mark } of Object.values(meshes)) {
      core.instanceMatrix.needsUpdate = true;
      mark.instanceMatrix.needsUpdate = true;
    }
    weapon.position.set(s.aim - 3.5, -4.229 - (anim ? 0.18 * Math.sin(anim.f * PI) : 0), 0.071);
    bolt.visible = !!anim && anim.f < 0.46;
    r.render(scene, cam);
  }
  return { draw, column: (u) => Math.floor(((u - 0.5) * 8) / span + 4) };
}
function flat(canvas) {
  canvas.width = 860;
  canvas.height = 650;
  const c = canvas.getContext("2d");
  return {
    column: (u) => Math.floor((u * 860 - 110) / 80),
    draw(s) {
      c.fillStyle = "#161226";
      c.fillRect(0, 0, 860, 650);
      c.font = "bold 39px system-ui";
      c.textAlign = "center";
      s.stack.forEach((col, x) =>
        col.forEach((t, y) => {
          c.fillStyle = "#" + palette[t].toString(16).padStart(6, "0");
          c.fillRect(111 + x * 80, 478 - y * 69, 77, 66);
          c.fillStyle = "#fff";
          c.fillText(t === "P" ? "翼" : runes[t], 150 + x * 80, 525 - y * 69);
        }),
      );
      c.fillStyle = "#ffde83";
      c.fillText("▲", 150 + s.aim * 80, 606);
    },
  };
}
