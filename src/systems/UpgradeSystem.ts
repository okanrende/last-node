import { CardSystem } from './CardSystem';
import { TUNING_HYPOTHESIS } from '../data/tuning';

/** Aggregated combat/field modifiers from card stacks */
export interface UpgradeMods {
  damagePct: number;
  fireRatePct: number;
  rangePct: number;
  chainTargets: number;
  chainDamagePct: number;
  armorIgnore: number;
  critChance: number;
  critMult: number;
  maxHpFlat: number;
  damageTakenPct: number;
  reflectDamage: number;
  slowExtraPct: number;
  bulwarkContactPct: number;
  waveStartHeal: number;
  enemySlowPct: number;
  beaconRadiusFlat: number;
  beaconRadiusPct: number;
  hasteFireRatePct: number;
  hasteDuration: number;
  redirectDurationPct: number;
  scavengerEvery: number;
  efficientEvery: number;
  luckyDropPct: number;
  waveStartEnergy: number;
  rerollCostDelta: number;
  echoFirstHit: number;
  decoyDuration: number;
  spawnFreezeSec: number;
  blackHoleRadius: number;
  resonanceDamagePct: number;
  phaseShiftDuration: number;
  overchargeDamagePct: number;
  overchargeDuration: number;
}

export function buildMods(cards: CardSystem): UpgradeMods {
  const g = (k: string) => cards.totalEffect(k);
  return {
    damagePct: g('damagePct'),
    fireRatePct: g('fireRatePct'),
    rangePct: g('rangePct'),
    chainTargets: Math.round(g('chainTargets')),
    chainDamagePct: g('chainDamagePct') || 0.5,
    armorIgnore: Math.round(g('armorIgnore')),
    critChance: g('critChance'),
    critMult: g('critMult') || 2,
    maxHpFlat: g('maxHpFlat'),
    damageTakenPct: g('damageTakenPct'),
    reflectDamage: g('reflectDamage'),
    slowExtraPct: g('slowExtraPct'),
    bulwarkContactPct: g('bulwarkContactPct'),
    waveStartHeal: g('waveStartHeal'),
    enemySlowPct: g('enemySlowPct'),
    beaconRadiusFlat: g('beaconRadiusFlat'),
    beaconRadiusPct: g('beaconRadiusPct'),
    hasteFireRatePct: g('hasteFireRatePct'),
    hasteDuration: g('hasteDuration'),
    redirectDurationPct: g('redirectDurationPct'),
    scavengerEvery: Math.round(g('scavengerEvery')) || 0,
    efficientEvery: Math.round(g('efficientEvery')) || 0,
    luckyDropPct: g('luckyDropPct'),
    waveStartEnergy: Math.round(g('waveStartEnergy')),
    rerollCostDelta: g('rerollCostDelta'),
    echoFirstHit: g('echoFirstHit'),
    decoyDuration: g('decoyDuration'),
    spawnFreezeSec: g('spawnFreezeSec'),
    blackHoleRadius: g('blackHoleRadius'),
    resonanceDamagePct: g('resonanceDamagePct'),
    phaseShiftDuration: g('phaseShiftDuration'),
    overchargeDamagePct: g('overchargeDamagePct'),
    overchargeDuration: g('overchargeDuration'),
  };
}

export function nodeDamage(mods: UpgradeMods, overchargeActive: boolean): number {
  let dmg = TUNING_HYPOTHESIS.nodeBaseDamage * (1 + mods.damagePct);
  if (overchargeActive) dmg *= 1 + mods.overchargeDamagePct;
  return dmg;
}

export function nodeFireRate(mods: UpgradeMods, hasteActive: boolean): number {
  let rate = TUNING_HYPOTHESIS.nodeBaseFireRate * (1 + mods.fireRatePct);
  if (hasteActive) rate *= 1 + mods.hasteFireRatePct;
  return Math.max(0.2, rate);
}

export function nodeRange(mods: UpgradeMods): number {
  return TUNING_HYPOTHESIS.nodeBaseRange * (1 + mods.rangePct);
}

export function rerollCost(mods: UpgradeMods): number {
  const base = TUNING_HYPOTHESIS.rerollCost;
  return Math.max(1, base + mods.rerollCostDelta);
}

export function beaconRadius(mods: UpgradeMods): number {
  return (TUNING_HYPOTHESIS.beaconRadius + mods.beaconRadiusFlat) * (1 + mods.beaconRadiusPct);
}
