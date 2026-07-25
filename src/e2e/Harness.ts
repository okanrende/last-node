import { GameRun } from '../systems/GameRun';
import { AutoPilot } from './AutoPilot';
import type { ZoneId } from '../data/zones';
import type { CardId } from '../data/cards';
import type { TileId } from '../data/tiles';
import { getGameContext } from '../game/GameContext';
import type Phaser from 'phaser';

export interface LnSnapshot {
  scene: string;
  phase: string;
  wave: number;
  seed: number;
  rngState: number;
  hp: number;
  maxHp: number;
  energy: number;
  energyCap: number;
  prepTimer: number;
  cardTimer: number;
  waveTimer: number;
  runTimeSec: number;
  paused: boolean;
  enemyCount: number;
  projectileCount: number;
  spawnQueue: number;
  spawnTimer: number;
  energyRegenTimer: number;
  offer: string[] | null;
  cards: string[];
  staticBoss: null | {
    hp: number;
    phase: number;
    state: string;
    stateTimer: number;
    telegraphPulseRadius: number;
    hasDischargeLine: boolean;
  };
  cascadeBoss: null | {
    hp: number;
    phase: number;
    telegraphTimer: number;
    cascadeTimer: number;
    rayCount: number;
    rayStyles: string[];
    denialActive: boolean;
  };
  effects: {
    overchargeActive: boolean;
    hasteActive: boolean;
    echoUsed: boolean;
    decoyActive: boolean;
    spawnFreezeTimer: number;
    blackHoleArmed: boolean;
    blackHoleUsed: boolean;
    phaseShiftTimer: number;
  };
  consoleErrors: string[];
}

export interface LnHarness {
  ready: boolean;
  consoleErrors: string[];
  getSnapshot: () => LnSnapshot | null;
  startRun: (seed: number, zoneId?: ZoneId) => void;
  setSpeed: (mult: number) => void;
  setPaused: (paused: boolean) => void;
  place: (x: number, y: number, tile: TileId) => boolean;
  remove: (x: number, y: number) => boolean;
  activateBeacon: (x: number, y: number) => boolean;
  selectTile: (tile: TileId) => void;
  pickCard: (id: CardId) => void;
  reroll: () => boolean;
  applyCard: (id: CardId) => void;
  grantEnergy: (n: number) => void;
  beginWave: (wave: number) => void;
  autopilotTick: () => void;
  waitForPhase: (phase: string, timeoutMs?: number) => Promise<boolean>;
  runAutopilotUntil: (
    predicate: (s: LnSnapshot) => boolean,
    opts?: { speed?: number; timeoutMs?: number; stepMs?: number },
  ) => Promise<LnSnapshot | null>;
  getGame: () => Phaser.Game | null;
}

