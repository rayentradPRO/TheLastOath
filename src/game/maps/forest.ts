export const TILE_SIZE = 32;
export const MAP_COLUMNS = 44;
export const MAP_ROWS = 30;

export type TileRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type WorldZone = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

export type ForestLandmark = {
  id: string;
  x: number;
  y: number;
  kind: 'shrine' | 'camp' | 'chapel-pillar' | 'lantern';
};

export const forestObstacles: TileRect[] = [
  { x: 0, y: 0, width: MAP_COLUMNS, height: 1 },
  { x: 0, y: MAP_ROWS - 1, width: MAP_COLUMNS, height: 1 },
  { x: 0, y: 0, width: 1, height: MAP_ROWS },
  { x: MAP_COLUMNS - 1, y: 0, width: 1, height: MAP_ROWS },
  { x: 5, y: 4, width: 3, height: 3 },
  { x: 11, y: 3, width: 2, height: 4 },
  { x: 4, y: 12, width: 2, height: 5 },
  { x: 9, y: 15, width: 3, height: 2 },
  { x: 5, y: 22, width: 4, height: 3 },
  { x: 17, y: 6, width: 2, height: 4 },
  { x: 22, y: 8, width: 3, height: 2 },
  { x: 16, y: 18, width: 3, height: 2 },
  { x: 23, y: 17, width: 2, height: 4 },
  { x: 31, y: 5, width: 9, height: 1 },
  { x: 31, y: 5, width: 1, height: 5 },
  { x: 31, y: 13, width: 1, height: 5 },
  { x: 31, y: 17, width: 9, height: 1 },
  { x: 14, y: 24, width: 3, height: 2 },
  { x: 25, y: 23, width: 4, height: 2 },
];

export const forestPaths: TileRect[] = [
  { x: 2, y: 10, width: 16, height: 2 },
  { x: 16, y: 10, width: 2, height: 11 },
  { x: 13, y: 5, width: 5, height: 2 },
  { x: 13, y: 5, width: 2, height: 6 },
  { x: 8, y: 18, width: 9, height: 2 },
  { x: 8, y: 18, width: 2, height: 5 },
  { x: 17, y: 11, width: 16, height: 2 },
  { x: 32, y: 10, width: 7, height: 3 },
];

export const forestZones: Record<string, WorldZone> = {
  entry: {
    id: 'forest-entry',
    x: 2 * TILE_SIZE,
    y: 8 * TILE_SIZE,
    width: 6 * TILE_SIZE,
    height: 6 * TILE_SIZE,
  },
  enchantedGlade: {
    id: 'explore-enchanted-forest',
    x: 11 * TILE_SIZE,
    y: 7 * TILE_SIZE,
    width: 12 * TILE_SIZE,
    height: 11 * TILE_SIZE,
  },
  chapelSanctum: {
    id: 'chapel-sanctum',
    x: 32 * TILE_SIZE,
    y: 6 * TILE_SIZE,
    width: 7 * TILE_SIZE,
    height: 11 * TILE_SIZE,
  },
  chapterExit: {
    id: 'forest-exit-to-city',
    x: 38 * TILE_SIZE,
    y: 10 * TILE_SIZE,
    width: 3 * TILE_SIZE,
    height: 3 * TILE_SIZE,
  },
};

export const forestSpawns = {
  queen: { x: 3.5 * TILE_SIZE, y: 11 * TILE_SIZE },
  knight: { x: 5 * TILE_SIZE, y: 11 * TILE_SIZE },
  queenRescue: { x: 35.5 * TILE_SIZE, y: 14 * TILE_SIZE },
  traveler: { x: 9.5 * TILE_SIZE, y: 20.5 * TILE_SIZE },
  chapelAltar: { x: 35.5 * TILE_SIZE, y: 11.5 * TILE_SIZE },
};

export const forestMapItems = {
  mapPieceNorth: { x: 14 * TILE_SIZE, y: 4 * TILE_SIZE },
  mapPieceSouth: { x: 11 * TILE_SIZE, y: 24 * TILE_SIZE },
  mapPieceRuins: { x: 26 * TILE_SIZE, y: 6 * TILE_SIZE },
  secretLetter: { x: 36.5 * TILE_SIZE, y: 8 * TILE_SIZE },
};

export const forestLandmarks: ForestLandmark[] = [
  { id: 'lantern-1', x: 7, y: 9, kind: 'lantern' },
  { id: 'lantern-2', x: 15, y: 9, kind: 'lantern' },
  { id: 'lantern-3', x: 21, y: 12, kind: 'lantern' },
  { id: 'lantern-4', x: 30, y: 11, kind: 'lantern' },
  { id: 'shrine-west', x: 12, y: 4, kind: 'shrine' },
  { id: 'camp-fire', x: 8, y: 21, kind: 'camp' },
  { id: 'pillar-nw', x: 33, y: 7, kind: 'chapel-pillar' },
  { id: 'pillar-sw', x: 33, y: 15, kind: 'chapel-pillar' },
];
