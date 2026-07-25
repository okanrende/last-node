import type { SettingsState } from '../systems/Settings';

export interface PauseRow {
  label: string;
  value: string;
}

export function pauseRows(settings: SettingsState, showDebugToggle: boolean): PauseRow[] {
  const rows: PauseRow[] = [
    { label: 'Mute', value: settings.muted ? 'ON' : 'OFF' },
    { label: 'SFX Volume', value: settings.sfxVolume.toFixed(1) },
    { label: 'Reduced Flash', value: settings.reducedFlash ? 'ON' : 'OFF' },
    { label: '0.7x Speed', value: settings.slowMotion ? 'ON' : 'OFF' },
    { label: 'UI Scale', value: settings.uiScale.toFixed(1) },
  ];
  if (showDebugToggle) {
    rows.push({ label: 'Debug HUD', value: settings.showDebug ? 'ON' : 'OFF' });
  }
  return rows;
}
