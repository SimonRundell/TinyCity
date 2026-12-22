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
