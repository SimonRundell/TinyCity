import { describe, it, expect } from 'vitest';
import { World } from '../src/engine/World.js';
import { TenantSystem, resyncTenantIdCounters } from '../src/engine/Sim/Tenants.js';
import { nearestRoadToBuilding } from '../src/engine/Sim/Pathfinding.js';

describe('payFactor', () => {
  const tenants = new TenantSystem();

  it('pays full rent for a happy, locally-employed tenant', () => {
    const t = tenants.createTenant('b1');
    t.jobId = 'b2';
    t.happiness = 80;
    expect(tenants.payFactor(t)).toBe(1.0);
  });

  it('pays less for a locally-employed but unhappy tenant', () => {
    const t = tenants.createTenant('b1');
    t.jobId = 'b2';
    t.happiness = 20;
    expect(tenants.payFactor(t)).toBe(0.65);
  });

  it('pays a commuter less than any locally-employed tenant, but more than jobless', () => {
    const t = tenants.createTenant('b1');
    t.commuting = true;
    t.happiness = 90; // happiness shouldn't matter for commuters, only local employment does
    expect(tenants.payFactor(t)).toBe(0.7);
  });

  it('pays a jobless, non-commuting tenant the least (short of being cut off)', () => {
    const t = tenants.createTenant('b1');
    expect(tenants.payFactor(t)).toBe(0.6);
  });

  it('pays nothing when the home is cut off, regardless of employment', () => {
    const t = tenants.createTenant('b1');
    t.jobId = 'b2';
    t.happiness = 90;
    expect(tenants.payFactor(t, { connected: false, powered: true, watered: true })).toBe(0);
  });
});

describe('assignJobs commuting fallback', () => {
  it('hires locally when a job building has a free slot, leaving the tenant not commuting', () => {
    const world = new World(24, 48);
    world.tiles.clear();
    world.placeRoad(0, 0);
    const homeId = world.placeBuilding(1, 0, 'cottage');
    world.placeBuilding(0, 1, 'marketStall'); // no power/water demand, so no utility setup needed for this test
    world.recomputeConnectivity();
    const tenants = new TenantSystem();
    const t = tenants.createTenant(homeId);

    tenants.assignJobs(world);

    expect(t.jobId).not.toBeNull();
    expect(t.commuting).toBe(false);
  });

  it('marks a jobless tenant as commuting when no local job is free but their home road reaches a border stub', () => {
    const world = new World(24, 48);
    world.tiles.clear();
    world.placeRoad(0, 0);
    const homeId = world.placeBuilding(1, 0, 'cottage');
    world.recomputeConnectivity();
    const tenants = new TenantSystem();
    const t = tenants.createTenant(homeId);
    const home = world.buildings.get(homeId);
    const homeRoad = nearestRoadToBuilding(world, home);
    const borderReachable = new Set([homeRoad]);

    tenants.assignJobs(world, borderReachable);

    expect(t.jobId).toBeNull();
    expect(t.commuting).toBe(true);
    expect(t.daysWithoutJob).toBe(0);
  });

  it('leaves a jobless tenant neither employed nor commuting when their home road does not reach a border stub', () => {
    const world = new World(24, 48);
    world.tiles.clear();
    world.placeRoad(0, 0);
    const homeId = world.placeBuilding(1, 0, 'cottage');
    world.recomputeConnectivity();
    const tenants = new TenantSystem();
    const t = tenants.createTenant(homeId);

    tenants.assignJobs(world, new Set()); // no roads reach a border stub

    expect(t.jobId).toBeNull();
    expect(t.commuting).toBe(false);
    expect(t.daysWithoutJob).toBe(1);
  });

  it('treats a missing borderReachable argument the same as no border connection', () => {
    const world = new World(24, 48);
    world.tiles.clear();
    world.placeRoad(0, 0);
    const homeId = world.placeBuilding(1, 0, 'cottage');
    world.recomputeConnectivity();
    const tenants = new TenantSystem();
    const t = tenants.createTenant(homeId);

    tenants.assignJobs(world);

    expect(t.commuting).toBe(false);
  });
});

describe('resyncTenantIdCounters', () => {
  it('stops a freshly created tenant from colliding with an id already used in a loaded save', () => {
    // Simulates the id counter resetting on page load: build a "loaded"
    // tenants map containing a high id the in-process counter doesn't know
    // about, resync, then confirm the next created tenant lands above it
    // rather than reusing (and silently overwriting) it.
    const loaded = new Map([['t9999', { id: 't9999', homeId: 'bOld' }]]);
    resyncTenantIdCounters(loaded);

    const tenants = new TenantSystem();
    tenants.tenants = loaded;
    const fresh = tenants.createTenant('bNew');

    expect(fresh.id).not.toBe('t9999');
    expect(loaded.get('t9999').homeId).toBe('bOld'); // untouched, not overwritten
    expect(Number(fresh.id.slice(1))).toBeGreaterThan(9999);
  });
});
