import Phaser from 'phaser';
import { COLORS } from '../data/colors';
import { getGameContext } from '../game/GameContext';

export class GameOverScene extends Phaser.Scene {
  constructor() {
    super('GameOver');
  }

  create(): void {
    const { width, height } = this.scale;
    this.cameras.main.setBackgroundColor(COLORS.navy);
    const ctx = getGameContext();
    const r = ctx.lastReport;

    this.add
      .text(width / 2, 80, 'NODE OFFLINE', {
        fontFamily: 'Courier New, monospace',
        fontSize: '28px',
        color: COLORS.danger,
      })
      .setOrigin(0.5);

    const lines = r
      ? [
          `Zone: ${r.zone}`,
          `Seed: ${r.seed}`,
          `Duration: ${(r.durationSec / 60).toFixed(1)} min`,
          `Energy +${r.energyGained} / -${r.energySpent}`,
          `Cards: ${r.cardsChosen.join(', ') || '—'}`,
          `Rerolls: ${r.rerolls}`,
        ]
      : ['No report'];

    lines.forEach((line, i) => {
      this.add
        .text(width / 2, 140 + i * 24, line, {
          fontFamily: 'Courier New, monospace',
          fontSize: '13px',
          color: COLORS.white,
        })
        .setOrigin(0.5);
    });

    this.add
      .text(width / 2, height - 80, 'TRY AGAIN', {
        fontFamily: 'Courier New, monospace',
        fontSize: '16px',
        color: COLORS.teal,
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true })
      .on('pointerup', () => {
        ctx.run = null;
        this.scene.start('ZoneSelect');
      });

    this.add
      .text(width / 2, height - 40, 'MENU', {
        fontFamily: 'Courier New, monospace',
        fontSize: '14px',
        color: COLORS.brass,
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true })
      .on('pointerup', () => {
        ctx.run = null;
        this.scene.start('Menu');
      });
  }
}
