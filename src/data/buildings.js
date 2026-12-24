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

/** @typedef {{id:string,name:string,category:string,size:[number,number],cost:number,upkeep:number,capacity:number,rent:number,income:number,tradeDependent?:boolean,industrial?:boolean,obsolescent?:boolean,transit?:boolean,power:number,water:number,supplies?:'power'|'water',supply?:number,radius:number,happiness:number,tier:number,description:string}} BuildingDef */

/**
 * `income` is weekly commercial income paid to the player by every
 * non-housing, non-decor building that's connected, powered and watered —
 * business rates/ground rent, on top of whatever jobs or happiness it
 * provides. Housing already earns its keep through tenant rent, so its
 * `income` is 0. `tradeDependent` buildings (Workshop, Factory) only earn
 * their full `income` while the road network reaches a border stub; see
 * `Economy.weeklyCommercialIncome`. `industrial` marks heavy industry
 * (Factory and its tier-4 siblings): excluded from the generic jobs-category
 * happiness boost and a source of pollution, see `Economy.recomputeHappiness`.
 * `obsolescent` marks a building that's part of a narrative upgrade chain
 * (e.g. Small Library -> Town Library -> Central Library) — once the city's
 * tier reaches `tier + 2`, the Build Tray stops offering it, same as it
 * already stops offering anything not yet unlocked. Most buildings (including
 * every existing one, e.g. Supermarket/Shopping Mall) have no successor and
 * stay buildable forever once unlocked — `obsolescent` is opt-in per building,
 * not a blanket rule. `transit` marks a building that reduces road traffic:
 * `Traffic.sampleTrips` reads it city-wide (Tube Station) or within `radius`
 * of a trip's home/workplace (Tram Station, which travels the roads itself
 * so its effect is local, not city-wide).
 */

