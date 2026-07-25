import type { SettingsState } from '../systems/Settings';

/** Runtime Web Audio tones — no external files. */
export class Sfx {
  private ctx: AudioContext | null = null;
  private settings: SettingsState;

  constructor(settings: SettingsState) {
    this.settings = settings;
  }

  setSettings(s: SettingsState): void {
    this.settings = s;
  }

  private ensure(): AudioContext | null {
    if (this.settings.muted) return null;
    if (
      typeof AudioContext === 'undefined' &&
      typeof (window as any).webkitAudioContext === 'undefined'
    ) {
      return null;
    }
    if (!this.ctx) {
      const AC = AudioContext || (window as any).webkitAudioContext;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  private tone(freq: number, dur: number, type: OscillatorType = 'square', gain = 0.08): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.value = gain * this.settings.sfxVolume;
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  }

  waveStart(): void {
    this.tone(440, 0.08);
    setTimeout(() => this.tone(660, 0.1), 80);
  }

  waveClear(): void {
    this.tone(523, 0.1, 'triangle');
    setTimeout(() => this.tone(784, 0.15, 'triangle'), 100);
  }

  bossArrival(): void {
    this.tone(110, 0.25, 'sawtooth', 0.12);
    setTimeout(() => this.tone(82, 0.3, 'sawtooth', 0.1), 200);
  }

  cardPick(): void {
    this.tone(880, 0.08, 'sine');
  }

  reroll(): void {
    this.tone(330, 0.06);
    setTimeout(() => this.tone(440, 0.06), 60);
  }

  nodeHit(): void {
    this.tone(90, 0.12, 'square', 0.14);
  }

  tilePlace(): void {
    this.tone(600, 0.04, 'triangle', 0.06);
  }
}
