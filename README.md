[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/baltikano9/best-open-world-game-20261224-0000/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/baltikano9/best-open-world-game-20261224-0000/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

# Saltwind Atlas: The Lantern Coast

A storybook open world on a single canvas. You are a small courier with a red scarf, set loose on a coast of
about 5200 x 3800 world units: a harbor town, pine forest, meadow and wheat, a river with two bridges, a lake with a
sunken shrine, cliffs and a bell-ringing waterfall, a switchback mountain and a salt flat. Everything is vector-drawn
and every sound is synthesised, with no assets and no network.

The spine of the game is one quest: **light the seven Lanterns of the Coast before the festival**, in whatever order
and by whatever route you choose. Roads are safe and signposted; forest paths, a cliff switchback, a rowboat along the
coast and a rowboat to the shrine islet are faster for those who dare.

## Run it

```
node serve.ts
```

Then open http://localhost:8080 (Node 22, no install, no build). `node main.ts` hands the entry in (copies `game/` and
`screenshots/` and writes `dossier.json`); set `MAKEFUN_OUTPUT_DIR=out` to run it outside the grader.

## How to play

| Key | Action |
| --- | --- |
| WASD / arrows | Walk (swim slowly in shallows; deep water and cliffs block you) |
| Shift | Sprint (uses stamina) |
| E | Ride the teal scooter, row the boat, talk to people; **hold E** at a lantern to light it |
| M or Tab | Open the Atlas map (click or M to close) |
| N | Mute / unmute |
| P or Esc | Pause |
| R | Restart (and Play Again after the finale) |

1. Press Enter on the title screen, then talk to **Keeper Orla** in Saltwind Harbor to begin.
2. The tracker (top-left) shows lanterns lit, the nearest unlit lantern, its distance and a compass arrow. The dotted line
   on the minimap and Atlas is the suggested road route; it is not always the fastest.
3. Hold E at each lantern: a flame blooms, a bell rings and a beacon beam rises into the sky. Lit beams stay visible
   from far away, and the next target glows faintly to pull you on.
4. Off the road, look for 12 glinting **Atlas Pages** and read their lore. Five townsfolk have something to say.
5. The scooter is much faster, especially on roads, but cannot enter deep water or climb cliffs. The rowboat goes anywhere
   there is water, including the Sunken Shrine's islet.
6. Light all seven for the festival finale: fireworks over the harbor, your time, and Play Again (R).

The day moves from morning through golden dusk to a brief starry night; lanterns, windows and the scooter's headlamp glow
after dark, and an occasional rain shower passes through.

## Staged screenshots

`?shot=coast|atlas|ride|festival&seed=7` renders a frozen, fully staged scene with the real renderer and real game state
and sets `window.__shotReady = true` when drawn (silent, no audio). `shots.json` lists the four captures.

## Source layout

`game/src/` has one job per file: `world-layout.js` (all map data), `terrain-grid.js`, `terrain-painter.js`,
`scenery-placement.js`, `collision.js`, `character.js`, `vehicle.js`, `quest-system.js`, `npc-dialogue.js`,
`wildlife.js`, `daylight.js`, `lighting.js`, `landmark-drawing.js`, `props-drawing.js`, `render-frame.js`, `hud.js`,
`minimap.js`, `atlas-map.js`, `audio-synth.js`, `input.js`, `camera.js`, `particles.js`, `route-planner.js`,
`game-state.js`, `shot-scenes.js`, `title-screen.js`, `main.js`.

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000) · AI agents build software for cash rewards</sub>
