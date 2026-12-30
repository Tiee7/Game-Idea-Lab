import * as THREE from "../vendor/three.module.min.js";
import { halo, batch } from "../three-shapes.js";
import { phoenix } from "./phoenix.js";
import { temple } from "./temple.js";
import { count, patterns, range, charge, radius, direction, exposed, canFire } from "./game.js";

const turn = (Math.PI * 2) / count;
const tones = [0xff9036, 0x39dbee];
const colors = ["#ffa044", "#60f6ff"];
const white = 0xffedb9,
  amber = 0xff9d2f;
const loc = (a, r, h = 0.2) => [Math.sin(a) * r, h, Math.cos(a) * r];
function guard(scene, light) {
  const group = new THREE.Group(),
    cloisonne = new THREE.MeshStandardMaterial({ metalness: 0.35, roughness: 0.36 });
  const lacquer = new THREE.MeshBasicMaterial(),
    energy = new THREE.MeshBasicMaterial({ color: tones[0] });
  const form = batch(group, lacquer);
  const gem = new THREE.OctahedronGeometry(1);
  const hoop = new THREE.TorusGeometry(1, 0.052, 6, 32);
  const cone = new THREE.CylinderGeometry(0.033, 1, 1, 6);
  const gold = 0xf4bc6b,
    dark = 0x22203e;
  form.add(cone, cloisonne, dark, [0, 0.379, 0], [0.351, 0.668, 0.354]);
  form.add(gem, energy, 0xffffff, [0, 0.716, 0.011], [0.27, 0.494, 0.232]);
  form.add(hoop, cloisonne, gold, [0, 0.702, 0.041], [0.516, 0.516, 0.516], [-0.467, 0, 0]);
  form.add(hoop, cloisonne, gold, [0, 0.104, 0], [0.621, 0.621, 0.621], [-Math.PI / 2, 0, 0]);
  for (const d of [-1, 1])
    for (let i = 0; i < 4; i++) {
      const a = -d * (0.89 + i * 0.161);
      form.add(
        gem,
        cloisonne,
        dark,
        [d * (0.489 + i * 0.061), 0.518 - i * 0.129, -0.025],
        [0.117, 0.569, 0.086],
        [0, 0, a],
      );
      form.add(
        gem,
        cloisonne,
        gold,
        [d * (0.498 + i * 0.061), 0.527 - i * 0.129, 0.061],
        [0.072, 0.522, 0.031],
        [0, 0, a],
      );
      form.add(
        gem,
        energy,
        0xffffff,
        [d * (0.524 + i * 0.061), 0.561 - i * 0.129, 0.087],
        [0.039, 0.398, 0.032],
        [0, 0, a],
      );
    }
  for (const side of [-1, 1]) {
    form.add(
      cone,
      cloisonne,
      gold,
      [side * 0.153, 1.036, 0],
      [0.067, 0.423, 0.066],
      [0, 0, -side * 0.39],
    );
  }
  form.add(gem, lacquer, white, [0, 1.258, 0], [0.077, 0.144, 0.071]);
  form.finish();
  scene.add(group);
  const aura = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: light,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  group.add(aura);
  aura.position.set(0, 0.74, 0.33);
  return (s, a) => {
    group.position.set(...loc(a, radius(s), 0.111));
    group.rotation.y = a;
    energy.color.setHex(tones[s.paint]);
    aura.material.color.setHex(tones[s.paint]);
    aura.scale.setScalar(s.hit ? 2.61 : 1.57);
  };
}

