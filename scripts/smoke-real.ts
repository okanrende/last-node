import { simulateRealRun } from '../src/e2e/realRun';

const seed = Number(process.env.SMOKE_SEED ?? '0xC0FFEE01');
const result = simulateRealRun({ seed, stepSec: 0.2 });
console.log(
  JSON.stringify(
    {
      seed,
      seedHex: `0x${seed.toString(16)}`,
      victory: result.victory,
      defeat: result.defeat,
      wave: result.wave,
      hp: result.report.hpRemaining,
      grade: result.report.grade,
      simTimeSec: result.simTimeSec,
      telemetryWaves: result.telemetryWaves,
      bosses: result.bossSeen,
      errors: result.errors,
      cards: result.report.cardsChosen,
    },
    null,
    2,
  ),
);
if (!result.victory || result.errors.length) process.exit(1);
