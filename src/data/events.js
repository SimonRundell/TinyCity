/**
 * Random event definitions. At most one is active at a time (see
 * engine/Sim/Events.js). Each has a one-line explanation shown as a toast.
 */

export const events = [
  { id: 'marketDay', name: 'Market Day', text: 'Shops earn double for a week.', durationDays: 7, weight: 3 },
  { id: 'roadWorks', name: 'Road Works', text: 'An avenue edge has halved capacity for two days.', durationDays: 2, weight: 2 },
  { id: 'heatwave', name: 'Heatwave', text: 'Parks give double happiness, flats give less.', durationDays: 5, weight: 2 },
  { id: 'powerCut', name: 'Power Cut', text: 'Power cut: every generator and plant is offline for a day, so nothing is powered.', durationDays: 1, weight: 1 },
  { id: 'newNeighbours', name: 'New Neighbours', text: 'A family of four has arrived looking for a home.', durationDays: 0, weight: 2 },
  { id: 'taxRebate', name: 'Tax Rebate', text: 'A small cash gift for a good week.', durationDays: 0, weight: 2 },
];
