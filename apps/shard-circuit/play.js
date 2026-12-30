import { create, start, togglePause, step, shoot, aimAt, getExposure } from './game.js';

const $ = id => document.getElementById(id);
const canvas = $('view'), ctx = canvas.getContext('2d'), stage = canvas.parentElement;
let s = create(), last = 0, frame = 0, keys = new Set(), drag = null;

function project(x, z, W, H) {
  const p = s.player, f = { x: Math.sin(p.angle), z: Math.cos(p.angle) }, r = { x: Math.cos(p.angle), z: -Math.sin(p.angle) };
  const camX = p.x - f.x * 2.3, camZ = p.z - f.z * 2.3;
  const dx = x - camX, dz = z - camZ, depth = dx * f.x + dz * f.z, side = dx * r.x + dz * r.z;
  const scale = W * .62 / Math.max(.42, depth);
  return { x: W / 2 + side * scale, y: H * .43 + H * 1.45 / Math.max(.8, depth), scale, depth };
}
function line(points, color, width, glow = 0) {
  ctx.beginPath(); points.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.shadowColor = color; ctx.shadowBlur = glow; ctx.stroke(); ctx.shadowBlur = 0;
}
function render() {
  const rect = canvas.getBoundingClientRect(), W = rect.width, H = rect.height, dpr = Math.min(2, devicePixelRatio || 1);
  if (!W || !H) return;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const sky = ctx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#071621'); sky.addColorStop(.38, '#143b45'); sky.addColorStop(.44, '#0b2934'); sky.addColorStop(1, '#07131b'); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  const horizon = H * .43;
  // Distant reactor skyline and glints.
  ctx.fillStyle = '#0a2029'; for (let i = 0; i < 17; i++) { const x = (i * 117 + 23) % W, h = 24 + (i * 39 % 76); ctx.fillRect(x, horizon - h, 42 + i % 3 * 18, h); }
  ctx.strokeStyle = '#62cec52c'; ctx.lineWidth = 1;
  for (let z = -8; z <= 24; z += 2) { const a = project(-12, z, W, H), b = project(12, z, W, H); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  for (let x = -12; x <= 12; x += 2) { const a = project(x, -8, W, H), b = project(x, 24, W, H); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  // Platform edges and reactor rails anchor the depth of the TPS arena.
  for (const x of [-9, 9]) { const a = project(x, -8, W, H), b = project(x, 22, W, H); line([a, b], '#48b7ae62', 2, 8); }
  const core = project(s.core.x, s.core.z, W, H);
  for (const anchor of s.anchors) {
    const a = project(anchor.x, anchor.z, W, H);
    if (anchor.active) {
      const mid = { x: (a.x + core.x) / 2 + Math.sin(s.time * 4 + anchor.x) * 8, y: (a.y + core.y) / 2 };
      line([a, mid, core], '#ffcf72', Math.max(2, a.scale * .025), 14);
      for (let n = 0; n < 3; n++) { const t = (s.time * .38 + n / 3) % 1, x = a.x + (core.x - a.x) * t, y = a.y + (core.y - a.y) * t; ctx.fillStyle = '#fff1af'; ctx.beginPath(); ctx.arc(x, y, Math.max(2, a.scale * .018), 0, Math.PI * 2); ctx.fill(); }
    } else {
      line([a, core], '#42655f73', 1, 0);
    }
  }
  // Core, shield fins, and wardens are sorted by depth so the projection reads in 3D.
  const actors = [{ type: 'core', x: s.core.x, z: s.core.z }, ...s.anchors.map((a, i) => ({ type: 'anchor', x: a.x, z: a.z, index: i }))].map(o => ({ ...o, p: project(o.x, o.z, W, H) })).sort((a, b) => b.p.depth - a.p.depth);
  for (const actor of actors) {
    const { p } = actor; if (p.depth < .5) continue; const k = Math.max(5, p.scale);
    if (actor.type === 'anchor') {
      const live = s.anchors[actor.index].active, r = Math.max(7, k * .25);
      ctx.fillStyle = '#06141b'; ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 1.5, r * .42, 0, 0, Math.PI * 2); ctx.fill();
      if (live) { ctx.strokeStyle = '#ffcf72'; ctx.lineWidth = Math.max(2, k * .035); ctx.shadowColor = '#ffbd4c'; ctx.shadowBlur = 17; ctx.beginPath(); ctx.arc(p.x, p.y - r * 1.5, r * 1.15, 0, Math.PI * 2); ctx.stroke(); ctx.shadowBlur = 0; }
      ctx.fillStyle = live ? '#204e57' : '#172932'; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - r, p.y - r * 1.2); ctx.lineTo(p.x - r * .55, p.y - r * 2.6); ctx.lineTo(p.x + r * .6, p.y - r * 2.7); ctx.lineTo(p.x + r, p.y - r * 1.1); ctx.closePath(); ctx.fill();
      ctx.fillStyle = live ? '#ffdf94' : '#63847e'; ctx.fillRect(p.x - r * .48, p.y - r * 2.15, r * .96, Math.max(2, k * .06));
      ctx.fillStyle = '#b3d7d0'; ctx.font = `${Math.max(8, Math.min(13, k * .11))}px monospace`; ctx.textAlign = 'center'; ctx.fillText(live ? 'WARDEN / LINKED' : 'WARDEN / OPEN', p.x, p.y - r * 3.1);
    } else {
      const exposed = s.time < s.exposure, r = Math.max(11, k * .4);
      ctx.fillStyle = '#06141b'; ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 1.8, r * .5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = exposed ? '#67fff0' : '#a65f79'; ctx.lineWidth = Math.max(3, k * .045); ctx.shadowColor = exposed ? '#53f8e7' : '#ff637d'; ctx.shadowBlur = 26; ctx.beginPath(); ctx.arc(p.x, p.y - r, r * 1.3 + Math.sin(s.time * 3) * 3, 0, Math.PI * 2); ctx.stroke(); ctx.shadowBlur = 0;
      ctx.fillStyle = exposed ? '#1b6870' : '#572a43'; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - r, p.y - r * .65); ctx.lineTo(p.x - r * .72, p.y - r * 2); ctx.lineTo(p.x, p.y - r * 2.55); ctx.lineTo(p.x + r * .72, p.y - r * 2); ctx.lineTo(p.x + r, p.y - r * .65); ctx.closePath(); ctx.fill();
      ctx.fillStyle = exposed ? '#d9fff5' : '#ff6680'; ctx.beginPath(); ctx.arc(p.x, p.y - r * 1.35, r * .34, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f0f4e9'; ctx.font = `${Math.max(9, Math.min(14, k * .12))}px monospace`; ctx.textAlign = 'center'; ctx.fillText(exposed ? 'CORE / EXPOSED' : 'CORE / SHIELDED', p.x, p.y - r * 3.15);
    }
  }
  // Shoulder and rifle in the foreground make the third-person camera explicit.
  const unit = Math.min(W, H) * .14, px = W * .63, py = H * .96;
  ctx.fillStyle = '#031016'; ctx.beginPath(); ctx.ellipse(px, py, unit * 1.15, unit * .26, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#122d36'; ctx.beginPath(); ctx.moveTo(px - unit * .75, py + unit * .38); ctx.lineTo(px - unit * .64, py - unit * .26); ctx.quadraticCurveTo(px, py - unit * .73, px + unit * .56, py - unit * .22); ctx.lineTo(px + unit * .84, py + unit * .4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#41c7b7'; ctx.beginPath(); ctx.arc(px - unit * .02, py - unit * .56, unit * .3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#b9fff0'; ctx.fillRect(px - unit * .18, py - unit * .61, unit * .38, unit * .1);
  ctx.strokeStyle = '#c8fff2'; ctx.lineWidth = unit * .11; ctx.beginPath(); ctx.moveTo(px + unit * .35, py - unit * .21); ctx.lineTo(px + unit * .85, py - unit * .67); ctx.stroke();
  ctx.fillStyle = '#92c0b8'; ctx.font = '10px monospace'; ctx.textAlign = 'left'; ctx.fillText('OVER-SHOULDER // RAIL 07', 16, H - 53);
  // Fine reticle sits at the player's current horizontal aim.
  const rx = W / 2 + Math.tan(s.player.angle - Math.atan2(s.player.x, Math.max(1, -s.player.z))) * W * .36;
  ctx.strokeStyle = '#bffff0c9'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(rx, H * .51, 9, 0, Math.PI * 2); ctx.moveTo(rx - 14, H * .51); ctx.lineTo(rx - 6, H * .51); ctx.moveTo(rx + 6, H * .51); ctx.lineTo(rx + 14, H * .51); ctx.stroke();
}

function update() {
  render(); stage.dataset.status = s.status;
  $('armor').textContent = Math.ceil(s.player.hp); $('armorbar').style.width = `${s.player.hp}%`;
  $('burst').textContent = `${String(Math.ceil(s.burst)).padStart(2, '0')}%`; $('burstbar').style.width = `${s.burst}%`;
  $('corehp').textContent = `CORE ${'◇'.repeat(Math.max(0, s.core.hp))}${'◆'.repeat(4 - Math.max(0, s.core.hp))}`;
  $('links').textContent = `LINKS ${s.anchors.filter(a => a.active).length} / 2`;
  $('objective').textContent = s.time < s.exposure ? `CORE OPEN · ${getExposure(s).toFixed(1)}s window` : 'Two live tethers are shielding it.';
  $('message').textContent = s.notice; $('feed').textContent = `${s.cuts} links cut · ${s.misses} misses · ${s.counterbursts} counterbursts`;
  $('pause').textContent = s.status === 'paused' ? 'RESUME' : 'PAUSE';
  $('overlay').hidden = s.status === 'running';
  $('headline').innerHTML = s.status === 'won' ? 'Circuit<br>shattered.' : s.status === 'lost' ? 'The return<br>pulse won.' : s.status === 'paused' ? 'Hold the<br>window.' : 'A clean cut<br>buys seconds.';
  $('brieftext').textContent = s.status === 'won' ? 'Core fragments are dark. The circuit is yours.' : s.status === 'lost' ? 'Armor depleted. Move laterally between anchor volleys and save shots for the open core.' : s.status === 'paused' ? 'Simulation is frozen. Resume when you are ready to commit to a target.' : 'Two wardens feed a shielded core through visible energy links. Break a tether, turn to the core and spend the exposure window. Misses charge a punishing counterburst.';
  $('start').textContent = s.status === 'paused' ? 'RESUME ENCOUNTER' : ['won', 'lost'].includes(s.status) ? 'RETRY RAIL 07' : 'DEPLOY INTO RAIL 07';
}
function tick(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  const axis = (a, b) => Number(keys.has(a)) - Number(keys.has(b));
  step(s, { forward: axis('KeyW', 'KeyS'), side: axis('KeyD', 'KeyA'), turn: axis('ArrowRight', 'ArrowLeft') }, dt);
  update(); if (s.status === 'running') frame = requestAnimationFrame(tick);
}
function begin() {
  if (['won', 'lost'].includes(s.status)) s = create(); start(s); $('overlay').hidden = true; last = performance.now(); cancelAnimationFrame(frame); frame = requestAnimationFrame(tick); update();
}
function pause() { togglePause(s); if (s.status === 'running') { last = performance.now(); frame = requestAnimationFrame(tick); } else cancelAnimationFrame(frame); update(); }
function canvasAim(e) {
  const r = canvas.getBoundingClientRect(), dx = e.clientX - r.left - r.width / 2;
  s.player.angle += Math.atan(dx / (r.width * .62));
}
$('start').onclick = begin; $('pause').onclick = pause;
$('fire').onclick = () => { if (s.status !== 'running') return; shoot(s); update(); };
canvas.addEventListener('pointerdown', e => { if (s.status !== 'running') return; canvasAim(e); drag = { x: e.clientX }; canvas.setPointerCapture(e.pointerId); shoot(s); update(); });
canvas.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x; drag.x = e.clientX; s.player.angle += dx / canvas.clientWidth * 1.4; update(); });
canvas.addEventListener('pointerup', () => { drag = null; }); canvas.addEventListener('pointercancel', () => { drag = null; });
addEventListener('keydown', e => {
  if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyP'].includes(e.code)) e.preventDefault();
  if (e.code === 'KeyP' && !e.repeat) { pause(); return; }
  if (e.code === 'Space' && !e.repeat) { shoot(s); update(); return; }
  keys.add(e.code);
});
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); if (s.status === 'running') pause(); });
update();
