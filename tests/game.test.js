import { describe, it, expect } from 'vitest';
import { Game, CASH_MILESTONES } from '../src/engine/Game.js';
import { buildingsById } from '../src/data/buildings.js';

describe('repairDuplicateTenantHomes', () => {
  it('strips a tenant from any building that is not their actual home', () => {
    const game = new Game({ startingCash: 1000, gridStart: 20, gridMax: 40, ticksPerGameDay: 60, debug: false });
    const realHomeId = game.world.placeBuilding(0, 0, 'cottage');
    const staleHomeId = game.world.placeBuilding(2, 0, 'cottage');
    const realHome = game.world.buildings.get(realHomeId);
    const staleHome = game.world.buildings.get(staleHomeId);
    const tenant = game.tenantSystem.createTenant(realHomeId);
    realHome.tenantIds.push(tenant.id);
    staleHome.tenantIds.push(tenant.id); // simulates the historical duplicate-reference bug

    game.repairDuplicateTenantHomes();

    expect(realHome.tenantIds).toEqual([tenant.id]);
    expect(staleHome.tenantIds).toEqual([]);
  });

  it('leaves correctly-homed tenants untouched', () => {
    const game = new Game({ startingCash: 1000, gridStart: 20, gridMax: 40, ticksPerGameDay: 60, debug: false });
    const homeId = game.world.placeBuilding(0, 0, 'cottage');
    const home = game.world.buildings.get(homeId);
    const tenant = game.tenantSystem.createTenant(homeId);
    home.tenantIds.push(tenant.id);

    game.repairDuplicateTenantHomes();

    expect(home.tenantIds).toEqual([tenant.id]);
  });

  it('runs automatically on deserialize so loaded saves self-heal', () => {
    const game = new Game({ startingCash: 1000, gridStart: 20, gridMax: 40, ticksPerGameDay: 60, debug: false });
    const realHomeId = game.world.placeBuilding(0, 0, 'cottage');
    const staleHomeId = game.world.placeBuilding(2, 0, 'cottage');
    const realHome = game.world.buildings.get(realHomeId);
    const staleHome = game.world.buildings.get(staleHomeId);
    const tenant = game.tenantSystem.createTenant(realHomeId);
    realHome.tenantIds.push(tenant.id);
    staleHome.tenantIds.push(tenant.id);

    const data = game.serialize();
    const reloaded = new Game({ startingCash: 1000, gridStart: 20, gridMax: 40, ticksPerGameDay: 60, debug: false });
    reloaded.deserialize(data);

    const reloadedRealHome = reloaded.world.buildings.get(realHomeId);
    const reloadedStaleHome = reloaded.world.buildings.get(staleHomeId);
    expect(reloadedRealHome.tenantIds).toEqual([tenant.id]);
    expect(reloadedStaleHome.tenantIds).toEqual([]);
  });
});

