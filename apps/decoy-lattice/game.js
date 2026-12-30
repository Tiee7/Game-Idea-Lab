const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

export function create(seed = 731013) {
  const lanes = [-0.68, -0.38, -0.08, 0.25, 0.58];
  return {
    seed, status: 'ready', time: 0,
    reactor: { hp: 100 },
    decoy: { active: false, age: 0, safeFor: 5.5, battery: 7 },
    enemies: lanes.map((lane, id) => ({
      id, lane, depth: 0.34 + (id % 3) * 0.11, hp: 2, alive: true,
      state: 'idle', nextVolley: 1.6 + id * 1.05, exposedUntil: 0,
      shotAt: 0, recoverAt: 0,
    })),
    kills: 0, shots: 0, events: ['REACTOR LINK STABLE'],
  };
}

function log(s, text) {
  s.events.push(text);
  if (s.events.length > 4) s.events.shift();
}

function finish(s, won, reason) {
  s.status = won ? 'won' : 'lost';
  s.reason = reason;
}

export function start(s) {
  if (s.status === 'ready') s.status = 'running';
  return s;
}

export function togglePause(s) {
  if (s.status === 'running') s.status = 'paused';
  else if (s.status === 'paused') s.status = 'running';
  return s;
}

export function shoot(s, target) {
  if (s.status !== 'running') return { type: 'inactive' };
  s.shots++;
  if (target === 'marker') {
    if (s.decoy.active) {
      s.decoy.active = false;
      s.decoy.age = 0;
      log(s, 'DECOY RECALLED · REACTOR LINK CLEAR');
      return { type: 'recalled' };
    }
    s.decoy.active = true;
    s.decoy.age = 0;
    log(s, 'HARDLIGHT DECOY LIVE · HOSTILES LOCK ON');
    return { type: 'deployed' };
  }

  const enemy = s.enemies.find((e) => e.id === target && e.alive);
  if (!enemy) return { type: 'miss' };
  if (enemy.state !== 'volley' || s.time > enemy.exposedUntil) {
    log(s, 'ARMOR SEALED · WAIT FOR THE VOLLEY');
    return { type: 'armored', id: enemy.id };
  }
  enemy.hp--;
  if (enemy.hp <= 0) {
    enemy.alive = false;
    s.kills++;
    log(s, `SENTRY ${enemy.id + 1} DISABLED`);
    if (s.kills === s.enemies.length) finish(s, true, 'REACTOR SECURE');
    return { type: 'kill', id: enemy.id };
  }
  log(s, 'VOLLEY INTERRUPTED · ONE CLEAN HIT');
  return { type: 'hit', id: enemy.id };
}

export function tick(s, dt = 1 / 30) {
  if (s.status !== 'running') return s;
  const step = clamp(dt, 0, 0.08);
  s.time += step;

  if (s.decoy.active) {
    s.decoy.age += step;
    if (s.decoy.age > s.decoy.safeFor) s.reactor.hp = clamp(s.reactor.hp - step * 7, 0, 100);
    if (s.decoy.age >= s.decoy.battery) {
      s.decoy.active = false;
      s.decoy.age = 0;
      log(s, 'DECOY BATTERY SPENT · REACTOR EXPOSED');
    }
  }

  for (const e of s.enemies) {
    if (!e.alive) continue;
    if (e.state === 'idle' && s.time >= e.nextVolley) {
      e.state = 'volley';
      e.exposedUntil = s.time + 1.2;
      e.shotAt = s.time + 1.45;
      log(s, `SENTRY ${e.id + 1} COMMITTED · FIRE WINDOW`);
    } else if (e.state === 'volley' && s.time >= e.shotAt) {
      if (s.decoy.active && s.decoy.age <= s.decoy.safeFor) {
        log(s, `SENTRY ${e.id + 1} FIRED ON DECOY`);
      } else {
        s.reactor.hp = clamp(s.reactor.hp - 12, 0, 100);
        log(s, `REACTOR HIT · ${Math.ceil(s.reactor.hp)}%`);
      }
      e.state = 'recover';
      e.recoverAt = s.time + 0.8;
    } else if (e.state === 'recover' && s.time >= e.recoverAt) {
      e.state = 'idle';
      e.nextVolley = s.time + 3.4 + (e.id % 2) * 0.45;
    }
  }

  if (s.reactor.hp <= 0) finish(s, false, 'REACTOR LOST');
  return s;
}

export function status(s) {
  return {
    status: s.status, kills: s.kills, total: s.enemies.length,
    reactor: Math.ceil(s.reactor.hp), decoy: s.decoy.active,
    age: s.decoy.age, reason: s.reason || '',
  };
}
