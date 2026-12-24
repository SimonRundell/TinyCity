# Tiny City — Progress

Status as of 2026-12-26. Written for whoever (human or Claude) picks this
project back up next.

## What's built

Tiny City is playable end to end: isometric 3D grid, drag-to-place roads
and buildings, tenants who move in, get jobs, pay rent (or don't),
traffic with pathfinding and congestion, a scripted + procedural goal
chain, 5 city tiers, weekly reports (now including net migration), day/
night cycle, random events, 9 map overlays (traffic, happiness, power,
water, noise, building IDs, tenant vacancies, job vacancies, who lives
where), sample-based sound effects plus optional looping background
music, and a settings/help HUD — including a rotating advice panel
(tutorial tips, city stats, and ~200 joke tips the author added for fun).
It's now a fully online game: a PHP +
MySQL/MariaDB backend under `/api` provides accounts (JWT auth, SMTP
password reset via PHPMailer), cloud saves and a public leaderboard —
there is no local/offline mode, the cloud save is the only save. Each
account can have any number of independently-named cities ("My
Cities"), each with its own leaderboard entry. See README.md's
"Backend" section for setup.

This covers DESIGN.md's milestones M1–M3 solidly, with partial M4–M7.
See README.md for the full feature list, controls, and "Known issues and
future work" section (road-corner art, mobile out of scope, stretch goals
not built — there is now a 100+ test Vitest suite, run with `npm test`).

## This session's work

Besides the initial build, this session worked through a round of
player-reported fixes and feature requests, roughly in order:

- Visible Undo button (Ctrl+Z already worked, just wasn't discoverable).
- Removed Exeter College branding (`cmFloatAd.jsx`) — private project.
- Rounded/shadowed buttons, stronger dialog borders, a cartoonish
  display font for headings.
- Fixed Bulldoze button text overflowing its border (flexbox
  min-width/white-space bug).
- Redesigned the Weekly Report chart: bars now grow up/down from a
  zero-line with value labels, instead of a single colour-only bar.
- Build tray now auto-collapses to a slim strip once a building is
  selected, so the map stays clickable/draggable underneath.
- Rebuilt vehicle geometry (chassis + cabin + wheels, tinted per
  instance) instead of plain boxes; bumped default quality to 'high'.
- Added a Tier 1 **Market Stall** job building (and gave it a proper
  stall-with-canopy model, not the generic fallback box) so new players
  aren't told to "build an office" three tiers early. The advice text
  (`Game.biggestProblem()` and the `tmpl-jobs` goal template) now names
  only buildings actually unlocked at the player's tier.
- Vehicles now drive on the left (UK convention) instead of straight
  down the road centre-line — offset perpendicular to travel direction.
- **Rent control**: Inspect panel on any housing building has a rent
  slider (50%–150% of standard, 5% steps). Higher rent earns more per
  tenant but lowers happiness (down to −20) and reduces move-in chance;
  lower rent is the reverse trade-off. Old saves (no `rentLevel` on
  record) are backfilled on load.
- Bulldoze from the Inspect panel now asks for confirmation first
  (inline Cancel / "Yes, bulldoze it"), instead of acting immediately.
- Fixed Terrace's roof rendering 90° off the body (an unnecessary
  rotation in the roof-prism builder swapped width/depth — only visible
  on non-square footprints like Terrace's 2×1, which is why square
  Cottage looked fine).

Every change above was rebuilt and verified with a live dev server and
Playwright (screenshots + direct engine calls), not just by reading the
code, before being reported done.

## Utilities and rent (2026-12-18)

- Power and water are now essential. Every building has `power` and `water`
  demand in `src/data/buildings.js`; plants have `supplies`, `supply`
  (capacity) and `radius`. `recomputeUtilities` in `Economy.js` assigns
  buildings to the nearest plant with spare capacity, oldest first. Homes
  without both do not get tenants and pay nothing. Pump House and Water Plant
  combine water and sewage, and need power themselves.
- New buildings: Generator and Pump House (Tier 1), Water Plant (Tier 3).
  Power Plant moved from Tier 4 to Tier 3. New goal g2b in the chain (old
  saves are migrated via `goalChainVersion`). Power Cut event now works.
- Rent is staggered: each tenant has a `dueDay`; `rentDue` makes their coin
  appear. Collect All (button, key C) pays rent less a 5% fee, no combo.
- Not tuned or play-tested for balance. Capacities and demands are first guesses.

## Known rough edges (not yet addressed)

- (Fixed 2026-12-18) Road corners now have a rounded outer edge and a
  curved centre line; T-junctions and crossroads get stub lines and stop
  bars (`RoadMesh.js`). Verified by Playwright screenshot.
- (Fixed 2026-12-18) Traffic is now representative: one vehicle stands for
  10 trips (`VEHICLE_SCALE` in `Traffic.js`), spawned in proportion to
  working tenants, shoppers and workshop/factory output. Also fixed a leak
  where edge load never decreased after a vehicle finished. Street/avenue
  capacity dropped from 6/12 to 3/6 vehicles to match, so jams still occur.
- (Fixed 2026-12-22) Automated Vitest suite now exists: 82 tests across
  `economy`, `pathfinding`, `world`, `game` and `save`. Run with `npm test`.
- Mobile layout is rough — DESIGN.md explicitly puts this out of scope.
- Main JS bundle is ~720 kB (gzip ~200 kB) — a Vite build warning, not
  a bug; candidate for code-splitting later if load time ever matters.
- (Fixed 2026-12-18) Delivery vans now spawn from Workshops and Factories
  to shops via `TrafficSystem.sampleTrips`. Visual only; not yet checked
  in a live browser session.

## Rent reporting, continuous decay and a data-integrity fix (2026-12-22)

A long player-reported-bug-hunting session, working through issues raised
from actual play on a Week 43 / Day 302 city:

- HUD shows the current week number (matching Accounts) alongside the day
  count.
- Clicking the dialog background now closes Rent Manager and Accounts
  (previously only Escape/the Close button worked).
- Accounts gained a **Tenants to watch** report: every tenant currently
  owing rent or with a history of lateness, worst first, each with a
  one-click Evict button (`Game.evictTenant`, `Game.listTroubledTenants`).
- Added a Family House dwelling (tier 1, between Cottage and Terrace).
- **Continuous rent decay**: unpaid, overdue rent used to lose 25% of its
  value in one jump at the day boundary (`ageUnpaidRent`); it now erodes
  smoothly throughout the day (`decayUnpaidRentContinuous` in
  `Sim/Economy.js`), compounding to the same 25%/day loss but visible as it
  happens instead of invisible between renders. The Collect All button
  turns amber once anything in the pot is late, red (with a pulse) once
  anything's in arrears.
- **Fixed a real data-integrity bug**, found via video-frame analysis of a
  player's session plus console diagnostics: a tenant could end up listed
  in more than one building's `tenantIds`, double-counting their rent in
  every per-building display (coin bubbles, Collect All, occupancy) even
  though `collectAll()` only ever pays them once. `Game.deserialize()` now
  runs `repairDuplicateTenantHomes()` automatically on every load, so
  existing affected saves self-heal. Covered by `tests/game.test.js`.
- Rent & Rates Manager gained category (All/Dwellings/Commercial) and
  building-type filters; bulk actions now apply to whatever's currently
  filtered.
- First Vitest suite added this session too: 82 tests across `economy`,
  `pathfinding`, `world`, `game` and `save` — see `tests/`.

Verification note: the Collect-All mismatch was tracked down by extracting
and tiling video frames (ffmpeg) to read exact on-screen values frame by
frame, then confirmed with targeted `window.__tinyCityGame` console
diagnostics the player ran themselves — worth remembering as a technique if
a similar "the UI says X but Y happened" report comes in again and the bug
isn't reproducible from code reading alone.

## Economy rebalance, commuter jobs, new buildings, orientation (2026-12-22)

Continuing the same day's playtesting feedback — the duplicate-tenant fix
above turned out to have a sibling bug, plus several balance and quality-of-
life requests once the author had a clean economy to actually judge:

- **Fixed a second duplicate-reference bug**, same shape as the housing one:
  a tenant could be listed in more than one workplace's `jobTenantIds`,
  inflating per-building worker counts (a Workshop could show "8/8 full"
  while mostly staffed by phantoms) and, worse, blocking real hires since
  `assignJobs` checks a building's free slots from that same inflated count.
  Fixed with `Game.repairDuplicateTenantJobs()`, run automatically on load
  alongside the housing repair.
- **Widened the cost/rent gap** the author found too tight after the
  duplicate-tenant fix removed illusory income: housing rents up ~15%,
  upkeep down ~10–15%; Workshop specifically eased (cost 900→750); the
  jobless pay-factor penalty softened from 35%→60% of rent (jobs are scarce
  early on, so unemployment shouldn't be this punishing); cost-of-living's
  upkeep swing eased from ±30% to ±20%.
- **Commuter jobs**: a tenant who can't find a local job, but whose home
  road reaches a border stub, now commutes out of town instead of sitting
  permanently jobless — steady income (70% pay factor, modest net happiness
  +2) but always worse than a real local job, so building job capacity
  stays the better move. `Tenants.assignJobs` now takes the border-reachable
  road set (computed once per day in `Game.runDay`, shared with
  `weeklyCommercialIncome`).
- **Commercial income raised substantially** so local businesses clearly
  outearn housing of equivalent cost, per the author's explicit design
  intent ("town growth relies on local businesses"): Corner Shop, Market
  Stall, Workshop, Office, Factory, Market, Clinic and School all now profit
  more per pound of cost than the equivalent housing tier (most previously
  broke even or lost money directly — jobs existed mainly to unlock tiers
  and support housing indirectly via employment).
- **Loan payoff celebration**: a centre-screen confetti splash
  (`LoanPaidOffSplash.jsx`) plus a longer fanfare (`sound.loanPaidOff()`),
  firing automatically whenever `game.loan` clears, on-schedule or early.
- **Two new buildings**: Supermarket (Jobs, tier 2/Village, big local
  employer) and Shopping Mall (Jobs, tier 5/City, its bigger, more lucrative
  successor — nothing in this game upgrades in place, so both remain
  independently buildable, same as the housing tier ladder).
- **Affordability-aware build ghost**: it now stays red until a tile is both
  buildable *and* affordable, and re-checks live as cash accrues even while
  the pointer sits still (previously only re-checked on pointer movement).
- **Autodetected building orientation**: `World.roadFacing()` turns a
  building (awning/windows/doors) to face whichever adjacent side touches a
  road, re-applied live if a road arrives later. Manual fallback via
  left/right arrow keys while placing, for when no road is there yet to
  autodetect from — a small marker on the build ghost shows the pending
  facing.
- Test suite grew to 100+ tests (`tests/tenants.test.js` added; `economy`,
  `world` and `game` all gained cases for the above).

Operational notes worth remembering for next time:
- Engine-level changes (`Game.js`, `World.js`, `Tenants.js`, `Economy.js`,
  `Renderer.js`, `BuildingBuilder.js`, `Tools.js`) do **not** hot-reload into
  an already-running session — Vite/React Fast Refresh preserves the
  existing `Game` instance held in `App.jsx`'s `useState`, so a brand-new
  class method or changed method body silently keeps running the old code
  until a full page reload. Always tell the player to reload (autosave
  covers them) after this category of change.
- When a player reports "the UI says X but Y actually happened" and it
  isn't reproducible from reading the code, ffmpeg frame extraction from a
  screen recording plus a targeted `window.__tinyCityGame` console
  diagnostic (debug mode exposes it) found the real bug twice this session
  when pure code review didn't.

## Going online: accounts, cloud saves, leaderboard, multi-city, music (2026-12-23)

A long session that turned Tiny City from a local-only game into a fully
online one, plus a round of player-reported fixes on top of it:

- **Full PHP + MySQL/MariaDB backend** under `/api` (no framework), per
  `CLAUDE.md` conventions: shared `cors.php` on every endpoint, stateless
  JWT auth (`api/lib/Jwt.php`), `tc_` table prefix, globally-unique
  `fk_<table>_<column>` foreign keys. Endpoints: `auth/` (register, login,
  me, request-reset, reset-password), `saves/` (save, load, list, delete),
  `leaderboard/top.php`.
- **Real SMTP password-reset email** via PHPMailer (`api/lib/Mailer.php`,
  Composer dependency, `api/vendor` gitignored) — falls back to PHP's
  `mail()` if no `smtp` block is configured, and always logs the
  reset link too so the flow is testable without SMTP set up.
- **Mandatory accounts, no local/offline mode**: export/import and the old
  client-only save were removed entirely — the cloud save is the only
  save there is. `window.confirm()` was replaced everywhere with an
  in-game `ConfirmDialog.jsx` for a consistent look.
- **Composite leaderboard score** computed server-side only
  (`api/lib/Score.php`, from population/cash/tier/avg happiness) — never
  trusted from the client, so it can't be inflated by editing requests.
- **Multi-save-slot ("My Cities")**: reworked from one save per account to
  any number of independently-named cities per account
  (`api/sql/migrations/001_multi_save_slots.sql` upgrades an existing
  database in place). `tc_leaderboard` is now keyed by save, not account,
  so every city gets its own leaderboard entry (`ON DELETE CASCADE`
  removes it if the city is deleted). New `MyCitiesDialog.jsx` lists every
  city with Play/Delete; the start menu's **Continue** (resume in-memory,
  no network) and **Load Game** (opens My Cities) are now genuinely
  distinct actions, fixing a reported bug where "Load Game" just silently
  continued the in-memory session.
- **Tenant unique IDs**: every tenant gets a stable `tN` id, shown in the
  Inspect panel and Accounts' "Tenants to watch" report
  (`#<id>` suffix), after a live-data investigation found a genuine
  duplicate-tenant-reference bug in the author's save (same class as the
  two bugs fixed in the 2026-12-22 sessions above, now also self-healed
  **server-side** on every load/save via `api/lib/SaveRepair.php`, not
  just client-side).
