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
- **F** — Context interaction (priority: **Deliver lantern** → **Mountain Shrine puzzle / Valley Horse Race / Villager dialogue** → **Mount / Dismount horse**)
- **M** — Toggle the full-screen parchment world map (**Esc** closes)
- **P** — Pause or resume
- **R** — Restart and clear the local save (press twice to confirm; progress autosaves to `localStorage`)
- **N** — Mute or unmute procedural sound and music
- **Touch Controls** — On phones and tablets, use the bottom-left virtual joystick to move (push fully to sprint/gallop), drag anywhere else to orbit the camera, and tap the bottom-right buttons to **Jump**, **Interact / Mount**, or open the **Map**

## Valley Activities & Living World

- **Five Festival Lantern Deliveries** — Follow the golden route on your minimap, compass ribbon, and sky beacons from Lantern Village across Stone Bridge, Meadow Farm, Windmill Hill, Mountain Shrine, and Lighthouse Point, then return home for the fireworks finale.
- **Mountain Shrine Lantern Puzzle** — At the Mountain Shrine summit, watch the floating spirit wisp (or inspect the shrine stele with **F**) and light the 4 carved stone braziers in order from shortest to tallest using **F**. Lighting all four awakens a singing chorus and swirling golden shrine spirits (saved automatically; replay the song anytime at the stele).
- **Valley Horse Race** — Mount your horse and ride to the timber Race Arch on the road east of Lantern Village, then press **F** to start a timed 8-gate circuit across Stone Bridge, Meadow Farm, and Windmill Ridge. Live gate progress, distance, direction arrow, and elapsed time appear in the HUD, with your best time saved in `localStorage`.
- **Dynamic 10-Minute Day/Night Cycle** — Live exploration transitions smoothly across **Dusk → Night → Dawn → Day → Dusk** with a live HUD clock and an extended golden-hour dusk (~44% of the cycle). At night, villagers walk home to their cottages, market stalls close and dim, cottage windows and street lanterns glow warmer, and the 40 collectible fireflies shine brighter. Completing all 5 deliveries locks in the celebratory **Festival Night** sky.
- **40 Glowing Fireflies & 5 Hidden Viewpoints** — Gather all 40 fireflies along roads and shores to unlock the Golden Lantern, Radiant Steed, and infinite stamina.

## Run Locally

Requires Node.js 22+:

```bash
node serve.ts
```

Then open [http://localhost:8080](http://localhost:8080) in a modern desktop browser. Deterministic capture presets are available at `?shot=1` through `?shot=10` (fixed lighting for previewing all landmarks, shrine puzzle, horse race, and night village).

## Packaging the Entry

To package `game/`, `screenshots/`, and `dossier.json` into the output directory (defaults to `/output`, overridable with `MAKEFUN_OUTPUT_DIR`):

```bash
node main.ts
```
