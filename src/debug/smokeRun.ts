/**
 * Deterministic headless smoke runner for a complete seeded run.
 * Uses debug advances to keep CI fast while exercising win/lose paths.
 */
import { GameRun } from '../systems/GameRun';
import { TelemetrySystem } from '../systems/Telemetry';

export interface SmokeResult {
  seed: number;
  victory: boolean;
  defeat: boolean;
  wavesCompleted: number;
  errors: string[];
  report: ReturnType<GameRun['report']>;
  telemetryWaves: number;
}

export function runSmoke(seed = 0x1a57_20de, zoneId: 'quiet-grid' = 'quiet-grid'): SmokeResult {
  const errors: string[] = [];
  const originalError = console.error;
  console.error = (...args: unknown[]) => {
    errors.push(args.map(String).join(' '));
    originalError.apply(console, args as []);
  };

  const telemetry = new TelemetrySystem(null);
  const run = new GameRun({ zoneId, seed, telemetry });

  try {
    // Simulate prep + light play each wave, then advance
    for (let w = 1; w <= 10; w++) {
      // prep
      run.update(5.1);
      // place a few tiles
      run.placement.setSelected('wall');
      run.tryPlace(10, 16);
      run.tryPlace(22, 16);
      run.placement.setSelected('spike');
      run.tryPlace(16, 10);
      run.placement.setSelected('beacon');
      run.tryPlace(16, 12);
      run.tryActivateBeacon(16, 12);

      // simulate some wave time
      for (let i = 0; i < 30; i++) run.update(0.2);

      // Force clear via debug for CI speed while still going through card picks
      if (run.phase === 'wave' || run.phase === 'prep') {
        run.debugAdvanceWave();
      }

      // Card pick
      if (run.phase === 'card_pick' && run.offer) {
        run.pickCard(run.offer.cards[0]!.id);
      }

      if (run.phase === 'victory' || run.phase === 'defeat') break;
    }

    // Ensure victory path if somehow stuck
    run.debugSetHp(Math.max(1, run.node.hp));
    let guard = 0;
    while (run.phase !== 'victory' && run.phase !== 'defeat' && guard++ < 40) {
      if (run.phase === 'card_pick' && run.offer) {
        run.pickCard(run.offer.cards[0]!.id);
        continue;
      }
      if (run.phase === 'prep') run.update(5.1);
      run.debugAdvanceWave();
    }
  } finally {
    console.error = originalError;
  }

  const report = run.report();
  return {
    seed,
    victory: run.phase === 'victory',
    defeat: run.phase === 'defeat',
    wavesCompleted: telemetry.current?.waves.length ?? 0,
    errors,
    report,
    telemetryWaves: telemetry.current?.waves.length ?? 0,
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
