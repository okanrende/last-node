import { STATIC_BOSS } from '../data/bosses';
import { StateMachine } from '../core/StateMachine';
import type { Grid } from '../core/Grid';
import type { Point } from '../systems/Pathfinding';

export type StaticState =
  | 'ENTER'
  | 'TELEGRAPH_PULSE'
  | 'PULSE'
  | 'COOLDOWN_A'
  | 'TELEGRAPH_DISCHARGE'
  | 'DISCHARGE'
  | 'COOLDOWN_B'
  | 'STAGGERED'
  | 'DEAD';

export interface StaticBossEntity {
  hp: number;
  maxHp: number;
  x: number;
  y: number;
  size: number;
  alive: boolean;
  state: StaticState;
  stateTimer: number;
  cyclesCompleted: number;
  phase: 1 | 2 | 3;
  telegraphPulseRadius: number;
  dischargeLine: Point[] | null;
  dischargeBlocked: boolean;
  pulseAbsorbed: boolean;
  runnerSpawnTimer: number;
  damageTakenMult: number;
  timeAlive: number;
  spikedCells: Set<string>;
}

interface Ctx {
  boss: StaticBossEntity;
  grid: Grid;
  onPulse: (absorbed: boolean) => void;
  onDischarge: (damage: number, blocked: boolean) => void;
  hasActiveBeaconInRing: (cx: number, cy: number, r: number) => boolean;
  disableBeaconInRing: (cx: number, cy: number, r: number) => void;
  castDischargeRay: () => { blocked: boolean; line: Point[] };
}

function durationMult(boss: StaticBossEntity, isTelegraph: boolean): number {
  if (boss.phase === 3 && !isTelegraph) return STATIC_BOSS.phase3DurationMult;
  return 1;
}

export function createStaticBoss(
  nodeX: number,
  _nodeY: number,
  _gridSize: number,
): StaticBossEntity {
  return {
    hp: STATIC_BOSS.hp,
    maxHp: STATIC_BOSS.hp,
    x: nodeX,
    y: 0,
    size: STATIC_BOSS.size,
    alive: true,
    state: 'ENTER',
    stateTimer: 0,
    cyclesCompleted: 0,
    phase: 1,
    telegraphPulseRadius: 0,
    dischargeLine: null,
    dischargeBlocked: false,
    pulseAbsorbed: false,
    runnerSpawnTimer: 0,
    damageTakenMult: 1,
    timeAlive: 0,
    spikedCells: new Set(),
  };
}

export function updateStaticPhase(boss: StaticBossEntity): void {
  const pct = boss.hp / boss.maxHp;
  if (pct <= STATIC_BOSS.phase3HpPct) boss.phase = 3;
  else if (pct <= STATIC_BOSS.phase2HpPct) boss.phase = 2;
  else boss.phase = 1;
}

export function damageStatic(boss: StaticBossEntity, amount: number): number {
  if (!boss.alive) return 0;
  const dealt = amount * boss.damageTakenMult;
  boss.hp = Math.max(0, boss.hp - dealt);
  updateStaticPhase(boss);
  if (boss.hp <= 0) {
    boss.alive = false;
    boss.state = 'DEAD';
  }
  return dealt;
}

