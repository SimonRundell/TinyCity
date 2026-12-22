/**
 * Pathfinding.js — builds a graph over road tiles and finds shortest paths
 * with Dijkstra (A* without a heuristic is enough at this grid size).
 * Edge cost includes a congestion penalty supplied by Traffic.js so busy
 * edges are naturally avoided. No three.js import.
 */

import { tileKey, TILE_ROAD } from '../World.js';

export class RoadGraph {
  /** @param {import('../World.js').World} world */
  constructor(world) {
    this.world = world;
    /** @type {Map<string, Set<string>>} adjacency by tile key */
    this.adj = new Map();
    /** @type {Map<string, number>} per-edge vehicle load, reset each tick window */
    this.edgeLoad = new Map();
    this.rebuild();
  }

  edgeKey(a, b) {
    return a < b ? `${a}|${b}` : `${b}|${a}`;
  }

  rebuild() {
    this.adj.clear();
    const { world } = this;
    for (const [key, tile] of world.tiles) {
      if (tile.type !== TILE_ROAD) continue;
      const [x, z] = key.split(',').map(Number);
      const neighbours = [
        [x + 1, z],
        [x - 1, z],
        [x, z + 1],
        [x, z - 1],
      ];
      const set = this.adj.get(key) || new Set();
      for (const [nx, nz] of neighbours) {
        const nKey = tileKey(nx, nz);
        const nTile = world.tiles.get(nKey);
        if (nTile && nTile.type === TILE_ROAD) set.add(nKey);
      }
      this.adj.set(key, set);
    }
  }

  roadSpeed(key) {
    const tile = this.world.tiles.get(key);
    return tile && tile.roadKind === 'avenue' ? 1.6 : 1;
  }

  capacity(key) {
    const tile = this.world.tiles.get(key);
    return tile && tile.roadKind === 'avenue' ? 10 : 5;
  }

  congestionFactor(a, b) {
    const load = this.edgeLoad.get(this.edgeKey(a, b)) || 0;
    const cap = Math.min(this.capacity(a), this.capacity(b));
    if (load <= cap) return 1;
    return 1 + (load - cap) * 0.6;
  }

  /** @returns {string[]|null} array of tile keys from start to goal, inclusive. */
  findPath(startKey, goalKey) {
    if (!this.adj.has(startKey) || !this.adj.has(goalKey)) return null;
    const dist = new Map([[startKey, 0]]);
    const prev = new Map();
    const visited = new Set();
    // Simple priority queue via sorted array; grid is small enough.
    const queue = [startKey];
    while (queue.length) {
      queue.sort((a, b) => (dist.get(a) ?? Infinity) - (dist.get(b) ?? Infinity));
      const current = queue.shift();
      if (visited.has(current)) continue;
      visited.add(current);
      if (current === goalKey) break;
      const neighbours = this.adj.get(current) || new Set();
      for (const n of neighbours) {
        if (visited.has(n)) continue;
        const speed = this.roadSpeed(n);
        const cost = (1 / speed) * this.congestionFactor(current, n);
        const next = (dist.get(current) ?? Infinity) + cost;
        if (next < (dist.get(n) ?? Infinity)) {
          dist.set(n, next);
          prev.set(n, current);
          queue.push(n);
        }
      }
    }
    if (!dist.has(goalKey)) return null;
    const path = [goalKey];
    let cur = goalKey;
    while (cur !== startKey) {
      cur = prev.get(cur);
      if (!cur) return null;
      path.push(cur);
    }
    path.reverse();
    return path;
  }

  /** Call once per sim tick window to decay old vehicle load counts. */
  resetLoad() {
    this.edgeLoad.clear();
  }

  addLoad(path) {
    for (let i = 0; i < path.length - 1; i++) {
      const k = this.edgeKey(path[i], path[i + 1]);
      this.edgeLoad.set(k, (this.edgeLoad.get(k) || 0) + 1);
    }
  }

  /** Removes a finished vehicle's contribution to edge load. */
  removeLoad(path) {
    for (let i = 0; i < path.length - 1; i++) {
      const k = this.edgeKey(path[i], path[i + 1]);
      const left = (this.edgeLoad.get(k) || 0) - 1;
      if (left > 0) this.edgeLoad.set(k, left);
      else this.edgeLoad.delete(k);
    }
  }

  /** @returns {boolean} true if any edge currently exceeds its capacity. */
  hasJam() {
    for (const [key, load] of this.edgeLoad) {
      const [a] = key.split('|');
      if (load > this.capacity(a)) return true;
    }
    return false;
  }

  /**
   * Plain (uncongested) reachability from a set of starting tile keys, e.g.
   * the border stubs — used to tell which part of the road network has a
   * trade route out of town. Unlike findPath this ignores congestion cost
   * entirely: it's a yes/no connectivity question, not a route to drive.
   * @param {Iterable<string>} startKeys
   * @returns {Set<string>} every tile key reachable from any start key
   */
  reachableFrom(startKeys) {
    const visited = new Set();
    const queue = [];
    for (const key of startKeys) {
      if (this.adj.has(key) && !visited.has(key)) {
        visited.add(key);
        queue.push(key);
      }
    }
    while (queue.length) {
      const current = queue.shift();
      for (const n of this.adj.get(current) || []) {
        if (!visited.has(n)) {
          visited.add(n);
          queue.push(n);
        }
      }
    }
    return visited;
  }
}

/** Finds the nearest road tile key adjacent to a building footprint, or null. */
export function nearestRoadToBuilding(world, building) {
  for (let dx = 0; dx < building.w; dx++) {
    const above = tileKey(building.x + dx, building.z - 1);
    if (world.tiles.get(above)?.type === TILE_ROAD) return above;
    const below = tileKey(building.x + dx, building.z + building.h);
    if (world.tiles.get(below)?.type === TILE_ROAD) return below;
  }
  for (let dz = 0; dz < building.h; dz++) {
    const left = tileKey(building.x - 1, building.z + dz);
    if (world.tiles.get(left)?.type === TILE_ROAD) return left;
    const right = tileKey(building.x + building.w, building.z + dz);
    if (world.tiles.get(right)?.type === TILE_ROAD) return right;
  }
  return null;
}