export function installHarness(game: Phaser.Game): LnHarness {
  const consoleErrors: string[] = [];
  const originalError = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    consoleErrors.push(args.map(String).join(' '));
    originalError(...args);
  };

  const pilot = new AutoPilot();

  const activeScene = (): string => {
    const scenes = game.scene.getScenes(true);
    return scenes[0]?.scene.key ?? 'none';
  };

  const getRun = (): GameRun | null => getGameContext().run;

  const snapshot = (): LnSnapshot | null => {
    const run = getRun();
    if (!run) {
      return {
        scene: activeScene(),
        phase: 'none',
        wave: 0,
        seed: 0,
        rngState: 0,
        hp: 0,
        maxHp: 0,
        energy: 0,
        energyCap: 0,
        prepTimer: 0,
        cardTimer: 0,
        waveTimer: 0,
        runTimeSec: 0,
        paused: false,
        enemyCount: 0,
        projectileCount: 0,
        spawnQueue: 0,
        spawnTimer: 0,
        energyRegenTimer: 0,
        offer: null,
        cards: [],
        staticBoss: null,
        cascadeBoss: null,
        effects: {
          overchargeActive: false,
          hasteActive: false,
          echoUsed: false,
          decoyActive: false,
          spawnFreezeTimer: 0,
          blackHoleArmed: false,
          blackHoleUsed: false,
          phaseShiftTimer: 0,
        },
        consoleErrors: [...consoleErrors],
      };
    }
    return {
      scene: activeScene(),
      phase: run.phase,
      wave: run.wave,
      seed: run.seed,
      rngState: run.rng.getState(),
      hp: run.node.hp,
      maxHp: run.node.maxHp,
      energy: run.energy.current,
      energyCap: run.energy.cap,
      prepTimer: run.prepTimer,
      cardTimer: run.cardTimer,
      waveTimer: run.waveTimer,
      runTimeSec: run.runTimeSec,
      paused: run.paused || run.phase === 'paused',
      enemyCount: run.enemies.filter((e) => e.alive).length,
      projectileCount: run.projectiles.filter((p) => p.alive).length,
      spawnQueue: run.spawnQueue.length,
      spawnTimer: run.spawnTimer,
      energyRegenTimer: run.energy.regenTimer,
      offer: run.offer ? run.offer.cards.map((c) => c.id) : null,
      cards: [...run.cards.chosen],
      staticBoss: run.staticBoss
        ? {
            hp: run.staticBoss.hp,
            phase: run.staticBoss.phase,
            state: run.staticBoss.state,
            stateTimer: run.staticBoss.stateTimer,
            telegraphPulseRadius: run.staticBoss.telegraphPulseRadius,
            hasDischargeLine: Boolean(run.staticBoss.dischargeLine?.length),
          }
        : null,
      cascadeBoss: run.cascadeBoss
        ? {
            hp: run.cascadeBoss.hp,
            phase: run.cascadeBoss.phase,
            telegraphTimer: run.cascadeBoss.telegraphTimer,
            cascadeTimer: run.cascadeBoss.cascadeTimer,
            rayCount: run.cascadeBoss.rays.length,
            rayStyles: run.cascadeBoss.rays.map((r) => r.style),
            denialActive: run.cascadeBoss.denialActive,
          }
        : null,
      effects: {
        overchargeActive: run.overchargeActive,
        hasteActive: run.hasteActive,
        echoUsed: run.echoUsed,
        decoyActive: run.decoyUid != null,
        spawnFreezeTimer: run.spawnFreezeTimer,
        blackHoleArmed: run.blackHoleArmed,
        blackHoleUsed: run.blackHoleUsed,
        phaseShiftTimer: run.phaseShiftTimer,
      },
      consoleErrors: [...consoleErrors],
    };
  };

  const harness: LnHarness = {
    ready: true,
    consoleErrors,
    getSnapshot: snapshot,
    getGame: () => game,
    startRun: (seed: number, zoneId: ZoneId = 'quiet-grid') => {
      const ctx = getGameContext();
      pilot.reset();
      ctx.run = new GameRun({ zoneId, seed, telemetry: ctx.telemetry });
      ctx.save.activeRun = null;
      // Jump straight into Game scene
      game.scene.stop('Menu');
      game.scene.stop('ZoneSelect');
      game.scene.stop('CardPick');
      game.scene.stop('Pause');
      game.scene.stop('Victory');
      game.scene.stop('GameOver');
      if (game.scene.isActive('Game') || game.scene.isSleeping('Game')) {
        game.scene.stop('Game');
      }
      game.scene.start('Game');
    },
    setSpeed: (mult: number) => {
      const run = getRun();
      if (run) run.speedMult = Math.max(0.1, mult);
    },
    setPaused: (paused: boolean) => {
      getRun()?.setPaused(paused);
    },
    place: (x, y, tile) => {
      const run = getRun();
      if (!run) return false;
      run.placement.setSelected(tile);
      return run.tryPlace(x, y);
    },
    remove: (x, y) => getRun()?.tryRemove(x, y) ?? false,
    activateBeacon: (x, y) => getRun()?.tryActivateBeacon(x, y) ?? false,
    selectTile: (tile) => {
      getRun()?.placement.setSelected(tile);
    },
    pickCard: (id) => {
      getRun()?.pickCard(id);
    },
    reroll: () => getRun()?.tryReroll() ?? false,
    applyCard: (id) => {
      getRun()?.forceApplyCard(id);
    },
    grantEnergy: (n) => {
      getRun()?.energy.grant(n);
    },
    beginWave: (wave) => {
      getRun()?.beginWave(wave);
    },
    autopilotTick: () => {
      const run = getRun();
      if (run) pilot.act(run);
    },
    waitForPhase: async (phase: string, timeoutMs = 30_000) => {
      const start = Date.now();
      while (Date.now() - start < timeoutMs) {
        const s = snapshot();
        if (s?.phase === phase) return true;
        await new Promise((r) => setTimeout(r, 50));
      }
      return false;
    },
    runAutopilotUntil: async (predicate, opts) => {
      const speed = opts?.speed ?? 48;
      const timeoutMs = opts?.timeoutMs ?? 120_000;
      const stepMs = opts?.stepMs ?? 16;
      // Sim seconds advanced per wall-clock step (independent of Phaser frame pacing).
      const simStep = Math.min(0.35, 0.05 * (speed / 16));
      harness.setSpeed(1); // avoid double-scaling; we step sim time directly
      const ctx = getGameContext();
      ctx.harnessDriving = true;
      const start = Date.now();
      let steps = 0;
      try {
      while (Date.now() - start < timeoutMs && steps++ < 200_000) {
        const run = getRun();
        if (!run) {
          await new Promise((r) => setTimeout(r, stepMs));
          continue;
        }
        // Keep Phaser overlays from trapping the run while harness drives sim.
        if (game.scene.isActive('CardPick')) {
          game.scene.stop('CardPick');
          if (game.scene.isPaused('Game')) game.scene.resume('Game');
        }
        if (game.scene.isPaused('Game')) game.scene.resume('Game');

        pilot.act(run);
        run.setPaused(false);
        run.update(simStep);

        const s = snapshot();
        if (s && predicate(s)) return s;
        if (s?.phase === 'defeat' || s?.phase === 'victory') return s;

        // Yield to the browser occasionally so rendering/input stay alive.
        if (steps % 8 === 0) await new Promise((r) => setTimeout(r, stepMs));
      }
      return snapshot();
      } finally {
        ctx.harnessDriving = false;
      }
    },
  };

  window.__LN__ = harness;
  window.__LN_GAME__ = game;
  return harness;
}

export function parseE2EQuery(): {
  e2e: boolean;
  seed?: number;
  speed?: number;
  autostart: boolean;
  zone: ZoneId;
} {
  if (typeof location === 'undefined') {
    return { e2e: false, autostart: false, zone: 'quiet-grid' };
  }
  const q = new URLSearchParams(location.search);
  const seedRaw = q.get('seed');
  return {
    e2e: q.get('e2e') === '1',
    seed: seedRaw ? Number(seedRaw) : undefined,
    speed: q.get('speed') ? Number(q.get('speed')) : undefined,
    autostart: q.get('autostart') === '1',
    zone: (q.get('zone') as ZoneId) || 'quiet-grid',
  };
}
