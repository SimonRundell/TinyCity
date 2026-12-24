# Tiny City

A small, playable, isometric 3D city-building game for the browser. Place roads and
buildings on a tile grid, watch tiny vehicles drive between them, grow a population,
and keep tenants happy enough to pay their rent. Most of what you see is generated
procedurally in code; a growing set of buildings, scenery and vehicles instead use
small hi3d-generated GLB models (see `src/engine/render/AssetLoader.js`) in a
matching cartoonish style, and sound is a mix of sampled effects and synthesised
background ambience.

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
  report, or the full "Who lives where" roster of every current tenant and
  their home/job). A tenant who can't find a local job but whose home
  reaches a border stub can commute out of town instead — steady income,
  but always a worse deal than a real local job, to keep job-building
  construction worth it.
- Visible traffic: commuters, shoppers and a rent-collector van drive the road
  network and queue up when a route is over capacity.
- A scripted goal chain followed by weakness-driven generated goals, five city
  tiers, and a handful of random events.
- Weekly report with a bar chart, net migration (tenants moved in vs out), and
  a plain-English diagnosis of the city's biggest problem.
- Traffic / happiness / power / water / noise / building IDs / tenant
  vacancies / job vacancies / who-lives-where overlays that don't rely on
  colour alone.
- Sample-based sound effects (`/public/SFX`) plus optional looping
  background music (`/public/audio`, picked and previewed in Settings).
- A rotating advice panel teaches new players the basics, then settles into
  city vitals (including net migration) and a plain-English diagnosis of
  the city's biggest problem — interspersed with a stack of joke tips for
  fun.
- Low / Medium / High graphics presets and reduced-motion support.
- Rent & Rates Manager filters the building list by dwellings vs commercial,
  and down to a specific building type, before adjusting rates one at a time
  or in bulk.
- Paying off a bank loan (on schedule, or early from Accounts) triggers a
  brief celebration: a centre-screen splash with confetti and a fanfare,
  auto-dismissing after a few seconds.
- The build ghost stays red — even while you hover in place waiting for cash
  to accrue — until the tile is both buildable and affordable, then turns green.
- Fully online: an account (PHP + MySQL backend in `/api`) is required to
  play, since the cloud save is the only save there is — autosaves push to
  it automatically. A public leaderboard ranks every account by a blended
  score (population, cash, tier reached, average happiness). See "Backend"
  below for setup.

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

## City tiers

Reaching a tier is what unlocks its row of new buildings (see `src/data/tiers.js`
for the exact unlock lists). The in-game advice panel reports exactly what's
still missing for *your* city — the table below is the same source of truth,
for reference:

| Tier | Name | Requirement |
| --- | --- | --- |
| 1 | Hamlet | (start) |
| 2 | Village | 20 population, and a Corner Shop |
| 3 | Town | 60 population, 55 average happiness, and a School |
| 4 | Borough | 150 population, and 2 consecutive profitable weeks |
| 5 | City | 320 population, and 60 average happiness |

A big, dense city can clear the population bar for a tier well before its
happiness or specific-building requirement is met — if you're stuck, check
the advice panel for which of the remaining conditions is actually blocking
you.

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

Playing requires an account (see "Backend" below) — there is no local/guest
mode. Each account can have any number of independently-named cities ("My
Cities"): starting a new game asks for a city name and creates a new save
slot; the start menu's Continue resumes whichever city is already loaded
in memory with no network call, while Load Game opens My Cities to switch
to a different saved city (discarding any unsaved progress in the current
one). Once a city is loaded or created, it autosaves to that same slot
every `autosaveSeconds` (see `.config.json`) and whenever the tab is
hidden; Settings → Save now pushes immediately. My Cities also lets you
delete a city, which removes its leaderboard entry too.

## Backend (accounts, cloud saves, leaderboard)

Required to play — there's no local/offline mode. This sets up accounts,
cloud saves and the public leaderboard.

Stack: PHP (no framework) + MySQL/MariaDB, under `/api`. Local dev uses
Laragon: point its Apache document root at this project's root folder, so
`http://localhost/api/...` serves `api/` directly. The only Composer
dependency is [PHPMailer](https://github.com/PHPMailer/PHPMailer) (SMTP mail
for password resets); `api/vendor` is gitignored, same as `node_modules`.

**One-time setup:**

1. Create a database (e.g. `tinycity`) in your MySQL/MariaDB instance.
2. Run `api/sql/schema.sql` against it once (HeidiSQL, phpMyAdmin, or
   `mysql -u root -p tinycity < api/sql/schema.sql`). Every statement is
   `IF NOT EXISTS`, so it's safe to re-run. If you have an existing
   database from before multi-save-slots (one save per account), also run
   `api/sql/migrations/001_multi_save_slots.sql` once to upgrade it in
   place — it adds a `name` column to `tc_saves` (unique per account) and
   repoints `tc_leaderboard` at the save rather than the account, so every
   city gets its own leaderboard entry.
3. From `/api`, run `composer install` (Laragon bundles Composer at
   `laragon/bin/composer/composer.phar` if it's not on your PATH).
4. Copy `api/.config.json.example` to `api/.config.json` and fill in:
   - `db.host` / `db.port` / `db.name` / `db.user` / `db.password` — your
     database connection (Laragon's MariaDB is typically `127.0.0.1:3307`).
   - `jwtSecret` — any long random string; this signs login sessions.
   - `smtp` — your real mail provider's SMTP settings (e.g. DreamHost's
     `smtp.dreamhost.com:587`, STARTTLS, your full email address as the
     username) for actually-delivered password-reset emails. Leave it out
     (or leave `host`/`username` blank) to fall back to PHP's `mail()`.
   - `appUrl` — wherever the playable game itself loads, used to build the
     link inside password-reset emails (so clicking it opens the reset
     form). In dev that's Vite's URL (`http://localhost:5173`); in
     production, your real domain.
   `api/.config.json` is gitignored and never served to the browser (see
   `api/.htaccess`) — it's not committed, so each environment (local,
   DreamHost, …) keeps its own.
5. Run the game as usual with `npm run dev` (Vite, port 5173) — the API
   itself is always reached directly at `http://localhost/api` (Laragon,
   port 80) via CORS, regardless of which port the frontend loads from; see
   `api/cors.php`. Just make sure Laragon's Apache + MySQL are running.

**Local dev note:** without a real `smtp` block filled in, PHP's `mail()`
usually doesn't deliver anywhere on a plain Laragon install (no SMTP/
sendmail configured). Either way, every send also writes the message —
reset link included — to the PHP error log, so the forgot-password flow is
always testable even before SMTP is wired up.

