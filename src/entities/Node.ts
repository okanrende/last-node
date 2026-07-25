import { TUNING_HYPOTHESIS } from '../data/tuning';

export interface NodeEntity {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  fireCooldown: number;
  /** Fixed forever — never moves */
  readonly fixed: true;
}

export function createNode(): NodeEntity {
  return {
    x: TUNING_HYPOTHESIS.nodeX,
    y: TUNING_HYPOTHESIS.nodeY,
    hp: TUNING_HYPOTHESIS.nodeMaxHp,
    maxHp: TUNING_HYPOTHESIS.nodeMaxHp,
    fireCooldown: 0,
    fixed: true,
  };
}

export function damageNode(node: NodeEntity, amount: number, damageTakenPct: number): number {
  const mitigated = Math.max(0, amount * (1 + damageTakenPct));
  const dealt = Math.min(node.hp, mitigated);
  node.hp -= dealt;
  if (node.hp < 0) node.hp = 0;
  return dealt;
}

export function healNode(node: NodeEntity, amount: number): number {
  const before = node.hp;
  node.hp = Math.min(node.maxHp, node.hp + amount);
  return node.hp - before;
}