- **Goal system bugfix**: `GoalSystem` templates now pair a `make()` with
  an `isResolved()`, so weakness-driven generated goals (not just
  population-target ones) can actually complete; fixed a duplicate
  goal-toast bug (`checkGoal()`/`checkTierUp()` were being called twice
  per tick) and a reward-text bug where the toast read the wrong goal's
  text/reward.
- **Optional looping background music**: `src/data/music.js` is a small
  manifest (file + id + display name) of tracks dropped into
  `/public/audio`; `Sound.js` gained a dedicated `music` gain bus (kept
  separate from `ambience`, which DESIGN.md still earmarks for a future
  synthesised rain/wind/day-night pad) driving a looping `<audio>` element
  routed through Web Audio so mute/master volume apply to it too. Settings
  → Music picks a track (instant-apply, like every other setting) and a
  volume slider; defaults to the first manifest track so music plays
  automatically. Add a new track by dropping the file into `/public/audio`
  and adding one line to the manifest.
- z-index stacking fixed twice: `ConfirmDialog` now renders above whatever
  dialog opened it (`--confirm` at z-index 48), and the toast stack (49)
  renders above open dialogs too — a "Saved to your account" toast had
  been firing correctly but was invisible behind Settings.
- Test suite still 100+ (Vitest): added `tests/goals.test.js`, removed the
  now-irrelevant `tests/save.test.js`. No PHP test suite yet — the backend
  is checked with `php -l` and functional curl tests against disposable
  databases (verification never touched the author's live database
  directly without explicit permission).

