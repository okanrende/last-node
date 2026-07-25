/**
 * All numeric balance values are starting hypotheses for playtest.
 * Keep them data-driven; do not hardcode in entity logic.
 */
export const TUNING_HYPOTHESIS = {
  gridSize: 32,
  nodeX: 16,
  nodeY: 16,
  nodeMaxHp: 100,
  viewportWidth: 360,
  viewportHeight: 640,
  hudTopRatio: 0.1,
  gridRatio: 0.75,
  toolbarRatio: 0.15,

  startEnergy: 3,
  defaultEnergyCap: 6,
  blackNodeEnergyCap: 5,
  energyRegenIntervalSec: 8,
  waveCompleteEnergyBonus: 1,
  tilePlaceCost: 1,
  rerollCost: 2,
  beaconActivateCost: 2,
  beaconDps: 6,
  beaconDurationSec: 4,
  beaconRadius: 3,

  prepWindowSec: 5,
  cardDecisionSec: 18,
  cardDecisionAfterBoss5Sec: 22,

  stackMultipliers: [1.0, 1.6, 1.95] as const,
  stackCap: 3,

  /** TUNING_HYPOTHESIS: raised so 10-wave autopilot/human runs can clear Cascade */
  nodeBaseDamage: 8,
  nodeBaseFireRate: 1.4,
  /** Must reach Static arena (8 tiles north of node); TUNING_HYPOTHESIS */
  nodeBaseRange: 10,
  projectileSpeed: 8,

  wallDurability: 3,
  spikeDamage: 8,
  slowSpeedMult: 0.5,
  boosterSpeedMult: 1.5,
  hazardDps: 2,

  gradeSHpPct: 0.75,
  gradeSMaxMinutes: 9,
  gradeAHpPct: 0.6,
  gradeBHpPct: 0.3,

  frayedEdgeSpawnIntervalMult: 0.8,

  pathCosts: {
    floor: 1,
    slow: 2,
    spike: 5,
    booster: 1.5,
    redirect: 1,
    beacon: 1,
    hazard: 1,
  } as const,
} as const;

export type Tuning = typeof TUNING_HYPOTHESIS;
