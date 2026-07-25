import Phaser from 'phaser';
import { COLORS } from '../data/colors';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    this.cameras.main.setBackgroundColor(COLORS.navy);
    const { width, height } = this.scale;
    const text = this.add
      .text(width / 2, height / 2, 'LAST NODE: 32x32', {
        fontFamily: 'Courier New, monospace',
        fontSize: '22px',
        color: COLORS.teal,
      })
      .setOrigin(0.5);
    this.tweens.add({
      targets: text,
      alpha: { from: 0.3, to: 1 },
      duration: 600,
      yoyo: true,
      repeat: 1,
      onComplete: () => this.scene.start('Menu'),
    });
  }
}
