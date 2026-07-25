import { Rng, generateRunSeed } from '../core/Rng';
import { Grid } from '../core/Grid';
import { EventBus } from '../core/EventBus';
import { EnergySystem } from './EnergySystem';
import { CardSystem, type CardOffer } from './CardSystem';
import {
  buildMods,
  beaconRadius,
  nodeDamage,
  nodeFireRate,
  nodeRange,
  rerollCost,
  type UpgradeMods,
} from './UpgradeSystem';
import { PlacementSystem } from './PlacementSystem';
import { TelemetrySystem } from './Telemetry';
import { findPath, edgeSpawnPoints, type Point } from './Pathfinding';
import { createNode, damageNode, healNode, type NodeEntity } from '../entities/Node';
import { createEnemy, resetEnemyIds, type EnemyEntity } from '../entities/Enemy';
import { createProjectile, resetProjectileIds, type Projectile } from '../entities/Projectile';
import { ENEMY_DEFS, type EnemyId } from '../data/enemies';
import { WAVE_DEFS, flattenComposition } from '../data/waves';
import { ZONE_DEFS, type ZoneId } from '../data/zones';
import { TUNING_HYPOTHESIS } from '../data/tuning';
import { CARD_DEFS, stackTotal, type CardId } from '../data/cards';
import {
  createStaticBoss,
  buildStaticMachine,
  castStaticDischargeRay,
  damageStatic,
  updateStaticPhase,
  STATIC_BOSS,
  type StaticBossEntity,
  type StaticState,
} from '../bosses/TheStatic';
import {
  createCascadeBoss,
  damageCascade,
  updateCascadePhase,
  cascadePhaseConfig,
  buildCascadeRays,
  CASCADE_BOSS,
  type CascadeBossEntity,
} from '../bosses/TheCascade';
import type { StateMachine } from '../core/StateMachine';
import { computeGrade, type Grade } from '../core/SaveSystem';

export type RunPhase = 'prep' | 'wave' | 'card_pick' | 'victory' | 'defeat' | 'paused';

export interface RunReport {
  zone: ZoneId;
  seed: number;
  victory: boolean;
  grade: Grade | null;
  durationSec: number;
  hpRemaining: number;
  energyGained: number;
  energySpent: number;
  cardsChosen: CardId[];
  rerolls: number;
  bossTtk: Record<string, number | null>;
}

export class GameRun {
  seed: number;
  rng: Rng;
  zoneId: ZoneId;
  grid: Grid;
  node: NodeEntity;
  energy: EnergySystem;
  cards: CardSystem;
  placement: PlacementSystem;
  telemetry: TelemetrySystem;
  bus: EventBus;

  enemies: EnemyEntity[] = [];
  projectiles: Projectile[] = [];
  phase: RunPhase = 'prep';
  wave = 1;
  prepTimer = 0;
  cardTimer = 0;
  waveTimer = 0;
  runTimeSec = 0;
  paused = false;

  spawnQueue: EnemyId[] = [];
  spawnTimer = 0;
  spawnInterval = 1.2;
  activeSpawnPoints: Point[] = [];

  offer: CardOffer | null = null;
  mods: UpgradeMods = buildMods(new CardSystem());

  kills = 0;
  scavengerKills = 0;
  placements = 0;
  rerollsTotal = 0;

  // Card once-per-wave flags
  overchargeActive = false;
  overchargeTimer = 0;
  overchargeShots = 0;
  overchargeUsed = false;
  hasteActive = false;
  hasteTimer = 0;
  echoUsed = false;
  decoyUsed = false;
  decoyTimer = 0;
  decoyUid: number | null = null;
  spawnFreezeTimer = 0;
  spawnFreezeUsed = false;
  blackHoleArmed = false;
  blackHoleUsed = false;
  phaseShiftTimer = 0;
  phaseShiftUsed = false;
  mirrorSpawned = false;

  staticBoss: StaticBossEntity | null = null;
  staticMachine: StateMachine<any, StaticState> | null = null;
  cascadeBoss: CascadeBossEntity | null = null;
  bossTtk: Record<string, number | null> = { static: null, cascade: null };

  speedMult = 1;
  consoleErrors: string[] = [];

  constructor(opts: {
    zoneId: ZoneId;
    seed?: number;
    telemetry?: TelemetrySystem;
    bus?: EventBus;
  }) {
    this.zoneId = opts.zoneId;
    this.seed = opts.seed ?? generateRunSeed();
    this.rng = Rng.fromSeed(this.seed);
    this.grid = new Grid();
    this.node = createNode();
    const zone = ZONE_DEFS[opts.zoneId];
    this.energy = new EnergySystem(zone.energyCap, TUNING_HYPOTHESIS.startEnergy);
    this.cards = new CardSystem();
    this.placement = new PlacementSystem();
    this.telemetry = opts.telemetry ?? new TelemetrySystem(null);
    this.bus = opts.bus ?? new EventBus();
    this.mods = buildMods(this.cards);
    this.telemetry.startRun(this.seed, this.zoneId);
    resetEnemyIds();
    resetProjectileIds();
    this.beginWave(1);
  }

  get cellSizeHint(): number {
    const gridH = TUNING_HYPOTHESIS.viewportHeight * TUNING_HYPOTHESIS.gridRatio;
    return Grid.cellSizeForViewport(Math.min(TUNING_HYPOTHESIS.viewportWidth, gridH));
  }

