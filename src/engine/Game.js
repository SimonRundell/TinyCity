/**
 * Game.js — the top-level game object. Owns the simulation state, exposes
 * commands (place road, place building, collect rent...) and a snapshot
 * for the React UI via a subscribe/useSyncExternalStore bridge. No
 * three.js import: the renderer reads this object, never the reverse.
 */

import { World, ROAD } from './World.js';
import { MUSIC_TRACKS } from '../data/music.js';
import { TenantSystem, resyncTenantIdCounters } from './Sim/Tenants.js';
import { TrafficSystem } from './Sim/Traffic.js';
import { nearestRoadToBuilding } from './Sim/Pathfinding.js';
import { GoalSystem } from './Sim/Goals.js';
import { EventSystem } from './Sim/Events.js';
import {
  recomputeHappiness,
  recomputeUtilities,
  countUnserved,
  accrueDailyRent,
  ageUnpaidRent,
  decayUnpaidRentContinuous,
  markRentDue,
  collectTenantRent,
  weeklyUpkeep,
  weeklyCommercialIncome,
  buildingWeeklyRate,
  computeCapacityDemand,
  computeInterestRate,
  computeCostIndex,
  computeMoveInChance,
  LOCAL_ONLY_FACTOR,
  RENT_LEVEL_MIN,
  RENT_LEVEL_MAX,
} from './Sim/Economy.js';
import { buildings, buildingsById } from '../data/buildings.js';
import { tiers } from '../data/tiers.js';
import { scriptedGoals } from '../data/goals.js';

/** One-off cash milestones (see Game.checkCashMilestones) — each fires its toast/fanfare at most once per city, ever. */
export const CASH_MILESTONES = [25000, 50000, 75000, 100000, 250000, 500000, 1000000];

export class Game {
  /** @param {{startingCash:number, gridStart:number, gridMax:number, ticksPerGameDay:number, debug:boolean}} config */
  constructor(config) {
    this.config = config;
    this.listeners = new Set();
    this.toasts = [];
    this.lastSnapshot = null;
    this.reset();
  }

