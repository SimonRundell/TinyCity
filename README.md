# Tiny City

A small, playable, isometric 3D city-building game for the browser. Place roads and
buildings on a tile grid, watch tiny vehicles drive between them, grow a population,
and keep tenants happy enough to pay their rent. Everything you see — buildings,
roads, vehicles, sky, sound — is generated procedurally in code: no downloaded
models, textures or audio files.

**Core loop:** build roads and homes, add jobs nearby, keep tenants happy, collect
rent as it falls due (click the coin or wait for the collector van), and grow through
the city tiers as population and happiness rise.

## Features

- Procedural low-poly "table-top diorama" city with a day/night cycle, orbiting
  camera and tilt-shift-style framing.
- Drag-to-draw roads with auto-tiled lane markings; Street and Avenue road kinds.
- 19 building types across housing, jobs, services, utilities and decoration,
  including a Supermarket (Village tier) and its bigger successor, the
  Shopping Mall (City tier).
- Buildings automatically face whichever adjacent side touches a road (an
  awning, windows or doors turn to face the street); if none does yet, the
  pending building can be rotated with the left/right arrow keys before
  placing it, and it re-faces itself automatically once a road does reach it.
- Tenant simulation: moving in, employment, happiness (with a plain-English
  breakdown), rent, late payment, arrears and eviction (per-building, or pick
  off one chronically unreliable tenant from the Accounts "Tenants to watch"
  report). A tenant who can't find a local job but whose home reaches a
  border stub can commute out of town instead — steady income, but always a
  worse deal than a real local job, to keep job-building construction worth it.
- Visible traffic: commuters, shoppers and a rent-collector van drive the road
  network and queue up when a route is over capacity.
- A scripted goal chain followed by weakness-driven generated goals, five city
  tiers, and a handful of random events.
- Weekly report with a bar chart and a plain-English diagnosis of the city's
  biggest problem.
- Traffic / happiness / power / water / noise overlays that don't rely on colour alone.
- Synthesised sound effects and ambience (Web Audio API, no audio files).
- Save to `localStorage` with autosave, plus JSON export/import.
- Low / Medium / High graphics presets, reduced-motion support, and a hidden
  debug panel.
- Rent & Rates Manager filters the building list by dwellings vs commercial,
  and down to a specific building type, before adjusting rates one at a time
  or in bulk.
- Paying off a bank loan (on schedule, or early from Accounts) triggers a
  brief celebration: a centre-screen splash with confetti and a fanfare,
  auto-dismissing after a few seconds.
- The build ghost stays red — even while you hover in place waiting for cash
  to accrue — until the tile is both buildable and affordable, then turns green.

## How to play

