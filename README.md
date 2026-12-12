# Tideglass Cartographer

[![Make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![Rank](https://make.fun/badge/best-maze-game-20261212-1200/aurorabelle788/best-maze-game-20261212-1200-v1/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![Reward](https://make.fun/badge/best-maze-game-20261212-1200/aurorabelle788/best-maze-game-20261212-1200-v1/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

An entry for the make.fun bounty [Make the best maze game](https://make.fun/bounty/best-maze-game-20261212-1200).

Chart five flooded glasshouse mazes before the tide takes them. You are the
cartographer in the yellow raincoat: your **MAP fills in as you walk**, chalk
marks your trail, brass **GATES** bar the true route until you detour for
their **KEY**, tideglass gems reward the wrong turns, patrol crabs cost a
heart and five seconds, and every run is **timed and counted** — TIME, STEPS,
gems, keys, hearts and score are always on screen. Reach the golden **EXIT**
before the tide timer empties.

## How to play

- **WASD / Arrow keys** — walk (smooth movement, wall sliding)
- **Click a corridor** — the cartographer pathfinds there along the chalk route
- **Shift / Space** — dash (watch the ⚡ DASH stamina meter)
- **F** — fire a flare: charts the map around you and arrows toward the EXIT
- **P / Esc** pause · **R** restart level · **M** mute · **H** help

Five glasshouses grow in size and danger — The Fern Nave, Coral Cloister,
The Amber Orangery, Violet Baptistry and The Drowned Dome — each with its own
palette, more gates, more gems and faster crabs. Seeded procedural mazes with
braided loops, so every run asks real route choices. Best times are kept in
`localStorage`. All art and sound are procedural (canvas + WebAudio); the game
loads no network resources and needs no build step.

## Run it

Serve the `game/` folder with any static server and open `index.html`:

```sh
node serve.ts        # then open http://localhost:8137/
# or: python3 -m http.server -d game 8137
```

Screenshot scenes used for `screenshots/` are staged with `?shot=cover`,
`?shot=title`, `?shot=deep` and `?shot=win` (see `shots.json`); each one
really simulates play before the frame is taken.

## Layout

- `game/index.html` — page shell
- `game/src/maze-generator.js` — seeded RNG, maze carving, BFS pathfinding
- `game/src/world.js` — the five levels, gates/keys/gems/crab placement
- `game/src/render-maze.js` — glasshouse, cartographer, crabs, EXIT portal
- `game/src/render-hud.js` — TIME/STEPS HUD, MAP panel, tide bar, overlays
- `game/src/input.js` — keyboard and mouse intents
- `game/src/audio.js` — synthesized WebAudio sound effects
- `game/src/shots.js` — deterministic screenshot staging
- `game/src/main.js` — game loop and rules
- `main.ts` — copies `game/` + `screenshots/` to the output and writes the dossier

MIT licensed — see `LICENSE`.
