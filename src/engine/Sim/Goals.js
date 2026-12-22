/**
 * Goals.js — tracks the scripted goal chain, then generates template goals
 * from current weaknesses once the chain is exhausted.
 */

import { scriptedGoals } from '../../data/goals.js';

const TEMPLATES = [
  {
    id: 'tmpl-utilities',
    make: (s) => (s.unserved && s.unserved.noPower + s.unserved.noWater > 0 ? { text: 'Some buildings have no power or water. Build a Generator, Pump House or a bigger plant nearby.', reward: 100 } : null),
  },
  {
    id: 'tmpl-jobs',
    make: (s) => (s.unemployed > 3 ? { text: `${s.unemployed} tenants have no job. Build a ${s.unlockedJobBuildingNames}.`, reward: 100 } : null),
  },
  {
    id: 'tmpl-happiness',
    make: (s) => (s.averageHappiness < 50 ? { text: 'Average happiness is low. Add a park or clinic nearby.', reward: 100 } : null),
  },
  {
    id: 'tmpl-jam',
    make: (s) => (s.hasJam ? { text: 'A road is jammed. Build an avenue or a second route.', reward: 100 } : null),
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
    if (this.scriptedIndex < scriptedGoals.length) {
      if (this.current.check(snapshot)) {
        this.completedIds.push(this.current.id);
        this.scriptedIndex += 1;
        this.current = scriptedGoals[this.scriptedIndex] || this.generateTemplateGoal(snapshot);
        return { completed: true, reward: scriptedGoals[this.scriptedIndex - 1].reward };
      }
    } else if (this.current.target != null) {
      if (snapshot.population >= this.current.target) {
        this.current = this.generateTemplateGoal(snapshot);
        return { completed: true, reward: this.current?.rewardGiven || 80 };
      }
    }
    return null;
  }

  generateTemplateGoal(snapshot) {
    const options = TEMPLATES.map((t) => t.make(snapshot)).filter(Boolean);
    const pick = options[Math.floor(Math.random() * options.length)] || { text: 'Keep growing the city.', reward: 50 };
    return { id: `gen-${Date.now()}`, text: pick.text, reward: pick.reward, target: pick.target, check: () => false };
  }
}
