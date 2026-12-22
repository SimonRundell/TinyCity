/**
 * The scripted opening goal chain. Each goal's `check(state)` returns true
 * once complete. After this list is exhausted, Goals.js generates goals
 * from templates based on current weaknesses.
 */

export const scriptedGoals = [
  { id: 'g1', text: 'Build a road.', reward: 50, check: (s) => s.roadTileCount >= 1 },
  { id: 'g2', text: 'Build a Cottage beside it.', reward: 50, check: (s) => s.buildingsBuilt.cottage >= 1 },
  { id: 'g2b', text: 'Build a Generator and a Pump House near your Cottage. Homes need power and water.', reward: 75, check: (s) => s.buildingsBuilt.generator >= 1 && s.buildingsBuilt.pumpHouse >= 1 },
  { id: 'g3', text: 'Wait for a tenant to move in.', reward: 50, check: (s) => s.population >= 1 },
  { id: 'g4', text: 'Build a Corner Shop so tenants can shop and work.', reward: 75, check: (s) => s.buildingsBuilt.cornerShop >= 1 },
  { id: 'g5', text: 'Reach 6 tenants.', reward: 100, check: (s) => s.population >= 6 },
  { id: 'g6', text: 'Collect your first rent by clicking the coin.', reward: 75, check: (s) => s.rentClicksCollected >= 1 },
  { id: 'g7', text: 'Reach Village tier.', reward: 150, check: (s) => s.tier >= 2 },
  { id: 'g8', text: 'Build a Depot and watch the collector van.', reward: 100, check: (s) => s.buildingsBuilt.depot >= 1 },
  { id: 'g9', text: 'Fix a traffic jam (any edge back under capacity).', reward: 100, check: (s) => s.jamsResolved >= 1 },
  { id: 'g10', text: 'Earn a profitable week with no late rent.', reward: 200, check: (s) => s.cleanProfitableWeeks >= 1 },
];
