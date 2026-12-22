# Tiny City: Scope and Design Document

**Audience:** a Claude agent (Claude Code or similar) that will build the game from scratch in the current, empty project folder.
**Working title:** Tiny City
**Type:** single-player 3D city-building game, runs in a desktop browser
**Author's intent:** a game to pick up when bored. Visual, tactile, a little addictive, easy to understand.

---

## 1. Brief in one paragraph

Build a polished, playable 3D city builder in the browser. The player places roads and buildings on a small tile grid, watches little vehicles move along the roads, grows the population, and keeps the money coming in by making sure the tenants pay their rent. It must feel like a game: clear goals, steady unlocks, satisfying feedback on every click, and an economy that a player can read and reason about in a few minutes. It is not a passive simulation that runs itself. The player should always have something worth doing next.

You have creative freedom on the visual style. It must be cohesive, polished and fast. Everything is built from code (procedural geometry, no downloaded models or textures), so there are no asset licensing questions and the project stays small.

---

## 2. Design pillars

1. **Toy first.** The city should look like a miniature diorama sitting on a table. Placing a building should feel as good as pressing a chunky button.
2. **Legible economy.** Every number on screen can be explained in one sentence. No hidden multipliers. If a tenant does not pay, the game tells the player why.
3. **Traffic you can see.** Roads are not decoration. Vehicles use them, they bunch up when the layout is poor, and that has a visible, understandable cost.
4. **Rent is the heartbeat.** Rent day is the main loop. Coins pop up over buildings, the player collects them, and unhappy or unemployed tenants pay late or not at all.
5. **Never punishing.** No hard game over. A bad run becomes a recovery puzzle, not a dead end.
6. **Always a next goal.** A visible goal card and a trickle of unlocks keep the session moving.

---

## 3. Scope

### 3.1 In scope (version 1.0)

- Procedurally built 3D low-poly scene, orbit/pan/zoom camera, day and night cycle.
- Tile grid, starting 24 x 24 buildable tiles, expandable by buying land plots up to 48 x 48.
- Road placement (drag to draw), bulldoze, building placement with ghost preview and validity colouring.
- About 14 building types across housing, jobs, services, utilities and decoration.
- Agent-based traffic: commuters, shoppers, delivery vans, and a rent collector van. Pathfinding on the road graph.
- Tenant simulation: moving in, happiness, jobs, rent, late rent, eviction and replacement.
- Economy: money, income, upkeep, loans-free budget, rent ledger, clear weekly report.
- Progression: city tiers, a goal chain, unlockable buildings, land expansion, a handful of random events.
- HUD, tooltips, inspect panel for any building or tenant, speed controls, pause.
- Save and load (localStorage), autosave, export and import of a save as a JSON file.
- Synthesised sound effects and an ambient loop made with the Web Audio API (no audio files).
- Settings: graphics quality, sound volume, colour-blind-friendly overlays, reduced motion.
- A README with play and launch instructions (see section 14).

### 3.2 Out of scope (do not build)

- Multiplayer, accounts, leaderboards, any backend, any database.
- Mobile-first layout. Desktop mouse and keyboard is the target. Basic touch support is a nice extra, not a requirement.
- Terrain sculpting, water simulation, disasters beyond the simple events listed in section 9.
- Importing external 3D models, textures, fonts from a CDN, or audio files.
- TypeScript.

### 3.3 Stretch goals (only after all acceptance criteria pass)

- Photo mode (hide HUD, hold camera, export PNG).
- Bus line tool, simple public transport.
- Seasonal palette swap.
- Gamepad support.

---

## 4. Technology and project structure

The author's standard stack applies where it makes sense. Tiny City is a client-only game, so there is **no PHP or MySQL layer and no Axios**. Do not add them just to match the template.

