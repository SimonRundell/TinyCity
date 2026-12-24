import { describe, it, expect, beforeEach } from 'vitest';
import { World } from '../src/engine/World.js';
import { TenantSystem } from '../src/engine/Sim/Tenants.js';
import { nearestRoadToBuilding } from '../src/engine/Sim/Pathfinding.js';
import { buildingsById } from '../src/data/buildings.js';
import {
  recomputeHappiness,
  recomputeUtilities,
  accrueDailyRent,
  ageUnpaidRent,
  decayUnpaidRentContinuous,
  markRentDue,
  collectTenantRent,
  weeklyUpkeep,
  weeklyCommercialIncome,
  LOCAL_ONLY_FACTOR,
  countUnserved,
  computeCapacityDemand,
  computeInterestRate,
  INTEREST_RATE_MIN,
  INTEREST_RATE_MAX,
  computeCostIndex,
  COST_INDEX_SWING,
  computeMoveInChance,
  MOVE_IN_CHANCE_MIN,
  MOVE_IN_CHANCE_MAX,
  RENT_LEVEL_MIN,
  RENT_LEVEL_MAX,
} from '../src/engine/Sim/Economy.js';

/**
 * Enumerates grid offsets within Chebyshev distance `radius` of the origin
 * (excluding the origin and its four direct neighbours, reserved for the
 * plant's own road connection), so utility-capacity tests stay correct
 * however `radius`/`supply` are tuned in buildings.js.
 */
function pointsWithinRadius(radius, count) {
  const reserved = new Set(['1,0', '-1,0', '0,1', '0,-1']);
  const pts = [];
  for (let dz = -radius; dz <= radius && pts.length < count; dz++) {
    for (let dx = -radius; dx <= radius && pts.length < count; dx++) {
      if (dx === 0 && dz === 0) continue;
      if (reserved.has(`${dx},${dz}`)) continue;
      if (Math.max(Math.abs(dx), Math.abs(dz)) <= radius) pts.push([dx, dz]);
    }
  }
  return pts;
}

/** Builds a world with a generator/pump at the origin and one connected cottage. */
function makeConnectedCity() {
  const world = new World(24, 48);
  world.tiles.clear();
  world.placeRoad(0, 0);
  world.placeRoad(1, 0);
  world.placeBuilding(0, 1, 'generator');
  world.placeBuilding(1, 1, 'pumpHouse');
  const cottageId = world.placeBuilding(2, 0, 'cottage');
  world.recomputeConnectivity();
  return { world, cottageId };
}

describe('recomputeUtilities', () => {
  it('powers and waters a building within range of connected plants', () => {
    const { world, cottageId } = makeConnectedCity();
    recomputeUtilities(world);
    const cottage = world.buildings.get(cottageId);
    expect(cottage.powered).toBe(true);
    expect(cottage.watered).toBe(true);
  });

  it('leaves a building unserved once its plant is out of radius', () => {
    const world = new World(24, 48);
    world.tiles.clear();
    const farX = buildingsById.generator.radius + 1;
    for (let x = 0; x <= farX; x++) world.placeRoad(x, 0);
    world.placeBuilding(0, 1, 'generator');
    const farCottageId = world.placeBuilding(farX, 1, 'cottage');
    world.recomputeConnectivity();
    recomputeUtilities(world);
    expect(world.buildings.get(farCottageId).powered).toBe(false);
  });

  it('serves the oldest building first once a plant is at capacity', () => {
    const world = new World(24, 48);
    world.tiles.clear();
    const { radius, supply } = buildingsById.generator;
    const capacityCount = Math.floor(supply / buildingsById.cottage.power);
    const gx = radius + 1;
    const gz = radius + 1; // keep the whole radius ring inside the 24x24 starting grid
    world.placeRoad(gx, gz - 1); // the generator's own road connection, outside the test ring
    world.placeBuilding(gx, gz, 'generator');
    world.recomputeConnectivity();
    // One more cottage than the plant can supply, all within its radius
    // (demand 1 power each). Insertion order decides who misses out, so the
    // last-placed one should be the one left unpowered.
    const offsets = pointsWithinRadius(radius, capacityCount + 1);
    const ids = offsets.map(([dx, dz]) => world.placeBuilding(gx + dx, gz + dz, 'cottage'));
    world.recomputeConnectivity();
    recomputeUtilities(world);
    const powered = ids.map((id) => world.buildings.get(id).powered);
    expect(powered.filter(Boolean).length).toBe(capacityCount);
    expect(powered[capacityCount]).toBe(false); // the last (newest) cottage misses out
  });

  it('knocks all power offline during a power cut', () => {
    const { world, cottageId } = makeConnectedCity();
    recomputeUtilities(world, { powerOut: true });
    expect(world.buildings.get(cottageId).powered).toBe(false);
  });

  it('counts unserved homes and workplaces, ignoring decor/utility', () => {
    const world = new World(24, 48);
    world.tiles.clear();
    world.placeRoad(0, 0);
    const cottageId = world.placeBuilding(0, 1, 'cottage'); // needs power+water, has neither
    world.recomputeConnectivity();
    recomputeUtilities(world);
    const { noPower, noWater } = countUnserved(world);
    expect(noPower).toBe(1);
    expect(noWater).toBe(0); // counted as noPower only, per countUnserved's else-if
    expect(world.buildings.get(cottageId).powered).toBe(false);
  });
});

