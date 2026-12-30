import { create, start, togglePause, shoot, tick } from './game.js';

const $ = (id) => document.getElementById(id);
const canvas = $('view');
const ctx = canvas.getContext('2d');
const stage = canvas.parentElement;
let s = create();
let selected = 'marker';
let frame = 0;
let last = 0;

function enemyRect(e, w, h) {
  const x = w * (0.5 + e.lane * 0.5);
  const scale = 0.55 + e.depth * 0.8;
  const y = h * (0.44 + (1 - e.depth) * 0.2);
  return { x, y, scale, w: 48 * scale, h: 94 * scale };
}

function drawEnemy(e, w, h) {
  const r = enemyRect(e, w, h);
  const exposed = e.state === 'volley' && s.time <= e.exposedUntil;
  const x = r.x; const y = r.y; const sc = r.scale;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = 0.88;
  ctx.fillStyle = '#050c11';
  ctx.beginPath(); ctx.ellipse(0, 48 * sc, 36 * sc, 9 * sc, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = exposed ? '#277e79' : '#263844';
  ctx.beginPath(); ctx.roundRect(-19 * sc, -16 * sc, 38 * sc, 52 * sc, 9 * sc); ctx.fill();
  ctx.fillStyle = exposed ? '#9cf2df' : '#c55e5a';
  ctx.beginPath(); ctx.arc(0, -27 * sc, 14 * sc, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#0b171d';
  ctx.fillRect(-25 * sc, -5 * sc, 11 * sc, 36 * sc);
  ctx.fillRect(14 * sc, -5 * sc, 11 * sc, 36 * sc);
  ctx.fillStyle = '#ffd38c';
  ctx.fillRect(-12 * sc, -31 * sc, 24 * sc, 3 * sc);
  ctx.fillStyle = '#071117'; ctx.fillRect(-20 * sc, 39 * sc, 40 * sc, 5 * sc);
  ctx.fillStyle = '#f1b957'; ctx.fillRect(-19 * sc, 40 * sc, 38 * sc * (e.hp / 2), 3 * sc);
  if (exposed) {
    ctx.strokeStyle = '#80f0da'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 3 * sc, 31 * sc, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#d8fff7'; ctx.font = `700 ${Math.max(9, 11 * sc)}px ui-monospace,monospace`;
    ctx.textAlign = 'center'; ctx.fillText('VOLLEY OPEN', 0, -52 * sc);
  } else if (e.state === 'volley') {
    ctx.fillStyle = '#ff806c'; ctx.font = `700 ${Math.max(9, 10 * sc)}px ui-monospace,monospace`;
    ctx.textAlign = 'center'; ctx.fillText('LOCK', 0, -52 * sc);
  }
  ctx.restore();
}

function render() {
  const box = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(1, box.width); const h = Math.max(1, box.height);
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const horizon = h * 0.42;
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#102735'); sky.addColorStop(0.42, '#183b43'); sky.addColorStop(1, '#071016');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#0b1820';
  ctx.beginPath(); ctx.moveTo(0, horizon); ctx.lineTo(w, horizon); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.fill();
  ctx.strokeStyle = 'rgba(133,214,208,.19)'; ctx.lineWidth = 1;
  for (let i = -4; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(w * 0.5 + i * w * 0.025, horizon); ctx.lineTo(w * 0.5 + i * w * 0.21, h); ctx.stroke(); }
  for (let i = 1; i <= 7; i++) { const y = horizon + (h - horizon) * Math.pow(i / 7, 2); ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  ctx.strokeStyle = '#39535c'; ctx.lineWidth = 5;
  for (const x of [0.07, 0.2, 0.8, 0.93]) { ctx.beginPath(); ctx.moveTo(w * 0.5 + (x - 0.5) * w * 0.05, horizon); ctx.lineTo(w * x, h); ctx.stroke(); }
  // Reactor ring anchors the forward-facing corridor and keeps the defended goal readable.
  ctx.save(); ctx.translate(w * 0.5, h * 0.44); ctx.strokeStyle = '#e9b565'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.ellipse(0, 0, w * 0.1, h * 0.15, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#5ad9c9'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, 0, w * 0.074, h * 0.11, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#f7d194'; ctx.beginPath(); ctx.arc(0, 0, Math.max(8, w * 0.018), 0, Math.PI * 2); ctx.fill(); ctx.restore();
  // The marker is a deliberate target: shoot it to deploy, shoot it again to recall.
  const mx = w * 0.22; const my = h * 0.68;
  ctx.save(); ctx.translate(mx, my);
  ctx.globalAlpha = s.decoy.active ? 0.75 + Math.sin(s.time * 8) * 0.15 : 0.95;
  ctx.strokeStyle = selected === 'marker' ? '#c6fff0' : '#45b5ad'; ctx.lineWidth = selected === 'marker' ? 3 : 2;
  ctx.beginPath(); ctx.moveTo(0, -29); ctx.lineTo(23, -7); ctx.lineTo(14, 18); ctx.lineTo(-14, 18); ctx.lineTo(-23, -7); ctx.closePath(); ctx.stroke();
  ctx.fillStyle = s.decoy.active ? 'rgba(79,231,212,.32)' : 'rgba(52,125,135,.24)'; ctx.fill();
  ctx.fillStyle = '#b3fff0'; ctx.beginPath(); ctx.arc(0, -5, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d4f5ec'; ctx.font = '700 10px ui-monospace,monospace'; ctx.textAlign = 'center'; ctx.fillText(s.decoy.active ? 'LIVE DECOY' : 'HARDLIGHT', 0, 35); ctx.restore();
  for (const e of [...s.enemies].filter(x => x.alive).sort((a, b) => a.depth - b.depth)) drawEnemy(e, w, h);
  // First-person sidearm silhouette.
  ctx.fillStyle = '#10212a'; ctx.beginPath(); ctx.moveTo(w * 0.62, h); ctx.lineTo(w * 0.67, h * 0.84); ctx.lineTo(w * 0.9, h * 0.8); ctx.lineTo(w, h); ctx.fill();
  ctx.fillStyle = '#49616b'; ctx.beginPath(); ctx.moveTo(w * 0.69, h * 0.88); ctx.lineTo(w * 0.71, h * 0.7); ctx.lineTo(w * 0.9, h * 0.69); ctx.lineTo(w * 0.95, h * 0.91); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#73e1d1'; ctx.fillRect(w * 0.76, h * 0.75, w * 0.08, h * 0.012);
  // Reticle tracks the currently selected object.
  let tx = mx; let ty = my - 5;
  if (selected !== 'marker') { const e = s.enemies.find(x => x.id === selected && x.alive); if (e) { const r = enemyRect(e, w, h); tx = r.x; ty = r.y; } }
  ctx.strokeStyle = '#e3fff8'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(tx, ty, 11, 0, Math.PI * 2); ctx.moveTo(tx - 16, ty); ctx.lineTo(tx - 6, ty); ctx.moveTo(tx + 6, ty); ctx.lineTo(tx + 16, ty); ctx.moveTo(tx, ty - 16); ctx.lineTo(tx, ty - 6); ctx.moveTo(tx, ty + 6); ctx.lineTo(tx, ty + 16); ctx.stroke();
}

function updateUi() {
  $('kills').textContent = `SENTRIES ${s.kills} / ${s.enemies.length}`;
  $('reactor').textContent = `REACTOR ${Math.ceil(s.reactor.hp)}%`;
  $('decoy').textContent = s.decoy.active ? `DECOY ${Math.max(0, (s.decoy.battery - s.decoy.age)).toFixed(1)}s` : 'DECOY OFF';
  $('clock').textContent = new Date(s.time * 1000).toISOString().slice(14, 19);
  $('pause').textContent = s.status === 'paused' ? 'Resume' : 'Pause';
  $('fire').disabled = s.status !== 'running';
  $('overlay').hidden = s.status === 'running';
  if (s.status === 'won') { $('resultTitle').textContent = 'Reactor stable.'; $('resultText').textContent = 'The lattice held and every sentry is down. Try another marker timing to preserve more charge.'; $('start').textContent = 'Run again ↻'; }
  else if (s.status === 'lost') { $('resultTitle').textContent = 'Reactor lost.'; $('resultText').textContent = 'The sentry line got through. Recall the marker before its safe window closes, then catch the next volley.'; $('start').textContent = 'Retry route ↻'; }
  else if (s.status === 'paused') { $('resultTitle').textContent = 'Run paused'; $('resultText').textContent = 'Resume when ready.'; $('start').textContent = 'Resume ▶'; }
  else { $('resultTitle').textContent = 'Keep the reactor online.'; $('resultText').textContent = 'Shoot the marker to deploy a decoy. Sentries are vulnerable during their committed volleys.'; $('start').textContent = 'Enter corridor ▶'; }
}

function fire() {
  const result = shoot(s, selected);
  if (result.type === 'deployed') $('log').textContent = 'Decoy live · incoming volleys target hardlight while its battery holds.';
  else if (result.type === 'recalled') $('log').textContent = 'Decoy recalled · the reactor stops paying the lattice cost.';
  else if (result.type === 'kill') $('log').textContent = 'Sentry disabled · reposition the reticle for the next volley.';
  else if (result.type === 'hit') $('log').textContent = 'Volley interrupted · keep the line before armor closes.';
  else if (result.type === 'armored') $('log').textContent = 'Armor sealed · the weapon is committed only during the volley window.';
  else if (result.type === 'miss') $('log').textContent = 'No target in that lane.';
  updateUi(); render();
}

function loop(now) {
  if (s.status !== 'running') return;
  const dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now; tick(s, dt); render(); updateUi();
  if (s.status === 'running') frame = requestAnimationFrame(loop);
}

function begin() {
  if (s.status === 'won' || s.status === 'lost') { s = create(); selected = 'marker'; }
  start(s); last = performance.now(); cancelAnimationFrame(frame); frame = requestAnimationFrame(loop); updateUi();
}

function pause() {
  togglePause(s); cancelAnimationFrame(frame); updateUi(); render();
  if (s.status === 'running') { last = performance.now(); frame = requestAnimationFrame(loop); }
}

function hitTest(event) {
  const rect = canvas.getBoundingClientRect(); const x = event.clientX - rect.left; const y = event.clientY - rect.top;
  const w = rect.width; const h = rect.height;
  for (const e of [...s.enemies].filter(q => q.alive).sort((a, b) => b.depth - a.depth)) {
    const r = enemyRect(e, w, h);
    if (Math.abs(x - r.x) < r.w * 0.7 && Math.abs(y - r.y) < r.h * 0.7) return e.id;
  }
  if (Math.abs(x - w * 0.22) < 34 && Math.abs(y - h * 0.68) < 42) return 'marker';
  return null;
}

$('start').addEventListener('click', begin);
$('pause').addEventListener('click', pause);
$('fire').addEventListener('click', fire);
$('mark').addEventListener('click', () => { selected = 'marker'; $('log').textContent = 'Hardlight marker selected · fire to deploy or recall.'; render(); });
$('reset').addEventListener('click', () => { cancelAnimationFrame(frame); s = create(); selected = 'marker'; updateUi(); render(); });
canvas.addEventListener('click', (event) => { const hit = hitTest(event); if (hit !== null) { selected = hit; fire(); } });
window.addEventListener('keydown', (event) => {
  if (['Space', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'KeyP'].includes(event.code)) event.preventDefault();
  if (event.repeat) return;
  if (event.code === 'Space') fire();
  if (event.code === 'KeyP') pause();
  if (event.code === 'Digit1') selected = 'marker';
  if (event.code.startsWith('Digit') && event.code !== 'Digit1') selected = Number(event.code.slice(-1)) - 2;
  render();
});
new ResizeObserver(() => render()).observe(canvas);
render(); updateUi();