| Concern | Choice |
| --- | --- |
| Build tool | Vite, created from `npm create vite@latest` (React + JavaScript template) |
| UI shell | React 18 + JavaScript (no TypeScript) |
| 3D | three.js, driven imperatively from a game engine module (not react-three-fiber), so the simulation and renderer stay independent of React's render cycle |
| State | A plain JS game state object owned by the engine. React reads snapshots through a small subscribe/`useSyncExternalStore` bridge. Do not put per-frame data in React state |
| Styling | One CSS file (`src/styles/app.css`) using CSS custom properties. No inline CSS except values that must be computed at runtime (for example a progress bar width) |
| Docs in code | JSDoc on every module, class, function and exported constant |
| Persistence | `localStorage` plus JSON file export/import |
| Config | Game balance values live in `src/data/*.js` as plain exported objects, and tunable runtime settings in a root `.config.json` read at build time (see 4.2) |

### 4.1 Folder layout

React code sits in the project root, following the Vite template. There is no `/api` folder because there is no backend.

```
/                         project root (Vite template layout)
  index.html
  package.json
  vite.config.js
  .config.json            tunable settings, never served to the browser as a raw file
  .htaccess               SPA fallback and .config.json protection (see 4.3)
  README.md
  LICENSE.md
  DESIGN.md               this document
  public/
  src/
    main.jsx
    App.jsx
    styles/app.css
    ui/                   React components: HUD, toolbar, panels, dialogs, goal card
    engine/
      Game.js             top-level game object, owns loop and subsystems
      Loop.js             fixed-step simulation, variable-step render
      World.js            grid, tiles, buildings, roads (pure data, no three.js)
      Sim/
        Economy.js
        Tenants.js
        Traffic.js
        Pathfinding.js
        Events.js
        Goals.js
      render/
        Renderer.js       scene, camera, lights, post effects
        CameraRig.js
        Builders/         procedural mesh builders per building type
        RoadMesh.js       auto-tiling roads and junctions
        Vehicles.js       instanced vehicle meshes
        Effects.js        coins, smoke, sparkles, placement dust
        Sky.js            day/night, fog, light colour
      input/
        Tools.js          road, place, bulldoze, inspect
        Picker.js         raycast against tile plane
      audio/Sound.js
      save/Save.js
    data/
      buildings.js
      tiers.js
      goals.js
      events.js
      palette.js
  tests/                  small pure-logic tests only (see section 13)
```

Keep `engine/Sim/*` and `World.js` free of any three.js import. This makes the simulation testable in Node and keeps the rendering swappable.

### 4.2 `.config.json`

Read at build time through Vite (for example by importing it in `vite.config.js` and exposing selected keys with `define`). Suggested contents:

```json
{
  "startingCash": 5000,
  "gridStart": 24,
  "gridMax": 48,
  "ticksPerGameDay": 120,
  "autosaveSeconds": 30,
  "debug": false
}
```

Game balance (prices, rents, capacities) lives in `src/data/`, not here.

### 4.3 `.htaccess`

The project must run when served by Apache (Laragon locally, Hostinger or DreamHost in production). Put this in the root:

```apache
RewriteEngine On

# Let real files/directories resolve normally.
RewriteCond %{REQUEST_FILENAME} -f [OR]
RewriteCond %{REQUEST_FILENAME} -d
RewriteRule ^ - [L]

# Everything else falls back to index.html so a hard refresh works.
RewriteRule ^ index.html [L]
```

Add a block that denies web access to `.config.json` and any dotfile config, for example:

```apache
<FilesMatch "^\.config\.json$">
  Require all denied
</FilesMatch>
```

Order matters: the deny block must work even though the rewrite rules let existing files through. Verify by requesting `/.config.json` and confirming a 403. Also make sure the build step does not copy `.config.json` into `dist/`.

### 4.4 Tooling steps for the agent

1. Create the project with `npm create vite@latest` using the React + JavaScript template, in the current folder.
2. Install `three`.
3. Because this is a new React project, install the react-doctor skill with `npx -y react-doctor@latest install` (pre-approved), then follow its guidance.
4. Use the dev server on port 5173. **If 5173 is already in use, that means the author's own instance is already running. Use it for smoke testing. Do not kill it and do not start another.**

