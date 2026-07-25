import { describe, expect, it } from 'vitest';
import { GameRun } from '../src/systems/GameRun';
import { TelemetrySystem } from '../src/systems/Telemetry';
import { EnergySystem } from '../src/systems/EnergySystem';
import { ENEMY_DEFS } from '../src/data/enemies';
import { createEnemy } from '../src/entities/Enemy';
import { buildMods } from '../src/systems/UpgradeSystem';

describe('economy and pause', () => {
  it('Scavenger grants one energy on each eighth kill', () => {
    const run = new GameRun({
      zoneId: 'quiet-grid',
      seed: 1,
      telemetry: new TelemetrySystem(null),
    });
    run.cards.apply('e01');
    run.mods = buildMods(run.cards);
    const before = run.energy.current;
    for (let i = 0; i < 8; i++) {
      const e = createEnemy('drone', 0, 0);
      run.enemies.push(e);
      run.hurtEnemy(e, 999);
    }
    expect(run.energy.current).toBe(before + 1);
  });

  it('Efficient grants each fourth placement free', () => {
    const run = new GameRun({
      zoneId: 'quiet-grid',
      seed: 2,
      telemetry: new TelemetrySystem(null),
    });
    run.cards.apply('e02');
    run.mods = buildMods(run.cards);
    run.energy.grant(10);
    run.placement.setSelected('spike');
    const spentBefore = run.energy.spent;
    run.tryPlace(5, 5);
    run.tryPlace(5, 6);
    run.tryPlace(5, 7);
    const after3 = run.energy.spent;
    expect(after3 - spentBefore).toBe(3);
    run.tryPlace(5, 8);
    expect(run.energy.spent).toBe(after3);
  });

  it('Pause freezes all timers and regen', () => {
    const energy = new EnergySystem(6, 0);
    energy.setWaveActive(true);
    energy.update(8);
    expect(energy.current).toBe(1);
    energy.setPaused(true);
    const cur = energy.current;
    const timer = energy.regenTimer;
    energy.update(100);
    expect(energy.current).toBe(cur);
    expect(energy.regenTimer).toBe(timer);

    const run = new GameRun({
      zoneId: 'quiet-grid',
      seed: 3,
      telemetry: new TelemetrySystem(null),
    });
    run.update(5.1);
    run.setPaused(true);
    const wt = run.waveTimer;
    const rt = run.runTimeSec;
    run.update(2);
    expect(run.waveTimer).toBe(wt);
    expect(run.runTimeSec).toBe(rt);
  });

  it('Splitter spawns exactly two mini-splitters', () => {
    const run = new GameRun({
      zoneId: 'quiet-grid',
      seed: 4,
      telemetry: new TelemetrySystem(null),
    });
    const splitter = createEnemy('splitter', 8, 8);
    run.enemies.push(splitter);
    run.hurtEnemy(splitter, 999);
    const minis = run.enemies.filter((e) => e.alive && e.type === 'mini-splitter');
    expect(minis).toHaveLength(ENEMY_DEFS.splitter.splitCount!);
    expect(minis).toHaveLength(2);
  });
});