  beginWave(wave: number): void {
    this.wave = wave;
    this.phase = 'prep';
    this.prepTimer = TUNING_HYPOTHESIS.prepWindowSec;
    this.waveTimer = 0;
    this.enemies = this.enemies.filter((e) => e.isDecoy);
    this.projectiles = [];
    this.staticBoss = null;
    this.staticMachine = null;
    this.cascadeBoss = null;
    this.resetWaveFlags();
    this.rebuildSpawnQueue();
    this.energy.setWaveActive(false);

    // Wave start effects
    if (this.mods.waveStartHeal > 0) healNode(this.node, this.mods.waveStartHeal);
    if (this.mods.waveStartEnergy > 0) this.energy.grant(this.mods.waveStartEnergy);
    if (this.mods.hasteDuration > 0) {
      this.hasteActive = true;
      this.hasteTimer = this.mods.hasteDuration;
    }
    if (this.mods.overchargeDuration > 0 && !this.overchargeUsed) {
      this.overchargeActive = true;
      this.overchargeTimer = this.mods.overchargeDuration;
      this.overchargeUsed = true;
      this.overchargeShots = 0;
    }
    if (this.mods.spawnFreezeSec > 0 && !this.spawnFreezeUsed) {
      this.spawnFreezeTimer = this.mods.spawnFreezeSec;
      this.spawnFreezeUsed = true;
    }
    if (this.mods.phaseShiftDuration > 0 && !this.phaseShiftUsed) {
      this.phaseShiftTimer = this.mods.phaseShiftDuration;
      this.phaseShiftUsed = true;
    }
    if (this.mods.decoyDuration > 0 && !this.decoyUsed) {
      this.spawnDecoy();
      this.decoyUsed = true;
    }
    if (this.cards.getStacks('w04') > 0 && !this.blackHoleUsed) {
      this.blackHoleArmed = true;
    }

    this.telemetry.beginWave(wave, this.node.hp, this.energy.gained, this.energy.spent);
    this.bus.emit('wave-start', { wave });
  }

  private resetWaveFlags(): void {
    this.overchargeActive = false;
    this.overchargeTimer = 0;
    this.overchargeShots = 0;
    this.overchargeUsed = false;
    this.hasteActive = false;
    this.hasteTimer = 0;
    this.echoUsed = false;
    this.decoyUsed = false;
    this.decoyTimer = 0;
    this.decoyUid = null;
    this.spawnFreezeTimer = 0;
    this.spawnFreezeUsed = false;
    this.blackHoleArmed = false;
    this.blackHoleUsed = false;
    this.phaseShiftTimer = 0;
    this.phaseShiftUsed = false;
    this.mirrorSpawned = false;
  }

  private rebuildSpawnQueue(): void {
    const def = WAVE_DEFS[this.wave - 1]!;
    const zone = ZONE_DEFS[this.zoneId];
    this.spawnInterval = 1.2 * zone.spawnIntervalMult;
    const flat = flattenComposition(def.composition);
    this.spawnQueue = this.rng.shuffle(flat);
    this.spawnTimer = 0.3;
    this.activeSpawnPoints = this.pickSpawnPoints(Math.max(4, Math.min(8, flat.length || 4)));
  }

  private pickSpawnPoints(n: number): Point[] {
    const edges = edgeSpawnPoints(this.grid.size);
    const shuffled = this.rng.shuffle(edges);
    return shuffled.slice(0, n);
  }

  private phaseBeforePause: RunPhase | null = null;

  setPaused(p: boolean): void {
    this.paused = p;
    this.energy.setPaused(p);
    if (p) {
      if (this.phase !== 'card_pick' && this.phase !== 'victory' && this.phase !== 'defeat') {
        this.phaseBeforePause = this.phase;
        this.phase = 'paused';
      }
    } else if (this.phase === 'paused') {
      this.phase = this.phaseBeforePause ?? (this.prepTimer > 0 ? 'prep' : 'wave');
      this.phaseBeforePause = null;
    }
  }

  update(dtRaw: number): void {
    if (this.phase === 'victory' || this.phase === 'defeat') return;
    if (this.paused || this.phase === 'paused') return;

    const dt = dtRaw * this.speedMult;
    this.runTimeSec += dt;

    if (this.phase === 'card_pick') {
      this.cardTimer -= dt;
      if (this.cardTimer <= 0 && this.offer) {
        this.pickCard(this.offer.cards[0]!.id);
      }
      return;
    }

    if (this.phase === 'prep') {
      this.prepTimer -= dt;
      this.energy.update(0);
      // Allow placement during prep
      this.tickBeacons(dt);
      if (this.prepTimer <= 0) {
        this.phase = 'wave';
        this.energy.setWaveActive(true);
        this.startBossIfNeeded();
      }
      return;
    }

    // wave active
    this.waveTimer += dt;
    this.energy.update(dt);
    this.tickWaveFlags(dt);
    this.tickBeacons(dt);
    this.tickSpawns(dt);
    this.tickEnemies(dt);
    this.tickBosses(dt);
    this.tickNodeCombat(dt);
    this.tickProjectiles(dt);
    this.checkWaveEnd();
    if (this.node.hp <= 0) {
      this.phase = 'defeat';
      this.telemetry.finish('defeat', null, this.runTimeSec);
      this.bus.emit('defeat');
    }
  }

  private tickWaveFlags(dt: number): void {
    if (this.overchargeActive) {
      this.overchargeTimer -= dt;
      if (this.overchargeTimer <= 0) this.overchargeActive = false;
    }
    if (this.hasteActive) {
      this.hasteTimer -= dt;
      if (this.hasteTimer <= 0) this.hasteActive = false;
    }
    if (this.spawnFreezeTimer > 0) this.spawnFreezeTimer -= dt;
    if (this.phaseShiftTimer > 0) this.phaseShiftTimer -= dt;
    if (this.decoyTimer > 0) {
      this.decoyTimer -= dt;
      if (this.decoyTimer <= 0 && this.decoyUid != null) {
        this.enemies = this.enemies.filter((e) => e.uid !== this.decoyUid);
        this.decoyUid = null;
      }
    }
  }

