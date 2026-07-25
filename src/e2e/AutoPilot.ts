import type { GameRun } from '../systems/GameRun';
import type { CardId } from '../data/cards';
import { CARD_DEFS } from '../data/cards';

/**
 * Deterministic autopilot for real runs (no debug wave skip).
 * Builds a spike corridor, beacon soak, and discharge walls for bosses.
 */
export class AutoPilot {
  private prepDoneForWave = -1;
  private beaconPulse = 0;

  reset(): void {
    this.prepDoneForWave = -1;
    this.beaconPulse = 0;
  }

  act(run: GameRun): void {
    if (run.phase === 'victory' || run.phase === 'defeat') return;

    if (run.phase === 'card_pick' && run.offer) {
      // Reroll once if offer has no Damage/Defence before bosses
      if (
        !run.offer.rerollUsed &&
        run.wave <= 4 &&
        !run.offer.cards.some((c) => c.family === 'Damage' || c.family === 'Defence')
      ) {
        run.tryReroll();
      }
      run.pickCard(this.chooseCard(run));
      return;
    }

    if (run.phase === 'prep' && this.prepDoneForWave !== run.wave) {
      if (run.wave === 5) {
        this.ensureBossEssentials(run);
      } else if (run.wave >= 6) {
        this.buildCascadeField(run);
        if (run.wave === 10) this.ensureBossEssentials(run);
      } else {
        this.buildField(run);
      }
      this.prepDoneForWave = run.wave;
    }

    if (run.phase === 'wave' || run.phase === 'prep') {
      this.manageBeacons(run);
      this.bossReactive(run);
    }
  }

  private chooseCard(run: GameRun): CardId {
    const offer = run.offer!.cards;
    const preferDamage = run.wave >= 3;
    const score = (id: CardId): number => {
      const fam = CARD_DEFS[id].family;
      const stacks = run.cards.getStacks(id);
      let s = 0;
      if (run.wave >= 5 && fam === 'Defence') s += 130;
      else if (preferDamage && fam === 'Damage') s += 120;
      else if (fam === 'Damage') s += 90;
      else if (fam === 'Defence') s += 100;
      else if (fam === 'Mobility') s += 70;
      else if (fam === 'Economy') s += 65;
      else s += 55;
      if (stacks === 0) s += 12;
      const boost: Record<string, number> = {
        d01: 25,
        d03: 28,
        d06: 22,
        d05: 18,
        m01: 20,
        m03: 26,
        f01: 30,
        f02: 28,
        f03: 24,
        f05: 18,
        f06: 16,
        e01: 14,
        e02: 14,
        e04: 16,
        e06: 12,
        w01: 10,
        w02: 8,
      };
      s += boost[id] ?? 0;
      if (CARD_DEFS[id].highRisk) s -= 20;
      return s;
    };
    return [...offer].sort((a, b) => score(b.id) - score(a.id))[0]!.id;
  }

  private ensureBossEssentials(run: GameRun): void {
    const nx = run.node.x;
    const ny = run.node.y;
    const arenaY = ny - 8;
    // Make sure soak beacons / discharge walls exist; spend at most 2 energy.
    const essentials: Array<['beacon' | 'wall', number, number]> = [
      ['beacon', nx, arenaY + 2],
      ['beacon', nx, arenaY + 1],
      ['wall', nx, arenaY + 3],
      ['wall', nx, ny - 3],
    ];
    let spent = 0;
    for (const [tile, x, y] of essentials) {
      if (spent >= 2) break;
      const c = run.grid.get(x, y);
      if (!c || c.tile === tile) continue;
      run.placement.setSelected(tile);
      if (run.tryPlace(x, y)) spent++;
    }
  }

  private spendPlace(
    run: GameRun,
    tile: 'wall' | 'spike' | 'beacon' | 'slow' | 'hazard' | 'redirect',
    spots: Array<[number, number]>,
  ): void {
    run.placement.setSelected(tile);
    for (const [x, y] of spots) {
      if (run.energy.current < 1) return;
      run.tryPlace(x, y);
    }
  }

  private buildField(run: GameRun): void {
    const nx = run.node.x;
    const ny = run.node.y;
    // Static arena sits 8 tiles north of the node; pulse ring is around the boss.
    const arenaY = ny - 8;

    // Priority 1: beacons inside Static pulse radius (~3 tiles from boss center)
    this.spendPlace(run, 'beacon', [
      [nx, arenaY + 2],
      [nx - 1, arenaY + 1],
      [nx + 1, arenaY + 1],
      [nx, arenaY + 1],
    ]);

    // Priority 2: walls on discharge column between arena and node
    this.spendPlace(run, 'wall', [
      [nx, arenaY + 3],
      [nx, arenaY + 4],
      [nx, ny - 3],
    ]);

    // Priority 3: spikes on approach lanes + under Static path
    this.spendPlace(run, 'spike', [
      [nx, arenaY],
      [nx + 1, arenaY],
      [nx, ny + 3],
      [nx - 4, ny],
      [nx + 4, ny],
      [nx - 3, ny - 2],
      [nx + 3, ny - 2],
      [nx - 2, ny + 2],
      [nx + 2, ny + 2],
    ]);

    // Priority 4: slows + hazard
    this.spendPlace(run, 'slow', [
      [nx - 5, ny],
      [nx + 5, ny],
    ]);
    this.spendPlace(run, 'hazard', [[nx + 2, arenaY + 2]]);

    // Side funnel walls near node
    this.spendPlace(run, 'wall', [
      [nx - 2, ny - 1],
      [nx + 2, ny - 1],
      [nx - 2, ny + 1],
      [nx + 2, ny + 1],
    ]);

  }