---

## 5. Visual style

Pick one direction and apply it everywhere. The recommended direction, which you may refine:

**"Table-top diorama."** The city sits on a chunky rounded slab with a visible cross-section edge (soil, grass, a thin stone base), floating on a soft gradient backdrop. Low-poly buildings with slightly rounded bevels, flat-shaded with a gentle ambient occlusion feel, warm key light, cool shadows. Tilt-shift depth of field (blur toward the top and bottom of the screen) sells the miniature look.

### 5.1 Rendering requirements

- Orthographic-feeling perspective camera (narrow field of view, around 30 degrees) at an angle of about 45 degrees, rotatable in 90 degree snaps with smooth tweens, plus free orbit with the right mouse button.
- Soft shadows from one directional light. Cap shadow map size by quality setting.
- Instanced rendering for repeated geometry (road pieces, trees, vehicles, windows) to keep draw calls low.
- A fixed, cohesive palette defined once in `data/palette.js` and used for every material. Limit to roughly 24 colours. Provide a night variant of key colours.
- Windows light up at dusk. Street lamps switch on. Sky colour follows the clock.
- Optional light post-processing (tilt-shift, subtle vignette, bloom on lit windows). Each effect must be switchable in settings.
- Target 60 fps on a mid-range laptop with integrated graphics at 48 x 48 tiles and 300 vehicles. Provide Low, Medium and High quality presets that change shadow size, effect set, vehicle cap and pixel ratio.

### 5.2 Feedback and polish ("juice")

Every action should have a small visible and audible reaction:

- Placing a building: a squash-and-stretch pop, a puff of dust, a soft thunk.
- Roads: the tile snaps in with a quick scale tween, neighbouring tiles re-tile into corners, T-junctions and crossroads automatically.
- Bulldoze: crumble particles, a different sound.
- Rent coins: gold coins rise from buildings on rent day, the HUD cash number ticks up with an easing animation, a small chime plays, pitch rising for combos.
- Late rent: a grey, dull coin with a clock icon. Unpaid: a red envelope icon.
- Level-up and goal completion: confetti burst, a short fanfare, the goal card flips to the next goal.
- Hover: tile highlight, building outline, tooltip after a short delay.
- Respect the reduced-motion setting by cutting tweens to near-instant and disabling particles and camera easing.

### 5.3 Building look

Each building type has a procedural builder in `render/Builders/` that returns a `THREE.Group` made of a few boxes, prisms and cylinders, using palette colours. Variation comes from seeded randomness (roof colour, height, window pattern) so the city does not look copy-pasted but is deterministic for a given save. Buildings visibly upgrade (an extra floor, a new roof) when their level rises.

---

## 6. Game world and rules

### 6.1 Grid

- Square tiles. Coordinates are integer `(x, z)`.
- Each tile holds at most one of: empty, road, building footprint, tree/rock (clearable for a small fee).
- Buildings have rectangular footprints (1x1, 2x1, 2x2, 3x3). A building must touch at least one road tile edge to be **connected**. An unconnected building can still be placed but is flagged and does nothing until a road reaches it.
- Land is sold in 8 x 8 plots around the starting area. Locked plots are shown dimmed and fenced.

### 6.2 Roads

- Drag to draw a straight or L-shaped line of road. Cost is per tile.
- Two road kinds in version 1.0: **Street** (cheap, speed 1x, one lane each way) and **Avenue** (unlocked later, speed 1.6x, higher capacity). Upgrading street to avenue by drawing over it.
- Roads form a graph. Nodes sit at tile centres, with extra lane offsets for visuals only. The graph is rebuilt incrementally on change.
- Bulldozing a road tile that a building depends on disconnects the building. The UI warns before confirming.

### 6.3 Buildings

Build costs and numbers below are **starting values**. Put them in `data/buildings.js` so they are easy to tune. Rents are per tenant per rent day (see section 7).

