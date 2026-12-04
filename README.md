# stellar-voyage

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/zhuhuibin1986-blip/stellar-voyage/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/zhuhuibin1986-blip/stellar-voyage/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**Stellar Voyage** — a deep-space exploration game. Fly a survey ship between five procedurally generated star systems, land your rover on alien worlds, survey ferrite, titanium and crystal, dodge pirates and asteroids, upgrade your ship at stations — and light all five beacons to complete the star chart and come home.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network requests, no libraries — just static files under `game/`.

## How to play

- **Fly**: WASD or arrow keys thrust (fuel burns while you thrust), Shift brakes, Space fires your blaster. Fuel is life — running dry in deep space ends the voyage.
- **Land**: fly close to a planet and press **E** (or click LAND). Drive the rover with WASD over glowing resource nodes to survey them. Avoid the dust storms.
- **Light the beacons**: one planet in each system carries a beacon. Drive the rover to it and press **E**. Light all five, then dock at Home Station in Sol to win.
- **Trade**: dock at a station (**E** near a station planet) to sell cargo, refuel, repair your hull, and buy upgrades — Ion Engine (less fuel burn), Cargo Racks, Deflector Shield, Deep Scanner.
- **Star map**: press **M** to see the galaxy, pick a system and jump. Jumps cost fuel — further systems cost more.
- **Pause**: **P**. **Win**: all 5 beacons lit + docked at Home Station. **Lose**: hull destroyed, or out of fuel in deep space.

## The game

- Five star systems (Sol, Vela Crossing, Kestrel Reach, Umbra Deep, Halo Verge), each with 2–4 orbiting planets, asteroid fields and — in the rough systems — pirate drones that chase and shoot.
- Planets in five flavours (rocky, desert, ice, jungle, volcanic) with different resource yields; richer worlds hide more titanium and crystal.
- A living HUD: fuel and hull bars, credits, cargo by resource, beacon progress, a mission objective line, a ship's log, and a minimap.
- Seeded galaxy (`?seed=N`) so every voyage can be replayed; screenshot scenes staged with `?shot=start|space|surface|map|win`.

## Layout

- `main.ts` — the hand-in program the grader runs (Node 22): copies `game/` + `screenshots/` to the output dir and writes `dossier.json`.
- `game/` — the game itself: `index.html` + `src/` (`config.js`, `random.js`, `galaxy.js`, `world.js`, `render.js`, `input.js`, `shots.js`, `main.js`).
- `screenshots/` — real captures of the game running in a desktop browser.
- `serve.ts` — local dev server only.

---

<sub>Entered on [make.fun](https://make.fun/?ref=89k0z65b&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