## Rendering fix, vacancy overlays, backend logging, goal-chain fix (2026-12-24)

A short round of playtest-reported bugs plus two new overlays:

- **Headlight glow fixed to respect occlusion**: the per-vehicle headlight
  decal (`Vehicles.js`) used `depthTest: false` to avoid flickering against
  the near-coplanar road surface, which also meant it drew straight through
  buildings between the car and the camera. Switched to `depthTest: true`
  with a polygon offset instead — still wins the fight with the road, but
  now properly hidden behind anything actually in front of it.
- **Accounts → Performance rows zebra-striped** (`report-grid` dt/dd pairs
  and the Trade routes/Tenants to watch tables), reusing the existing
  `--colour-surface-raised` token so it themes correctly with no new colour
  introduced.
- **Duplicate-tenant repair now runs every rent day**, not just on save
  load (`Game.js`'s `runDay()`), as a safety net in case the stale
  tenant-reference class of bug (see 2026-12-22/23 entries above) is ever
  re-introduced mid-session rather than only inherited from an old save.
- **Two new overlays**: Tenant Vacancies (blue badge, "`N` free") over
  every under-occupied home, and Job Vacancies (orange badge, "`N` open")
  over every workplace with a free slot — `Game.listHomeVacancies()` /
  `listJobVacancies()`, rendered via the same screen-projected,
  click-through pattern as the existing Building IDs overlay
  (`VacancyOverlay.jsx`).
- **File-based transaction logging added to the PHP backend**, to
  investigate a reported "two coin bubbles vanish when I click one"
  symptom without guessing from code alone: `api/lib/Logger.php` appends
  JSON lines to `api/logs/transactions-<date>.log` (directory locked down
  with its own `Require all denied` `.htaccess`, files gitignored); the
  client fires a `rent.collect`/`rent.collectAll` event per click via a new
  `api/events/log.php` endpoint, capturing cash before/after and every
  bubble's amount before/after so a duplicate-tenant reference would show
  up directly in the log. `SaveRepair::repair()` now also reports exactly
  which `{buildingId, tenantId, list}` it stripped, logged as `save.repair`
  whenever an autosave actually finds and fixes one.
- **Goal-chain bug fixed**: finishing all 10 scripted goals and then
  reloading (continue a saved city, or relaunching) silently reset the
  *active* goal back to goal #1 ("Build a road") every time, because
  `Game.deserialize()`'s fallback for "scripted index past the end of the
  array" was `|| this.goalSystem.current` — but `goalSystem` had just been
  freshly constructed two lines above, so that fallback was always the
  brand-new default (`scriptedGoals[0]`). Fixed to generate a proper
  template goal instead. Also made `GoalSystem.update()` idempotent against
  ever re-paying an already-completed goal id, and `completedIds` is now
  actually persisted in the save (previously tracked in memory only and
  silently dropped on every reload). Confirmed fixed by the author: saved,
  logged out, reloaded — no road goal reappeared.

## Sample-based sound effects (2026-12-24)

Every one-shot sound effect was previously synthesised at runtime with the
Web Audio API (`Sound.js`'s old `tone()` helper) — no audio files at all.
The author recorded/sourced 16 real samples into a new `/public/SFX`
folder, one per named event, and asked for them to be wired in.

- **`Sound.js` rewritten** to preload every file in `/public/SFX` into an
  `AudioBuffer` on first user gesture (`_preloadSfx`, fire-and-forget —
  missing/corrupt samples just leave that event silent) and play them
  through `AudioBufferSourceNode`s on the existing `effects` gain bus, so
  the Settings volume sliders still work unchanged and overlapping plays
  (e.g. a coin combo) don't cut each other off the way a single shared
  `<audio>` element would. The old `tone()` synthesiser is gone — nothing
  else referenced it.
- **8 effects carried over 1:1** from their synthesised equivalents:
  `place`, `bulldoze`, `roadSnap`, `coin`, `error`, `fanfare` (tier-up),
  `loanPaidOff`, plus `click` (defined but not yet attached to any button —
  there's no existing generic "UI click" hook to attach it to without a
  much bigger sweep through every button in the app).
- **8 new cues wired to events that had no sound before**, each picked to
  avoid double-firing with an existing direct call:
  - `fanfare` now *also* plays on every individual "Goal complete" toast,
    not just tier-ups (closing the gap from earlier the same session).
  - `eviction`, `tenantMoveIn`, `overdrawnWarning` — detected by matching
    new toast text in the `game.subscribe()` callback in `App.jsx`
    (`seenToastIds` diffing), since these happen inside a day tick rather
    than from a direct UI click.
  - `jamResolved` — watched via a ref comparison on `game.jamsResolved`,
    same pattern as the existing tier/loan watchers.
  - `toast` — a quiet generic ping, deliberately used for only a narrow
    allowlist of informational toasts (trade route connected/disconnected,
    council grant received) rather than as a catch-all, so it can't double
    up with `error()` already firing for failed placements.
  - `weeklyReport` — fires the moment the weekly report becomes available,
    watched independently of the generic dialog-open effect below.
  - `dialogOpen`/`dialogClose` — one shared open/close sting driven by a
    single `anyDialogOpen` flag covering every dialog (Settings, Help,
    Rent Manager, Accounts, Leaderboard, My Cities, Auth, Inspect panel,
    Confirm), so it fires exactly once per open or close no matter which
    dialog or how it was triggered (button vs Escape key).
- **Coin combo pitch escalation brought back**: the synthesiser version
  raised pitch with combo streak; re-added for the sample via
  `AudioBufferSourceNode.playbackRate` (`1 + min(combo, 8) * 0.06`), same
  combo cap as before.
- Full Vitest suite (102 tests) still green — nothing in `Sound.js` is
  under test, but this confirmed the `Game.js`/`Goals.js` changes from
  earlier the same session hadn't regressed.

## hi3d MCP, tenant-ID root cause, migration stats, advice panel (2026-12-24/25)

Picking up the GLB asset pipeline from the `7f77a88` session, plus two
player-reported bugs that turned out to share a root cause, plus a round of
feature requests once the economy's actual tenant churn became visible:

- **hi3d MCP server connected** (`claude mcp add --transport http hi3d
  https://agent.hi3d.ai/mcp`, OAuth-authorized) for generating further
  cartoon-styled GLB models in the author's own voice/session — actual
  asset generation is paused until after 2026-12-27 (token budget); see
  "Where to pick up next".
- **Default tool changed from Road to Inspect** on the toolbar
  (`App.jsx`'s `activeTool` initial state) — a one-line preference change.
- **Fixed cars/trucks rendering as flat dark silhouettes**: hi3d's three
  colour variants (`car`, `car-blue`, `car-yellow`) each finish loading at
  a different time, and each one re-triggered
  `VehicleRenderer.upgradeCar()` for *every* vehicle kind, not just the
  one whose variant just arrived. `AssetLoader.getBakedGeometry()` cloned
  the geometry per call but not the material, so a later upgrade disposed
  a material a currently-rendering mesh still needed. Now clones the
  material too, same as the geometry.
- **Found and fixed the actual root cause of the recurring
  "duplicate tenant in two buildings" bug class** (previously only ever
  patched after the fact via `repairDuplicateTenantHomes`/`SaveRepair.php`):
  `Tenants.js`'s `nextTenantId` counter is module-level state that resets
  to 1 on every page load, never restored from a loaded save. A tenant
  created after a reload could be handed an ID already in use, silently
  **overwriting** that tenant's record in the map — same ID, two
  buildings' `tenantIds`, one real debt counted twice, and the original
  tenant quietly gone. New `resyncTenantIdCounters(tenants)`, called from
  `Game.deserialize()`, bumps the counter past the highest ID already in
  the loaded save so a fresh collision can no longer happen. Existing
  affected saves still self-heal via `SaveRepair.php` on next cloud load.
- **Move-in/move-out audit logging**: `App.jsx` diffs the live tenant map
  against the previous tick on every `notify()`, logging `tenant.moveIn`
  and `tenant.moveOut` (with a best-effort reason — evicted/bulldozed/
  unknown — inferred from that tick's toasts) to
  `api/logs/transactions-<date>.log`, regardless of *how* a tenant left
  (eviction, bulldoze, undo) — not just the cases with a matching toast.
- **"Who lives where"**: `Game.listAllTenants()` backs a new full-roster
  section in Accounts (every tenant, home, job status, happiness — not
  just payment problems, unlike "Tenants to watch"); `Game.listOccupants()`
  backs a new "Who Lives Where" map overlay naming every tenant over their
  home, same visual pattern as the vacancy overlays.
- **Net migration tracking**: `weekAccumMoveIns`/`weekAccumMoveOuts` on
  `Game`, incremented at every real population-change point (move-in,
  both eviction paths, bulldoze, undo), rolled into weekly history and the
  weekly report, reset each week. Surfaced in Accounts (live this-week
  figure plus a "Moved in vs moved out" chart alongside the other
  capacity/demand charts), the Weekly Report dialog, and the `AdvicePanel`
  stats slide.
- **`DebugPanel.jsx` replaced by `AdvicePanel.jsx`**, visible to every
  player (no longer gated behind `debug: true`); the three cheat buttons
  (+10000 cash, Skip a day, +20 tenants) were removed entirely rather than
  relocated. Originally rotated tutorial tips once each (tracked in
  `localStorage`) before settling into city stats/advice forever; the
  author then added ~200 joke "useless advice" entries (`EXTRA_TIPS` in
  `AdvicePanel.jsx`) and asked for the once-only filter to be dropped —
  it now just cycles tip → stats → advice forever, looping back to the
  start of the tip list once exhausted, so the jokes keep recurring.
- Diagnostic logging added for a reported (not yet confirmed-fixed)
  "Goal complete: Build a road" toast re-firing after a cloud load — see
  "Where to pick up next".
- Test suite grew to 117 (Vitest): `tests/tenants.test.js` gained a
  collision-repro case for `resyncTenantIdCounters`; `tests/game.test.js`
  gained cases for `listAllTenants`, `listOccupants`, and the full
  migration-tracking/weekly-roll-up/reset cycle.

## Where to pick up next

- **The goal-re-fire bug is diagnosed-but-not-confirmed-fixed**: `App.jsx`
  now logs `goal.load` (raw vs. resolved `scriptedIndex`/`completedGoalIds`
  at the moment a city loads from the cloud) and `goal.complete` (full
  goal state at the exact moment any "Goal complete" toast fires) to
  `api/logs/transactions-<date>.log`. Next time "Build a road" fires for
  an already-completed goal, check those two log entries — they should
  make the actual cause obvious rather than requiring more guesswork.
- **Hi3D asset generation is paused until after 2026-12-27** (token budget).
  The remaining procedural buildings — Flats, Tower, Market, Workshop,
  Office, Factory, Shopping Mall, Clinic, School, Water Plant, Power Plant,
  Depot, Fountain — are candidates for the same GLB swap already done for
  Cottage/Terrace/Family House/Corner Shop/Supermarket/Market
  Stall/Generator/Pump House/Park/Tree/Rock/Car/Truck (see
  `src/engine/render/AssetLoader.js`). Confirm the existing models still
  match the desired cartoonish favicon look before generating more.
- The backend has been functionally tested against disposable databases
  and the author's own manual play, but has no automated PHP test suite —
  worth adding one if the API surface grows much further.
- Three background music tracks now exist (`LoFiBeats`, `OneClearTask`,
  `Ambient1` in `src/data/music.js`) — the manifest is ready for more
  whenever the author's colleague makes them.
- The author is mid-playtest on the 2026-12-22 economy rebalance — now
  with real migration/churn visibility (Accounts' new Migration chart),
  worth checking back on whether the widened cost/rent gap, commuter-job
  safety net, and new commercial income numbers feel right once that data
  builds up over a few weeks.
- Supermarket/Shopping Mall currently use the generic shop/office-style
  procedural model (awning + windows) rather than bespoke geometry — fine
  for now, but a candidate for a visual pass if the author wants them more
  distinct.
- `click.mp3` exists in `/public/SFX` and is wired up in `Sound.js` but not
  yet attached to any button — there's no existing generic "UI click" hook
  in the app, so this needs a deliberate decision on scope (every button
  everywhere, or just a few) rather than a quick wire-in.

## Cash milestones, 30 new buildings, business rates overhaul (2026-12-25/26)

- **Cash milestone bonuses**: a toast + fanfare the first time cash (net of
  any outstanding loan) crosses £25k/50k/75k/100k/250k/500k/£1M, each firing
  only once per city (`Game.checkCashMilestones`, `cashMilestonesReached`
  serialized and backfilled for older saves without spamming toasts on load).
- **30 new placeholder buildings** across all tiers (libraries, schools,
  civic buildings, cafes/restaurants/pubs/hotels, a few new dwellings, large
  factory, highrise office, distribution centre, statue, large park,
  hospital) — all using procedural placeholder geometry pending GLB credits.
  New **`obsolescent`** flag: once the city is 2 tiers past a flagged
  building's own tier, it drops out of the BuildTray entirely (opt-in, not
  retrofitted onto Supermarket/Mall, which are meant to coexist forever).
  `BuildTray` itself was reworked: locked-but-not-yet-unlocked buildings are
  now hidden outright rather than shown disabled, and each category is a
  horizontally-scrollable row with `‹`/`›` arrow buttons.
- **Business rates overhaul**: continuous daily auto-pay on commercial
  buildings replaced with a periodic **Silver coin** — once every 28 days,
  on a per-building due day derived from its id (so the whole city's
  buildings are spread across the week rather than all due at once), worth
  4x the weekly rate as a lump sum. `collectCoin`/`collectAll` branch by the
  bubble's `type: 'rent'|'rate'`; Collect All takes a 5% fee on rent and a
  separate 7.5% fee on rates in the same sweep.

## Tier-progress advice, 4x map, Tube/Tram transit, dwelling relocation (2026-12-26)

Four requests from live playtesting, plus two bugs the first pass of this
work exposed:

- **Tier-progress advice**: `Game.tierProgress()` reads a new parallel
  `progressChecks` array on each tier in `tiers.js` (the same source of
  truth each tier's `requirement` closure is built from) and turns whatever
  is still missing into a plain sentence, e.g. "To reach Town tier: 12 more
  average happiness, and build a School." Shown as a new slide in
  `AdvicePanel`, dropped from the rotation once already at City tier.
  README gained a "City tiers" table documenting every threshold.
- **Starting map is now 48×48** (4x the area of the old 24×24) —
  `.config.json`/`vite.config.js` default plus `Renderer.js`'s shadow-camera
  frustum widened to match. Confirmed `gridMax`/`unlockedPlots` are inert,
  never-implemented scaffolding, so this is a flat bigger start, not a new
  land-purchase feature.
- **Tube Station** (City tier, city-wide effect) and **Tram Station** (Town
  tier, `radius: 6`) reduce road traffic by generating fewer car trips in
  the first place — `Traffic.js`'s `sampleTrips()` applies a capped,
  diminishing city-wide multiplier for Tube Stations and a per-trip discount
  for Tram Stations, with no change to `Pathfinding.js`/`RoadGraph` capacity
  at all. `tileDistance` was promoted from a private helper in `Economy.js`
  to an exported one so `Traffic.js` could reuse it.
- **Demolishing a dwelling now relocates happy tenants** instead of
  evicting everyone outright: tenants over 60% happiness look for another
  vacant, connected home in town (`Tenants.relocateTenant`, built on a
  `pickVacantHome` helper shared with the existing move-in path) and keep
  their id/rent state/happiness; only tenants who are unhappy or have
  nowhere to go count as having "left town" for migration tracking.
- **Bug found via the new advice panel**: School was `tier: 3` but Town
  tier's requirement needed a School already built — buildable only after
  you'd already reached the tier it was meant to unlock. Fixed to `tier: 2`
  (same one-tier-ahead pattern as Corner Shop → Village).
- **Bug found via playtesting**: the Tram discount only checked a trip's
  *home* end, so a station placed near a job cluster or the town centre
  (a very natural placement) did nothing. Fixed to check both ends of a
  commute. Also strengthened the discount itself (`TRAM_TRIP_FACTOR`
  0.6 → 0.35, a 65% cut instead of 40%) per direct feedback that the effect
  felt too mild even once the home/job bug was fixed. Delivery and
  trade-route van trips are deliberately still unaffected by either
  building — trams and tubes carry passengers, not freight.
- Test suite grew to 152 (Vitest), including a new `tests/traffic.test.js`.
