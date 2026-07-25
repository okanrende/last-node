import type { GameRun } from '../systems/GameRun';
import type { SaveData, SaveSystem } from '../core/SaveSystem';
import type { Sfx } from '../audio/Sfx';
import type { ZoneId } from '../data/zones';
import type { TelemetrySystem } from '../systems/Telemetry';

export interface GameContext {
  saveSystem: SaveSystem;
  save: SaveData;
  run: GameRun | null;
  sfx: Sfx;
  telemetry: TelemetrySystem;
  pendingZone: ZoneId | null;
  lastReport: ReturnType<GameRun['report']> | null;
  isProd: boolean;
  /** When true, E2E harness owns run.update — scenes should not step sim. */
  harnessDriving: boolean;
}

let ctx: GameContext | null = null;

export function setGameContext(c: GameContext): void {
  ctx = c;
}

export function getGameContext(): GameContext {
  if (!ctx) throw new Error('GameContext not initialized');
  return ctx;
}
