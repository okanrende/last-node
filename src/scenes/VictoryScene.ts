import Phaser from 'phaser';
import { COLORS } from '../data/colors';
import { getGameContext } from '../game/GameContext';
import { drawTechnician } from '../ui/drawTechnician';

export class VictoryScene extends Phaser.Scene {
  private tech!: Phaser.GameObjects.Graphics;
  private t = 0;

  constructor() {
    super('Victory');
  }

  create(): void {
    const { width, height } = this.scale;
    this.cameras.main.setBackgroundColor(COLORS.navy);
    const ctx = getGameContext();
    const r = ctx.lastReport;

    this.add
      .text(width / 2, 60, 'RELAY STABILIZED', {
        fontFamily: 'Courier New, monospace',
        fontSize: '24px',
        color: COLORS.teal,
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, 100, `GRADE ${r?.grade ?? 'C'}`, {
        fontFamily: 'Courier New, monospace',
        fontSize: '32px',
        color: COLORS.brass,
      })
      .setOrigin(0.5);

    this.tech = this.add.graphics();
    this.events.on('update', (_: number, dt: number) => {
      this.t += dt / 1000;
      drawTechnician(this.tech, width / 2, height * 0.38, 60, 'cast', this.t);
    });

    const lines = r
      ? [
          `Zone: ${r.zone}`,
          `Seed: ${r.seed}`,
          `HP: ${Math.ceil(r.hpRemaining)}`,
          `Duration: ${(r.durationSec / 60).toFixed(1)} min`,
          `Energy +${r.energyGained} / -${r.energySpent}`,
          `Cards: ${r.cardsChosen.join(', ')}`,
          `Rerolls: ${r.rerolls}`,
          `Static TTK: ${r.bossTtk.static?.toFixed(1) ?? '—'}s`,
          `Cascade TTK: ${r.bossTtk.cascade?.toFixed(1) ?? '—'}s`,
        ]
      : [];

    lines.forEach((line, i) => {
      this.add
        .text(width / 2, height * 0.55 + i * 18, line, {
          fontFamily: 'Courier New, monospace',
          fontSize: '12px',
          color: COLORS.white,
        })
        .setOrigin(0.5);
    });

    this.add
      .text(width / 2, height - 40, 'CONTINUE', {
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
  }
}