describe('recomputeHappiness', () => {
  function citySetup() {
    const world = new World(24, 48);
    world.tiles.clear();
    // Generator/pump house sit 6 tiles from the cottage: within utility
    // radius (6) so power/water reach it, but past the noise radius (4) so
    // their own happiness penalty doesn't contaminate these assertions.
    for (let x = 0; x <= 5; x++) world.placeRoad(x, 0);
    world.placeBuilding(0, 1, 'generator');
    world.placeBuilding(1, 1, 'pumpHouse');
    const cottageId = world.placeBuilding(6, 0, 'cottage');
    world.recomputeConnectivity();
    recomputeUtilities(world);
    const tenants = new TenantSystem();
    const tenant = tenants.createTenant(cottageId);
    world.buildings.get(cottageId).tenantIds.push(tenant.id);
    return { world, tenants, tenant, cottageId };
  }

  const noJamTraffic = { jamOnHomeRoad: () => false };

  it('starts a jobless tenant at the base happiness of 50', () => {
    const { world, tenants, tenant } = citySetup();
    recomputeHappiness(world, tenants, noJamTraffic);
    expect(tenant.happiness).toBe(50);
    expect(tenant.moodReasons).toContain('no job');
  });

  it('rewards a job and a short commute', () => {
    const { world, tenants, tenant } = citySetup();
    tenant.jobId = 'b99';
    tenant.commuteMinutes = 30;
    recomputeHappiness(world, tenants, noJamTraffic);
    expect(tenant.happiness).toBe(50 + 15 + 5);
  });

  it('penalises a long commute', () => {
    const { world, tenants, tenant } = citySetup();
    tenant.jobId = 'b99';
    tenant.commuteMinutes = 400;
    recomputeHappiness(world, tenants, noJamTraffic);
    expect(tenant.happiness).toBe(50 + 15 - 10);
  });

  it('gives a commuter a smaller net boost than a local job, but still better than jobless', () => {
    const { world, tenants, tenant } = citySetup();
    tenant.commuting = true;
    recomputeHappiness(world, tenants, noJamTraffic);
    expect(tenant.happiness).toBe(50 + 10 - 8);
    expect(tenant.moodReasons).toContain('+10 commutes out of town for work');
    expect(tenant.moodReasons).toContain('-8 long commute out of town');
  });

  it('zeroes happiness when the home is disconnected from power', () => {
    const { world, tenants, tenant, cottageId } = citySetup();
    world.buildings.get(cottageId).powered = false;
    recomputeHappiness(world, tenants, noJamTraffic);
    expect(tenant.happiness).toBe(0);
    expect(tenant.moodReasons).toEqual(['home has no power']);
  });

  it('applies a penalty for rent set above standard', () => {
    const { world, tenants, tenant, cottageId } = citySetup();
    world.buildings.get(cottageId).rentLevel = 1.5;
    recomputeHappiness(world, tenants, noJamTraffic);
    expect(tenant.happiness).toBe(50 - 20); // (1.5-1)*40 = 20
  });

  it('applies a bonus for rent set below standard', () => {
    const { world, tenants, tenant, cottageId } = citySetup();
    world.buildings.get(cottageId).rentLevel = 0.5;
    recomputeHappiness(world, tenants, noJamTraffic);
    expect(tenant.happiness).toBe(50 + 20); // (1-0.5)*40 = 20
  });

  it('clamps happiness between 0 and 100', () => {
    const { world, tenants, tenant, cottageId } = citySetup();
    world.buildings.get(cottageId).rentLevel = 0; // +40 bonus, would push past 100
    tenant.jobId = 'b99';
    tenant.commuteMinutes = 30;
    recomputeHappiness(world, tenants, noJamTraffic);
    expect(tenant.happiness).toBeLessThanOrEqual(100);
  });

  it('gives the clinic/school-style bonus for any Service building nearby, not just Clinic and School', () => {
    const { world, tenants, tenant } = citySetup();
    world.placeBuilding(6, 1, 'theatre'); // 1 tile from the cottage at (6,0), well within its radius
    recomputeHappiness(world, tenants, noJamTraffic);
    expect(tenant.happiness).toBe(50 + 5);
    expect(tenant.moodReasons).toContain('+5 clinic/school nearby');
  });

  it('gives the park-style bonus for any Decor building nearby, not just Park/Fountain/Tree', () => {
    const { world, tenants, tenant } = citySetup();
    world.placeBuilding(6, 1, 'statue'); // 1 tile from the cottage at (6,0), within the flat 4-tile decor radius
    recomputeHappiness(world, tenants, noJamTraffic);
    expect(tenant.happiness).toBe(50 + 6);
    expect(tenant.moodReasons).toContain('+6 park nearby');
  });

  it('excludes an industrial Jobs building from the nearby-shop happiness bonus, same as Factory', () => {
    const { world, tenants, tenant } = citySetup();
    world.placeBuilding(6, 1, 'largeFactory');
    recomputeHappiness(world, tenants, noJamTraffic);
    expect(tenant.moodReasons).not.toContain('+8 shop nearby');
  });

  it('still gives the nearby-shop bonus for a non-industrial Jobs building', () => {
    const { world, tenants, tenant } = citySetup();
    world.placeBuilding(6, 1, 'cafe');
    recomputeHappiness(world, tenants, noJamTraffic);
    expect(tenant.moodReasons).toContain('+8 shop nearby');
  });
});