| Category | Building | Footprint | Cost | Capacity | Notes |
| --- | --- | --- | --- | --- | --- |
| Housing | Cottage | 1x1 | 300 | 2 tenants | Rent 40 per tenant. Starter home |
| Housing | Terrace | 2x1 | 650 | 5 tenants | Rent 38 per tenant |
| Housing | Flats | 2x2 | 1800 | 16 tenants | Rent 36 per tenant. Needs power. Noisy at night |
| Housing | Tower | 2x2 | 5200 | 40 tenants | Rent 45 per tenant. Needs power and a Tier 4 city |
| Jobs | Corner Shop | 1x1 | 400 | 3 jobs | Also a shopping destination |
| Jobs | Workshop | 2x1 | 900 | 8 jobs | Produces goods, some noise |
| Jobs | Office | 2x2 | 2600 | 24 jobs | Needs power |
| Jobs | Factory | 3x3 | 4200 | 40 jobs | High noise and pollution. Produces goods for shops |
| Service | Market | 2x2 | 1500 | 10 jobs | Shopping destination, boosts happiness nearby |
| Service | Clinic | 2x1 | 1200 | 6 jobs | Raises happiness in radius 6 |
| Service | School | 2x2 | 2200 | 12 jobs | Raises happiness in radius 7, unlocks Tier 3 |
| Utility | Power Plant | 3x3 | 3500 | n/a | Powers radius 12 through the road network. Pollution |
| Utility | Depot | 2x2 | 1000 | n/a | Spawns the rent collector and delivery vans. Raises collection reliability |
| Decor | Park, Tree, Fountain | 1x1 or 2x2 | 80 to 600 | n/a | Happiness in radius 3 to 5. Suppresses noise |

Keep the list to this size. Depth should come from layout choices (where to put the factory relative to homes, how far commuters travel), not from a long catalogue.

### 6.4 Tenants

A tenant is a small agent with a name, a home, an optional job, a happiness value and a rent record. Keep each tenant cheap: plain object, no mesh. Only vehicles and a few pedestrians are drawn.

- Tenants move in when a home has a free slot, the home is connected, and the city **attractiveness** is above a threshold (section 7.3).
- Tenants without a job after a grace period become **unemployed**. They pay reduced rent, then late rent, then eventually leave.
- Tenant data kept: `id`, `name`, `homeId`, `jobId|null`, `happiness 0..100`, `rentOwed`, `lateDays`, `commuteMinutes`, `mood reasons[]`.
- Names come from a small built-in list of friendly first names. Show them in the inspect panel so the city feels inhabited.

---

## 7. Economy

The economy has three numbers a player must always understand: **Cash**, **Weekly income**, and **Weekly upkeep**. Everything else supports those.

### 7.1 Time

- One game day lasts `ticksPerGameDay` simulation ticks (default 120, about 60 seconds at 1x speed). A week is 7 days.
- Speed controls: pause, 1x, 2x, 4x. The simulation uses a fixed timestep so speeds do not change outcomes.
- **Rent day** is the end of each week. The week report appears at the next dawn.

### 7.2 Rent cycle (the core loop)

1. During the week each tenant accrues rent owed, `rent x paymentFactor`, where `paymentFactor` depends on happiness and employment (below).
2. On rent day, every housing building shows a coin bubble with its total due.
3. The **rent collector van** leaves a Depot and drives to buildings with coins, along the road network. It collects automatically, but slowly. Reliability and speed rise with the number of Depots.
4. The player can also **click coin bubbles** to collect instantly. Clicking is faster than the van and gives a small combo bonus for chaining quickly. This is the active, game-feel part of the loop.
5. Any coin not collected by the end of the next day is **late**. Late rent loses 25 percent of its value per extra day, and after three days the tenant is flagged **in arrears**.
6. A tenant in arrears for two full weeks can be evicted. The player may **evict** (a free action, the home slot opens up for a new tenant, a reputation penalty applies) or **be patient** (keep waiting, risk losing the rent). An unhappy, jobless tenant will likely leave on their own.

