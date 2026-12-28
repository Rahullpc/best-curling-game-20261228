// CROOKED ICE — physics.js
// The bent sheet and everything that slides on it. The centreline is
// a quadratic curve; a stone's place on the sheet is its nearest
// centreline sample, which gives the boards, the hog lines and the
// house one shared geometry. Stones curl across their velocity,
// sweeping straightens and carries them, and the boards give a
// straight stone back with interest: that is the whole game.

export const STONE_R = 12.5;
export const HALF_W = 96;
export const HOUSE_R = 64;
export const BUTTON_T = 0.9; // centreline t of the button
export const FAR_HOG_T = 0.66;
export const NEAR_HOG_T = 0.2;
const SAMPLES = 180;

export function makeSheet(rink) {
  const bendPx = rink.bendDeg * 4.6;
  const startY = 335 + (rink.dir * bendPx) / 4; // bend centred on the page
  const p0 = { x: 66, y: startY };
  const p1 = { x: 430, y: startY };
  const p2 = { x: 752, y: startY - rink.dir * bendPx };
  const pts = [];
  for (let i = 0; i <= SAMPLES; i++) {
    const t = i / SAMPLES, u = 1 - t;
    pts.push({
      t,
      x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
      y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
    });
  }
  for (let i = 0; i <= SAMPLES; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(SAMPLES, i + 1)];
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
    pts[i].tx = dx / len; pts[i].ty = dy / len;
    pts[i].nx = -dy / len; pts[i].ny = dx / len;
  }
  const sheet = { rink, p0, p1, p2, pts, halfW: HALF_W };
  sheet.button = pointAt(sheet, BUTTON_T);
  sheet.hack = pointAt(sheet, 0.035);
  return sheet;
}

export function pointAt(sheet, t) {
  const f = Math.max(0, Math.min(1, t)) * SAMPLES;
  const i = Math.floor(f), frac = f - i;
  const a = sheet.pts[i], b = sheet.pts[Math.min(SAMPLES, i + 1)];
  return {
    x: a.x + (b.x - a.x) * frac, y: a.y + (b.y - a.y) * frac,
    tx: a.tx, ty: a.ty, nx: a.nx, ny: a.ny, t,
  };
}

// Nearest centreline sample: t along the sheet, side across it in px.
export function locate(sheet, x, y) {
  let best = null, bestD = Infinity;
  for (const p of sheet.pts) {
    const dx = x - p.x, dy = y - p.y, d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = p; }
  }
  const dx = x - best.x, dy = y - best.y;
  return {
    t: best.t, side: dx * best.nx + dy * best.ny,
    dist: Math.sqrt(bestD), cx: best.x, cy: best.y,
    tx: best.tx, ty: best.ty, nx: best.nx, ny: best.ny,
  };
}

export function markPoint(sheet, mark) {
  const c = pointAt(sheet, mark.t * BUTTON_T);
  return { x: c.x + c.nx * mark.side * HALF_W, y: c.y + c.ny * mark.side * HALF_W };
}

let nextId = 1;
export function makeStone(team, x, y) {
  return {
    id: nextId++, team, x, y, vx: 0, vy: 0, curl: 0,
    moving: false, out: false, bankHits: 0, spin: 0, trail: [],
  };
}

export function deliveryVelocity(sheet, aimDeg, weight) {
  const hack = sheet.hack;
  const base = Math.atan2(hack.ty, hack.tx);
  const ang = base + (aimDeg * Math.PI) / 180;
  const speed = 135 + weight * 3.3; // weight 0..100 -> 135..465 px/s
  return { x: hack.x, y: hack.y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, speed };
}

