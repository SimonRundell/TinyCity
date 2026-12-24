/**
 * Traffic.js — vehicle agents that travel the road graph. Pure data/logic;
 * the renderer reads `vehicles` each frame to place instanced meshes.
 * A tenant is not a vehicle one-to-one: trips are sampled and capped by
 * the active quality preset's vehicle limit.
 */

import { RoadGraph, nearestRoadToBuilding } from './Pathfinding.js';
import { buildingsById } from '../../data/buildings.js';
import { tileDistance } from './Economy.js';

let nextVehicleId = 1;

/** How many real trips one on-screen vehicle represents. Lower = more visible traffic for the same population. */
export const VEHICLE_SCALE = 6;
/** Commute trips per employed tenant per game day (there and back). */
const TRIPS_PER_WORKER_DAY = 2;
/** Shopping trips per tenant per game day. */
const TRIPS_PER_TENANT_SHOPPING_DAY = 1;
/** Goods deliveries per workshop or factory per game day. */
const DELIVERIES_PER_PRODUCER_DAY = 10;
/** Trade-route runs per connected, trade-dependent producer per game day. */
const TRADE_TRIPS_PER_PRODUCER_DAY = 6;
/** Per-trip reduction when either end is within a Tram Station's radius (0.35 = 65% fewer trips). */
const TRAM_TRIP_FACTOR = 0.35;
/** Per-Tube-Station city-wide trip reduction, diminishing and capped so transit is never free of cars. */
const TUBE_TRIP_FACTOR_PER_STATION = 0.15;
const TUBE_TRIP_FACTOR_CAP = 0.4;

export class TrafficSystem {
  /** @param {import('../World.js').World} world */
  constructor(world) {
    this.world = world;
    this.graph = new RoadGraph(world);
    /** @type {Map<string, object>} */
    this.vehicles = new Map();
    this.vehicleCap = 150;
    /** Fractional vehicles owed per kind, carried between frames. */
    this.owed = { commuter: 0, shopper: 0, delivery: 0, trade: 0 };
  }

  onRoadsChanged() {
    this.graph.rebuild();
    this.world.recomputeConnectivity();
  }

  /** @returns {object|null} a new vehicle travelling startBuildingKey road to endBuildingKey road. */
  spawn(kind, startRoadKey, endRoadKey) {
    if (this.vehicles.size >= this.vehicleCap) return null;
    const path = this.graph.findPath(startRoadKey, endRoadKey);
    if (!path || path.length < 2) return null;
    const id = `v${nextVehicleId++}`;
    const vehicle = {
      id,
      kind,
      path,
      index: 0,
      t: 0,
      colorIndex: Math.floor(Math.random() * 6),
      done: false,
    };
    this.vehicles.set(id, vehicle);
    this.graph.addLoad(path);
    return vehicle;
  }

  /**
   * Spawns representative vehicles in proportion to the population. Each
   * vehicle stands for VEHICLE_SCALE real trips, so a city of 40 working
   * tenants (80 commutes a day) shows about 8 commuter cars a day, not 80.
   * Call every frame with the simulation ticks that have elapsed.
   * @param {import('./Tenants.js').TenantSystem} tenantSystem
   * @param {number} ticks simulation ticks elapsed since the last call
   * @param {number} ticksPerDay ticks in one game day
   */
  sampleTrips(tenantSystem, ticks, ticksPerDay) {
    const share = ticks / ticksPerDay / VEHICLE_SCALE; // vehicles per trip-per-day
    const buildings = Array.from(this.world.buildings.values());
    const shops = buildings.filter((b) => b.buildingId === 'market' || b.buildingId === 'cornerShop');
    const producers = buildings.filter((b) => b.buildingId === 'workshop' || b.buildingId === 'factory');
    const tenants = Array.from(tenantSystem.tenants.values());
    const workers = tenants.filter((t) => t.jobId);

    const borderReachable = this.graph.reachableFrom(this.world.borderStubs);
    const tradeProducers = producers.filter((b) => {
      if (!buildingsById[b.buildingId].tradeDependent) return false;
      const roadKey = nearestRoadToBuilding(this.world, b);
      return !!roadKey && borderReachable.has(roadKey);
    });

    // Transit buildings reduce car trips, not road capacity: Tube Stations cut
    // the whole city's commuter/shopper traffic a little; Tram Stations cut it
    // a lot but only for tenants whose home is within range.
    const transitBuildings = buildings.filter((b) => buildingsById[b.buildingId].transit);
    const tubeCount = transitBuildings.filter((b) => !buildingsById[b.buildingId].radius).length;
    const tramStations = transitBuildings.filter((b) => buildingsById[b.buildingId].radius > 0);
    const tubeFactor = 1 - Math.min(TUBE_TRIP_FACTOR_CAP, tubeCount * TUBE_TRIP_FACTOR_PER_STATION);
    const nearTram = (building) => building && tramStations.some(
      (t) => tileDistance(building, t) <= buildingsById[t.buildingId].radius,
    );
    // A trip is tram-able if a station covers either end — a tram by the
    // office park takes cars off the road just as well as one by the estate.
    const tripFactor = (...buildingIds) => {
      const covered = buildingIds.some((id) => nearTram(this.world.buildings.get(id)));
      return (covered ? TRAM_TRIP_FACTOR : 1) * tubeFactor;
    };

    let commuterOwed = 0;
    for (const w of workers) commuterOwed += TRIPS_PER_WORKER_DAY * share * tripFactor(w.homeId, w.jobId);
    this.owed.commuter += commuterOwed;

    let shopperOwed = 0;
    if (shops.length) {
      for (const t of tenants) shopperOwed += TRIPS_PER_TENANT_SHOPPING_DAY * share * tripFactor(t.homeId);
    }
    this.owed.shopper += shopperOwed;

    this.owed.delivery += producers.length && shops.length ? producers.length * DELIVERIES_PER_PRODUCER_DAY * share : 0;
    this.owed.trade += tradeProducers.length * TRADE_TRIPS_PER_PRODUCER_DAY * share;

    while (this.owed.commuter >= 1) {
      this.owed.commuter -= 1;
      const tenant = workers[Math.floor(Math.random() * workers.length)];
      const home = tenant && this.world.buildings.get(tenant.homeId);
      const job = tenant && this.world.buildings.get(tenant.jobId);
      if (home && job) this.spawnBetween('commuter', home, job);
    }
    while (this.owed.shopper >= 1) {
      this.owed.shopper -= 1;
      const tenant = tenants[Math.floor(Math.random() * tenants.length)];
      const home = tenant && this.world.buildings.get(tenant.homeId);
      const shop = shops[Math.floor(Math.random() * shops.length)];
      if (home && shop) this.spawnBetween('shopper', home, shop);
    }
    while (this.owed.delivery >= 1) {
      this.owed.delivery -= 1;
      const from = producers[Math.floor(Math.random() * producers.length)];
      const to = shops[Math.floor(Math.random() * shops.length)];
      if (from && to) this.spawnBetween('delivery', from, to);
    }
    while (this.owed.trade >= 1) {
      this.owed.trade -= 1;
      const producer = tradeProducers[Math.floor(Math.random() * tradeProducers.length)];
      if (producer) this.spawnTrade(producer);
    }
  }

