import { canSee, neighbors, sectors, size } from "./game.js";

const palette = ["#d7e6e4", "#c79372", "#a0c28e", "#a596d2"];
const labels = ["白线", "黑炉", "冷锻", "余压"];
const C = 900;
const pad = 90;
const step = 80;
const center = (x, y) => ({ x: pad + step / 2 + x * step, y: pad + step / 2 + y * step });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function rounded(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function tile(ctx, x, y, safe, index) {
  const left = pad + x * step + 3, top = pad + y * step + 3;
  const alternating = (x + y) % 2 === 0;
  rounded(ctx, left, top, step - 6, step - 6, 8);
  ctx.fillStyle = safe ? (alternating ? "#222a2b" : "#1d2427") : (alternating ? "#141a1d" : "#111719");
  ctx.fill();
  ctx.strokeStyle = safe ? "#4d5956" : "#313739";
  ctx.lineWidth = 1;
  ctx.stroke();
  for (const [dx, dy] of [[10, 10], [step - 16, 10], [10, step - 16], [step - 16, step - 16]]) {
    ctx.beginPath(); ctx.arc(left + dx, top + dy, 1.4, 0, Math.PI * 2);
    ctx.fillStyle = safe ? "#9aa39b" : "#62696a"; ctx.globalAlpha = .65; ctx.fill(); ctx.globalAlpha = 1;
  }
  if ((index + x * 7 + y * 13) % 7 === 0) {
    ctx.strokeStyle = safe ? "#75807c" : "#363d3f"; ctx.globalAlpha = .28; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(left + 20, top + 55); ctx.lineTo(left + 43, top + 34); ctx.lineTo(left + 54, top + 41); ctx.stroke(); ctx.globalAlpha = 1;
  }
}

function supply(ctx, item, dpr) {
  if (item.taken) return;
  const p = center(item.x, item.y);
  const color = item.type === "ammo" ? "#edbd70" : "#70c7c0";
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.shadowColor = color; ctx.shadowBlur = 16 * dpr;
  ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(17, 0); ctx.lineTo(0, 17); ctx.lineTo(-17, 0); ctx.closePath();
  ctx.fillStyle = "#121b1c"; ctx.fill(); ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = color; ctx.font = "800 12px ui-monospace, monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(item.type === "ammo" ? "A" : "S", 0, 0.5);
  ctx.restore();
}

function pawn(ctx, crew, isActive, dpr, x, y, revealed) {
  const color = palette[crew.id];
  ctx.save();
  ctx.translate(x, y);
  ctx.shadowColor = color; ctx.shadowBlur = isActive ? 20 * dpr : 9 * dpr;
  ctx.beginPath(); ctx.arc(0, 0, 25, 0, Math.PI * 2); ctx.fillStyle = "#101617"; ctx.fill();
  ctx.lineWidth = isActive ? 3.2 : 2; ctx.strokeStyle = color; ctx.stroke(); ctx.shadowBlur = 0;
  ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.fillStyle = "#252c2c"; ctx.fill();
  ctx.strokeStyle = "#ffffff1c"; ctx.lineWidth = 1; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -7, 6.2, Math.PI, 0); ctx.fillStyle = color; ctx.fill();
  rounded(ctx, -12, -2, 24, 15, 7); ctx.fillStyle = color; ctx.fill();
  ctx.fillStyle = "#131817"; ctx.font = "800 9px ui-monospace, monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(String(crew.id + 1).padStart(2, "0"), 0, 5);
  for (let i = 0; i < 3; i++) {
    rounded(ctx, -18 + i * 13, 29, 10, 4, 2); ctx.fillStyle = i < crew.hp ? "#d5dbd4" : "#4b5150"; ctx.fill();
  }
  if (crew.shield) {
    ctx.beginPath(); ctx.arc(0, 0, 32, 0, Math.PI * 2); ctx.strokeStyle = "#7ccbc2"; ctx.lineWidth = 1.4; ctx.setLineDash([5, 3]); ctx.stroke(); ctx.setLineDash([]);
  }
  if (revealed) {
    ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.font = "700 11px ui-sans-serif, system-ui";
    ctx.fillStyle = "#e7e7df"; ctx.shadowColor = "#000"; ctx.shadowBlur = 5;
    ctx.fillText(labels[crew.id], 0, 39);
  }
  ctx.restore();
}

