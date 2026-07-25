import { GameRun } from '../systems/GameRun';
import { TelemetrySystem } from '../systems/Telemetry';
import { AutoPilot } from './AutoPilot';
import type { ZoneId } from '../data/zones';
import type { CardId } from '../data/cards';

export interface RealRunOptions {
  seed: number;
  zoneId?: ZoneId;
  /** Simulated seconds per update step */
  stepSec?: number;
  maxSteps?: number;
  /** Pre-apply cards before wave 1 (for effect tests) */
  preCards?: CardId[];
  onStep?: (run: GameRun, step: number) => void;
}

export interface RealRunResult {
  seed: number;
  victory: boolean;
  defeat: boolean;
  phase: string;
  wave: number;
  steps: number;
  simTimeSec: number;
  report: ReturnType<GameRun['report']>;
  telemetryWaves: number;
  errors: string[];
  bossSeen: { static: boolean; cascade: boolean };
  cardEffectsSeen: Record<string, boolean>;
}

/**
 * Full seeded run using only the real game loop (no debugAdvanceWave).
 */
export function simulateRealRun(opts: RealRunOptions): RealRunResult {
  const errors: string[] = [];
  const originalError = console.error;
  console.error = (...args: unknown[]) => {
    errors.push(args.map(String).join(' '));
    originalError.apply(console, args as []);
  };

  const telemetry = new TelemetrySystem(null);
  const run = new GameRun({
    zoneId: opts.zoneId ?? 'quiet-grid',
    seed: opts.seed,
    telemetry,
  });

  if (opts.preCards?.length) {
    for (const id of opts.preCards) {
      run.forceApplyCard(id);
    }
    run.beginWave(1);
  }

  const pilot = new AutoPilot();
  const stepSec = opts.stepSec ?? 0.25;
  const maxSteps = opts.maxSteps ?? 80_000;
  const bossSeen = { static: false, cascade: false };
  const cardEffectsSeen: Record<string, boolean> = {
    overcharge: false,
    echo: false,
    mirror: false,
    timeSkip: false,
    blackHole: false,
    phaseShift: false,
    haste: false,
    emergencyRepair: false,
    scavenger: false,
    efficient: false,
  };

  let steps = 0;
  let healArmed = false;
  try {
    while (run.phase !== 'victory' && run.phase !== 'defeat' && steps < maxSteps) {
      if (run.phase === 'prep' && run.cards.getStacks('f06') > 0) {
        // Damage node slightly before wave-start heal is re-applied next wave;
        // for current wave, mark if heal mod is present and hp was topped at beginWave.
        healArmed = true;
      }
      pilot.act(run);
      run.update(stepSec);
      steps++;

      if (run.staticBoss) bossSeen.static = true;
      if (run.cascadeBoss) bossSeen.cascade = true;

      if (run.overchargeActive) cardEffectsSeen.overcharge = true;
      if (run.echoUsed) cardEffectsSeen.echo = true;
      if (run.decoyUid != null || run.decoyUsed) cardEffectsSeen.mirror = true;
      if (run.spawnFreezeUsed || run.spawnFreezeTimer > 0) cardEffectsSeen.timeSkip = true;
      if (run.blackHoleUsed || run.blackHoleArmed) cardEffectsSeen.blackHole = true;
      if (run.phaseShiftUsed || run.phaseShiftTimer > 0) cardEffectsSeen.phaseShift = true;
      if (run.hasteActive) cardEffectsSeen.haste = true;
      if (healArmed && run.cards.getStacks('f06') > 0) cardEffectsSeen.emergencyRepair = true;
      if (run.cards.getStacks('e01') > 0 && run.scavengerKills >= 8) cardEffectsSeen.scavenger = true;
      if (run.cards.getStacks('e02') > 0 && run.placements >= 4) cardEffectsSeen.efficient = true;

      opts.onStep?.(run, steps);
    }
  } finally {
    console.error = originalError;
  }

  return {
    seed: opts.seed,
    victory: run.phase === 'victory',
    defeat: run.phase === 'defeat',
    phase: run.phase,
    wave: run.wave,
    steps,
    simTimeSec: run.runTimeSec,
    report: run.report(),
    telemetryWaves: telemetry.current?.waves.length ?? 0,
    errors,
    bossSeen,
    cardEffectsSeen,
  };
}
