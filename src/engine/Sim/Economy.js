/**
 * Economy.js — happiness scoring, the rent cycle, upkeep and the weekly
 * report. Pure logic, no rendering, no three.js import.
 */

import { buildingsById } from '../../data/buildings.js';
import { tileKey } from '../World.js';
import { nearestRoadToBuilding } from './Pathfinding.js';

/**
 * Bounds for a building's rentLevel dial (1 = standard rate). Widened well
 * past "standard ± half" on request: a booming, high-tier city should be
 * able to charge far more than a struggling hamlet can, with no change to
 * the building's own upkeep — the ceiling rising is the reward.
 */
export const RENT_LEVEL_MIN = 0.5;
export const RENT_LEVEL_MAX = 3;

/** Unpaid, due rent loses this fraction of its value per full game-day it sits uncollected. */
export const RENT_DECAY_RATE = 0.75;

/** Chebyshev tile distance between two building roots (good enough for radius checks). */
export function tileDistance(a, b) {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.z - b.z));
}

/**
 * Recomputes every tenant's happiness from visible modifiers.
 * @param {import('../World.js').World} world
 * @param {import('./Tenants.js').TenantSystem} tenantSystem
 * @param {{jamOnHomeRoad:(b:object)=>boolean}} traffic
 * @param {number} [costIndex] cost-of-living multiplier from computeCostIndex, 1 = neutral
 */
export function recomputeHappiness(world, tenantSystem, traffic, costIndex = 1) {
  const allBuildings = Array.from(world.buildings.values());

  for (const tenant of tenantSystem.tenants.values()) {
    const home = world.buildings.get(tenant.homeId);
    if (!home) continue;
    let h = 50;
    const reasons = [];

    if (tenant.jobId) {
      h += 15;
      reasons.push('+15 has a job');
      if (tenant.commuteMinutes <= 180) {
        h += 5;
        reasons.push('+5 short commute');
      } else if (tenant.commuteMinutes > 360) {
        h -= 10;
        reasons.push('-10 long commute');
      }
    } else if (tenant.commuting) {
      // Steady income from commuting out of town beats unemployment, but
      // it's a worse deal overall than a local job — see payFactor too.
      h += 10;
      reasons.push('+10 commutes out of town for work');
      h -= 8;
      reasons.push('-8 long commute out of town');
    } else {
      reasons.push('no job');
    }

    let nearShop = false;
    let nearPark = false;
    let nearClinicOrSchool = 0;
    let noise = 0;
    let pollution = 0;

    for (const b of allBuildings) {
      if (b.id === home.id) continue;
      const def = buildingsById[b.buildingId];
      const dist = tileDistance(home, b);
      if (def.category === 'jobs' && !def.industrial && dist <= 8) nearShop = true;
      if (def.id === 'market' && dist <= 8) nearShop = true;
      if (def.category === 'decor' && dist <= 4) nearPark = true;
      if (def.category === 'service' && dist <= (def.radius || 6)) nearClinicOrSchool += 1;
      if (def.happiness < 0 && dist <= 4) noise += Math.abs(def.happiness);
      if (def.industrial && dist <= 6) pollution = 6;
      if (def.id === 'powerPlant' && dist <= 6) pollution = Math.max(pollution, 6);
    }

    if (nearShop) {
      h += 8;
      reasons.push('+8 shop nearby');
    }
    if (nearPark) {
      h += 6;
      reasons.push('+6 park nearby');
    }
    if (nearClinicOrSchool > 0) {
      h += 5 * Math.min(nearClinicOrSchool, 2);
      reasons.push(`+${5 * Math.min(nearClinicOrSchool, 2)} clinic/school nearby`);
    }
    if (noise > 0) {
      const penalty = Math.min(12, noise);
      h -= penalty;
      reasons.push(`-${penalty} noise`);
    }
    if (pollution > 0) {
      h -= pollution;
      reasons.push(`-${pollution} pollution`);
    }
    if (traffic && traffic.jamOnHomeRoad(home)) {
      h -= 5;
      reasons.push('-5 traffic jam on home road');
    }
    const rentLevel = home.rentLevel ?? 1;
    if (rentLevel > 1) {
      const penalty = Math.round((rentLevel - 1) * 40);
      h -= penalty;
      reasons.push(`-${penalty} rent set above standard`);
    } else if (rentLevel < 1) {
      const bonus = Math.round((1 - rentLevel) * 40);
      h += bonus;
      reasons.push(`+${bonus} rent set below standard`);
    }
    if (costIndex > 1) {
      const penalty = Math.round((costIndex - 1) * 30);
      if (penalty > 0) {
        h -= penalty;
        reasons.push(`-${penalty} cost of living rising`);
      }
    } else if (costIndex < 1) {
      const bonus = Math.round((1 - costIndex) * 30);
      if (bonus > 0) {
        h += bonus;
        reasons.push(`+${bonus} cost of living easing`);
      }
    }

    if (!home.connected) {
      h = 0;
      reasons.length = 0;
      reasons.push('home not connected to a road');
    }
    if (!home.powered) {
      h = 0;
      reasons.length = 0;
      reasons.push('home has no power');
    } else if (!home.watered) {
      h = 0;
      reasons.length = 0;
      reasons.push('home has no water or sewage service');
    }

    tenant.happiness = Math.max(0, Math.min(100, h));
    tenant.moodReasons = reasons;
  }
}