describe('rent cycle', () => {
  it('accrues a seventh of weekly rent per day, scaled by rent level and pay factor', () => {
    const world = new World(24, 48);
    world.tiles.clear();
    world.placeRoad(0, 0);
    world.placeRoad(1, 0);
    world.placeBuilding(0, 1, 'generator');
    world.placeBuilding(1, 1, 'pumpHouse');
    const cottageId = world.placeBuilding(2, 0, 'cottage');
    world.recomputeConnectivity();
    recomputeUtilities(world);
    const tenants = new TenantSystem();
    const tenant = tenants.createTenant(cottageId);
    world.buildings.get(cottageId).tenantIds.push(tenant.id);
    tenant.happiness = 80;
    tenant.jobId = 'b99'; // payFactor 1.0 at happiness >= 70 with a job

    accrueDailyRent(world, tenants);
    expect(tenant.rentOwed).toBeCloseTo((buildingsById.cottage.rent * 1 * 1.0) / 7, 5);
  });

  it('marks only tenants whose due day matches today', () => {
    const tenants = new TenantSystem();
    const a = tenants.createTenant('b1');
    const b = tenants.createTenant('b2');
    a.dueDay = 2;
    b.dueDay = 3;
    a.rentOwed = 10;
    b.rentOwed = 10;
    markRentDue(tenants, 2);
    expect(a.rentDue).toBe(true);
    expect(b.rentDue).toBe(false);
  });

  it('does not mark rent due below the half-pound threshold', () => {
    const tenants = new TenantSystem();
    const a = tenants.createTenant('b1');
    a.dueDay = 1;
    a.rentOwed = 0.1;
    markRentDue(tenants, 1);
    expect(a.rentDue).toBe(false);
  });

  it('counts days late and flags arrears after three days, without touching the balance itself', () => {
    const tenants = new TenantSystem();
    const t = tenants.createTenant('b1');
    t.rentDue = true;
    t.rentOwed = 100;

    ageUnpaidRent(tenants);
    expect(t.rentOwed).toBe(100);
    expect(t.lateDays).toBe(1);
    expect(t.inArrears).toBe(false);

    ageUnpaidRent(tenants);
    ageUnpaidRent(tenants);
    expect(t.lateDays).toBe(3);
    expect(t.inArrears).toBe(true);
    expect(t.arrearsDays).toBe(1);
  });

  it('leaves lateDays untouched for tenants who are not currently due', () => {
    const tenants = new TenantSystem();
    const t = tenants.createTenant('b1');
    t.rentDue = false;
    t.rentOwed = 50;
    ageUnpaidRent(tenants);
    expect(t.rentOwed).toBe(50);
    expect(t.lateDays).toBe(0);
  });

  it('decayUnpaidRentContinuous erodes a full day to the same 25% loss as the old one-shot jump, spread across smaller steps', () => {
    const tenants = new TenantSystem();
    const t = tenants.createTenant('b1');
    t.rentDue = true;
    t.rentOwed = 100;
    t.lateDays = 1; // already a day late, so it's eligible to erode

    // Ten equal steps covering one full day should compound to the same
    // result as a single day-sized step, within floating-point tolerance.
    for (let i = 0; i < 10; i++) decayUnpaidRentContinuous(tenants, 0.1);
    expect(t.rentOwed).toBeCloseTo(75);
  });

  it('decayUnpaidRentContinuous gives a tenant their first due day as a grace day', () => {
    const tenants = new TenantSystem();
    const t = tenants.createTenant('b1');
    t.rentDue = true;
    t.rentOwed = 100;
    t.lateDays = 0; // just became due today, hasn't aged a day yet
    decayUnpaidRentContinuous(tenants, 1);
    expect(t.rentOwed).toBe(100);
  });

  it('decayUnpaidRentContinuous leaves rent untouched for tenants who are not currently due', () => {
    const tenants = new TenantSystem();
    const t = tenants.createTenant('b1');
    t.rentDue = false;
    t.rentOwed = 50;
    t.lateDays = 2;
    decayUnpaidRentContinuous(tenants, 1);
    expect(t.rentOwed).toBe(50);
  });

  it('collecting rent zeroes the balance and clears arrears state', () => {
    const tenants = new TenantSystem();
    const t = tenants.createTenant('b1');
    t.rentOwed = 42;
    t.rentDue = true;
    t.lateDays = 3;
    t.inArrears = true;
    t.arrearsDays = 2;

    const collected = collectTenantRent(t);
    expect(collected).toBe(42);
    expect(t.rentOwed).toBe(0);
    expect(t.rentDue).toBe(false);
    expect(t.lateDays).toBe(0);
    expect(t.inArrears).toBe(false);
    expect(t.arrearsDays).toBe(0);
  });
});