describe('repairDuplicateTenantJobs', () => {
  it('strips a tenant from any workplace that is not their actual job', () => {
    const game = new Game({ startingCash: 1000, gridStart: 20, gridMax: 40, ticksPerGameDay: 60, debug: false });
    const realJobId = game.world.placeBuilding(0, 0, 'cornerShop');
    const staleJobId = game.world.placeBuilding(3, 0, 'cornerShop');
    const realJob = game.world.buildings.get(realJobId);
    const staleJob = game.world.buildings.get(staleJobId);
    const tenant = game.tenantSystem.createTenant('b99');
    tenant.jobId = realJobId;
    realJob.jobTenantIds.push(tenant.id);
    staleJob.jobTenantIds.push(tenant.id); // simulates the historical duplicate-reference bug

    game.repairDuplicateTenantJobs();

    expect(realJob.jobTenantIds).toEqual([tenant.id]);
    expect(staleJob.jobTenantIds).toEqual([]);
  });

  it('leaves correctly-employed tenants untouched', () => {
    const game = new Game({ startingCash: 1000, gridStart: 20, gridMax: 40, ticksPerGameDay: 60, debug: false });
    const jobId = game.world.placeBuilding(0, 0, 'cornerShop');
    const job = game.world.buildings.get(jobId);
    const tenant = game.tenantSystem.createTenant('b99');
    tenant.jobId = jobId;
    job.jobTenantIds.push(tenant.id);

    game.repairDuplicateTenantJobs();

    expect(job.jobTenantIds).toEqual([tenant.id]);
  });

  it('runs automatically on deserialize so loaded saves self-heal', () => {
    const game = new Game({ startingCash: 1000, gridStart: 20, gridMax: 40, ticksPerGameDay: 60, debug: false });
    const realJobId = game.world.placeBuilding(0, 0, 'cornerShop');
    const staleJobId = game.world.placeBuilding(3, 0, 'cornerShop');
    const realJob = game.world.buildings.get(realJobId);
    const staleJob = game.world.buildings.get(staleJobId);
    const tenant = game.tenantSystem.createTenant('b99');
    tenant.jobId = realJobId;
    realJob.jobTenantIds.push(tenant.id);
    staleJob.jobTenantIds.push(tenant.id);

    const data = game.serialize();
    const reloaded = new Game({ startingCash: 1000, gridStart: 20, gridMax: 40, ticksPerGameDay: 60, debug: false });
    reloaded.deserialize(data);

    const reloadedRealJob = reloaded.world.buildings.get(realJobId);
    const reloadedStaleJob = reloaded.world.buildings.get(staleJobId);
    expect(reloadedRealJob.jobTenantIds).toEqual([tenant.id]);
    expect(reloadedStaleJob.jobTenantIds).toEqual([]);
  });
});

describe('listAllTenants', () => {
  it('lists every current tenant with their home, job status and happiness, regardless of payment standing', () => {
    const game = new Game({ startingCash: 1000, gridStart: 20, gridMax: 40, ticksPerGameDay: 60, debug: false });
    const homeId = game.world.placeBuilding(0, 0, 'cottage');
    const jobId = game.world.placeBuilding(3, 0, 'cornerShop');
    const home = game.world.buildings.get(homeId);
    const t = game.tenantSystem.createTenant(homeId);
    t.happiness = 72;
    t.jobId = jobId;
    home.tenantIds.push(t.id);

    const roster = game.listAllTenants();

    expect(roster).toHaveLength(1);
    expect(roster[0]).toMatchObject({
      id: t.id,
      name: t.name,
      homeId,
      happiness: 72,
    });
    expect(roster[0].homeName).toContain('Cottage');
    expect(roster[0].jobStatus).toContain('Corner Shop');
  });

  it("labels a jobless, non-commuting tenant's status as Jobless", () => {
    const game = new Game({ startingCash: 1000, gridStart: 20, gridMax: 40, ticksPerGameDay: 60, debug: false });
    const homeId = game.world.placeBuilding(0, 0, 'cottage');
    const home = game.world.buildings.get(homeId);
    const t = game.tenantSystem.createTenant(homeId);
    home.tenantIds.push(t.id);

    expect(game.listAllTenants()[0].jobStatus).toBe('Jobless');
  });

  it('labels a commuting tenant as Commuting even though jobId is null', () => {
    const game = new Game({ startingCash: 1000, gridStart: 20, gridMax: 40, ticksPerGameDay: 60, debug: false });
    const homeId = game.world.placeBuilding(0, 0, 'cottage');
    const home = game.world.buildings.get(homeId);
    const t = game.tenantSystem.createTenant(homeId);
    t.commuting = true;
    home.tenantIds.push(t.id);

    expect(game.listAllTenants()[0].jobStatus).toBe('Commuting');
  });
});

