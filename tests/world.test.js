import { describe, it, expect } from 'vitest';
import { World, TILE_ROAD } from '../src/engine/World.js';

describe('rentLevel assignment on placement', () => {
  it('gives housing a standard rentLevel of 1', () => {
    const world = new World(24, 48);
    const id = world.placeBuilding(5, 5, 'cottage');
    expect(world.buildings.get(id).rentLevel).toBe(1);
  });

  it('gives a commercial building (jobs/service/utility) a rentLevel of 1 too, for its business rate', () => {
    const world = new World(24, 48);
    const id = world.placeBuilding(5, 5, 'cornerShop');
    expect(world.buildings.get(id).rentLevel).toBe(1);
  });

  it('leaves decor buildings unrateable (null), since they have no income', () => {
    const world = new World(24, 48);
    const id = world.placeBuilding(5, 5, 'park');
    expect(world.buildings.get(id).rentLevel).toBeNull();
  });

  it('backfills rentLevel on deserialize for a commercial building from a save predating this feature', () => {
    const world = new World(24, 48);
    const id = world.placeBuilding(5, 5, 'cornerShop');
    const data = world.serialize();
    const buildingEntry = data.buildings.find(([bid]) => bid === id);
    delete buildingEntry[1].rentLevel; // simulate an old save with no rentLevel field at all

    const restored = World.deserialize(data);
    expect(restored.buildings.get(id).rentLevel).toBe(1);
  });
});

describe('rateOwed assignment on placement', () => {
  it('starts a commercial building at 0 owed (nothing due yet)', () => {
    const world = new World(24, 48);
    const id = world.placeBuilding(5, 5, 'cornerShop');
    expect(world.buildings.get(id).rateOwed).toBe(0);
  });

  it('leaves housing and decor buildings unrateable (null) — they have their own rent, or no income at all', () => {
    const world = new World(24, 48);
    const cottageId = world.placeBuilding(5, 5, 'cottage');
    const parkId = world.placeBuilding(8, 5, 'park');
    expect(world.buildings.get(cottageId).rateOwed).toBeNull();
    expect(world.buildings.get(parkId).rateOwed).toBeNull();
  });

  it('backfills rateOwed on deserialize for a commercial building from a save predating this feature', () => {
    const world = new World(24, 48);
    const id = world.placeBuilding(5, 5, 'cornerShop');
    const data = world.serialize();
    const buildingEntry = data.buildings.find(([bid]) => bid === id);
    delete buildingEntry[1].rateOwed; // simulate an old save with no rateOwed field at all

    const restored = World.deserialize(data);
    expect(restored.buildings.get(id).rateOwed).toBe(0);
  });
});

