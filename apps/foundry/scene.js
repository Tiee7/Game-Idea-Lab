import * as THREE from "../vendor/three.module.min.js";
import { halo } from "../three-shapes.js";
import { plant, vehicle, gear, core } from "./plant.js";
import { yards, windowLeft, path, isHot } from "./game.js";

function sentry(root) {
  const group = new THREE.Group();
  const { box, col, strip, finish } = gear(group);
  box(0x531829, 0, 0.464, 0, 1.084, 0.552, 0.828);
  col(0x101928, 0, 0.664, 0, 0.47, 0.251, false, true);
  box(0x9f2b24, 0, 0.884, 0, 0.756, 0.346, 0.61);
  box(0x222230, 0, 1.073, 0, 0.51, 0.141, 0.431);
  strip(0xff4534, 0.089, 1.144, 0, 0.119, 0.059, 0.382);
  for (let d of [-1, 1]) {
    box(0x254361, -0.084, 0.699, 0.527 * d, 0.938, 0.393, 0.188);
    box(0x63283a, 0.333, 0.699, 0.527 * d, 0.38, 0.272, 0.302);
    col(0x181823, 0.484, 0.52, 0.224 * d, 0.152, 0.763, false, false, [0, 0, Math.PI / 2]);
    col(0xff391f, 0.877, 0.52, 0.224 * d, 0.119, 0.093, true, false, [0, 0, Math.PI / 2]);
  }
  finish();
  root.add(group);
  return group;
}

function simplified(canvas, yard) {
  const c = canvas.getContext("2d");
  const w = yard.layout[0].length,
    h = yard.layout.length;
  canvas.width = 1000;
  canvas.height = 700;
  const k = 616 / h,
    mid = 500 - (w * k) / 2;
  function draw(s) {
    c.fillStyle = "#111a27";
    c.fillRect(0, 0, 1000, 700);
    c.font = "bold " + k * 0.57 + "px system-ui";
    c.textAlign = "center";
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const glyph = yard.layout[j][i],
          x = mid + i * k,
          y = 42 + j * k;
        c.fillStyle = glyph === "#" ? "#677582" : "#293b4c";
        c.fillRect(x + 2, y + 2, k - 4, k - 4);
        c.fillStyle = glyph === "X" ? "#ff4531" : "#4beade";
        c.fillText({ B: "»", X: "×", "#": "■" }[glyph] || "", x + k / 2, y + k * 0.73);
      }
    for (const ore of s.ore) {
      c.fillStyle = "#ffb330";
      c.fillText("●", mid + (ore.x + 0.5) * k, 42 + (ore.y + 0.67) * k);
    }
    c.fillStyle = isHot(s) ? "#ff283c" : "#6ce6ff";
    c.fillRect(mid, 42 + (yard.row + 0.5) * k, w * k, 6);
    c.fillStyle = "#ffd960";
    c.fillText("▲", mid + (s.x + 0.5) * k, 42 + (s.y + 0.68) * k);
  }
  return { draw, resize: () => {}, release: () => {}, simple: true };
}

