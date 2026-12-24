/**
 * Tenants.js — tenant agents: moving in, jobs, happiness, rent state.
 * Pure data and logic, no rendering. One tenant is a plain object, never
 * a mesh, so population can scale cheaply.
 */

import { buildingsById } from '../../data/buildings.js';
import { nearestRoadToBuilding } from './Pathfinding.js';

const FIRST_NAMES = [
  'Alex', 'Bea', 'Cass', 'Dev', 'Elle', 'Fin', 'Gia', 'Hal', 'Isla', 'Jax',
  'Kit', 'Lola', 'Milo', 'Nia', 'Omar', 'Pia', 'Quinn', 'Remy', 'Sam', 'Tess',
  'Uma', 'Vik', 'Wren', 'Xan', 'Yara', 'Zed',

  'Aaron', 'Abby', 'Adam', 'Aiden', 'Amara', 'Amber', 'Arthur', 'Ava',
  'Bella', 'Ben', 'Blake', 'Brooke', 'Caleb', 'Cara', 'Charlie', 'Chloe',
  'Cody', 'Daisy', 'Daniel', 'Dara', 'Dylan', 'Eden', 'Eli', 'Ella',
  'Ethan', 'Eva', 'Felix', 'Freya', 'George', 'Grace', 'Hannah', 'Harry',
  'Hazel', 'Henry', 'Hugo', 'Iris', 'Isaac', 'Jack', 'Jade', 'Jamie',
  'Jasper', 'Jenna', 'Joel', 'Josh', 'Julia', 'Kai', 'Leo', 'Liam',
  'Lily', 'Logan', 'Lucas', 'Lucy', 'Maeve', 'Max', 'Maya', 'Mia',
  'Nathan', 'Noah', 'Olive', 'Oscar', 'Parker', 'Riley', 'Robin', 'Rory',
  'Ruby', 'Sasha', 'Scarlett', 'Theo', 'Toby', 'Violet', 'Will', 'Zoe',

  'Alan', 'Albert', 'Alfred', 'Andrew', 'Angela', 'Ann', 'Anne', 'Anthony',
  'Barbara', 'Barry', 'Beryl', 'Bernard', 'Betty', 'Brian', 'Brenda', 'Carol',
  'Caroline', 'Catherine', 'Cecilia', 'Charles', 'Christine', 'Christopher', 'Clare', 'Colin',
  'Craig', 'David', 'Derek', 'Diana', 'Donald', 'Dorothy', 'Douglas', 'Edward',
  'Elaine', 'Elizabeth', 'Eric', 'Evelyn', 'Francis', 'Frank', 'Geoffrey', 'Gillian',
  'Graham', 'Helen', 'Ian', 'Irene', 'Jacqueline', 'James', 'Janet', 'Jean',
  'Jennifer', 'Jeremy', 'Joan', 'John', 'Jonathan', 'Judith', 'Karen', 'Kathleen',
  'Keith', 'Kenneth', 'Kevin', 'Linda', 'Lorraine', 'Margaret', 'Maria', 'Martin',
  'Mary', 'Michael', 'Mildred', 'Neil', 'Nigel', 'Norman', 'Patricia', 'Paul',
  'Peter', 'Philip', 'Raymond', 'Richard', 'Robert', 'Roger', 'Ronald', 'Rosemary',
  'Sandra', 'Sharon', 'Sheila', 'Shirley', 'Stephen', 'Susan', 'Terence', 'Thomas',
  'Timothy', 'Trevor', 'Valerie', 'Victor', 'Wendy', 'William',

  'Adrian', 'Aisha', 'Alfie', 'Alice', 'Alistair', 'Anya', 'Archie', 'Aria',
  'Asher', 'Aurora', 'Bailey', 'Beatrice', 'Beth', 'Bobby', 'Bonnie', 'Brandon',
  'Bridget', 'Callum', 'Cameron', 'Carys', 'Chase', 'Clara', 'Clive', 'Connie',
  'Connor', 'Damian', 'Darcy', 'Delilah', 'Dexter', 'Dominic', 'Drew', 'Edith',
  'Eleanor', 'Eliza', 'Elsie', 'Emilia', 'Emily', 'Emmett', 'Erin', 'Esme',
  'Ezra', 'Faith', 'Finley', 'Florence', 'Flynn', 'Frances', 'Frankie', 'Gabriel',
  'Georgia', 'Gideon', 'Gwen', 'Harriet', 'Harvey', 'Heidi', 'Holly', 'Hudson',
  'Imogen', 'India', 'Isabel', 'Ivan', 'Jacob', 'Jasmine', 'Jessica', 'Jude',
  'Keira', 'Kieran', 'Lara', 'Layla', 'Leah', 'Leon', 'Lexi', 'Libby',
  'Luca', 'Maisie', 'Margot', 'Matilda', 'Megan', 'Micah', 'Millie', 'Morgan',
  'Murray', 'Nadia', 'Nell', 'Nina', 'Nora', 'Orla', 'Otis', 'Paige',
  'Poppy', 'Preston', 'Ralph', 'Reuben', 'Rhys', 'River', 'Rosa', 'Rosie',
  'Rowan', 'Sadie', 'Sebastian', 'Serena', 'Skye', 'Sofia', 'Stanley', 'Summer',
  'Sylvie', 'Talia', 'Tara', 'Teddy', 'Thea', 'Tilly', 'Tristan', 'Tyler',
  'Valentina', 'Vanessa', 'Walter', 'Wesley', 'Willow', 'Xavier', 'Yasmin', 'Yusuf',
  'Zachary', 'Zara', 'Zayn', 'Abigail', 'Alec', 'Alana', 'Amelie', 'Anderson',
  'Annie', 'April', 'Austin', 'Bryn', 'Cleo', 'Elliot', 'Eloise', 'Esther',
  'Freddie', 'Gareth', 'Martha', 'Simon'
];