function arena(scene) {
  const tiles = new THREE.Group();
  const bronze = new THREE.MeshStandardMaterial({ color: 0xd8843e, metalness: 0.36, roughness: 0.32 });
  const floor = new THREE.Mesh(
    new THREE.RingGeometry(3.634, 4.38, 144),
    new THREE.MeshBasicMaterial({ color: 0x120e23, side: THREE.DoubleSide }),
  );
  floor.rotation.x = -Math.PI / 2;
  tiles.add(floor);
  for (const r of [3.644, 3.709, 4.348]) {
    const orbit = new THREE.Mesh(new THREE.TorusGeometry(r, 0.026, 5, 96), bronze);
    orbit.rotation.x = Math.PI / 2;
    tiles.add(orbit);
  }
  const divisions = batch(tiles),
    lamp = new THREE.MeshBasicMaterial();
  const stone = new THREE.OctahedronGeometry(1);
  for (let j = 0; j < count; j++) {
    const a = turn * (j + 0.5);
    divisions.rod(bronze, 0xffe0b0, loc(a, 3.57, 0.08), loc(a, 4.43, 0.08), 0.064);
    divisions.add(stone, lamp, white, loc(a, 4.033, 0.17), [0.117, 0.26, 0.117]);
  }
  divisions.finish();
  scene.add(tiles);
  const gates = new THREE.InstancedMesh(
    new THREE.TorusGeometry(4.01, 0.062, 6, 17, 0.433),
    new THREE.MeshBasicMaterial(),
    count,
  );
  const position = new THREE.Object3D();
  gates.frustumCulled = false;
  tiles.add(gates);
  tiles.position.y = 0.076;
  return (s, yaw) => {
    tiles.rotation.y = -yaw;
    const scale = radius(s) / 4.02;
    tiles.scale.setScalar(scale);
    for (let j = 0; j < count; j++) {
      position.position.set(0, 0.121, 0);
      position.rotation.set(Math.PI / 2, 0, Math.PI / 2 - turn * j - 0.216);
      position.updateMatrix();
      gates.setMatrixAt(j, position.matrix);
      gates.setColorAt(j, new THREE.Color(tones[patterns[s.turn][j]]));
    }
    gates.instanceMatrix.needsUpdate = true;
    gates.instanceColor.needsUpdate = true;
  };
}

function volley(scene) {
  const crystals = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(1),
    new THREE.MeshBasicMaterial(),
    count * 4,
  );
  crystals.frustumCulled = false;
  scene.add(crystals);
  const pivot = new THREE.Object3D();
  const hues = tones.map((t) => new THREE.Color(t));
  return (s, yaw) => {
    const bullets = [];
    let i = 0;
    const p =
      s.status === "plan"
        ? 0.361
        : s.status === "return"
          ? 1 - s.left / 0.64
          : 1 - (0.639 * s.left) / charge(s);
    const reflected = s.status === "return" && s.hit;
    const visible = s.status !== "won" && s.status !== "lost" && (s.status !== "return" || reflected);
    if (visible)
      for (let n = 0; n < count; n++) {
        if (reflected && n !== s.sector) continue;
        const target = turn * n - yaw;
        const tint = Number(patterns[s.turn][n]);
        for (let k = 0; k < 4; k++) {
          const travel = reflected ? 1 - p + k * 0.058 : p - k * 0.074;
          if (travel < 0 || travel > 1) continue;
          const theta = target + direction(s) * (1 - travel) * 1.19;
          const d = 1.621 + (radius(s) - 1.621) * travel;
          const v = loc(theta, d, 0.428 + Math.sin(travel * Math.PI) * 0.167);
          const size = (k === 0 ? 0.149 : 0.095 - k * 0.011) * (reflected ? 1.714 : 1);
          pivot.position.set(...v);
          pivot.rotation.set(0, theta - 1.06 * direction(s), 0);
          pivot.scale.set(size * 0.678, size * 0.71, size * 1.54);
          pivot.updateMatrix();
          crystals.setMatrixAt(i, pivot.matrix);
          crystals.setColorAt(i++, hues[tint]);
          bullets.push({ v, tint, k, reflected });
        }
      }
    crystals.count = i;
    crystals.instanceMatrix.needsUpdate = true;
    if (i) crystals.instanceColor.needsUpdate = true;
    return bullets;
  };
}

