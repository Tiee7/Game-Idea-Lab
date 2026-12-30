export const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const bearing = (p, target) => Math.atan2(target.x - p.x, target.z - p.z);

export function createGame(seed = 42) {
  return {
    status: 'ready', time: 0, seed: seed >>> 0,
    player: { x: 0, z: 0, yaw: 0 },
    convoy: { integrity: 100, progress: 0 },
    ammo: 12, magazine: 12, kills: 0, shots: 0,
    mode: 'short', jam: 0, weaponLock: 0, reload: 0,
    enemies: [
      { id: 0, x: -1.7, z: 12, hp: 2, alive: true, attack: 3.4 },
      { id: 1, x: 2.1, z: 14, hp: 2, alive: true, attack: 5.1 },
      { id: 2, x: -3.1, z: 18, hp: 2, alive: true, attack: 7.3 },
      { id: 3, x: 3.2, z: 20, hp: 2, alive: true, attack: 9.2 }
    ],
    pylons: [
      { id: 'west', x: -2.7, z: 8, ready: 0 },
      { id: 'east', x: 2.7, z: 8, ready: 0 }
    ],
    events: ['ROUTE SIGNAL LIVE'], reason: ''
  };
}

function log(s, message) {
  s.events.push(message);
  if (s.events.length > 4) s.events.shift();
}

export function start(s) {
  if (s.status === 'ready') s.status = 'running';
  else if (s.status === 'paused') s.status = 'running';
}

export function togglePause(s) {
  if (s.status === 'running') s.status = 'paused';
  else if (s.status === 'paused') s.status = 'running';
}

export function setMode(s, mode) {
  if (mode === 'short' || mode === 'long') s.mode = mode;
}

export function reload(s) {
  if (s.status !== 'running' || s.reload > 0 || s.weaponLock > 0 || s.ammo === s.magazine) return false;
  s.reload = 1.15;
  log(s, 'MAGAZINE CHANGE');
  return true;
}

export function shoot(s) {
  if (s.status !== 'running' || s.weaponLock > 0 || s.reload > 0 || s.ammo <= 0) return false;
  s.ammo--;
  s.shots++;
  const p = s.player;
  const targets = [
    ...s.pylons.filter(q => q.ready <= s.time).map(q => ({ type: 'pylon', object: q })),
    ...s.enemies.filter(e => e.alive).map(e => ({ type: 'enemy', object: e }))
  ].map(t => ({ ...t, angle: Math.abs(wrap(bearing(p, t.object) - p.yaw)), range: Math.hypot(t.object.x - p.x, t.object.z - p.z) }))
    .filter(t => t.angle < 0.105 && t.range < 28)
    .sort((a, b) => a.range - b.range);

  const hit = targets[0];
  if (!hit) { log(s, 'SHOT WENT WIDE'); return false; }
  if (hit.type === 'pylon') {
    const long = s.mode === 'long';
    s.jam = long ? 8.2 : 2.7;
    s.weaponLock = long ? 2.25 : 0.18;
    hit.object.ready = s.time + 4.2;
    log(s, long ? 'DEEP JAM · ROUTE MASKED / RIFLE COOLING' : 'SHORT PULSE · RIFLE LIVE / ROUTE EXPOSED');
    return true;
  }
  hit.object.hp--;
  if (hit.object.hp <= 0) {
    hit.object.alive = false;
    s.kills++;
    log(s, 'SCOUT DISABLED');
  } else log(s, 'SCOUT HIT');
  return true;
}

export function step(s, input = {}, dt = 1 / 60) {
  if (s.status !== 'running') return;
  const p = s.player;
  s.time += dt;
  s.jam = Math.max(0, s.jam - dt);
  s.weaponLock = Math.max(0, s.weaponLock - dt);
  if (s.reload > 0) {
    s.reload = Math.max(0, s.reload - dt);
    if (!s.reload) s.ammo = s.magazine;
  }
  p.yaw = wrap(p.yaw + (input.turn || 0) * 2.4 * dt);
  const f = input.forward || 0, side = input.side || 0;
  const length = Math.max(1, Math.hypot(f, side));
  const speed = 3.4 * dt / length;
  p.x = clamp(p.x + (Math.sin(p.yaw) * f + Math.cos(p.yaw) * side) * speed, -8, 8);
  p.z = clamp(p.z + (Math.cos(p.yaw) * f - Math.sin(p.yaw) * side) * speed, -4, 8);
  if (input.fire) shoot(s);

  // The convoy keeps moving, but enemy scans can stop it from taking safe route windows.
  const routeRate = s.jam > 0 ? 2.0 : 1.65;
  s.convoy.progress = Math.min(100, s.convoy.progress + routeRate * dt);
  for (const e of s.enemies) {
    if (!e.alive || e.attack > s.time) continue;
    if (s.jam <= 0) {
      const damage = 11 + (e.id % 2) * 3;
      s.convoy.integrity = Math.max(0, s.convoy.integrity - damage);
      log(s, `CONVOY HIT −${damage}`);
    } else if (s.jam < 3) {
      // A short pulse delays the next scan without wiping the incoming volley.
      if (s.jam < 0.75) {
        s.convoy.integrity = Math.max(0, s.convoy.integrity - 6);
        log(s, 'SCAN BLEED · CONVOY HIT −6');
      }
    }
    e.attack = s.time + 6.5 + (e.id % 2) * 1.2;
  }
  if (s.convoy.integrity <= 0) { s.status = 'lost'; s.reason = 'CONVOY LOST'; }
  else if (s.convoy.progress >= 100) { s.status = 'won'; s.reason = 'CONVOY EXTRACTED'; }
}

export function status(s) {
  return {
    state: s.status,
    integrity: Math.ceil(s.convoy.integrity),
    progress: Math.floor(s.convoy.progress),
    hostiles: s.enemies.filter(e => e.alive).length,
    jam: Math.ceil(s.jam),
    ammo: s.ammo
  };
}
