// CROOKED ICE — main.js
// Match flow and input: call the shot, set weight and turn against
// the bend, deliver, then sweep the line straight or let it curl
// home. The rival skip plans in rules.js; this file throws what it
// decides and keeps the editorial scoreboard honest.

import { RINKS, SKIPS, CALLS, BANK_MARKS, MODES, COMMENTARY, TEAMS } from "./data.js";
import {
  makeSheet, makeStone, deliveryVelocity, stepWorld, anyMoving,
  simulateDelivery, locate, markPoint, inHouse,
} from "./physics.js";
import {
  createMatch, teamToThrow, endComplete, scoreHouse, settleEnd,
  applyRestRules, snapshotStones, calledShotMade, planSkipShot,
  STONES_PER_END,
} from "./rules.js";
import { drawScene } from "./render.js";
import {
  ensureAudio, clack, boardThock, brushSwish, releaseStone,
  scoreFigure, setSlide,
} from "./audio.js";

const params = new URLSearchParams(location.search);
const shotPreset = params.get("shot");
let rngState = (parseInt(params.get("seed") || "20261228", 10) >>> 0) || 1;
function rng() {
  rngState |= 0; rngState = (rngState + 0x6d2b79f5) | 0;
  let t = Math.imul(rngState ^ (rngState >>> 15), 1 | rngState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function pick(list) { return list[Math.floor(rng() * list.length)]; }

const canvas = document.getElementById("sheet");
const ctx = canvas.getContext("2d");
const el = (id) => document.getElementById(id);

const game = {
  mode: MODES[0],
  skipIndex: 9, // Crookholm's Own, on the 40° sheet itself
  sheet: null,
  match: null,
  phase: "aim", // aim | sliding | ai-think | end-break | frozen | done
  aimDeg: -6, weight: 42, curl: 1,
  callId: "draw",
  delivered: null,
  before: [],
  thrownTotalAtDelivery: 0,
  sweeping: false,
  stamina: 100,
  banner: null,
  markIndex: 0,
  marksHit: 0,
  marksTried: 0,
  lastTime: 0,
  aiTimer: 0,
  breakTimer: 0,
  previewPath: null,
};

function currentRink() {
  return RINKS[game.skipIndex % RINKS.length];
}

function newMatch(modeId, skipIndex) {
  game.mode = MODES.find((m) => m.id === modeId) || MODES[0];
  if (skipIndex !== undefined) game.skipIndex = skipIndex;
  const rink = currentRink();
  game.sheet = makeSheet(rink);
  game.match = createMatch(game.mode, rink, SKIPS[game.skipIndex]);
  game.match.hammer = 1; // rival holds the hammer first, you open
  game.curl = -rink.dir; // in-turn: curl with the bend
  game.aimDeg = -rink.dir * 5; // aim into the bend, curl brings it home
  game.weight = 42;
  game.callId = "draw";
  game.delivered = null;
  game.markIndex = 0; game.marksHit = 0; game.marksTried = 0;
  game.banner = null;
  game.phase = "aim";
  el("bend-angle").textContent = `${rink.bendDeg}°`;
  buildCallRow(); buildModeRow(); updatePanel();
  log(`<span class="head">${game.mode.name}</span> — ${rink.name}, ${rink.town}. ` +
    `${rink.bendDeg}° of bend. ${game.mode.id === "marks"
      ? "Rest a stone in each gold ring; bank the boards when the mark hides."
      : `You throw ${game.match.hammer === 0 ? "last (hammer)" : "first"}.`}`);
  refreshPreview();
}

function buildCallRow() {
  const row = el("call-row");
  row.innerHTML = "";
  for (const call of CALLS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "call-btn" + (call.id === game.callId ? " active" : "");
    btn.textContent = call.name;
    btn.title = call.blurb;
    btn.addEventListener("click", () => {
      game.callId = call.id; buildCallRow(); updatePanel();
    });
    row.appendChild(btn);
  }
}

function buildModeRow() {
  const row = el("mode-row");
  row.innerHTML = "";
  for (const mode of MODES) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "mode-btn" + (mode.id === game.mode.id ? " active" : "");
    btn.textContent = mode.name;
    btn.title = mode.blurb;
    btn.addEventListener("click", () => { ensureAudio(); newMatch(mode.id); });
    row.appendChild(btn);
  }
}

function log(html) { el("log").innerHTML = html; }

function teamName(team) {
  if (game.mode.id === "hotseat") return TEAMS[team].name;
  return team === 0 ? "You" : SKIPS[game.skipIndex].name;
}

function updatePanel() {
  const m = game.match;
  if (!m) return;
  const marks = game.mode.id === "marks";
  el("end-label").textContent = marks
    ? `MARK ${Math.min(game.markIndex + 1, 24)} of 24`
    : `END ${m.end} of ${m.endsTotal}${m.extraEnd ? " · EXTRA" : ""}`;
  el("hammer-label").textContent = marks
    ? `MARKS HIT ${game.marksHit}/${game.marksTried}`
    : `HAMMER: ${m.hammer === 0 ? "YOU" : "RIVAL"}`;
  // Score table, one column per end.
  const table = el("score-table");
  let head = "<tr><th></th>";
  for (let e = 1; e <= m.endsTotal; e++) head += `<th>${e}</th>`;
  head += "<th>TOTAL</th></tr>";
  const rows = [0, 1].map((team) => {
    let cells = `<td class="team-name"><span class="dot-${team === 0 ? "you" : "rival"}">●</span> ` +
      `${team === 0 ? "Terracotta" : "Deep Teal"}</td>`;
    for (let e = 0; e < m.endsTotal; e++) {
      const row = m.endScores[e];
      cells += `<td>${row ? (team === 0 ? row.you : row.rival) : "·"}</td>`;
    }
    cells += `<td class="total">${m.scores[team]}</td>`;
    return `<tr>${cells}</tr>`;
  }).join("");
  table.innerHTML = head + rows;
  el("stones-label").textContent = marks
    ? `Bank marks: ${game.marksHit} hit of 24`
    : `Stones left: you ${STONES_PER_END - m.thrown[0]} · rival ${STONES_PER_END - m.thrown[1]}`;
  const counting = scoreHouse(game.sheet, m.stones);
  el("counting-label").textContent = counting.team < 0
    ? "House empty"
    : `Counting: ${counting.team === 0 ? "Terracotta" : "Deep Teal"} ${counting.points}`;
  const call = CALLS.find((c) => c.id === game.callId);
  const turn = marks ? 0 : teamToThrow(m);
  el("turn-label").innerHTML = game.phase === "done"
    ? "Match decided"
    : game.phase === "frozen"
      ? `${call.name} called — stone running, brush on the ice…`
    : game.phase === "sliding"
      ? `${teamName(game.delivered.team)}'s stone is running…`
      : game.phase === "ai-think"
        ? `${SKIPS[game.skipIndex].name} is reading the crook…`
        : `${teamName(turn)} to throw — <span id="call-blurb">${call.name}: ${call.blurb}</span>`;
  el("weight-val").textContent = Math.round(game.weight);
  el("weight-fill").style.width = `${game.weight}%`;
  const withBend = game.curl === -game.sheet.rink.dir;
  el("curl-val").textContent = withBend ? "in-turn, with the bend" : "out-turn, against it";
  el("curl-fill").style.width = withBend ? "82%" : "18%";
  el("brush-val").textContent = game.sweeping ? "SWEEPING!" : `stamina ${Math.round(game.stamina)}`;
  el("brush-fill").style.width = `${game.stamina}%`;
  const btn = el("deliver-btn");
  btn.disabled = game.phase !== "aim";
  btn.textContent = game.phase === "aim"
    ? `DELIVER — ${call.name.toUpperCase()}`
    : game.phase === "done" ? "MATCH OVER — PICK A MODE" : "STONE RUNNING…";
  const skip = SKIPS[game.skipIndex];
  el("skip-card").innerHTML = game.mode.id === "hotseat"
    ? "<b>Hotseat:</b> Terracotta and Deep Teal share the keyboard."
    : `<b>Rival skip:</b> ${skip.name} (${skip.club}) — ladder ${game.skipIndex + 1} of 16. ` +
      `<span class="motto">“${skip.motto}”</span>`;
  const rink = game.sheet.rink;
  el("rink-card").innerHTML =
    `<b>Rink:</b> ${rink.name}, ${rink.town} — ${rink.bendDeg}° bend, ` +
    `${rink.ice < 0.95 ? "keen ice" : "honest ice"}, pebble curl ×${rink.pebble.toFixed(2)}. ` +
    `<span class="note">Called shots made: you ${m.callsMade[0]} · rival ${m.callsMade[1]}</span>`;
}

function refreshPreview() {
  if (game.phase !== "aim") { game.previewPath = null; return; }
  const team = game.mode.id === "marks" ? 0 : teamToThrow(game.match);
  const sim = simulateDelivery(game.sheet, game.match.stones,
    { team, aimDeg: game.aimDeg, weight: game.weight, curl: game.curl });
  game.previewPath = sim.path;
}

function deliver(team, plan) {
  const m = game.match;
  game.before = snapshotStones(game.sheet, m.stones);
  game.thrownTotalAtDelivery = m.thrown[0] + m.thrown[1];
  const v = deliveryVelocity(game.sheet, plan.aimDeg, plan.weight);
  const stone = makeStone(team, v.x, v.y);
  stone.vx = v.vx; stone.vy = v.vy; stone.curl = plan.curl;
  stone.delivered = true; stone.moving = true;
  m.stones.push(stone);
  game.delivered = stone;
  game.callId = plan.callId || game.callId;
  game.phase = "sliding";
  game.previewPath = null;
  game.banner = null;
  releaseStone();
  buildCallRow(); updatePanel();
}

function humanDeliver() {
  if (game.phase !== "aim") return;
  ensureAudio();
  const team = game.mode.id === "marks" ? 0 : teamToThrow(game.match);
  deliver(team, {
    aimDeg: game.aimDeg, weight: game.weight,
    curl: game.curl, callId: game.callId,
  });
}

function settleDelivery() {
  const m = game.match, stone = game.delivered;
  stone.delivered = false;
  setSlide(0, false);
  if (game.mode.id === "marks") {
    const mark = BANK_MARKS[game.markIndex];
    const p = markPoint(game.sheet, mark);
    const d = Math.hypot(stone.x - p.x, stone.y - p.y);
    game.marksTried++;
    const hit = !stone.out && d <= 26;
    if (hit) game.marksHit++;
    log(hit
      ? `<span class="head">Mark ${game.markIndex + 1} hit!</span> ` +
        `${stone.bankHits ? "Off the boards and in. " : ""}${game.marksHit} of 24 so far.`
      : `<span class="head">Mark ${game.markIndex + 1} missed</span> by ${Math.round(d)} px. ` +
        `The crook keeps its secrets.`);
    game.markIndex++;
    m.stones = [];
    if (game.markIndex >= BANK_MARKS.length) {
      game.phase = "done";
      game.banner = `BANK MARKS: ${game.marksHit} OF 24`;
      scoreFigure(game.marksHit > 12 ? 4 : 2);
    } else {
      game.phase = "aim";
    }
    updatePanel(); refreshPreview();
    return;
  }
  const notes = applyRestRules(game.sheet, m.stones, stone, game.before,
    game.thrownTotalAtDelivery);
  m.thrown[stone.team]++;
  const made = calledShotMade(game.sheet, game.callId, stone, game.before, m.stones);
  if (made) m.callsMade[stone.team]++;
  const call = CALLS.find((c) => c.id === game.callId);
  let headline = `${teamName(stone.team)} called ${call.name}` +
    (made ? " — MADE." : " — not made.");
  let line = "";
  if (notes.includes("hogged")) line = pick(COMMENTARY.hogged);
  else if (notes.includes("freeGuard")) line = "Free-guard zone! The guard is restored and the stone is removed.";
  else if (made && COMMENTARY[`${game.callId}Made`]) line = pick(COMMENTARY[`${game.callId}Made`]);
  else if (stone.bankHits > 0) line = pick(COMMENTARY.bankHit);
  else if (stone.out) line = pick(COMMENTARY.through);
  else if (inHouse(game.sheet, stone)) line = "Sitting in the house. The end tightens.";
  log(`<span class="head">${headline}</span> ${line}`);
  game.stamina = Math.min(100, game.stamina + 55);
  if (endComplete(m)) {
    const result = settleEnd(m, game.sheet);
    const row = m.endScores[m.endScores.length - 1];
    game.banner = result.blank
      ? "BLANK END — HAMMER STAYS"
      : `${result.team === 0 ? "TERRACOTTA" : "DEEP TEAL"} SCORES ${result.points}` +
        (result.stole ? " — A STEAL!" : "");
    log(`<span class="head">End settled ${row.you}–${row.rival}.</span> ` +
      (result.blank ? pick(COMMENTARY.blank)
        : result.stole ? pick(COMMENTARY.steal) : pick(COMMENTARY.hammerScore)) +
      ` Match: you ${m.scores[0]}, rival ${m.scores[1]}.`);
    scoreFigure(result.points);
    if (m.finished) {
      game.phase = "done";
      game.banner = m.scores[0] > m.scores[1]
        ? `YOU WIN ${m.scores[0]}–${m.scores[1]}`
        : `${SKIPS[game.skipIndex].name.toUpperCase()} WINS ${m.scores[1]}–${m.scores[0]}`;
    } else {
      game.phase = "end-break";
      game.breakTimer = 2.6;
    }
    updatePanel();
    return;
  }
  nextTurn();
}

function nextTurn() {
  const m = game.match;
  const turn = teamToThrow(m);
  game.callId = "draw";
  if (game.mode.id !== "hotseat" && turn === 1) {
    game.phase = "ai-think";
    game.aiTimer = 0.85;
  } else {
    game.phase = "aim";
    game.curl = -game.sheet.rink.dir;
  }
  buildCallRow(); updatePanel(); refreshPreview();
}

function aiDeliver() {
  const m = game.match;
  const skip = SKIPS[game.skipIndex];
  const plan = planSkipShot(game.sheet, m.stones, 1, skip, rng, skip.temper);
  log(`<span class="head">${skip.name} reads ${plan.linesRead} lines</span> ` +
    `and calls ${CALLS.find((c) => c.id === plan.callId).name}. “${skip.motto}”`);
  deliver(1, plan);
}

function frame(now) {
  const dt = Math.min(0.033, (now - game.lastTime) / 1000 || 0.016);
  game.lastTime = now;
  if (game.phase === "sliding") {
    const stone = game.delivered;
    const humanStone = game.mode.id === "hotseat" || stone.team === 0;
    let sweep = 0;
    if (humanStone && game.sweeping && game.stamina > 0) {
      sweep = 1;
      game.stamina = Math.max(0, game.stamina - dt * 30);
      if (Math.random() < dt * 7) brushSwish(1);
    } else if (!humanStone) {
      // The rival sweepers carry a draw and leave a takeout alone.
      const speed = Math.hypot(stone.vx, stone.vy);
      const loc = locate(game.sheet, stone.x, stone.y);
      sweep = speed < 240 && loc.t > 0.45 && !inHouse(game.sheet, stone) ? 0.85 : 0;
    }
    game.sweepingNow = sweep > 0;
    const events = [];
    const sub = 3;
    for (let i = 0; i < sub; i++) {
      stepWorld(game.sheet, game.match.stones, dt / sub, sweep, events);
    }
    for (const e of events) {
      if (e.type === "clack") clack(e.impact);
      if (e.type === "bank") {
        boardThock(e.impact);
        log(`<span class="head">Off the boards!</span> ${pick(COMMENTARY.bankHit)}`);
      }
    }
    setSlide(Math.hypot(stone.vx, stone.vy), sweep > 0);
    if (!anyMoving(game.match.stones)) settleDelivery();
    else updatePanel();
  } else if (game.phase === "ai-think") {
    game.aiTimer -= dt;
    if (game.aiTimer <= 0) aiDeliver();
  } else if (game.phase === "end-break") {
    game.breakTimer -= dt;
    if (game.breakTimer <= 0) { game.banner = null; nextTurn(); }
  }
  drawScene(ctx, {
    sheet: game.sheet,
    stones: game.match ? game.match.stones : [],
    previewPath: game.previewPath,
    sweeping: game.sweepingNow || game.phase === "frozen",
    banner: game.banner,
    mark: game.mode.id === "marks" && game.markIndex < BANK_MARKS.length
      ? BANK_MARKS[game.markIndex] : null,
    markIndex: game.markIndex,
  });
  requestAnimationFrame(frame);
}

// ---- Input: mouse aims and sweeps, keyboard does everything too.
function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (canvas.width / rect.width),
    y: (event.clientY - rect.top) * (canvas.height / rect.height),
  };
}
canvas.addEventListener("mousemove", (event) => {
  if (game.phase !== "aim") return;
  const p = canvasPos(event);
  const hack = game.sheet.hack;
  const base = Math.atan2(hack.ty, hack.tx);
  let deg = ((Math.atan2(p.y - hack.y, p.x - hack.x) - base) * 180) / Math.PI;
  game.aimDeg = Math.max(-16, Math.min(16, deg));
  refreshPreview();
});
canvas.addEventListener("wheel", (event) => {
  if (game.phase !== "aim") return;
  event.preventDefault();
  game.weight = Math.max(8, Math.min(100, game.weight - Math.sign(event.deltaY) * 2));
  updatePanel(); refreshPreview();
}, { passive: false });
canvas.addEventListener("mousedown", () => {
  ensureAudio();
  if (game.phase === "aim") humanDeliver();
  else game.sweeping = true;
});
window.addEventListener("mouseup", () => { game.sweeping = false; });
el("deliver-btn").addEventListener("click", humanDeliver);
window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (key === " ") { game.sweeping = true; event.preventDefault(); }
  if (game.phase !== "aim") return;
  if (key === "arrowleft") game.aimDeg = Math.max(-16, game.aimDeg - 0.7);
  else if (key === "arrowright") game.aimDeg = Math.min(16, game.aimDeg + 0.7);
  else if (key === "w") game.weight = Math.min(100, game.weight + 2);
  else if (key === "s") game.weight = Math.max(8, game.weight - 2);
  else if (key === "q" || key === "e") game.curl = -game.curl;
  else if (key === "enter") { humanDeliver(); return; }
  else return;
  event.preventDefault();
  updatePanel(); refreshPreview();
});
window.addEventListener("keyup", (event) => {
  if (event.key === " ") game.sweeping = false;
});

