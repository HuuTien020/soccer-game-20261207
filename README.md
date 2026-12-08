# soccer-game-20261207

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/HuuTien020/soccer-game-20261207/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/HuuTien020/soccer-game-20261207/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Harbour Cup 5s** — a complete original five-a-side soccer game. Cobalt Bay (cobalt blue) take on Turmeric Town (turmeric yellow) in two short halves: pass to a teammate's run with a lead pass, press the carrier until the ball pops loose, sprint on the break and watch your stamina, and shoot low or lobbed over the keeper. The crowd waves its flags and erupts on every goal; the match always ends, with a full-time result and a play-again button.

## Run it

```sh
python3 -m http.server --directory game 8080
```

Then open http://localhost:8080 in a desktop browser. No build step, no network: every file the game loads lives under `game/`. Move with `WASD`, aim with the mouse, hold left-click to charge a pass, right-click or `Space` to shoot (hold `Shift` for a lob), `Shift` to sprint, `Q` to switch player, `E` to tackle, `R` to play again after full time.

## Layout

- `main.ts` — the entry program: copies `game/` and `screenshots/` to the output directory and writes `dossier.json`.
- `game/index.html` — the page shell (canvas + module script, nothing else).
- `game/src/config.js` — constants: pitch, teams, timing, speeds, stamina, pressing.
- `game/src/random.js` — the seeded random stream (deterministic shots).
- `game/src/match-clock.js` — the match clock: 3 real minutes play as 90 match minutes.
- `game/src/stamina.js` — sprint drain, recovery, tired effects, stamina bars.
- `game/src/ball-physics.js` — rolling friction, curved passes, lob height, walls, goals.
- `game/src/pressing.js` — pressing pressure, steals, tackles, loose balls.
- `game/src/passing.js` — lead-pass targeting (`computeLeadPassTarget`), trapping, first touch.
- `game/src/shooting.js` — shot targets, lobs, keeper dives and saves.
- `game/src/team-ai.js` — formation anchors, teammate runs, opponent press and play, keepers.
- `game/src/player-controller.js` — the human's player: WASD, sprint, switching, tackles.
- `game/src/input.js` — keyboard + mouse, charged pass/shot, right-click never opens a menu.
- `game/src/crowd.js` — the stands: supporters who bounce, wave flags, erupt on goals.
- `game/src/audio-synth.js` — synthesized sounds only (whistle, kick, crowd, cheer), no audio files.
- `game/src/scoreboard-hud.js` — the big scoreboard, clock, banners, full-time screen.
- `game/src/pitch-renderer.js` — every pixel: pitch, goals and nets, players, ball, trails.
- `game/src/world.js` — the match: pure logic, no DOM — kickoff, goals, half-time, full time.
- `game/src/shots.js` — screenshot mode (`?shot=1..4`) for the game's own captures.
- `screenshots/` — 4 real renders of the game, the first one the cover.
- `vendor/makefun-game.ts` — make.fun's dossier library, copied unchanged from the kit.
- `shots.json` — the screenshot list and the query that renders each one.

## Screenshots

1. `1-cover.jpg` — a lead pass in flight: pitch, both goals, both teams, ball, scoreboard, clock.
2. `2-fulltime.jpg` — full time: final score 2–0, Cobalt Bay take the Harbour Cup, PLAY AGAIN button.
3. `3-lob.jpg` — a lobbed shot at height, ball shadow on the ground, keeper diving.
4. `4-goal.jpg` — the goal moment: net rippling, crowd celebrating, GOAL! banner.

---

<sub>Entered on [make.fun](https://make.fun/?ref=huu-tien-nguyen&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
