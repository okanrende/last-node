export type CardFamily = 'Damage' | 'Defence' | 'Mobility' | 'Economy' | 'Weird';

export type CardId =
  | 'd01'
  | 'd02'
  | 'd03'
  | 'd04'
  | 'd05'
  | 'd06'
  | 'f01'
  | 'f02'
  | 'f03'
  | 'f04'
  | 'f05'
  | 'f06'
  | 'm01'
  | 'm02'
  | 'm03'
  | 'm04'
  | 'm05'
  | 'm06'
  | 'e01'
  | 'e02'
  | 'e03'
  | 'e04'
  | 'e05'
  | 'e06'
  | 'w01'
  | 'w02'
  | 'w03'
  | 'w04'
  | 'w05'
  | 'w06';

export interface CardEffectNumeric {
  key: string;
  /** Base value V; stacks apply 1.0 / 1.6 / 1.95 */
  value: number;
  unit?: 'percent' | 'flat' | 'seconds' | 'tiles';
}

export interface CardDef {
  id: CardId;
  name: string;
  family: CardFamily;
  summary: string;
  tradeoff?: string;
  highRisk?: boolean;
  effects: CardEffectNumeric[];
}

/** TUNING_HYPOTHESIS: thirty-card pool */
export const CARD_DEFS: Record<CardId, CardDef> = {
  d01: {
    id: 'd01',
    name: 'Pulse Emitter',
    family: 'Damage',
    summary: 'Auto-fire damage +12%.',
    effects: [{ key: 'damagePct', value: 0.12, unit: 'percent' }],
  },
  d02: {
    id: 'd02',
    name: 'Heavy Bolts',
    family: 'Damage',
    summary: 'Damage +18%, fire rate -10%.',
    tradeoff: 'Slower fire rate',
    effects: [
      { key: 'damagePct', value: 0.18, unit: 'percent' },
      { key: 'fireRatePct', value: -0.1, unit: 'percent' },
    ],
  },
  d03: {
    id: 'd03',
    name: 'Shock Chain',
    family: 'Damage',
    summary: 'Hits chain to 2 extra targets for 50% damage.',
    effects: [
      { key: 'chainTargets', value: 2, unit: 'flat' },
      { key: 'chainDamagePct', value: 0.5, unit: 'percent' },
    ],
  },
  d04: {
    id: 'd04',
    name: 'Overcharge',
    family: 'Damage',
    summary: 'Once/wave: +25% damage for 8s; every 4 burst shots cost 1 energy.',
    tradeoff: 'Energy spend during burst',
    effects: [
      { key: 'overchargeDamagePct', value: 0.25, unit: 'percent' },
      { key: 'overchargeDuration', value: 8, unit: 'seconds' },
    ],
  },
  d05: {
    id: 'd05',
    name: 'Piercing Rounds',
    family: 'Damage',
    summary: 'Ignores 1 armor point.',
    effects: [{ key: 'armorIgnore', value: 1, unit: 'flat' }],
  },
  d06: {
    id: 'd06',
    name: 'Critical Cache',
    family: 'Damage',
    summary: '+8% crit chance; crit damage x2.',
    effects: [
      { key: 'critChance', value: 0.08, unit: 'percent' },
      { key: 'critMult', value: 2, unit: 'flat' },
    ],
  },
  f01: {
    id: 'f01',
    name: 'Reinforced Shell',
    family: 'Defence',
    summary: 'Node max HP +15 and heal the same.',
    effects: [{ key: 'maxHpFlat', value: 15, unit: 'flat' }],
  },
  f02: {
    id: 'f02',
    name: 'Armor Plating',
    family: 'Defence',
    summary: 'Node damage taken -10%.',
    effects: [{ key: 'damageTakenPct', value: -0.1, unit: 'percent' }],
  },
  f03: {
    id: 'f03',
    name: 'Reactive Shield',
    family: 'Defence',
    summary: 'Reflect 5 damage to contacting enemies.',
    effects: [{ key: 'reflectDamage', value: 5, unit: 'flat' }],
  },
  f04: {
    id: 'f04',
    name: 'Harden',
    family: 'Defence',
    summary: 'Slow tiles reduce speed by an extra 20% of base.',
    effects: [{ key: 'slowExtraPct', value: 0.2, unit: 'percent' }],
  },
  f05: {
    id: 'f05',
    name: 'Bulwark',
    family: 'Defence',
    summary: 'Enemies entering orthogonal cells next to node deal 30% less contact.',
    effects: [{ key: 'bulwarkContactPct', value: -0.3, unit: 'percent' }],
  },
  f06: {
    id: 'f06',
    name: 'Emergency Repair',
    family: 'Defence',
    summary: 'Heal 10 HP at wave start (capped at max).',
    effects: [{ key: 'waveStartHeal', value: 10, unit: 'flat' }],
  },
  m01: {
    id: 'm01',
    name: 'Quickdraw',
    family: 'Mobility',
    summary: 'Fire rate +15%.',
    effects: [{ key: 'fireRatePct', value: 0.15, unit: 'percent' }],
  },
  m02: {
    id: 'm02',
    name: 'Swift Feed',
    family: 'Mobility',
    summary: 'All enemies move 10% slower, except sappers.',
    effects: [{ key: 'enemySlowPct', value: 0.1, unit: 'percent' }],
  },
  m03: {
    id: 'm03',
    name: 'Extended Barrel',
    family: 'Mobility',
    summary: 'Attack range +10%.',
    effects: [{ key: 'rangePct', value: 0.1, unit: 'percent' }],
  },
  m04: {
    id: 'm04',
    name: 'Long Reach',
    family: 'Mobility',
    summary: 'Beacon activation radius +1 tile.',
    effects: [{ key: 'beaconRadiusFlat', value: 1, unit: 'tiles' }],
  },
  m05: {
    id: 'm05',
    name: 'Haste',
    family: 'Mobility',
    summary: 'Fire rate +20% for 6s after each wave starts.',
    effects: [
      { key: 'hasteFireRatePct', value: 0.2, unit: 'percent' },
      { key: 'hasteDuration', value: 6, unit: 'seconds' },
    ],
  },
  m06: {
    id: 'm06',
    name: 'Walls Have Ears',
    family: 'Mobility',
    summary: 'Redirect forced-turn remains active 20% longer.',
    effects: [{ key: 'redirectDurationPct', value: 0.2, unit: 'percent' }],
  },
  e01: {
    id: 'e01',
    name: 'Scavenger',
    family: 'Economy',
    summary: 'Every 8th kill grants 1 energy.',
    effects: [{ key: 'scavengerEvery', value: 8, unit: 'flat' }],
  },
  e02: {
    id: 'e02',
    name: 'Efficient',
    family: 'Economy',
    summary: 'Every 4th tile placement costs 0 energy.',
    effects: [{ key: 'efficientEvery', value: 4, unit: 'flat' }],
  },
  e03: {
    id: 'e03',
    name: 'Lucky Drop',
    family: 'Economy',
    summary: '+5pp chance boss reward prioritizes an unowned card.',
    effects: [{ key: 'luckyDropPct', value: 0.05, unit: 'percent' }],
  },
  e04: {
    id: 'e04',
    name: 'Stockpile',
    family: 'Economy',
    summary: '+1 energy at wave start (capped).',
    effects: [{ key: 'waveStartEnergy', value: 1, unit: 'flat' }],
  },
  e05: {
    id: 'e05',
    name: 'Recycle',
    family: 'Economy',
    summary: 'Reroll cost -1 (minimum 1).',
    effects: [{ key: 'rerollCostDelta', value: -1, unit: 'flat' }],
  },
  e06: {
    id: 'e06',
    name: 'Magnet',
    family: 'Economy',
    summary: 'Beacon radius +25%.',
    effects: [{ key: 'beaconRadiusPct', value: 0.25, unit: 'percent' }],
  },
  w01: {
    id: 'w01',
    name: 'Echo',
    family: 'Weird',
    summary: 'First damage instance each wave is doubled.',
    effects: [{ key: 'echoFirstHit', value: 1, unit: 'flat' }],
  },
  w02: {
    id: 'w02',
    name: 'Mirror Image',
    family: 'Weird',
    summary: 'Once/wave: spawn a decoy for 6s that absorbs hits.',
    effects: [{ key: 'decoyDuration', value: 6, unit: 'seconds' }],
  },
  w03: {
    id: 'w03',
    name: 'Time Skip',
    family: 'Weird',
    summary: 'Once/wave: freeze spawn scheduling for 2 seconds.',
    effects: [{ key: 'spawnFreezeSec', value: 2, unit: 'seconds' }],
  },
  w04: {
    id: 'w04',
    name: 'Black Hole',
    family: 'Weird',
    summary: 'Once/wave: next hazard pulls enemies within 3 tiles one tile closer.',
    effects: [{ key: 'blackHoleRadius', value: 3, unit: 'tiles' }],
  },
  w05: {
    id: 'w05',
    name: 'Resonance',
    family: 'Weird',
    summary: 'Overlapping active beacons merge into one field with +50% damage.',
    effects: [{ key: 'resonanceDamagePct', value: 0.5, unit: 'percent' }],
  },
  w06: {
    id: 'w06',
    name: 'Phase Shift',
    family: 'Weird',
    summary: 'Once/wave: enemies ignore first wall for 3s. +20% auto-fire damage.',
    tradeoff: 'High-risk: walls briefly fail',
    highRisk: true,
    effects: [
      { key: 'phaseShiftDuration', value: 3, unit: 'seconds' },
      { key: 'damagePct', value: 0.2, unit: 'percent' },
    ],
  },
};

export const ALL_CARD_IDS = Object.keys(CARD_DEFS) as CardId[];

export const TUTORIAL_SAFE_CARD_IDS: CardId[] = [
  'd01',
  'd02',
  'f01',
  'f02',
  'm01',
  'm03',
  'e01',
  'e04',
  'e02',
];

export function cardsByFamily(family: CardFamily): CardDef[] {
  return ALL_CARD_IDS.map((id) => CARD_DEFS[id]).filter((c) => c.family === family);
}

/** Stack total for base V at copy count 1..3 */
export function stackTotal(base: number, stacks: number): number {
  if (stacks <= 0) return 0;
  const mults = [1.0, 1.6, 1.95];
  return base * mults[Math.min(stacks, 3) - 1]!;
}

/** Incremental value gained by going from stacks-1 to stacks */
export function stackIncrement(base: number, stacks: number): number {
  if (stacks <= 0) return 0;
  if (stacks === 1) return base;
  return stackTotal(base, stacks) - stackTotal(base, stacks - 1);
}
