export type EnemyId = 'drone' | 'runner' | 'heavy' | 'sapper' | 'splitter' | 'mini-splitter';

export type EnemyShape = 'circle' | 'triangle' | 'square' | 'diamond' | 'hex' | 'cross';

export interface EnemyDef {
  id: EnemyId;
  hp: number;
  /** tiles per second */
  speed: number;
  contactDamage: number;
  shape: EnemyShape;
  ignoresSlow?: boolean;
  splitsOnDeath?: boolean;
  splitInto?: EnemyId;
  splitCount?: number;
}

/** TUNING_HYPOTHESIS: starting enemy stats */
export const ENEMY_DEFS: Record<EnemyId, EnemyDef> = {
  drone: {
    id: 'drone',
    hp: 10,
    speed: 1,
    contactDamage: 4,
    shape: 'circle',
  },
  runner: {
    id: 'runner',
    hp: 8,
    speed: 2,
    contactDamage: 4,
    shape: 'triangle',
  },
  heavy: {
    id: 'heavy',
    hp: 30,
    speed: 0.67,
    contactDamage: 8,
    shape: 'square',
  },
  sapper: {
    id: 'sapper',
    hp: 12,
    speed: 1.25,
    contactDamage: 12,
    shape: 'diamond',
    ignoresSlow: true,
  },
  splitter: {
    id: 'splitter',
    hp: 16,
    speed: 1,
    contactDamage: 4,
    shape: 'hex',
    splitsOnDeath: true,
    splitInto: 'mini-splitter',
    splitCount: 2,
  },
  'mini-splitter': {
    id: 'mini-splitter',
    hp: 6,
    speed: 1.43,
    contactDamage: 2,
    shape: 'cross',
  },
};
