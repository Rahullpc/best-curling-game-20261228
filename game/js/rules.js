// CROOKED ICE — rules.js
// Match law on the bent sheet: ends, hammer, free-guard zone, hog
// line, scoring, called shots, and the rival skip, who plans by
// simulating candidate deliveries in the same physics the player
// throws into — the line count on screen is the count simulated.

import {
  simulateDelivery, distToButton, inHouse, inFreeGuardZone,
  locate, FAR_HOG_T, BUTTON_T, HOUSE_R, STONE_R,
} from "./physics.js";

export const STONES_PER_END = 8; // per team, 16 stones an end

export function createMatch(mode, rink, skip) {
  return {
    mode, rink, skip,
    endsTotal: mode.ends || 8,
    end: 1,
    hammer: 0, // team index holding last stone; 0 = you, 1 = rival
    scores: [0, 0],
    endScores: [], // {you, rival} per finished end
    thrown: [0, 0],
    stones: [],
    marksMade: [0, 0],
    callsMade: [0, 0],
    finished: false,
    extraEnd: false,
  };
}

export function teamToThrow(match) {
  // The hammer team throws last, so the other team opens the end.
  const thrownTotal = match.thrown[0] + match.thrown[1];
  const opener = 1 - match.hammer;
  return thrownTotal % 2 === 0 ? opener : match.hammer;
}

export function endComplete(match) {
  return match.thrown[0] >= STONES_PER_END && match.thrown[1] >= STONES_PER_END;
}

// Score the house: only the team closest to the button counts, one
// point per stone closer than the opponent's best.
export function scoreHouse(sheet, stones) {
  const live = stones.filter((s) => inHouse(sheet, s))
    .map((s) => ({ team: s.team, d: distToButton(sheet, s) }))
    .sort((a, b) => a.d - b.d);
  if (!live.length) return { team: -1, points: 0, counting: [] };
  const winner = live[0].team;
  const oppBest = live.find((s) => s.team !== winner);
  const counting = live.filter(
    (s) => s.team === winner && (!oppBest || s.d < oppBest.d));
  return { team: winner, points: counting.length, counting };
}

export function settleEnd(match, sheet) {
  const result = scoreHouse(sheet, match.stones);
  const row = { you: 0, rival: 0 };
  if (result.team === 0) row.you = result.points;
  if (result.team === 1) row.rival = result.points;
  match.endScores.push(row);
  match.scores[0] += row.you;
  match.scores[1] += row.rival;
  const stole = result.team >= 0 && result.team !== match.hammer;
  // Hammer passes to the team that did not score; a blank end keeps it.
  if (result.team >= 0) match.hammer = 1 - result.team;
  match.end++;
  match.thrown = [0, 0];
  match.stones = [];
  if (match.end > match.endsTotal) {
    if (match.scores[0] === match.scores[1]) {
      match.endsTotal++; // extra end, hammer as it lies
      match.extraEnd = true;
    } else {
      match.finished = true;
    }
  }
  return { ...result, stole, blank: result.team < 0 };
}

// After a delivery rests: hog-line removal and free-guard protection.
// before = stone snapshots {id, team, x, y, inFGZ} taken pre-delivery.
export function applyRestRules(sheet, stones, delivered, before, thrownTotal) {
  const notes = [];
  const loc = locate(sheet, delivered.x, delivered.y);
  if (!delivered.out && loc.t < FAR_HOG_T && !inHouse(sheet, delivered)) {
    delivered.out = true;
    notes.push("hogged");
    return notes;
  }
  if (thrownTotal < 4) {
    for (const snap of before) {
      if (!snap.inFGZ || snap.team === delivered.team) continue;
      const now = stones.find((s) => s.id === snap.id);
      if (now && (now.out || Math.hypot(now.x - snap.x, now.y - snap.y) > STONE_R * 2)) {
        // Protected guard restored, delivered stone removed.
        now.out = false; now.x = snap.x; now.y = snap.y; now.vx = 0; now.vy = 0;
        delivered.out = true;
        notes.push("freeGuard");
      }
    }
  }
  return notes;
}

export function snapshotStones(sheet, stones) {
  return stones.filter((s) => !s.out).map((s) => ({
    id: s.id, team: s.team, x: s.x, y: s.y, inFGZ: inFreeGuardZone(sheet, s),
  }));
}

