import { describe, expect, it } from 'vitest';
import { stackTotal, ALL_CARD_IDS, CARD_DEFS, TUTORIAL_SAFE_CARD_IDS } from '../src/data/cards';
import { familyCounts } from '../src/systems/CardSystem';
import { TUNING_HYPOTHESIS } from '../src/data/tuning';
import { EnergySystem } from '../src/systems/EnergySystem';
import { ZONE_DEFS } from '../src/data/zones';
import { rerollCost, buildMods } from '../src/systems/UpgradeSystem';
import { CardSystem } from '../src/systems/CardSystem';

describe('balance / stacks', () => {
  it('stack totals are 1.0V, 1.6V, and 1.95V', () => {
    const V = 10;
    expect(stackTotal(V, 1)).toBeCloseTo(1.0 * V);
    expect(stackTotal(V, 2)).toBeCloseTo(1.6 * V);
    expect(stackTotal(V, 3)).toBeCloseTo(1.95 * V);
  });

  it('exactly 30 cards, six per family', () => {
    expect(ALL_CARD_IDS).toHaveLength(30);
    const counts = familyCounts();
    expect(counts.Damage).toBe(6);
    expect(counts.Defence).toBe(6);
    expect(counts.Mobility).toBe(6);
    expect(counts.Economy).toBe(6);
    expect(counts.Weird).toBe(6);
  });

  it('tutorial-safe pool has nine cards and no Weird', () => {
    expect(TUTORIAL_SAFE_CARD_IDS).toHaveLength(9);
    for (const id of TUTORIAL_SAFE_CARD_IDS) {
      expect(CARD_DEFS[id].family).not.toBe('Weird');
    }
  });

  it('energy never exceeds cap', () => {
    const e = new EnergySystem(6, 3);
    e.grant(100);
    expect(e.current).toBe(6);
  });

  it('Black Node cap is five', () => {
    expect(ZONE_DEFS['black-node'].energyCap).toBe(5);
    expect(TUNING_HYPOTHESIS.blackNodeEnergyCap).toBe(5);
    const e = new EnergySystem(ZONE_DEFS['black-node'].energyCap, 3);
    e.grant(10);
    expect(e.current).toBe(5);
  });

  it('Recycle makes reroll cost one, never zero', () => {
    const cards = new CardSystem();
    cards.apply('e05');
    cards.apply('e05');
    cards.apply('e05');
    const mods = buildMods(cards);
    expect(rerollCost(mods)).toBe(1);
    expect(rerollCost(mods)).toBeGreaterThanOrEqual(1);
  });
});
