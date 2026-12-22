/**
 * City tiers: population/happiness gates that unlock buildings and land.
 * `requirement` is evaluated against the live game state snapshot.
 */

export const tiers = [
  {
    id: 1,
    name: 'Hamlet',
    requirement: () => true,
    unlocks: ['street', 'cottage', 'cornerShop', 'marketStall', 'park', 'tree', 'generator', 'pumpHouse'],
    unlockText: 'Street, Cottage, Corner Shop, Market Stall, Park, Tree, Generator, Pump House',
  },
  {
    id: 2,
    name: 'Village',
    requirement: (s) => s.population >= 20 && s.jobsBuilt.cornerShop >= 1,
    unlocks: ['terrace', 'workshop', 'depot', 'supermarket'],
    unlockText: 'Terrace, Workshop, Supermarket, Depot, a new land plot, traffic overlay',
  },
  {
    id: 3,
    name: 'Town',
    requirement: (s) => s.population >= 60 && s.averageHappiness >= 55 && s.jobsBuilt.school >= 1,
    unlocks: ['market', 'clinic', 'fountain', 'avenue', 'powerPlant', 'waterPlant'],
    unlockText: 'Market, Clinic, Fountain, Avenue, Power Plant, Water Plant, a new land plot',
  },
  {
    id: 4,
    name: 'Borough',
    requirement: (s) => s.population >= 150 && s.consecutiveProfitableWeeks >= 2,
    unlocks: ['flats', 'office'],
    unlockText: 'Flats, Office, a new land plot, happiness overlay',
  },
  {
    id: 5,
    name: 'City',
    requirement: (s) => s.population >= 320 && s.averageHappiness >= 60,
    unlocks: ['tower', 'factory', 'shoppingMall'],
    unlockText: 'Tower, Factory, Shopping Mall, two new land plots',
  },
];
