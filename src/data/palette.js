/**
 * Shared colour palette for Tiny City. Every material in the renderer pulls
 * from here so the city reads as one cohesive toy. Keep this list short.
 * Each colour has a day value; night values are derived in Sky.js rather
 * than duplicated here, except where a dedicated lit variant is needed.
 */

export const palette = {
  // Ground and base
  grass: 0x7ab35a,
  grassDry: 0x9bb36a,
  soil: 0x8a5a3c,
  stoneBase: 0xb9b3a4,
  water: 0x4f8fb0,

  // Roads
  roadStreet: 0x3b3b42,
  roadAvenue: 0x33333c,
  roadBorder: 0xb08d57,
  roadLine: 0xe8e6da,
  pavement: 0xc9c3b4,

  // Buildings: walls
  wallCream: 0xe8dcc0,
  wallRed: 0xc1684f,
  wallBlue: 0x6f8fab,
  wallGreen: 0x7fa07a,
  wallGrey: 0x9a978c,
  wallSand: 0xd8b98a,

  // Roofs
  roofSlate: 0x4a4e58,
  roofRed: 0x9c4a3c,
  roofBrown: 0x6b4a36,
  roofTeal: 0x3f6b64,

  // Windows
  windowDay: 0x2c3340,
  windowLit: 0xffd27a,

  // Nature / decor
  treeLeaf: 0x4f8f4a,
  treeLeafDark: 0x3c7340,
  treeTrunk: 0x6b4a36,
  flowerPink: 0xe98fb0,

  // Sky
  skyDay: 0x9fd1ef,
  skyDusk: 0xe9977a,
  skyNight: 0x1b2340,

  // Vehicles
  carBody: [0xd14b4b, 0xd1a74b, 0x4b7ed1, 0x4bd1a7, 0xd14ba0, 0x7a7a85],
  vanBody: 0xe3e3dd,
  collectorVan: 0xd9b23c,

  // UI accents (used by overlays/effects, mirrored in app.css variables)
  coinGold: 0xffd34d,
  coinLate: 0x9a9a9a,
  warnRed: 0xd1453f,
  okGreen: 0x4fae6a,

  // Utility
  noise: 0xbf5a3c,
  power: 0xf4d35e,
};

/** Fixed list of seeded roof/wall variants for low-poly building variety. */
export const buildingVariants = {
  walls: [palette.wallCream, palette.wallRed, palette.wallBlue, palette.wallGreen, palette.wallGrey, palette.wallSand],
  roofs: [palette.roofSlate, palette.roofRed, palette.roofBrown, palette.roofTeal],
};
