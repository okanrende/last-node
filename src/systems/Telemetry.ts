export const TELEMETRY_KEY = 'last-node-32x32/telemetry/v1';

export interface WaveTelemetry {
  wave: number;
  startHp: number;
  endHp: number;
  energyGained: number;
  energySpent: number;
  tilePlacements: Record<string, number>;
  enemiesLeaked: number;
  cardsOffered: string[];
  cardChosen: string | null;
  rerollUsed: boolean;
  durationSec: number;
  bossTtk: number | null;
}

export interface RunTelemetry {
  seed: number;
  zoneId: string;
  waves: WaveTelemetry[];
  outcome: 'victory' | 'defeat' | 'abandoned' | null;
  grade: string | null;
  durationSec: number;
}

export class TelemetrySystem {
  private storage: Storage | null;
  current: RunTelemetry | null = null;
  private waveBuffer: Partial<WaveTelemetry> | null = null;
  private waveStartEnergyGained = 0;
  private waveStartEnergySpent = 0;

  constructor(storage?: Storage | null) {
    this.storage = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
  }

  startRun(seed: number, zoneId: string): void {
    this.current = {
      seed,
      zoneId,
      waves: [],
      outcome: null,
      grade: null,
      durationSec: 0,
    };
  }

  beginWave(wave: number, hp: number, energyGained: number, energySpent: number): void {
    this.waveStartEnergyGained = energyGained;
    this.waveStartEnergySpent = energySpent;
    this.waveBuffer = {
      wave,
      startHp: hp,
      tilePlacements: {},
      enemiesLeaked: 0,
      cardsOffered: [],
      cardChosen: null,
      rerollUsed: false,
      durationSec: 0,
      bossTtk: null,
    };
  }

  recordPlacement(tile: string): void {
    if (!this.waveBuffer?.tilePlacements) return;
    this.waveBuffer.tilePlacements[tile] = (this.waveBuffer.tilePlacements[tile] ?? 0) + 1;
  }

  recordLeak(): void {
    if (!this.waveBuffer) return;
    this.waveBuffer.enemiesLeaked = (this.waveBuffer.enemiesLeaked ?? 0) + 1;
  }

  recordOffer(ids: string[]): void {
    if (!this.waveBuffer) return;
    this.waveBuffer.cardsOffered = ids;
  }

  recordChoice(id: string): void {
    if (!this.waveBuffer) return;
    this.waveBuffer.cardChosen = id;
  }

  recordReroll(): void {
    if (!this.waveBuffer) return;
    this.waveBuffer.rerollUsed = true;
  }

  setBossTtk(sec: number): void {
    if (!this.waveBuffer) return;
    this.waveBuffer.bossTtk = sec;
  }

  endWave(endHp: number, energyGained: number, energySpent: number, durationSec: number): void {
    if (!this.current || !this.waveBuffer) return;
    const entry: WaveTelemetry = {
      wave: this.waveBuffer.wave ?? 0,
      startHp: this.waveBuffer.startHp ?? endHp,
      endHp,
      energyGained: energyGained - this.waveStartEnergyGained,
      energySpent: energySpent - this.waveStartEnergySpent,
      tilePlacements: { ...(this.waveBuffer.tilePlacements ?? {}) },
      enemiesLeaked: this.waveBuffer.enemiesLeaked ?? 0,
      cardsOffered: [...(this.waveBuffer.cardsOffered ?? [])],
      cardChosen: this.waveBuffer.cardChosen ?? null,
      rerollUsed: this.waveBuffer.rerollUsed ?? false,
      durationSec,
      bossTtk: this.waveBuffer.bossTtk ?? null,
    };
    this.current.waves.push(entry);
    this.waveBuffer = null;
    this.persist();
  }

  finish(outcome: 'victory' | 'defeat', grade: string | null, durationSec: number): void {
    if (!this.current) return;
    this.current.outcome = outcome;
    this.current.grade = grade;
    this.current.durationSec = durationSec;
    this.persist();
  }

  persist(): void {
    if (!this.storage || !this.current) return;
    try {
      const prev = this.loadAll();
      const idx = prev.findIndex(
        (r) => r.seed === this.current!.seed && r.zoneId === this.current!.zoneId,
      );
      if (idx >= 0) prev[idx] = this.current;
      else prev.push(this.current);
      this.storage.setItem(TELEMETRY_KEY, JSON.stringify(prev.slice(-20)));
    } catch {
      // ignore
    }
  }

  loadAll(): RunTelemetry[] {
    if (!this.storage) return [];
    try {
      const raw = this.storage.getItem(TELEMETRY_KEY);
      if (!raw) return [];
      return JSON.parse(raw) as RunTelemetry[];
    } catch {
      return [];
    }
  }

  exportJson(): string {
    return JSON.stringify(this.current ?? this.loadAll(), null, 2);
  }
}
