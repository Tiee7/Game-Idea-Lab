export const arena = { w: 960, h: 600 };
const relayStarts = [{ x: 220, y: 300 }, { x: 340, y: 205 }, { x: 500, y: 240 }];
const enemyStarts = [
  { x: 630, y: 290, hp: 3, lane: -1, attack: 2.6 },
  { x: 748, y: 250, hp: 3, lane: 1, attack: 4.1 },
  { x: 820, y: 315, hp: 4, lane: 0, attack: 5.7 },
];
export function create() {
  return { status: 'ready', time: 0, hp: 100, cells: 3, score: 0, selected: 0, shot: 0, invuln: 0,
    player: { lane: 0 }, relays: relayStarts.map((p, id) => ({ ...p, id, charge: 0 })),
    enemies: enemyStarts.map((e, id) => ({ ...e, id, alive: true, vulnerable: 0 })) };
}
export function start(s) { if (['ready', 'won', 'lost'].includes(s.status)) s.status = 'running'; }
export function reset(s) { Object.assign(s, create()); }
export function selectRelay(s, id) { if (s.status !== 'running' || !s.relays[id]) return false; s.selected = id; return true; }
export function chargeRelay(s) {
  if (s.status !== 'running' || s.cells <= 0 || s.relays[s.selected].charge) return false;
  s.cells--; s.relays[s.selected].charge = 1; return true;
}
export function fire(s, targetId) {
  if (s.status !== 'running' || s.shot > 0) return false;
  const target = s.enemies.find(e => e.id === targetId && e.alive);
  if (!target) return false;
  s.shot = .3;
  const relay = s.relays[s.selected];
  const charged = relay.charge > 0;
  if (charged) relay.charge--;
  if (charged || target.vulnerable > 0) {
    target.hp -= charged ? 2 : 1;
    if (target.hp <= 0) { target.alive = false; s.score++; }
    if (s.enemies.every(e => !e.alive)) s.status = 'won';
    return true;
  }
  return 'armored';
}
export function step(s, input = {}, dt = .016) {
  if (s.status !== 'running') return s;
  s.time += dt; s.shot = Math.max(0, s.shot - dt); s.invuln = Math.max(0, s.invuln - dt);
  s.player.lane = Math.max(-1, Math.min(1, s.player.lane + (input.x || 0) * 2.8 * dt));
  for (const e of s.enemies) if (e.alive) {
    e.vulnerable = Math.max(0, e.vulnerable - dt);
    if (s.time >= e.attack) {
      e.attack = s.time + 3.1; e.vulnerable = .8;
      if (s.invuln <= 0 && Math.abs(s.player.lane - e.lane) < .65) { s.hp = Math.max(0, s.hp - 19); s.invuln = .75; }
    }
  }
  if (s.hp <= 0) s.status = 'lost';
  return s;
}
