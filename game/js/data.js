// CROOKED ICE — data.js
// The club book: 12 bent rinks, 16 rival skips, 6 shot calls and
// 24 bank marks. Every number in the title lives here as real data
// the rules and physics read, nothing is decoration only.

// A rink is a sheet whose centreline bends. bendDeg is the headline
// angle at the hog line, dir +1 bends up-screen, -1 bends down-screen,
// ice is a friction multiplier (lower = keener ice, stones run on),
// pebble is how hard a stone curls on that sheet.
export const RINKS = [
  { name: "The Apprentice Bend", town: "Milltown", bendDeg: 18, dir: 1, ice: 1.04, pebble: 0.92 },
  { name: "Widow's Elbow", town: "Kirkhope", bendDeg: 22, dir: -1, ice: 1.0, pebble: 1.0 },
  { name: "The Cooper's Crook", town: "Barrelford", bendDeg: 26, dir: 1, ice: 0.98, pebble: 1.05 },
  { name: "Heron Reach", town: "Fenwick", bendDeg: 28, dir: -1, ice: 0.96, pebble: 1.08 },
  { name: "The Miller's Knee", town: "Stonebridge", bendDeg: 30, dir: 1, ice: 1.02, pebble: 0.97 },
  { name: "Tanner's Turn", town: "Hidegate", bendDeg: 32, dir: -1, ice: 0.95, pebble: 1.12 },
  { name: "The Shepherd's Hook", town: "Lambrook", bendDeg: 34, dir: 1, ice: 0.94, pebble: 1.15 },
  { name: "Ferryman's Swing", town: "Ottercross", bendDeg: 36, dir: -1, ice: 0.93, pebble: 1.18 },
  { name: "The Blacksmith's Elbow", town: "Anvilby", bendDeg: 38, dir: 1, ice: 0.92, pebble: 1.2 },
  { name: "CROOKED ICE itself", town: "Crookholm", bendDeg: 40, dir: -1, ice: 0.9, pebble: 1.24 },
  { name: "The Hangman's Bend", town: "Gallowfield", bendDeg: 43, dir: 1, ice: 0.89, pebble: 1.28 },
  { name: "The Last Crook", town: "Worldsend", bendDeg: 46, dir: -1, ice: 0.87, pebble: 1.34 },
];

// 16 rival skips on the club ladder, weakest first. skill is the
// delivery error in degrees/radians the skip plays with; temper is
// how often they call the aggressive take-out or bank shot.
export const SKIPS = [
  { name: "Tam O' the Mill", club: "Milltown", skill: 0.62, temper: 0.25, motto: "Straight is honest." },
  { name: "Effie Cooper", club: "Barrelford", skill: 0.58, temper: 0.3, motto: "Mind the boards, love." },
  { name: "Old Fenwick", club: "Fenwick", skill: 0.55, temper: 0.22, motto: "The fen provides." },
  { name: "Betsy Tanner", club: "Hidegate", skill: 0.52, temper: 0.38, motto: "Hide behind mine." },
  { name: "The Miller", club: "Stonebridge", skill: 0.5, temper: 0.34, motto: "Grind them down." },
  { name: "Shepherd Lamb", club: "Lambrook", skill: 0.47, temper: 0.3, motto: "Gather, gather." },
  { name: "Ferryman Otter", club: "Ottercross", skill: 0.44, temper: 0.42, motto: "Pay the crossing." },
  { name: "Anvilby Smith", club: "Anvilby", skill: 0.42, temper: 0.55, motto: "Strike it true." },
  { name: "Widow Kirkhope", club: "Kirkhope", skill: 0.4, temper: 0.36, motto: "I bury guards." },
  { name: "Crookholm's Own", club: "Crookholm", skill: 0.38, temper: 0.48, motto: "Forty degrees of home." },
  { name: "Gallowfield Gail", club: "Gallowfield", skill: 0.36, temper: 0.6, motto: "Hang the hammer." },
  { name: "Worldsend Wren", club: "Worldsend", skill: 0.34, temper: 0.5, motto: "Last ice, last word." },
  { name: "The Cartographer", club: "Crookholm", skill: 0.32, temper: 0.44, motto: "I drew this bend." },
  { name: "Mother of Boards", club: "Anvilby", skill: 0.3, temper: 0.66, motto: "The boards play for me." },
  { name: "The Quiet Skip", club: "Worldsend", skill: 0.27, temper: 0.52, motto: "…" },
  { name: "Auntie Crooked", club: "Crookholm", skill: 0.24, temper: 0.58, motto: "Curl, child. Curl." },
];

