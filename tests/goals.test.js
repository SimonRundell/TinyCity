import { describe, it, expect } from 'vitest';
import { GoalSystem } from '../src/engine/Sim/Goals.js';
import { scriptedGoals } from '../src/data/goals.js';

/** Minimal snapshot satisfying nothing by default; override per test. */
function baseSnapshot(overrides = {}) {
  return {
    roadTileCount: 0,
    buildingsBuilt: {},
    population: 0,
    rentClicksCollected: 0,
    tier: 1,
    jamsResolved: 0,
    cleanProfitableWeeks: 0,
    unserved: { noPower: 0, noWater: 0 },
    unemployed: 0,
    averageHappiness: 100,
    hasJam: false,
    unlockedJobBuildingNames: 'a Corner Shop',
    ...overrides,
  };
}

describe('GoalSystem scripted chain', () => {
  it('returns null when the current goal is not yet met', () => {
    const goals = new GoalSystem();
    expect(goals.update(baseSnapshot())).toBeNull();
  });

  it('returns the completed goal\'s own text and reward, and advances to the next scripted goal', () => {
    const goals = new GoalSystem();
    const result = goals.update(baseSnapshot({ roadTileCount: 1 }));
    expect(result).toEqual({ completed: true, text: scriptedGoals[0].text, reward: scriptedGoals[0].reward });
    expect(goals.current).toBe(scriptedGoals[1]);
    expect(goals.scriptedIndex).toBe(1);
  });

  it('walks through every scripted goal with its own text and reward, never reusing a stale value', () => {
    const goals = new GoalSystem();
    const snapshot = baseSnapshot();
    const seen = [];
    // Satisfy every scripted goal's condition up front; update() should still
    // advance and report them one at a time, in order.
    snapshot.roadTileCount = 1;
    snapshot.buildingsBuilt = { cottage: 1, generator: 1, pumpHouse: 1, cornerShop: 1, depot: 1 };
    snapshot.population = 6;
    snapshot.rentClicksCollected = 1;
    snapshot.tier = 2;
    snapshot.jamsResolved = 1;
    snapshot.cleanProfitableWeeks = 1;

    for (let i = 0; i < scriptedGoals.length; i++) {
      const result = goals.update(snapshot);
      expect(result.completed).toBe(true);
      seen.push(result);
    }

    expect(seen.map((r) => r.text)).toEqual(scriptedGoals.map((g) => g.text));
    expect(seen.map((r) => r.reward)).toEqual(scriptedGoals.map((g) => g.reward));
  });

  it('generates a template goal once the scripted chain is exhausted', () => {
    const goals = new GoalSystem();
    goals.scriptedIndex = scriptedGoals.length - 1;
    goals.current = scriptedGoals[scriptedGoals.length - 1];
    const snapshot = baseSnapshot({ cleanProfitableWeeks: 1 });
    const result = goals.update(snapshot);
    expect(result.completed).toBe(true);
    expect(goals.scriptedIndex).toBe(scriptedGoals.length);
    expect(goals.current).toBeTruthy();
    expect(goals.current.text).not.toBe(scriptedGoals[scriptedGoals.length - 1].text);
  });
});

describe('GoalSystem generated goals', () => {
  function pastScriptedChain() {
    const goals = new GoalSystem();
    goals.scriptedIndex = scriptedGoals.length;
    return goals;
  }

  it('resolves a population-target ("grow") goal once that population is reached', () => {
    const goals = pastScriptedChain();
    goals.current = { id: 'gen-tmpl-grow-1', text: 'Reach 20 tenants.', reward: 80, target: 20 };
    expect(goals.update(baseSnapshot({ population: 19 }))).toBeNull();
    const result = goals.update(baseSnapshot({ population: 20 }));
    expect(result).toEqual({ completed: true, text: 'Reach 20 tenants.', reward: 80 });
  });

  it('resolves a weakness goal (e.g. utilities) once the weakness is actually gone, not just on the next tick', () => {
    const goals = pastScriptedChain();
    goals.current = {
      id: 'gen-tmpl-utilities-1',
      text: 'Some buildings have no power or water. Build a Generator, Pump House or a bigger plant nearby.',
      reward: 100,
      isResolved: (s) => !s.unserved || s.unserved.noPower + s.unserved.noWater === 0,
    };
    expect(goals.update(baseSnapshot({ unserved: { noPower: 2, noWater: 0 } }))).toBeNull();
    const result = goals.update(baseSnapshot({ unserved: { noPower: 0, noWater: 0 } }));
    expect(result).toEqual({
      completed: true,
      text: 'Some buildings have no power or water. Build a Generator, Pump House or a bigger plant nearby.',
      reward: 100,
    });
  });

  it('replaces a completed generated goal with a fresh one, not a stale reference', () => {
    const goals = pastScriptedChain();
    goals.current = { id: 'gen-tmpl-jam-1', text: 'A road is jammed.', reward: 100, isResolved: (s) => !s.hasJam };
    goals.update(baseSnapshot({ hasJam: false }));
    expect(goals.current.id).not.toBe('gen-tmpl-jam-1');
  });
});
