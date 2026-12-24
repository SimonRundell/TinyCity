import { describe, it, expect } from 'vitest';
import { World } from '../src/engine/World.js';
import { TenantSystem } from '../src/engine/Sim/Tenants.js';
import { TrafficSystem } from '../src/engine/Sim/Traffic.js';

/** A ticks/ticksPerDay/scale combo small enough that owed trip counters stay well under 1, so sampleTrips never tries to spawn a vehicle (which would need real road connectivity). */
const TINY_SHARE = { ticks: 0.01, ticksPerDay: 60 };

function makeWorkerCity(worldSize = 20) {
  const world = new World(worldSize, worldSize);
  const tenantSystem = new TenantSystem();
  const homeId = world.placeBuilding(0, 0, 'cottage');
  const jobId = world.placeBuilding(5, 0, 'cornerShop');
  const tenant = tenantSystem.createTenant(homeId);
  tenant.jobId = jobId;
  return { world, tenantSystem, homeId, jobId };
}

describe('TrafficSystem transit reduction', () => {
  it('reduces city-wide commuter trips when a Tube Station exists', () => {
    const { world, tenantSystem } = makeWorkerCity();
    const baseline = new TrafficSystem(world);
    baseline.sampleTrips(tenantSystem, TINY_SHARE.ticks, TINY_SHARE.ticksPerDay);

    world.placeBuilding(10, 10, 'tubeStation');
    const withTube = new TrafficSystem(world);
    withTube.sampleTrips(tenantSystem, TINY_SHARE.ticks, TINY_SHARE.ticksPerDay);

    expect(withTube.owed.commuter).toBeLessThan(baseline.owed.commuter);
    expect(withTube.owed.commuter).toBeCloseTo(baseline.owed.commuter * 0.85, 10);
  });

  it('caps the Tube Station city-wide reduction at 40% even with many stations', () => {
    const { world, tenantSystem } = makeWorkerCity();
    for (let i = 0; i < 10; i++) world.placeBuilding(10 + i, 10, 'tubeStation');
    const traffic = new TrafficSystem(world);
    traffic.sampleTrips(tenantSystem, TINY_SHARE.ticks, TINY_SHARE.ticksPerDay);

    const baselineWorld = new World(20, 20);
    const baselineTenants = new TenantSystem();
    const baselineHome = baselineWorld.placeBuilding(0, 0, 'cottage');
    const baselineJob = baselineWorld.placeBuilding(5, 0, 'cornerShop');
    const baselineTenant = baselineTenants.createTenant(baselineHome);
    baselineTenant.jobId = baselineJob;
    const baseline = new TrafficSystem(baselineWorld);
    baseline.sampleTrips(baselineTenants, TINY_SHARE.ticks, TINY_SHARE.ticksPerDay);

    expect(traffic.owed.commuter).toBeCloseTo(baseline.owed.commuter * 0.6, 10);
  });

  it('only reduces trips for a home within a Tram Station radius', () => {
    const world = new World(20, 20);
    const tenantSystem = new TenantSystem();
    const nearHomeId = world.placeBuilding(0, 0, 'cottage');
    const farHomeId = world.placeBuilding(19, 19, 'cottage');
    // A separate, far-from-the-tram job for each tenant, so only the home
    // side of each trip is in play — isolates the home-side coverage check
    // from the job-side one covered by the next test.
    const nearJobId = world.placeBuilding(19, 0, 'cornerShop');
    const farJobId = world.placeBuilding(0, 19, 'cornerShop');

    const nearTenant = tenantSystem.createTenant(nearHomeId);
    nearTenant.jobId = nearJobId;
    const farTenant = tenantSystem.createTenant(farHomeId);
    farTenant.jobId = farJobId;

    const baseline = new TrafficSystem(world);
    baseline.sampleTrips(tenantSystem, TINY_SHARE.ticks, TINY_SHARE.ticksPerDay);

    world.placeBuilding(2, 2, 'tramStation'); // radius 6, within reach of nearHome, not farHome
    const withTram = new TrafficSystem(world);
    withTram.sampleTrips(tenantSystem, TINY_SHARE.ticks, TINY_SHARE.ticksPerDay);

    // One of the two workers' trips is discounted to 0.35x, the other stays
    // at 1x, so the total should fall to (0.35 + 1) / 2 = 0.675 of baseline.
    expect(withTram.owed.commuter).toBeCloseTo(baseline.owed.commuter * 0.675, 10);
  });

  it('also reduces commuter trips when the Tram Station is near the workplace instead of home', () => {
    const { world, tenantSystem } = makeWorkerCity(); // home at (0,0), job at (5,0)
    const baseline = new TrafficSystem(world);
    baseline.sampleTrips(tenantSystem, TINY_SHARE.ticks, TINY_SHARE.ticksPerDay);

    world.placeBuilding(6, 1, 'tramStation'); // radius 6, nowhere near home, well within reach of the job
    const withTram = new TrafficSystem(world);
    withTram.sampleTrips(tenantSystem, TINY_SHARE.ticks, TINY_SHARE.ticksPerDay);

    expect(withTram.owed.commuter).toBeCloseTo(baseline.owed.commuter * 0.35, 10);
  });
});