/**
 * Accrues one day of rent for every tenant. Rent builds up quietly all week;
 * it only becomes collectable on the tenant's own due day (see markRentDue),
 * so coins appear gradually through the week instead of all at once.
 * Call once per game day.
 * @param {import('../World.js').World} world
 * @param {import('./Tenants.js').TenantSystem} tenantSystem
 */
export function accrueDailyRent(world, tenantSystem) {
  for (const tenant of tenantSystem.tenants.values()) {
    const home = world.buildings.get(tenant.homeId);
    if (!home) continue;
    const def = buildingsById[home.buildingId];
    const factor = tenantSystem.payFactor(tenant, home);
    const rentLevel = home.rentLevel ?? 1;
    tenant.rentOwed += (def.rent * rentLevel * factor) / 7;
  }
}

/**
 * Marks rent that is already due but not yet collected as one day later:
 * after three days the tenant is in arrears. Value erosion itself happens
 * continuously via decayUnpaidRentContinuous, not here, so the player can
 * see the loss happening rather than it jumping all at once at the day
 * boundary. Call before markRentDue so rent that falls due today isn't
 * counted late today.
 * @param {import('./Tenants.js').TenantSystem} tenantSystem
 */
export function ageUnpaidRent(tenantSystem) {
  for (const tenant of tenantSystem.tenants.values()) {
    if (!tenant.rentDue) continue;
    tenant.lateDays += 1;
    if (tenant.lateDays >= 3) {
      tenant.inArrears = true;
      tenant.arrearsDays += 1;
    }
  }
}

/**
 * Smoothly erodes due-but-unpaid rent in proportion to however much of a
 * game-day just passed, instead of taking a 25 percent bite all at once at
 * the day boundary. Call every frame with the fraction of a day that frame
 * covers; compounded over a full day it works out to the same RENT_DECAY_RATE
 * multiplier the old once-a-day jump applied, just spread out so it's
 * visible as it happens. Only tenants already at least a day late erode —
 * a tenant's first due day is a grace day, same as before.
 * @param {import('./Tenants.js').TenantSystem} tenantSystem
 * @param {number} dayFraction fraction of a full game-day elapsed this step (e.g. dt scaled to days)
 */
export function decayUnpaidRentContinuous(tenantSystem, dayFraction) {
  if (dayFraction <= 0) return;
  const factor = RENT_DECAY_RATE ** dayFraction;
  for (const tenant of tenantSystem.tenants.values()) {
    if (tenant.rentDue && tenant.lateDays >= 1) tenant.rentOwed *= factor;
  }
}

/**
 * Flags the tenants whose personal due day is today as owing rent.
 * @param {import('./Tenants.js').TenantSystem} tenantSystem
 * @param {number} weekDay 0..6, today's day within the week
 */