  private tickBeacons(dt: number): void {
    const radius = beaconRadius(this.mods);
    const activeBeacons: { x: number; y: number }[] = [];
    for (let y = 0; y < this.grid.size; y++) {
      for (let x = 0; x < this.grid.size; x++) {
        const c = this.grid.get(x, y)!;
        if (c.beaconActive > 0) {
          c.beaconActive -= dt;
          if (c.beaconActive < 0) c.beaconActive = 0;
          if (c.beaconActive > 0) activeBeacons.push({ x, y });
        }
      }
    }

    // Resonance: overlapping beacons merge damage +50%
    const resonance = this.mods.resonanceDamagePct > 0;
    for (const b of activeBeacons) {
      let dps = TUNING_HYPOTHESIS.beaconDps;
      if (resonance) {
        const overlaps = activeBeacons.filter(
          (o) => o !== b && Math.hypot(o.x - b.x, o.y - b.y) < radius * 2,
        );
        if (overlaps.length > 0) dps *= 1 + this.mods.resonanceDamagePct;
      }
      this.damageInRadius(b.x, b.y, radius, dps * dt);
    }
  }

  private damageInRadius(cx: number, cy: number, r: number, dmg: number): void {
    for (const e of this.enemies) {
      if (!e.alive || e.isDecoy) continue;
      if (Math.hypot(e.x - cx, e.y - cy) <= r) this.hurtEnemy(e, dmg);
    }
    if (this.staticBoss?.alive) {
      const bx = this.staticBoss.x + this.staticBoss.size / 2;
      const by = this.staticBoss.y + this.staticBoss.size / 2;
      if (Math.hypot(bx - cx, by - cy) <= r) damageStatic(this.staticBoss, dmg);
    }
    if (this.cascadeBoss?.alive) {
      const bx = this.cascadeBoss.x + this.cascadeBoss.size / 2;
      const by = this.cascadeBoss.y + this.cascadeBoss.size / 2;
      if (Math.hypot(bx - cx, by - cy) <= r) damageCascade(this.cascadeBoss, dmg);
    }
  }

  private tickSpawns(dt: number): void {
    if (this.spawnFreezeTimer > 0) return;
    if (this.spawnQueue.length === 0) return;
    this.spawnTimer -= dt;
    if (this.spawnTimer > 0) return;
    this.spawnTimer = this.spawnInterval;
    const type = this.spawnQueue.shift()!;
    const spawn = this.rng.pick(this.activeSpawnPoints);
    this.spawnEnemyAt(type, spawn.x, spawn.y);
  }

  private spawnEnemyAt(type: EnemyId, x: number, y: number, isBossAdd = false): EnemyEntity {
    const e = createEnemy(type, x, y, { isBossAdd });
    e.path = findPath(this.grid, { x, y }, { x: this.node.x, y: this.node.y }) ?? [];
    e.pathIndex = 0;
    this.enemies.push(e);
    return e;
  }

  private spawnDecoy(): void {
    const e = createEnemy('drone', this.node.x, this.node.y - 2, { isDecoy: true });
    e.hp = 40;
    e.maxHp = 40;
    e.path = [];
    this.enemies.push(e);
    this.decoyUid = e.uid;
    this.decoyTimer = this.mods.decoyDuration;
  }

  repathAll(): void {
    const ignoreWalls = this.phaseShiftTimer > 0;
    for (const e of this.enemies) {
      if (!e.alive || e.isDecoy) continue;
      const path = findPath(
        this.grid,
        { x: Math.round(e.x), y: Math.round(e.y) },
        { x: this.node.x, y: this.node.y },
        { ignoreWalls },
      );
      e.path = path ?? [];
      e.pathIndex = 0;
      e.progress = 0;
    }
  }

  private tickEnemies(dt: number): void {
    for (const e of this.enemies) {
      if (!e.alive || e.isDecoy) continue;
      if (e.redirectCooldown > 0) e.redirectCooldown -= dt;

      const def = ENEMY_DEFS[e.type];
      let speed = def.speed;
      if (e.type !== 'sapper') speed *= 1 - this.mods.enemySlowPct;

      const cx = Math.round(e.x);
      const cy = Math.round(e.y);
      const cell = this.grid.get(cx, cy);
      if (cell) {
        if (cell.tile === 'slow' && !def.ignoresSlow) {
          speed *= TUNING_HYPOTHESIS.slowSpeedMult * (1 - this.mods.slowExtraPct);
        }
        if (cell.tile === 'booster') speed *= TUNING_HYPOTHESIS.boosterSpeedMult;
        if (cell.tile === 'hazard') this.hurtEnemy(e, TUNING_HYPOTHESIS.hazardDps * dt);
      }

      if (!e.path.length) {
        e.path = findPath(this.grid, { x: cx, y: cy }, { x: this.node.x, y: this.node.y }) ?? [];
        e.pathIndex = 0;
      }

      if (e.pathIndex >= e.path.length - 1) {
        this.enemyReachNode(e);
        continue;
      }

      const next = e.path[e.pathIndex + 1]!;
      const dist = Math.hypot(next.x - e.x, next.y - e.y) || 1;
      const step = (speed * dt) / dist;
      e.progress += step;
      if (e.progress >= 1) {
        e.x = next.x;
        e.y = next.y;
        e.progress = 0;
        e.pathIndex++;

        const landed = this.grid.get(next.x, next.y);
        if (landed?.tile === 'spike') {
          this.hurtEnemy(e, TUNING_HYPOTHESIS.spikeDamage);
        }
        if (
          landed?.tile === 'redirect' &&
          e.redirectCooldown <= 0 &&
          e.pathIndex < e.path.length - 1
        ) {
          // Force next turn 90 degrees if a path exists
          const cur = { x: e.x, y: e.y };
          const ahead = e.path[e.pathIndex + 1]!;
          const dx = ahead.x - cur.x;
          const dy = ahead.y - cur.y;
          const turned = { x: cur.x + dy, y: cur.y - dx };
          if (this.grid.isPassable(turned.x, turned.y)) {
            const alt = findPath(this.grid, turned, { x: this.node.x, y: this.node.y });
            if (alt) {
              e.path = [cur, turned, ...alt.slice(1)];
              e.pathIndex = 0;
              const baseCd = 1.5;
              e.redirectCooldown = baseCd * (1 + this.mods.redirectDurationPct);
            }
          }
        }
      } else {
        e.x = e.x + (next.x - e.x) * (step / Math.max(step, 1 - e.progress + step));
        // simpler lerp
        const t = e.progress;
        const prev = e.path[e.pathIndex] ?? { x: e.x, y: e.y };
        e.x = prev.x + (next.x - prev.x) * t;
        e.y = prev.y + (next.y - prev.y) * t;
      }
    }
    this.enemies = this.enemies.filter((e) => e.alive || e.isDecoy);
  }

