import { describe, expect, it } from 'vitest';
import {
  createStaticBoss,
  damageStatic,
  updateStaticPhase,
  STATIC_BOSS,
} from '../src/bosses/TheStatic';
import {
  createCascadeBoss,
  damageCascade,
  updateCascadePhase,
  cascadeIntervalForPhase,
  buildCascadeRays,
  CASCADE_BOSS,
} from '../src/bosses/TheCascade';

describe('bosses', () => {
  it('Static phases transition at 66% and 33% HP', () => {
    const boss = createStaticBoss(16, 16, 32);
    expect(boss.phase).toBe(1);
    damageStatic(boss, STATIC_BOSS.hp * (1 - STATIC_BOSS.phase2HpPct) + 1);
    updateStaticPhase(boss);
    expect(boss.phase).toBe(2);
    boss.hp = STATIC_BOSS.hp * STATIC_BOSS.phase3HpPct - 1;
    updateStaticPhase(boss);
    expect(boss.phase).toBe(3);
  });

  it('Static telegraph durations and damage match the data', () => {
    expect(STATIC_BOSS.states.telegraphPulse).toBe(1.5);
    expect(STATIC_BOSS.states.pulse).toBe(0.5);
    expect(STATIC_BOSS.states.telegraphDischarge).toBe(0.8);
    expect(STATIC_BOSS.states.discharge).toBe(0.6);
    expect(STATIC_BOSS.pulseDamage).toBe(10);
    expect(STATIC_BOSS.dischargeDamage).toBe(15);
    expect(STATIC_BOSS.contactDamage).toBe(25);
  });

  it('Cascade phases transition at 66% and 33% HP', () => {
    const boss = createCascadeBoss(16, 16);
    expect(boss.phase).toBe(1);
    damageCascade(boss, CASCADE_BOSS.hp * (1 - CASCADE_BOSS.phase2HpPct) + 1);
    updateCascadePhase(boss);
    expect(boss.phase).toBe(2);
    boss.hp = CASCADE_BOSS.hp * CASCADE_BOSS.phase3HpPct - 1;
    updateCascadePhase(boss);
    expect(boss.phase).toBe(3);
  });

  it('Cascade attack cadence is 3, 2.5, and 2 seconds by phase', () => {
    expect(cascadeIntervalForPhase(1)).toBe(3);
    expect(cascadeIntervalForPhase(2)).toBe(2.5);
    expect(cascadeIntervalForPhase(3)).toBe(2);
  });

  it('Boss ray visuals provide non-color shape cues', () => {
    const rays = buildCascadeRays(4, { x: 16, y: 16 }, { x: 23, y: 16 });
    const styles = new Set(rays.map((r) => r.style));
    expect(styles.has('dashed')).toBe(true);
    expect(styles.has('chevron')).toBe(true);
    expect(styles.has('solid')).toBe(true);
  });
});
