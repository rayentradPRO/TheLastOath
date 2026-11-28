
export const TILE_SIZE = 32;
export const MAP_COLUMNS = 40;
export const MAP_ROWS = 28;

export type Wall = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type Pillar = {
  x: number;
  y: number;
};

export type Banner = {
  x: number;
  y: number;
  accent?: 'crimson' | 'gold';
};

// All coordinates and dimensions are expressed in tiles.
// This layout is compatible with a future Tiled map conversion.
export const castleWalls: Wall[] = [
  // Outer castle boundaries
  { x: 0, y: 0, width: MAP_COLUMNS, height: 1 },
  { x: 0, y: MAP_ROWS - 1, width: MAP_COLUMNS, height: 1 },
  { x: 0, y: 0, width: 1, height: MAP_ROWS },
  { x: MAP_COLUMNS - 1, y: 0, width: 1, height: MAP_ROWS },

  // Western royal chamber
  { x: 5, y: 5, width: 1, height: 8 },
  { x: 5, y: 5, width: 8, height: 1 },
  { x: 12, y: 5, width: 1, height: 4 },

  // Eastern castle corridor
  { x: 30, y: 5, width: 1, height: 8 },
  { x: 30, y: 5, width: 6, height: 1 },
  { x: 35, y: 5, width: 1, height: 8 },

  // Southern western courtyard section
  { x: 8, y: 19, width: 1, height: 5 },
  { x: 8, y: 23, width: 7, height: 1 },

  // Southern eastern courtyard section
  { x: 26, y: 19, width: 1, height: 5 },
  { x: 26, y: 23, width: 6, height: 1 },
];

export const castlePillars: Pillar[] = [
  { x: 15, y: 11 },
  { x: 24, y: 11 },
  { x: 15, y: 17 },
  { x: 24, y: 17 },
];

export const castleBanners: Banner[] = [
  // Royal crimson banners
  { x: 16, y: 1, accent: 'crimson' },
  { x: 23, y: 1, accent: 'crimson' },

  // Royal golden banners
  { x: 14, y: 1, accent: 'gold' },
  { x: 25, y: 1, accent: 'gold' },
];
