import { CASCADE_BOSS } from '../data/bosses';
import type { Point } from '../systems/Pathfinding';

export type CascadePhase = 1 | 2 | 3;

export interface CascadeRay {
  angle: number;
  /** Accessibility: dashed bar vs solid — shape cue independent of color */
  style: 'dashed' | 'chevron' | 'solid';
  telegraphing: boolean;
  firing: boolean;
}

export interface CascadeBossEntity {
  hp: number;
  maxHp: number;
  x: number;
  y: number;
  size: number;
  alive: boolean;
  phase: CascadePhase;
  cascadeTimer: number;
  telegraphTimer: number;
  firingTimer: number;
  rays: CascadeRay[];
  droneTimer: number;
  sapperTimer: number;
  denialTelegraphTimer: number;
  denialActiveTimer: number;
  denialActive: boolean;
  timeAlive: number;
  attackCount: number;
}

export function createCascadeBoss(nodeX: number, nodeY: number): CascadeBossEntity {
  return {
    hp: CASCADE_BOSS.hp,
    maxHp: CASCADE_BOSS.hp,
    x: nodeX + CASCADE_BOSS.anchorOffsetEast,
    y: nodeY - 1,
    size: CASCADE_BOSS.size,
    alive: true,
    phase: 1,
    cascadeTimer: 0,
    telegraphTimer: 0,
    firingTimer: 0,
    rays: [],
    droneTimer: 0,
    sapperTimer: 0,
    denialTelegraphTimer: 0,
    denialActiveTimer: 0,
    denialActive: false,
    timeAlive: 0,
    attackCount: 0,
  };
}

export function updateCascadePhase(boss: CascadeBossEntity): void {
  const pct = boss.hp / boss.maxHp;
  if (pct <= CASCADE_BOSS.phase3HpPct) boss.phase = 3;
  else if (pct <= CASCADE_BOSS.phase2HpPct) boss.phase = 2;
  else boss.phase = 1;
}

export function damageCascade(boss: CascadeBossEntity, amount: number): number {
  if (!boss.alive) return 0;
  boss.hp = Math.max(0, boss.hp - amount);
  updateCascadePhase(boss);
  if (boss.hp <= 0) boss.alive = false;
  return amount;
}

export function cascadePhaseConfig(phase: CascadePhase) {
  if (phase === 1) return CASCADE_BOSS.phases.p1;
  if (phase === 2) return CASCADE_BOSS.phases.p2;
  return CASCADE_BOSS.phases.p3;
}

export function cascadeIntervalForPhase(phase: CascadePhase): number {
  return cascadePhaseConfig(phase).cascadeInterval;
}

export function buildCascadeRays(count: number, towardNode: Point, from: Point): CascadeRay[] {
  const base = Math.atan2(towardNode.y - from.y, towardNode.x - from.x);
  const styles: Array<'dashed' | 'chevron' | 'solid'> = ['dashed', 'chevron', 'solid'];
  const rays: CascadeRay[] = [];
  const spread = Math.PI / 3;
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const angle = base - spread / 2 + spread * t;
    rays.push({
      angle,
      style: styles[i % styles.length]!,
      telegraphing: true,
      firing: false,
    });
  }
  return rays;
}

export { CASCADE_BOSS };