describe('border stubs', () => {
  it('places a permanent road tile at each of the 4 corners on construction', () => {
    const world = new World(24, 48);
    const last = world.size - 1;
    const corners = [`0,0`, `${last},0`, `0,${last}`, `${last},${last}`];
    expect(world.borderStubs.sort()).toEqual(corners.sort());
    for (const key of corners) {
      const [x, z] = key.split(',').map(Number);
      const tile = world.getTile(x, z);
      expect(tile.type).toBe(TILE_ROAD);
      expect(tile.border).toBe(true);
    }
  });

  it('cannot be removed by removeRoad', () => {
    const world = new World(24, 48);
    const removed = world.removeRoad(0, 0);
    expect(removed).toBe(false);
    expect(world.getTile(0, 0).type).toBe(TILE_ROAD);
  });

  it('keeps the border flag when the player repaves it with their own road', () => {
    const world = new World(24, 48);
    world.placeRoad(0, 0, 'avenue');
    const tile = world.getTile(0, 0);
    expect(tile.roadKind).toBe('avenue');
    expect(tile.border).toBe(true);
    expect(world.removeRoad(0, 0)).toBe(false);
  });

  it('does not protect an ordinary road tile the player placed themselves', () => {
    const world = new World(24, 48);
    world.placeRoad(5, 5);
    expect(world.removeRoad(5, 5)).toBe(true);
    expect(world.getTile(5, 5).type).not.toBe(TILE_ROAD);
  });

  it("is excluded from roadTileCount, so the \"Build a road\" goal can't complete itself before the player has placed one", () => {
    const world = new World(24, 48);
    expect(world.roadTileCount()).toBe(0);
  });

  it('counts an ordinary road tile the player placed themselves', () => {
    const world = new World(24, 48);
    world.placeRoad(5, 5);
    expect(world.roadTileCount()).toBe(1);
  });

  it('still excludes a border tile from roadTileCount even after the player repaves it', () => {
    const world = new World(24, 48);
    world.placeRoad(0, 0, 'avenue'); // (0,0) is a border-stub corner
    expect(world.roadTileCount()).toBe(0);
  });

  it('is re-applied on deserialize even for a save predating this feature', () => {
    const world = new World(24, 48);
    const data = world.serialize();
    // Simulate an old save: strip the corner tiles out of the serialized data entirely.
    const last = world.size - 1;
    const corners = new Set([`0,0`, `${last},0`, `0,${last}`, `${last},${last}`]);
    data.tiles = data.tiles.filter(([key]) => !corners.has(key));

    const restored = World.deserialize(data);
    for (const key of corners) {
      const [x, z] = key.split(',').map(Number);
      expect(restored.getTile(x, z).type).toBe(TILE_ROAD);
      expect(restored.getTile(x, z).border).toBe(true);
    }
  });
});

describe('building facing (autodetected from an adjacent road)', () => {
  it('faces south (0 degrees, the model default) when the road is below the footprint', () => {
    const world = new World(24, 48);
    world.placeRoad(0, 2);
    const id = world.placeBuilding(0, 0, 'cottage');
    expect(world.buildings.get(id).facing).toBe(0);
  });

  it('faces north (180 degrees) when the road is above the footprint', () => {
    const world = new World(24, 48);
    world.placeRoad(0, 0);
    const id = world.placeBuilding(0, 1, 'cottage');
    expect(world.buildings.get(id).facing).toBe(180);
  });

  it('faces east (90 degrees) when the road is to the right of the footprint', () => {
    const world = new World(24, 48);
    world.placeRoad(1, 0);
    const id = world.placeBuilding(0, 0, 'cottage');
    expect(world.buildings.get(id).facing).toBe(90);
  });

  it('faces west (270 degrees) when the road is to the left of the footprint', () => {
    const world = new World(24, 48);
    world.placeRoad(0, 0);
    const id = world.placeBuilding(1, 0, 'cottage');
    expect(world.buildings.get(id).facing).toBe(270);
  });

  it('falls back to a manual facing when no adjacent road exists yet', () => {
    const world = new World(24, 48);
    const id = world.placeBuilding(10, 10, 'cottage', undefined, 180);
    expect(world.buildings.get(id).facing).toBe(180);
  });

  it('defaults to 0 when no road and no manual facing are given', () => {
    const world = new World(24, 48);
    const id = world.placeBuilding(10, 10, 'cottage');
    expect(world.buildings.get(id).facing).toBe(0);
  });

  it('re-faces a building once a road is built nearby later, via recomputeConnectivity', () => {
    const world = new World(24, 48);
    const id = world.placeBuilding(10, 10, 'cottage', undefined, 180); // manual facing, no road yet
    world.placeRoad(11, 10); // road to the east, after the fact
    world.recomputeConnectivity();
    expect(world.buildings.get(id).facing).toBe(90);
  });

  it('keeps a manual facing untouched if still no road touches the building', () => {
    const world = new World(24, 48);
    const id = world.placeBuilding(10, 10, 'cottage', undefined, 180);
    world.placeRoad(20, 20); // unrelated road elsewhere, triggers a connectivity pass
    world.recomputeConnectivity();
    expect(world.buildings.get(id).facing).toBe(180);
  });
});
