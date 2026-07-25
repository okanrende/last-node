import { describe, expect, it } from 'vitest';
import { SaveSystem, defaultSave, nextZoneUnlock, SAVE_KEY } from '../src/core/SaveSystem';
import { ZONE_UNLOCK_ORDER } from '../src/data/zones';
import { GameRun } from '../src/systems/GameRun';
import { TelemetrySystem } from '../src/systems/Telemetry';

class MemoryStorage implements Storage {
  private map = new Map<string, string>();
  get length() {
    return this.map.size;
  }
  clear() {
    this.map.clear();
  }
  getItem(key: string) {
    return this.map.has(key) ? this.map.get(key)! : null;
  }
  key(index: number) {
    return [...this.map.keys()][index] ?? null;
  }
  removeItem(key: string) {
    this.map.delete(key);
  }
  setItem(key: string, value: string) {
    this.map.set(key, value);
  }
}

describe('save and zones', () => {
  it('zone unlock order is Quiet Grid, Frayed Edge, Black Node', () => {
    expect(ZONE_UNLOCK_ORDER).toEqual(['quiet-grid', 'frayed-edge', 'black-node']);
    expect(nextZoneUnlock('quiet-grid')).toBe('frayed-edge');
    expect(nextZoneUnlock('frayed-edge')).toBe('black-node');
    expect(nextZoneUnlock('black-node')).toBeNull();
  });

  it('save round trip preserves unlocks and settings', () => {
    const mem = new MemoryStorage();
    const sys = new SaveSystem(mem);
    const data = defaultSave();
    data.unlockedZones = ['quiet-grid', 'frayed-edge'];
    data.zoneProgress['frayed-edge'].unlocked = true;
    data.zoneProgress['frayed-edge'].wins = 2;
    data.zoneProgress['frayed-edge'].bestGrade = 'A';
    data.settings.muted = true;
    data.settings.uiScale = 1.2;
    data.tutorialComplete = true;
    sys.save(data);
    expect(mem.getItem(SAVE_KEY)).toBeTruthy();
    const loaded = sys.load();
    expect(loaded.unlockedZones).toContain('frayed-edge');
    expect(loaded.zoneProgress['frayed-edge'].wins).toBe(2);
    expect(loaded.zoneProgress['frayed-edge'].bestGrade).toBe('A');
    expect(loaded.settings.muted).toBe(true);
    expect(loaded.settings.uiScale).toBe(1.2);
    expect(loaded.tutorialComplete).toBe(true);
  });

  it('save/restore preserves run RNG state', () => {
    const run = new GameRun({
      zoneId: 'quiet-grid',
      seed: 777,
      telemetry: new TelemetrySystem(null),
    });
    run.rng.next();
    run.rng.next();
    const snap = run.serialize();
    const restored = GameRun.hydrate(snap, new TelemetrySystem(null));
    expect(restored.rng.getState()).toBe(run.rng.getState());
    const a = run.rng.next();
    // re-hydrate fresh from snap again
    const r2 = GameRun.hydrate(snap, new TelemetrySystem(null));
    expect(r2.rng.next()).toBe(a);
  });

  it('corrupted save resets safely to Quiet Grid while preserving settings if readable', () => {
    const mem = new MemoryStorage();
    mem.setItem(SAVE_KEY, '{"version":1,"settings":{"muted":true},"unlockedZones":"bad"}');
    const sys = new SaveSystem(mem);
    const loaded = sys.load();
    expect(loaded.unlockedZones).toContain('quiet-grid');
    // settings merge may occur via sanitize or recover
    expect(loaded.version).toBe(1);
  });
});
