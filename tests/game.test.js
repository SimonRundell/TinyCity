import { describe, it, expect } from 'vitest';
import { Game } from '../src/engine/Game.js';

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
