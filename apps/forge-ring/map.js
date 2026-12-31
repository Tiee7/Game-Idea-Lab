import { LANES, STAGE_DISTANCE, currentMold } from "./game.js";

export function drawMap(canvas, state, time = 0) {
  const ratio = Math.min(devicePixelRatio || 1, 1.5);
  const nextWidth = Math.max(1, Math.ceil(canvas.clientWidth * ratio));
  const nextHeight = Math.max(1, Math.ceil(canvas.clientHeight * ratio));
  if (canvas.width !== nextWidth) canvas.width = nextWidth;
  if (canvas.height !== nextHeight) canvas.height = nextHeight;
  const width = canvas.width;
  const height = canvas.height;
  const ctx = canvas.getContext("2d");
  ctx.setTransform(width / 780, 0, 0, height / 500, 0, 0);
  ctx.clearRect(0, 0, 780, 500);
  const sky = ctx.createLinearGradient(0, 0, 0, 500);
  sky.addColorStop(0, "#14232a");
  sky.addColorStop(0.6, "#3b504b");
  sky.addColorStop(1, "#1a2424");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 780, 500);

  for (let i = 0; i < 12; i++) {
    const x = i % 2 ? 36 + (i * 49) % 170 : 575 + (i * 37) % 168;
    const y = 236 - (i % 5) * 32;
    const w = 42 + (i % 4) * 21;
    const h = 170 + (i % 3) * 38;
    ctx.fillStyle = i % 2 ? "#273637" : "#394442";
    ctx.fillRect(x, y - h, w, h);
    ctx.fillStyle = i % 3 ? "#c89156" : "#68d5c1";
    for (let n = 0; n < 4; n++) ctx.fillRect(x + 8 + (n % 2) * 15, y - h + 16 + Math.floor(n / 2) * 21, 6, 10);
    ctx.fillStyle = "#69736c";
    ctx.fillRect(x - 8, y - h - 7, w + 16, 8);
  }
  ctx.fillStyle = "#182324";
  ctx.beginPath();
  ctx.moveTo(168, 500); ctx.lineTo(274, 205); ctx.lineTo(504, 205); ctx.lineTo(612, 500);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#77817a";
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(194, 500); ctx.lineTo(290, 218); ctx.lineTo(488, 218); ctx.lineTo(586, 500); ctx.stroke();

  const turnY = 225;
  ctx.fillStyle = "#354341";
  ctx.beginPath(); ctx.ellipse(390, turnY, 125, 30, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#d3a569"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(390, turnY, 110, 24, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.save();
  ctx.translate(390, turnY);
  ctx.rotate(state.rotation * Math.PI / 2 + Math.sin(time * 0.4) * 0.015);
  ctx.fillStyle = "#72d5c1";
  ctx.fillRect(-11, -75, 22, 150);
  ctx.fillStyle = "#d2a267";
  ctx.fillRect(-57, -6, 114, 12);
  ctx.restore();
  ctx.fillStyle = "#d7e5df";
  ctx.font = "14px system-ui";
  ctx.textAlign = "center";
  ctx.fillText((state.rotation ? "90° · 内侧捷轨" : "0° · 外侧宽轨"), 390, 181);

  const stageProgress = Math.max(0, Math.min(STAGE_DISTANCE, state.stageDistance));
  const reveal = state.revealTime > 0;
  for (const event of state.events) {
    const hidden = event.hidden && !reveal;
    const y = 219 + (event.at - stageProgress) * 0.9;
    if (y < 238 || y > 465) continue;
    const x = 390 + event.lane * 36;
    ctx.globalAlpha = hidden ? 0.33 : 1;
    ctx.fillStyle = event.type === "gap" ? "#171b1b" : "#b8583d";
    ctx.fillRect(x - 48, y - 5, 96, 10);
    if (event.type !== "gap") {
      for (let stripe = -3; stripe <= 3; stripe++) {
        ctx.fillStyle = stripe % 2 ? "#242a28" : "#ddae67";
        ctx.save(); ctx.translate(x + stripe * 12, y); ctx.rotate(-0.45); ctx.fillRect(-5, -5, 10, 10); ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
  }
  const moldY = 219 + (126 - stageProgress) * 0.9;
  if (state.phase === "running" && state.route && !state.molds.includes(currentMold(state)?.id) && moldY < 475 && moldY > 235) {
    const x = 390 + LANES[state.route] * 36;
    ctx.save(); ctx.translate(x, moldY); ctx.rotate(time * 0.9);
    ctx.fillStyle = ["#c7764c", "#ddd8ca", "#d6aa6a"][state.stage];
    ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(13, 0); ctx.lineTo(0, 13); ctx.lineTo(-13, 0); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  const carX = 390 + state.x * 36;
  const jumping = state.jumpTime > 0 ? Math.sin(Math.PI * (1 - state.jumpTime / 0.88)) * 28 : 0;
  ctx.fillStyle = "rgba(0,0,0,.38)";
  ctx.beginPath(); ctx.ellipse(carX, 432, 27 + jumping * 0.12, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#d6a86e";
  ctx.fillRect(carX - 22, 413 - jumping, 44, 24);
  ctx.fillStyle = "#63d9c4";
  ctx.fillRect(carX - 14, 417 - jumping, 28, 8);
  ctx.fillStyle = "#202828";
  ctx.fillRect(carX - 27, 432 - jumping, 54, 7);
  ctx.fillStyle = "#e8dfc7";
  ctx.beginPath(); ctx.arc(carX, 407 - jumping, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#67d9c7";
  ctx.fillRect(carX - 8, 405 - jumping, 16, 5);

  ctx.fillStyle = "#bfc9be";
  ctx.textAlign = "left";
  ctx.font = "12px ui-monospace, monospace";
  ctx.fillText("炉环 0" + (state.stage + 1) + " / 03   " + String(Math.floor(state.stageDistance)).padStart(3, "0") + "m", 22, 34);
  ctx.textAlign = "right";
  ctx.fillStyle = state.warning ? "#ffd0a2" : "#83d9c6";
  ctx.fillText(state.warning ? "危险距你 " + state.warning.remaining.toFixed(0) + "m" : "双轨稳定 · 等待下一处预警", 758, 34);
  ctx.strokeStyle = reveal ? "#e8c174" : "#6d8178";
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 452, 740, 22);
  ctx.fillStyle = reveal ? "#d5aa6e" : "#63d0bd";
  ctx.fillRect(22, 454, Math.min(736, (state.stageDistance / STAGE_DISTANCE) * 736), 18);
}