Payment factor by tenant state:

| State | Factor |
| --- | --- |
| Happy (70 to 100) and employed | 1.0 |
| Content (40 to 69) and employed | 0.85 |
| Unhappy (below 40) and employed | 0.5, often late |
| Unemployed | 0.35, always late |
| Home not connected or unpowered where required | 0 |

Show the factor and the reasons in the tenant inspect panel in plain words, for example "Pays 50 percent: unhappy (noise from Factory, long commute)".

### 7.3 Happiness and attractiveness

Happiness is a single 0 to 100 score built from visible, additive modifiers. Show the full breakdown in the inspect panel.

| Modifier | Effect |
| --- | --- |
| Has a job | +15 |
| Commute under 3 game hours | +5, over 6 game hours -10 |
| Shop within radius 8 | +8 |
| Park, fountain or trees within radius 4 | +6 |
| Clinic or school in range | +5 each |
| Noise (factory, workshop, flats at night, busy avenue adjacent) | -4 to -12 |
| Pollution (factory, power plant within radius 6) | -6 |
| Traffic jam on the home road | -5 |
| Unpaid-arrears pressure from the player evicting others | -2 per recent eviction in radius 5 |

**City attractiveness** is the average happiness across tenants, adjusted for the ratio of jobs to residents. If jobs exceed residents, new tenants arrive faster. If residents exceed jobs, arrival stops and unemployment rises. This gives the player the central balancing problem: homes versus jobs versus nice surroundings.

### 7.4 Costs and income

- Income: collected rent, plus a small shop and market takings figure tied to customer visits.
- Upkeep: each building pays a weekly upkeep (about 3 to 5 percent of its build cost, power plant and depot higher). Roads cost a small amount per tile per week. Avenues cost more.
- Selling or bulldozing a building refunds 50 percent of the build cost, so mistakes are cheap but not free.
- Land plots cost more each time (for example 1500, 2500, 4000, 6500).
- If cash goes negative, the player enters **Overdrawn**: upkeep still applies, building is disabled, and a goal card gives a clear recovery path ("Collect 300 more in rent"). There is a once-per-tier **council grant** the player may accept to recover. No game over.

### 7.5 The weekly report

A compact dialog at dawn after rent day:

- Rent due, collected, late, lost.
- Upkeep paid.
- Net profit and cash change.
- Biggest problem in one sentence, generated from simple rules (for example "12 tenants have no job. Build an office or workshop near the Terraces.").
- A small bar chart of the last 8 weeks of income.

This is the game's teacher. Spend real effort on making the advice rules good.

---

## 8. Traffic

### 8.1 Goals

Traffic must be visible, readable and consequential, without becoming a full micro-simulation that is hard to run or hard to understand.

### 8.2 Model

- Roads form a graph. Each edge is one tile long, with a speed limit and a capacity (vehicles per edge before slowdown).
- **Vehicle agents** follow a path of edges. Path planning uses A* on the graph with edge cost = length / speed, plus a congestion penalty. Cache paths per origin/destination pair and invalidate on road changes. Budget path computations per frame so the game never stutters.
- Vehicle kinds:
  - **Commuter car**: home to job in the morning, back in the evening.
  - **Shopper car**: occasional trips to a shop or market.
  - **Delivery van**: goods from workshop or factory to shops.
  - **Rent collector van**: Depot to coin buildings.
- A tenant is **not** a vehicle one to one. Spawn vehicles for a sample of trips and scale up flow statistics, capped by the quality preset's vehicle limit (default 150 on Medium, 300 on High). Aggregate numbers drive the economy so a low vehicle cap changes visuals, not outcomes.
- Vehicles slow down when the edge ahead is over capacity and queue visibly. A simple car-following rule (keep a minimum gap to the vehicle in front) is enough. No lane changing.
- Junctions: a basic first-come priority with a short yield delay when conflicting flows meet. Do not model traffic lights in version 1.0.

### 8.3 Consequences