describe('listOccupants', () => {
  it('groups every occupied home with its tenants, skipping vacant homes', () => {
    const game = new Game({ startingCash: 1000, gridStart: 20, gridMax: 40, ticksPerGameDay: 60, debug: false });
    const occupiedId = game.world.placeBuilding(0, 0, 'cottage');
    const vacantId = game.world.placeBuilding(2, 0, 'cottage');
    const occupied = game.world.buildings.get(occupiedId);
    const t = game.tenantSystem.createTenant(occupiedId);
    occupied.tenantIds.push(t.id);

    const occupants = game.listOccupants();

    expect(occupants).toHaveLength(1);
    expect(occupants[0].building.id).toBe(occupiedId);
    expect(occupants[0].tenants).toEqual([{ id: t.id, name: t.name }]);
    expect(occupants.some((o) => o.building.id === vacantId)).toBe(false);
  });
});

describe('migration tracking', () => {
  it('counts a move-in announced via announceMoveIn', () => {
    const game = new Game({ startingCash: 1000, gridStart: 20, gridMax: 40, ticksPerGameDay: 60, debug: false });
    const homeId = game.world.placeBuilding(0, 0, 'cottage');
    const home = game.world.buildings.get(homeId);
    const t = game.tenantSystem.createTenant(homeId);
    home.tenantIds.push(t.id);

    game.announceMoveIn(t.id);

    expect(game.weekAccumMoveIns).toBe(1);
    expect(game.weekAccumMoveOuts).toBe(0);
  });

  it('counts every resident as a move-out when their building is bulldozed', () => {
    const game = new Game({ startingCash: 1000, gridStart: 20, gridMax: 40, ticksPerGameDay: 60, debug: false });
    const homeId = game.world.placeBuilding(0, 0, 'cottage');
    const home = game.world.buildings.get(homeId);
    const a = game.tenantSystem.createTenant(homeId);
    const b = game.tenantSystem.createTenant(homeId);
    home.tenantIds.push(a.id, b.id);

    game.bulldozeBuilding(homeId);

    expect(game.weekAccumMoveOuts).toBe(2);
  });

  it('counts a hand-picked eviction as a move-out', () => {
    const game = new Game({ startingCash: 1000, gridStart: 20, gridMax: 40, ticksPerGameDay: 60, debug: false });
    const homeId = game.world.placeBuilding(0, 0, 'cottage');
    const home = game.world.buildings.get(homeId);
    const t = game.tenantSystem.createTenant(homeId);
    home.tenantIds.push(t.id);

    game.evictTenant(t.id);

    expect(game.weekAccumMoveOuts).toBe(1);
  });

  it('counts a bulk arrears eviction as a move-out per tenant evicted', () => {
    const game = new Game({ startingCash: 1000, gridStart: 20, gridMax: 40, ticksPerGameDay: 60, debug: false });
    const homeId = game.world.placeBuilding(0, 0, 'cottage');
    const home = game.world.buildings.get(homeId);
    const inArrears = game.tenantSystem.createTenant(homeId);
    inArrears.inArrears = true;
    const paidUp = game.tenantSystem.createTenant(homeId);
    home.tenantIds.push(inArrears.id, paidUp.id);

    game.evictBuilding(homeId);

    expect(game.weekAccumMoveOuts).toBe(1);
    expect(home.tenantIds).toEqual([paidUp.id]);
  });

  it('rolls move-ins/move-outs into the weekly history and report, then resets for the next week', () => {
    const game = new Game({ startingCash: 1000, gridStart: 20, gridMax: 40, ticksPerGameDay: 60, debug: false });
    const homeId = game.world.placeBuilding(0, 0, 'cottage');
    const home = game.world.buildings.get(homeId);
    const stays = game.tenantSystem.createTenant(homeId);
    const leaves = game.tenantSystem.createTenant(homeId);
    home.tenantIds.push(stays.id, leaves.id);
    game.announceMoveIn(stays.id);
    game.announceMoveIn(leaves.id);
    game.evictTenant(leaves.id);

    game.runRentDay();

    const week = game.weeklyHistory.at(-1);
    expect(week.moveIns).toBe(2);
    expect(week.moveOuts).toBe(1);
    expect(week.netMigration).toBe(1);
    expect(game.pendingWeeklyReport.moveIns).toBe(2);
    expect(game.pendingWeeklyReport.moveOuts).toBe(1);
    expect(game.pendingWeeklyReport.netMigration).toBe(1);
    expect(game.weekAccumMoveIns).toBe(0);
    expect(game.weekAccumMoveOuts).toBe(0);
  });
});

