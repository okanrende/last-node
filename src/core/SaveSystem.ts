import type { ZoneId } from '../data/zones';
import type { SettingsState } from '../systems/Settings';

export const SAVE_KEY = 'last-node-32x32/save/v1';

export type Grade = 'S' | 'A' | 'B' | 'C';

export interface ZoneProgress {
  unlocked: boolean;
  bestGrade: Grade | null;
  wins: number;
}

export interface ActiveRunSnapshot {
  version: 1;
  seed: number;
  rngState: number;
  zoneId: ZoneId;
  wave: number;
  nodeHp: number;
  nodeMaxHp: number;
  energy: number;
  energyCap: number;
  cardStacks: Record<string, number>;
  cardsChosen: string[];
  gridCells: unknown;
  phase: string;
  runTimeSec: number;
  energyGained: number;
  energySpent: number;
  kills: number;
  scavengerKills: number;
  placements: number;
  rerollsUsed: number;
  telemetryWaves: unknown[];
  paused: boolean;
}

export interface SaveData {
  version: 1;
  unlockedZones: ZoneId[];
  zoneProgress: Record<ZoneId, ZoneProgress>;
  settings: SettingsState;
  tutorialComplete: boolean;
  activeRun: ActiveRunSnapshot | null;
}

export function defaultSave(): SaveData {
  return {
    version: 1,
    unlockedZones: ['quiet-grid'],
    zoneProgress: {
      'quiet-grid': { unlocked: true, bestGrade: null, wins: 0 },
      'frayed-edge': { unlocked: false, bestGrade: null, wins: 0 },
      'black-node': { unlocked: false, bestGrade: null, wins: 0 },
    },
    settings: {
      muted: false,
      sfxVolume: 0.6,
      reducedFlash: false,
      slowMotion: false,
      uiScale: 1,
      showDebug: false,
    },
    tutorialComplete: false,
    activeRun: null,
  };
}

export class SaveSystem {
  private storage: Storage | null;

  constructor(storage?: Storage | null) {
    this.storage = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
  }

  load(): SaveData {
    if (!this.storage) return defaultSave();
    try {
      const raw = this.storage.getItem(SAVE_KEY);
      if (!raw) return defaultSave();
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      return this.sanitize(parsed);
    } catch {
      return this.recoverCorrupted();
    }
  }

  save(data: SaveData): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch {
      // quota / private mode — ignore
    }
  }

  clearActiveRun(data: SaveData): SaveData {
    const next = { ...data, activeRun: null };
    this.save(next);
    return next;
  }

  private recoverCorrupted(): SaveData {
    const base = defaultSave();
    if (!this.storage) return base;
    try {
      const raw = this.storage.getItem(SAVE_KEY);
      if (!raw) return base;
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      if (parsed.settings && typeof parsed.settings === 'object') {
        base.settings = { ...base.settings, ...parsed.settings };
      }
    } catch {
      // ignore
    }
    this.save(base);
    return base;
  }

  private sanitize(parsed: Partial<SaveData>): SaveData {
    const base = defaultSave();
    if (parsed.version !== 1) return this.recoverCorrupted();
    const unlocked = Array.isArray(parsed.unlockedZones)
      ? (parsed.unlockedZones.filter((z) =>
          ['quiet-grid', 'frayed-edge', 'black-node'].includes(z),
        ) as ZoneId[])
      : base.unlockedZones;
    if (!unlocked.includes('quiet-grid')) unlocked.unshift('quiet-grid');

    const zoneProgress = { ...base.zoneProgress, ...(parsed.zoneProgress ?? {}) };
    for (const z of unlocked) {
      zoneProgress[z] = {
        ...zoneProgress[z],
        unlocked: true,
      };
    }

    return {
      version: 1,
      unlockedZones: unlocked,
      zoneProgress,
      settings: { ...base.settings, ...(parsed.settings ?? {}) },
      tutorialComplete: Boolean(parsed.tutorialComplete),
      activeRun: (parsed.activeRun as ActiveRunSnapshot | null) ?? null,
    };
  }
}

export function nextZoneUnlock(wonZone: ZoneId): ZoneId | null {
  if (wonZone === 'quiet-grid') return 'frayed-edge';
  if (wonZone === 'frayed-edge') return 'black-node';
  return null;
}

export function computeGrade(hpPct: number, durationSec: number): Grade {
  const { gradeSHpPct, gradeSMaxMinutes, gradeAHpPct, gradeBHpPct } = {
    gradeSHpPct: 0.75,
    gradeSMaxMinutes: 9,
    gradeAHpPct: 0.6,
    gradeBHpPct: 0.3,
  };
  if (hpPct >= gradeSHpPct && durationSec < gradeSMaxMinutes * 60) return 'S';
  if (hpPct >= gradeAHpPct) return 'A';
  if (hpPct >= gradeBHpPct) return 'B';
  return 'C';
}