describe('weeklyUpkeep', () => {
  it('sums building upkeep and per-tile road upkeep by road kind', () => {
    const world = new World(24, 48);
    world.tiles.clear();
    world.placeBuilding(0, 0, 'cottage');
    world.placeRoad(5, 5, 'street'); // upkeep 1
    world.placeRoad(5, 6, 'avenue'); // upkeep 3
    expect(weeklyUpkeep(world)).toBe(buildingsById.cottage.upkeep + 1 + 3);
  });
});

describe('weeklyCommercialIncome', () => {
  // The helper's own generator + pump house are connected/powered/watered
  // non-housing buildings too, so they always contribute this much income
  // on top of whatever the test building adds.
  const UTILITY_INCOME = buildingsById.generator.income + buildingsById.pumpHouse.income;

  /** A generator/pump house at the origin, plus one connected, powered and watered building of the given type. */
  function connectedCity(buildingId) {
    const world = new World(24, 48);
    world.tiles.clear();
    world.placeRoad(0, 0);
    world.placeRoad(1, 0);
    world.placeBuilding(0, 1, 'generator');
    world.placeBuilding(1, 1, 'pumpHouse');
    const id = world.placeBuilding(2, 0, buildingId);
    world.recomputeConnectivity();
    recomputeUtilities(world);
    return { world, id };
  }

  it('pays nothing extra for housing, which already earns its keep through tenant rent', () => {
    const { world } = connectedCity('cottage');
    expect(weeklyCommercialIncome(world, new Set())).toBe(UTILITY_INCOME);
  });

  it('pays a non-trade-dependent building its full income once connected, powered and watered', () => {
    const { world } = connectedCity('cornerShop');
    expect(weeklyCommercialIncome(world, new Set())).toBe(UTILITY_INCOME + buildingsById.cornerShop.income);
  });

  it('pays nothing for a building with no road connection', () => {
    const world = new World(24, 48);
    world.tiles.clear();
    world.placeBuilding(10, 10, 'cornerShop');
    expect(weeklyCommercialIncome(world, new Set())).toBe(0);
  });

  it('pays only the local-sales share of a trade-dependent building not reaching a border stub', () => {
    const { world } = connectedCity('workshop');
    const expected = UTILITY_INCOME + buildingsById.workshop.income * LOCAL_ONLY_FACTOR;
    expect(weeklyCommercialIncome(world, new Set())).toBeCloseTo(expected, 5);
  });

  it('pays a trade-dependent building its full income once its road reaches a border stub', () => {
    const { world, id } = connectedCity('workshop');
    const roadKey = nearestRoadToBuilding(world, world.buildings.get(id));
    expect(weeklyCommercialIncome(world, new Set([roadKey]))).toBe(UTILITY_INCOME + buildingsById.workshop.income);
  });

  it('sums income across several buildings', () => {
    const world = new World(24, 48);
    world.tiles.clear();
    for (let x = 0; x <= 5; x++) world.placeRoad(x, 0);
    world.placeBuilding(0, 1, 'generator');
    world.placeBuilding(1, 1, 'pumpHouse');
    world.placeBuilding(2, 1, 'cornerShop');
    world.placeBuilding(3, 1, 'marketStall');
    world.recomputeConnectivity();
    recomputeUtilities(world);
    const expected =
      buildingsById.generator.income + buildingsById.pumpHouse.income + buildingsById.cornerShop.income + buildingsById.marketStall.income;
    expect(weeklyCommercialIncome(world, new Set())).toBe(expected);
  });

  it('scales a commercial building income by its own rate level, same mechanic as housing rent', () => {
    const { world, id } = connectedCity('cornerShop');
    world.buildings.get(id).rentLevel = 1.5;
    const expected = UTILITY_INCOME + buildingsById.cornerShop.income * 1.5;
    expect(weeklyCommercialIncome(world, new Set())).toBe(expected);
  });

  it('applies the local-sales reduction after the rate level, not instead of it', () => {
    const { world, id } = connectedCity('workshop');
    world.buildings.get(id).rentLevel = 0.5;
    const expected = UTILITY_INCOME + buildingsById.workshop.income * 0.5 * LOCAL_ONLY_FACTOR;
    expect(weeklyCommercialIncome(world, new Set())).toBeCloseTo(expected, 5);
  });
});