// One physics step for every stone. sweep is 0..1 brush pressure on
// the delivered stone: it halves friction and straightens the curl,
// which is how a swept line visibly bends back toward the broom.
export function stepWorld(sheet, stones, dt, sweep, events) {
  const rink = sheet.rink;
  for (const s of stones) {
    if (s.out) continue;
    const speed = Math.hypot(s.vx, s.vy);
    if (speed < 3.5) { s.vx = 0; s.vy = 0; s.moving = false; continue; }
    s.moving = true;
    const isDelivered = s.delivered === true;
    const brush = isDelivered ? sweep : 0;
    // Curl: lateral acceleration across the velocity, fading as the
    // stone slows, straightened hard by sweeping.
    if (s.curl !== 0) {
      const lat = s.curl * speed * 0.15 * rink.pebble * (1 - 0.72 * brush);
      s.vx += (-s.vy / speed) * lat * dt;
      s.vy += (s.vx / speed) * lat * dt;
      s.spin += s.curl * dt * 2.2;
    }
    // Friction on pebbled ice; sweeping melts a lane under the stone.
    const decel = 50 * rink.ice * (1 - 0.52 * brush);
    const ns = Math.max(0, speed - decel * dt);
    s.vx *= ns / speed; s.vy *= ns / speed;
    s.x += s.vx * dt; s.y += s.vy * dt;
    if (isDelivered && brush > 0.05) {
      s.trail.push({ x: s.x, y: s.y, a: brush });
      if (s.trail.length > 220) s.trail.shift();
    }
    // The boards: a stone that runs straight on a bent sheet meets
    // timber and banks back into play.
    const loc = locate(sheet, s.x, s.y);
    const limit = HALF_W - STONE_R;
    if (Math.abs(loc.side) > limit) {
      const sign = Math.sign(loc.side);
      s.x = loc.cx + loc.nx * sign * limit;
      s.y = loc.cy + loc.ny * sign * limit;
      const vn = s.vx * loc.nx + s.vy * loc.ny;
      const vt = s.vx * loc.tx + s.vy * loc.ty;
      if (vn * sign > 0) {
        const impact = Math.abs(vn);
        const rn = -vn * 0.55, rt = vt * 0.94;
        s.vx = loc.nx * rn + loc.tx * rt;
        s.vy = loc.ny * rn + loc.ty * rt;
        if (impact > 42) {
          s.bankHits++;
          if (events) events.push({ type: "bank", stone: s, impact });
        }
      }
    }
    if (loc.t > 0.995 && Math.hypot(s.x - sheet.button.x, s.y - sheet.button.y) > HOUSE_R + 46) {
      s.out = true; s.moving = false;
      if (events) events.push({ type: "through", stone: s });
    }
  }
  // Stone-on-stone: equal granite, near-elastic, with a clack.
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i], b = stones[j];
      if (a.out || b.out) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy), min = STONE_R * 2;
      if (d === 0 || d >= min) continue;
      const nx = dx / d, ny = dy / d, overlap = (min - d) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rvn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rvn < 0) {
        const impulse = (-(1 + 0.92) * rvn) / 2;
        a.vx -= impulse * nx; a.vy -= impulse * ny;
        b.vx += impulse * nx; b.vy += impulse * ny;
        a.curl *= 0.25; b.curl = 0;
        if (events && Math.abs(rvn) > 26) {
          events.push({ type: "clack", stone: b, impact: Math.abs(rvn) });
        }
      }
    }
  }
}

export function anyMoving(stones) {
  return stones.some((s) => !s.out && Math.hypot(s.vx, s.vy) >= 3.5);
}

export function cloneStones(stones) {
  return stones.map((s) => ({ ...s, trail: [], delivered: false }));
}

// Simulate a whole delivery on cloned stones. The skip AI plans with
// this, the aim preview draws with it, and the tests grade with it:
// one physics, three readers.
export function simulateDelivery(sheet, stones, delivery, sweepPlan) {
  const world = cloneStones(stones.filter((s) => !s.out));
  const v = deliveryVelocity(sheet, delivery.aimDeg, delivery.weight);
  const stone = makeStone(delivery.team, v.x, v.y);
  stone.vx = v.vx; stone.vy = v.vy; stone.curl = delivery.curl;
  stone.delivered = true; stone.moving = true;
  world.push(stone);
  const events = [], path = [{ x: stone.x, y: stone.y }];
  const dt = 1 / 90;
  for (let step = 0; step < 90 * 14 && anyMoving(world); step++) {
    const sweep = sweepPlan ? sweepPlan(step * dt, stone) : 0;
    stepWorld(sheet, world, dt, sweep, events);
    if (step % 6 === 0) path.push({ x: stone.x, y: stone.y });
  }
  path.push({ x: stone.x, y: stone.y });
  return { stones: world, stone, events, path };
}

export function distToButton(sheet, s) {
  return Math.hypot(s.x - sheet.button.x, s.y - sheet.button.y);
}

export function inHouse(sheet, s) {
  return !s.out && distToButton(sheet, s) <= HOUSE_R + STONE_R * 0.4;
}

// Free-guard zone: between the far hog line and the tee, outside
// the house. Guards there are protected for the first four stones.
export function inFreeGuardZone(sheet, s) {
  if (s.out || inHouse(sheet, s)) return false;
  const loc = locate(sheet, s.x, s.y);
  return loc.t >= FAR_HOG_T && loc.t < BUTTON_T;
}
