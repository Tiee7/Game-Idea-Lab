export const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
export const angleDelta = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
export const bearing = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);

export function create(seed = 11) {
  const r = (seed >>> 0) || 11;
  return {
    seed: r, rng: r, status: 'ready', time: 0,
    player: { x: 0, z: -8, angle: 0, hp: 100 },
    core: { x: 0, z: 12, hp: 4, maxHp: 4 },
    anchors: [
      { x: -5, z: 6, active: true, regrowAt: 0, fireAt: 2.4 },
      { x: 5, z: 6, active: true, regrowAt: 0, fireAt: 3.1 }
    ],
    exposure: 0, burst: 0, shots: 0, hits: 0, cuts: 0, misses: 0,
    cooldown: 0, counterbursts: 0, notice: 'Cut either bright tether to open the core.'
  };
}

export function start(s) {
  if (s.status === 'ready' || s.status === 'paused') s.status = 'running';
}

export function togglePause(s) {
  if (s.status === 'running') s.status = 'paused';
  else if (s.status === 'paused') s.status = 'running';
}

export function aimAt(s, target) {
  s.player.angle = bearing(s.player, target);
}

function targetError(s, target) {
  return Math.abs(angleDelta(s.player.angle, bearing(s.player, target)));
}

export function shoot(s) {
  if (s.status !== 'running' || s.cooldown > 0) return { type: 'blocked' };
  s.cooldown = 0.28;
  s.shots++;
  const tetherTargets = s.anchors.filter(a => a.active).map((a, index) => ({
    type: 'tether', index, target: { x: a.x * 0.52, z: (a.z + s.core.z) * 0.5 }, error: 0
  }));
  const candidates = [...tetherTargets, { type: 'core', target: s.core, error: 0 }];
  for (const item of candidates) item.error = targetError(s, item.target);
  candidates.sort((a, b) => a.error - b.error);
  const hit = candidates[0];
  if (hit && hit.error < (hit.type === 'tether' ? 0.055 : 0.09)) {
    s.hits++;
    s.burst = clamp(s.burst + 9, 0, 100);
    if (hit.type === 'tether') {
      const anchor = s.anchors[hit.index];
      anchor.active = false;
      anchor.regrowAt = s.time + 5.2;
      s.exposure = Math.max(s.exposure, s.time + 3.8);
      s.cuts++;
      s.notice = 'LINK CUT · core window open. Turn and fire before it reconnects.';
      return { type: 'tether', index: hit.index };
    }
    if (s.time < s.exposure) {
      s.core.hp--;
      s.notice = s.core.hp ? `CORE HIT · ${s.core.hp} segments remain.` : 'CORE SHATTERED · the circuit is yours.';
      if (s.core.hp <= 0) s.status = 'won';
      return { type: 'core', hp: s.core.hp };
    }
    s.notice = 'CORE SHIELDED · cut a tether first.';
    return { type: 'shielded' };
  }
  s.misses++;
  s.burst = clamp(s.burst + 24, 0, 100);
  s.notice = 'Shot ran wide · the counterburst is charging.';
  if (s.burst >= 100) counterburst(s);
  return { type: 'miss' };
}

function counterburst(s) {
  s.burst = 26;
  s.counterbursts++;
  s.player.hp = Math.max(0, s.player.hp - 22);
  s.notice = 'COUNTERBURST · the circuit kicked back for 22 armor.';
  if (s.player.hp <= 0) s.status = 'lost';
}

export function step(s, input = {}, dt = 1 / 60) {
  if (s.status !== 'running') return;
  const t = Math.min(0.06, Math.max(0, dt));
  s.time += t;
  s.cooldown = Math.max(0, s.cooldown - t);
  const p = s.player;
  p.angle += (input.turn || 0) * 2.45 * t;
  const forward = input.forward || 0, side = input.side || 0;
  const mag = Math.hypot(forward, side) || 1, speed = 5.2 * t / mag;
  p.x = clamp(p.x + (Math.sin(p.angle) * forward + Math.cos(p.angle) * side) * speed, -8, 8);
  p.z = clamp(p.z + (Math.cos(p.angle) * forward - Math.sin(p.angle) * side) * speed, -11, 1);
  for (const anchor of s.anchors) {
    if (!anchor.active && s.time >= anchor.regrowAt && s.core.hp > 0) {
      anchor.active = true;
      s.burst = clamp(s.burst + 12, 0, 100);
      s.notice = 'TETHER REFORMED · each reconnection feeds the counterburst.';
    }
    if (anchor.active) {
      anchor.fireAt -= t;
      if (anchor.fireAt <= 0) {
        const dx = p.x - anchor.x, dz = p.z - anchor.z;
        if (Math.hypot(dx, dz) < 19) {
          p.hp = Math.max(0, p.hp - 8);
          s.notice = 'Anchor bolt · break line of sight or move laterally.';
          if (p.hp <= 0) s.status = 'lost';
        }
        anchor.fireAt = 2.7;
      }
    }
  }
  if (input.fire) shoot(s);
}

export function getExposure(s) { return Math.max(0, s.exposure - s.time); }