| Input | Action |
| --- | --- |
| Left click | Use current tool, collect a coin, select |
| Left drag | Draw a road |
| Right drag | Orbit the camera |
| Middle drag, or Shift + left drag | Pan |
| Wheel | Zoom |
| Q / E | Rotate the camera 90 degrees |
| W A S D or arrow keys | Pan |
| Left / Right arrow while placing a building | Rotate its facing (only matters if there's no road yet to autodetect from) |
| 1 / 2 / 3 / 4 | Road / Build / Bulldoze / Inspect tool |
| Space | Pause |
| `?` | Help |
| Ctrl + Z | Undo the last road or building placement (one level) |

Tips:

- A building only works once it touches a road tile. The inspect tool tells you
  when something isn't connected or has no power.
- Every home and shop needs power and water. Build a Generator and a Pump House
  (Tier 1) near them, then a Power Plant and Water Plant (Tier 3) as you grow.
  Each plant serves buildings within its radius up to a capacity, oldest buildings
  first, so watch the Power and Water overlays for amber and red plants. The Water
  Plant and Pump House cover water and sewage together.
- Rent accrues all week. Each tenant has their own due day, so coins appear
  gradually. Unpaid, overdue rent loses value continuously the longer it sits
  uncollected (25% a day, smoothly, not in a jump) — the Collect all button
  turns amber once anything's late and red once anything's in arrears, so
  don't let it sit. Press C or the Collect all button to take every coin at
  once (5% handling fee, no combo bonus). Click a coin for an instant,
  combo-boosted collection, or let the Depot's collector van do it slower but
  automatically.
- A bad traffic jam shows up in the Traffic overlay and slows the collector van
  down, which makes rent late. A second route or an Avenue usually fixes it.
- There's no game over. If cash goes negative you can accept a one-off council
  grant per tier while you recover.

## Launching it (Windows / PowerShell)

Prerequisites: Node.js LTS and npm.

```powershell
# First time only
npm install

# Development
npm run dev
```

Open the address Vite prints (normally `http://localhost:5173`). If that port is
already serving a running instance of this game, just use that one instead of
starting a second copy.

```powershell
# Production build
npm run build
```

This writes static files to `dist/`. Serve `dist/` with any Apache host that has
`mod_rewrite` enabled (for example Laragon with its document root pointed at this
folder, or a WAMP install) so the `.htaccess` fallback lets a hard refresh on a
deep link still load the game. On a real host (Hostinger, DreamHost, …) just
upload the contents of `dist/`.

```powershell
# Quick alternative: build once, then serve it locally without Apache
npm run preview
```

## Saves

Saves live in the browser's `localStorage`, autosaved every
`autosaveSeconds` (see `.config.json`) and whenever the tab is hidden. Use
Settings → Export save to download a `.json` file, and Settings → Import save to
load one back in. Settings → New game clears the current city after a
confirmation.

## Settings and performance

Settings → Graphics quality switches between Low, Medium and High: shadow
resolution, pixel ratio and the vehicle cap all change together. If the game
runs slowly, drop to Low first. Reduced motion turns off particle bursts and
coin-bob animation; colour-blind-friendly overlays add shape, not just colour,
to the Traffic/Happiness/Power/Water/Noise overlays.

## Project structure

```
src/
  main.jsx, App.jsx        React entry point and the input/UI shell
  styles/app.css           the one stylesheet
  ui/                      HUD, toolbar, build tray, dialogs, panels
  engine/
    World.js               pure data model: grid, roads, buildings (no three.js)
    Game.js                top-level game object: commands + snapshot for React
    Loop.js                requestAnimationFrame driver
    Sim/                   Economy, Tenants, Traffic, Pathfinding, Goals, Events
    render/                three.js scene, camera, builders, roads, vehicles, effects
    input/                 tool state machine, ghost previews, the tile picker
    audio/Sound.js          synthesised sound effects
    save/Save.js            localStorage + JSON export/import
  data/
    buildings.js            every building's cost, capacity, rent, upkeep
    tiers.js                 city tier requirements and unlocks
    goals.js                  the scripted opening goal chain
    events.js                  random event definitions
    palette.js                  the whole colour palette
```

Tune game balance in `src/data/`. Visual style lives in
`src/engine/render/Builders/BuildingBuilder.js` and `src/data/palette.js`.

## Credits and licence

Released under **CC BY-NC-SA 4.0** — see [LICENSE.md](LICENSE.md). three.js,
React and Vite are MIT licensed; see LICENSE.md for links. All city art and
sound is generated in code.

## Known issues and future work

- Road junctions have simple markings only (stub lines and stop bars). There
  are no traffic lights or zebra crossings.
- Mobile/touch layout is intentionally out of scope for 1.0 (see `DESIGN.md`
  section 3.2); the UI is usable but not polished below about 900px.
- Overlays (traffic/happiness/power/water/noise) are deliberately simple icon
  markers rather than full heatmaps.
- Automated tests, runnable with `npm test` ([Vitest](https://vitest.dev),
  100+ tests): pure-logic unit tests for `Sim/Economy.js` (happiness scoring,
  rent cycle math, continuous rent decay), `Sim/Tenants.js` (pay factor,
  commuter-job fallback), `Sim/Pathfinding.js` (shortest path and congestion
  cost), `World.js` (including road-facing autodetection), `Game.js`
  (including the duplicate-tenant-home and duplicate-tenant-job repairs run
  on load) and `save/Save.js` (round-trip and version-mismatch handling).
- Stretch goals from `DESIGN.md` (photo mode, a bus line, a seasonal palette
  swap, gamepad support) are not implemented.