  reset(seed) {
    this.world = new World(this.config.gridStart, this.config.gridMax);
    this.tenantSystem = new TenantSystem();
    this.trafficSystem = new TrafficSystem(this.world);
    this.goalSystem = new GoalSystem();
    this.eventSystem = new EventSystem();

    this.cash = this.config.startingCash;
    this.playerName = '';
    this.tickAccum = 0;
    this.gameDay = 0; // total days elapsed
    this.weekDay = 0; // 0..6
    this.speed = 1;
    this.paused = false;
    this.tier = 1;
    this.grantsUsedForTier = new Set();
    this.rentClicksCollected = 0;
    this.jamsResolved = 0;
    this.cleanProfitableWeeks = 0;
    this.consecutiveProfitableWeeks = 0;
    this.coinBubbles = new Map(); // buildingId -> { amount, late, arrears }
    this.weeklyHistory = [];
    this.weekNumber = 0; // ever-increasing; weeklyHistory itself is capped to the last 8 entries
    this.pendingWeeklyReport = null;
    this.interestRate = computeInterestRate([]);
    this.loan = null; // { principal, rate, termWeeks, weeksRemaining, weeklyPayment, totalRepayment }
    this.lastCollectClickAt = 0;
    this.combo = 0;
    this.settings = {
      quality: 'high',
      masterVolume: 0.7,
      effectsVolume: 0.8,
      ambienceVolume: 0.4,
      musicVolume: 0.5,
      musicTrack: MUSIC_TRACKS[0]?.id ?? null,
      reducedMotion: false,
      eventsEnabled: true,
      colourBlindOverlays: false,
    };
    this.weekAccumIncome = 0;
    this.weekAccumUpkeep = 0;
    this.weekAccumCommerce = 0;
    this.weekAccumLoanRepayment = 0;
    this.weekAccumMoveIns = 0;
    this.weekAccumMoveOuts = 0;
    this.cashMilestonesReached = new Set();
    this.snapshotDirty = true;
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify() {
    this.snapshotDirty = true;
    // Goal/tier checks run here (not only once per game day) so the goal
    // card and tier-ups react immediately to a placement, not after a delay.
    if (this.world) {
      this.checkTierUp();
      this.checkGoal();
      this.checkCashMilestones();
    }
    for (const fn of this.listeners) fn();
  }

  pushToast(text) {
    this.toasts.push({ id: `toast-${Date.now()}-${Math.random()}`, text });
    if (this.toasts.length > 3) this.toasts.shift();
  }

  // ---- Commands -----------------------------------------------------

  canAfford(amount) {
    return this.cash >= amount;
  }

  placeRoadLine(cells, kind = 'street') {
    const def = ROAD[kind];
    if (def.tier > this.tier) {
      this.pushToast('Not unlocked yet.');
      return false;
    }
    const newCells = cells.filter(([x, z]) => this.world.inBounds(x, z) && this.world.getTile(x, z).type !== 2);
    const cost = newCells.length * def.costPerTile;
    if (!this.canAfford(cost)) {
      this.pushToast('Not enough cash for this road.');
      return false;
    }
    for (const [x, z] of newCells) {
      this.world.placeRoad(x, z, kind);
    }
    this.cash -= cost;
    this.trafficSystem.onRoadsChanged();
    this.refreshUtilities();
    this.notify();
    return { cells: newCells, kind, cost };
  }

  /** Reverses the most recent road placement: removes the tiles and refunds the cost. */
  undoRoad(action) {
    if (!action) return;
    for (const [x, z] of action.cells) this.world.removeRoad(x, z);
    this.cash += action.cost;
    this.trafficSystem.onRoadsChanged();
    this.refreshUtilities();
    this.notify();
  }

  /** Reverses the most recent building placement: removes it and refunds the full cost. */
  undoBuilding(buildingId) {
    const b = this.world.buildings.get(buildingId);
    if (!b) return;
    const def = buildingsById[b.buildingId];
    this.weekAccumMoveOuts += b.tenantIds.length;
    for (const tid of [...b.tenantIds]) this.tenantSystem.removeTenant(tid);
    for (const tid of b.jobTenantIds) {
      const worker = this.tenantSystem.tenants.get(tid);
      if (worker) this.tenantSystem.releaseJob(worker);
    }
    this.world.removeBuilding(buildingId);
    this.cash += def.cost;
    this.trafficSystem.onRoadsChanged();
    this.refreshUtilities();
    this.notify();
  }

  bulldozeTile(x, z) {
    const tile = this.world.getTile(x, z);
    if (tile.type === 1) {
      const removed = this.world.removeRoad(x, z);
      if (!removed) {
        this.pushToast('This road leads out of town — it cannot be removed.');
        this.notify();
        return false;
      }
      this.trafficSystem.onRoadsChanged();
      this.refreshUtilities();
      this.notify();
      return true;
    }
    if (tile.type === 2) {
      for (const [id, b] of this.world.buildings) {
        if (b.x === tile.rootX && b.z === tile.rootZ) return this.bulldozeBuilding(id);
      }
    }
    return false;
  }

  bulldozeBuilding(buildingId) {
    const b = this.world.buildings.get(buildingId);
    if (!b) return false;
    const def = buildingsById[b.buildingId];
    const idLabel = `#${buildingId.replace(/^b/, '')}`;
    const workerCount = b.jobTenantIds.length;
    // A bulldozed dwelling's tenants aren't automatically out of a home: anyone
    // happy enough to stick around (>60%) looks for another vacant home in
    // town instead of leaving outright; only those who leave count as churn.
    let relocatedCount = 0;
    let leftTownCount = 0;
    for (const tid of [...b.tenantIds]) {
      const tenant = this.tenantSystem.tenants.get(tid);
      if (tenant && tenant.happiness > 60 && this.tenantSystem.relocateTenant(this.world, tenant, buildingId)) {
        relocatedCount += 1;
      } else {
        this.tenantSystem.removeTenant(tid);
        leftTownCount += 1;
      }
    }
    this.weekAccumMoveOuts += leftTownCount;
    for (const tid of b.jobTenantIds) {
      const worker = this.tenantSystem.tenants.get(tid);
      if (worker) this.tenantSystem.releaseJob(worker);
    }
    this.world.removeBuilding(buildingId);
    this.cash += Math.round(def.cost * 0.5);
    this.coinBubbles.delete(buildingId);
    this.trafficSystem.onRoadsChanged();
    this.refreshUtilities();
    if (relocatedCount > 0 && leftTownCount > 0) {
      this.pushToast(`${relocatedCount} tenant(s) relocated and ${leftTownCount} left town when ${def.name} ${idLabel} was bulldozed.`);
    } else if (relocatedCount > 0) {
      this.pushToast(`${relocatedCount} tenant(s) relocated when ${def.name} ${idLabel} was bulldozed.`);
    } else if (leftTownCount > 0) {
      this.pushToast(`${leftTownCount} tenant(s) left town when ${def.name} ${idLabel} was bulldozed.`);
    }
    if (workerCount > 0) this.pushToast(`${workerCount} worker(s) lost their job when ${def.name} ${idLabel} was bulldozed.`);
    this.notify();
    return true;
  }

  /**
   * @param {number} x
   * @param {number} z
   * @param {string} buildingId
   * @param {number} [manualFacing] fallback facing (0/90/180/270) if no
   * adjacent road is touched yet to autodetect from — see World.roadFacing.
   */
  placeBuilding(x, z, buildingId, manualFacing) {
    const def = buildingsById[buildingId];
    if (!def) return false;
    if (def.tier > this.tier) {
      this.pushToast('Not unlocked yet.');
      return false;
    }
    const [w, h] = def.size;
    if (!this.world.canPlaceFootprint(x, z, w, h)) {
      this.pushToast('Cannot build there.');
      return false;
    }
    if (!this.canAfford(def.cost)) {
      this.pushToast('Not enough cash for this building.');
      return false;
    }
    this.cash -= def.cost;
    const id = this.world.placeBuilding(x, z, buildingId, undefined, manualFacing);
    this.refreshUtilities();
    this.notify();
    return id;
  }

  /** Recomputes which buildings have power and water. Call after any change to buildings or roads. */
  refreshUtilities() {
    this.repairRentLevels();
    recomputeUtilities(this.world, { powerOut: this.eventSystem.isActive('powerCut') });
  }

  /**
   * Cost of living, derived live from the bank rate — never stored, so it
   * can never drift out of sync with it. See Economy.computeCostIndex for
   * why it moves opposite to the interest rate.
   */
  get costIndex() {
    return computeCostIndex(this.interestRate);
  }

  /**
   * Self-heals `rentLevel` on every building against the current rule
   * (housing, or any building with business income, is rateable). Buildings
   * placed under an older rule — or loaded from an old save — can end up
   * with a stale `rentLevel` that was never backfilled; this corrects them
   * in place rather than requiring a bulldoze/rebuild or a fresh reload.
   * Cheap: called from refreshUtilities, which already runs this often.
   */
  repairRentLevels() {
    for (const b of this.world.buildings.values()) {
      const def = buildingsById[b.buildingId];
      const shouldBeRateable = def.category === 'housing' || def.income > 0;
      if (shouldBeRateable && b.rentLevel == null) b.rentLevel = 1;
      else if (!shouldBeRateable && b.rentLevel != null) b.rentLevel = null;
    }
  }

  /**
   * Once per day: toasts when a trade-dependent building's border
   * connection changes, so gaining (or losing) a trade route is actually
   * noticeable rather than a silent change to a number in the weekly
   * report. Stores the last-seen state directly on the building record
   * (`tradeConnected`), which rides along through save/load for free.
   */
  checkTradeConnections() {
    const borderReachable = this.trafficSystem.graph.reachableFrom(this.world.borderStubs);
    for (const b of this.world.buildings.values()) {
      const def = buildingsById[b.buildingId];
      if (!def.tradeDependent) continue;
      const roadKey = nearestRoadToBuilding(this.world, b);
      const connected = !!roadKey && borderReachable.has(roadKey);
      const idLabel = `#${b.id.replace(/^b/, '')}`;
      if (b.tradeConnected === undefined) {
        // First time we've seen this building; just record it, no toast.
      } else if (connected && !b.tradeConnected) {
        this.pushToast(`${def.name} ${idLabel} is now connected to a trade route — earning its full rate.`);
      } else if (!connected && b.tradeConnected) {
        this.pushToast(`${def.name} ${idLabel} lost its trade route connection — back to local sales only.`);
      }
      b.tradeConnected = connected;
    }
  }

  /**
   * @param {string} buildingId
   * @returns {boolean} true if this (trade-dependent) building's road network
   * currently reaches a border stub. Buildings that aren't trade-dependent
   * always return true, since the question doesn't apply to them.
   */
  isTradeConnected(buildingId) {
    const b = this.world.buildings.get(buildingId);
    if (!b) return false;
    const def = buildingsById[b.buildingId];
    if (!def.tradeDependent) return true;
    const roadKey = nearestRoadToBuilding(this.world, b);
    if (!roadKey) return false;
    return this.trafficSystem.graph.reachableFrom(this.world.borderStubs).has(roadKey);
  }

  /**
   * Rebuilds the coin bubbles from tenants whose rent is due and uncollected.
   * Each tenant falls due on their own day, so a bubble grows through the week.
   */
  rebuildCoinBubbles() {
    const bubbles = new Map();
    for (const b of this.world.buildings.values()) {
      if (buildingsById[b.buildingId].category === 'housing') {
        let total = 0;
        let late = false;
        let arrears = false;
        for (const tid of b.tenantIds) {
          const t = this.tenantSystem.tenants.get(tid);
          if (!t || !t.rentDue) continue;
          total += t.rentOwed;
          if (t.lateDays > 0) late = true;
          if (t.inArrears) arrears = true;
        }
        if (total >= 0.5) bubbles.set(b.id, { type: 'rent', amount: Math.round(total), late, arrears });
      } else if (b.rateOwed > 0) {
        // Business rates (Silver coin): a flat lump every 28 days, see
        // runDay — no lateness/arrears concept, so those flags stay false.
        bubbles.set(b.id, { type: 'rate', amount: Math.round(b.rateOwed), late: false, arrears: false });
      }
    }
    this.coinBubbles = bubbles;
  }

  /** Takes the rent from every due tenant in a building. @returns {number} raw amount collected */
  takeDueRent(building) {
    let total = 0;
    for (const tid of building.tenantIds) {
      const t = this.tenantSystem.tenants.get(tid);
      if (t && t.rentDue) total += collectTenantRent(t);
    }
    return total;
  }

  /** Takes a building's owed business rate (the Silver coin amount). @returns {number} raw amount collected */
  takeDueRate(building) {
    const amount = building.rateOwed || 0;
    building.rateOwed = 0;
    return amount;
  }

  /** Handling fee taken by Collect All on rent, as a fraction of the rent collected. */
  static COLLECT_ALL_FEE = 0.05;
  /** Handling fee taken by Collect All on business rates (Silver coins) — higher than rent's, since a bigger lump sum is at stake. */
  static COLLECT_ALL_RATE_FEE = 0.075;

  /**
   * Collects every coin bubble in one go. No combo bonus, and a handling
   * fee (rent and business rates are feed separately, at their own rates),
   * so clicking individual coins still pays better.
   * @returns {{total:number, count:number, fee:number}} net cash gained, buildings collected, fee kept back
   */
  collectAll() {
    let grossRent = 0;
    let grossRate = 0;
    let count = 0;
    for (const id of Array.from(this.coinBubbles.keys())) {
      const b = this.world.buildings.get(id);
      if (!b) continue;
      const bubble = this.coinBubbles.get(id);
      if (bubble.type === 'rate') grossRate += this.takeDueRate(b);
      else grossRent += this.takeDueRent(b);
      count += 1;
    }
    if (count === 0) return { total: 0, count: 0, fee: 0 };
    const rentFee = Math.round(grossRent * Game.COLLECT_ALL_FEE);
    const rateFee = Math.round(grossRate * Game.COLLECT_ALL_RATE_FEE);
    const rentNet = Math.round(grossRent) - rentFee;
    const rateNet = Math.round(grossRate) - rateFee;
    const total = rentNet + rateNet;
    const fee = rentFee + rateFee;
    this.cash += total;
    this.weekAccumIncome += rentNet;
    this.weekAccumCommerce += rateNet;
    if (grossRent > 0) this.rentClicksCollected += 1;
    this.coinBubbles = new Map();
    this.notify();
    return { total, count, fee };
  }

  /** Clicks a coin bubble on a building to collect instantly. Rent gets a combo bonus for quick clicking; business rates are a flat amount, no combo. */
  collectCoin(buildingId) {
    const bubble = this.coinBubbles.get(buildingId);
    if (!bubble) return 0;
    const b = this.world.buildings.get(buildingId);
    if (!b) return 0;
    if (bubble.type === 'rate') {
      const total = Math.round(this.takeDueRate(b));
      this.cash += total;
      this.weekAccumCommerce += total;
      this.coinBubbles.delete(buildingId);
      this.notify();
      return total;
    }
    let total = this.takeDueRent(b);
    const now = performance.now();
    this.combo = now - this.lastCollectClickAt < 1500 ? this.combo + 1 : 0;
    this.lastCollectClickAt = now;
    const comboBonus = Math.min(0.3, this.combo * 0.05);
    total = Math.round(total * (1 + comboBonus));
    this.cash += total;
    this.weekAccumIncome += total;
    this.coinBubbles.delete(buildingId);
    this.rentClicksCollected += 1;
    this.notify();
    return total;
  }

  evictBuilding(buildingId) {
    const b = this.world.buildings.get(buildingId);
    if (!b) return;
    const evicted = b.tenantIds.filter((tid) => this.tenantSystem.tenants.get(tid)?.inArrears);
    this.weekAccumMoveOuts += evicted.length;
    for (const tid of evicted) this.removeTenantEverywhere(tid);
    b.tenantIds = b.tenantIds.filter((id) => !evicted.includes(id));
    this.rebuildCoinBubbles();
    this.pushToast(`Evicted ${evicted.length} tenant(s) in arrears.`);
    this.notify();
  }

  /** Removes a tenant and cleans up every reference to them (home, job), but does not notify or toast. */
  removeTenantEverywhere(tenantId) {
    const tenant = this.tenantSystem.tenants.get(tenantId);
    if (!tenant) return;
    if (tenant.jobId) {
      const job = this.world.buildings.get(tenant.jobId);
      if (job) job.jobTenantIds = job.jobTenantIds.filter((id) => id !== tenantId);
    }
    this.tenantSystem.removeTenant(tenantId);
  }

  /**
   * Evicts one specific tenant immediately, regardless of arrears status —
   * for picking off a chronically late or heavily-owing tenant by hand from
   * the Accounts tenant report, rather than waiting out the 3-day arrears
   * threshold or evicting an entire building's arrears at once.
   */
  evictTenant(tenantId) {
    const tenant = this.tenantSystem.tenants.get(tenantId);
    if (!tenant) return false;
    const home = this.world.buildings.get(tenant.homeId);
    if (home) home.tenantIds = home.tenantIds.filter((id) => id !== tenantId);
    this.weekAccumMoveOuts += 1;
    this.removeTenantEverywhere(tenantId);
    this.rebuildCoinBubbles();
    this.pushToast(`${tenant.name} was evicted.`);
    this.notify();
    return true;
  }

  /**
   * A tenant should only ever be listed in their actual home's tenantIds
   * (see tenant.homeId). A historical bug left stale duplicate references
   * behind in other buildings, which double-counts that tenant's rent in
   * every display that sums per building — coin bubbles, Collect All,
   * occupancy — even though collecting it only ever pays them once (the
   * first building to collect zeroes their balance, so the second comes up
   * short). Strips any such stale reference. Safe to call repeatedly.
   */
  repairDuplicateTenantHomes() {
    for (const b of this.world.buildings.values()) {
      b.tenantIds = b.tenantIds.filter((tid) => this.tenantSystem.tenants.get(tid)?.homeId === b.id);
    }
  }

  /**
   * Same fix as repairDuplicateTenantHomes, for the jobs side: a tenant
   * should only ever be listed in their actual workplace's jobTenantIds (see
   * tenant.jobId). Stale duplicate references inflate every building's
   * worker count (looks fully staffed when it isn't) and, city-wide, make
   * "Job vacancies" read far lower than the true number of open jobs, since
   * built job capacity is compared against an inflated occupied count.
   * Strips any such stale reference. Safe to call repeatedly.
   */
  repairDuplicateTenantJobs() {
    for (const b of this.world.buildings.values()) {
      b.jobTenantIds = b.jobTenantIds.filter((tid) => this.tenantSystem.tenants.get(tid)?.jobId === b.id);
    }
  }

  /**
   * @returns {object[]} every current tenant city-wide with their home and
   * job status, for Accounts' full roster — unlike listTroubledTenants,
   * this includes tenants who are all paid up, so population can actually
   * be audited (who's here, not just who's a payment problem).
   */
  listAllTenants() {
    return Array.from(this.tenantSystem.tenants.values())
      .map((t) => {
        const home = this.world.buildings.get(t.homeId);
        const homeDef = home && buildingsById[home.buildingId];
        const job = t.jobId ? this.world.buildings.get(t.jobId) : null;
        const jobDef = job && buildingsById[job.buildingId];
        return {
          id: t.id,
          name: t.name,
          homeId: t.homeId,
          homeName: homeDef ? `${homeDef.name} #${t.homeId.replace(/^b/, '')}` : 'Unknown home',
          jobStatus: t.commuting ? 'Commuting' : jobDef ? `${jobDef.name} #${t.jobId.replace(/^b/, '')}` : 'Jobless',
          happiness: Math.round(t.happiness),
        };
      })
      .sort((a, b) => a.homeId.localeCompare(b.homeId, undefined, { numeric: true }) || a.name.localeCompare(b.name));
  }

  /** @returns {Array<{building:object, tenants:{id:string,name:string}[]}>} every occupied home and who lives there, for the "Who lives where" overlay. */
  listOccupants() {
    const out = [];
    for (const b of this.world.buildings.values()) {
      const def = buildingsById[b.buildingId];
      if (def.category !== 'housing' || b.tenantIds.length === 0) continue;
      const tenants = b.tenantIds
        .map((tid) => this.tenantSystem.tenants.get(tid))
        .filter(Boolean)
        .map((t) => ({ id: t.id, name: t.name }));
      if (tenants.length > 0) out.push({ building: b, tenants });
    }
    return out;
  }

  /**
   * @param {number} [limit]
   * @returns {object[]} the most troublesome tenants city-wide — owing rent
   * or with a history of lateness — worst first, for the Accounts screen.
   * Tenants who are all paid up and have never been late aren't troubled,
   * so they don't appear here at all.
   */
  listTroubledTenants(limit = 20) {
    return Array.from(this.tenantSystem.tenants.values())
      .filter((t) => t.rentOwed > 0.5 || t.lateDays > 0)
      .map((t) => {
        const home = this.world.buildings.get(t.homeId);
        const homeDef = home && buildingsById[home.buildingId];
        return {
          id: t.id,
          name: t.name,
          homeId: t.homeId,
          homeName: homeDef ? `${homeDef.name} #${t.homeId.replace(/^b/, '')}` : 'Unknown home',
          owed: Math.round(t.rentOwed),
          lateDays: t.lateDays,
          inArrears: t.inArrears,
          happiness: Math.round(t.happiness),
        };
      })
      .sort((a, b) => {
        if (a.inArrears !== b.inArrears) return a.inArrears ? -1 : 1;
        if (b.lateDays !== a.lateDays) return b.lateDays - a.lateDays;
        return b.owed - a.owed;
      })
      .slice(0, limit);
  }

  /** Pushes a toast naming who just moved in, where, and their rent-due day. */
  announceMoveIn(tenantId) {
    const tenant = this.tenantSystem.tenants.get(tenantId);
    if (!tenant) return;
    const home = this.world.buildings.get(tenant.homeId);
    if (!home) return;
    const def = buildingsById[home.buildingId];
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const idLabel = `#${home.id.replace(/^b/, '')}`;
    const rent = Math.round(def.rent * home.rentLevel);
    this.weekAccumMoveIns += 1;
    this.pushToast(`${tenant.name} moved into ${def.name} ${idLabel} — £${rent}/week, due each ${dayNames[tenant.dueDay]}.`);
  }

  /**
   * Sets a building's rent/rate level (1 = standard rate, RENT_LEVEL_MIN to
   * RENT_LEVEL_MAX range). Higher rent means more income but, for housing,
   * lower happiness and weaker demand from prospective tenants; lower rent
   * is the reverse trade-off.
   */
  setRent(buildingId, rentLevel) {
    const b = this.world.buildings.get(buildingId);
    if (!b || b.rentLevel == null) return false;
    b.rentLevel = Math.max(RENT_LEVEL_MIN, Math.min(RENT_LEVEL_MAX, Math.round(rentLevel * 20) / 20));
    this.notify();
    return true;
  }

  /** @returns {object[]} every building with an adjustable rate (housing rent or commercial rate), for the Rent Manager and the Building IDs overlay. */
  listRateableBuildings() {
    return Array.from(this.world.buildings.values()).filter((b) => b.rentLevel != null);
  }

  /** @returns {Array<{building:object, vacant:number, capacity:number}>} housing buildings with at least one free bed, for the Tenant Vacancies overlay. */
  listHomeVacancies() {
    const out = [];
    for (const b of this.world.buildings.values()) {
      const def = buildingsById[b.buildingId];
      if (def.category !== 'housing') continue;
      const vacant = def.capacity - b.tenantIds.length;
      if (vacant > 0) out.push({ building: b, vacant, capacity: def.capacity });
    }
    return out;
  }

  /** @returns {Array<{building:object, vacant:number, capacity:number}>} workplaces (jobs or utility) with at least one open slot, for the Job Vacancies overlay. */
  listJobVacancies() {
    const out = [];
    for (const b of this.world.buildings.values()) {
      const def = buildingsById[b.buildingId];
      if (def.category !== 'jobs' && def.category !== 'utility') continue;
      const vacant = def.capacity - b.jobTenantIds.length;
      if (vacant > 0) out.push({ building: b, vacant, capacity: def.capacity });
    }
    return out;
  }

  /**
   * Adjusts several housing buildings' rent by the same relative percentage
   * at once (Rent Manager's "apply to selected/all"). Each building scales
   * from its own current rent, so a dwelling at 50% standard and one at
   * 120% standard both rise (or fall) by the same proportion and stay
   * distinct — this must never overwrite everyone to one flat level.
   * Buildings that no longer exist or aren't housing are silently skipped.
   * @param {string[]} buildingIds
   * @param {number} percentChange e.g. 0.1 for +10%, -0.1 for -10%
   * @returns {number} how many buildings were actually updated
   */
  adjustRentMany(buildingIds, percentChange) {
    let count = 0;
    for (const id of buildingIds) {
      const b = this.world.buildings.get(id);
      if (!b || b.rentLevel == null) continue;
      b.rentLevel = Math.max(RENT_LEVEL_MIN, Math.min(RENT_LEVEL_MAX, Math.round(b.rentLevel * (1 + percentChange) * 20) / 20));
      count += 1;
    }
    if (count > 0) this.notify();
    return count;
  }

  acceptCouncilGrant() {
    if (this.grantsUsedForTier.has(this.tier)) return false;
    this.grantsUsedForTier.add(this.tier);
    this.cash += 1000;
    this.pushToast('Council grant received: +£1,000.');
    this.notify();
    return true;
  }

  // ---- Bank loans -------------------------------------------------------
  // Unlike the council grant (a one-off, free, per-tier top-up), a loan is
  // real borrowing: a lump sum now, repaid in equal weekly instalments that
  // include interest. The rate is quoted off `this.interestRate` (see
  // Economy.computeInterestRate) at the moment the loan is taken and then
  // locked in for its whole term, same as a fixed-rate loan in reality.

  /** Preset loan packages. `markup` is added to today's base rate — longer terms cost a bit more overall. */
  static LOAN_PACKAGES = [
    { id: 'short', name: 'Short-term', principal: 3000, termWeeks: 10, markup: 0 },
    { id: 'medium', name: 'Medium-term', principal: 10000, termWeeks: 25, markup: 0.02 },
    { id: 'long', name: 'Long-term', principal: 25000, termWeeks: 50, markup: 0.04 },
  ];

  /** @returns {object[]} the loan packages quoted at today's rate, for the Accounts screen. */
  quoteLoanPackages() {
    return Game.LOAN_PACKAGES.map((pkg) => {
      const rate = this.interestRate + pkg.markup;
      const totalRepayment = Math.round(pkg.principal * (1 + rate));
      const weeklyPayment = Math.round(totalRepayment / pkg.termWeeks);
      return { ...pkg, rate, totalRepayment, weeklyPayment };
    });
  }

  /** @returns {{rate:number, label:string, loan:object|null, costIndex:number, costLabel:string}} the bank's current mood, cost of living, and any active loan. */
  getBankStatus() {
    const rate = this.interestRate;
    let label;
    if (rate <= 0.06) label = 'Boom — credit is cheap';
    else if (rate <= 0.1) label = 'Growing';
    else if (rate <= 0.14) label = 'Steady';
    else if (rate <= 0.18) label = 'Struggling';
    else label = 'Bust — credit is expensive';

    const costIndex = this.costIndex;
    let costLabel;
    if (costIndex >= 1.2) costLabel = 'Rising fast — boom-time demand is pushing prices up';
    else if (costIndex >= 1.05) costLabel = 'Creeping up';
    else if (costIndex > 0.95) costLabel = 'Stable';
    else if (costIndex > 0.8) costLabel = 'Easing';
    else costLabel = 'Falling — weak demand is dragging prices down';

    return { rate, label, loan: this.loan, costIndex, costLabel };
  }

  /** Takes out one of the preset loan packages. Only one loan may be active at a time. */
  takeLoan(packageId) {
    if (this.loan) {
      this.pushToast('Already repaying a loan — pay it off before taking another.');
      return false;
    }
    const pkg = this.quoteLoanPackages().find((p) => p.id === packageId);
    if (!pkg) return false;
    this.cash += pkg.principal;
    this.loan = {
      principal: pkg.principal,
      rate: pkg.rate,
      termWeeks: pkg.termWeeks,
      weeksRemaining: pkg.termWeeks,
      weeklyPayment: pkg.weeklyPayment,
      totalRepayment: pkg.totalRepayment,
    };
    this.pushToast(
      `Borrowed £${pkg.principal.toLocaleString()} over ${pkg.termWeeks} weeks at ${Math.round(pkg.rate * 100)}% — £${pkg.weeklyPayment.toLocaleString()}/week.`,
    );
    this.notify();
    return true;
  }

  /** Pays off the remaining loan balance in one go, if affordable. */
  repayLoanInFull() {
    if (!this.loan) return false;
    const remaining = Math.round(this.loan.weeklyPayment * this.loan.weeksRemaining);
    if (this.cash < remaining) {
      this.pushToast(`Not enough cash to pay off the remaining £${remaining.toLocaleString()}.`);
      return false;
    }
    this.cash -= remaining;
    this.pushToast(`Loan paid off early — £${remaining.toLocaleString()} settled.`);
    this.loan = null;
    this.notify();
    return true;
  }

  setSpeed(speed) {
    this.speed = speed;
    this.paused = speed === 0;
    this.notify();
  }

  togglePause() {
    this.paused = !this.paused;
    this.notify();
  }

  // ---- Simulation -----------------------------------------------------

  /** @param {number} dt real seconds since last call. */
  update(dt) {
    if (this.paused || this.speed === 0) return;
    const ticksPerSecond = this.config.ticksPerGameDay / 60; // ~1x = full day in ~60s
    const ticksThisFrame = dt * ticksPerSecond * this.speed;
    this.tickAccum += ticksThisFrame;
    this.trafficSystem.step(dt * this.speed);

    // Unpaid overdue rent erodes continuously through the day (see
    // decayUnpaidRentContinuous) rather than in one jump at the day
    // boundary, so the Collect All total visibly ticks down as it happens.
    decayUnpaidRentContinuous(this.tenantSystem, ticksThisFrame / this.config.ticksPerGameDay);

    let daysRan = false;
    while (this.tickAccum >= this.config.ticksPerGameDay) {
      this.tickAccum -= this.config.ticksPerGameDay;
      this.runDay();
      daysRan = true;
    }

    this.trafficSystem.sampleTrips(this.tenantSystem, dt * ticksPerSecond * this.speed, this.config.ticksPerGameDay);

    // Throttle React updates to about 10 per second; a day boundary always
    // notifies immediately so cash/population changes aren't delayed.
    this.notifyAccum = (this.notifyAccum || 0) + dt;
    if (daysRan || this.notifyAccum >= 0.1) {
      this.notifyAccum = 0;
      this.rebuildCoinBubbles();
      this.notify();
    }
  }

  runDay() {
    this.gameDay += 1;
    this.weekDay = (this.weekDay + 1) % 7;

    this.refreshUtilities();
    this.checkTradeConnections();
    if (Math.random() < computeMoveInChance(this.world, this.tenantSystem)) {
      const tenantId = this.tenantSystem.tryMoveIn(this.world);
      if (tenantId) this.announceMoveIn(tenantId);
    }
    const borderReachable = this.trafficSystem.graph.reachableFrom(this.world.borderStubs);
    this.tenantSystem.assignJobs(this.world, borderReachable);
    recomputeHappiness(this.world, this.tenantSystem, this.trafficSystem, this.costIndex);

    if (this.trafficSystem.hasAnyJam() === false && this._hadJam) {
      this.jamsResolved += 1;
    }
    this._hadJam = this.trafficSystem.hasAnyJam();

    // Rent: everyone accrues daily, but each tenant only falls due on their own day.
    accrueDailyRent(this.world, this.tenantSystem);
    ageUnpaidRent(this.tenantSystem);
    markRentDue(this.tenantSystem, this.weekDay);
    // Business rates: paid as a lump sum every 28 days per building (a
    // "Silver coin"), 4x the weekly rate, instead of continuously — each
    // building's own due day is derived from its id, so they land spread
    // across the 4-week cycle rather than all together. Only commercial
    // buildings (non-housing, income>0) participate; housing keeps its own
    // tenant-level rent. A building already sitting on an uncollected
    // amount doesn't get a second one stacked on top.
    for (const b of this.world.buildings.values()) {
      if (b.rateOwed == null || b.rateOwed > 0) continue;
      if (!b.connected || !b.powered || !b.watered) continue;
      if (this.gameDay % 28 !== Number(b.id.slice(1)) % 28) continue;
      b.rateOwed = Math.round(buildingWeeklyRate(this.world, b, borderReachable) * 4);
    }
    // Stale duplicate tenant references (see repairDuplicateTenantHomes doc
    // comment) have so far only been scrubbed on save load; running them
    // here too, every rent day, catches any that form mid-session before
    // they can double-count into two coin bubbles.
    if (this.weekDay === 0) {
      this.repairDuplicateTenantHomes();
      this.repairDuplicateTenantJobs();
    }
    this.rebuildCoinBubbles();

    if (this.weekDay === 0) this.runRentDay();
    if (this.coinBubbles.size > 0 && Math.random() < 0.5) {
      const ids = Array.from(this.coinBubbles.keys());
      this.trafficSystem.spawnCollector(ids[Math.floor(Math.random() * ids.length)]);
    }

    const upkeep = (weeklyUpkeep(this.world) * this.costIndex) / 7;
    this.cash -= upkeep;
    this.weekAccumUpkeep += upkeep;

    if (this.loan) {
      const dailyLoanPayment = this.loan.weeklyPayment / 7;
      this.cash -= dailyLoanPayment;
      this.weekAccumLoanRepayment += dailyLoanPayment;
    }

    const eventResult = this.eventSystem.tick(this.settings.eventsEnabled);
    if (eventResult?.type === 'started') this.pushToast(eventResult.event.text);
    if (eventResult) this.refreshUtilities();

    // checkTierUp/checkGoal run from notify(), not here — runDay() is always
    // followed by an immediate notify() in the same tick (see update()'s
    // daysRan handling), so calling them here too just double-evaluates the
    // same snapshot and can double-advance the goal chain, pushing two
    // "Goal complete" toasts for what was really one moment.

    if (this.cash < 0 && !this.overdrawn) {
      this.overdrawn = true;
      this.pushToast('Overdrawn: upkeep still applies. Check the goal card for a recovery path.');
    } else if (this.cash >= 0) {
      this.overdrawn = false;
    }
  }

  /** End of week: builds the weekly report. Rent itself falls due per tenant, see runDay. */
  runRentDay() {
    const net = this.weekAccumIncome + this.weekAccumCommerce - this.weekAccumUpkeep - this.weekAccumLoanRepayment;
    const late = Array.from(this.tenantSystem.tenants.values()).filter((t) => t.lateDays > 0).length;
    this.weekNumber += 1;
    this.weeklyHistory.push({
      week: this.weekNumber,
      income: Math.round(this.weekAccumIncome),
      commerce: Math.round(this.weekAccumCommerce),
      upkeep: Math.round(this.weekAccumUpkeep),
      loanRepayment: Math.round(this.weekAccumLoanRepayment),
      net: Math.round(net),
      moveIns: this.weekAccumMoveIns,
      moveOuts: this.weekAccumMoveOuts,
      netMigration: this.weekAccumMoveIns - this.weekAccumMoveOuts,
      ...computeCapacityDemand(this.world, this.tenantSystem),
    });
    if (this.weeklyHistory.length > 8) this.weeklyHistory.shift();
    this.interestRate = computeInterestRate(this.weeklyHistory);

    if (net > 0) {
      this.consecutiveProfitableWeeks += 1;
      if (late === 0) this.cleanProfitableWeeks += 1;
    } else {
      this.consecutiveProfitableWeeks = 0;
    }

    if (this.loan) {
      this.loan.weeksRemaining -= 1;
      if (this.loan.weeksRemaining <= 0) {
        this.pushToast(`Loan fully repaid — £${this.loan.totalRepayment.toLocaleString()} repaid in total.`);
        this.loan = null;
      }
    }

    this.pendingWeeklyReport = {
      income: Math.round(this.weekAccumIncome),
      commerce: Math.round(this.weekAccumCommerce),
      upkeep: Math.round(this.weekAccumUpkeep),
      loanRepayment: Math.round(this.weekAccumLoanRepayment),
      net: Math.round(net),
      moveIns: this.weekAccumMoveIns,
      moveOuts: this.weekAccumMoveOuts,
      netMigration: this.weekAccumMoveIns - this.weekAccumMoveOuts,
      late,
      problem: this.biggestProblem(),
      history: [...this.weeklyHistory],
    };
    this.weekAccumIncome = 0;
    this.weekAccumUpkeep = 0;
    this.weekAccumCommerce = 0;
    this.weekAccumLoanRepayment = 0;
    this.weekAccumMoveIns = 0;
    this.weekAccumMoveOuts = 0;
  }

  /** @returns {object[]} every trade-dependent building (Workshop/Factory) with its live connection status and current rate, for the Accounts screen. */
  listTradeBuildings() {
    return Array.from(this.world.buildings.values())
      .filter((b) => buildingsById[b.buildingId].tradeDependent)
      .map((b) => {
        const def = buildingsById[b.buildingId];
        const servedOk = b.connected && b.powered && b.watered;
        const connected = this.isTradeConnected(b.id);
        const rate = servedOk ? Math.round(def.income * b.rentLevel * (connected ? 1 : LOCAL_ONLY_FACTOR)) : 0;
        return { id: b.id, name: def.name, servedOk, connected, rate, fullRate: def.income };
      })
      .sort((a, b) => Number(a.id.slice(1)) - Number(b.id.slice(1)));
  }

  /**
   * Bundles everything the Accounts screen shows: performance stats,
   * current capacity-vs-demand, the week-by-week history (which already
   * carries capacity/demand alongside income/upkeep — see runRentDay),
   * and the live trade-building breakdown. Safe to call any time, not
   * just at week's end.
   */
  getAccountsSnapshot() {
    const borderReachable = this.trafficSystem.graph.reachableFrom(this.world.borderStubs);
    return {
      cash: Math.round(this.cash),
      weeklyRateRunRate: Math.round(weeklyCommercialIncome(this.world, borderReachable)),
      population: this.tenantSystem.tenants.size,
      jobs: Array.from(this.tenantSystem.tenants.values()).filter((t) => t.jobId).length,
      tier: this.tier,
      tierName: tiers.find((t) => t.id === this.tier)?.name,
      consecutiveProfitableWeeks: this.consecutiveProfitableWeeks,
      jamsResolved: this.jamsResolved,
      current: computeCapacityDemand(this.world, this.tenantSystem),
      history: [...this.weeklyHistory],
      trade: this.listTradeBuildings(),
      bank: this.getBankStatus(),
      loanPackages: this.quoteLoanPackages(),
      troubledTenants: this.listTroubledTenants(),
      allTenants: this.listAllTenants(),
      migrationThisWeek: {
        moveIns: this.weekAccumMoveIns,
        moveOuts: this.weekAccumMoveOuts,
        net: this.weekAccumMoveIns - this.weekAccumMoveOuts,
      },
    };
  }

  /** @returns {string} a friendly list of job buildings unlocked at the current tier, for advice text. */
  unlockedJobBuildingNames() {
    const options = buildings.filter((b) => b.category === 'jobs' && b.tier <= this.tier).map((b) => b.name);
    if (options.length === 0) return 'a job building once one unlocks';
    if (options.length === 1) return options[0];
    return `${options.slice(0, -1).join(', ')} or ${options[options.length - 1]}`;
  }

  biggestProblem() {
    const tenants = Array.from(this.tenantSystem.tenants.values());
    const unemployed = tenants.filter((t) => !t.jobId).length;
    const avgHappiness = tenants.length ? tenants.reduce((s, t) => s + t.happiness, 0) / tenants.length : 100;
    const unserved = countUnserved(this.world);
    if (unserved.noPower > 0) return `${unserved.noPower} building(s) have no power. Build a Generator${this.tier >= 3 ? ' or Power Plant' : ''} nearby, or check an existing one is not full.`;
    if (unserved.noWater > 0) return `${unserved.noWater} building(s) have no water or sewage. Build a Pump House${this.tier >= 3 ? ' or Water Plant' : ''} nearby, or check an existing one is not full.`;
    if (unemployed > 3) return `${unemployed} tenants have no job. Build a ${this.unlockedJobBuildingNames()} nearby.`;
    if (avgHappiness < 50) return 'Happiness is low across the city. Add a park, clinic or school.';
    if (this.trafficSystem.hasAnyJam()) return 'A road is jammed. Build an avenue or a second route.';
    if (this.cash < 500) return 'Cash is getting low. Collect rent promptly and watch upkeep.';
    return 'No major problems this week. Keep growing steadily.';
  }

  checkTierUp() {
    const snap = this.buildSnapshotForRules();
    for (let i = tiers.length - 1; i >= 0; i--) {
      if (tiers[i].requirement(snap) && this.tier < tiers[i].id) {
        this.tier = tiers[i].id;
        this.pushToast(`Tier up: ${tiers[i].name}! Unlocked: ${tiers[i].unlockText}`);
        break;
      }
    }
  }

  checkGoal() {
    const snap = this.buildSnapshotForRules();
    const result = this.goalSystem.update(snap);
    if (result?.completed) {
      this.cash += result.reward;
      this.pushToast(`Goal complete: ${result.text} +£${result.reward.toLocaleString()}.`);
    }
  }

  /**
   * @returns {string|null} a plain-English list of what's still missing to
   * reach the next tier (e.g. "To reach Town tier: 12 more average
   * happiness, and build a School."), or null once already at the top tier.
   * Reads the same `progressChecks` each tier's `requirement` is built
   * from (data/tiers.js), so this can never disagree with what actually
   * unlocks the tier.
   */
  tierProgress() {
    const next = tiers[this.tier]; // tier is 1-indexed, array is 0-indexed, so tiers[this.tier] is the next one up
    if (!next) return null;
    const snap = this.buildSnapshotForRules();
    const gaps = next.progressChecks.filter((c) => !c.met(snap)).map((c) => c.gap(snap));
    if (gaps.length === 0) return null; // met but hasn't ticked over yet (checkTierUp runs from notify())
    const buildGaps = gaps.filter((g) => g.startsWith('a ') || g.startsWith('an '));
    const numberGaps = gaps.filter((g) => !buildGaps.includes(g));
    const clauses = [...numberGaps];
    if (buildGaps.length > 0) clauses.push(`build ${buildGaps.join(' and ')}`);
    return `To reach ${next.name} tier: ${clauses.join(', and ')}.`;
  }

  /**
   * Fires a one-off toast (and fanfare, see App.jsx's toast watcher) the
   * first time this city's cash crosses each milestone in CASH_MILESTONES.
   * A borrowed loan's remaining balance is subtracted first, so taking out
   * a big loan can't itself "buy" a milestone — only genuinely earned cash
   * counts. Once reached, a milestone is permanent for this city: cash
   * dropping back below it later never re-fires the toast.
   */
  checkCashMilestones() {
    const owed = this.loan ? this.loan.weeklyPayment * this.loan.weeksRemaining : 0;
    const netCash = this.cash - owed;
    for (const milestone of CASH_MILESTONES) {
      if (netCash >= milestone && !this.cashMilestonesReached.has(milestone)) {
        this.cashMilestonesReached.add(milestone);
        this.pushToast(`Milestone: £${milestone.toLocaleString()} in the bank!`);
      }
    }
  }

  buildSnapshotForRules() {
    const tenants = Array.from(this.tenantSystem.tenants.values());
    const buildingsBuilt = {};
    const jobsBuilt = {};
    for (const b of this.world.buildings.values()) {
      buildingsBuilt[b.buildingId] = (buildingsBuilt[b.buildingId] || 0) + 1;
      if (buildingsById[b.buildingId].category === 'jobs' || buildingsById[b.buildingId].category === 'service') {
        jobsBuilt[b.buildingId] = (jobsBuilt[b.buildingId] || 0) + 1;
      }
    }
    return {
      population: tenants.length,
      unemployed: tenants.filter((t) => !t.jobId).length,
      averageHappiness: tenants.length ? tenants.reduce((s, t) => s + t.happiness, 0) / tenants.length : 100,
      roadTileCount: this.world.roadTileCount(),
      buildingsBuilt,
      jobsBuilt,
      tier: this.tier,
      rentClicksCollected: this.rentClicksCollected,
      jamsResolved: this.jamsResolved,
      cleanProfitableWeeks: this.cleanProfitableWeeks,
      consecutiveProfitableWeeks: this.consecutiveProfitableWeeks,
      hasJam: this.trafficSystem.hasAnyJam(),
      unserved: countUnserved(this.world),
      unlockedJobBuildingNames: this.unlockedJobBuildingNames(),
    };
  }

  // ---- Snapshot for React ---------------------------------------------

  /**
   * Returns a cached snapshot object for useSyncExternalStore. Must return
   * the same reference between calls unless notify() has run since the
   * last build, or React treats every render as a store change and loops.
   */
  getSnapshot() {
    if (!this.snapshotDirty && this.lastSnapshot) return this.lastSnapshot;
    const tenants = Array.from(this.tenantSystem.tenants.values());
    const population = tenants.length;
    const jobs = tenants.filter((t) => t.jobId).length;
    const avgHappiness = population ? Math.round(tenants.reduce((s, t) => s + t.happiness, 0) / population) : 100;
    const day = this.gameDay;
    const weekDay = this.weekDay;
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    const snap = {
      cash: Math.round(this.cash),
      playerName: this.playerName,
      population,
      jobs,
      avgHappiness,
      day,
      weekNumber: this.weekNumber,
      weekDayName: dayNames[weekDay],
      tier: this.tier,
      tierName: tiers.find((t) => t.id === this.tier)?.name,
      speed: this.speed,
      paused: this.paused,
      goalText: this.goalSystem.current?.text || '',
      coinBubbles: Array.from(this.coinBubbles.entries()).map(([id, v]) => ({ buildingId: id, ...v })),
      toasts: [...this.toasts],
      pendingWeeklyReport: this.pendingWeeklyReport,
      overdrawn: this.overdrawn,
      canUseGrant: this.overdrawn && !this.grantsUsedForTier.has(this.tier),
      settings: { ...this.settings },
    };
    this.lastSnapshot = snap;
    this.snapshotDirty = false;
    return snap;
  }

  acknowledgeWeeklyReport() {
    this.pendingWeeklyReport = null;
    this.notify();
  }

  dismissToast(id) {
    this.toasts = this.toasts.filter((t) => t.id !== id);
  }

  // ---- Save / load -------------------------------------------------
  // Cloud saves only now (see src/engine/api/client.js) — this game object
  // just provides serialize()/deserialize(); App.jsx handles when to push
  // or pull them.

  serialize() {
    return {
      version: 1,
      savedAt: Date.now(),
      world: this.world.serialize(),
      tenants: Array.from(this.tenantSystem.tenants.entries()),
      cash: this.cash,
      playerName: this.playerName,
      gameDay: this.gameDay,
      weekDay: this.weekDay,
      tier: this.tier,
      weeklyHistory: this.weeklyHistory,
      weekNumber: this.weekNumber,
      rentClicksCollected: this.rentClicksCollected,
      jamsResolved: this.jamsResolved,
      cleanProfitableWeeks: this.cleanProfitableWeeks,
      consecutiveProfitableWeeks: this.consecutiveProfitableWeeks,
      scriptedIndex: this.goalSystem.scriptedIndex,
      completedGoalIds: this.goalSystem.completedIds,
      goalChainVersion: 2,
      settings: this.settings,
      interestRate: this.interestRate,
      loan: this.loan,
      cashMilestonesReached: Array.from(this.cashMilestonesReached),
    };
  }

  deserialize(data) {
    this.world = World.deserialize(data.world);
    this.trafficSystem = new TrafficSystem(this.world);
    this.tenantSystem.tenants = new Map(data.tenants);
    resyncTenantIdCounters(this.tenantSystem.tenants);
    this.cash = data.cash;
    this.playerName = data.playerName || '';
    this.gameDay = data.gameDay;
    this.weekDay = data.weekDay;
    this.tier = data.tier;
    this.weeklyHistory = data.weeklyHistory || [];
    // Older saves predate weekNumber; fall back to the highest week already in
    // their history so numbering keeps climbing instead of restarting at 0.
    this.weekNumber = data.weekNumber ?? this.weeklyHistory.reduce((max, w) => Math.max(max, w.week), 0);
    this.rentClicksCollected = data.rentClicksCollected || 0;
    this.jamsResolved = data.jamsResolved || 0;
    this.cleanProfitableWeeks = data.cleanProfitableWeeks || 0;
    this.consecutiveProfitableWeeks = data.consecutiveProfitableWeeks || 0;
    // Older saves predate bank loans; a fresh rate beats resetting to null.
    this.interestRate = data.interestRate ?? computeInterestRate(this.weeklyHistory);
    this.loan = data.loan || null;
    this.goalSystem = new GoalSystem();
    this.goalSystem.completedIds = data.completedGoalIds || [];
    // Goal chain v2 added a utilities goal at index 2; skip it for older saves.
    const oldIndex = data.scriptedIndex || 0;
    this.goalSystem.scriptedIndex = data.goalChainVersion >= 2 || oldIndex < 2 ? oldIndex : oldIndex + 1;
    // scriptedGoals[idx] is undefined once the scripted chain is exhausted —
    // falling back to the fresh GoalSystem's default `current` would silently
    // reset the displayed/payable goal to "Build a road" (scriptedGoals[0])
    // on every reload for anyone who'd already finished the chain, since
    // that goal has no isResolved()/target to ever mark it done again.
    this.goalSystem.current =
      scriptedGoals[this.goalSystem.scriptedIndex] ||
      (this.goalSystem.scriptedIndex >= scriptedGoals.length ? this.goalSystem.generateTemplateGoal(this.buildSnapshotForRules()) : this.goalSystem.current);
    if (data.settings) this.settings = { ...this.settings, ...data.settings };
    // A saved musicTrack id can go stale if a track is later renamed or
    // removed from the manifest (e.g. the colleague swaps files around) —
    // fall back rather than silently muting while the dropdown still shows
    // a track as "selected".
    if (this.settings.musicTrack && !MUSIC_TRACKS.some((t) => t.id === this.settings.musicTrack)) {
      this.settings.musicTrack = MUSIC_TRACKS[0]?.id ?? null;
    }
    if (data.cashMilestonesReached) {
      this.cashMilestonesReached = new Set(data.cashMilestonesReached);
    } else {
      // Backfill for saves predating this feature: silently mark whatever
      // net cash has already passed as reached, so loading an existing
      // high-cash city doesn't suddenly fire a barrage of toasts for
      // milestones it really passed long ago.
      const owed = this.loan ? this.loan.weeklyPayment * this.loan.weeksRemaining : 0;
      const netCash = this.cash - owed;
      this.cashMilestonesReached = new Set(CASH_MILESTONES.filter((m) => netCash >= m));
    }
    this.tenantSystem.backfillRentDays();
    this.repairDuplicateTenantHomes();
    this.repairDuplicateTenantJobs();
    this.refreshUtilities();
    this.rebuildCoinBubbles();
    const unserved = countUnserved(this.world);
    if (unserved.noPower || unserved.noWater) {
      this.pushToast('Homes and shops now need power and water. Build a Generator and a Pump House.');
    }
    this.notify();
  }
}