describe('checkCashMilestones', () => {
  it('fires a toast exactly once when cash first crosses a milestone', () => {
    const game = new Game({ startingCash: 0, gridStart: 20, gridMax: 40, ticksPerGameDay: 60, debug: false });
    game.cash = 25000;

    game.checkCashMilestones();
    expect(game.cashMilestonesReached.has(25000)).toBe(true);
    expect(game.toasts.some((t) => t.text === 'Milestone: £25,000 in the bank!')).toBe(true);

    game.toasts = [];
    game.checkCashMilestones();
    expect(game.toasts.length).toBe(0);
  });

  it('never re-fires a milestone after cash drops back below it', () => {
    const game = new Game({ startingCash: 0, gridStart: 20, gridMax: 40, ticksPerGameDay: 60, debug: false });
    game.cash = 25000;
    game.checkCashMilestones();
    expect(game.cashMilestonesReached.has(25000)).toBe(true);

    game.cash = 1000;
    game.toasts = [];
    game.checkCashMilestones();
    expect(game.toasts.length).toBe(0);

    game.cash = 25000;
    game.toasts = [];
    game.checkCashMilestones();
    expect(game.toasts.length).toBe(0);
    expect(game.cashMilestonesReached.has(25000)).toBe(true);
  });

  it('fires every milestone crossed at once, in a single pass', () => {
    const game = new Game({ startingCash: 0, gridStart: 20, gridMax: 40, ticksPerGameDay: 60, debug: false });
    game.cash = 100000;

    game.checkCashMilestones();

    expect(game.cashMilestonesReached.has(25000)).toBe(true);
    expect(game.cashMilestonesReached.has(50000)).toBe(true);
    expect(game.cashMilestonesReached.has(75000)).toBe(true);
    expect(game.cashMilestonesReached.has(100000)).toBe(true);
    expect(game.cashMilestonesReached.has(250000)).toBe(false);
    // pushToast caps the toast stack at 3, so only the last 3 of the 4
    // milestones crossed in this single pass are still queued — the
    // reached-set above is the real source of truth, not the toast count.
    expect(game.toasts.length).toBe(3);
    expect(game.toasts.map((t) => t.text)).toEqual([
      'Milestone: £50,000 in the bank!',
      'Milestone: £75,000 in the bank!',
      'Milestone: £100,000 in the bank!',
    ]);
  });

  it('excludes an outstanding loan balance from the cash counted toward a milestone', () => {
    const game = new Game({ startingCash: 0, gridStart: 20, gridMax: 40, ticksPerGameDay: 60, debug: false });
    game.cash = 30000;
    game.loan = { principal: 20000, rate: 0.1, termWeeks: 20, weeksRemaining: 20, weeklyPayment: 1000, totalRepayment: 22000 };

    game.checkCashMilestones();

    // Owed balance (1000 * 20 = 20000) brings net cash to 10000 — below 25000.
    expect(game.cashMilestonesReached.has(25000)).toBe(false);
    expect(game.toasts.length).toBe(0);
  });

  it('round-trips reached milestones through serialize/deserialize without re-firing', () => {
    const game = new Game({ startingCash: 0, gridStart: 20, gridMax: 40, ticksPerGameDay: 60, debug: false });
    game.cash = 25000;
    game.checkCashMilestones();
    const data = game.serialize();

    const reloaded = new Game({ startingCash: 0, gridStart: 20, gridMax: 40, ticksPerGameDay: 60, debug: false });
    reloaded.deserialize(data);
    reloaded.toasts = [];
    reloaded.checkCashMilestones();

    expect(reloaded.cashMilestonesReached.has(25000)).toBe(true);
    expect(reloaded.toasts.length).toBe(0);
  });

  it('backfills already-passed milestones silently for a save that predates this feature', () => {
    const game = new Game({ startingCash: 0, gridStart: 20, gridMax: 40, ticksPerGameDay: 60, debug: false });
    game.cash = 60000;
    const data = game.serialize();
    delete data.cashMilestonesReached; // simulate an older save shape

    const reloaded = new Game({ startingCash: 0, gridStart: 20, gridMax: 40, ticksPerGameDay: 60, debug: false });
    reloaded.deserialize(data);

    expect(reloaded.cashMilestonesReached.has(25000)).toBe(true);
    expect(reloaded.cashMilestonesReached.has(50000)).toBe(true);
    expect(reloaded.cashMilestonesReached.has(75000)).toBe(false);
    expect(reloaded.toasts.some((t) => /^Milestone:/.test(t.text))).toBe(false);
  });

  it('has a sensible escalating ladder', () => {
    expect(CASH_MILESTONES).toEqual([25000, 50000, 75000, 100000, 250000, 500000, 1000000]);
  });
});

