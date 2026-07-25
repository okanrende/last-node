import type { EnemyId } from '../data/enemies';
import { ENEMY_DEFS } from '../data/enemies';
import type { Point } from '../systems/Pathfinding';

let nextEnemyId = 1;

export interface EnemyEntity {
  uid: number;
  type: EnemyId;
  hp: number;
  maxHp: number;
  x: number;
  y: number;
  /** Fractional progress along current segment */
  progress: number;
  path: Point[];
  pathIndex: number;
  alive: boolean;
  /** Remaining redirect ignore cooldown */
  redirectCooldown: number;
  /** Pending forced turn direction */
  forcedDir: Point | null;
  armor: number;
  isBossAdd: boolean;
  isDecoy: boolean;
}

export function createEnemy(
  type: EnemyId,
  x: number,
  y: number,
  opts?: { isBossAdd?: boolean; isDecoy?: boolean },
): EnemyEntity {
  const def = ENEMY_DEFS[type];
  return {
    uid: nextEnemyId++,
    type,
    hp: def.hp,
    maxHp: def.hp,
    x,
    y,
    progress: 0,
    path: [],
    pathIndex: 0,
    alive: true,
    redirectCooldown: 0,
    forcedDir: null,
    armor: 0,
    isBossAdd: opts?.isBossAdd ?? false,
    isDecoy: opts?.isDecoy ?? false,
  };
}

export function resetEnemyIds(): void {
  nextEnemyId = 1;
}
