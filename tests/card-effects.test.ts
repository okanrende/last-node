import { describe, expect, it } from 'vitest';
import { GameRun } from '../src/systems/GameRun';
import { TelemetrySystem } from '../src/systems/Telemetry';
import { createEnemy } from '../src/entities/Enemy';
import { nodeDamage, nodeFireRate, buildMods } from '../src/systems/UpgradeSystem';
import { TUNING_HYPOTHESIS } from '../src/data/tuning';

function runWith(...cards: Parameters<GameRun['forceApplyCard']>[0][]) {
  const run = new GameRun({
    zoneId: 'quiet-grid',
    seed: 42,
    telemetry: new TelemetrySystem(null),
  });
  for (const id of cards) run.forceApplyCard(id);
  run.beginWave(1);
  return run;
}

describe('once-per-wave and economy card effects', () => {
  it('Overcharge activates once per wave, boosts damage, spends energy every 4 shots', () => {
    const run = runWith('d04');
    expect(run.overchargeActive).toBe(true);
    expect(run.overchargeTimer).toBeGreaterThan(0);
    const boosted = nodeDamage(run.mods, true);
    const base = nodeDamage(run.mods, false);
    expect(boosted).toBeGreaterThan(base);

    run.update(5.1); // enter wave
    run.beginWave(1);
    run.update(5.1);
    run.energy.current = 5;
    run.energy.spent = 0;
    run.overchargeActive = true;
    run.overchargeTimer = 8;
    run.overchargeShots = 0;
    // Spawn durable target and fire
    const target = createEnemy('heavy', run.node.x + 2, run.node.y);
    target.hp = 500;
    run.enemies.push(target);
    for (let i = 0; i < 400 && run.overchargeShots < 4; i++) {
      run.node.fireCooldown = 0;
      run.update(0.05);
    }
    expect(run.overchargeShots).toBeGreaterThanOrEqual(4);
    expect(run.energy.spent).toBeGreaterThanOrEqual(1);

    // Second wave: overcharge refreshes
    run.beginWave(2);
    expect(run.overchargeActive).toBe(true);
  });

  it('Echo doubles the first damage instance each wave', () => {
    const run = runWith('w01');
    const e = createEnemy('drone', 5, 5);
    e.hp = 100;
    run.enemies.push(e);
    run.hurtEnemy(e, 10);
    expect(e.hp).toBeCloseTo(80); // 10*2
    expect(run.echoUsed).toBe(true);
    run.hurtEnemy(e, 10);
    expect(e.hp).toBeCloseTo(70); // no double
    run.beginWave(2);
    expect(run.echoUsed).toBe(false);
  });

  it('Mirror Image spawns a decoy once per wave', () => {
    const run = runWith('w02');
    expect(run.decoyUsed).toBe(true);
    expect(run.decoyUid).not.toBeNull();
    const decoy = run.enemies.find((e) => e.uid === run.decoyUid);
    expect(decoy?.isDecoy).toBe(true);
    run.update(5.1); // enter wave so decoy timer ticks
    run.update(6.5);
    expect(run.decoyUid).toBeNull();
  });

  it('Time Skip freezes spawn scheduling for 2 seconds', () => {
    const run = runWith('w03');
    run.spawnQueue = ['drone', 'drone', 'drone'];
    run.update(5.1);
    const q = run.spawnQueue.length;
    run.update(1.5); // still frozen
    expect(run.spawnQueue.length).toBe(q);
    run.update(1.0); // freeze ends, spawns resume
    expect(run.spawnFreezeTimer).toBeLessThanOrEqual(0);
  });

  it('Black Hole pulls enemies when next hazard is placed', () => {
    const run = runWith('w04');
    expect(run.blackHoleArmed).toBe(true);
    const e = createEnemy('drone', 20, 16);
    run.enemies.push(e);
    run.energy.grant(5);
    run.placement.setSelected('hazard');
    const before = { x: e.x, y: e.y };
    expect(run.tryPlace(18, 16)).toBe(true);
    expect(run.blackHoleUsed).toBe(true);
    expect(Math.hypot(e.x - 18, e.y - 16)).toBeLessThan(
      Math.hypot(before.x - 18, before.y - 16),
    );
  });

  it('Phase Shift lets pathfinding ignore walls briefly and boosts damage', () => {
    const run = runWith('w06');
    expect(run.phaseShiftTimer).toBeGreaterThan(0);
    expect(run.mods.damagePct).toBeGreaterThan(0);
    run.grid.setTile(10, 16, 'wall');
    run.enemies.push(createEnemy('drone', 0, 16));
    run.repathAll();
    const path = run.enemies[0]!.path;
    expect(path.some((p) => p.x === 10 && p.y === 16)).toBe(true);
  });

  it('Haste boosts fire rate for 6 seconds after wave start', () => {
    const run = runWith('m05');
    expect(run.hasteActive).toBe(true);
    const hasted = nodeFireRate(run.mods, true);
    const normal = nodeFireRate(run.mods, false);
    expect(hasted).toBeGreaterThan(normal);
    run.update(5.1);
    run.update(6.1);
    expect(run.hasteActive).toBe(false);
  });

  it('Emergency Repair heals 10 HP at wave start', () => {
    const run = runWith('f06');
    run.node.hp = 50;
    run.beginWave(2);
    expect(run.node.hp).toBe(60);
    run.node.hp = run.node.maxHp;
    run.beginWave(3);
    expect(run.node.hp).toBe(run.node.maxHp);
  });

  it('Scavenger grants energy on every 8th kill only', () => {
    const run = runWith('e01');
    run.update(5.1);
    const before = run.energy.current;
    for (let i = 0; i < 7; i++) {
      const e = createEnemy('drone', 1, 1);
      run.enemies.push(e);
      run.hurtEnemy(e, 999);
    }
    expect(run.energy.current).toBe(before);
    const e = createEnemy('drone', 1, 1);
    run.enemies.push(e);
    run.hurtEnemy(e, 999);
    expect(run.energy.current).toBe(before + 1);
  });

  it('Efficient makes every 4th placement free', () => {
    const run = runWith('e02');
    run.energy.grant(10);
    run.placement.setSelected('spike');
    const spent0 = run.energy.spent;
    expect(run.tryPlace(4, 4)).toBe(true);
    expect(run.tryPlace(4, 5)).toBe(true);
    expect(run.tryPlace(4, 6)).toBe(true);
    expect(run.energy.spent - spent0).toBe(3);
    const spent1 = run.energy.spent;
    expect(run.tryPlace(4, 7)).toBe(true);
    expect(run.energy.spent).toBe(spent1);
  });

  it('buildMods reflects stacked effects', () => {
    const run = runWith('d01', 'd01');
    const mods = buildMods(run.cards);
    expect(mods.damagePct).toBeCloseTo(0.12 * 1.6);
    expect(TUNING_HYPOTHESIS.stackMultipliers[1]).toBe(1.6);
  });
});