**Endpoints** (all under `/api`, each requiring `cors.php` first — see
`CLAUDE.md` for the shared CORS convention):
- `auth/register.php`, `auth/login.php`, `auth/me.php`,
  `auth/request-reset.php`, `auth/reset-password.php`
- `saves/save.php` (create or update a named save slot; also recomputes
  that city's leaderboard entry), `saves/load.php` (`?id=`, also runs the
  duplicate-tenant-reference repair — see `api/lib/SaveRepair.php` — on
  whatever it loads), `saves/list.php` (every save slot on the account,
  with its latest leaderboard stats), `saves/delete.php` (`{id}`, cascades
  to that city's leaderboard row)
- `leaderboard/top.php` (public, no login needed; one row per city, not
  per account, so the same player can appear more than once)

Auth is a stateless JWT (`jwtTtlDays` in `.config.json`, default 30) sent as
`Authorization: Bearer <token>` — no server-side sessions to manage. The
leaderboard score is a composite computed **server-side** from the save data
(`api/lib/Score.php`) — never trusted from the client — so it can't be
inflated by editing requests.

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
    api/client.js           axios wrapper for the PHP backend (cloud saves, auth, leaderboard)
  data/
    buildings.js            every building's cost, capacity, rent, upkeep
    tiers.js                 city tier requirements and unlocks
    goals.js                  the scripted opening goal chain
    events.js                  random event definitions
    palette.js                  the whole colour palette
api/                        PHP + MySQL backend (required to play) — see "Backend" above
  cors.php, config.php, db.php    shared plumbing, every endpoint includes these first
  lib/                       Jwt, Auth, Mailer, Score (composite leaderboard formula), SaveRepair (self-heals duplicate tenant references)
  auth/, saves/, leaderboard/     the endpoints themselves
  sql/schema.sql              run once against a fresh database
  sql/migrations/              in-place upgrades for existing databases
```

Tune game balance in `src/data/`. Visual style lives in
`src/engine/render/Builders/BuildingBuilder.js` and `src/data/palette.js`.

## Credits and licence

Released under **CC BY-NC-SA 4.0** — see [LICENSE.md](LICENSE.md). three.js,
React, Vite, axios and PHPMailer are MIT licensed; see LICENSE.md for links. Most
city art is generated in code; some buildings, scenery and vehicles instead use
small hi3d-generated GLB models.

## Known issues and future work

- Road junctions have simple markings only (stub lines and stop bars). There
  are no traffic lights or zebra crossings.
- Mobile/touch layout is intentionally out of scope for 1.0 (see `DESIGN.md`
  section 3.2); the UI is usable but not polished below about 900px.
- Overlays (traffic/happiness/power/water/noise) are deliberately simple icon
  markers rather than full heatmaps.
- Automated tests, runnable with `npm test` ([Vitest](https://vitest.dev),
  117 tests): pure-logic unit tests for `Sim/Economy.js` (happiness scoring,
  rent cycle math, continuous rent decay, move-in appeal/chance), `Sim/Tenants.js`
  (pay factor, commuter-job fallback, the tenant-id-collision resync),
  `Sim/Pathfinding.js` (shortest path and congestion cost), `World.js`
  (including road-facing autodetection) and `Game.js` (including the
  duplicate-tenant-home/job repairs, the full tenant roster/occupancy
  listings, and weekly migration tracking). No PHP test suite yet — the
  backend is checked with `php -l` and manual exercising.
- Stretch goals from `DESIGN.md` (photo mode, a bus line, a seasonal palette
  swap, gamepad support) are not implemented.
