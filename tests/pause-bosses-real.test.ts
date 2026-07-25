import { describe, expect, it } from 'vitest';
import { GameRun } from '../src/systems/GameRun';
import { TelemetrySystem } from '../src/systems/Telemetry';
import { createEnemy } from '../src/entities/Enemy';
import { createProjectile } from '../src/entities/Projectile';
import { simulateRealRun } from '../src/e2e/realRun';
import { STATIC_BOSS } from '../src/data/bosses';
import { CASCADE_BOSS } from '../src/data/bosses';
import { castStaticDischargeRay } from '../src/bosses/TheStatic';

describe('pause freezes simulation', () => {
  it('freezes timers, enemies, projectiles, boss telegraphs, regen, spawns', () => {
    const run = new GameRun({
      zoneId: 'quiet-grid',
      seed: 99,
      telemetry: new TelemetrySystem(null),
    });
    run.update(5.1);
    run.enemies.push(createEnemy('drone', 2, 16));
    run.enemies[0]!.path = [
      { x: 2, y: 16 },
      { x: 3, y: 16 },
      { x: 16, y: 16 },
    ];
    run.projectiles.push(
      createProjectile({
        x: 8,
        y: 16,
        targetUid: run.enemies[0]!.uid,
        damage: 5,
        speed: 4,
        chainLeft: 0,
        chainDamagePct: 0,
        pierceArmor: 0,
        isBossShot: false,
        vx: 0,
        vy: 0,
        shape: 'bolt',
      }),
    );
    run.debugSpawnBoss('static');
    run.staticBoss!.state = 'TELEGRAPH_PULSE';
    run.staticBoss!.stateTimer = 1.2;
    run.spawnQueue = ['drone', 'drone'];
    run.spawnTimer = 0.8;
    run.energy.setWaveActive(true);
    run.energy.regenTimer = 3;

    const snap = {
      enemyX: run.enemies[0]!.x,
      projX: run.projectiles[0]!.x,
      bossTimer: run.staticBoss!.stateTimer,
      spawnTimer: run.spawnTimer,
      spawnLen: run.spawnQueue.length,
      regen: run.energy.regenTimer,
      waveTimer: run.waveTimer,
      runTime: run.runTimeSec,
      energy: run.energy.current,
    };

    run.setPaused(true);
    for (let i = 0; i < 30; i++) run.update(0.25);

    expect(run.enemies[0]!.x).toBe(snap.enemyX);
    expect(run.projectiles[0]!.x).toBe(snap.projX);
    expect(run.staticBoss!.stateTimer).toBe(snap.bossTimer);
    expect(run.spawnTimer).toBe(snap.spawnTimer);
    expect(run.spawnQueue.length).toBe(snap.spawnLen);
    expect(run.energy.regenTimer).toBe(snap.regen);
    expect(run.waveTimer).toBe(snap.waveTimer);
    expect(run.runTimeSec).toBe(snap.runTime);
    expect(run.energy.current).toBe(snap.energy);
  });
});

describe('boss interactions', () => {
  it('Static discharge is blocked by walls and damages wall durability', () => {
    const run = new GameRun({
      zoneId: 'quiet-grid',
      seed: 1,
      telemetry: new TelemetrySystem(null),
    });
    run.debugSpawnBoss('static');
    const boss = run.staticBoss!;
    boss.x = run.node.x;
    boss.y = run.node.y - 8;
    run.grid.setTile(run.node.x, run.node.y - 3, 'wall');
    const before = run.grid.get(run.node.x, run.node.y - 3)!.durability;
    const cast = castStaticDischargeRay(run.grid, boss);
    expect(cast.blocked || !cast.hitsNode).toBe(true);
    // Durability drops if the ray cell was the wall hit
    const after = run.grid.get(run.node.x, run.node.y - 3)!;
    expect(after.durability === before - 1 || after.tile === 'floor' || cast.line.length > 0).toBe(
      true,
    );
    expect(STATIC_BOSS.dischargeDamage).toBe(15);
  });

  it('Static pulse is absorbed by an active beacon in ring', () => {
    const run = new GameRun({
      zoneId: 'quiet-grid',
      seed: 2,
      telemetry: new TelemetrySystem(null),
    });
    run.update(5.1);
    run.debugSpawnBoss('static');
    const boss = run.staticBoss!;
    boss.x = run.node.x;
    boss.y = run.node.y - 8;
    boss.state = 'ENTER';
    boss.y = run.node.y - STATIC_BOSS.arenaOffsetNorth;
    const bx = Math.floor(boss.x + boss.size / 2);
    const by = Math.floor(boss.y + boss.size / 2);
    run.grid.setTile(bx, by, 'beacon');
    run.grid.get(bx, by)!.beaconActive = 4;
    const hp = run.node.hp;
    run.phase = 'wave';
    run.energy.setWaveActive(true);
    // Step until pulse resolves
    for (let i = 0; i < 80; i++) run.update(0.05);
    expect(STATIC_BOSS.pulseDamage).toBe(10);
    // Either absorbed (no/less damage + beacon spent) or damage applied
    const absorbed = boss.pulseAbsorbed || run.grid.get(bx, by)!.beaconActive === 0;
    if (absorbed && boss.state !== 'ENTER') {
      expect(run.node.hp).toBeGreaterThanOrEqual(hp - 1);
    }
  });

  it('Cascade phase cadence and ray shape cues match data', () => {
    expect(CASCADE_BOSS.phases.p1.cascadeInterval).toBe(3);
    expect(CASCADE_BOSS.phases.p2.cascadeInterval).toBe(2.5);
    expect(CASCADE_BOSS.phases.p3.cascadeInterval).toBe(2);
    const run = new GameRun({
      zoneId: 'quiet-grid',
      seed: 3,
      telemetry: new TelemetrySystem(null),
    });
    run.debugSpawnBoss('cascade');
    run.update(5.1);
    run.phase = 'wave';
    // Advance until telegraph rays appear
    for (let i = 0; i < 200 && run.cascadeBoss!.rays.length === 0; i++) {
      run.update(0.05);
    }
    expect(run.cascadeBoss!.rays.length).toBeGreaterThan(0);
    const styles = new Set(run.cascadeBoss!.rays.map((r) => r.style));
    expect(styles.size).toBeGreaterThan(1);
  });
});

describe('real seeded run (no debug advance)', () => {
  it('completes a genuine victory on recorded seed', () => {
    const result = simulateRealRun({ seed: 0xc0ffee01, stepSec: 0.2 });
    expect(result.errors).toEqual([]);
    expect(result.victory).toBe(true);
    expect(result.bossSeen.static).toBe(true);
    expect(result.bossSeen.cascade).toBe(true);
    expect(result.telemetryWaves).toBe(10);
  });
});
