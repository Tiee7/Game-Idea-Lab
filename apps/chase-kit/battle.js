import { clamp, actor, line, light, noise, ring, rect, mist, hot, gold } from "./ink.js";

export function init(seconds, hp = 6) {
  return {
    state: "play",
    hp,
    maxHp: hp,
    score: 0,
    reason: "",
    hint: "",
    t: 0,
    time: seconds,
    x: 500,
    y: 450,
    v: 0,
    ready: 1,
    immune: 0,
    reload: 0,
    boost: 0,
    fire: 0,
    fx: null,
    beams: [],
    sparks: [],
  };
}
export function tick(s, dt) {
  s.t += dt;
  s.time = Math.max(0, s.time - dt);
  for (const key of ["immune", "reload", "boost", "fire"]) s[key] = Math.max(0, s[key] - dt);
  for (const key of ["beams", "sparks"]) s[key] = s[key].filter((f) => (f.age += dt) < f.ttl);
}
export function move(s, i, dt, speed = 450, drag = 10, pad = 104) {
  s.v += (speed * i.x - s.v) * (1 - Math.exp(-dt * drag));
  s.x = clamp(s.x + s.v * dt, pad, 1000 - pad);
}
export function activate(s, i, dt, cooldown, span) {
  s.ready = Math.min(1, s.ready + dt / cooldown);
  if (!i.skill || s.ready < 1) return false;
  s.ready = 0;
  s.boost = span;
  s.fx = "skill";
  return true;
}
export function burst(s, x, y, size = 1, color = gold) {
  s.sparks.push({ x, y, size, color, age: 0, ttl: 0.48 });
}
export function shot(s, x1, y1, x2, y2, color = gold) {
  s.beams.push({ x1, y1, x2, y2, color, age: 0, ttl: 0.115 });
}
export function shoot(s, i, delay) {
  if (!i.fire || s.reload > 0) return false;
  s.reload = delay;
  s.fire = 0.1;
  s.fx = "shot";
  return true;
}
export function hit(s, enemy, damage = 1) {
  enemy.hp -= damage;
  s.fx = enemy.hp <= 0 ? "kill" : "hit";
  s.score += enemy.hp <= 0 ? 100 : 10;
  enemy.lit = s.t + 0.11;
  burst(s, enemy.x, enemy.y, enemy.hp <= 0 ? 1.75 : 0.58);
}
export function hurt(s, amount = 1) {
  if (s.immune > 0) return;
  s.immune = 0.68;
  s.hp = Math.max(s.hp - amount, 0);
  s.fx = "hurt";
  burst(s, s.x, s.y, 1.25, hot);
}
export function finish(s, win, victory, loss) {
  if (s.hp > 0 && !win && s.time > 0) return;
  s.state = s.hp > 0 && win ? "won" : "lost";
  s.reason = s.state === "won" ? victory : loss;
  if (s.state === "won") s.score += Math.floor(s.time * 5 + s.hp * 70);
}
export function aim(i, x, y) {
  return i.aiming ? [i.ax * 1000, i.ay * 600] : [x, y];
}
export function trail(c, s) {
  for (const f of s.beams) {
    c.save();
    c.globalAlpha = 1 - f.age / f.ttl;
    line(c, f.color, 7, f.x1, f.y1, f.x2, f.y2);
    line(c, "#fffceb", 3, f.x1, f.y1, f.x2, f.y2);
    light(c, f.color, f.x1, f.y1, 32);
    c.restore();
  }
  for (const f of s.sparks) {
    const p = f.age / f.ttl;
    actor(c, f.x, f.y, f.size, 0, () => {
      c.globalAlpha = 1 - p;
      light(c, f.color, 0, 0, 45 * (1 - p));
      ring(c, f.color, 0, 0, 34 * p, 4 * (1 - p));
      for (let j = 0; j < 13; j++) {
        const a = j * 2.4,
          r = (24 + noise(32 * j + 6) * 44) * Math.sqrt(p);
        const x = r * Math.cos(a),
          y = r * Math.sin(a);
        line(c, j % 2 ? f.color : "#fff9dd", 2.8, x * 0.74, y * 0.74 + p * p * 18, x, y + p * p * 18);
      }
    });
  }
  if (s.immune > 0.25) {
    c.save();
    c.globalAlpha = (s.immune - 0.25) * 1.8;
    rect(c, mist(c, 0, 72, "#ff573b", "#ff573b00"), 0, 0, 1000, 72);
    rect(c, mist(c, 600, 490, "#ff573b", "#ff573b00"), 0, 435, 1000, 165);
    c.restore();
  }
}
