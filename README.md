# best-soccer-game

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/ravendummy002/best-soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/ravendummy002/best-soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Stadium Strikers — a complete original soccer game that plays offline in desktop Chrome. A striped pitch with two goals and nets, two 5-a-side teams (Crimson Comets vs Azure Arrows), a ball with real physics, a scoreboard and match clock, a crowd that jumps when a goal goes in, and a match that ends at full time or first to 3 goals. You control the Comet nearest the ball (WASD/arrows to move, SPACE to shoot, X to pass, SHIFT to sprint, click to shoot at the cursor); teammates and opponents are AI with pressing, marking, passing and a diving goalkeeper. Synthesized WebAudio sounds only — no assets, no network.

## Run it

```sh
# Serve game/ with any static server, then open game/index.html:
python3 -m http.server 8080 --directory game
# or: npx serve game
# then open http://localhost:8080 in desktop Chrome.
# No build step, no network request: every file the game loads is under game/.
```

## Play

- Move: WASD or arrow keys · Shoot: SPACE (or click toward the cursor) · Pass: X
- Sprint: hold SHIFT (drains stamina, shown in the bottom bar) · Pause: P · Restart: R
- Match: 2 minutes, first to 3 goals ends it early; goals trigger a celebration, then kickoff resumes.

## Layout

- `game/index.html` — page shell, loads the modules below
- `game/src/main.js` — match controller, states, input, game loop
- `game/src/config.js` — pitch, teams, formation, match rules
- `game/src/physics.js` — ball and player physics, goal detection
- `game/src/ai.js` — teammate/opponent AI and goalkeeper
- `game/src/render.js` — all drawing: pitch, crowd, players, ball, HUD
- `game/src/audio.js` — synthesized WebAudio sounds (kick, whistle, crowd cheer)
- `main.ts` — hand-in program: copies game/ + screenshots/ to /output and writes dossier.json

---

<sub>Entered on [make.fun](https://make.fun/?ref=r16q3s2q&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