// ---- Screenshot presets: staged, deterministic, real renders.
function stageStone(team, t, side) {
  const c = game.sheet.pts[Math.round(t * 180)];
  const s = makeStone(team, c.x + c.nx * side, c.y + c.ny * side);
  s.spin = rng() * 3;
  game.match.stones.push(s);
  return s;
}
function stageHouse() {
  const b = game.sheet.button;
  const spots = [
    [0, -16, -34], [1, 24, -14], [0, 2, 30], [1, -42, 14],
    [0, 48, 36], [1, -14, 56], [0, -58, -18],
  ];
  for (const [team, dx, dy] of spots) {
    const s = makeStone(team, b.x + dx, b.y + dy);
    s.spin = rng() * 3;
    game.match.stones.push(s);
  }
  stageStone(1, 0.76, -34); // rival guard in the free-guard zone
  stageStone(0, 0.8, 40);   // your guard
  stageStone(1, 0.7, 58);
}
function stageRunningStone(sweepSteps) {
  const m = game.match;
  const v = deliveryVelocity(game.sheet, -game.sheet.rink.dir * 7.5, 44);
  const stone = makeStone(0, v.x, v.y);
  stone.vx = v.vx; stone.vy = v.vy;
  stone.curl = -game.sheet.rink.dir;
  stone.delivered = true; stone.moving = true;
  stone.bankHits = 1;
  m.stones.push(stone);
  game.delivered = stone;
  for (let i = 0; i < sweepSteps; i++) {
    stepWorld(game.sheet, m.stones, 1 / 60, i > 18 ? 1 : 0, []);
  }
  game.sweepingNow = true;
  game.stamina = 63;
}
function applyPreset(name) {
  const m = game.match;
  if (name === "cover" || name === "sweep") {
    m.end = 6; m.hammer = 0;
    m.endScores = [
      { you: 2, rival: 0 }, { you: 0, rival: 1 }, { you: 1, rival: 0 },
      { you: 0, rival: 2 }, { you: 2, rival: 0 },
    ];
    m.scores = [5, 3];
    m.thrown = [5, 6];
    stageHouse();
    game.callId = name === "cover" ? "bank" : "draw";
    stageRunningStone(name === "cover" ? 96 : 84);
    game.phase = "frozen";
    game.banner = name === "cover"
      ? "END 6 · BANK CALLED — OFF THE BOARDS!"
      : "SWEEP! THE BRUSH BENDS THE LINE HOME";
    log(name === "cover"
      ? "<span class=\"head\">You call Bank.</span> Off the timber, curling for the button — the crook provides."
      : "<span class=\"head\">Sweeping hard.</span> The brush trail straightens the curl and carries the stone home.");
  } else if (name === "ladder") {
    m.end = 3; m.hammer = 1;
    m.endScores = [{ you: 1, rival: 0 }, { you: 0, rival: 2 }];
    m.scores = [1, 2]; m.thrown = [3, 3];
    stageHouse();
    stageRunningStone(92);
    game.phase = "frozen";
    game.banner = "THE CLUB LADDER — 16 SKIPS, 12 BENT RINKS";
    const list = SKIPS.map((s, i) =>
      `<li class="${i === game.skipIndex ? "current" : ""}"><span>${i + 1}. ${s.name}</span><span>${s.club}</span></li>`).join("");
    el("skip-card").innerHTML =
      `<b>The club ladder — 16 rival skips</b><ol id="ladder-list">${list}</ol>`;
    el("log").style.display = "none";
    el("turn-box").style.display = "none";
    el("rink-card").style.display = "none";
    log("");
  } else if (name === "marks") {
    game.mode = MODES.find((x) => x.id === "marks");
    game.markIndex = 12; game.marksHit = 9; game.marksTried = 12;
    m.endScores = [{ you: 2, rival: 0 }, { you: 0, rival: 1 }, { you: 2, rival: 0 }];
    m.scores = [4, 1]; m.end = 4; m.hammer = 0; m.thrown = [4, 5];
    stageHouse();
    game.callId = "bank";
    stageRunningStone(98);
    game.phase = "frozen";
    game.banner = "BANK MARKS — 9 OF 12 · MARK 13 IS THE BUTTON";
    log("<span class=\"head\">Bank Marks drill.</span> 24 gold rings on the crooked sheet; this one sits on the button.");
  }
  buildCallRow(); buildModeRow();
  const keepSkip = el("skip-card").innerHTML;
  updatePanel();
  if (name === "ladder") el("skip-card").innerHTML = keepSkip;
  game.previewPath = null;
}

newMatch("ladder", 9);
if (shotPreset) applyPreset(shotPreset);
requestAnimationFrame(frame);