  private enemyReachNode(e: EnemyEntity): void {
    if (!e.alive) return;
    let dmg = ENEMY_DEFS[e.type].contactDamage;
    const ortho =
      (Math.abs(Math.round(e.x) - this.node.x) === 1 && Math.round(e.y) === this.node.y) ||
      (Math.abs(Math.round(e.y) - this.node.y) === 1 && Math.round(e.x) === this.node.x);
    if (ortho && this.mods.bulwarkContactPct) {
      dmg *= 1 + this.mods.bulwarkContactPct;
    }
    damageNode(this.node, dmg, this.mods.damageTakenPct);
    if (this.mods.reflectDamage > 0) this.hurtEnemy(e, this.mods.reflectDamage);
    this.telemetry.recordLeak();
    e.alive = false;
    this.bus.emit('node-hit');
  }

  hurtEnemy(e: EnemyEntity, amount: number): void {
    if (!e.alive) return;
    let dmg = amount;
    if (!this.echoUsed && this.mods.echoFirstHit > 0) {
      dmg *= 2;
      this.echoUsed = true;
    }
    const armor = Math.max(0, e.armor - this.mods.armorIgnore);
    dmg = Math.max(0.5, dmg - armor);
    e.hp -= dmg;
    if (e.hp <= 0) this.killEnemy(e);
  }

  private killEnemy(e: EnemyEntity): void {
    if (!e.alive) return;
    e.alive = false;
    this.kills++;
    this.scavengerKills++;
    if (this.mods.scavengerEvery > 0 && this.scavengerKills % this.mods.scavengerEvery === 0) {
      this.energy.grant(1);
    }
    const def = ENEMY_DEFS[e.type];
    if (def.splitsOnDeath && def.splitInto && def.splitCount) {
      for (let i = 0; i < def.splitCount; i++) {
        const child = this.spawnEnemyAt(
          def.splitInto,
          Math.round(e.x) + (i === 0 ? 0 : 0),
          Math.round(e.y),
          e.isBossAdd,
        );
        child.x = e.x + (i === 0 ? -0.2 : 0.2);
        child.y = e.y;
      }
      this.repathAll();
    }
  }

  private tickNodeCombat(dt: number): void {
    this.node.fireCooldown -= dt;
    if (this.node.fireCooldown > 0) return;
    const range = nodeRange(this.mods);

    // Bosses are priority targets while in range so adds cannot soft-lock DPS.
    let bossTarget: 'static' | 'cascade' | null = null;
    if (this.staticBoss?.alive) {
      const d = Math.hypot(
        this.staticBoss.x + this.staticBoss.size / 2 - this.node.x,
        this.staticBoss.y + this.staticBoss.size / 2 - this.node.y,
      );
      if (d <= range) bossTarget = 'static';
    }
    if (!bossTarget && this.cascadeBoss?.alive) {
      const d = Math.hypot(
        this.cascadeBoss.x + this.cascadeBoss.size / 2 - this.node.x,
        this.cascadeBoss.y + this.cascadeBoss.size / 2 - this.node.y,
      );
      if (d <= range + 2) bossTarget = 'cascade';
    }

    let best: EnemyEntity | null = null;
    if (!bossTarget) {
      let bestD = Infinity;
      for (const e of this.enemies) {
        if (!e.alive || e.isDecoy) continue;
        const d = Math.hypot(e.x - this.node.x, e.y - this.node.y);
        if (d <= range && d < bestD) {
          bestD = d;
          best = e;
        }
      }
    }

    if (!best && !bossTarget) return;

    const rate = nodeFireRate(this.mods, this.hasteActive);
    this.node.fireCooldown = 1 / rate;
    let dmg = nodeDamage(this.mods, this.overchargeActive);
    if (this.mods.critChance > 0 && this.rng.next() < this.mods.critChance) {
      dmg *= this.mods.critMult;
    }

    if (this.overchargeActive) {
      this.overchargeShots++;
      if (this.overchargeShots % 4 === 0) {
        this.energy.trySpend(1);
      }
    }

    if (bossTarget === 'static' && this.staticBoss) {
      damageStatic(this.staticBoss, dmg);
      return;
    }
    if (bossTarget === 'cascade' && this.cascadeBoss) {
      damageCascade(this.cascadeBoss, dmg);
      return;
    }
    if (best) {
      this.projectiles.push(
        createProjectile({
          x: this.node.x,
          y: this.node.y,
          targetUid: best.uid,
          damage: dmg,
          speed: TUNING_HYPOTHESIS.projectileSpeed,
          chainLeft: this.mods.chainTargets,
          chainDamagePct: this.mods.chainDamagePct,
          pierceArmor: this.mods.armorIgnore,
          isBossShot: false,
          vx: 0,
          vy: 0,
          shape: 'bolt',
        }),
      );
    }
  }

