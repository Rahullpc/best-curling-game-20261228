# CROOKED ICE — the sheet bends 40° at the hog line, so a straight stone banks off the boards and only curl finds the house · 12 bent rinks, 16 rival skips, 8 ends, 6 shot calls, 24 bank marks

[![make.fun competition](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/Rahullpc/best-curling-game-20261228/rank.svg)](https://make.fun)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/Rahullpc/best-curling-game-20261228/reward.svg)](https://make.fun)

A complete curling game on a sheet that is not straight, built for
[make.fun](https://make.fun) — bounty page:
https://make.fun/bounty/best-curling-game-20261228-2125

Every other rink in the county is a rectangle. Crookholm's froze
crooked, so the club built boards along the bend and learned to play
it: a stone thrown straight meets timber halfway down and banks back
into play, a draw has to curl the whole crook to sit on the button,
and the bank shot — off the boards, then home — is a called shot
with its own name in the club book. Sweeping visibly straightens the
line and carries the stone; leave the brush off and the pebble curls
it around the bend.

## The scale, all of it real in the data and rules

- **12 bent rinks**, 18° to 46° of bend, left and right, each with its
  own ice speed and pebble curl (`game/js/data.js`).
- **16 rival skips** on the club ladder, each with a delivery error,
  a temper for take-outs and bank shots, and a motto.
- **8 ends** (Quick Four plays 4), **16 stones an end**, hammer and
  last stone, blank ends keep the hammer, extra end if tied.
- **6 shot calls** — Draw, Guard, Takeout, Freeze, Peel, Bank —
  declared before delivery and judged when the stone rests.
- **24 bank marks**, a drill of gold rings on the crooked sheet.
- **4 modes**: Club Ladder, Quick Four, Bank Marks, Hotseat.
- Free-guard zone for the first four stones, hog-line removal,
  counting-stone scoring, and a rival skip who plans by simulating
  hundreds of candidate lines in the same physics you throw into
  (the line count on screen is the count simulated).

## Play

Static files, offline, keyboard + mouse, no network requests, no
libraries, procedural WebAudio (granite clack, board thock, brush).

```sh
node serve.ts        # then open http://localhost:8080
```

Mouse aims, wheel sets weight, click delivers, hold to sweep.
Keyboard: ←/→ aim, W/S weight, Q/E turn, Enter delivers, Space sweeps.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22) copies `game/` and `screenshots/` to `/output`
and writes `dossier.json` via `buildDossier` from
`vendor/makefun-game.ts` (kit copy, unchanged). Source is split by
job: `game/js/data.js` (rinks, skips, calls, marks), `physics.js`
(the bent sheet, curl, boards), `rules.js` (ends, hammer, scoring,
the planning skip), `render.js` (the sheet from above), `audio.js`
(procedural sound), `main.js` (input and match flow).

MIT licensed — see `LICENSE`.
