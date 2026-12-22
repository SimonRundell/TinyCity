# Tiny City — Progress

Status as of 2026-12-22. Written for whoever (human or Claude) picks this
project back up next.

## What's built

Tiny City is playable end to end: isometric 3D grid, drag-to-place roads
and buildings, tenants who move in, get jobs, pay rent (or don't),
traffic with pathfinding and congestion, a scripted + procedural goal
chain, 5 city tiers, weekly reports, save/autosave/export/import, day/
night cycle, random events, 4 map overlays, synthesised sound, and a
settings/help/debug UI. No backend — everything is client-side React +
Vite + three.js, per the project brief.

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

## Where to pick up next

The author is mid-playtest on this rebalanced build. Worth checking back on:
- Does the widened cost/rent gap and eased pay-factor actually make early
  progression (e.g. affording a Workshop) feel right, or does it need
  another pass in either direction?
- Does commuting feel like a sensible safety net rather than a way to avoid
  ever building job capacity?
- Do the new commercial income numbers feel too lucrative now, especially
  once a city has several Corner Shops/Markets running?
- Supermarket/Shopping Mall currently use the generic shop/office-style
  procedural model (awning + windows) rather than bespoke geometry — fine
  for now, but a candidate for a visual pass if the author wants them more
  distinct.