/** @type {BuildingDef[]} */
export const buildings = [
  { id: 'bungalow', name: 'Bungalow', category: CATEGORY.HOUSING, size: [1, 1], cost: 250, upkeep: 8, capacity: 2, rent: 38, income: 0, power: 1, water: 1, radius: 0, happiness: 0, tier: 1, description: "A cheaper, lower-rent alternative to the Cottage for 2 tenants. Needs power and water." },
  { id: 'cottage', name: 'Cottage', category: CATEGORY.HOUSING, size: [1, 1], cost: 300, upkeep: 10, capacity: 2, rent: 46, income: 0, power: 1, water: 1, radius: 0, happiness: 0, tier: 1, description: 'A starter home for 2 tenants. Needs power and water.' },
  { id: 'familyHouse', name: 'Family House', category: CATEGORY.HOUSING, size: [2, 1], cost: 500, upkeep: 17, capacity: 4, rent: 60, income: 0, power: 2, water: 2, radius: 0, happiness: 0, tier: 1, description: 'A proper family home for 4 — roomier than a Cottage, more exclusive than a Terrace row. Higher rent per tenant reflects the extra space.' },
  { id: 'terrace', name: 'Terrace', category: CATEGORY.HOUSING, size: [2, 1], cost: 650, upkeep: 23, capacity: 5, rent: 44, income: 0, power: 2, water: 2, radius: 0, happiness: 0, tier: 2, description: 'Row housing for 5 tenants.' },
  { id: 'flats', name: 'Flats', category: CATEGORY.HOUSING, size: [2, 2], cost: 1800, upkeep: 65, capacity: 16, rent: 42, income: 0, power: 5, water: 5, radius: 0, happiness: 0, tier: 4, description: 'A small block for 16 tenants. Needs power.' },
  { id: 'tower', name: 'Tower', category: CATEGORY.HOUSING, size: [2, 2], cost: 5200, upkeep: 188, capacity: 40, rent: 52, income: 0, power: 12, water: 12, radius: 0, happiness: 0, tier: 5, description: 'A residential tower for 40 tenants. Needs power.' },
  { id: 'penthouseApartments', name: 'Penthouse Apartments', category: CATEGORY.HOUSING, size: [2, 2], cost: 5600, upkeep: 200, capacity: 36, rent: 70, income: 0, power: 12, water: 12, radius: 0, happiness: 0, tier: 5, description: "A premium alternative to the Tower for 36 tenants, at a higher rent per head. Needs power." },

  { id: 'cornerShop', name: 'Corner Shop', category: CATEGORY.JOBS, size: [1, 1], cost: 400, upkeep: 16, capacity: 3, rent: 0, income: 210, power: 1, water: 1, radius: 8, happiness: 8, tier: 1, description: 'Jobs and a nearby shopping destination. Pays £210/week in business rates — a local business easily outearns a house of the same size.' },
  { id: 'marketStall', name: 'Market Stall', category: CATEGORY.JOBS, size: [1, 1], cost: 220, upkeep: 9, capacity: 2, rent: 0, income: 115, power: 0, water: 0, radius: 5, happiness: 4, tier: 1, description: 'A cheap second source of jobs from day one, plus a small shopping boost. Pays £115/week in business rates.' },
  { id: 'cafe', name: 'Cafe', category: CATEGORY.JOBS, size: [1, 1], cost: 300, upkeep: 12, capacity: 3, rent: 0, income: 150, power: 1, water: 1, radius: 6, happiness: 5, tier: 1, obsolescent: true, description: "A cosy early coffee stop. Pays £150/week in business rates. Gives way to the Restaurant once your city reaches Town tier." },
  { id: 'villagePub', name: 'Village Pub', category: CATEGORY.JOBS, size: [1, 1], cost: 350, upkeep: 14, capacity: 4, rent: 0, income: 180, power: 1, water: 1, radius: 6, happiness: 6, tier: 1, obsolescent: true, description: 'A small social hub as well as a job source. Pays £180/week in business rates. Gives way to the Town Pub once your city reaches Town tier.' },
  { id: 'bnb', name: 'B&B', category: CATEGORY.JOBS, size: [1, 1], cost: 380, upkeep: 15, capacity: 3, rent: 0, income: 170, power: 1, water: 1, radius: 0, happiness: 3, tier: 1, obsolescent: true, description: 'A tiny guesthouse, the start of the hospitality trade. Pays £170/week in business rates. Gives way to the Hotel once your city reaches Town tier.' },
  { id: 'smallLibrary', name: 'Small Library', category: CATEGORY.SERVICE, size: [1, 1], cost: 350, upkeep: 12, capacity: 4, rent: 0, income: 160, power: 1, water: 0, radius: 6, happiness: 6, tier: 1, obsolescent: true, description: "A one-room lending library. Pays £160/week in fees. Gives way to the Town Library once your city reaches Town tier." },
  { id: 'citizensAdvice', name: "Citizen's Advice", category: CATEGORY.SERVICE, size: [1, 1], cost: 260, upkeep: 10, capacity: 3, rent: 0, income: 110, power: 1, water: 0, radius: 5, happiness: 4, tier: 1, description: 'Free local support and guidance. Pays £110/week in fees.' },

  { id: 'workshop', name: 'Workshop', category: CATEGORY.JOBS, size: [2, 1], cost: 750, upkeep: 30, capacity: 8, rent: 0, income: 390, tradeDependent: true, power: 2, water: 1, radius: 0, happiness: -6, tier: 2, description: 'Produces goods. Some noise. Earns full income only when connected by road to a border stub, less otherwise.' },
  { id: 'supermarket', name: 'Supermarket', category: CATEGORY.JOBS, size: [2, 2], cost: 1400, upkeep: 80, capacity: 18, rent: 0, income: 750, power: 3, water: 2, radius: 8, happiness: 10, tier: 2, description: 'A large employer and a popular shopping destination, with moderate power and water demand. Pays £750/week in business rates. Scales up to a Shopping Mall once your city reaches City tier.' },
  { id: 'fastFoodOutlet', name: 'Fast-Food Outlet', category: CATEGORY.JOBS, size: [1, 1], cost: 500, upkeep: 20, capacity: 4, rent: 0, income: 260, power: 1, water: 1, radius: 6, happiness: 4, tier: 2, description: 'A cheap, popular budget option alongside the Cafe/Restaurant ladder. Pays £260/week in business rates.' },
  { id: 'motel', name: 'Motel', category: CATEGORY.JOBS, size: [2, 1], cost: 900, upkeep: 36, capacity: 6, rent: 0, income: 340, power: 2, water: 2, radius: 0, happiness: 2, tier: 2, description: 'A cheap roadside budget option alongside the B&B/Hotel ladder. Pays £340/week in business rates.' },
  { id: 'townPub', name: 'Town Pub', category: CATEGORY.JOBS, size: [1, 1], cost: 700, upkeep: 28, capacity: 5, rent: 0, income: 330, power: 1, water: 1, radius: 7, happiness: 7, tier: 2, obsolescent: true, description: "The Village Pub's bigger successor. Pays £330/week in business rates. Gives way to the City Pub once your city reaches City tier." },
  { id: 'townHall', name: 'Town Hall', category: CATEGORY.SERVICE, size: [2, 2], cost: 1600, upkeep: 64, capacity: 10, rent: 0, income: 400, power: 2, water: 1, radius: 8, happiness: 8, tier: 2, obsolescent: true, description: 'Local civic administration. Pays £400/week in fees. Gives way to the City Hall once your city reaches Borough tier.' },

  { id: 'market', name: 'Market', category: CATEGORY.SERVICE, size: [2, 2], cost: 1500, upkeep: 60, capacity: 10, rent: 0, income: 780, power: 2, water: 1, radius: 8, happiness: 8, tier: 3, description: 'Shopping destination, boosts nearby happiness. Pays £780/week in business rates.' },
  { id: 'clinic', name: 'Clinic', category: CATEGORY.SERVICE, size: [2, 1], cost: 1200, upkeep: 48, capacity: 6, rent: 0, income: 625, power: 2, water: 2, radius: 6, happiness: 5, tier: 3, description: 'Raises happiness nearby. Pays £625/week in fees.' },
  { id: 'school', name: 'School', category: CATEGORY.SERVICE, size: [2, 2], cost: 2200, upkeep: 88, capacity: 12, rent: 0, income: 1140, power: 3, water: 2, radius: 7, happiness: 5, tier: 2, description: 'Raises happiness nearby. Unlocks Town tier. Pays £1,140/week in fees.' },
  { id: 'restaurant', name: 'Restaurant', category: CATEGORY.JOBS, size: [2, 1], cost: 1600, upkeep: 64, capacity: 10, rent: 0, income: 820, power: 2, water: 2, radius: 8, happiness: 9, tier: 3, obsolescent: true, description: "The Cafe's bigger successor. Pays £820/week in business rates. Gives way to the Fancy Restaurant once your city reaches City tier." },
  { id: 'hotel', name: 'Hotel', category: CATEGORY.JOBS, size: [2, 2], cost: 2400, upkeep: 96, capacity: 16, rent: 0, income: 980, power: 3, water: 3, radius: 0, happiness: 4, tier: 3, obsolescent: true, description: "The B&B's bigger successor. Pays £980/week in business rates. Gives way to the Fancy Hotel once your city reaches City tier." },
  { id: 'townLibrary', name: 'Town Library', category: CATEGORY.SERVICE, size: [2, 1], cost: 1700, upkeep: 68, capacity: 8, rent: 0, income: 700, power: 2, water: 1, radius: 7, happiness: 7, tier: 3, obsolescent: true, description: "The Small Library's bigger successor. Pays £700/week in fees. Gives way to the Central Library once your city reaches City tier." },
  { id: 'theatre', name: 'Theatre', category: CATEGORY.SERVICE, size: [2, 2], cost: 2600, upkeep: 104, capacity: 14, rent: 0, income: 1050, power: 3, water: 2, radius: 8, happiness: 10, tier: 3, obsolescent: true, description: 'A popular night out and a solid happiness boost. Pays £1,050/week in fees. Gives way to the Opera House once your city reaches City tier.' },
  { id: 'tramStation', name: 'Tram Station', category: CATEGORY.JOBS, size: [1, 1], cost: 1800, upkeep: 72, capacity: 8, rent: 0, income: 700, transit: true, power: 2, water: 1, radius: 6, happiness: 4, tier: 3, description: "Trams run the roads themselves, but ease congestion for tenants, jobs and shops within range. Pays £700/week in business rates." },

  { id: 'office', name: 'Office', category: CATEGORY.JOBS, size: [2, 2], cost: 2600, upkeep: 104, capacity: 24, rent: 0, income: 1350, power: 4, water: 3, radius: 0, happiness: 0, tier: 4, description: 'Clean jobs. Needs power. Pays £1,350/week in business rates.' },
  { id: 'largeFactory', name: 'Large Factory', category: CATEGORY.JOBS, size: [3, 2], cost: 3600, upkeep: 150, capacity: 30, rent: 0, income: 1700, tradeDependent: true, industrial: true, power: 6, water: 3, radius: 0, happiness: -10, tier: 4, description: 'A mid-size industrial step between the Workshop and Factory. High noise. Earns full income only when connected by road to a border stub, less otherwise.' },
  { id: 'distributionCentre', name: 'Distribution Centre', category: CATEGORY.JOBS, size: [3, 2], cost: 3300, upkeep: 140, capacity: 26, rent: 0, income: 1650, tradeDependent: true, industrial: true, power: 5, water: 2, radius: 0, happiness: -4, tier: 4, description: 'A logistics hub that moves goods at scale. Earns full income only when connected by road to a border stub, less otherwise.' },
  { id: 'nightclub', name: 'Nightclub', category: CATEGORY.JOBS, size: [2, 1], cost: 2800, upkeep: 112, capacity: 14, rent: 0, income: 1450, power: 4, water: 2, radius: 6, happiness: -4, tier: 4, description: "Big earner, but the late-night noise bothers nearby tenants. Pays £1,450/week in business rates." },
  { id: 'secondarySchool', name: 'Secondary School', category: CATEGORY.SERVICE, size: [2, 2], cost: 3200, upkeep: 128, capacity: 20, rent: 0, income: 1600, power: 4, water: 3, radius: 8, happiness: 7, tier: 4, description: "A bigger alternative to the School for an older cohort. Pays £1,600/week in fees." },
  { id: 'hospital', name: 'Hospital', category: CATEGORY.SERVICE, size: [3, 2], cost: 4000, upkeep: 160, capacity: 22, rent: 0, income: 1900, power: 5, water: 4, radius: 9, happiness: 12, tier: 4, description: "The Clinic's bigger successor — a major happiness boost nearby. Pays £1,900/week in fees." },
  { id: 'cityHall', name: 'City Hall', category: CATEGORY.SERVICE, size: [3, 3], cost: 4400, upkeep: 176, capacity: 24, rent: 0, income: 2000, power: 4, water: 3, radius: 9, happiness: 10, tier: 4, description: "The Town Hall's bigger successor — city-wide civic administration. Pays £2,000/week in fees." },

  { id: 'factory', name: 'Factory', category: CATEGORY.JOBS, size: [3, 3], cost: 4200, upkeep: 168, capacity: 40, rent: 0, income: 2180, tradeDependent: true, industrial: true, power: 8, water: 4, radius: 0, happiness: -12, tier: 5, description: 'High noise and pollution. Feeds shops. Earns full income only when connected by road to a border stub, less otherwise.' },
  { id: 'shoppingMall', name: 'Shopping Mall', category: CATEGORY.JOBS, size: [3, 3], cost: 4800, upkeep: 220, capacity: 48, rent: 0, income: 2520, power: 10, water: 6, radius: 10, happiness: 12, tier: 5, description: "The city's biggest shopping destination and employer — the Supermarket's successor once your city reaches City tier. Pays £2,520/week in business rates." },
  { id: 'cityPub', name: 'City Pub', category: CATEGORY.JOBS, size: [2, 1], cost: 3400, upkeep: 136, capacity: 18, rent: 0, income: 1750, power: 3, water: 2, radius: 8, happiness: 8, tier: 5, description: "The Town Pub's bigger successor — the top of the pub ladder. Pays £1,750/week in business rates." },
  { id: 'fancyRestaurant', name: 'Fancy Restaurant', category: CATEGORY.JOBS, size: [2, 1], cost: 3800, upkeep: 150, capacity: 18, rent: 0, income: 1900, power: 3, water: 2, radius: 8, happiness: 10, tier: 5, description: "The Restaurant's bigger successor — the top of the dining ladder. Pays £1,900/week in business rates." },
  { id: 'fancyHotel', name: 'Fancy Hotel', category: CATEGORY.JOBS, size: [2, 2], cost: 4600, upkeep: 184, capacity: 30, rent: 0, income: 2300, power: 6, water: 5, radius: 0, happiness: 8, tier: 5, description: "The Hotel's bigger successor — the top of the hospitality ladder. Pays £2,300/week in business rates." },
  { id: 'highriseOffice', name: 'Highrise Office', category: CATEGORY.JOBS, size: [2, 2], cost: 5000, upkeep: 200, capacity: 36, rent: 0, income: 2450, power: 9, water: 5, radius: 0, happiness: 0, tier: 5, description: "A bigger alternative to the Office. Needs power. Pays £2,450/week in business rates." },
  { id: 'centralLibrary', name: 'Central Library', category: CATEGORY.SERVICE, size: [2, 2], cost: 3600, upkeep: 140, capacity: 18, rent: 0, income: 1500, power: 4, water: 2, radius: 9, happiness: 9, tier: 5, description: "The Town Library's bigger successor — the top of the library ladder. Pays £1,500/week in fees." },
  { id: 'university', name: 'University', category: CATEGORY.SERVICE, size: [3, 3], cost: 5200, upkeep: 210, capacity: 40, rent: 0, income: 2300, power: 7, water: 5, radius: 10, happiness: 10, tier: 5, description: "A bigger alternative to the School/Secondary School. Pays £2,300/week in fees." },
  { id: 'operaHouse', name: 'Opera House', category: CATEGORY.SERVICE, size: [3, 2], cost: 4800, upkeep: 190, capacity: 26, rent: 0, income: 2100, power: 5, water: 3, radius: 9, happiness: 14, tier: 5, description: "The Theatre's bigger successor — the top of the night-out ladder. Pays £2,100/week in fees." },
  { id: 'tubeStation', name: 'Tube Station', category: CATEGORY.JOBS, size: [1, 1], cost: 4600, upkeep: 184, capacity: 20, rent: 0, income: 2400, transit: true, power: 4, water: 2, radius: 0, happiness: 6, tier: 5, description: "Cuts road congestion city-wide, wherever the tracks are assumed to run. Pays £2,400/week in business rates." },

  { id: 'generator', name: 'Generator', category: CATEGORY.UTILITY, size: [1, 1], cost: 450, upkeep: 20, capacity: 2, rent: 0, income: 8, power: 0, water: 0, supplies: 'power', supply: 24, radius: 10, happiness: -2, tier: 1, description: 'Small diesel generator. Powers about 24 units of demand within 10 tiles. A Cottage uses 1. Employs 2, pays £8/week in rates.' },
  { id: 'pumpHouse', name: 'Pump House', category: CATEGORY.UTILITY, size: [1, 1], cost: 450, upkeep: 20, capacity: 2, rent: 0, income: 8, power: 1, water: 0, supplies: 'water', supply: 24, radius: 10, happiness: -1, tier: 1, description: 'Small water and sewage station. Serves about 24 units of demand within 10 tiles. Needs a little power. Employs 2, pays £8/week in rates.' },
  { id: 'powerPlant', name: 'Power Plant', category: CATEGORY.UTILITY, size: [3, 3], cost: 3500, upkeep: 140, capacity: 12, rent: 0, income: 60, power: 0, water: 0, supplies: 'power', supply: 100, radius: 18, happiness: -6, tier: 3, description: 'Powers about 100 units of demand within 18 tiles. Pollution nearby. Employs 12, pays £60/week in rates.' },
  { id: 'waterPlant', name: 'Water Plant', category: CATEGORY.UTILITY, size: [2, 2], cost: 3000, upkeep: 120, capacity: 8, rent: 0, income: 45, power: 4, water: 0, supplies: 'water', supply: 100, radius: 18, happiness: -3, tier: 3, description: 'Clean water in, sewage out. Serves about 100 units of demand within 18 tiles. Needs power. Employs 8, pays £45/week in rates.' },
  { id: 'depot', name: 'Depot', category: CATEGORY.UTILITY, size: [2, 2], cost: 1000, upkeep: 40, capacity: 4, rent: 0, income: 25, power: 1, water: 0, radius: 0, happiness: 0, tier: 2, description: 'Spawns the rent collector and delivery vans. Employs 4, pays £25/week in rates.' },

  { id: 'park', name: 'Park', category: CATEGORY.DECOR, size: [1, 1], cost: 80, upkeep: 2, capacity: 0, rent: 0, income: 0, power: 0, water: 0, radius: 3, happiness: 6, tier: 1, description: 'Small happiness boost nearby.' },
  { id: 'tree', name: 'Tree', category: CATEGORY.DECOR, size: [1, 1], cost: 40, upkeep: 0, capacity: 0, rent: 0, income: 0, power: 0, water: 0, radius: 3, happiness: 3, tier: 1, description: 'Suppresses a little noise nearby.' },
  { id: 'statue', name: 'Statue', category: CATEGORY.DECOR, size: [1, 1], cost: 150, upkeep: 3, capacity: 0, rent: 0, income: 0, power: 0, water: 0, radius: 3, happiness: 5, tier: 2, description: 'A cheap landmark happiness boost nearby.' },
  { id: 'fountain', name: 'Fountain', category: CATEGORY.DECOR, size: [2, 2], cost: 600, upkeep: 8, capacity: 0, rent: 0, income: 0, power: 0, water: 1, radius: 5, happiness: 8, tier: 3, description: 'A bigger happiness boost nearby.' },
  { id: 'largePark', name: 'Large Park', category: CATEGORY.DECOR, size: [2, 2], cost: 1100, upkeep: 20, capacity: 0, rent: 0, income: 0, power: 0, water: 1, radius: 6, happiness: 12, tier: 3, description: "A bigger alternative to the Park, for a bigger happiness boost nearby." },
];

export const buildingsById = Object.fromEntries(buildings.map((b) => [b.id, b]));

export const ROAD = {
  street: { id: 'street', name: 'Street', costPerTile: 20, upkeepPerTile: 1, speed: 1, capacity: 5, tier: 1 },
  avenue: { id: 'avenue', name: 'Avenue', costPerTile: 60, upkeepPerTile: 3, speed: 1.6, capacity: 10, tier: 3 },
};