export function markRentDue(tenantSystem, weekDay) {
  for (const tenant of tenantSystem.tenants.values()) {
    if (tenant.dueDay === weekDay && tenant.rentOwed > 0.5) tenant.rentDue = true;
  }
}

/** Collects all rent owed by a tenant (click, van or Collect All). Returns amount collected. */
export function collectTenantRent(tenant) {
  const amount = tenant.rentOwed;
  tenant.rentOwed = 0;
  tenant.rentDue = false;
  tenant.lateDays = 0;
  tenant.inArrears = false;
  tenant.arrearsDays = 0;
  return amount;
}

/** @returns {number} total weekly upkeep for all buildings and roads. */
export function weeklyUpkeep(world) {
  let total = 0;
  for (const [, b] of world.buildings) {
    total += buildingsById[b.buildingId].upkeep;
  }
  for (const [, tile] of world.tiles) {
    if (tile.type === 1) total += tile.roadKind === 'avenue' ? 3 : 1;
  }
  return total;
}

/** Fraction of a tradeDependent building's income it still earns from local sales when not connected to a border stub. */
export const LOCAL_ONLY_FACTOR = 0.4;

/**
 * One building's weekly "business rate", scaled by its own rate dial
 * (`rentLevel`, same RENT_LEVEL_MIN-RENT_LEVEL_MAX mechanic and Rent
 * Manager controls as housing — see Game.setRent/adjustRentMany).
 * Workshops/Factories (`tradeDependent`) only earn the full rate while the
 * road network reaches a border stub (see `RoadGraph.reachableFrom`);
 * otherwise they still sell locally, but at a reduced rate. Returns 0 for a
 * building with no income, or one not connected/powered/watered.
 * @param {import('../World.js').World} world
 * @param {object} b a world building instance
 * @param {Set<string>} borderReachable tile keys reachable from a border stub
 * @returns {number}
 */
export function buildingWeeklyRate(world, b, borderReachable) {
  const def = buildingsById[b.buildingId];
  if (!def.income) return 0;
  if (!b.connected || !b.powered || !b.watered) return 0;
  let amount = def.income * (b.rentLevel ?? 1);
  if (def.tradeDependent) {
    const roadKey = nearestRoadToBuilding(world, b);
    const tradeConnected = !!roadKey && borderReachable.has(roadKey);
    if (!tradeConnected) amount *= LOCAL_ONLY_FACTOR;
  }
  return amount;
}

/**
 * Total weekly "business rates" run-rate across every connected, powered
 * and watered non-housing building — see `buildingWeeklyRate` for the
 * per-building calculation. Informational only: actual income now arrives
 * in a lump every 28 days per building (`Game.runDay`'s silver-coin
 * accrual), not as a continuous daily payment.
 * @param {import('../World.js').World} world
 * @param {Set<string>} borderReachable tile keys reachable from a border stub
 * @returns {number}
 */
export function weeklyCommercialIncome(world, borderReachable) {
  let total = 0;
  for (const b of world.buildings.values()) {
    total += buildingWeeklyRate(world, b, borderReachable);
  }
  return total;
}

/**
 * Recomputes which buildings receive power and water.
 *
 * Each plant (a building with `supplies`) serves buildings within its radius
 * up to its `supply` capacity, oldest buildings first, so a newly built home
 * is the one left out if a plant is full. A plant only works when it touches
 * a road. Water plants and pump houses also need power themselves, so power
 * is resolved first. The result is written onto each building:
 * `powered`, `watered`, and on plants `online`, `load` and `supply`.
 *
 * @param {import('../World.js').World} world
 * @param {{powerOut?:boolean}} [options] powerOut: a power cut knocks all power plants offline
 */