- Average commute time per tenant feeds happiness (section 7.3).
- Congested edges turn orange then red in the **Traffic overlay** and show a "jam" icon.
- Delivery delays reduce shop takings. The collector van slows in a jam, so rent gets late.
- Avenues, a second road to the same area, and placing jobs closer to homes are the player's tools. Make sure each of these visibly helps.

### 8.4 Overlays

A toolbar toggle cycles overlays: **Traffic**, **Happiness** (heat colours on homes), **Jobs reach**, **Power**, **Noise and pollution**. Overlays must also work without colour alone (patterns or icons), for colour-blind players.

---

## 9. Progression and goals

### 9.1 City tiers

The city has a tier determined by population and happiness. Each tier unlocks buildings, land and features, and triggers a celebratory moment.

| Tier | Name | Requirement | Unlocks |
| --- | --- | --- | --- |
| 1 | Hamlet | Start | Street, Cottage, Corner Shop, Park, Tree |
| 2 | Village | 20 tenants, 1 shop | Terrace, Workshop, Depot, plot 2, traffic overlay |
| 3 | Town | 60 tenants, average happiness 55, a School | Market, Clinic, Fountain, Avenue, plot 3 |
| 4 | Borough | 150 tenants, 2 weeks profit | Flats, Office, Power Plant, plot 4, happiness overlay |
| 5 | City | 320 tenants, average happiness 60 | Tower, Factory, plot 5 and 6, photo mode (stretch) |

Maximum tier unlocks everything and the game continues in sandbox mode with **Mayor's targets**: repeatable, escalating goals (reach 1000 tenants, run 10 profitable weeks in a row, clear all arrears).

### 9.2 Goal chain

A single **goal card** is always visible. Goals are short, concrete, and teach a mechanic. The first ten, for example:

1. Build a road.
2. Build a Cottage beside it.
3. Wait for a tenant to move in.
4. Build a Corner Shop so tenants can shop and work.
5. Reach 6 tenants.
6. Collect your first rent by clicking the coin.
7. Reach Village tier.
8. Build a Depot and watch the collector van.
9. Fix a traffic jam (any edge back under capacity).
10. Earn a profitable week with no late rent.

Each goal pays a small cash reward and can offer a hint button that highlights where to build. After the scripted chain, goals are generated from templates driven by current weaknesses (high unemployment, a persistent jam, low happiness).

### 9.3 Random events

Small, readable, mostly positive or mildly challenging. At most one active at a time. Each has a one-line explanation and a visible effect.

- **Market day**: shops earn double for a week.
- **Road works**: one avenue edge halves capacity for two days.
- **Heatwave**: parks give double happiness, flats give less.
- **Power cut**: the power plant is offline for half a day. Powered buildings pause.
- **New neighbours**: a family of four arrives if there is a free home.
- **Tax rebate**: small cash gift on a good week.

Events can be switched off in settings.

---

## 10. User interface

### 10.1 Layout

- **Top bar**: cash (large), weekly net, population, jobs, average happiness, date and time, speed controls, pause, settings.
- **Bottom toolbar**: tool buttons (Road, Build, Bulldoze, Inspect, Overlays). The Build button opens a category tray with building cards showing icon, name, cost, and a lock badge with the unlock condition.
- **Right edge**: goal card, collapsible.
- **Floating**: tooltips, coin bubbles in world space, inspect panel (anchors to the selected building), weekly report dialog, tier-up dialog.
- **Notifications**: a small toast stack (a short, deduplicated list) for events, never more than three at once.

### 10.2 Controls

| Input | Action |
| --- | --- |
| Left click | Use current tool, collect coin, select |
| Left drag | Draw road, paint decorations |
| Right drag | Orbit |
| Middle drag or Shift + left drag | Pan |
| Wheel | Zoom |
| Q / E | Rotate camera 90 degrees |
| WASD or arrow keys | Pan |
| 1 to 5 | Choose tool |
| Space | Pause |
| `[` / `]` | Slower, faster |
| Esc | Cancel tool, close panel |
| Ctrl + Z | Undo last placement (single level is acceptable) |

