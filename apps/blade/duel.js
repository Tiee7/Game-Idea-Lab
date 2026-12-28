import * as T from "../vendor/three.module.min.js";
import { angle, dist, danger, guards, strikeRadius } from "./game.js";
import { warrior } from "./warrior.js";
import { courtyard, texture } from "./court.js";
import { renderer as fallback } from "./scene.js";

const { sin, cos, PI } = Math;
const clamp = (x) => Math.min(1, Math.max(0, x));

function haze(w, h, col) {
  return texture(w, h, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, col + "ff");
    g.addColorStop(0.21, col + "a0");
    g.addColorStop(1, col + "00");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
}
function shadow(scene) {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.MeshBasicMaterial({ map: haze(128, 128, "#050517"), transparent: true, depthWrite: false }),
  );
  mesh.rotation.x = -PI / 2;
  scene.add(mesh);
  return mesh;
}
function attack(scene) {
  const root = new T.Group();
  scene.add(root);
  const area = new T.MeshBasicMaterial({ transparent: true, depthWrite: false });
  const rim = area.clone(),
    accent = area.clone();
  const sectors = [];
  for (const span of [0.86, 1.38]) {
    const group = new T.Group();
    root.add(group);
    for (const [inner, outer, material] of [
      [0.01, strikeRadius, area],
      [strikeRadius - 0.045, strikeRadius, rim],
      [strikeRadius - 0.17, strikeRadius - 0.158, rim],
      [0.45, 0.53, accent],
    ]) {
      const mesh = new T.Mesh(new T.RingGeometry(inner, outer, 48, 1, PI / 2 - span, span * 2), material);
      mesh.rotation.x = -PI / 2;
      group.add(mesh);
    }
    for (const sign of [-1, 1]) {
      const edge = new T.Mesh(new T.PlaneGeometry(0.034, strikeRadius), rim);
      edge.rotation.set(-PI / 2, 0, sign * span);
      edge.position.set((-sign * sin(span) * strikeRadius) / 2, 0, (-cos(span) * strikeRadius) / 2);
      group.add(edge);
    }
    sectors.push(group);
  }
  return (f) => {
    root.visible = f.phase === "windup";
    if (!root.visible) return;
    root.position.set(f.x, 0.011, -f.z);
    root.rotation.y = -f.heading;
    sectors.forEach((group, i) => (group.visible = +(f.arc > 1) === i));
    const gold = f.timer <= danger;
    area.color.setHex(gold ? 0xffad19 : 0xe02727);
    area.opacity = gold ? 0.42 : 0.18 + 0.17 * (1 - f.timer / f.duration);
    rim.color.setHex(gold ? 0xffec76 : 0xff5748);
    accent.color.copy(rim.color);
  };
}
function sparks(scene) {
  const mat = new T.MeshBasicMaterial({ color: 0xffcf65 });
  const particles = new T.InstancedMesh(new T.OctahedronGeometry(1), mat, 44);
  particles.frustumCulled = false;
  scene.add(particles);
  const spark = new T.Object3D();
  return (s) => {
    const clash = s.effect === "counter";
    particles.visible = s.flash > 0 && (clash || s.effect === "hurt" || s.effect === "hit");
    if (!particles.visible) return;
    mat.color.setHex(clash ? 0xffee81 : s.effect === "hit" ? 0x7ffffe : 0xff6432);
    const target = s.effect === "hurt" ? s.hero : s.foe;
    const q = 1 - s.flash / 0.32;
    for (let k = 0; k < particles.count; k++) {
      const a = k * 2.4,
        d = q * (0.51 + (k % 5) * 0.31),
        dy = cos(k * 7.9);
      spark.position.set(target.x + sin(a) * d, 1 + d * dy - 0.26 * q * q, -target.z + cos(a) * d);
      spark.scale.set(0.026 * (1 - q), (0.085 + k * 0.002) * (1 - q), 0.014);
      spark.rotation.set(0, a, dy * 1.45 + PI / 2, "YXZ");
      spark.updateMatrix();
      particles.setMatrixAt(k, spark.matrix);
    }
    particles.instanceMatrix.needsUpdate = true;
  };
}
function flare(scene, actor) {
  const mat = new T.SpriteMaterial({
    map: haze(64, 64, "#ffffff"),
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  const flame = new T.Sprite(mat);
  scene.add(flame);
  return (lit, col) => {
    flame.visible = !!lit;
    if (!lit) return;
    mat.color.setHex(col);
    flame.position.lerpVectors(actor.tip, actor.grip, 0.6);
    flame.scale.setScalar(1.27);
  };
}
function ribbon(scene, actor) {
  const mat = new T.MeshBasicMaterial({
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  const geometry = new T.BufferGeometry();
  const pos = new T.BufferAttribute(new Float32Array(6 * 7), 3);
  geometry.setAttribute("position", pos);
  const indices = [];
  for (let j = 0; j < 12; j += 2) indices.push(j, j + 1, j + 2, j + 1, j + 3, j + 2);
  geometry.setIndex(indices);
  const mesh = new T.Mesh(geometry, mat);
  mesh.frustumCulled = false;
  scene.add(mesh);
  return (active, color, opacity) => {
    if (!mesh.visible || !active)
      for (let j = 0; j < 14; j++) pos.setXYZ(j, ...(j % 2 ? actor.tip : actor.grip));
    mesh.visible = !!active;
    if (!active) return;
    pos.array.copyWithin(6, 0, 36);
    pos.setXYZ(0, ...actor.grip);
    pos.setXYZ(1, ...actor.tip);
    pos.needsUpdate = true;
    mat.color.setHex(color);
    mat.opacity = opacity;
  };
}
function overlay(canvas) {
  const html = document.createElement("div");
  html.className = "duel-hud";
  html.innerHTML = "<div><b>风行者</b><i></i></div><em>◆ ◇ ◇</em><div><b></b><i></i></div><span></span>";
  canvas.after(html);
  const bars = html.querySelectorAll("i");
  const label = html.querySelectorAll("b")[1];
  const event = html.querySelector("span");
  return (s) => {
    const opponent = guards[s.round];
    for (const [index, hp, max] of [
      [0, s.hero.hp, 5],
      [1, s.foe.hp, opponent.hp],
    ]) {
      const bar = bars[index];
      if (bar.dataset.hp !== hp + "/" + max) {
        bar.dataset.hp = hp + "/" + max;
        bar.style.setProperty("--count", max);
        bar.style.setProperty("--hp", (hp / max) * 100 + "%");
      }
    }
    if (label.textContent !== opponent.name) {
      label.textContent = opponent.name;
      html.querySelector("em").textContent = ["◆ ◇ ◇", "◆ ◆ ◇", "◆ ◆ ◆"][s.round];
    }
    const warn = s.foe.phase === "windup" && s.foe.timer <= danger;
    const msg =
      s.status !== "playing" ? "" : warn ? "弹 反  ·  L" : s.foe.phase === "stunned" ? "破 防  ·  J" : "";
    if (event.textContent !== msg) event.textContent = msg;
    html.style.setProperty("--injury", s.effect === "hurt" ? s.flash * 2.25 : 0);
  };
}

export function renderer(canvas) {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false });
  if (!gl) {
    canvas.dataset.renderer = "canvas";
    return fallback(canvas);
  }
  canvas.dataset.renderer = "three";
  const webgl = new T.WebGLRenderer({ canvas, context: gl, antialias: false, alpha: false });
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(40, 1.55, 0.08, 132);
  const updateBackdrop = courtyard(scene);
  const mainLight = new T.DirectionalLight(0xffddb5, 1.17);
  mainLight.position.set(5, 6, 2);
  const moon = new T.DirectionalLight(0x9ac9ff, 3.05);
  moon.position.set(-4, 2, -4);
  scene.add(new T.HemisphereLight(0xc2d7ff, 0xff9a75, 0.93), mainLight, moon);
  const hero = warrior(scene, true),
    foe = warrior(scene, false);
  const shadows = [shadow(scene), shadow(scene)];
  const pads = [...hero.feet, ...foe.feet].map((foot) => {
    const pad = shadow(scene);
    pad.scale.set(0.28, 0.45, 1);
    return { foot, pad };
  });
  const zone = attack(scene),
    fx = sparks(scene),
    parry = flare(scene, hero),
    windup = flare(scene, foe);
  const slash = ribbon(scene, hero),
    strike = ribbon(scene, foe);
  const hud = overlay(canvas);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let quality = 1,
    since = 0,
    last = 0;
  function size() {
    const w = Math.round(
      Math.min(1440, Math.max(558, canvas.clientWidth * Math.min(devicePixelRatio, 1.75))) * quality,
    );
    if (canvas.width !== w) webgl.setSize(w, Math.round(w / 1.55), false);
  }
  function render(s, moving) {
    const now = performance.now();
    if (last && s.status === "playing" && now - last > 39 && now - last < 500) {
      if (++since > 8 && quality > 0.66) {
        quality = Math.max(0.66, quality - 0.17);
        since = 0;
      }
    } else since = 0;
    last = now;
    size();
    const f = s.foe,
      h = s.hero;
    const close = clamp((5 - dist(h, f)) / 3.6);
    const yaw = angle(h, f),
      turn = 0.51 + close * 0.54;
    const shake = !reduce.matches && s.flash > 0 && ["hit", "hurt", "counter"].includes(s.effect) ? s.flash * 0.205 : 0;
    const a = yaw - turn - 0.34;
    cam.position.set(
      h.x - 3.54 * sin(a) + sin(s.clock * 145) * shake,
      1.52 + close * 0.665 + cos(s.clock * 140) * shake,
      -h.z + 3.54 * cos(a),
    );
    cam.rotation.set(-0.144 - 0.18 * close, turn - yaw, shake * 0.26, "YXZ");
    updateBackdrop(cam, reduce.matches ? 0 : s.clock);
    hero.pose(s, moving, yaw);
    foe.pose(
      s,
      f.phase === "approach" && s.status !== "ready",
      f.phase === "windup" ? f.heading : angle(f, h),
    );
    shadows[0].position.set(h.x, 0.006, -h.z);
    shadows[1].position.set(f.x, 0.006, -f.z);
    for (const { foot, pad } of pads) {
      foot.getWorldPosition(pad.position);
      pad.material.opacity = Math.min(1, 0.12 / Math.max(0.1, pad.position.y));
      pad.position.y = 0.01;
    }
    zone(f);
    fx(s);
    parry(s.action === "parry" || (s.effect === "counter" && s.flash > 0), 0x47dcff);
    windup(f.phase === "windup", f.timer <= danger ? 0xffda35 : 0xff3f2c);
    slash(s.action === "slash", 0x63ffff, 0.42 * clamp(s.remaining / 0.19));
    strike(f.phase === "rest", 0xff7234, 0.57 * clamp(1 - (f.duration - f.timer) / 0.35));
    hud(s);
    webgl.render(scene, cam);
  }
  return render;
}
