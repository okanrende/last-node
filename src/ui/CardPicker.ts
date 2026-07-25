import type { CardDef } from '../data/cards';
import { stackIncrement, stackTotal } from '../data/cards';

export interface CardPickerViewModel {
  id: string;
  name: string;
  family: string;
  summary: string;
  tradeoff: string;
  copies: number;
  nextTotal: number;
  nextDelta: number;
}

export function cardPickerViewModel(card: CardDef, copies: number): CardPickerViewModel {
  const nextStacks = Math.min(copies + 1, 3);
  const base = card.effects[0]?.value ?? 0;
  return {
    id: card.id,
    name: card.name,
    family: card.family,
    summary: card.summary,
    tradeoff: card.tradeoff ?? (card.highRisk ? 'HIGH RISK' : ''),
    copies,
    nextTotal: stackTotal(base, nextStacks),
    nextDelta: stackIncrement(base, nextStacks),
  };
}