const engines = new WeakMap();
export function build(canvas, s) {
  const yard = yards[s.level];
  const context = canvas.getContext("webgl2", { antialias: true, alpha: false });
  if (!context) return simplified(canvas, yard);
  const gpu = engines.get(canvas) ?? new THREE.WebGLRenderer({ canvas, context, antialias: true });
  engines.set(canvas, gpu);
  const root = new THREE.Scene();
  root.background = new THREE.Color(0x0b1319);
  const camera = new THREE.OrthographicCamera(-7, 7, 4.5, -4.5, 0.1, 90);
  camera.position.set(2.04, 14, 9.68);
  camera.lookAt(0, 0.275, 0);
  const { w, h, lamp, point, crucible } = plant(root, yard);
  const shape = halo();
  const ambient = new THREE.HemisphereLight(0xd3edff, 0xa56649, 1.95);
  const key = new THREE.DirectionalLight(0xffdfb3, 2.08);
  key.position.set(-4.79, 9.53, 4.44);
  root.add(ambient, key);
  const glow = (parent, color, size) => {
    const light = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: shape,
        color,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    light.scale.setScalar(size);
    parent.add(light);
    return light;
  };
  const hot = glow(root, 0xff802a, 4.5);
  hot.position.set(crucible[0], 0.64, crucible[1]);
  const truck = vehicle(root),
    cores = s.ore.map((o) => {
      const model = core(root),
        [x, z] = point(o.x, o.y);
      model.position.set(x, 0, z);
      const fire = glow(model, 0xff9a1f, 1.65);
      fire.position.y = 0.611;
      return { o, model };
    });
  const bot = sentry(root),
    laserZ = point(0, yard.row)[1];
  bot.position.set(-w - 1.408, 0, laserZ);
  const eye = glow(bot, 0xff3219, 1.664);
  eye.position.set(0.44, 0.79, 0);
  const beacon = glow(truck, 0x21ddff, 1.26);
  beacon.position.set(0, 1, 0.123);
  const loads = [-1, 1].map((d) => {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.238, 0.19, 0.175),
      new THREE.MeshBasicMaterial({ color: 0xff8013 }),
    );
    truck.add(box);
    box.position.set(d * 0.126, 0.734, -0.229);
    return box;
  });
  const dropShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.8, 1.8),
    new THREE.MeshBasicMaterial({
      map: shape,
      color: 0x000000,
      transparent: true,
      depthWrite: false,
    }),
  );
  dropShadow.rotation.x = -Math.PI / 2;
  truck.add(dropShadow);
  dropShadow.position.y = 0.041;
  const lane = new THREE.Mesh(
    new THREE.PlaneGeometry(w * 2 + 0.31, 0.93),
    new THREE.MeshBasicMaterial({
      color: 0xff321e,
      transparent: true,
      opacity: 0.31,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  lane.rotation.x = -Math.PI / 2;
  lane.position.set(0, 0.265, laserZ);
  root.add(lane);
  const lasers = [-1, 1].map((d) => {
    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(w * 2 + 0.665, 0.074, 0.058),
      new THREE.MeshBasicMaterial({ color: 0x62f7f0 }),
    );
    beam.position.set(-0.16, 0.543, laserZ + d * 0.23);
    root.add(beam);
    return beam;
  });
  const cargo = Array.from({ length: 4 }, () => {
    const model = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.231),
      new THREE.MeshBasicMaterial({ color: 0xffdd54 }),
    );
    glow(model, 0xff8e26, 1.2);
    root.add(model);
    return model;
  });
  const route = Array.from({ length: 6 }, () => {
    const tile = new THREE.Mesh(
      new THREE.PlaneGeometry(1.12, 1.12),
      new THREE.MeshBasicMaterial({
        color: 0x40dff5,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      }),
    );
    tile.rotation.x = -Math.PI / 2;
    root.add(tile);
    return tile;
  });
  const sparks = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(1),
    new THREE.MeshBasicMaterial({ color: 0xffbf57 }),
    64,
  );
  sparks.frustumCulled = false;
  root.add(sparks);
  const spark = new THREE.Object3D();
  const orientation = { east: -Math.PI / 2, west: Math.PI / 2, north: 0, south: Math.PI };
  let compact = false;
  function resize() {
    const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    const half = Math.max((w + 2.41) / aspect, h * 0.82 + w * 0.172 + 0.75);
    camera.left = -half * aspect;
    camera.right = half * aspect;
    camera.top = half;
    camera.bottom = -half;
    camera.updateProjectionMatrix();
    const width = Math.round(
      Math.min(compact ? 560 : 1460, canvas.clientWidth * Math.min(devicePixelRatio, 2)),
    );
    gpu.setSize(width, Math.round(width / aspect), false);
  }
  resize();
  function draw(s, preview = "") {
    const next = s.course[0],
      x = s.x + ((next?.x ?? s.x) - s.x) * s.fraction,
      y = s.y + ((next?.y ?? s.y) - s.y) * s.fraction;
    const [tx, tz] = point(x, y);
    truck.position.set(tx, 0.054 + Math.sin(24 * s.clock) * 0.013, tz);
    truck.rotation.y = orientation[s.direction];
    loads.forEach((load, i) => (load.visible = i < s.load));
    const active = isHot(s),
      warning = !active && windowLeft(s) < 0.839;
    const tint = active ? 0xff2836 : warning ? 0xffac22 : 0x76d1dd;
    for (const beam of lasers) {
      beam.material.color.setHex(tint);
      beam.scale.y = active ? 1.42 : 0.29;
      beam.scale.z = active ? 1.42 : 0.29;
    }
    lane.material.color.setHex(tint);
    lane.material.opacity = active ? 0.48 : warning ? 0.24 : 0.072;
    eye.material.color.setHex(tint);
    bot.rotation.x = Math.sin(9 * s.clock) * 0.036;
    bot.position.y = 0.07 + 0.049 * Math.cos(3 * s.clock);
    cores.forEach(({ o, model }, i) => {
      model.visible = s.ore.some((packet) => packet.x === o.x && packet.y === o.y);
      model.rotation.y = s.clock + o.x;
    });
    cargo.forEach((model, i) => {
      const item = s.inbound[i];
      model.visible = !!item && item.age > 0;
      if (model.visible) {
        const [x, z] = point(item.x, item.y),
          u = item.age / 0.83;
        model.position.set(
          x * (1 - u) + crucible[0] * u,
          0.42 + 1.75 * Math.sin(u * Math.PI),
          z * (1 - u) + crucible[1] * u,
        );
        model.rotation.y = s.clock * 5;
      }
    });
    const flow = s.work ? 1 : 0.44;
    lamp.intensity = 8 + flow * 6 + flow * 2 * Math.cos(s.clock * 14);
    hot.material.opacity = 0.69 * flow;
    for (let i = 0; i < 64; i++) {
      const age = (s.clock * 0.72 + i * 0.04131) % 1;
      const r = 0.145 + ((i * 117) % 17) * 0.036 + age * 0.15;
      spark.position.set(
        crucible[0] + r * Math.cos(i * 2),
        0.11 + age * flow * 2,
        crucible[1] + r * Math.sin(i * 2),
      );
      spark.scale.setScalar((1 - age) * 0.055);
      spark.scale.y *= 2.57;
      spark.updateMatrix();
      sparks.setMatrixAt(i, spark.matrix);
    }
    sparks.instanceMatrix.needsUpdate = true;
    const cells = s.course.length ? s.course : preview ? path(s, preview) : [];
    route.forEach((node, i) => {
      const cell = cells[i];
      node.visible = !!cell;
      if (cell) {
        const [x, z] = point(cell.x, cell.y);
        node.position.set(x, 0.068, z);
        node.material.color.setHex(
          yard.layout[cell.y][cell.x] === "X" || (active && cell.y === yard.row) ? 0xff2417 : 0x64e3ff,
        );
      }
    });
    gpu.render(root, camera);
  }
  function release() {
    root.traverse((obj) => {
      if (obj.isInstancedMesh) obj.dispose();
      obj.geometry?.dispose();
      obj.material?.dispose();
      obj.material?.map?.dispose();
    });
    gpu.renderLists.dispose();
  }
  return {
    draw,
    resize,
    release,
    reduce() {
      if (!compact) {
        compact = true;
        resize();
      }
    },
  };
}