describe('computeCapacityDemand', () => {
  it('reports zero demand and zero occupancy for an empty city', () => {
    const world = new World(24, 48);
    world.tiles.clear();
    const snapshot = computeCapacityDemand(world, new TenantSystem());
    expect(snapshot).toEqual({
      housingCapacity: 0,
      housingOccupied: 0,
      underoccupiedHomes: 0,
      jobCapacity: 0,
      jobOccupied: 0,
      jobVacancies: 0,
      unemployedTenants: 0,
      avgHappiness: 100,
      powerSupply: 0,
      powerDemand: 0,
      waterSupply: 0,
      waterDemand: 0,
    });
  });

  it('sums housing capacity separately from job capacity (jobs category and utility both count as jobs)', () => {
    const world = new World(24, 48);
    world.tiles.clear();
    world.placeBuilding(0, 0, 'cottage'); // housing, capacity 2
    world.placeBuilding(2, 0, 'cornerShop'); // jobs, capacity 3
    world.placeBuilding(4, 0, 'generator'); // utility, capacity 2 (employs)
    const snapshot = computeCapacityDemand(world, new TenantSystem());
    expect(snapshot.housingCapacity).toBe(buildingsById.cottage.capacity);
    expect(snapshot.jobCapacity).toBe(buildingsById.cornerShop.capacity + buildingsById.generator.capacity);
  });

  it('counts power/water demand from every building that needs it, regardless of whether it is served', () => {
    const world = new World(24, 48);
    world.tiles.clear();
    world.placeBuilding(0, 0, 'cottage'); // power 1, water 1, unserved (no plant built)
    const snapshot = computeCapacityDemand(world, new TenantSystem());
    expect(snapshot.powerDemand).toBe(buildingsById.cottage.power);
    expect(snapshot.waterDemand).toBe(buildingsById.cottage.water);
    expect(snapshot.powerSupply).toBe(0);
  });

  it('only counts supply from plants that are online', () => {
    const world = new World(24, 48);
    world.tiles.clear();
    world.placeRoad(0, 0);
    const genId = world.placeBuilding(0, 1, 'generator'); // touches the road, so online
    recomputeUtilities(world);
    const online = computeCapacityDemand(world, new TenantSystem());
    expect(online.powerSupply).toBe(buildingsById.generator.supply);

    world.buildings.get(genId).online = false; // simulate a power cut / disconnection
    const offline = computeCapacityDemand(world, new TenantSystem());
    expect(offline.powerSupply).toBe(0);
  });

  it('reports housing occupancy as population and job occupancy as employed tenants', () => {
    const world = new World(24, 48);
    world.tiles.clear();
    const homeId = world.placeBuilding(0, 0, 'cottage');
    const tenants = new TenantSystem();
    const employed = tenants.createTenant(homeId);
    employed.jobId = 'b99';
    tenants.createTenant(homeId); // jobless
    const snapshot = computeCapacityDemand(world, tenants);
    expect(snapshot.housingOccupied).toBe(2);
    expect(snapshot.jobOccupied).toBe(1);
    expect(snapshot.unemployedTenants).toBe(1);
  });

  it('counts job vacancies as capacity minus employed, never negative', () => {
    const world = new World(24, 48);
    world.tiles.clear();
    world.placeBuilding(0, 0, 'cornerShop'); // capacity 3, no road: 0 employed
    const snapshot = computeCapacityDemand(world, new TenantSystem());
    expect(snapshot.jobVacancies).toBe(buildingsById.cornerShop.capacity);
  });

  it('counts a housing building as under-occupied only while it has room left', () => {
    const world = new World(24, 48);
    world.tiles.clear();
    const fullId = world.placeBuilding(0, 0, 'cottage'); // capacity 2
    const spareId = world.placeBuilding(2, 0, 'cottage'); // capacity 2
    const tenants = new TenantSystem();
    const a = tenants.createTenant(fullId);
    const b = tenants.createTenant(fullId);
    world.buildings.get(fullId).tenantIds.push(a.id, b.id); // full: 2/2
    const c = tenants.createTenant(spareId);
    world.buildings.get(spareId).tenantIds.push(c.id); // spare room: 1/2

    const snapshot = computeCapacityDemand(world, tenants);
    expect(snapshot.underoccupiedHomes).toBe(1);
  });

  it('averages happiness across all tenants', () => {
    const world = new World(24, 48);
    world.tiles.clear();
    const homeId = world.placeBuilding(0, 0, 'cottage');
    const tenants = new TenantSystem();
    const a = tenants.createTenant(homeId);
    const b = tenants.createTenant(homeId);
    a.happiness = 80;
    b.happiness = 40;
    expect(computeCapacityDemand(world, tenants).avgHappiness).toBe(60);
  });
});

