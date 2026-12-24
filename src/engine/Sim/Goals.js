/**
 * Goals.js — tracks the scripted goal chain, then generates template goals
 * from current weaknesses once the chain is exhausted.
 */

import { scriptedGoals } from '../../data/goals.js';

/**
 * Each template pairs `make` (does this weakness apply right now, and if
 * so what's the goal text/reward) with `isResolved` (has that weakness
 * gone away, so the generated goal is done) — the same condition read in
 * both directions, so a generated goal can actually complete once the
 * problem it names is fixed. `tmpl-grow` is the odd one out: it resolves
 * via a plain population `target` instead, checked directly in update().
 */
const TEMPLATES = [
  {
    id: 'tmpl-utilities',
    make: (s) => (s.unserved && s.unserved.noPower + s.unserved.noWater > 0 ? { text: 'Some buildings have no power or water. Build a Generator, Pump House or a bigger plant nearby.', reward: 100 } : null),
    isResolved: (s) => !s.unserved || s.unserved.noPower + s.unserved.noWater === 0,
  },
  {
    id: 'tmpl-jobs',
    make: (s) => (s.unemployed > 3 ? { text: `${s.unemployed} tenants have no job. Build a ${s.unlockedJobBuildingNames}.`, reward: 100 } : null),
    isResolved: (s) => s.unemployed <= 3,
  },
  {
    id: 'tmpl-happiness',
    make: (s) => (s.averageHappiness < 50 ? { text: 'Average happiness is low. Add a park or clinic nearby.', reward: 100 } : null),
    isResolved: (s) => s.averageHappiness >= 50,
  },
  {
    id: 'tmpl-jam',
    make: (s) => (s.hasJam ? { text: 'A road is jammed. Build an avenue or a second route.', reward: 100 } : null),
    isResolved: (s) => !s.hasJam,
  },
  {
    id: 'tmpl-grow',
    make: (s) => ({ text: `Reach ${Math.ceil((s.population + 10) / 10) * 10} tenants.`, reward: 80, target: Math.ceil((s.population + 10) / 10) * 10 }),
  },
];

export class GoalSystem {
  constructor() {
    this.scriptedIndex = 0;
    this.current = scriptedGoals[0];
    this.completedIds = [];
  }

  /** Evaluates the current goal against a state snapshot; advances if complete. */
  update(snapshot) {
    if (!this.current) return null;
    // Belt-and-braces against ever re-paying a goal already banked (e.g. if
    // `current` were ever restored to a stale value from an older save) —
    // completedIds is the one source of truth for "already paid out".
    if (this.completedIds.includes(this.current.id)) return null;

    if (this.scriptedIndex < scriptedGoals.length) {
      if (!this.current.check(snapshot)) return null;
      const completed = this.current;
      this.completedIds.push(completed.id);
      this.scriptedIndex += 1;
      this.current = scriptedGoals[this.scriptedIndex] || this.generateTemplateGoal(snapshot);
      return { completed: true, text: completed.text, reward: completed.reward };
    }

    // Past the scripted chain: a "Reach N tenants" goal resolves via its
    // own population target; every other generated goal resolves once the
    // weakness it names (see TEMPLATES) is no longer present.
    const done = this.current.target != null ? snapshot.population >= this.current.target : this.current.isResolved?.(snapshot);
    if (!done) return null;

    const completed = this.current;
    this.current = this.generateTemplateGoal(snapshot);
    return { completed: true, text: completed.text, reward: completed.reward };
  }

  generateTemplateGoal(snapshot) {
    const options = [];
    for (const t of TEMPLATES) {
      const made = t.make(snapshot);
      if (made) options.push({ ...made, id: `gen-${t.id}-${Date.now()}`, isResolved: t.isResolved });
    }
    return options[Math.floor(Math.random() * options.length)] || { id: `gen-fallback-${Date.now()}`, text: 'Keep growing the city.', reward: 50 };
  }
}