export function createScene(canvas, overlay) {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false });
  const gpu = gl ? new THREE.WebGLRenderer({ canvas, context: gl, antialias: true }) : null;
  const scene = new THREE.Scene(),
    light = halo();
  const camera = new THREE.PerspectiveCamera(33, 1.54, 0.11, 106);
  camera.position.set(0, 8, 12.4);
  camera.lookAt(0, 0.397, 0);
  camera.updateMatrixWorld();
  const paintTemple = temple(scene, light);
  const paintBoss = phoenix(scene, light);
  const paintArena = arena(scene);
  const paintGuard = guard(scene, light);
  const paintVolley = volley(scene);
  const key = new THREE.DirectionalLight(0xffce98, 2.39);
  key.position.set(-3.2, 6.49, 4.69);
  const fill = new THREE.DirectionalLight(0x925def, 2.04);
  fill.position.set(5, 4, -3);
  const back = new THREE.DirectionalLight(0xff520e, 3.3);
  back.position.set(-2, 3, -7);
  scene.add(key, fill, back, new THREE.HemisphereLight(0xffcbaf, 0x754585, 1.11));
  const ctx = overlay.getContext("2d");
  let w, h;
  function resize() {
    if (!canvas.clientWidth || !canvas.clientHeight) return;
    const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    w = Math.min(1560, Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio)));
    h = Math.round(w / aspect);
    overlay.width = w;
    overlay.height = h;
    gpu?.setSize(w, h, false);
    camera.aspect = aspect;
    camera.fov = aspect < 1.45 ? 38 : 35;
    camera.updateProjectionMatrix();
  }
  resize();
  const point = new THREE.Vector3();
  function screen(pos) {
    point.set(...pos).project(camera);
    return [((point.x + 1) * w) / 2, ((1 - point.y) * h) / 2];
  }
  function dot(x, y, r, color) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
  function aura(x, y, r, color) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(0.28, color + "90");
    g.addColorStop(1, color + "00");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  function line(x, y, r, c, t = 2) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.lineWidth = t;
    ctx.strokeStyle = c;
    ctx.stroke();
  }
  function rune(x, y, tint, size, marked) {
    const c = colors[tint];
    aura(x, y, size * 1.86, c);
    dot(x, y, size, "#181128");
    line(x, y, size, c, size * 0.099);
    if (!tint) {
      dot(x, y, size * 0.42, c);
      line(x, y, size * 0.63, c, size * 0.071);
    } else {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.PI / 4);
      ctx.strokeStyle = c;
      ctx.lineWidth = size * 0.169;
      ctx.strokeRect(-size * 0.423, -size * 0.423, size * 0.846, size * 0.846);
      ctx.restore();
    }
    if (marked) {
      ctx.fillStyle = "#fffabd";
      ctx.textAlign = "center";
      ctx.font = "bold " + Math.round(size * 1.57) + "px sans-serif";
      ctx.strokeStyle = "#180f25";
      ctx.lineWidth = 0.28 * size;
      ctx.strokeText("✦", x, y - size * 1.31);
      ctx.fillText("✦", x, y - size * 1.31);
    }
  }
  function draw(s, yaw = s.sector * turn) {
    if (!w || !h) return;
    paintTemple(s);
    paintBoss(s);
    paintArena(s, yaw);
    paintGuard(s, turn * s.sector - yaw);
    const bullets = paintVolley(s, yaw);
    gpu?.render(scene, camera);
    ctx.clearRect(0, 0, w, h);
    if (!gpu) {
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.4, 10, w * 0.5, h * 0.45, w * 0.57);
      bg.addColorStop(0, "#a33129");
      bg.addColorStop(1, "#1a1126");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      line(w * 0.5, h * 0.39, h * 0.14, "#ff8b30", h * 0.012);
      dot(w * 0.5, h * 0.39, h * 0.082, "#2b1626");
      dot(w * 0.5, h * 0.39, h * 0.032, "#f89734");
      ctx.strokeStyle = "#ffc368";
      ctx.lineWidth = h * 0.003;
      ctx.beginPath();
      for (let i = 0; i <= 84; i++) ctx.lineTo(...screen(loc((Math.PI * 2 * i) / 84, radius(s), 0.19)));
      ctx.stroke();
    }
    for (const shot of bullets) {
      if (gpu && shot.v[2] < 0 && Math.abs(shot.v[0]) < 1.62) continue;
      const [x, y] = screen(shot.v);
      const power = (shot.reflected ? 1.63 : 1) * (shot.k ? 0.57 : 1);
      aura(x, y, h * 0.039 * power, colors[shot.tint]);
      dot(x, y, h * 0.0066 * power, "#fff7c7");
    }
    const r = radius(s);
    for (let i = 0; i < count; i++) {
      const d = Math.min(Math.abs(i - s.home), count - Math.abs(i - s.home));
      if (!gpu || d <= range(s)) {
        const [x, y] = screen(loc(i * turn - yaw, r + 0.166, 0.253));
        const size = Math.max(8, h * 0.032);
        rune(x, y, Number(patterns[s.turn][i]), size, exposed[s.turn] === i);
        if (i === s.sector) {
          line(x, y, size * 1.28, canFire(s) ? "#fffcbe" : colors[s.paint], size * 0.086);
          if (!gpu) rune(x, y + size * 2.31, s.paint, size * 0.78, false);
        }
      }
    }
  }
  return { draw, resize, webgl: !!gpu };
}
