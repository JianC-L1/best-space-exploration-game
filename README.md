# Starfall Salvage

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/JianC-L1/best-space-exploration-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/JianC-L1/best-space-exploration-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

A complete, original space-exploration game built for the
[make.fun](https://make.fun) bounty
[**Make the best space exploration game**](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
(`best-space-exploration-game-20261204-1200`).

## The game

A starfall scattered the asteroid belt with rich ore and dead ships. You fly
a battered salvage tug on a six-minute shift for the Deep Field Salvage Co-op.
**Bank 500 credits at Harbourlight Station before the clock runs out.**

- **Newtonian flight** — thrust and inertia, no drag. Every burn is a
  commitment; brake with `S` or drift into a rock and crack your hull.
- **Mine asteroids** — hold `E` near a rock to fire the mining laser.
  Ferrite pays 3 cr, Aurum 8 cr, Void crystal 20 cr. The rare starfall shards
  far from the station are worth the long burn out.
- **Sell and refuel** — dock slow at Harbourlight Station to sell your hold
  and buy fuel. Fuel burns while you thrust, so every route is a decision.
- **Discoveries** — five derelict wrecks hide salvage worth 35–60 cr each,
  and the sector map rewards going further from home.
- **Win / lose** — bank 500 credits in 6:00 to win; run out of time below
  quota, or lose your hull, and the shift is over.
- **Seeded world** — seed `20261204` always builds the same belt, rocks,
  wrecks and planets, so every run is fair and repeatable.

## Controls

| Key | Action |
| --- | --- |
| `W` / `↑` | Thrust |
| `A` / `D` or `←` / `→` | Steer |
| `S` / `↓` | Brake (retro burn) |
| `E` | Mine / salvage (hold near a rock or wreck) |
| Click | Drop a nav marker on the sector map |
| `P` / `Esc` | Pause |
| `R` | Restart the shift |
| `M` | Mute sound |

The HUD shows banked credits, cargo, fuel, hull and shift time; the sector
minimap (top right) tracks the station, planets, rocks, wrecks and your tug;
the salvage log (bottom left) records everything you find.

## How to run it

The game is static files under `game/` — no build step, no network requests.

```sh
node serve.ts          # serves game/ at http://localhost:8080
```

Open http://localhost:8080 in desktop Chrome and press **Launch Shift**.
Screenshot presets (the live game in a staged state) are available at
`?shot=1` (title), `?shot=2` (mining), `?shot=3` (selling) and `?shot=4`
(derelict discovery).

## Hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
into the output directory and writes `dossier.json` there with `buildDossier`
from `vendor/makefun-game.ts`. Running it twice produces byte-identical
output.

## Layout

```
main.ts                  hand-in program (Node 22, stdlib only)
serve.ts                 dev server for local play and screenshots
shots.json               the 4 screenshots to capture
screenshots/             4 real renders of the game (1280x720 JPEG)
vendor/makefun-game.ts   dossier builder (schema makefun/dossier/v1)
game/
  index.html             page shell, HUD and start menu
  style.css              HUD and menu styling
  src/
    main.js              game loop, camera, rendering, state machine
    rng.js               seeded random numbers (mulberry32, seed 20261204)
    world.js             seeded world: planets, station, belt, wrecks
    ship.js              tug physics, hull, fuel, drawing
    mining.js            laser mining, collisions, salvage, docking
    economy.js           credits, selling, refuelling, win/lose
    hud.js               HUD, minimap, salvage log, toasts, end card
    input.js             keyboard and mouse
    audio.js             synthesized WebAudio sound effects
```

## License

MIT — see [LICENSE](LICENSE). Copyright (c) 2026 jianc-l1.
