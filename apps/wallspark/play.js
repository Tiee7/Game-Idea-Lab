import { arena, create, start, reset, step, selectRelay, chargeRelay, fire } from './game.js';
const canvas = document.querySelector('#arena'), ctx = canvas.getContext('2d'), s = create();
const $ = q => document.querySelector(q); let keys = new Set(), aim = { x: 680, y: 280 }, last = performance.now();
const project = (x, y) => { const d = .53 + (y - 205) / 360; return { x: 480 + (x - 480) * d, y: 175 + (y - 165) * .78, d }; };
function draw() {
  ctx.clearRect(0, 0, arena.w, arena.h);
  const sky = ctx.createLinearGradient(0, 0, 0, 600); sky.addColorStop(0, '#0a1327'); sky.addColorStop(.55, '#26364a'); sky.addColorStop(1, '#0b141c'); ctx.fillStyle = sky; ctx.fillRect(0, 0, 960, 600);
  // Deep industrial corridor, with converging floor lines to keep the shoulder camera legible.
  ctx.fillStyle = '#14232d'; ctx.beginPath(); ctx.moveTo(0, 172); ctx.lineTo(960, 172); ctx.lineTo(960, 600); ctx.lineTo(0, 600); ctx.fill();
  ctx.fillStyle = '#1c2d35'; ctx.beginPath(); ctx.moveTo(0, 172); ctx.lineTo(280, 172); ctx.lineTo(400, 392); ctx.lineTo(0, 510); ctx.fill(); ctx.beginPath(); ctx.moveTo(680, 172); ctx.lineTo(960, 172); ctx.lineTo(960, 510); ctx.lineTo(560, 392); ctx.fill();
  ctx.strokeStyle = '#526a70'; ctx.lineWidth = 3; for (let y = 190; y < 310; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(960, y); ctx.stroke(); }
  ctx.strokeStyle = '#304b53'; ctx.lineWidth = 2; for (let x = 0; x <= 960; x += 80) { ctx.beginPath(); ctx.moveTo(480, 172); ctx.lineTo(x, 600); ctx.stroke(); }
  for (let i = 0; i < 8; i++) { const y = 185 + i * 18; ctx.fillStyle = i % 2 ? '#9eb2ad' : '#d5c59a'; ctx.fillRect(24, y, 82, 4); ctx.fillRect(854, y, 82, 4); }
  // The marked relay is an actual tactical choice: select its side, spend a cell to charge it, then pierce armor.
  s.relays.forEach((r, i) => { const p = project(r.x, r.y), rad = 20 * p.d, chosen = s.selected === i; ctx.save(); ctx.translate(p.x, p.y); ctx.shadowBlur = r.charge ? 26 : chosen ? 15 : 0; ctx.shadowColor = '#57efff'; ctx.fillStyle = r.charge ? '#41d8df' : '#274650'; ctx.strokeStyle = chosen ? '#efffff' : '#63c6d0'; ctx.lineWidth = chosen ? 4 : 2; ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.shadowBlur = 0; ctx.strokeStyle = '#b5fbff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-rad * .56, 0); ctx.lineTo(rad * .56, 0); ctx.moveTo(0, -rad * .56); ctx.lineTo(0, rad * .56); ctx.stroke(); ctx.fillStyle = '#f3ffff'; ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'center'; ctx.fillText(String(i + 1), 0, rad + 19); ctx.restore(); });
  for (const e of s.enemies) if (e.alive) {
    const p = project(e.x, e.y), r = 30 * p.d, telegraph = e.attack - s.time < .8;
    ctx.save(); if (telegraph) { ctx.strokeStyle = '#ff657c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(p.x, p.y + r); ctx.lineTo(480 + e.lane * 120, 555); ctx.stroke(); }
    ctx.shadowBlur = e.vulnerable > 0 ? 24 : 9; ctx.shadowColor = e.vulnerable > 0 ? '#aaffd5' : '#ff637b'; ctx.fillStyle = e.vulnerable > 0 ? '#52cda3' : '#9c465d'; ctx.beginPath(); ctx.ellipse(p.x, p.y, r * .72, r * 1.45, 0, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
    ctx.fillStyle = '#19212b'; ctx.fillRect(p.x - r * .55, p.y - r * .58, r * 1.1, r * .42); ctx.fillStyle = e.vulnerable > 0 ? '#d6fff0' : '#ff98a6'; ctx.fillRect(p.x - r * .38, p.y - r * .47, r * .76, Math.max(3, r * .1));
    ctx.strokeStyle = '#ddedf1'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p.x, p.y - r * 1.5, r * .52, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * e.hp / 4); ctx.stroke(); ctx.fillStyle = '#f4f8fa'; ctx.font = `bold ${Math.max(11, 13 * p.d)}px system-ui`; ctx.textAlign = 'center'; ctx.fillText(e.vulnerable > 0 ? 'OPEN' : 'ARMORED', p.x, p.y + r * 1.8); ctx.restore();
  }
  const relay = s.relays[s.selected], target = s.enemies.filter(e => e.alive).sort((a, b) => Math.hypot(project(a.x, a.y).x - aim.x, project(a.x, a.y).y - aim.y) - Math.hypot(project(b.x, b.y).x - aim.x, project(b.x, b.y).y - aim.y))[0];
  if (target && relay.charge) { const a = project(relay.x, relay.y), b = project(target.x, target.y); ctx.save(); ctx.setLineDash([8, 7]); ctx.strokeStyle = '#69efff'; ctx.lineWidth = 3; ctx.shadowColor = '#5cf5ff'; ctx.shadowBlur = 12; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.restore(); }
  // Shoulder silhouette and rifle establish third-person view rather than an overhead arena.
  const px = 480 + s.player.lane * 82; ctx.fillStyle = '#060b13'; ctx.beginPath(); ctx.ellipse(px, 579, 102, 52, 0, Math.PI, Math.PI * 2); ctx.fill(); ctx.fillStyle = s.invuln > 0 ? '#e4fff5' : '#536d7d'; ctx.beginPath(); ctx.ellipse(px, 548, 60, 68, 0, Math.PI, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#91aab2'; ctx.beginPath(); ctx.arc(px, 488, 25, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#263842'; ctx.fillRect(px + 24, 522, 98, 15); ctx.fillStyle = relay.charge ? '#7af6ff' : '#657f89'; ctx.fillRect(px + 62, 518, 76, 8);
  ctx.strokeStyle = '#d9ffff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(aim.x, aim.y, 12, 0, Math.PI * 2); ctx.moveTo(aim.x - 20, aim.y); ctx.lineTo(aim.x - 7, aim.y); ctx.moveTo(aim.x + 7, aim.y); ctx.lineTo(aim.x + 20, aim.y); ctx.moveTo(aim.x, aim.y - 20); ctx.lineTo(aim.x, aim.y - 7); ctx.moveTo(aim.x, aim.y + 7); ctx.lineTo(aim.x, aim.y + 20); ctx.stroke();
  $('#hud').textContent = `装甲 ${s.hp} · 线圈电芯 ${s.cells} · 击破 ${s.score}/3`;
  $('#relay').textContent = `中继 ${s.selected + 1} · ${relay.charge ? '已充能 · 下一发穿甲' : '未充能'}`;
  $('#charge').disabled = s.status !== 'running' || s.cells <= 0 || !!relay.charge;
  $('#veil').hidden = !['ready', 'won', 'lost', 'paused'].includes(s.status);
  if (s.status === 'ready') $('#message').textContent = '给中继节点充能，让一发线圈弹绕过装甲';
  else if (s.status === 'won') $('#message').textContent = '防线击穿 · 电芯管理得当';
  else if (s.status === 'lost') $('#message').textContent = '装甲耗尽 · 换条侧翼路线再试';
  else if (s.status === 'paused') $('#message').textContent = '已暂停';
}
function nearest(x, y) { return s.enemies.filter(e => e.alive).map(e => ({ e, p: project(e.x, e.y) })).sort((a, b) => Math.hypot(a.p.x - x, a.p.y - y) - Math.hypot(b.p.x - x, b.p.y - y))[0]; }
function pointer(e) { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) * arena.w / r.width, y: (e.clientY - r.top) * arena.h / r.height }; }
function deploy() { if (s.status === 'won' || s.status === 'lost') reset(s); start(s); last = performance.now(); draw(); }
$('#start').onclick = deploy; $('#charge').onclick = () => { chargeRelay(s); draw(); }; $('#pause').onclick = () => { s.status = s.status === 'running' ? 'paused' : s.status === 'paused' ? 'running' : s.status; draw(); }; $('#restart').onclick = () => { reset(s); draw(); };
canvas.addEventListener('pointermove', e => { aim = pointer(e); });
canvas.addEventListener('pointerdown', e => { if (s.status !== 'running') return; aim = pointer(e); const node = s.relays.map((r, i) => ({ i, p: project(r.x, r.y) })).find(v => Math.hypot(v.p.x - aim.x, v.p.y - aim.y) < 34); if (node) { selectRelay(s, node.i); draw(); return; } const hit = nearest(aim.x, aim.y); if (hit && Math.hypot(hit.p.x - aim.x, hit.p.y - aim.y) < 90) { const result = fire(s, hit.e.id); $('#log').textContent = result === 'armored' ? '装甲挡住了普通弹 · 等待敌人开火后的破绽，或消耗电芯穿甲。' : '线圈弹命中 · 观察其余目标的攻击预告。'; } draw(); });
function frame(now) { const dt = Math.min(.05, (now - last) / 1000); last = now; if (s.status === 'running') step(s, { x: Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft')) }, dt); draw(); requestAnimationFrame(frame); }
addEventListener('keydown', e => { if (['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','KeyE','KeyP','KeyR','Digit1','Digit2','Digit3'].includes(e.code)) e.preventDefault(); if (e.code === 'KeyE') chargeRelay(s); else if (e.code === 'KeyP') $('#pause').click(); else if (e.code === 'KeyR') $('#restart').click(); else if (/^Digit[123]$/.test(e.code)) selectRelay(s, Number(e.code.slice(-1)) - 1); else keys.add(e.code); });
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear()); draw(); requestAnimationFrame(frame);
