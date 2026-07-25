export interface SettingsState {
  muted: boolean;
  sfxVolume: number;
  reducedFlash: boolean;
  /** 0.7x gameplay speed */
  slowMotion: boolean;
  uiScale: number;
  showDebug: boolean;
}

export const DEFAULT_SETTINGS: SettingsState = {
  muted: false,
  sfxVolume: 0.6,
  reducedFlash: false,
  slowMotion: false,
  uiScale: 1,
  showDebug: false,
};