describe('business rates (Silver coin)', () => {
  // marketStall needs no power/water (power:0, water:0), so runDay()'s own
  // refreshUtilities() call can't reset the connected/powered/watered flags
  // forced below back to false — a building with real power/water demand
  // (e.g. cornerShop) would otherwise get un-served the moment runDay runs,
  // since there's no real generator/pump house in this minimal test setup.
  function placeServedCommercial(game, buildingId = 'marketStall') {
    const id = game.world.placeBuilding(0, 0, buildingId);
    const b = game.world.buildings.get(id);
    b.connected = true;
    b.powered = true;
    b.watered = true;
    return { id, b };
  }

  it('accrues 4x the weekly rate as a Silver coin on the building\'s own due day (derived from its id)', () => {
    const game = new Game({ startingCash: 1000, gridStart: 20, gridMax: 40, ticksPerGameDay: 60, debug: false });
    const { id, b } = placeServedCommercial(game); // first building placed always gets id 'b1', due offset 1 % 28 = 1

    game.runDay(); // gameDay 0 -> 1, matches offset 1

    expect(b.rateOwed).toBe(buildingsById.marketStall.income * 4);
    expect(game.coinBubbles.get(id)).toEqual({ type: 'rate', amount: buildingsById.marketStall.income * 4, late: false, arrears: false });
  });

  it('does not accrue before the 28-day cycle comes round', () => {
    const game = new Game({ startingCash: 1000, gridStart: 20, gridMax: 40, ticksPerGameDay: 60, debug: false });
    const { b } = placeServedCommercial(game);

    game.runDay(); // day 1: due, accrues
    expect(b.rateOwed).toBeGreaterThan(0);
    const owedAfterFirstDue = b.rateOwed;

    for (let i = 0; i < 27; i++) game.runDay(); // days 2..28: not due again yet (next due is day 29)
    expect(b.rateOwed).toBe(owedAfterFirstDue); // unchanged — not re-accrued, and not collected either
  });

  it('does not stack a second amount on top of an uncollected one, then accrues again once collected and the next cycle comes round', () => {
    const game = new Game({ startingCash: 1000, gridStart: 20, gridMax: 40, ticksPerGameDay: 60, debug: false });
    const { id, b } = placeServedCommercial(game);

    game.runDay(); // day 1: due
    const firstAmount = b.rateOwed;
    game.collectCoin(id); // collect it — rateOwed back to 0
    expect(b.rateOwed).toBe(0);

    for (let i = 0; i < 27; i++) game.runDay(); // days 2..28
    expect(b.rateOwed).toBe(0); // next due day is day 29, not yet
    game.runDay(); // day 29 = 1 % 28, due again
    expect(b.rateOwed).toBe(firstAmount);
  });

  it('collectCoin pays a Silver coin in full, with no fee and no effect on the rent combo', () => {
    const game = new Game({ startingCash: 1000, gridStart: 20, gridMax: 40, ticksPerGameDay: 60, debug: false });
    game.goalSystem.current = null; // isolate this test from the scripted goal chain's own cash rewards
    const { id, b } = placeServedCommercial(game);
    b.rateOwed = 500;
    game.rebuildCoinBubbles();
    const cashBefore = game.cash;

    const amount = game.collectCoin(id);

    expect(amount).toBe(500);
    expect(game.cash).toBe(cashBefore + 500);
    expect(game.combo).toBe(0);
    expect(game.weekAccumCommerce).toBe(500);
    expect(game.coinBubbles.has(id)).toBe(false);
  });

  it('collectAll applies rent\'s 5% fee and business rates\' 7.5% fee separately in one sweep', () => {
    const game = new Game({ startingCash: 1000, gridStart: 20, gridMax: 40, ticksPerGameDay: 60, debug: false });
    game.goalSystem.current = null; // isolate this test from the scripted goal chain's own cash rewards
    const homeId = game.world.placeBuilding(0, 0, 'cottage');
    const home = game.world.buildings.get(homeId);
    const tenant = game.tenantSystem.createTenant(homeId);
    tenant.rentOwed = 100;
    tenant.rentDue = true;
    home.tenantIds.push(tenant.id);
    const { id: rateId, b: rateBuilding } = placeServedCommercial(game, 'marketStall');
    rateBuilding.rateOwed = 200;
    game.rebuildCoinBubbles();

    const result = game.collectAll();

    const expectedRentNet = 100 - Math.round(100 * 0.05);
    const expectedRateNet = 200 - Math.round(200 * 0.075);
    expect(result.total).toBe(expectedRentNet + expectedRateNet);
    expect(result.fee).toBe(Math.round(100 * 0.05) + Math.round(200 * 0.075));
    expect(result.count).toBe(2);
    expect(game.weekAccumIncome).toBe(expectedRentNet);
    expect(game.weekAccumCommerce).toBe(expectedRateNet);
    expect(game.coinBubbles.size).toBe(0);
    expect(rateBuilding.rateOwed).toBe(0);
  });

  it('does not count a rates-only Collect All toward the "collect your first rent" tracker', () => {
    const game = new Game({ startingCash: 1000, gridStart: 20, gridMax: 40, ticksPerGameDay: 60, debug: false });
    const { b } = placeServedCommercial(game);
    b.rateOwed = 200;
    game.rebuildCoinBubbles();

    game.collectAll();

    expect(game.rentClicksCollected).toBe(0);
  });
});