  /** Spawns a van from a trade-connected producer to whichever border stub its road reaches. */
  spawnTrade(building) {
    const fromRoad = nearestRoadToBuilding(this.world, building);
    if (!fromRoad) return null;
    let bestStub = null;
    let bestLength = Infinity;
    for (const stub of this.world.borderStubs) {
      const path = this.graph.findPath(fromRoad, stub);
      if (path && path.length < bestLength) {
        bestLength = path.length;
        bestStub = stub;
      }
    }
    return bestStub ? this.spawn('trade', fromRoad, bestStub) : null;
  }

  /** Spawns a vehicle between the roads nearest two buildings, if both are connected. */
  spawnBetween(kind, fromBuilding, toBuilding) {
    const fromRoad = nearestRoadToBuilding(this.world, fromBuilding);
    const toRoad = nearestRoadToBuilding(this.world, toBuilding);
    return fromRoad && toRoad ? this.spawn(kind, fromRoad, toRoad) : null;
  }

  /** Spawns a rent collector van from the nearest Depot to a building owing rent. */
  spawnCollector(dueBuildingId) {
    const depots = Array.from(this.world.buildings.values()).filter((b) => b.buildingId === 'depot');
    const target = this.world.buildings.get(dueBuildingId);
    if (!depots.length || !target) return null;
    const depot = depots[0];
    const depotRoad = nearestRoadToBuilding(this.world, depot);
    const targetRoad = nearestRoadToBuilding(this.world, target);
    if (!depotRoad || !targetRoad) return null;
    return this.spawn('collector', depotRoad, targetRoad);
  }

  /**
   * Advances every vehicle. `dt` is in simulation ticks (fractional).
   * Vehicles under 1 tile/sec base speed, scaled by road speed.
   */
  step(dt) {
    const toRemove = [];
    for (const v of this.vehicles.values()) {
      if (v.index >= v.path.length - 1) {
        toRemove.push(v.id);
        continue;
      }
      const edgeKey = this.graph.edgeKey(v.path[v.index], v.path[v.index + 1]);
      const load = this.graph.edgeLoad.get(edgeKey) || 1;
      const cap = Math.min(this.graph.capacity(v.path[v.index]), this.graph.capacity(v.path[v.index + 1]));
      const congested = load > cap;
      const speed = this.graph.roadSpeed(v.path[v.index + 1]) * (congested ? 0.35 : 1);
      v.t += dt * 0.6 * speed;
      v.congested = congested;
      if (v.t >= 1) {
        v.t = 0;
        v.index += 1;
      }
      if (v.index >= v.path.length - 1) toRemove.push(v.id);
    }
    for (const id of toRemove) {
      const v = this.vehicles.get(id);
      if (v) this.graph.removeLoad(v.path);
      this.vehicles.delete(id);
    }
  }

  /** @returns {boolean} true if the home building's adjacent road edge is congested. */
  jamOnHomeRoad(home) {
    const road = nearestRoadToBuilding(this.world, home);
    if (!road) return false;
    for (const [key, load] of this.graph.edgeLoad) {
      if (!key.includes(road)) continue;
      const [a] = key.split('|');
      if (load > this.graph.capacity(a)) return true;
    }
    return false;
  }

  hasAnyJam() {
    return this.graph.hasJam();
  }
}
