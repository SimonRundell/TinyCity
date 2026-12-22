/**
 * Events.js — picks and tracks at most one random event at a time.
 */

import { events } from '../../data/events.js';

export class EventSystem {
  constructor() {
    this.active = null;
    this.daysLeft = 0;
  }

  /** Call once per game day. May start a new event if none is active. */
  tick(enabled) {
    if (!enabled) return null;
    if (this.active) {
      this.daysLeft -= 1;
      if (this.daysLeft <= 0) {
        const finished = this.active;
        this.active = null;
        return { type: 'ended', event: finished };
      }
      return null;
    }
    if (Math.random() < 0.08) {
      const totalWeight = events.reduce((sum, e) => sum + e.weight, 0);
      let roll = Math.random() * totalWeight;
      let chosen = events[0];
      for (const e of events) {
        if (roll < e.weight) {
          chosen = e;
          break;
        }
        roll -= e.weight;
      }
      this.active = chosen;
      this.daysLeft = Math.max(1, chosen.durationDays);
      return { type: 'started', event: chosen };
    }
    return null;
  }

  isActive(id) {
    return this.active?.id === id;
  }
}
