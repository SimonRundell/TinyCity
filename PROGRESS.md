# Tiny City — Progress

Status as of 2026-12-18. Written for whoever (human or Claude) picks this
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
future work" section (road-corner art, mobile out of scope, no
automated tests yet, stretch goals not built).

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
- No automated test suite yet (Vitest candidates are listed in
  README.md; per your testing preference, this hasn't been built
  unprompted).
- Mobile layout is rough — DESIGN.md explicitly puts this out of scope.
- Main JS bundle is ~720 kB (gzip ~200 kB) — a Vite build warning, not
  a bug; candidate for code-splitting later if load time ever matters.
- (Fixed 2026-12-18) Delivery vans now spawn from Workshops and Factories
  to shops via `TrafficSystem.sampleTrips`. Visual only; not yet checked
  in a live browser session.

## Where to pick up next

No specific next task was queued when this session ended — the last
four items above (Market Stall, left-hand driving, rent control,
bulldoze confirm + roof fix) were the most recent requests, and all are
verified working. Natural next candidates, in rough order of likely
value: a first Vitest suite around the
economy/tenant logic, or picking something off the stretch-goal list in
README.md.