function gateLine(ctx, s, gate, active) {
  const color = active ? "#72d0bd" : "#697575";
  const door = center(gate.at[0], gate.at[1]);
  const outer = center(gate.outside[0], gate.outside[1]);
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = active ? 4 : 2; ctx.lineCap = "round";
  ctx.shadowColor = active ? color : "transparent"; ctx.shadowBlur = active ? 15 : 0;
  ctx.setLineDash(active ? [] : [5, 5]);
  ctx.beginPath(); ctx.moveTo(door.x, door.y); ctx.lineTo(outer.x, outer.y); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = active ? "#1b2d29" : "#161b1c";
  ctx.beginPath(); ctx.arc(door.x, door.y, active ? 19 : 15, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = active ? 3 : 1.6; ctx.beginPath(); ctx.arc(door.x, door.y, active ? 19 : 15, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = active ? "#b8eee0" : "#7e8882"; ctx.font = "800 10px ui-monospace, monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(String(gate.id + 1).padStart(2, "0"), door.x, door.y + .5);
  ctx.restore();
}

export function createView(canvas) {
  const ctx = canvas.getContext("2d", { alpha: false });
  let width = 1, height = 1, dpr = 1;
  function resize() {
    const box = canvas.getBoundingClientRect();
    width = Math.max(1, box.width); height = Math.max(1, box.height); dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
  }
  const observer = new ResizeObserver(resize); observer.observe(canvas);

  function render(s, intent, selectedCrew = 0) {
    if (canvas.width === 0 || canvas.height === 0) return;
    ctx.setTransform(canvas.width / C, 0, 0, canvas.height / C, 0, 0);
    const g = ctx.createLinearGradient(0, 0, C, C); g.addColorStop(0, "#1a2525"); g.addColorStop(.5, "#12191a"); g.addColorStop(1, "#0c1112");
    ctx.fillStyle = g; ctx.fillRect(0, 0, C, C);
    ctx.strokeStyle = "#6e7a7517"; ctx.lineWidth = 1;
    for (let i = 0; i < C; i += 24) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, C); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(C, i); ctx.stroke(); }
    rounded(ctx, 35, 35, C - 70, C - 70, 17); ctx.strokeStyle = "#82918c"; ctx.lineWidth = 1.4; ctx.stroke();
    rounded(ctx, 53, 53, C - 106, C - 106, 13); ctx.strokeStyle = "#46514e"; ctx.lineWidth = 1; ctx.stroke();
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const radius = Math.max(Math.abs(x - 4), Math.abs(y - 4));
      tile(ctx, x, y, radius <= s.radius, x + y * size);
      if (radius > s.radius) {
        const left = pad + x * step + 4, top = pad + y * step + 4;
        ctx.save(); rounded(ctx, left, top, step - 8, step - 8, 7); ctx.clip();
        ctx.strokeStyle = "#d27d7245"; ctx.lineWidth = 2;
        for (let offset = -70; offset < 90; offset += 12) { ctx.beginPath(); ctx.moveTo(left + offset, top); ctx.lineTo(left + offset + 72, top + 72); ctx.stroke(); }
        ctx.restore();
      }
    }

    // Reinforced sector walls and a square furnace chamber with four shutter slots.
    ctx.save(); ctx.lineCap = "square"; ctx.strokeStyle = "#0a0e0f"; ctx.lineWidth = 8;
    const wall = (x1, y1, x2, y2) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
    const x4 = pad + 4 * step, y4 = pad + 4 * step;
    wall(x4, pad, x4, pad + 3 * step); wall(x4, pad + 6 * step, x4, pad + 9 * step);
    wall(pad, y4, pad + 3 * step, y4); wall(pad + 6 * step, y4, pad + 9 * step, y4);
    const left = pad + 3 * step, right = pad + 6 * step, top = pad + 3 * step, bottom = pad + 6 * step;
    wall(left, top, right, top); wall(left, bottom, right, bottom);
  if (s.gate !== 0) wall(left, top, left, top + step);
  wall(left, top + step, left, bottom - step);
  if (s.gate !== 3) wall(left, bottom - step, left, bottom);
  if (s.gate !== 1) wall(right, top, right, top + step);
  wall(right, top + step, right, bottom - step);
  if (s.gate !== 2) wall(right, bottom - step, right, bottom);
    ctx.strokeStyle = "#71817a"; ctx.lineWidth = 1; ctx.setLineDash([7, 8]);
    wall(x4, pad, x4, pad + 3 * step); wall(x4, pad + 6 * step, x4, pad + 9 * step);
    wall(pad, y4, pad + 3 * step, y4); wall(pad + 6 * step, y4, pad + 9 * step, y4);
    ctx.restore();
    const hub = center(4, 4);
    ctx.beginPath(); ctx.arc(hub.x, hub.y, 23, 0, Math.PI * 2); ctx.fillStyle = "#182523"; ctx.fill(); ctx.strokeStyle = "#dfbd7b"; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = "#f0d18d"; ctx.font = "900 17px ui-monospace, monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("Ø", hub.x, hub.y + 1);
    sectors.forEach((gate) => gateLine(ctx, s, gate, gate.id === s.gate));
    for (const item of s.supplies) supply(ctx, item, dpr);

    if (s.warningRadius !== null) {
      const r = (s.warningRadius * 2 + 1) * step;
      const x = center(4, 4).x - r / 2, y = center(4, 4).y - r / 2;
      ctx.save(); ctx.setLineDash([9, 7]); ctx.lineWidth = 3; ctx.strokeStyle = "#e3a16a"; ctx.shadowColor = "#d98950"; ctx.shadowBlur = 18; ctx.strokeRect(x, y, r, r); ctx.restore();
    }

    const legal = intent === "move" && selectedCrew === s.active ? neighbors(s, s.crews[s.active]).filter((p) => !s.crews.some((c) => c.alive && same(c, p))) : [];
    for (const p of legal) {
      const q = center(p.x, p.y); ctx.beginPath(); ctx.arc(q.x, q.y, 24, 0, Math.PI * 2);
      ctx.fillStyle = "#55c9b91c"; ctx.fill(); ctx.strokeStyle = "#74d8c9"; ctx.lineWidth = 2; ctx.stroke();
    }

    for (const crew of s.crews) {
      if (!crew.alive) continue;
      if (selectedCrew < 2 && crew.id !== selectedCrew && !canSee(s, selectedCrew, crew.id)) continue;
      const p = center(crew.x, crew.y);
      pawn(ctx, crew, crew.id === s.active, dpr, p.x, p.y, true);
    }

    ctx.fillStyle = "#91a09a"; ctx.font = "700 10px ui-monospace, monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (let i = 0; i < 9; i++) { const p = center(i, 0); ctx.fillText(String.fromCharCode(65 + i), p.x, pad - 18); }
    ctx.textAlign = "right";
    for (let i = 0; i < 9; i++) { const p = center(0, i); ctx.fillText(String(i + 1).padStart(2, "0"), pad - 15, p.y); }
  }

  function project(x, y) {
    const box = canvas.getBoundingClientRect();
    return { x: (pad + step / 2 + x * step) / C * box.width, y: (pad + step / 2 + y * step) / C * box.height };
  }

  function pick(clientX, clientY) {
    const box = canvas.getBoundingClientRect();
    const x = Math.round(((clientX - box.left) / box.width * C - pad - step / 2) / step);
    const y = Math.round(((clientY - box.top) / box.height * C - pad - step / 2) / step);
    return x >= 0 && y >= 0 && x < size && y < size ? [clamp(x, 0, 8), clamp(y, 0, 8)] : null;
  }

  return { render, project, pick, destroy: () => observer.disconnect() };
}

function same(a, b) { return a.x === b.x && a.y === b.y; }
