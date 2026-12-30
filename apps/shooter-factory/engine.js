export const MECHANICS = ['echo', 'phase', 'wind', 'pressure', 'cover', 'salvage'];
export const OBJECTIVES = ['clear', 'survive', 'protect', 'collect', 'extract'];
const WORLDS = ['dock', 'orbital', 'foundry', 'ice', 'temple'];
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

export function normalizeConfig(input = {}) {
  const pick = (v, list, fallback) => list.includes(v) ? v : fallback;
  return {
    slug: String(input.slug || 'shooter-demo'), title: String(input.title || 'Shooter Factory'),
    perspective: pick(input.perspective, ['fps', 'tps'], 'fps'),
    mechanic: pick(input.mechanic, MECHANICS, 'echo'), objective: pick(input.objective, OBJECTIVES, 'clear'),
    world: pick(input.world, WORLDS, 'dock'),
    palette: { sky: input.palette?.sky || '#101b2d', ground: input.palette?.ground || '#283443', accent: input.palette?.accent || '#70e1cf', hazard: input.palette?.hazard || '#ff665e' },
    seed: Number.isFinite(+input.seed) ? (+input.seed >>> 0) : 17,
    enemyCount: clamp(Math.floor(+input.enemyCount || 6), 1, 30), waves: clamp(Math.floor(+input.waves || 1), 1, 8),
    duration: clamp(Math.floor(+input.duration || 60), 15, 300), goalCount: clamp(Math.floor(+input.goalCount || 5), 1, 30),
    tradeoff: String(input.tradeoff || 'Balance aggression with exposure.'),
    gene_refs: Array.isArray(input.gene_refs) ? input.gene_refs.map(String) : []
  };
}