  private tickProjectiles(dt: number): void {
    for (const p of this.projectiles) {
      if (!p.alive) continue;
      if (p.isBossShot) {
        p.x += p.vx * p.speed * dt;
        p.y += p.vy * p.speed * dt;
        const gx = Math.round(p.x);
        const gy = Math.round(p.y);
        if (!this.grid.inBounds(gx, gy)) {
          p.alive = false;
          continue;
        }
        const cell = this.grid.get(gx, gy);
        if (cell?.tile === 'wall') {
          this.grid.damageWall(gx, gy, 1);
          p.alive = false;
          continue;
        }
        if (
          this.grid.isNodeCell(gx, gy) ||
          Math.hypot(p.x - this.node.x, p.y - this.node.y) < 0.5
        ) {
          damageNode(this.node, p.damage, this.mods.damageTakenPct);
          this.bus.emit('node-hit');
          p.alive = false;
        }
        continue;
      }

      const target = this.enemies.find((e) => e.uid === p.targetUid && e.alive);
      if (!target) {
        p.alive = false;
        continue;
      }
      const dx = target.x - p.x;
      const dy = target.y - p.y;
      const dist = Math.hypot(dx, dy) || 1;
      const step = p.speed * dt;
      if (step >= dist) {
        this.hurtEnemy(target, p.damage);
        if (p.chainLeft > 0) {
          const others = this.enemies
            .filter((e) => e.alive && e.uid !== target.uid && !e.isDecoy)
            .sort(
              (a, b) =>
                Math.hypot(a.x - target.x, a.y - target.y) -
                Math.hypot(b.x - target.x, b.y - target.y),
            )
            .slice(0, p.chainLeft);
          for (const o of others) {
            this.hurtEnemy(o, p.damage * p.chainDamagePct);
          }
        }
        p.alive = false;
      } else {
        p.x += (dx / dist) * step;
        p.y += (dy / dist) * step;
      }
    }
    this.projectiles = this.projectiles.filter((p) => p.alive);
  }

  private startBossIfNeeded(): void {
    const def = WAVE_DEFS[this.wave - 1]!;
    if (def.boss === 'static') {
      this.staticBoss = createStaticBoss(this.node.x, this.node.y, this.grid.size);
      // Machine retained for architecture/tests; runtime uses tickStaticBoss.
      this.staticMachine = buildStaticMachine({
        boss: this.staticBoss,
        grid: this.grid,
        onPulse: () => undefined,
        onDischarge: () => undefined,
        hasActiveBeaconInRing: () => false,
        disableBeaconInRing: () => undefined,
        castDischargeRay: () => ({ blocked: true, line: [] }),
      });
      this.bus.emit('boss-arrival', { boss: 'static' });
    } else if (def.boss === 'cascade') {
      this.cascadeBoss = createCascadeBoss(this.node.x, this.node.y);
      this.bus.emit('boss-arrival', { boss: 'cascade' });
    }
  }

  private tickBosses(dt: number): void {
    if (this.staticBoss?.alive && this.staticMachine) {
      this.staticBoss.timeAlive += dt;
      updateStaticPhase(this.staticBoss);
      this.staticMachine.setContext({
        boss: this.staticBoss,
        grid: this.grid,
        onPulse: () => {},
        onDischarge: () => {},
        hasActiveBeaconInRing: () => false,
        disableBeaconInRing: () => {},
        castDischargeRay: () => ({ blocked: true, line: [] }),
      } as never);
      // Re-bind real callbacks each tick via machine ctx — rebuild is heavy; update state manually
      this.tickStaticBoss(dt);

      // Contact
      if (
        Math.abs(this.staticBoss.x + 1 - this.node.x) < 1.5 &&
        Math.abs(this.staticBoss.y + 1 - this.node.y) < 1.5
      ) {
        damageNode(this.node, STATIC_BOSS.contactDamage, this.mods.damageTakenPct);
        this.staticBoss.y = Math.max(0, this.staticBoss.y - STATIC_BOSS.retreatTiles);
        this.bus.emit('node-hit');
      }
      // Spike
      for (let dy = 0; dy < this.staticBoss.size; dy++) {
        for (let dx = 0; dx < this.staticBoss.size; dx++) {
          const x = Math.floor(this.staticBoss.x) + dx;
          const y = Math.floor(this.staticBoss.y) + dy;
          const key = `${x},${y}`;
          const cell = this.grid.get(x, y);
          if (cell?.tile === 'spike' && !this.staticBoss.spikedCells.has(key)) {
            this.staticBoss.spikedCells.add(key);
            damageStatic(this.staticBoss, STATIC_BOSS.spikeDamage);
          }
        }
      }
      // Phase 2 adds
      if (this.staticBoss.phase >= 2) {
        this.staticBoss.runnerSpawnTimer += dt;
        if (this.staticBoss.runnerSpawnTimer >= STATIC_BOSS.phase2RunnerInterval) {
          this.staticBoss.runnerSpawnTimer = 0;
          for (let i = 0; i < STATIC_BOSS.phase2RunnerCount; i++) {
            const sp = this.rng.pick(this.activeSpawnPoints);
            this.spawnEnemyAt('runner', sp.x, sp.y, true);
          }
        }
      }
      if (!this.staticBoss.alive && this.bossTtk.static == null) {
        this.bossTtk.static = this.staticBoss.timeAlive;
        this.telemetry.setBossTtk(this.staticBoss.timeAlive);
      }
    }

    if (this.cascadeBoss?.alive) {
      this.tickCascadeBoss(dt);
      if (!this.cascadeBoss.alive && this.bossTtk.cascade == null) {
        this.bossTtk.cascade = this.cascadeBoss.timeAlive;
        this.telemetry.setBossTtk(this.cascadeBoss.timeAlive);
      }
    }
  }

