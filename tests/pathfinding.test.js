import { describe, it, expect, beforeEach } from 'vitest';
import { World } from '../src/engine/World.js';
import { RoadGraph, nearestRoadToBuilding } from '../src/engine/Sim/Pathfinding.js';

describe('RoadGraph', () => {
  let world;

  beforeEach(() => {
    world = new World(24, 48);
    world.tiles.clear(); // drop seeded scenery so road layouts are deterministic
  });

  it('finds the shortest path along a straight road', () => {
    for (let x = 0; x <= 4; x++) world.placeRoad(x, 0);
    const graph = new RoadGraph(world);
    const path = graph.findPath('0,0', '4,0');
    expect(path).toEqual(['0,0', '1,0', '2,0', '3,0', '4,0']);
  });

  it('returns null when start or goal is not a road tile', () => {
    world.placeRoad(0, 0);
    const graph = new RoadGraph(world);
    expect(graph.findPath('0,0', '9,9')).toBeNull();
  });

  it('returns null when no road connects the two tiles', () => {
    world.placeRoad(0, 0);
    world.placeRoad(5, 5);
    const graph = new RoadGraph(world);
    expect(graph.findPath('0,0', '5,5')).toBeNull();
  });

  it('prefers a longer uncongested route over a shorter congested one', () => {
    // Two parallel routes from (0,0) to (3,0): the direct top row, and a
    // longer detour via row 1. Load the direct row above its capacity (5)
    // so the detour becomes cheaper despite being longer.
    for (let x = 0; x <= 3; x++) world.placeRoad(x, 0);
    world.placeRoad(0, 1);
    world.placeRoad(1, 1);
    world.placeRoad(2, 1);
    world.placeRoad(3, 1);
    world.placeRoad(0, 2); // link the two rows at both ends... actually connect via column 0 and 3
    const graph = new RoadGraph(world);
    const directEdges = [
      ['0,0', '1,0'],
      ['1,0', '2,0'],
      ['2,0', '3,0'],
    ];
    for (const [a, b] of directEdges) {
      for (let i = 0; i < 7; i++) graph.addLoad([a, b]);
    }
    expect(graph.congestionFactor('0,0', '1,0')).toBeGreaterThan(1);
    const path = graph.findPath('0,0', '3,0');
    expect(path).toEqual(['0,0', '0,1', '1,1', '2,1', '3,1', '3,0']);
  });

  it('gives avenues a higher speed and capacity than streets', () => {
    world.placeRoad(0, 0, 'avenue');
    world.placeRoad(1, 0, 'street');
    const graph = new RoadGraph(world);
    expect(graph.roadSpeed('0,0')).toBeGreaterThan(graph.roadSpeed('1,0'));
    expect(graph.capacity('0,0')).toBe(10);
    expect(graph.capacity('1,0')).toBe(5);
  });

  it('tracks and releases edge load without going negative', () => {
    world.placeRoad(0, 0);
    world.placeRoad(1, 0);
    const graph = new RoadGraph(world);
    graph.addLoad(['0,0', '1,0']);
    graph.addLoad(['0,0', '1,0']);
    expect(graph.edgeLoad.get(graph.edgeKey('0,0', '1,0'))).toBe(2);
    graph.removeLoad(['0,0', '1,0']);
    expect(graph.edgeLoad.get(graph.edgeKey('0,0', '1,0'))).toBe(1);
    graph.removeLoad(['0,0', '1,0']);
    expect(graph.edgeLoad.has(graph.edgeKey('0,0', '1,0'))).toBe(false);
  });

  it('reports a jam once an edge exceeds its capacity', () => {
    world.placeRoad(0, 0);
    world.placeRoad(1, 0);
    const graph = new RoadGraph(world);
    expect(graph.hasJam()).toBe(false);
    for (let i = 0; i < 6; i++) graph.addLoad(['0,0', '1,0']);
    expect(graph.hasJam()).toBe(true);
  });
});

describe('nearestRoadToBuilding', () => {
  let world;

  beforeEach(() => {
    world = new World(24, 48);
    world.tiles.clear();
  });

  it('finds a road adjacent to the footprint', () => {
    world.placeRoad(1, 4); // directly above a 1x1 building at (1,5)
    const id = world.placeBuilding(1, 5, 'cottage');
    const building = world.buildings.get(id);
    expect(nearestRoadToBuilding(world, building)).toBe('1,4');
  });

  it('returns null when nothing is adjacent', () => {
    const id = world.placeBuilding(10, 10, 'cottage');
    const building = world.buildings.get(id);
    expect(nearestRoadToBuilding(world, building)).toBeNull();
  });
});

describe('reachableFrom', () => {
  let world;

  beforeEach(() => {
    world = new World(24, 48);
    world.tiles.clear();
  });

  it('includes every tile reachable from any of the given start keys', () => {
    for (let x = 0; x <= 3; x++) world.placeRoad(x, 0);
    world.placeRoad(10, 10); // a separate, disconnected road
    const graph = new RoadGraph(world);
    const reachable = graph.reachableFrom(['0,0']);
    expect(reachable).toEqual(new Set(['0,0', '1,0', '2,0', '3,0']));
    expect(reachable.has('10,10')).toBe(false);
  });

  it('merges reachability from multiple start keys', () => {
    world.placeRoad(0, 0);
    world.placeRoad(5, 5);
    const graph = new RoadGraph(world);
    const reachable = graph.reachableFrom(['0,0', '5,5']);
    expect(reachable).toEqual(new Set(['0,0', '5,5']));
  });

  it('ignores start keys that are not road tiles', () => {
    world.placeRoad(0, 0);
    const graph = new RoadGraph(world);
    const reachable = graph.reachableFrom(['9,9']);
    expect(reachable.size).toBe(0);
  });
});