// Was the called shot made? Judged on the rested sheet.
export function calledShotMade(sheet, callId, delivered, before, stones) {
  if (delivered.out) return callId === "peel" &&
    before.some((b) => b.team !== delivered.team && b.inFGZ &&
      !stones.find((s) => s.id === b.id && !s.out));
  const d = distToButton(sheet, delivered);
  switch (callId) {
    case "draw": return inHouse(sheet, delivered);
    case "guard": return inFreeGuardZone(sheet, delivered);
    case "takeout": return before.some((b) => b.team !== delivered.team &&
      inHouse(sheet, { ...b, out: false }) &&
      !stones.find((s) => s.id === b.id && !s.out && inHouse(sheet, s)));
    case "freeze": return stones.some((s) => s.id !== delivered.id && !s.out &&
      s.team !== delivered.team &&
      Math.hypot(s.x - delivered.x, s.y - delivered.y) <= STONE_R * 2 + 7);
    case "peel": return before.some((b) => b.team !== delivered.team && b.inFGZ &&
      !stones.find((s) => s.id === b.id && !s.out && inFreeGuardZone(sheet, s)));
    case "bank": return delivered.bankHits > 0 && inHouse(sheet, delivered);
    default: return false;
  }
}

// How good is a rested sheet for `team`? Counting stones dominate,
// then closeness, then guards standing in front of the house.
export function evaluateSheet(sheet, stones, team) {
  const score = scoreHouse(sheet, stones);
  let value = 0;
  if (score.team === team) value += 100 + score.points * 46;
  if (score.team === 1 - team) value -= 100 + score.points * 46;
  for (const s of stones) {
    if (s.out) continue;
    const d = distToButton(sheet, s);
    const sign = s.team === team ? 1 : -1;
    if (d <= HOUSE_R + STONE_R) value += sign * (34 - d * 0.32);
    else if (inFreeGuardZone(sheet, s)) value += sign * 7;
  }
  return value;
}

function callBonus(sheet, callId, sim, before, team) {
  const delivered = sim.stone;
  let bonus = 0;
  if (calledShotMade(sheet, callId, delivered, before, sim.stones)) bonus += 26;
  if (callId === "bank" && delivered.bankHits > 0) bonus += 9;
  if (delivered.out) bonus -= 18;
  return bonus;
}

// The rival skip reads the crook: simulate a grid of aim, weight and
// turn, keep the best line for the call, then play it with the
// skip's own error. Returns the delivery and lines actually read.
export function planSkipShot(sheet, stones, team, skip, rng, aggression) {
  const before = snapshotStones(sheet, stones);
  const oppInHouse = stones.some((s) => !s.out && s.team !== team && inHouse(sheet, s));
  const oppGuard = stones.some((s) => !s.out && s.team !== team && inFreeGuardZone(sheet, s));
  const roll = rng();
  let callId = "draw";
  if (oppInHouse && roll < 0.45 + aggression * 0.4) callId = "takeout";
  else if (oppGuard && roll < 0.3 + aggression * 0.3) callId = "peel";
  else if (!oppInHouse && roll < 0.24) callId = "guard";
  else if (roll > 0.93) callId = "bank";

  const aims = [];
  for (let a = -13; a <= 13; a += 2.6) aims.push(a);
  const weights = [26, 34, 42, 50, 58, 68, 80, 92];
  let best = null, lines = 0;
  for (const curl of [1, -1]) {
    for (const aimDeg of aims) {
      for (const weight of weights) {
        const sim = simulateDelivery(sheet, stones, { team, aimDeg, weight, curl });
        lines++;
        const value = evaluateSheet(sheet, sim.stones, team) +
          callBonus(sheet, callId, sim, before, team);
        if (!best || value > best.value) {
          best = { value, aimDeg, weight, curl };
        }
      }
    }
  }
  // Refine around the best line once, finer.
  for (const da of [-1.3, 0, 1.3]) {
    for (const dw of [-4, 0, 4]) {
      const aimDeg = best.aimDeg + da, weight = best.weight + dw;
      const sim = simulateDelivery(sheet, stones,
        { team, aimDeg, weight, curl: best.curl });
      lines++;
      const value = evaluateSheet(sheet, sim.stones, team) +
        callBonus(sheet, callId, sim, before, team);
      if (value > best.value) best = { value, aimDeg, weight, curl: best.curl };
    }
  }
  const err = skip ? skip.skill : 0.4;
  return {
    callId,
    aimDeg: best.aimDeg + (rng() * 2 - 1) * err * 3.2,
    weight: Math.max(8, Math.min(100, best.weight + (rng() * 2 - 1) * err * 9)),
    curl: best.curl,
    linesRead: lines,
  };
}

export { BUTTON_T };