export function buildStaticMachine(ctx: Ctx): StateMachine<Ctx, StaticState> {
  const B = STATIC_BOSS;
  return new StateMachine<Ctx, StaticState>('ENTER', ctx, {
    ENTER: {
      enter: (c) => {
        c.boss.state = 'ENTER';
        c.boss.stateTimer = 0;
      },
      update: (c, dt) => {
        const targetY = c.grid.nodeY - B.arenaOffsetNorth;
        c.boss.y += B.speed * dt;
        if (c.boss.y >= targetY) {
          c.boss.y = targetY;
          return 'TELEGRAPH_PULSE';
        }
      },
    },
    TELEGRAPH_PULSE: {
      enter: (c) => {
        c.boss.state = 'TELEGRAPH_PULSE';
        c.boss.stateTimer = B.states.telegraphPulse;
        c.boss.telegraphPulseRadius = 0;
        c.boss.pulseAbsorbed = false;
      },
      update: (c, dt) => {
        c.boss.stateTimer -= dt;
        const t = 1 - c.boss.stateTimer / B.states.telegraphPulse;
        c.boss.telegraphPulseRadius = B.pulseRadius * Math.max(0, Math.min(1, t));
        if (c.boss.stateTimer <= 0) return 'PULSE';
      },
    },
    PULSE: {
      enter: (c) => {
        c.boss.state = 'PULSE';
        c.boss.stateTimer = B.states.pulse * durationMult(c.boss, false);
        const cx = c.boss.x + c.boss.size / 2;
        const cy = c.boss.y + c.boss.size / 2;
        const absorbed = c.hasActiveBeaconInRing(cx, cy, B.pulseRadius);
        c.boss.pulseAbsorbed = absorbed;
        if (absorbed) c.disableBeaconInRing(cx, cy, B.pulseRadius);
        c.onPulse(absorbed);
      },
      update: (c, dt) => {
        c.boss.stateTimer -= dt;
        if (c.boss.stateTimer <= 0) return 'COOLDOWN_A';
      },
    },
    COOLDOWN_A: {
      enter: (c) => {
        c.boss.state = 'COOLDOWN_A';
        c.boss.stateTimer = B.states.cooldownA * durationMult(c.boss, false);
      },
      update: (c, dt) => {
        c.boss.stateTimer -= dt;
        if (c.boss.stateTimer <= 0) return 'TELEGRAPH_DISCHARGE';
      },
    },
    TELEGRAPH_DISCHARGE: {
      enter: (c) => {
        c.boss.state = 'TELEGRAPH_DISCHARGE';
        c.boss.stateTimer = B.states.telegraphDischarge;
        const cast = c.castDischargeRay();
        c.boss.dischargeLine = cast.line;
        c.boss.dischargeBlocked = cast.blocked;
      },
      update: (c, dt) => {
        c.boss.stateTimer -= dt;
        if (c.boss.stateTimer <= 0) return 'DISCHARGE';
      },
    },
    DISCHARGE: {
      enter: (c) => {
        c.boss.state = 'DISCHARGE';
        c.boss.stateTimer = B.states.discharge * durationMult(c.boss, false);
        c.onDischarge(B.dischargeDamage, c.boss.dischargeBlocked);
      },
      update: (c, dt) => {
        c.boss.stateTimer -= dt;
        if (c.boss.stateTimer <= 0) return 'COOLDOWN_B';
      },
    },
    COOLDOWN_B: {
      enter: (c) => {
        c.boss.state = 'COOLDOWN_B';
        c.boss.stateTimer = B.states.cooldownB * durationMult(c.boss, false);
        c.boss.cyclesCompleted++;
      },
      update: (c, dt) => {
        c.boss.stateTimer -= dt;
        if (c.boss.stateTimer <= 0) {
          if (c.boss.phase === 1 && c.boss.cyclesCompleted % B.staggerEveryCycles === 0) {
            return 'STAGGERED';
          }
          return 'TELEGRAPH_PULSE';
        }
      },
    },
    STAGGERED: {
      enter: (c) => {
        c.boss.state = 'STAGGERED';
        c.boss.stateTimer = B.states.staggered;
        c.boss.damageTakenMult = B.staggerDamageTakenMult;
      },
      exit: (c) => {
        c.boss.damageTakenMult = 1;
      },
      update: (c, dt) => {
        c.boss.stateTimer -= dt;
        if (c.boss.stateTimer <= 0) return 'TELEGRAPH_PULSE';
      },
    },
    DEAD: {
      update: () => {},
    },
  });
}

export function castStaticDischargeRay(
  grid: Grid,
  boss: StaticBossEntity,
): { blocked: boolean; line: Point[]; hitsNode: boolean } {
  const line: Point[] = [];
  let x = Math.floor(boss.x + boss.size / 2);
  let y = Math.floor(boss.y + boss.size);
  let dx = 0;
  let dy = 1;
  let redirected = false;
  const maxSteps = grid.size * 2;

  for (let i = 0; i < maxSteps; i++) {
    x += dx;
    y += dy;
    if (!grid.inBounds(x, y)) break;
    line.push({ x, y });
    if (grid.isNodeCell(x, y)) {
      return { blocked: false, line, hitsNode: true };
    }
    const cell = grid.get(x, y);
    if (!cell) break;
    if (cell.tile === 'wall') {
      grid.damageWall(x, y, 1);
      return { blocked: true, line, hitsNode: false };
    }
    if (cell.tile === 'redirect' && !redirected) {
      // Turn 90 degrees clockwise
      const ndx = dy;
      const ndy = -dx;
      dx = ndx;
      dy = ndy;
      redirected = true;
    }
  }
  return { blocked: true, line, hitsNode: false };
}

export { STATIC_BOSS };
