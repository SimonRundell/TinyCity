/**
 * World.js — pure data model for the tile grid, roads and building
 * placements. No three.js import allowed here: this must stay runnable
 * in plain Node for tests, and swappable to a different renderer.
 */

import { buildingsById, ROAD } from '../data/buildings.js';

export const TILE_EMPTY = 0;
export const TILE_ROAD = 1;
export const TILE_BUILDING = 2;
export const TILE_NATURE = 3;

/** @returns {string} a stable key for a tile coordinate. */
export function tileKey(x, z) {
  return `${x},${z}`;
}

export class World {
  /**
   * @param {number} size Starting buildable grid size (size x size).
   * @param {number} maxSize Maximum grid size after all land purchases.
   */
  constructor(size, maxSize) {
    this.size = size;
    this.maxSize = maxSize;
    /** @type {Map<string, {type:number, roadKind?:string, buildingId?:string, rootX?:number, rootZ?:number, natureSeed?:number}>} */
    this.tiles = new Map();
    /** Building instances keyed by id. */
    this.buildings = new Map();
    this.nextBuildingId = 1;
    this.unlockedPlots = new Set(['0,0']);
    this.roadsVersion = 0;
    this.seedScenery();
    this.placeBorderStubs();
  }

  /**
   * Places a permanent road stub at each of the 4 corners of the starting
   * grid, representing the roads out of town. Connecting your own road
   * network to any one of them enables trade: see
   * `RoadGraph.reachableFrom` and `Economy.weeklyCommercialIncome`.
   */
  placeBorderStubs() {
    const last = this.size - 1;
    const corners = [
      [0, 0],
      [last, 0],
      [0, last],
      [last, last],
    ];
    this.borderStubs = corners.map(([x, z]) => tileKey(x, z));
    for (const [x, z] of corners) {
      this.placeRoad(x, z, 'street');
      this.tiles.get(tileKey(x, z)).border = true;
    }
  }

  /** Scatters a few trees/rocks across the starting grid, deterministically. */
  seedScenery() {
    let s = 1234567;
    const rand = () => {
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      return s / 0x7fffffff;
    };
    for (let x = 0; x < this.size; x++) {
      for (let z = 0; z < this.size; z++) {
        if (rand() < 0.04) {
          this.tiles.set(tileKey(x, z), { type: TILE_NATURE, natureSeed: Math.floor(rand() * 1000) });
        }
      }
    }
  }

  inBounds(x, z) {
    return x >= 0 && z >= 0 && x < this.size && z < this.size;
  }

  getTile(x, z) {
    return this.tiles.get(tileKey(x, z)) || { type: TILE_EMPTY };
  }

  isClear(x, z) {
    const t = this.getTile(x, z);
    return t.type === TILE_EMPTY;
  }

  /** @returns {boolean} true if every tile in the footprint is clear and in bounds. */
  canPlaceFootprint(x, z, w, h) {
    for (let dx = 0; dx < w; dx++) {
      for (let dz = 0; dz < h; dz++) {
        if (!this.inBounds(x + dx, z + dz)) return false;
        if (!this.isClear(x + dx, z + dz)) return false;
      }
    }
    return true;
  }

  /** Clears a nature tile (tree/rock) if present. Returns true if one was cleared. */
  clearNature(x, z) {
    const t = this.getTile(x, z);
    if (t.type === TILE_NATURE) {
      this.tiles.delete(tileKey(x, z));
      return true;
    }
    return false;
  }

  placeRoad(x, z, kind = 'street') {
    this.clearNature(x, z);
    const wasBorder = this.tiles.get(tileKey(x, z))?.border;
    this.tiles.set(tileKey(x, z), { type: TILE_ROAD, roadKind: kind, ...(wasBorder ? { border: true } : {}) });
    this.roadsVersion += 1;
  }

  /** Border stubs (the roads out of town) can never be bulldozed. */
  removeRoad(x, z) {
    const t = this.getTile(x, z);
    if (t.type === TILE_ROAD && !t.border) {
      this.tiles.delete(tileKey(x, z));
      this.roadsVersion += 1;
      return true;
    }
    return false;
  }

  /** @returns {boolean} true if (x,z) touches at least one road tile edge. */
  touchesRoad(x, z, w, h) {
    for (let dx = 0; dx < w; dx++) {
      if (this.getTile(x + dx, z - 1).type === TILE_ROAD) return true;
      if (this.getTile(x + dx, z + h).type === TILE_ROAD) return true;
    }
    for (let dz = 0; dz < h; dz++) {
      if (this.getTile(x - 1, z + dz).type === TILE_ROAD) return true;
      if (this.getTile(x + w, z + dz).type === TILE_ROAD) return true;
    }
    return false;
  }

  /**
   * Which way a building at (x,z) should face so its front (awning,
   * windows, doors — whatever a building's model puts on its local +Z
   * side) points at an adjacent road, checked in the same side order as
   * touchesRoad so a corner lot picks one consistent side.
   * @returns {number|null} degrees to rotate around Y (0/90/180/270), or
   * null if no adjacent side touches a road (caller should keep whatever
   * facing it already had, e.g. a manual choice made before a road existed).
   */
  roadFacing(x, z, w, h) {
    for (let dx = 0; dx < w; dx++) {
      if (this.getTile(x + dx, z - 1).type === TILE_ROAD) return 180; // road to the north: face -Z
      if (this.getTile(x + dx, z + h).type === TILE_ROAD) return 0; // road to the south: face +Z (unrotated default)
    }
    for (let dz = 0; dz < h; dz++) {
      if (this.getTile(x - 1, z + dz).type === TILE_ROAD) return 270; // road to the west: face -X
      if (this.getTile(x + w, z + dz).type === TILE_ROAD) return 90; // road to the east: face +X
    }
    return null;
  }