describe('"Build a road" goal (g1)', () => {
  it('does not complete on a fresh city — the 4 permanent border-stub road tiles do not count', () => {
    const game = new Game({ startingCash: 1000, gridStart: 20, gridMax: 40, ticksPerGameDay: 60, debug: false });
    game.checkGoal();
    expect(game.goalSystem.completedIds).not.toContain('g1');
    expect(game.toasts.some((t) => /^Goal complete: Build a road\./.test(t.text))).toBe(false);
  });

  it('completes once the player places their own road tile', () => {
    const game = new Game({ startingCash: 1000, gridStart: 20, gridMax: 40, ticksPerGameDay: 60, debug: false });
    game.placeRoadLine([[5, 5]], 'street');
    game.checkGoal();
    expect(game.goalSystem.completedIds).toContain('g1');
    expect(game.toasts.some((t) => /^Goal complete: Build a road\./.test(t.text))).toBe(true);
  });
});

describe('tierProgress', () => {
  it('reports the population gap for a fresh city still at tier 1 (Hamlet)', () => {
    const game = new Game({ startingCash: 1000, gridStart: 20, gridMax: 40, ticksPerGameDay: 60, debug: false });
    const text = game.tierProgress();
    expect(text).toMatch(/^To reach Village tier:/);
    expect(text).toMatch(/20 more population/);
    expect(text).toMatch(/build a Corner Shop/);
  });

  it('drops a requirement from the gap list once it is met', () => {
    const game = new Game({ startingCash: 1000, gridStart: 20, gridMax: 40, ticksPerGameDay: 60, debug: false });
    game.world.placeBuilding(0, 0, 'cornerShop');
    const text = game.tierProgress();
    expect(text).not.toMatch(/Corner Shop/);
    expect(text).toMatch(/20 more population/);
  });

  it('returns null once already at the top tier', () => {
    const game = new Game({ startingCash: 1000, gridStart: 20, gridMax: 40, ticksPerGameDay: 60, debug: false });
    game.tier = 5;
    expect(game.tierProgress()).toBeNull();
  });
});

