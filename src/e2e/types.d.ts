import type { LnHarness } from './Harness';
import type Phaser from 'phaser';

declare global {
  interface Window {
    __LN__?: LnHarness;
    __LN_GAME__?: Phaser.Game;
  }
}

export {};