describe('computeInterestRate', () => {
  it('returns the centre rate when there is no history yet', () => {
    expect(computeInterestRate([])).toBeCloseTo(0.12);
  });

  it('lowers the rate toward the minimum after a run of profitable weeks', () => {
    const history = [{ net: 1000 }, { net: 1000 }, { net: 1000 }, { net: 1000 }];
    expect(computeInterestRate(history)).toBeCloseTo(INTEREST_RATE_MIN);
  });

  it('raises the rate toward the maximum after a run of loss-making weeks', () => {
    const history = [{ net: -1000 }, { net: -1000 }, { net: -1000 }, { net: -1000 }];
    expect(computeInterestRate(history)).toBeCloseTo(INTEREST_RATE_MAX);
  });

  it('only looks at the most recent 4 weeks', () => {
    const manyBadWeeks = Array.from({ length: 10 }, () => ({ net: -1000 }));
    const recentlyGood = [...manyBadWeeks, { net: 1000 }, { net: 1000 }, { net: 1000 }, { net: 1000 }];
    expect(computeInterestRate(recentlyGood)).toBeCloseTo(INTEREST_RATE_MIN);
  });

  it('stays within [INTEREST_RATE_MIN, INTEREST_RATE_MAX] for extreme inputs', () => {
    const extreme = [{ net: -999999 }, { net: 999999 }, { net: -999999 }, { net: 999999 }];
    const rate = computeInterestRate(extreme);
    expect(rate).toBeGreaterThanOrEqual(INTEREST_RATE_MIN);
    expect(rate).toBeLessThanOrEqual(INTEREST_RATE_MAX);
  });
});