export function recomputeUtilities(world, options = {}) {
  const all = Array.from(world.buildings.values());
  for (const kind of ['power', 'water']) {
    const served = kind === 'power' ? 'powered' : 'watered';
    const plants = all.filter((b) => buildingsById[b.buildingId].supplies === kind);
    for (const p of plants) {
      p.load = 0;
      p.supply = buildingsById[p.buildingId].supply;
      p.online = !!p.connected && !(kind === 'power' && options.powerOut) && (kind === 'power' || p.powered !== false);
    }
    for (const b of all) {
      const demand = buildingsById[b.buildingId][kind];
      if (!demand) {
        b[served] = true;
        continue;
      }
      let best = null;
      let bestDist = Infinity;
      for (const p of plants) {
        if (!p.online || p.load + demand > p.supply) continue;
        const dist = tileDistance(b, p);
        if (dist <= buildingsById[p.buildingId].radius && dist < bestDist) {
          best = p;
          bestDist = dist;
        }
      }
      if (best) best.load += demand;
      b[served] = !!best;
    }
  }
}

/**
 * Counts homes and workplaces currently missing power or water, for advice text.
 * @param {import('../World.js').World} world
 * @returns {{noPower:number, noWater:number}}
 */
export function countUnserved(world) {
  let noPower = 0;
  let noWater = 0;
  for (const b of world.buildings.values()) {
    const def = buildingsById[b.buildingId];
    if (def.category === 'decor' || def.category === 'utility') continue;
    if (!b.powered) noPower += 1;
    else if (!b.watered) noWater += 1;
  }
  return { noPower, noWater };
}

/**
 * Snapshot of built capacity vs current demand across housing, jobs and
 * utilities, for the Accounts screen's week-by-week history. Capacity is
 * what's actually built/online right now; demand is what's trying to use
 * it (population, employed tenants, total power/water draw).
 * @param {import('../World.js').World} world
 * @param {import('./Tenants.js').TenantSystem} tenantSystem
 */
export function computeCapacityDemand(world, tenantSystem) {
  let housingCapacity = 0;
  let jobCapacity = 0;
  let powerDemand = 0;
  let waterDemand = 0;
  let powerSupply = 0;
  let waterSupply = 0;
  let underoccupiedHomes = 0;

  for (const b of world.buildings.values()) {
    const def = buildingsById[b.buildingId];
    if (def.category === 'housing') {
      housingCapacity += def.capacity;
      if (b.tenantIds.length < def.capacity) underoccupiedHomes += 1;
    }
    if (def.category === 'jobs' || def.category === 'utility') jobCapacity += def.capacity;
    if (def.power > 0) powerDemand += def.power;
    if (def.water > 0) waterDemand += def.water;
    if (def.supplies === 'power' && b.online) powerSupply += b.supply;
    if (def.supplies === 'water' && b.online) waterSupply += b.supply;
  }

  const tenants = Array.from(tenantSystem.tenants.values());
  const jobOccupied = tenants.filter((t) => t.jobId).length;
  const avgHappiness = tenants.length ? Math.round(tenants.reduce((s, t) => s + t.happiness, 0) / tenants.length) : 100;

  return {
    housingCapacity,
    housingOccupied: tenants.length,
    underoccupiedHomes,
    jobCapacity,
    jobOccupied,
    jobVacancies: Math.max(0, jobCapacity - jobOccupied),
    unemployedTenants: tenants.length - jobOccupied,
    avgHappiness,
    powerSupply,
    powerDemand,
    waterSupply,
    waterDemand,
  };
}

/** Bounds for the daily move-in chance (see computeMoveInChance) — a miserable, jobless, overpriced city still gets the occasional optimist, and even a thriving one isn't guaranteed a tenant every single day. */
export const MOVE_IN_CHANCE_MIN = 0.1;
export const MOVE_IN_CHANCE_MAX = 0.6;

/**
 * Today's chance of one new tenant attempting to move in, reflecting the
 * city's appeal to newcomers: existing tenants' happiness, how many of
 * them have jobs, and how affordable housing is city-wide (average
 * `rentLevel` across every home, not just vacant ones — a reputation
 * effect, separate from rentLevel's existing per-building weighting of
 * *which* vacant home a mover picks in Tenants.tryMoveIn). A tenant-free
 * city scores neutrally on happiness/employment so the very first move-in
 * isn't blocked by having nobody yet to be happy or employed. Returns 0
 * outright if there's nowhere connected/powered/watered with a free slot.
 * @param {import('../World.js').World} world
 * @param {import('./Tenants.js').TenantSystem} tenantSystem
 */
