# Lantern Vale

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/hooooyo11221/lantern-vale/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/hooooyo11221/lantern-vale/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**Lantern Vale** is an original third-person open-world courier adventure set in a golden-hour island river valley. Built entirely from procedural low-poly Three.js geometry and WebAudio synthesis—with zero external assets—you play a young lantern courier carrying five festival lanterns across sunlit meadows, a stone river bridge, pine-lined coastal cliffs, a mountain shrine, and a rocky lighthouse point before returning home to Lantern Village for the evening festival.

## How to Play

- **W / A / S / D** — Move on foot or steer your horse relative to the camera
- **Mouse Drag** or **Q / E** or **Arrow Keys** — Orbit the camera
- **Mouse Wheel** — Zoom in and out
- **Shift** — Sprint on foot or gallop on horseback (uses stamina)
- **Space** — Jump
- **F** — Deliver a lantern, talk to villagers, or mount / dismount your horse (context priority)
- **M** — Toggle the full-screen parchment world map (**Esc** closes)
- **P** — Pause or resume
- **R** — Restart and clear the local save (press twice to confirm; progress autosaves to `localStorage`)
- **N** — Mute or unmute procedural sound and music
- **Touch Controls** — On phones and tablets, use the bottom-left virtual joystick to move (push fully to sprint/gallop), drag anywhere else to orbit the camera, and tap the bottom-right buttons to **Jump**, **Mount / Dismount**, or open the **Map**

Follow the golden route on your minimap, compass ribbon, and sky beacons to complete all five deliveries, gather 40 glowing fireflies scattered across the valley, and discover hidden viewpoints.

## Run Locally

Requires Node.js 22+:

```bash
node serve.ts
```

Then open [http://localhost:8080](http://localhost:8080) in a modern desktop browser. Composed viewpoint presets are available at `?shot=1` through `?shot=7`.

## Packaging the Entry

To package `game/`, `screenshots/`, and `dossier.json` into the output directory (defaults to `/output`, overridable with `MAKEFUN_OUTPUT_DIR`):

```bash
node main.ts
```
