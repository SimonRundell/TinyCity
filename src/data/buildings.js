/**
 * Game balance for every building type. Tune freely; nothing else in the
 * engine hardcodes these values. `size` is the footprint in tiles.
 * `category` drives UI grouping and some simulation rules (jobs vs homes).
 */

export const CATEGORY = {
  HOUSING: 'housing',
  JOBS: 'jobs',
  SERVICE: 'service',
  UTILITY: 'utility',
  DECOR: 'decor',
};

/** @typedef {{id:string,name:string,category:string,size:[number,number],cost:number,upkeep:number,capacity:number,rent:number,income:number,tradeDependent?:boolean,power:number,water:number,supplies?:'power'|'water',supply?:number,radius:number,happiness:number,tier:number,description:string}} BuildingDef */

/**
 * `income` is weekly commercial income paid to the player by every
 * non-housing, non-decor building that's connected, powered and watered —
 * business rates/ground rent, on top of whatever jobs or happiness it
 * provides. Housing already earns its keep through tenant rent, so its
 * `income` is 0. `tradeDependent` buildings (Workshop, Factory) only earn
 * their full `income` while the road network reaches a border stub; see
 * `Economy.weeklyCommercialIncome`.
 */

/** @type {BuildingDef[]} */
export const buildings = [
  { id: 'cottage', name: 'Cottage', category: CATEGORY.HOUSING, size: [1, 1], cost: 300, upkeep: 10, capacity: 2, rent: 46, income: 0, power: 1, water: 1, radius: 0, happiness: 0, tier: 1, description: 'A starter home for 2 tenants. Needs power and water.' },
  { id: 'familyHouse', name: 'Family House', category: CATEGORY.HOUSING, size: [2, 1], cost: 500, upkeep: 17, capacity: 4, rent: 60, income: 0, power: 2, water: 2, radius: 0, happiness: 0, tier: 1, description: 'A proper family home for 4 — roomier than a Cottage, more exclusive than a Terrace row. Higher rent per tenant reflects the extra space.' },
  { id: 'terrace', name: 'Terrace', category: CATEGORY.HOUSING, size: [2, 1], cost: 650, upkeep: 23, capacity: 5, rent: 44, income: 0, power: 2, water: 2, radius: 0, happiness: 0, tier: 2, description: 'Row housing for 5 tenants.' },
  { id: 'flats', name: 'Flats', category: CATEGORY.HOUSING, size: [2, 2], cost: 1800, upkeep: 65, capacity: 16, rent: 42, income: 0, power: 5, water: 5, radius: 0, happiness: 0, tier: 4, description: 'A small block for 16 tenants. Needs power.' },
  { id: 'tower', name: 'Tower', category: CATEGORY.HOUSING, size: [2, 2], cost: 5200, upkeep: 188, capacity: 40, rent: 52, income: 0, power: 12, water: 12, radius: 0, happiness: 0, tier: 5, description: 'A residential tower for 40 tenants. Needs power.' },

  { id: 'cornerShop', name: 'Corner Shop', category: CATEGORY.JOBS, size: [1, 1], cost: 400, upkeep: 16, capacity: 3, rent: 0, income: 210, power: 1, water: 1, radius: 8, happiness: 8, tier: 1, description: 'Jobs and a nearby shopping destination. Pays £210/week in business rates — a local business easily outearns a house of the same size.' },
  { id: 'marketStall', name: 'Market Stall', category: CATEGORY.JOBS, size: [1, 1], cost: 220, upkeep: 9, capacity: 2, rent: 0, income: 115, power: 0, water: 0, radius: 5, happiness: 4, tier: 1, description: 'A cheap second source of jobs from day one, plus a small shopping boost. Pays £115/week in business rates.' },
  { id: 'workshop', name: 'Workshop', category: CATEGORY.JOBS, size: [2, 1], cost: 750, upkeep: 30, capacity: 8, rent: 0, income: 390, tradeDependent: true, power: 2, water: 1, radius: 0, happiness: -6, tier: 2, description: 'Produces goods. Some noise. Earns full income only when connected by road to a border stub, less otherwise.' },
  { id: 'supermarket', name: 'Supermarket', category: CATEGORY.JOBS, size: [2, 2], cost: 1400, upkeep: 80, capacity: 18, rent: 0, income: 750, power: 3, water: 2, radius: 8, happiness: 10, tier: 2, description: 'A large employer and a popular shopping destination, with moderate power and water demand. Pays £750/week in business rates. Scales up to a Shopping Mall once your city reaches City tier.' },
  { id: 'office', name: 'Office', category: CATEGORY.JOBS, size: [2, 2], cost: 2600, upkeep: 104, capacity: 24, rent: 0, income: 1350, power: 4, water: 3, radius: 0, happiness: 0, tier: 4, description: 'Clean jobs. Needs power. Pays £1,350/week in business rates.' },
  { id: 'factory', name: 'Factory', category: CATEGORY.JOBS, size: [3, 3], cost: 4200, upkeep: 168, capacity: 40, rent: 0, income: 2180, tradeDependent: true, power: 8, water: 4, radius: 0, happiness: -12, tier: 5, description: 'High noise and pollution. Feeds shops. Earns full income only when connected by road to a border stub, less otherwise.' },
  { id: 'shoppingMall', name: 'Shopping Mall', category: CATEGORY.JOBS, size: [3, 3], cost: 4800, upkeep: 220, capacity: 48, rent: 0, income: 2520, power: 10, water: 6, radius: 10, happiness: 12, tier: 5, description: "The city's biggest shopping destination and employer — the Supermarket's successor once your city reaches City tier. Pays £2,520/week in business rates." },

  { id: 'market', name: 'Market', category: CATEGORY.SERVICE, size: [2, 2], cost: 1500, upkeep: 60, capacity: 10, rent: 0, income: 780, power: 2, water: 1, radius: 8, happiness: 8, tier: 3, description: 'Shopping destination, boosts nearby happiness. Pays £780/week in business rates.' },
  { id: 'clinic', name: 'Clinic', category: CATEGORY.SERVICE, size: [2, 1], cost: 1200, upkeep: 48, capacity: 6, rent: 0, income: 625, power: 2, water: 2, radius: 6, happiness: 5, tier: 3, description: 'Raises happiness nearby. Pays £625/week in fees.' },
  { id: 'school', name: 'School', category: CATEGORY.SERVICE, size: [2, 2], cost: 2200, upkeep: 88, capacity: 12, rent: 0, income: 1140, power: 3, water: 2, radius: 7, happiness: 5, tier: 3, description: 'Raises happiness nearby. Unlocks Town tier. Pays £1,140/week in fees.' },

  { id: 'generator', name: 'Generator', category: CATEGORY.UTILITY, size: [1, 1], cost: 450, upkeep: 20, capacity: 2, rent: 0, income: 8, power: 0, water: 0, supplies: 'power', supply: 24, radius: 10, happiness: -2, tier: 1, description: 'Small diesel generator. Powers about 24 units of demand within 10 tiles. A Cottage uses 1. Employs 2, pays £8/week in rates.' },
  { id: 'pumpHouse', name: 'Pump House', category: CATEGORY.UTILITY, size: [1, 1], cost: 450, upkeep: 20, capacity: 2, rent: 0, income: 8, power: 1, water: 0, supplies: 'water', supply: 24, radius: 10, happiness: -1, tier: 1, description: 'Small water and sewage station. Serves about 24 units of demand within 10 tiles. Needs a little power. Employs 2, pays £8/week in rates.' },
  { id: 'powerPlant', name: 'Power Plant', category: CATEGORY.UTILITY, size: [3, 3], cost: 3500, upkeep: 140, capacity: 12, rent: 0, income: 60, power: 0, water: 0, supplies: 'power', supply: 100, radius: 18, happiness: -6, tier: 3, description: 'Powers about 100 units of demand within 18 tiles. Pollution nearby. Employs 12, pays £60/week in rates.' },
  { id: 'waterPlant', name: 'Water Plant', category: CATEGORY.UTILITY, size: [2, 2], cost: 3000, upkeep: 120, capacity: 8, rent: 0, income: 45, power: 4, water: 0, supplies: 'water', supply: 100, radius: 18, happiness: -3, tier: 3, description: 'Clean water in, sewage out. Serves about 100 units of demand within 18 tiles. Needs power. Employs 8, pays £45/week in rates.' },
  { id: 'depot', name: 'Depot', category: CATEGORY.UTILITY, size: [2, 2], cost: 1000, upkeep: 40, capacity: 4, rent: 0, income: 25, power: 1, water: 0, radius: 0, happiness: 0, tier: 2, description: 'Spawns the rent collector and delivery vans. Employs 4, pays £25/week in rates.' },

  { id: 'park', name: 'Park', category: CATEGORY.DECOR, size: [1, 1], cost: 80, upkeep: 2, capacity: 0, rent: 0, income: 0, power: 0, water: 0, radius: 3, happiness: 6, tier: 1, description: 'Small happiness boost nearby.' },
  { id: 'tree', name: 'Tree', category: CATEGORY.DECOR, size: [1, 1], cost: 40, upkeep: 0, capacity: 0, rent: 0, income: 0, power: 0, water: 0, radius: 3, happiness: 3, tier: 1, description: 'Suppresses a little noise nearby.' },
  { id: 'fountain', name: 'Fountain', category: CATEGORY.DECOR, size: [2, 2], cost: 600, upkeep: 8, capacity: 0, rent: 0, income: 0, power: 0, water: 1, radius: 5, happiness: 8, tier: 3, description: 'A bigger happiness boost nearby.' },
];

export const buildingsById = Object.fromEntries(buildings.map((b) => [b.id, b]));

export const ROAD = {
  street: { id: 'street', name: 'Street', costPerTile: 20, upkeepPerTile: 1, speed: 1, capacity: 5, tier: 1 },
  avenue: { id: 'avenue', name: 'Avenue', costPerTile: 60, upkeepPerTile: 3, speed: 1.6, capacity: 10, tier: 3 },
};
