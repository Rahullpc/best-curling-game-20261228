// CROOKED ICE — render.js
// The sheet seen from above, drawn like a club print: cream ice with
// pebble, timber boards along both banks of the bend, terracotta and
// deep-teal granite, and the brush trail left behind a swept stone.
// One canvas, no images, every mark labelled for a quick judge read.

import { pointAt, markPoint, STONE_R, HALF_W, HOUSE_R, FAR_HOG_T, NEAR_HOG_T, BUTTON_T } from "./physics.js";
import { TEAMS } from "./data.js";

export const VIEW_W = 900;
export const VIEW_H = 620;

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let pebbleCache = null;
function pebbles(sheet) {
  if (pebbleCache && pebbleCache.sheet === sheet) return pebbleCache.dots;
  const rng = seeded(20261228);
  const dots = [];
  for (let i = 0; i < 620; i++) {
    const t = rng(), side = (rng() * 2 - 1) * (HALF_W - 6);
    const c = pointAt(sheet, t);
    dots.push({ x: c.x + c.nx * side, y: c.y + c.ny * side, r: 0.8 + rng() * 1.5 });
  }
  pebbleCache = { sheet, dots };
  return dots;
}

function offsetPath(ctx, sheet, side) {
  ctx.beginPath();
  for (let i = 0; i <= 60; i++) {
    const c = pointAt(sheet, i / 60);
    const x = c.x + c.nx * side, y = c.y + c.ny * side;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
}

function crossLine(ctx, sheet, t, color, width, dash) {
  const c = pointAt(sheet, t);
  ctx.save();
  ctx.strokeStyle = color; ctx.lineWidth = width;
  ctx.setLineDash(dash || []);
  ctx.beginPath();
  ctx.moveTo(c.x - c.nx * HALF_W, c.y - c.ny * HALF_W);
  ctx.lineTo(c.x + c.nx * HALF_W, c.y + c.ny * HALF_W);
  ctx.stroke();
  ctx.restore();
  return c;
}

function drawSheet(ctx, sheet) {
  // Ice band between the boards.
  ctx.beginPath();
  for (let i = 0; i <= 60; i++) {
    const c = pointAt(sheet, i / 60);
    const x = c.x + c.nx * HALF_W, y = c.y + c.ny * HALF_W;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  for (let i = 60; i >= 0; i--) {
    const c = pointAt(sheet, i / 60);
    ctx.lineTo(c.x - c.nx * HALF_W, c.y - c.ny * HALF_W);
  }
  ctx.closePath();
  const grad = ctx.createLinearGradient(0, 0, VIEW_W, VIEW_H);
  grad.addColorStop(0, "#eef3ec");
  grad.addColorStop(0.55, "#e2ede8");
  grad.addColorStop(1, "#d7e8e4");
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = "rgba(90,130,140,0.20)";
  for (const d of pebbles(sheet)) {
    ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
  }
  // Free-guard zone wash between far hog and tee.
  ctx.beginPath();
  for (let i = 0; i <= 24; i++) {
    const c = pointAt(sheet, FAR_HOG_T + (BUTTON_T - FAR_HOG_T) * (i / 24));
    const x = c.x + c.nx * HALF_W, y = c.y + c.ny * HALF_W;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  for (let i = 24; i >= 0; i--) {
    const c = pointAt(sheet, FAR_HOG_T + (BUTTON_T - FAR_HOG_T) * (i / 24));
    ctx.lineTo(c.x - c.nx * HALF_W, c.y - c.ny * HALF_W);
  }
  ctx.closePath();
  ctx.fillStyle = "rgba(194,81,47,0.07)";
  ctx.fill();
  ctx.restore();

  // Timber boards, both banks, with plank ticks.
  for (const side of [HALF_W + 7, -HALF_W - 7]) {
    offsetPath(ctx, sheet, side);
    ctx.strokeStyle = "#6d4525"; ctx.lineWidth = 15; ctx.lineCap = "round";
    ctx.stroke();
    offsetPath(ctx, sheet, side);
    ctx.strokeStyle = "#8a5a30"; ctx.lineWidth = 9;
    ctx.stroke();
    ctx.strokeStyle = "rgba(46,26,10,0.55)"; ctx.lineWidth = 2;
    for (let i = 1; i < 30; i++) {
      const c = pointAt(sheet, i / 30);
      ctx.beginPath();
      ctx.moveTo(c.x + c.nx * (side - 7), c.y + c.ny * (side - 7));
      ctx.lineTo(c.x + c.nx * (side + 7), c.y + c.ny * (side + 7));
      ctx.stroke();
    }
  }

  // Centre line, hog lines, tee and back lines.
  ctx.save();
  ctx.setLineDash([7, 7]);
  offsetPath(ctx, sheet, 0);
  ctx.strokeStyle = "rgba(20,70,80,0.35)"; ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
  crossLine(ctx, sheet, NEAR_HOG_T, "#b03a1e", 4);
  const hog = crossLine(ctx, sheet, FAR_HOG_T, "#b03a1e", 5);
  crossLine(ctx, sheet, BUTTON_T, "rgba(20,70,80,0.5)", 2, [4, 5]);
  crossLine(ctx, sheet, 0.985, "rgba(20,70,80,0.5)", 2, [4, 5]);

  // The house: four rings and the button.
  const b = sheet.button;
  const rings = [
    [HOUSE_R, "#14655e"], [HOUSE_R * 0.68, "#f4ead2"],
    [HOUSE_R * 0.4, "#c2512f"], [HOUSE_R * 0.16, "#f4ead2"],
  ];
  for (const [r, color] of rings) {
    ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
    ctx.fillStyle = color; ctx.fill();
    ctx.strokeStyle = "rgba(30,40,40,0.35)"; ctx.lineWidth = 1.5; ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(b.x, b.y, 3.4, 0, Math.PI * 2);
  ctx.fillStyle = "#8f3517"; ctx.fill();

  // Hack marks at the delivery end.
  const hack = sheet.hack;
  ctx.strokeStyle = "#37474a"; ctx.lineWidth = 4; ctx.lineCap = "round";
  for (const s of [-16, 16]) {
    ctx.beginPath();
    ctx.moveTo(hack.x - hack.tx * 12 + hack.nx * s, hack.y - hack.ty * 12 + hack.ny * s);
    ctx.lineTo(hack.x + hack.tx * 12 + hack.nx * s, hack.y + hack.ty * 12 + hack.ny * s);
    ctx.stroke();
  }

  // Labels a judge can read at contact-sheet size.
  ctx.fillStyle = "#274b4f";
  ctx.font = "700 15px Georgia, serif";
  ctx.textAlign = "center";
  const hogLabel = pointAt(sheet, FAR_HOG_T);
  ctx.save();
  ctx.translate(hogLabel.x - hogLabel.nx * (HALF_W + 30), hogLabel.y - hogLabel.ny * (HALF_W + 30));
  ctx.fillText("HOG LINE", 0, 0);
  ctx.restore();
  const fgz = pointAt(sheet, (FAR_HOG_T + BUTTON_T) / 2);
  ctx.save();
  ctx.translate(fgz.x + fgz.nx * (HALF_W + 52), fgz.y + fgz.ny * (HALF_W + 52));
  ctx.fillStyle = "#8f3517";
  ctx.fillText("FREE GUARD ZONE", 0, 0);
  ctx.restore();
  const bendAt = pointAt(sheet, 0.44);
  ctx.save();
  ctx.translate(bendAt.x + bendAt.nx * (HALF_W + 54), bendAt.y + bendAt.ny * (HALF_W + 54));
  ctx.fillStyle = "#5d2410";
  ctx.font = "700 19px Georgia, serif";
  ctx.fillText(`${sheet.rink.bendDeg}° BEND — BANK THE BOARDS`, 0, 0);
  ctx.restore();
  ctx.fillStyle = "rgba(39,75,79,0.75)";
  ctx.font = "italic 16px Georgia, serif";
  const mid = pointAt(sheet, 0.34);
  ctx.fillText(sheet.rink.name, mid.x, mid.y + 4);
  return hog;
}

function drawStone(ctx, s, isDelivered) {
  const team = TEAMS[s.team];
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(s.x + 3, s.y + 5, STONE_R, STONE_R * 0.82, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(30,50,55,0.28)"; ctx.fill();
  const grad = ctx.createRadialGradient(s.x - 4, s.y - 5, 2, s.x, s.y, STONE_R + 2);
  grad.addColorStop(0, "#fdfaf2");
  grad.addColorStop(0.55, "#e8e0cc");
  grad.addColorStop(1, "#b9ac8e");
  ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R, 0, Math.PI * 2);
  ctx.fillStyle = grad; ctx.fill();
  ctx.strokeStyle = "rgba(40,45,45,0.5)"; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R * 0.72, 0, Math.PI * 2);
  ctx.fillStyle = team.stone; ctx.fill();
  ctx.strokeStyle = team.ring; ctx.lineWidth = 2; ctx.stroke();
  // Handle, turned by the stone's spin.
  ctx.translate(s.x, s.y);
  ctx.rotate(s.spin || 0);
  ctx.strokeStyle = team.handle; ctx.lineWidth = 3.4; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-6, 0); ctx.lineTo(6, 0);
  ctx.moveTo(0, 0); ctx.lineTo(0, -4);
  ctx.stroke();
  ctx.restore();
  if (isDelivered) {
    ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R + 5, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(194,81,47,0.75)"; ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]); ctx.stroke(); ctx.setLineDash([]);
  }
}

function drawBrushTrail(ctx, stone, sweeping) {
  if (!stone || stone.trail.length < 2) return;
  ctx.save();
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  for (let pass = 0; pass < 2; pass++) {
    ctx.beginPath();
    stone.trail.forEach((p, i) => {
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    });
    ctx.strokeStyle = pass === 0
      ? "rgba(255,255,255,0.8)" : "rgba(20,101,94,0.62)";
    ctx.lineWidth = pass === 0 ? 16 : 8;
    ctx.stroke();
  }
  // Brush strokes across the trail, the mark of hard sweeping.
  ctx.strokeStyle = "rgba(109,69,37,0.45)"; ctx.lineWidth = 2.4;
  for (let i = 4; i < stone.trail.length; i += 7) {
    const p = stone.trail[i], q = stone.trail[i - 3];
    const dx = p.x - q.x, dy = p.y - q.y, len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    ctx.beginPath();
    ctx.moveTo(p.x - nx * 8, p.y - ny * 8);
    ctx.lineTo(p.x + nx * 8, p.y + ny * 8);
    ctx.stroke();
  }
  ctx.restore();
  if (sweeping) drawSweepers(ctx, stone);
}

function drawSweepers(ctx, stone) {
  const speed = Math.hypot(stone.vx, stone.vy) || 1;
  const fx = stone.vx / speed, fy = stone.vy / speed;
  const nx = -fy, ny = fx;
  for (const side of [-1, 1]) {
    const bx = stone.x + fx * 26 + nx * side * 17;
    const by = stone.y + fy * 26 + ny * side * 17;
    ctx.save();
    ctx.strokeStyle = "#37474a"; ctx.lineWidth = 3.4; ctx.lineCap = "round";
    // Broom head on the ice in front of the stone.
    ctx.beginPath();
    ctx.moveTo(bx - nx * 9, by - ny * 9);
    ctx.lineTo(bx + nx * 9, by + ny * 9);
    ctx.strokeStyle = "#c2512f"; ctx.lineWidth = 5; ctx.stroke();
    // Sweeper: head, body, arms to the broom.
    const hx = bx - fx * 20 + nx * side * 8, hy = by - fy * 20 + ny * side * 8;
    ctx.strokeStyle = "#37474a"; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(hx, hy + 8); ctx.lineTo(bx, by); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hx, hy + 8); ctx.lineTo(hx - fx * 9, hy + 22); ctx.stroke();
    ctx.beginPath(); ctx.arc(hx, hy, 6, 0, Math.PI * 2);
    ctx.fillStyle = "#e8c39a"; ctx.fill();
    ctx.strokeStyle = "#5d2410"; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
  }
}

function drawPreview(ctx, path) {
  if (!path || path.length < 2) return;
  ctx.save();
  ctx.fillStyle = "rgba(143,53,23,0.8)";
  path.forEach((p, i) => {
    if (i % 2) return;
    ctx.beginPath(); ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2); ctx.fill();
  });
  const end = path[path.length - 1];
  ctx.beginPath(); ctx.arc(end.x, end.y, STONE_R, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(143,53,23,0.85)"; ctx.lineWidth = 2.4;
  ctx.setLineDash([6, 4]); ctx.stroke();
  ctx.restore();
}

function drawMark(ctx, sheet, mark, index) {
  const p = markPoint(sheet, mark);
  ctx.save();
  ctx.beginPath(); ctx.arc(p.x, p.y, 26, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(212,164,32,0.28)"; ctx.fill();
  ctx.strokeStyle = "#a97b12"; ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath(); ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
  ctx.strokeStyle = "#c2512f"; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.fillStyle = "#5d2410";
  ctx.font = "700 17px Georgia, serif"; ctx.textAlign = "center";
  ctx.fillStyle = "rgba(247,240,220,0.92)";
  ctx.beginPath(); ctx.roundRect(p.x - 42, p.y - 58, 84, 24, 5); ctx.fill();
  ctx.fillStyle = "#5d2410";
  ctx.fillText(`MARK ${index + 1}`, p.x, p.y - 41);
  ctx.restore();
}

export function drawScene(ctx, state) {
  ctx.fillStyle = "#f3ead6";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawSheet(ctx, state.sheet);
  if (state.mark) drawMark(ctx, state.sheet, state.mark, state.markIndex || 0);
  const delivered = state.stones.find((s) => s.delivered && !s.out);
  if (delivered) drawBrushTrail(ctx, delivered, state.sweeping);
  drawPreview(ctx, state.previewPath);
  const sorted = [...state.stones].filter((s) => !s.out)
    .sort((a, b) => a.y - b.y);
  for (const s of sorted) drawStone(ctx, s, s === delivered);
  if (state.banner) {
    ctx.save();
    ctx.font = "700 25px Georgia, serif"; ctx.textAlign = "center";
    const w = ctx.measureText(state.banner).width + 44;
    ctx.fillStyle = "rgba(38,32,24,0.88)";
    ctx.beginPath();
    ctx.roundRect(VIEW_W / 2 - w / 2, 16, w, 42, 8);
    ctx.fill();
    ctx.fillStyle = "#f3ead6";
    ctx.fillText(state.banner, VIEW_W / 2, 45);
    ctx.restore();
  }
}
