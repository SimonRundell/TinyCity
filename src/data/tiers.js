/**
 * City tiers: population/happiness gates that unlock buildings and land.
 * `requirement` is evaluated against the live game state snapshot — see
 * Game.buildSnapshotForRules(). `progressChecks` restates the same gate as a
 * list of individually-checkable conditions, each with a `gap` describing
 * what's still missing — this is the single source of truth `requirement`
 * is built from, so advice text (Game.tierProgress()) can never drift out
 * of sync with what actually unlocks the tier. Tier 1 has none: it's
 * already unlocked from the start.
 */

export const tiers = [
  {
    id: 1,
    name: 'Hamlet',
    requirement: () => true,
    progressChecks: [],
    unlocks: ['street', 'cottage', 'cornerShop', 'marketStall', 'park', 'tree', 'generator', 'pumpHouse'],
    unlockText:
      'Street, Cottage, Bungalow, Corner Shop, Market Stall, Cafe, Village Pub, B&B, Small Library, Citizen’s Advice, Park, Tree, Generator, Pump House',
  },
  {
    id: 2,
    name: 'Village',
    requirement: (s) => s.population >= 20 && s.jobsBuilt.cornerShop >= 1,
    progressChecks: [
      { met: (s) => s.population >= 20, gap: (s) => `${20 - s.population} more population` },
      { met: (s) => s.jobsBuilt.cornerShop >= 1, gap: () => 'a Corner Shop' },
    ],
    unlocks: ['terrace', 'workshop', 'depot', 'supermarket'],
    unlockText:
      'Terrace, Workshop, Supermarket, Depot, Fast-Food Outlet, Motel, Town Pub, Town Hall, Statue, a new land plot, traffic overlay',
  },
  {
    id: 3,
    name: 'Town',
    requirement: (s) => s.population >= 60 && s.averageHappiness >= 55 && s.jobsBuilt.school >= 1,
    progressChecks: [
      { met: (s) => s.population >= 60, gap: (s) => `${60 - s.population} more population` },
      { met: (s) => s.averageHappiness >= 55, gap: (s) => `${Math.ceil(55 - s.averageHappiness)} more average happiness` },
      { met: (s) => s.jobsBuilt.school >= 1, gap: () => 'a School' },
    ],
    unlocks: ['market', 'clinic', 'fountain', 'avenue', 'powerPlant', 'waterPlant'],
    unlockText:
      'Market, Clinic, Fountain, Avenue, Power Plant, Water Plant, Restaurant, Hotel, Town Library, Theatre, Large Park, Tram Station, a new land plot — Cafe, Village Pub, B&B and Small Library give way to their bigger successors',
  },
  {
    id: 4,
    name: 'Borough',
    requirement: (s) => s.population >= 150 && s.consecutiveProfitableWeeks >= 2,
    progressChecks: [
      { met: (s) => s.population >= 150, gap: (s) => `${150 - s.population} more population` },
      {
        met: (s) => s.consecutiveProfitableWeeks >= 2,
        gap: (s) => `${2 - s.consecutiveProfitableWeeks} more profitable week(s) in a row`,
      },
    ],
    unlocks: ['flats', 'office'],
    unlockText:
      'Flats, Office, Large Factory, Distribution Centre, Nightclub, Secondary School, Hospital, City Hall, a new land plot, happiness overlay — Town Hall gives way to City Hall',
  },
  {
    id: 5,
    name: 'City',
    requirement: (s) => s.population >= 320 && s.averageHappiness >= 60,
    progressChecks: [
      { met: (s) => s.population >= 320, gap: (s) => `${320 - s.population} more population` },
      { met: (s) => s.averageHappiness >= 60, gap: (s) => `${Math.ceil(60 - s.averageHappiness)} more average happiness` },
    ],
    unlocks: ['tower', 'factory', 'shoppingMall'],
    unlockText:
      'Tower, Penthouse Apartments, Factory, Shopping Mall, City Pub, Fancy Restaurant, Fancy Hotel, Highrise Office, Central Library, University, Opera House, Tube Station, two new land plots — Town Pub, Restaurant, Hotel and Town Library give way to their bigger successors',
  },
];
