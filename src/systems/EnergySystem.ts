import { TUNING_HYPOTHESIS } from '../data/tuning';

export interface EnergySnapshot {
  current: number;
  cap: number;
  regenTimer: number;
  gained: number;
  spent: number;
}

export class EnergySystem {
  current: number;
  cap: number;
  regenTimer: number;
  gained: number;
  spent: number;
  private regenInterval: number;
  private paused = false;
  private waveActive = false;

  constructor(
    cap: number = TUNING_HYPOTHESIS.defaultEnergyCap,
    start: number = TUNING_HYPOTHESIS.startEnergy,
  ) {
    this.cap = cap;
    this.current = Math.min(start, cap);
    this.regenTimer = 0;
    this.gained = 0;
    this.spent = 0;
    this.regenInterval = TUNING_HYPOTHESIS.energyRegenIntervalSec;
  }

  setPaused(p: boolean): void {
    this.paused = p;
  }

  setWaveActive(active: boolean): void {
    this.waveActive = active;
    if (!active) this.regenTimer = 0;
  }

  setCap(cap: number): void {
    this.cap = cap;
    if (this.current > this.cap) this.current = this.cap;
  }

  update(dt: number): void {
    if (this.paused || !this.waveActive) return;
    this.regenTimer += dt;
    while (this.regenTimer >= this.regenInterval) {
      this.regenTimer -= this.regenInterval;
      this.grant(1);
    }
  }

  canAfford(cost: number): boolean {
    return this.current >= cost;
  }

  trySpend(cost: number): boolean {
    if (cost <= 0) return true;
    if (this.current < cost) return false;
    this.current -= cost;
    this.spent += cost;
    return true;
  }

  grant(amount: number): number {
    if (amount <= 0) return 0;
    const before = this.current;
    this.current = Math.min(this.cap, this.current + amount);
    const actual = this.current - before;
    this.gained += actual;
    return actual;
  }

  /** Wave-complete bonus before card costs */
  grantWaveCompleteBonus(): number {
    return this.grant(TUNING_HYPOTHESIS.waveCompleteEnergyBonus);
  }

  snapshot(): EnergySnapshot {
    return {
      current: this.current,
      cap: this.cap,
      regenTimer: this.regenTimer,
      gained: this.gained,
      spent: this.spent,
    };
  }

  hydrate(s: EnergySnapshot): void {
    this.current = s.current;
    this.cap = s.cap;
    this.regenTimer = s.regenTimer;
    this.gained = s.gained;
    this.spent = s.spent;
  }
}