  private tickStaticBoss(dt: number): void {
    const boss = this.staticBoss!;
    const B = STATIC_BOSS;
    boss.stateTimer -= dt;

    const advance = () => {
      const order: StaticState[] = [
        'ENTER',
        'TELEGRAPH_PULSE',
        'PULSE',
        'COOLDOWN_A',
        'TELEGRAPH_DISCHARGE',
        'DISCHARGE',
        'COOLDOWN_B',
      ];
      // handled per-state below
      void order;
    };
    void advance;

    if (boss.state === 'ENTER') {
      const targetY = this.node.y - B.arenaOffsetNorth;
      boss.y += B.speed * dt;
      if (boss.y >= targetY) {
        boss.y = targetY;
        boss.state = 'TELEGRAPH_PULSE';
        boss.stateTimer = B.states.telegraphPulse;
        boss.telegraphPulseRadius = 0;
      }
      return;
    }

    if (boss.state === 'TELEGRAPH_PULSE') {
      const t = 1 - boss.stateTimer / B.states.telegraphPulse;
      boss.telegraphPulseRadius = B.pulseRadius * Math.max(0, Math.min(1, t));
      if (boss.stateTimer <= 0) {
        boss.state = 'PULSE';
        const mult = boss.phase === 3 ? B.phase3DurationMult : 1;
        boss.stateTimer = B.states.pulse * mult;
        const cx = boss.x + boss.size / 2;
        const cy = boss.y + boss.size / 2;
        let absorbed = false;
        for (let y = 0; y < this.grid.size; y++) {
          for (let x = 0; x < this.grid.size; x++) {
            const c = this.grid.get(x, y)!;
            if (
              c.tile === 'beacon' &&
              c.beaconActive > 0 &&
              Math.hypot(x - cx, y - cy) <= B.pulseRadius
            ) {
              absorbed = true;
              c.beaconActive = 0;
            }
          }
        }
        boss.pulseAbsorbed = absorbed;
        if (!absorbed) {
          damageNode(this.node, B.pulseDamage, this.mods.damageTakenPct);
          this.bus.emit('node-hit');
        }
      }
      return;
    }

    if (boss.state === 'PULSE') {
      if (boss.stateTimer <= 0) {
        boss.state = 'COOLDOWN_A';
        boss.stateTimer = B.states.cooldownA * (boss.phase === 3 ? B.phase3DurationMult : 1);
      }
      return;
    }
    if (boss.state === 'COOLDOWN_A') {
      if (boss.stateTimer <= 0) {
        boss.state = 'TELEGRAPH_DISCHARGE';
        boss.stateTimer = B.states.telegraphDischarge;
        const cast = castStaticDischargeRay(this.grid, boss);
        boss.dischargeLine = cast.line;
        boss.dischargeBlocked = cast.blocked || !cast.hitsNode;
      }
      return;
    }
    if (boss.state === 'TELEGRAPH_DISCHARGE') {
      if (boss.stateTimer <= 0) {
        boss.state = 'DISCHARGE';
        boss.stateTimer = B.states.discharge * (boss.phase === 3 ? B.phase3DurationMult : 1);
        if (!boss.dischargeBlocked) {
          damageNode(this.node, B.dischargeDamage, this.mods.damageTakenPct);
          this.bus.emit('node-hit');
        }
      }
      return;
    }
    if (boss.state === 'DISCHARGE') {
      if (boss.stateTimer <= 0) {
        boss.state = 'COOLDOWN_B';
        boss.stateTimer = B.states.cooldownB * (boss.phase === 3 ? B.phase3DurationMult : 1);
        boss.cyclesCompleted++;
      }
      return;
    }
    if (boss.state === 'COOLDOWN_B') {
      if (boss.stateTimer <= 0) {
        if (boss.phase === 1 && boss.cyclesCompleted % B.staggerEveryCycles === 0) {
          boss.state = 'STAGGERED';
          boss.stateTimer = B.states.staggered;
          boss.damageTakenMult = B.staggerDamageTakenMult;
        } else {
          boss.state = 'TELEGRAPH_PULSE';
          boss.stateTimer = B.states.telegraphPulse;
        }
      }
      return;
    }
    if (boss.state === 'STAGGERED') {
      if (boss.stateTimer <= 0) {
        boss.damageTakenMult = 1;
        boss.state = 'TELEGRAPH_PULSE';
        boss.stateTimer = B.states.telegraphPulse;
      }
    }
  }

