import { describe, expect, it } from 'vitest';
import { GameRun } from '../src/systems/GameRun';
import { TelemetrySystem } from '../src/systems/Telemetry';
import { runDefeatSmoke, runSmoke } from '../src/debug/smokeRun';
import { Grid } from '../src/core/Grid';

describe('run outcomes and telemetry', () => {
  it('Victory requires wave 10 boss death and add clear', () => {
    const run = new GameRun({
      zoneId: 'quiet-grid',
      seed: 55,
      telemetry: new TelemetrySystem(null),
    });
    // Fast-forward via debug
    for (let i = 0; i < 20; i++) {
      if (run.phase === 'victory' || run.phase === 'defeat') break;
      if (run.phase === 'prep') run.update(5.1);
      run.debugAdvanceWave();
      if (run.phase === 'card_pick' && run.offer) {
        run.pickCard(run.offer.cards[0]!.id);
      }
    }
    expect(run.phase).toBe('victory');
    expect(run.wave).toBeGreaterThanOrEqual(10);
  });

  it('Defeat occurs at zero node HP', () => {
    const result = runDefeatSmoke(0xbeef);
    expect(result.defeat).toBe(true);
    expect(result.victory).toBe(false);
  });

  it('Telemetry records one entry per completed wave', () => {
    const telemetry = new TelemetrySystem(null);
    const run = new GameRun({ zoneId: 'quiet-grid', seed: 12, telemetry });
    for (let i = 0; i < 3; i++) {
      run.update(5.1);
      run.debugAdvanceWave();
      if (run.phase === 'card_pick' && run.offer) run.pickCard(run.offer.cards[0]!.id);
    }
    expect(telemetry.current!.waves.length).toBe(3);
    expect(telemetry.current!.waves.map((w) => w.wave)).toEqual([1, 2, 3]);
  });

  it('deterministic smoke run completes without console errors', () => {
    const result = runSmoke(0x1a5720de);
    expect(result.errors).toEqual([]);
    expect(result.victory || result.defeat).toBe(true);
  });

  it('grid fit sanity for portrait viewport', () => {
    expect(Grid.fitsViewport()).toBe(true);
  });
});