  private buildCascadeField(run: GameRun): void {
    const nx = run.node.x;
    const ny = run.node.y;
    // Cascade anchors 7 east of node — dense eastern wall screen + spikes for sappers
    this.spendPlace(run, 'wall', [
      [nx + 3, ny - 2],
      [nx + 3, ny - 1],
      [nx + 3, ny],
      [nx + 3, ny + 1],
      [nx + 3, ny + 2],
      [nx + 4, ny - 1],
      [nx + 4, ny],
      [nx + 4, ny + 1],
      [nx + 5, ny],
    ]);
    this.spendPlace(run, 'beacon', [
      [nx + 2, ny],
      [nx + 2, ny - 1],
      [nx + 2, ny + 1],
      [nx + 1, ny],
    ]);
    this.spendPlace(run, 'spike', [
      [nx + 6, ny],
      [nx + 6, ny - 1],
      [nx + 6, ny + 1],
      [nx + 5, ny - 2],
      [nx + 5, ny + 2],
      [nx - 3, ny],
      [nx, ny + 4],
      [nx, ny - 4],
    ]);
    this.spendPlace(run, 'slow', [
      [nx - 4, ny],
      [nx + 7, ny],
    ]);
    // Keep a discharge wall for residual Static pathing habits
    this.spendPlace(run, 'wall', [
      [nx, ny - 3],
      [nx - 2, ny],
      [nx - 2, ny - 1],
    ]);
  }

  private manageBeacons(run: GameRun): void {
    // Never activate during prep — 4s duration expires before the fight.
    if (run.phase !== 'wave') return;

    const staticNeed =
      run.staticBoss?.alive &&
      (run.staticBoss.state === 'ENTER' ||
        run.staticBoss.state === 'TELEGRAPH_PULSE' ||
        run.staticBoss.state === 'COOLDOWN_A' ||
        run.staticBoss.state === 'COOLDOWN_B' ||
        run.staticBoss.state === 'STAGGERED');

    const cascadeNeed = Boolean(run.cascadeBoss?.alive);
    const anyActive = this.countActiveBeacons(run) > 0;

    // Keep one beacon hot for Static soak; refresh before each pulse.
    if (staticNeed && !anyActive && run.energy.current >= 2) {
      this.activateBestStaticBeacon(run);
      return;
    }

    if (cascadeNeed && this.countActiveBeacons(run) < 2 && run.energy.current >= 2) {
      for (let y = 0; y < run.grid.size; y++) {
        for (let x = 0; x < run.grid.size; x++) {
          const c = run.grid.get(x, y);
          if (c?.tile === 'beacon' && c.beaconActive <= 0 && x >= run.node.x) {
            if (run.tryActivateBeacon(x, y)) {
              this.beaconPulse++;
              return;
            }
          }
        }
      }
    }

    // Non-boss: occasional DPS beacon if energy-rich
    if (!run.staticBoss?.alive && !run.cascadeBoss?.alive && run.energy.current >= 4 && !anyActive) {
      this.activateBestStaticBeacon(run);
    }
  }

  private countActiveBeacons(run: GameRun): number {
    let n = 0;
    for (let y = 0; y < run.grid.size; y++) {
      for (let x = 0; x < run.grid.size; x++) {
        if ((run.grid.get(x, y)?.beaconActive ?? 0) > 0) n++;
      }
    }
    return n;
  }

  private activateBestStaticBeacon(run: GameRun): void {
    const nx = run.node.x;
    const arenaY = run.node.y - 8;
    const preferred: Array<[number, number]> = [
      [nx, arenaY + 2],
      [nx, arenaY + 1],
      [nx - 1, arenaY + 1],
      [nx + 1, arenaY + 1],
    ];
    for (const [x, y] of preferred) {
      const c = run.grid.get(x, y);
      if (c?.tile === 'beacon' && c.beaconActive <= 0) {
        if (run.tryActivateBeacon(x, y)) {
          this.beaconPulse++;
          return;
        }
      }
    }
  }

  private bossReactive(run: GameRun): void {
    if (run.staticBoss?.alive && run.staticBoss.state === 'TELEGRAPH_DISCHARGE') {
      // Reinforce wall on the discharge column if missing
      const nx = run.node.x;
      const ny = run.node.y;
      run.placement.setSelected('wall');
      for (let y = ny - 1; y >= ny - 7; y--) {
        const c = run.grid.get(nx, y);
        if (c && c.tile === 'floor' && run.energy.current >= 1) {
          run.tryPlace(nx, y);
          break;
        }
      }
    }

    if (run.cascadeBoss?.alive) {
      // Keep eastern beacons active
      const nx = run.node.x;
      const ny = run.node.y;
      for (const [x, y] of [
        [nx + 2, ny],
        [nx + 1, ny],
        [nx + 2, ny - 1],
      ] as Array<[number, number]>) {
        const c = run.grid.get(x, y);
        if (c?.tile === 'beacon' && c.beaconActive <= 0 && run.energy.current >= 2) {
          run.tryActivateBeacon(x, y);
        }
      }
    }
  }
}