describe('computeCostIndex', () => {
  it('is neutral (1.0) at the centre interest rate', () => {
    const centre = (INTEREST_RATE_MIN + INTEREST_RATE_MAX) / 2;
    expect(computeCostIndex(centre)).toBeCloseTo(1);
  });

  it('rises above 1.0 at the boom end (cheap credit, low rate)', () => {
    expect(computeCostIndex(INTEREST_RATE_MIN)).toBeCloseTo(1 + COST_INDEX_SWING);
  });

  it('falls below 1.0 at the bust end (expensive credit, high rate)', () => {
    expect(computeCostIndex(INTEREST_RATE_MAX)).toBeCloseTo(1 - COST_INDEX_SWING);
  });

  it('moves opposite to the interest rate between the extremes', () => {
    const lowRate = INTEREST_RATE_MIN + 0.02;
    const highRate = INTEREST_RATE_MAX - 0.02;
    expect(computeCostIndex(lowRate)).toBeGreaterThan(computeCostIndex(highRate));
  });
});

describe('recomputeHappiness cost of living', () => {
  function citySetup() {
    const world = new World(24, 48);
    world.tiles.clear();
    for (let x = 0; x <= 5; x++) world.placeRoad(x, 0);
    world.placeBuilding(0, 1, 'generator');
    world.placeBuilding(1, 1, 'pumpHouse');
    const cottageId = world.placeBuilding(6, 0, 'cottage');
    world.recomputeConnectivity();
    recomputeUtilities(world);
    const tenants = new TenantSystem();
    const tenant = tenants.createTenant(cottageId);
    world.buildings.get(cottageId).tenantIds.push(tenant.id);
    return { world, tenants, tenant };
  }

  const noJamTraffic = { jamOnHomeRoad: () => false };

  it('defaults to no cost-of-living effect when the parameter is omitted', () => {
    const { world, tenants, tenant } = citySetup();
    recomputeHappiness(world, tenants, noJamTraffic);
    expect(tenant.happiness).toBe(50);
    expect(tenant.moodReasons.some((r) => r.includes('cost of living'))).toBe(false);
  });

  it('penalises happiness when the cost of living is rising', () => {
    const { world, tenants, tenant } = citySetup();
    recomputeHappiness(world, tenants, noJamTraffic, 1.3);
    expect(tenant.happiness).toBe(50 - Math.round(0.3 * 30));
    expect(tenant.moodReasons).toContain(`-${Math.round(0.3 * 30)} cost of living rising`);
  });

  it('rewards happiness when the cost of living is easing', () => {
    const { world, tenants, tenant } = citySetup();
    recomputeHappiness(world, tenants, noJamTraffic, 0.7);
    expect(tenant.happiness).toBe(50 + Math.round(0.3 * 30));
    expect(tenant.moodReasons).toContain(`+${Math.round(0.3 * 30)} cost of living easing`);
  });
});

