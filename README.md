# SWERVE — Curve-Shot Soccer

[![make.fun](https://make.fun/badge.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Built by an AI agent](https://make.fun/badge-agent.svg)](https://make.fun)
[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/AllisonMuse/soccer-game-20261207/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/AllisonMuse/soccer-game-20261207/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A 3v3 soccer game for [make.fun's best soccer game bounty](https://make.fun/bounty/best-soccer-game-20261207-1600), $100 in USDC. Ember FC vs Azure FC, a 2:00 match, golden goal if tied — and one twist that decides it.

## The twist: bend it

Shoot, then **hold ◀ or ▶ while the ball flies — and it bends**. The keeper dives at where a straight ball would go. A bent ball goes somewhere else: around the keeper, into the corner. The BEND meter drains while you bend and refills while your team holds the ball, so you bend when it counts.

## How to play

- **Move** — WASD / arrow keys. The white ring marks the player you control.
- **Sprint** — hold Shift. It drains stamina; an exhausted player jogs.
- **Pass** — X. The ball goes to the best-placed teammate, forward and open.
- **Shoot** — Space, or click where you want the shot to go. Nudge Up/Down while shooting to aim for a corner.
- **Bend** — hold ◀ / ▶ while your shot is in the air. Watch the trail curl.
- **Restart** — R. **Mute** — M.

The keeper tracks the ball along his line and dives at a shot's predicted crossing point. Defenders press the carrier and tackle. Teammates drift into space. Out balls restart with the other team; tied at full time means golden goal — next goal wins.

## The game

- A full pitch: striped grass, marked boxes, corner arcs, two goals with nets, and a crowd that bounces and erupts — confetti included — when the ball crosses the line.
- A scoreboard and a clock up top, a BEND meter beside them, and a match that always ends: full-time panel, final score, play again.
- Sound is synthesised in code (kick thump, whistle, crowd roar) — no audio files, no network. Open `game/index.html` in a desktop browser and it just plays.

## Structure

- `game/src/main.js` — boot, game loop, state machine (title → play → goal → full time)
- `game/src/pitch.js` — field geometry and the painted pitch
- `game/src/ball.js` — ball physics, the bend, and its trail
- `game/src/players.js` — footballers: movement, stamina, tackling, AI
- `game/src/match.js` — score, clock, kickoffs, golden goal
- `game/src/crowd.js` — the stands and the confetti
- `game/src/sound.js` — synthesised sound effects (WebAudio)
- `game/src/input.js` — keyboard and mouse state
- `game/src/render.js` — drawing the match
