import { TUNING_HYPOTHESIS } from './tuning';

export type TileId =
  'floor' | 'wall' | 'spike' | 'slow' | 'redirect' | 'booster' | 'beacon' | 'hazard';

export interface TileDef {
  id: TileId;
  label: string;
  passable: boolean;
  energyCost: number;
  /** Pathfinding weight; Infinity for blocked */
  pathCost: number;
  helpsEnemies?: boolean;
  shape: 'square' | 'triangle' | 'circle' | 'diamond' | 'cross' | 'arrow' | 'star' | 'hex';
}

export const TILE_DEFS: Record<TileId, TileDef> = {
  floor: {
    id: 'floor',
    label: 'Floor',
    passable: true,
    energyCost: 0,
    pathCost: TUNING_HYPOTHESIS.pathCosts.floor,
    shape: 'square',
  },
  wall: {
    id: 'wall',
    label: 'Wall',
    passable: false,
    energyCost: 1,
    pathCost: Infinity,
    shape: 'square',
  },
  spike: {
    id: 'spike',
    label: 'Spike',
    passable: true,
    energyCost: 1,
    pathCost: TUNING_HYPOTHESIS.pathCosts.spike,
    shape: 'triangle',
  },
  slow: {
    id: 'slow',
    label: 'Slow',
    passable: true,
    energyCost: 1,
    pathCost: TUNING_HYPOTHESIS.pathCosts.slow,
    shape: 'circle',
  },
  redirect: {
    id: 'redirect',
    label: 'Redirect',
    passable: true,
    energyCost: 1,
    pathCost: TUNING_HYPOTHESIS.pathCosts.redirect,
    shape: 'arrow',
  },
  booster: {
    id: 'booster',
    label: 'Booster',
    passable: true,
    energyCost: 1,
    pathCost: TUNING_HYPOTHESIS.pathCosts.booster,
    helpsEnemies: true,
    shape: 'diamond',
  },
  beacon: {
    id: 'beacon',
    label: 'Beacon',
    passable: true,
    energyCost: 1,
    pathCost: TUNING_HYPOTHESIS.pathCosts.beacon,
    shape: 'star',
  },
  hazard: {
    id: 'hazard',
    label: 'Hazard',
    passable: true,
    energyCost: 1,
    pathCost: TUNING_HYPOTHESIS.pathCosts.hazard,
    shape: 'hex',
  },
};

export const PLACEABLE_TILES: TileId[] = [
  'wall',
  'spike',
  'slow',
  'redirect',
  'booster',
  'beacon',
  'hazard',
  'floor',
];

/** Toolbar order: eight tile types (keys 1-8). Floor last for clear. */
export const TOOLBAR_TILES: TileId[] = [
  'wall',
  'spike',
  'slow',
  'redirect',
  'booster',
  'beacon',
  'hazard',
  'floor',
];