  private tickCascadeBoss(dt: number): void {
    const boss = this.cascadeBoss!;
    boss.timeAlive += dt;
    updateCascadePhase(boss);
    const cfg = cascadePhaseConfig(boss.phase);

    // Denial field phase 3
    if (boss.phase === 3) {
      const p3 = CASCADE_BOSS.phases.p3;
      if (!boss.denialActive && boss.denialTelegraphTimer <= 0 && boss.denialActiveTimer <= 0) {
        boss.denialTelegraphTimer = p3.denialTelegraph;
      }
      if (boss.denialTelegraphTimer > 0) {
        boss.denialTelegraphTimer -= dt;
        if (boss.denialTelegraphTimer <= 0) {
          boss.denialActive = true;
          boss.denialActiveTimer = p3.denialDuration;
        }
      }
      if (boss.denialActive) {
        boss.denialActiveTimer -= dt;
        const cx = boss.x + boss.size / 2;
        const cy = boss.y + boss.size / 2;
        if (Math.hypot(cx - this.node.x, cy - this.node.y) <= p3.denialRadius) {
          damageNode(this.node, p3.denialDps * dt, this.mods.damageTakenPct);
        }
        if (boss.denialActiveTimer <= 0) {
          boss.denialActive = false;
        }
      }
    }

    // Telegraph / fire
    if (boss.telegraphTimer > 0) {
      boss.telegraphTimer -= dt;
      if (boss.telegraphTimer <= 0) {
        boss.firingTimer = 0.4;
        for (const r of boss.rays) {
          r.telegraphing = false;
          r.firing = true;
          const vx = Math.cos(r.angle);
          const vy = Math.sin(r.angle);
          this.projectiles.push(
            createProjectile({
              x: boss.x + boss.size / 2,
              y: boss.y + boss.size / 2,
              targetUid: -1,
              damage: cfg.projectileDamage,
              speed: 6,
              chainLeft: 0,
              chainDamagePct: 0,
              pierceArmor: 0,
              isBossShot: true,
              vx,
              vy,
              shape: r.style === 'dashed' ? 'bar' : r.style === 'chevron' ? 'diamond' : 'bolt',
            }),
          );
        }
      }
    } else if (boss.firingTimer > 0) {
      boss.firingTimer -= dt;
      if (boss.firingTimer <= 0) {
        boss.rays = [];
        boss.cascadeTimer = 0;
      }
    } else {
      boss.cascadeTimer += dt;
      if (boss.cascadeTimer >= cfg.cascadeInterval) {
        boss.cascadeTimer = 0;
        boss.telegraphTimer = cfg.telegraph;
        boss.rays = buildCascadeRays(
          cfg.rays,
          { x: this.node.x, y: this.node.y },
          { x: boss.x + boss.size / 2, y: boss.y + boss.size / 2 },
        );
        boss.attackCount++;
      }
    }

    // Adds
    boss.droneTimer += dt;
    const droneInterval = cfg.droneInterval;
    if (boss.droneTimer >= droneInterval) {
      boss.droneTimer = 0;
      for (let i = 0; i < cfg.droneCount; i++) {
        const sp = this.rng.pick(this.activeSpawnPoints);
        this.spawnEnemyAt('drone', sp.x, sp.y, true);
      }
      const splitterCount = 'splitterCount' in cfg ? Number(cfg.splitterCount ?? 0) : 0;
      if (splitterCount > 0) {
        for (let i = 0; i < splitterCount; i++) {
          const sp = this.rng.pick(this.activeSpawnPoints);
          this.spawnEnemyAt('splitter', sp.x, sp.y, true);
        }
      }
    }
    boss.sapperTimer += dt;
    if (boss.sapperTimer >= cfg.sapperInterval) {
      boss.sapperTimer = 0;
      for (let i = 0; i < cfg.sapperCount; i++) {
        const sp = this.rng.pick(this.activeSpawnPoints);
        this.spawnEnemyAt('sapper', sp.x, sp.y, true);
      }
    }
  }

  private checkWaveEnd(): void {
    if (this.phase !== 'wave') return;
    const def = WAVE_DEFS[this.wave - 1]!;
    const enemiesLeft = this.enemies.some((e) => e.alive && !e.isDecoy);
    const queueLeft = this.spawnQueue.length > 0;
    const bossAlive =
      (def.boss === 'static' && this.staticBoss?.alive) ||
      (def.boss === 'cascade' && this.cascadeBoss?.alive);
    if (enemiesLeft || queueLeft || bossAlive) return;

    // Wave clear
    this.energy.setWaveActive(false);
    this.energy.grantWaveCompleteBonus();
    this.telemetry.endWave(this.node.hp, this.energy.gained, this.energy.spent, this.waveTimer);

    if (this.wave >= 10) {
      this.phase = 'victory';
      const grade = computeGrade(this.node.hp / this.node.maxHp, this.runTimeSec);
      this.telemetry.finish('victory', grade, this.runTimeSec);
      this.bus.emit('victory', { grade });
      return;
    }

    this.openCardPick();
  }

  private openCardPick(): void {
    this.phase = 'card_pick';
    this.cardTimer =
      this.wave === 5
        ? TUNING_HYPOTHESIS.cardDecisionAfterBoss5Sec
        : TUNING_HYPOTHESIS.cardDecisionSec;

    const isBoss = this.wave === 5 || this.wave === 10;
    this.offer = this.cards.offer(this.rng, this.wave, {
      forceFamilyOneOf: isBoss ? ['Damage', 'Weird'] : undefined,
      prioritizeUnowned: isBoss,
      luckyDropBonus: this.mods.luckyDropPct,
    });
    this.telemetry.recordOffer(this.offer.cards.map((c) => c.id));
    this.bus.emit('card-pick', { offer: this.offer });
  }

  pickCard(id: CardId): void {
    if (this.phase !== 'card_pick' || !this.offer) return;
    if (!this.offer.cards.some((c) => c.id === id)) return;
    this.forceApplyCard(id);
    this.telemetry.recordChoice(id);
    this.offer = null;
    this.bus.emit('card-chosen', { id });
    this.beginWave(this.wave + 1);
  }

  /** Apply a card outside of pick UI (tests / e2e harness). */
  forceApplyCard(id: CardId): number {
    const stacks = this.cards.apply(id);
    this.applyImmediateCard(id);
    this.mods = buildMods(this.cards);
    return stacks;
  }

  private applyImmediateCard(id: CardId): void {
    const def = CARD_DEFS[id];
    for (const eff of def.effects) {
      if (eff.key === 'maxHpFlat') {
        const stacks = this.cards.getStacks(id);
        const prev = stacks <= 1 ? 0 : stackTotal(eff.value, stacks - 1);
        const now = stackTotal(eff.value, stacks);
        const gain = now - prev;
        this.node.maxHp += gain;
        healNode(this.node, gain);
      }
    }
  }