function rng(seed) { let x = seed || 1; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; }; }
export function createGame(input) {
  const config = normalizeConfig(input), random = rng(config.seed);
  const enemies = Array.from({ length: config.enemyCount }, (_, i) => ({ id: i, x: .14 + random() * .72, z: .22 + random() * .67, hp: 1 + (i % 4 === 3 ? 1 : 0), attack: 4 + i * 1.15 + random() * 1.5, phase: random() * 6.28, alive: true }));
  const pickups = Array.from({ length: config.goalCount }, (_, i) => ({ id: i, x: .12 + random() * .76, z: .25 + random() * .63, taken: false }));
  return { config, time: 0, player: { x: .5, z: .82, health: 100, ammo: 12, score: 0, pressure: 0, hidden: false, phase: false }, enemies, pickups,
    objectiveHp: 100, wave: 1, extracted: false, specialCooldown: 0, echoUntil: 0, wind: Math.sin(config.seed) * .4, windDirection: 1,
    ended: false, won: false, reason: '', events: ['MISSION READY'], shots: 0 };
}
function log(s, message) { s.events.push(message); if (s.events.length > 5) s.events.shift(); }
export function act(s, action, value = 0) {
  if (s.ended) return s;
  const c = s.config, p = s.player;
  if (action === 'move') p.x = clamp(p.x + value, .08, .92);
  if (action === 'depth') p.z = clamp(p.z + value, .2, .9);
  if (action === 'aim') p.x = clamp(value, .05, .95);
  if (action === 'reload') { p.ammo = 12; log(s, 'MAGAZINE REFILLED'); }
  if (action === 'fire' && p.ammo > 0) {
    p.ammo--; s.shots++; const aimX = p.x + (c.mechanic === 'wind' ? s.wind * .08 : 0); const candidates = s.enemies.filter(e => e.alive && Math.abs(e.x - aimX) < (c.mechanic === 'wind' ? .09 : .14));
    let target = candidates.sort((a,b) => a.z - b.z)[0];
    if (p.hidden && target && Math.abs(target.x-p.x) > .065) target = null;
    if (c.mechanic === 'wind' && target && Math.abs(target.x - aimX) > .05) target = null;
    if (target) { target.hp--; if (target.hp <= 0) { target.alive = false; p.score++; log(s, 'TARGET DOWN'); } else log(s, 'ARMOR HIT'); }
    else log(s, 'SHOT MISSED');
    if (c.mechanic === 'echo') s.echoUntil = s.time + 1.8;
    if (c.mechanic === 'pressure') p.pressure = clamp(p.pressure + 24, 0, 100);
    if (c.mechanic === 'salvage' && target && !target.alive) { p.ammo = Math.min(12, p.ammo + 2); p.health = Math.min(100, p.health + 5); log(s, 'SALVAGE +2 AMMO'); }
  } else if (action === 'fire') log(s, 'RELOAD: OUT OF AMMO');
  if (action === 'special' && s.specialCooldown <= 0) {
    s.specialCooldown = 4;
    if (c.mechanic === 'phase') { p.phase = !p.phase; log(s, p.phase ? 'PHASE SHIFT: HAZARDS PASS THROUGH' : 'PHASE SOLID: WEAPONS LIVE'); }
    else if (c.mechanic === 'cover') { p.hidden = !p.hidden; log(s, p.hidden ? 'IN COVER: DAMAGE REDUCED, AIM NARROWED' : 'LEFT COVER: EXPOSED'); }
    else if (c.mechanic === 'pressure') { if (p.pressure >= 60) { p.pressure = 0; s.enemies.filter(e => e.alive && Math.abs(e.x-p.x)<.35).forEach(e => { e.hp--; if(e.hp<=0){e.alive=false;p.score++;} }); log(s, 'VENT BURST: NEARBY HOSTILES STAGGERED'); } else { p.pressure = Math.min(100,p.pressure+20); log(s, 'PRESSURE BUILDING'); } }
    else if (c.mechanic === 'echo') { s.echoUntil = s.time + 3; log(s, 'ECHO PULSE: HOSTILES REVEALED'); }
    else if (c.mechanic === 'wind') { s.windDirection *= -1; s.wind *= -1; log(s, 'WIND SHIFT: DRIFT REVERSED'); }
    else { const item = s.pickups.find(q => !q.taken); if (item) { item.taken = true; p.ammo = Math.min(12,p.ammo+3); p.health=Math.min(100,p.health+12); log(s,'FIELD STRIP: +3 AMMO, +12 HEALTH'); } }
  }
  return s;
}
export function tick(s, dt = 1/30) {
  if (s.ended) return s; const c=s.config,p=s.player; s.time += dt; s.specialCooldown=Math.max(0,s.specialCooldown-dt);
  if (c.mechanic === 'wind') s.wind = Math.sin(s.time*.8 + c.seed) * s.windDirection * .45;
  s.enemies.forEach(e => { if(!e.alive) return; e.phase += dt; e.x=clamp(e.x + Math.sin(e.phase*.55)*dt*.035,.08,.92);
    if (e.attack <= s.time && !p.phase) { const baseDamage = Math.max(1, Math.ceil(18/c.enemyCount)); const damage = p.hidden ? Math.max(1, Math.ceil(baseDamage*.4)) : baseDamage; if (c.objective === 'protect') s.objectiveHp -= damage; else p.health -= damage; e.attack=s.time+13+c.enemyCount*.55+(e.id%3); log(s,p.hidden?'COVER ABSORBED PRESSURE':c.objective==='protect'?'ASSET UNDER FIRE':'HOSTILE HIT'); }
  });
  if (c.objective === 'survive' && s.time >= c.duration) { s.ended=true;s.won=true;s.reason='SURVIVED'; }
  if (c.objective === 'protect' && s.objectiveHp <= 0) { s.ended=true;s.reason='ASSET LOST'; }
  if (c.objective === 'collect') { s.pickups.forEach(q=>{if(!q.taken && Math.abs(q.x-p.x)<.055 && Math.abs(q.z-p.z)<.1){q.taken=true;p.score++;log(s,'SUPPLY SECURED');}}); if(s.pickups.filter(q=>q.taken).length>=c.goalCount){s.ended=true;s.won=true;s.reason='SUPPLIES SECURED';} }
  if (c.objective === 'extract' && s.time >= c.duration*.72 && s.enemies.filter(e=>e.alive).length <= Math.ceil(c.enemyCount/2)) { s.extracted=true; }
  if (c.objective === 'extract' && s.extracted && p.x > .82) { s.ended=true;s.won=true;s.reason='EXTRACTED'; }
  if (c.objective === 'clear' && s.enemies.every(e=>!e.alive)) { if(s.wave<c.waves){s.wave++;p.ammo=12;s.enemies=Array.from({length:c.enemyCount},(_,i)=>({id:i,x:.12+((i*37+s.wave*19)%76)/100,z:.25+((i*23+s.wave*13)%61)/100,hp:1+(i%4===3?1:0),attack:s.time+4+i*1.15,phase:i,alive:true}));log(s,`WAVE ${s.wave} INBOUND · MAGAZINE REFILLED`);} else{s.ended=true;s.won=true;s.reason='AREA CLEAR';} }
  if (p.health<=0) { s.ended=true;s.reason='DOWNED'; }
  if (c.objective==='protect' && s.objectiveHp>0 && s.time>=c.duration){s.ended=true;s.won=true;s.reason='ASSET SECURE';}
  if (c.objective==='extract' && s.time>=c.duration && !s.ended){s.ended=true;s.reason='WINDOW CLOSED';}
  return s;
}
export function status(s) { return { ended:s.ended, won:s.won, reason:s.reason, enemies:s.enemies.filter(e=>e.alive).length, objective: s.config.objective==='protect'?Math.max(0,Math.ceil(s.objectiveHp)):s.config.objective==='collect'?s.pickups.filter(q=>q.taken).length:s.config.duration-Math.floor(s.time) }; }