describe('bulldozeBuilding tenant relocation', () => {
  it('relocates a happy tenant to another vacant home instead of evicting them', () => {
    const game = new Game({ startingCash: 1000, gridStart: 20, gridMax: 40, ticksPerGameDay: 60, debug: false });
    const homeId = game.world.placeBuilding(0, 0, 'cottage');
    const home = game.world.buildings.get(homeId);
    home.connected = true; home.powered = true; home.watered = true;
    const otherId = game.world.placeBuilding(2, 0, 'cottage');
    const other = game.world.buildings.get(otherId);
    other.connected = true; other.powered = true; other.watered = true;
    const tenant = game.tenantSystem.createTenant(homeId);
    tenant.happiness = 75;
    home.tenantIds.push(tenant.id);

    game.bulldozeBuilding(homeId);

    expect(game.tenantSystem.tenants.has(tenant.id)).toBe(true);
    expect(tenant.homeId).toBe(otherId);
    expect(other.tenantIds).toContain(tenant.id);
    expect(game.weekAccumMoveOuts).toBe(0);
    expect(game.toasts.some((t) => /relocated/.test(t.text))).toBe(true);
  });

  it('evicts an unhappy tenant (<=60%) rather than relocating them', () => {
    const game = new Game({ startingCash: 1000, gridStart: 20, gridMax: 40, ticksPerGameDay: 60, debug: false });
    const homeId = game.world.placeBuilding(0, 0, 'cottage');
    const home = game.world.buildings.get(homeId);
    home.connected = true; home.powered = true; home.watered = true;
    const otherId = game.world.placeBuilding(2, 0, 'cottage');
    const other = game.world.buildings.get(otherId);
    other.connected = true; other.powered = true; other.watered = true;
    const tenant = game.tenantSystem.createTenant(homeId);
    tenant.happiness = 50;
    home.tenantIds.push(tenant.id);

    game.bulldozeBuilding(homeId);

    expect(game.tenantSystem.tenants.has(tenant.id)).toBe(false);
    expect(other.tenantIds).not.toContain(tenant.id);
    expect(game.weekAccumMoveOuts).toBe(1);
    expect(game.toasts.some((t) => /left town/.test(t.text))).toBe(true);
  });

  it('falls back to leaving town when a happy tenant has no vacancy to relocate to', () => {
    const game = new Game({ startingCash: 1000, gridStart: 20, gridMax: 40, ticksPerGameDay: 60, debug: false });
    const homeId = game.world.placeBuilding(0, 0, 'cottage');
    const home = game.world.buildings.get(homeId);
    home.connected = true; home.powered = true; home.watered = true;
    const tenant = game.tenantSystem.createTenant(homeId);
    tenant.happiness = 90;
    home.tenantIds.push(tenant.id);

    game.bulldozeBuilding(homeId);

    expect(game.tenantSystem.tenants.has(tenant.id)).toBe(false);
    expect(game.weekAccumMoveOuts).toBe(1);
  });
});