All controls shown in a help dialog opened with `?`.

### 10.3 Tutorial

No separate tutorial. The goal chain is the tutorial. Add short contextual hint bubbles the first time each mechanic appears (first coin, first jam, first unemployed tenant, first overdrawn warning), each shown once and re-readable from a help dialog.

### 10.4 Accessibility

- All HUD text at least 14 px equivalent, scalable by a UI size setting.
- Overlays work with patterns, not colour alone.
- Reduced-motion option.
- Keyboard-reachable toolbar and dialogs with visible focus rings.
- Sound has a master volume and a mute that is remembered.

---

## 11. Audio

All sound is synthesised at runtime with the Web Audio API.

- UI click, place, road tile snap, bulldoze, coin, chime (rising pitch for combos), error, level-up fanfare, goal complete, rain/wind ambience low in the mix, a soft day and night ambient pad.
- Traffic hum that scales with the number of moving vehicles, kept subtle.
- Start audio only after the first user gesture to satisfy browser autoplay rules.
- Master, effects and ambience volume sliders.

---

## 12. Save and load

- Save format: a versioned JSON object (`{ version, savedAt, seed, world, tenants, economy, goals, settings }`).
- Autosave every `autosaveSeconds` and on tab hide. Manual save slot plus one autosave slot.
- Export to a `.json` file and import from one. Validate on import and reject unknown versions with a friendly message.
- The seed makes decoration and building variation reproducible after load.
- Wrap all `localStorage` access in try/catch. Fall back to in-memory play with a visible notice if storage is unavailable.
- Provide a New Game button with a confirmation, and an option to choose a seed for the starting scenery.

---

## 13. Quality and testing

The author prefers to supervise testing personally. Follow this guidance and do not burn effort on large end-to-end suites.

