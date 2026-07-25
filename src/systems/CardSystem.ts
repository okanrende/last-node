import {
  ALL_CARD_IDS,
  CARD_DEFS,
  TUTORIAL_SAFE_CARD_IDS,
  type CardDef,
  type CardFamily,
  type CardId,
  stackTotal,
} from '../data/cards';
import { TUNING_HYPOTHESIS } from '../data/tuning';
import type { Rng } from '../core/Rng';

export interface CardOffer {
  cards: CardDef[];
  rerollUsed: boolean;
  previousIds: CardId[];
}

export class CardSystem {
  stacks: Record<CardId, number>;
  chosen: CardId[];

  constructor() {
    this.stacks = {} as Record<CardId, number>;
    for (const id of ALL_CARD_IDS) this.stacks[id] = 0;
    this.chosen = [];
  }

  getStacks(id: CardId): number {
    return this.stacks[id] ?? 0;
  }

  isAtCap(id: CardId): boolean {
    return this.getStacks(id) >= TUNING_HYPOTHESIS.stackCap;
  }

  eligibleIds(wave: number, exclude: CardId[] = []): CardId[] {
    const pool: CardId[] = wave <= 3 ? [...TUTORIAL_SAFE_CARD_IDS] : [...ALL_CARD_IDS];
    return pool.filter((id) => !this.isAtCap(id) && !exclude.includes(id));
  }

  /**
   * Offer exactly 3 unique cards. Optional forceFamilies for boss rewards.
   */
  offer(
    rng: Rng,
    wave: number,
    opts?: {
      exclude?: CardId[];
      forceFamilyOneOf?: CardFamily[];
      prioritizeUnowned?: boolean;
      luckyDropBonus?: number;
    },
  ): CardOffer {
    const exclude = opts?.exclude ?? [];
    let pool = this.eligibleIds(wave, exclude);
    if (pool.length < 3) {
      pool = this.eligibleIds(wave, []);
    }

    const picked: CardId[] = [];

    if (opts?.forceFamilyOneOf?.length) {
      const forced = pool.filter((id) => opts.forceFamilyOneOf!.includes(CARD_DEFS[id].family));
      if (forced.length > 0) {
        let candidates = forced;
        if (opts.prioritizeUnowned && rng.next() < 0.3 + (opts.luckyDropBonus ?? 0)) {
          const unowned = forced.filter((id) => this.getStacks(id) === 0);
          if (unowned.length) candidates = unowned;
        }
        picked.push(rng.pick(candidates));
      }
    }

    while (picked.length < 3) {
      const remaining = pool.filter((id) => !picked.includes(id));
      if (remaining.length === 0) break;
      picked.push(rng.pick(remaining));
    }

    // Ensure unique and pad if somehow short
    while (picked.length < 3) {
      const any = ALL_CARD_IDS.filter((id) => !picked.includes(id) && !this.isAtCap(id));
      if (!any.length) break;
      picked.push(rng.pick(any));
    }

    return {
      cards: picked.slice(0, 3).map((id) => CARD_DEFS[id]),
      rerollUsed: false,
      previousIds: [],
    };
  }

  reroll(rng: Rng, wave: number, current: CardOffer, canExcludePrior: boolean): CardOffer {
    const exclude = canExcludePrior ? current.cards.map((c) => c.id) : [];
    const next = this.offer(rng, wave, { exclude });
    next.rerollUsed = true;
    next.previousIds = current.cards.map((c) => c.id);
    return next;
  }

  apply(id: CardId): number {
    if (this.isAtCap(id)) return this.getStacks(id);
    this.stacks[id] = this.getStacks(id) + 1;
    this.chosen.push(id);
    return this.stacks[id];
  }

  /** Total stacked value for an effect key across all cards */
  totalEffect(key: string): number {
    let sum = 0;
    for (const id of ALL_CARD_IDS) {
      const stacks = this.getStacks(id);
      if (stacks <= 0) continue;
      const def = CARD_DEFS[id];
      for (const eff of def.effects) {
        if (eff.key === key) {
          sum += stackTotal(eff.value, stacks);
        }
      }
    }
    return sum;
  }

  nextStackPreview(id: CardId): { current: number; next: number; totals: number[] } {
    const current = this.getStacks(id);
    const next = Math.min(current + 1, TUNING_HYPOTHESIS.stackCap);
    const base = CARD_DEFS[id].effects[0]?.value ?? 0;
    return {
      current,
      next,
      totals: [1, 2, 3].map((s) => stackTotal(base, s)),
    };
  }

  serialize(): { stacks: Record<string, number>; chosen: string[] } {
    return { stacks: { ...this.stacks }, chosen: [...this.chosen] };
  }

  hydrate(data: { stacks: Record<string, number>; chosen: string[] }): void {
    for (const id of ALL_CARD_IDS) {
      this.stacks[id] = data.stacks[id] ?? 0;
    }
    this.chosen = data.chosen as CardId[];
  }
}

export function familyCounts(): Record<CardFamily, number> {
  const counts: Record<CardFamily, number> = {
    Damage: 0,
    Defence: 0,
    Mobility: 0,
    Economy: 0,
    Weird: 0,
  };
  for (const id of ALL_CARD_IDS) {
    counts[CARD_DEFS[id].family]++;
  }
  return counts;
}