let nextTenantId = 1;
let nextDueDay = 0;

/**
 * Both id counters above are module-level state, reset to their initial
 * values on every fresh page load — but a loaded save's tenants keep their
 * original ids. Without this, the first tenant created after a reload could
 * collide with an id already in use (e.g. a reload right after saving with
 * 14 tenants hands the next arrival "t1" again), silently overwriting that
 * tenant's record in the map while their actual home building still lists
 * the old id — the exact "tenant listed in two buildings" bug, caused fresh
 * every time rather than inherited from an old corrupted save. Call this
 * once right after loading a save's tenants into the map.
 * @param {Map<string, object>} tenants
 */
export function resyncTenantIdCounters(tenants) {
  let maxId = 0;
  for (const id of tenants.keys()) {
    const n = parseInt(id.slice(1), 10);
    if (!Number.isNaN(n) && n > maxId) maxId = n;
  }
  nextTenantId = Math.max(nextTenantId, maxId + 1);
}

export class TenantSystem {
  constructor() {
    /** @type {Map<string, object>} */
    this.tenants = new Map();
  }

  /** @returns {object} snapshot-friendly tenant record. */
  createTenant(homeId) {
    const id = `t${nextTenantId++}`;
    const name = FIRST_NAMES[Math.floor(Math.random() * FIRST_NAMES.length)];
    const tenant = {
      id,
      name,
      homeId,
      jobId: null,
      commuting: false,
      happiness: 60,
      rentOwed: 0,
      lateDays: 0,
      commuteMinutes: 0,
      moodReasons: [],
      daysWithoutJob: 0,
      inArrears: false,
      arrearsDays: 0,
      // Each tenant pays on their own day of the week (0..6), spread evenly.
      dueDay: nextDueDay++ % 7,
      rentDue: false,
    };
    this.tenants.set(id, tenant);
    return tenant;
  }

  removeTenant(id) {
    this.tenants.delete(id);
  }

  /**
   * Picks a connected, powered and watered home with a free slot, weighted
   * towards cheaper rent (a home at half standard rent is far more
   * attractive than one at 1.5x, modelling demand sensitivity to price).
   * Shared by tryMoveIn (new tenant) and relocateTenant (existing tenant).
   * @param {import('../World.js').World} world
   * @param {string} [excludeBuildingId] a building to never offer (e.g. the one being demolished)
   * @returns {object|null} the chosen home building, or null if none is free.
   */
  pickVacantHome(world, excludeBuildingId) {
    const candidates = [];
    for (const b of world.buildings.values()) {
      if (b.id === excludeBuildingId) continue;
      const def = buildingsById[b.buildingId];
      if (def.category !== 'housing') continue;
      if (!b.connected || !b.powered || !b.watered) continue;
      if (b.tenantIds.length >= def.capacity) continue;
      candidates.push(b);
    }
    if (candidates.length === 0) return null;
    const weights = candidates.map((b) => 1 / (b.rentLevel ?? 1) ** 2);
    const totalWeight = weights.reduce((s, w) => s + w, 0);
    let roll = Math.random() * totalWeight;
    let home = candidates[candidates.length - 1];
    for (let i = 0; i < candidates.length; i++) {
      roll -= weights[i];
      if (roll <= 0) {
        home = candidates[i];
        break;
      }
    }
    return home;
  }

