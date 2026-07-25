/**
 * Deterministic headless smoke runner — real game loop, no debug wave skip.
 */
import { GameRun } from '../systems/GameRun';
import { TelemetrySystem } from '../systems/Telemetry';
import { simulateRealRun } from '../e2e/realRun';

export interface SmokeResult {
  seed: number;
  victory: boolean;
  defeat: boolean;
  wavesCompleted: number;
  errors: string[];
  report: ReturnType<GameRun['report']>;
  telemetryWaves: number;
}

export function runSmoke(seed = 0xc0ffee01, _zoneId: 'quiet-grid' = 'quiet-grid'): SmokeResult {
  const result = simulateRealRun({ seed, stepSec: 0.2 });
  return {
    seed,
    victory: result.victory,
    defeat: result.defeat,
    wavesCompleted: result.telemetryWaves,
    errors: result.errors,
    report: result.report,
    telemetryWaves: result.telemetryWaves,
  };
}

export function runDefeatSmoke(seed = 0xdead0042): SmokeResult {
  const telemetry = new TelemetrySystem(null);
  const run = new GameRun({ zoneId: 'quiet-grid', seed, telemetry });
  run.update(5.1);
  run.debugSetHp(0);
  run.update(0.016);
  return {
    seed,
    victory: run.phase === 'victory',
    defeat: run.phase === 'defeat',
    wavesCompleted: telemetry.current?.waves.length ?? 0,
    errors: [],
    report: run.report(),
    telemetryWaves: telemetry.current?.waves.length ?? 0,
  };
}