  /**
   * Places a building footprint and records the instance.
   * @param {number} [manualFacing] fallback facing (0/90/180/270) used only
   * when no adjacent side touches a road yet — see roadFacing.
   * @returns {string} the new building's id.
   */
  placeBuilding(x, z, buildingId, seed, manualFacing) {
    const def = buildingsById[buildingId];
    const [w, h] = def.size;
    for (let dx = 0; dx < w; dx++) {
      for (let dz = 0; dz < h; dz++) {
        this.clearNature(x + dx, z + dz);
        this.tiles.set(tileKey(x + dx, z + dz), { type: TILE_BUILDING, buildingId, rootX: x, rootZ: z });
      }
    }
    const id = `b${this.nextBuildingId++}`;
    const connected = this.touchesRoad(x, z, w, h);
    this.buildings.set(id, {
      id,
      buildingId,
      x,
      z,
      w,
      h,
      seed: seed ?? Math.floor(Math.random() * 1000),
      facing: this.roadFacing(x, z, w, h) ?? manualFacing ?? 0,
      connected,
      level: 1,
      tenantIds: [],
      jobTenantIds: [],
      powered: !def.power,
      watered: !def.water,
      // Housing pays tenant rent; any other building with business income
      // (jobs/service/utility) pays a commercial rate on the same 50%-150%
      // dial. Decor and buildings with no income stay unrateable (null).
      rentLevel: def.category === 'housing' || def.income > 0 ? 1 : null,
      // Business rates accrue in one lump every 28 days per building (see
      // Game.runDay) rather than continuously — this is the amount waiting
      // to be collected as a Silver coin, 0 until its due day comes round.
      // null for housing (which has its own tenant-level rentOwed instead)
      // and buildings with no income at all.
      rateOwed: def.category !== 'housing' && def.income > 0 ? 0 : null,
    });
    return id;
  }

  removeBuilding(id) {
    const b = this.buildings.get(id);
    if (!b) return null;
    for (let dx = 0; dx < b.w; dx++) {
      for (let dz = 0; dz < b.h; dz++) {
        this.tiles.delete(tileKey(b.x + dx, b.z + dz));
      }
    }
    this.buildings.delete(id);
    return b;
  }

  /**
   * Recomputes `connected` for every building after a road change, and
   * re-faces any building that now touches a road for the first time (or
   * whose road moved) — but leaves `facing` alone for a building that still
   * touches no road, so an earlier manual choice isn't silently reset.
   */
  recomputeConnectivity() {
    for (const b of this.buildings.values()) {
      b.connected = this.touchesRoad(b.x, b.z, b.w, b.h);
      const detected = this.roadFacing(b.x, b.z, b.w, b.h);
      if (detected != null) b.facing = detected;
    }
  }

  /**
   * Count of road tiles the player has actually placed — excludes the 4
   * permanent border-stub tiles placeBorderStubs() lays down at world
   * creation (marked `.border`), so the "Build a road" goal can't complete
   * itself before the player has placed one themselves.
   */
  roadTileCount() {
    let n = 0;
    for (const t of this.tiles.values()) if (t.type === TILE_ROAD && !t.border) n++;
    return n;
  }

  serialize() {
    return {
      size: this.size,
      maxSize: this.maxSize,
      tiles: Array.from(this.tiles.entries()),
      buildings: Array.from(this.buildings.entries()),
      nextBuildingId: this.nextBuildingId,
      unlockedPlots: Array.from(this.unlockedPlots),
    };
  }

  static deserialize(data) {
    const w = new World(data.size, data.maxSize);
    w.tiles = new Map(data.tiles);
    w.buildings = new Map(data.buildings);
    // Saves made before rent control (or before it covered commercial rates)
    // may have a missing, or stale explicit null, rentLevel on buildings it
    // now applies to. Correct against the current rule either way.
    for (const b of w.buildings.values()) {
      const def = buildingsById[b.buildingId];
      const shouldBeRateable = def?.category === 'housing' || def?.income > 0;
      if (shouldBeRateable && b.rentLevel == null) b.rentLevel = 1;
      else if (!shouldBeRateable && b.rentLevel != null) b.rentLevel = null;
      // Saves made before business rates became a collectible Silver coin
      // won't have rateOwed at all. Backfill it the same way: 0 (nothing
      // owed yet) for a commercial building, null for housing/no-income.
      const ratesOwedByBuilding = def?.category !== 'housing' && def?.income > 0;
      if (ratesOwedByBuilding && b.rateOwed == null) b.rateOwed = 0;
      else if (!ratesOwedByBuilding && b.rateOwed != null) b.rateOwed = null;
    }
    w.nextBuildingId = data.nextBuildingId;
    w.unlockedPlots = new Set(data.unlockedPlots);
    // Re-apply the border stubs: saves made before this feature existed
    // won't have them, and the blanket tile replacement above would
    // otherwise silently drop them even from newer saves.
    w.placeBorderStubs();
    return w;
  }
}

export { ROAD };