export function computeMoveInChance(world, tenantSystem) {
  let vacancies = 0;
  let housingCount = 0;
  let rentLevelTotal = 0;
  for (const b of world.buildings.values()) {
    const def = buildingsById[b.buildingId];
    if (def.category !== 'housing') continue;
    housingCount += 1;
    rentLevelTotal += b.rentLevel ?? 1;
    if (b.connected && b.powered && b.watered && b.tenantIds.length < def.capacity) vacancies += 1;
  }
  if (vacancies === 0) return 0;

  const tenants = Array.from(tenantSystem.tenants.values());
  const population = tenants.length;
  const avgHappiness = population ? tenants.reduce((s, t) => s + t.happiness, 0) / population : 100;
  const employed = tenants.filter((t) => t.jobId).length;

  const happinessFactor = avgHappiness / 100;
  const employmentFactor = population ? employed / population : 1;
  const avgRentLevel = housingCount ? rentLevelTotal / housingCount : 1;
  const affordabilityFactor = Math.max(0, Math.min(1, 1 - (avgRentLevel - RENT_LEVEL_MIN) / (RENT_LEVEL_MAX - RENT_LEVEL_MIN)));

  const appeal = Math.max(0, Math.min(1, (happinessFactor + employmentFactor + affordabilityFactor) / 3));
  return MOVE_IN_CHANCE_MIN + (MOVE_IN_CHANCE_MAX - MOVE_IN_CHANCE_MIN) * appeal;
}

/** Bank lending rate bounds: boom (profitable) lowers it, bust (losing money) raises it. */
export const INTEREST_RATE_MIN = 0.04;
export const INTEREST_RATE_MAX = 0.2;
const INTEREST_RATE_CENTRE = 0.12;
const INTEREST_RATE_SWING = 0.08; // centre ± swing = min/max
const NET_SWING_REFERENCE = 500; // weekly net at which the rate fully swings to min/max

/**
 * The bank's lending rate, recomputed weekly from recent city finances —
 * the "boom or bust" indicator a loan's interest is locked in against.
 * A city running a healthy surplus borrows cheaply; one bleeding cash
 * pays a steep premium. Before any weekly history exists, returns the
 * centre rate (no data yet to call it boom or bust).
 * @param {Array<{net:number}>} history weeklyHistory, oldest first
 * @returns {number} a rate between INTEREST_RATE_MIN and INTEREST_RATE_MAX
 */
export function computeInterestRate(history) {
  const recent = history.slice(-4);
  if (recent.length === 0) return INTEREST_RATE_CENTRE;
  const avgNet = recent.reduce((sum, w) => sum + w.net, 0) / recent.length;
  const t = Math.max(-1, Math.min(1, avgNet / NET_SWING_REFERENCE));
  return INTEREST_RATE_CENTRE - t * INTEREST_RATE_SWING;
}

/** How far the cost-of-living index swings from 1.0 at the interest rate's extremes. */
export const COST_INDEX_SWING = 0.2;

/**
 * Cost of living: tracks the same boom/bust signal as the bank's lending
 * rate, but inversely. A boom (cheap credit, rate near INTEREST_RATE_MIN)
 * means strong demand — food, fuel and water cost more, and building
 * upkeep rises with them. A bust (expensive credit, rate near
 * INTEREST_RATE_MAX) means weak demand — costs ease, even as borrowing
 * gets harder. One coherent cycle, two opposite effects.
 * @param {number} interestRate from computeInterestRate
 * @returns {number} a multiplier applied to weekly upkeep, centred on 1.0
 */
export function computeCostIndex(interestRate) {
  const centre = (INTEREST_RATE_MIN + INTEREST_RATE_MAX) / 2;
  const swing = (INTEREST_RATE_MAX - INTEREST_RATE_MIN) / 2;
  const t = (interestRate - centre) / swing; // -1 (boom) .. +1 (bust)
  return 1 - t * COST_INDEX_SWING;
}