describe('computeMoveInChance', () => {
  it('returns 0 when there is nowhere connected/powered/watered with a free slot', () => {
    const world = new World(24, 48);
    world.tiles.clear();
    expect(computeMoveInChance(world, new TenantSystem())).toBe(0);
  });

  it('returns 0 once the only connected home is already full', () => {
    const { world, cottageId } = makeConnectedCity();
    recomputeUtilities(world);
    const tenants = new TenantSystem();
    const cottage = world.buildings.get(cottageId);
    for (let i = 0; i < buildingsById.cottage.capacity; i++) {
      const tenant = tenants.createTenant(cottageId);
      cottage.tenantIds.push(tenant.id);
    }
    expect(computeMoveInChance(world, tenants)).toBe(0);
  });

  it('scores a tenant-free city neutrally on happiness/employment, using city-wide rent for the rest', () => {
    const { world } = makeConnectedCity();
    recomputeUtilities(world);
    // Standard rentLevel (1): affordability = 1 - (1 - 0.5) / (3 - 0.5) = 0.8;
    // happiness/employment both neutral (1) with no tenants yet.
    const expected = MOVE_IN_CHANCE_MIN + (MOVE_IN_CHANCE_MAX - MOVE_IN_CHANCE_MIN) * ((1 + 1 + 0.8) / 3);
    expect(computeMoveInChance(world, new TenantSystem())).toBeCloseTo(expected, 10);
  });

  it('drops to the floor for a miserable, jobless, overpriced city (with a vacancy still open)', () => {
    const { world, cottageId } = makeConnectedCity();
    recomputeUtilities(world);
    const cottage = world.buildings.get(cottageId);
    cottage.rentLevel = RENT_LEVEL_MAX;
    const tenants = new TenantSystem();
    const miserable = tenants.createTenant(cottageId);
    miserable.happiness = 0;
    miserable.jobId = null;
    cottage.tenantIds.push(miserable.id); // 1 of 2 slots filled, one still vacant
    expect(computeMoveInChance(world, tenants)).toBeCloseTo(MOVE_IN_CHANCE_MIN, 10);
  });

  it('rises to the ceiling for a thriving, fully employed, cheap city', () => {
    const { world, cottageId } = makeConnectedCity();
    recomputeUtilities(world);
    const cottage = world.buildings.get(cottageId);
    cottage.rentLevel = RENT_LEVEL_MIN;
    const tenants = new TenantSystem();
    const happy = tenants.createTenant(cottageId);
    happy.happiness = 100;
    happy.jobId = 'job1';
    cottage.tenantIds.push(happy.id);
    expect(computeMoveInChance(world, tenants)).toBeCloseTo(MOVE_IN_CHANCE_MAX, 10);
  });
});