// The 6 shot calls. A call is declared before delivery and judged
// when the stone rests: made calls earn a club mark and commentary.
export const CALLS = [
  { id: "draw", name: "Draw", blurb: "Curl it into the house and sit." },
  { id: "guard", name: "Guard", blurb: "Stop short, in front of the house." },
  { id: "takeout", name: "Takeout", blurb: "Remove their stone from play." },
  { id: "freeze", name: "Freeze", blurb: "Come to rest touching their stone." },
  { id: "peel", name: "Peel", blurb: "Clear the guard and roll out." },
  { id: "bank", name: "Bank", blurb: "Off the boards, then into the house." },
];

// 24 bank marks for the drill: t is along the sheet's centreline
// (0 hack, 1 button), side is across it in half-widths. A mark is
// hit when the delivered stone rests inside its ring.
export const BANK_MARKS = [
  { t: 0.62, side: 0.0 }, { t: 0.7, side: -0.45 }, { t: 0.7, side: 0.45 },
  { t: 0.78, side: 0.0 }, { t: 0.82, side: -0.6 }, { t: 0.82, side: 0.6 },
  { t: 0.86, side: -0.3 }, { t: 0.86, side: 0.3 }, { t: 0.9, side: 0.0 },
  { t: 0.93, side: -0.45 }, { t: 0.93, side: 0.45 }, { t: 0.97, side: 0.0 },
  { t: 1.0, side: 0.0 }, { t: 1.0, side: -0.55 }, { t: 1.0, side: 0.55 },
  { t: 1.03, side: -0.3 }, { t: 1.03, side: 0.3 }, { t: 1.06, side: 0.0 },
  { t: 0.66, side: -0.7 }, { t: 0.66, side: 0.7 }, { t: 0.74, side: -0.75 },
  { t: 0.74, side: 0.75 }, { t: 0.88, side: -0.72 }, { t: 0.88, side: 0.72 },
];

export const TEAMS = [
  { id: "you", name: "Terracotta", short: "YOU", stone: "#c2512f", ring: "#8f3517", handle: "#5d2410" },
  { id: "rival", name: "Deep Teal", short: "RIVAL", stone: "#14655e", ring: "#0b3f3a", handle: "#06231f" },
];

export const COMMENTARY = {
  drawMade: ["Drawn home like it knew the address.", "It curled the whole crook and sat."],
  guardMade: ["A guard with its hat on. Nobody's drawing past that.", "Posted in front of the house, arms folded."],
  takeoutMade: ["Clean removal. The house breathes again.", "Struck and gone — the boards applaud."],
  freezeMade: ["Frozen to it. Try moving that pair.", "Kissing distance. The skip approves."],
  peelMade: ["Peeled and rolled out, textbook.", "Guard gone, shooter gone, ice open."],
  bankMade: ["OFF THE BOARDS AND HOME! The crook provides!", "Banked it! Straight stones fear this sheet."],
  bankHit: ["It kissed the boards and lived.", "Off the timber — still in play!"],
  hogged: ["Hogged. Never crossed the far hog line.", "Too light — the hog line keeps it."],
  through: ["Through the house and out the back.", "Heavy. The back boards collect it."],
  blank: ["A blank end. The hammer stays where it is.", "Nobody scores; the hammer keeps its chair."],
  steal: ["A steal! Points without the hammer.", "Stolen under the hammer's nose."],
  hammerScore: ["The hammer does its work.", "Last stone, last word."],
};

export const MODES = [
  { id: "ladder", name: "Club Ladder", ends: 8, blurb: "8 ends vs a named skip on their bent rink." },
  { id: "quick", name: "Quick Four", ends: 4, blurb: "4 ends, same crooked ice, half the evening." },
  { id: "marks", name: "Bank Marks", ends: 0, blurb: "24 marks. Rest a stone in each ring." },
  { id: "hotseat", name: "Hotseat", ends: 8, blurb: "Two players, one keyboard, one crook." },
];
