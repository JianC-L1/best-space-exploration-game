# best-space-exploration-game-20261204-1200

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/JianC-L1/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/JianC-L1/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**Starfall Salvage** — a deep-space prospecting game. You pilot the salvage skiff *Kestrel* through the Kestrel Reach, survey planets and asteroid sites, and bank 500 credits of salvage at Haven Ring before the six-minute shift ends. Fuel is precious: thrust burns it, volatiles refill it, and the depot is the only safe harbour. Scan to find what is near, survey slowly to collect, and watch the rocks — they dent the hull.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Play with keyboard and mouse: **W / ↑** thrust, **A D / ← →** steer, **S / ↓** brake, **Space** scan, **E** survey (hold, slow), **Click** a planet to set a course, **P** pause, **R** restart. The game is plain static files under `game/` — no build step, no network requests, all art drawn in code.

The entry program hands the game in:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

It copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the kit's vendored library.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