  tryReroll(): boolean {
    if (this.phase !== 'card_pick' || !this.offer || this.offer.rerollUsed) return false;
    const cost = rerollCost(this.mods);
    if (!this.energy.trySpend(cost)) return false;
    const eligible = this.cards.eligibleIds(
      this.wave,
      this.offer.cards.map((c) => c.id),
    );
    const canExclude = eligible.length >= 3;
    this.offer = this.cards.reroll(this.rng, this.wave, this.offer, canExclude);
    this.rerollsTotal++;
    this.telemetry.recordReroll();
    this.bus.emit('reroll');
    return true;
  }

  tryPlace(x: number, y: number): boolean {
    if (this.phase === 'card_pick' || this.phase === 'victory' || this.phase === 'defeat')
      return false;
    const tile = this.placement.selected;
    const result = this.placement.validate(this.grid, x, y, tile, this.activeSpawnPoints);
    if (!result.ok) return false;

    let cost = result.cost;
    this.placements++;
    if (this.mods.efficientEvery > 0 && this.placements % this.mods.efficientEvery === 0) {
      cost = 0;
    }
    if (cost > 0 && !this.energy.trySpend(cost)) {
      this.placements--;
      return false;
    }

    this.placement.place(this.grid, x, y, tile, this.activeSpawnPoints);
    this.telemetry.recordPlacement(tile);

    if (tile === 'hazard' && this.blackHoleArmed) {
      this.blackHoleArmed = false;
      this.blackHoleUsed = true;
      const r = this.mods.blackHoleRadius || 3;
      for (const e of this.enemies) {
        if (!e.alive) continue;
        const d = Math.hypot(e.x - x, e.y - y);
        if (d <= r && d > 0.1) {
          const nx = e.x + (x - e.x) / d;
          const ny = e.y + (y - e.y) / d;
          e.x = nx;
          e.y = ny;
        }
      }
    }

    this.repathAll();
    this.bus.emit('tile-place', { x, y, tile });
    return true;
  }

  tryRemove(x: number, y: number): boolean {
    if (this.grid.isNodeCell(x, y)) return false;
    const c = this.grid.get(x, y);
    if (!c || c.tile === 'floor') return false;
    this.grid.setTile(x, y, 'floor');
    this.repathAll();
    return true;
  }

  tryActivateBeacon(x: number, y: number): boolean {
    const c = this.grid.get(x, y);
    if (!c || c.tile !== 'beacon') return false;
    if (c.beaconActive > 0) return false;
    if (!this.energy.trySpend(TUNING_HYPOTHESIS.beaconActivateCost)) return false;
    c.beaconActive = TUNING_HYPOTHESIS.beaconDurationSec;
    return true;
  }

  report(): RunReport {
    return {
      zone: this.zoneId,
      seed: this.seed,
      victory: this.phase === 'victory',
      grade:
        this.phase === 'victory'
          ? computeGrade(this.node.hp / this.node.maxHp, this.runTimeSec)
          : null,
      durationSec: this.runTimeSec,
      hpRemaining: this.node.hp,
      energyGained: this.energy.gained,
      energySpent: this.energy.spent,
      cardsChosen: this.cards.chosen,
      rerolls: this.rerollsTotal,
      bossTtk: { ...this.bossTtk },
    };
  }

  /** Debug helpers */
  debugAdvanceWave(): void {
    this.enemies = [];
    this.spawnQueue = [];
    if (this.staticBoss) {
      this.staticBoss.hp = 0;
      this.staticBoss.alive = false;
    }
    if (this.cascadeBoss) {
      this.cascadeBoss.hp = 0;
      this.cascadeBoss.alive = false;
    }
    this.phase = 'wave';
    this.checkWaveEnd();
  }

  debugSpawnBoss(which: 'static' | 'cascade'): void {
    if (which === 'static') {
      this.wave = 5;
      this.startBossIfNeeded();
    } else {
      this.wave = 10;
      this.startBossIfNeeded();
    }
  }

  debugGrantEnergy(n: number): void {
    this.energy.grant(n);
  }

  debugSetHp(hp: number): void {
    this.node.hp = Math.max(0, Math.min(this.node.maxHp, hp));
  }

  serialize(): Record<string, unknown> {
    return {
      seed: this.seed,
      rngState: this.rng.getState(),
      zoneId: this.zoneId,
      wave: this.wave,
      phase: this.phase,
      nodeHp: this.node.hp,
      nodeMaxHp: this.node.maxHp,
      energy: this.energy.snapshot(),
      cards: this.cards.serialize(),
      grid: this.grid.serialize(),
      runTimeSec: this.runTimeSec,
      kills: this.kills,
      scavengerKills: this.scavengerKills,
      placements: this.placements,
      rerollsTotal: this.rerollsTotal,
      prepTimer: this.prepTimer,
      cardTimer: this.cardTimer,
      paused: this.paused,
    };
  }

  static hydrate(data: Record<string, unknown>, telemetry?: TelemetrySystem): GameRun {
    const run = new GameRun({
      zoneId: data.zoneId as ZoneId,
      seed: data.seed as number,
      telemetry,
    });
    run.rng.setState(data.rngState as number);
    run.wave = data.wave as number;
    run.phase = data.phase as RunPhase;
    run.node.hp = data.nodeHp as number;
    run.node.maxHp = data.nodeMaxHp as number;
    run.energy.hydrate(data.energy as ReturnType<EnergySystem['snapshot']>);
    run.cards.hydrate(data.cards as ReturnType<CardSystem['serialize']>);
    run.mods = buildMods(run.cards);
    run.grid.hydrate(data.grid as ReturnType<Grid['serialize']>);
    run.runTimeSec = data.runTimeSec as number;
    run.kills = data.kills as number;
    run.scavengerKills = data.scavengerKills as number;
    run.placements = data.placements as number;
    run.rerollsTotal = data.rerollsTotal as number;
    run.prepTimer = data.prepTimer as number;
    run.cardTimer = data.cardTimer as number;
    run.paused = Boolean(data.paused);
    return run;
  }
}
