import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/Rng';
import { CardSystem } from '../src/systems/CardSystem';
import { flattenComposition, WAVE_DEFS } from '../src/data/waves';

describe('RNG and cards', () => {
  it('same seed produces same card offers and spawn order', () => {
    const runOnce = (seed: number) => {
      const rng = Rng.fromSeed(seed);
      const cards = new CardSystem();
      const offer1 = cards.offer(rng, 4).cards.map((c) => c.id);
      const offer2 = cards.offer(rng, 5).cards.map((c) => c.id);
      const spawns = rng.shuffle(flattenComposition(WAVE_DEFS[3]!.composition));
      return { offer1, offer2, spawns, state: rng.getState() };
    };
    expect(runOnce(12345)).toEqual(runOnce(12345));
    expect(runOnce(12345)).not.toEqual(runOnce(99999));
  });

  it('save/restore preserves RNG state', () => {
    const rng = Rng.fromSeed(42);
    rng.next();
    rng.next();
    const state = rng.getState();
    const a = rng.next();
    const restored = Rng.fromSeed(0);
    restored.setState(state);
    expect(restored.next()).toBe(a);
  });

  it('card offers contain unique IDs', () => {
    const rng = Rng.fromSeed(7);
    const cards = new CardSystem();
    for (let w = 1; w <= 10; w++) {
      const offer = cards.offer(rng, w);
      const ids = offer.cards.map((c) => c.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it('cards at stack cap are excluded', () => {
    const rng = Rng.fromSeed(11);
    const cards = new CardSystem();
    cards.apply('d01');
    cards.apply('d01');
    cards.apply('d01');
    expect(cards.isAtCap('d01')).toBe(true);
    for (let i = 0; i < 20; i++) {
      const offer = cards.offer(rng, 5);
      expect(offer.cards.map((c) => c.id)).not.toContain('d01');
    }
  });

  it('reroll excludes prior offer where enough alternatives exist', () => {
    const rng = Rng.fromSeed(99);
    const cards = new CardSystem();
    const first = cards.offer(rng, 6);
    const prior = first.cards.map((c) => c.id);
    const eligible = cards.eligibleIds(6, prior);
    expect(eligible.length).toBeGreaterThanOrEqual(3);
    const second = cards.reroll(rng, 6, first, true);
    const next = second.cards.map((c) => c.id);
    for (const id of prior) {
      expect(next).not.toContain(id);
    }
  });
});