  /**
   * Attempts to move a new tenant into any connected home with a free slot.
   * @param {import('../World.js').World} world
   * @returns {string|null} new tenant id, or null if no room.
   */
  tryMoveIn(world) {
    const home = this.pickVacantHome(world);
    if (!home) return null;
    const tenant = this.createTenant(home.id);
    home.tenantIds.push(tenant.id);
    return tenant.id;
  }

  /**
   * Moves an existing tenant into a different vacant home, keeping their id,
   * rent/arrears state and happiness untouched — used when their home is
   * demolished out from under them but they're happy enough to stay in town.
   * @param {import('../World.js').World} world
   * @param {object} tenant
   * @param {string} [excludeBuildingId] the building being demolished, never offered back
   * @returns {boolean} true if a new home was found and assigned.
   */
  relocateTenant(world, tenant, excludeBuildingId) {
    const home = this.pickVacantHome(world, excludeBuildingId);
    if (!home) return false;
    tenant.homeId = home.id;
    home.tenantIds.push(tenant.id);
    return true;
  }

  /**
   * Assigns jobless tenants to any workplace with a free slot and road
   * access. Anyone who still can't find a local job, but whose home road
   * reaches a border stub, becomes a commuter instead — steady income, but
   * never as rewarding as a local job in happiness or pay (see
   * Economy.recomputeHappiness and payFactor), so building more job
   * capacity always beats relying on commuters.
   * @param {import('../World.js').World} world
   * @param {Set<string>} [borderReachable] tile keys reachable from a border stub (Game.runDay's borderReachable)
   */
  assignJobs(world, borderReachable) {
    const jobless = Array.from(this.tenants.values()).filter((t) => !t.jobId);
    if (jobless.length === 0) return;
    const workplaces = [];
    for (const b of world.buildings.values()) {
      const def = buildingsById[b.buildingId];
      if (def.category !== 'jobs' && def.category !== 'utility') continue;
      if (!b.connected || !b.powered || !b.watered) continue;
      const free = def.capacity - b.jobTenantIds.length;
      if (free > 0) workplaces.push({ building: b, free });
    }
    for (const tenant of jobless) {
      const home = world.buildings.get(tenant.homeId);
      if (!home) continue;
      const wp = workplaces.find((w) => w.free > 0);
      if (!wp) {
        const homeRoad = nearestRoadToBuilding(world, home);
        tenant.commuting = !!(homeRoad && borderReachable && borderReachable.has(homeRoad));
        if (tenant.commuting) {
          tenant.daysWithoutJob = 0;
          tenant.commuteMinutes = 60;
        } else {
          tenant.daysWithoutJob += 1;
        }
        continue;
      }
      tenant.jobId = wp.building.id;
      tenant.commuting = false;
      wp.building.jobTenantIds.push(tenant.id);
      wp.free -= 1;
      tenant.daysWithoutJob = 0;
      const homeRoad = nearestRoadToBuilding(world, home);
      const jobRoad = nearestRoadToBuilding(world, wp.building);
      tenant.commuteMinutes = homeRoad && jobRoad ? 20 : 45;
    }
  }

  /** Gives tenants from older saves a due day and due flag, spread evenly. */
  backfillRentDays() {
    let i = 0;
    for (const t of this.tenants.values()) {
      if (t.dueDay == null) t.dueDay = i++ % 7;
      if (t.rentDue == null) t.rentDue = false;
    }
  }

  /** Removes a tenant from their job (building bulldozed or disconnected). */
  releaseJob(tenant) {
    tenant.jobId = null;
    tenant.commuteMinutes = 0;
  }

  /**
   * Fraction of full rent a tenant pays. Zero when the home is cut off.
   * @param {object} tenant
   * @param {object} [home] the tenant's home building, to check road, power and water
   */
  payFactor(tenant, home) {
    if (home && (!home.connected || !home.powered || !home.watered)) return 0;
    if (tenant.happiness >= 70 && tenant.jobId) return 1.0;
    if (tenant.happiness >= 40 && tenant.jobId) return 0.85;
    if (tenant.happiness < 40 && tenant.jobId) return 0.65;
    // A commuter has steady income, but a local job always pays better —
    // the incentive to keep building job capacity rather than lean on
    // border-stub commuting.
    if (tenant.commuting) return 0.7;
    // Jobs are scarce early on, so being jobless shouldn't gut rent this
    // hard while the player is still trying to save for the next job
    // building — 0.6 rather than the old 0.35.
    if (!tenant.jobId) return 0.6;
    return 0;
  }
}