- **You do:** smoke testing only. Run the dev server (or use the author's running instance on port 5173), load the game, place a road, place a cottage, confirm a tenant moves in, confirm rent coins appear and can be collected, save and reload, confirm there are no console errors. Run `npm run build` and confirm it succeeds. Confirm `/.config.json` is not reachable in the built output.
- **Author does:** all other testing, including balance, feel, edge cases and cross-browser checks.
- **You may suggest** (do not build unprompted) automated tests worth adding: pure-logic unit tests for the economy ticks, pathfinding, happiness calculation and save migration, runnable with Vitest. Offer these in the README under "Future work" rather than spending tokens on them.
- Add a hidden **debug panel** behind `debug: true` in `.config.json` that shows tick time, vehicle count, draw calls, FPS, and buttons to add 10000 cash, skip a day, and spawn 20 tenants. This lets the author test balance quickly.
- Performance guardrails: no per-frame allocations in the hot loop, pool particles and vehicles, throttle React updates from the engine to about 10 per second.

---

## 14. Documentation and licence

### 14.1 README.md must include

1. One-paragraph description and a short feature list.
2. **How to play**: the controls table, the core loop in five lines (build roads and homes, add jobs, keep tenants happy, collect rent, grow the tier), and a tips section.
3. **How to launch**, written for Windows with PowerShell syntax:
   - Prerequisites: Node.js LTS and npm.
   - First time: `npm install`
   - Development: `npm run dev`, then open the address Vite prints (usually `http://localhost:5173`). Note that if the author already has it running on 5173, simply use that.
   - Production build: `npm run build`, which creates `dist/`.
   - Serve the build with Laragon (set the document root to the project folder so the game is at `http://localhost/`) or any static host. Mention the `.htaccess` fallback and that Apache needs `mod_rewrite`.
   - Quick alternative: `npm run preview`.
4. Where saves are stored and how to export or import them.
5. Settings and quality presets, and what to do if it runs slowly.
6. Project structure overview and where to tune game balance (`src/data/`).
7. Credits and licence section (below).
8. Future work (suggested tests, stretch goals).

### 14.2 Code documentation

JSDoc on every function, class, typedef and module. Describe units (ticks, game days, tiles) in parameter docs. Add a short header comment to each file explaining its job and what it must not depend on.

### 14.3 Licence

Release under **Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International (CC BY-NC-SA 4.0)**. Include `LICENSE.md` with a short precis and a link to the full legal code at <https://creativecommons.org/licenses/by-nc-sa/4.0/>. The precis should say in plain words:

- **Attribution:** credit the author, link the licence, say if changes were made.
- **NonCommercial:** no commercial use.
- **ShareAlike:** adaptations must use the same licence.
- No extra restrictions may be added, and the licence covers the work as supplied with no warranty.

The README links to `LICENSE.md` and to the full terms. Note that three.js is MIT licensed and is credited in the README under third-party software.

---

## 15. Build plan and milestones

Build in order. Each milestone ends in something playable, and the agent should stop to smoke test at each one.

| # | Milestone | Done when |
| --- | --- | --- |
| M1 | Project and scene | Vite project created, react-doctor installed, empty diorama slab renders with camera controls, day/night sky, palette file, README stub |
| M2 | Grid and building | Tile picking, ghost preview, road drawing with auto-tiling, place and bulldoze three starter buildings, cash deducts, juice effects |
| M3 | Tenants and rent | Tenants move in, rent accrues, coin bubbles, click-to-collect, HUD ticks, weekly report v1 |
| M4 | Traffic | Road graph, A* pathfinding, commuter and shopper vehicles, congestion slowdown, traffic overlay, collector van and Depot |
| M5 | Economy depth | Happiness model with inspect panel, jobs balance, upkeep, late rent and arrears, eviction, overdrawn recovery |
| M6 | Progression | Tiers, full building list, goal chain, land plots, events, advice rules in the weekly report |
| M7 | Polish | Sound, settings, quality presets, overlays, accessibility options, save/load/export, debug panel, performance pass |
| M8 | Docs and release | README, LICENSE.md, `.htaccess`, build verified, final smoke test, list of known issues |

If time is short, M1 to M5 must be solid before anything from M6 onward. A smaller game that feels great beats a larger one that feels flat.

---

## 16. Acceptance criteria

The game is considered complete for 1.0 when all of these are true:

1. A new player can build a road and a cottage, and within about two minutes has a tenant and a rent coin to click, with no instructions beyond the goal card.
2. Rent flows through the full cycle: accrue, coin, collect (by click or van), late, arrears, eviction or recovery. Each stage is visible and explained in the UI.
3. Vehicles drive on the road network, queue when roads are over capacity, and a bad layout visibly hurts happiness and income.
4. The tier chain unlocks content and the goal card never runs dry.
5. The weekly report names the biggest problem in plain English and is usually right.
6. Save, reload, export and import all round-trip without loss.
7. Runs at around 60 fps on Medium at 48 x 48 with the default vehicle cap on integrated graphics, and has a working Low preset.
8. The visual style is cohesive, uses only procedural assets, and looks good in both day and night.
9. `npm run build` succeeds, the `.htaccess` fallback works on a hard refresh, and `.config.json` is not exposed.
10. README launch steps work as written on a clean Windows machine with Node installed.
11. No console errors during a ten-minute smoke session.

---

## 17. Decisions already made, so you do not need to ask

- Client-only. No PHP, MySQL or Axios.
- three.js used directly, React only for the interface layer.
- Procedural assets only.
- Desktop first.
- Rent is collected by both a clickable coin and an automatic van, so there is both an active and a passive path.
- No hard game over.
- Visual direction defaults to the table-top diorama in section 5, but you may adjust the look if you can justify a stronger cohesive alternative in the README.
- Code comments and docs use plain, human prose. Avoid em-dashes in all written material, including the README, UI text and code comments.

## 18. Questions you may raise during the build

Only if blocked, and no more than five in total, bundled into one message. Good candidates: whether to cut a building type to hit performance, whether the author wants photo mode promoted from stretch, and whether to add a basic touch layout.
