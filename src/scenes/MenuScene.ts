import Phaser from 'phaser';
import { COLORS } from '../data/colors';
import { drawTechnician } from '../ui/drawTechnician';
import { getGameContext } from '../game/GameContext';

export class MenuScene extends Phaser.Scene {
  private tech!: Phaser.GameObjects.Graphics;
  private t = 0;

  constructor() {
    super('Menu');
  }

  create(): void {
    const { width, height } = this.scale;
    this.cameras.main.setBackgroundColor(COLORS.navy);

    // Atmospheric gradient-like bands
    const bg = this.add.graphics();
    bg.fillStyle(Phaser.Display.Color.HexStringToColor(COLORS.navyMid).color, 0.5);
    bg.fillRect(0, height * 0.35, width, height * 0.4);

    this.add
      .text(width / 2, height * 0.12, 'LAST NODE', {
        fontFamily: 'Courier New, monospace',
        fontSize: '36px',
        color: COLORS.teal,
        fontStyle: 'bold',
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, height * 0.19, '32×32', {
        fontFamily: 'Courier New, monospace',
        fontSize: '18px',
        color: COLORS.brass,
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, height * 0.26, 'Hold the collapsing planetary relay.', {
        fontFamily: 'Courier New, monospace',
        fontSize: '12px',
        color: COLORS.white,
        align: 'center',
        wordWrap: { width: width * 0.85 },
      })
      .setOrigin(0.5);

    this.tech = this.add.graphics();
    this.events.on('update', (_: number, dt: number) => {
      this.t += dt / 1000;
      drawTechnician(this.tech, width / 2, height * 0.48, 70, 'idle', this.t);
    });

    this.makeButton(width / 2, height * 0.72, 'START RUN', () => {
      this.scene.start('ZoneSelect');
    });

    const ctx = getGameContext();
    if (ctx.save.activeRun) {
      this.makeButton(width / 2, height * 0.82, 'CONTINUE', () => {
        this.scene.start('Game');
      });
    }

    this.makeButton(width / 2, height * 0.92, 'SETTINGS', () => {
      this.scene.launch('Pause', { from: 'Menu', settingsOnly: true });
    });
  }

  private makeButton(x: number, y: number, label: string, onClick: () => void): void {
    const g = this.add.graphics();
    const w = 200;
    const h = 40;
    g.fillStyle(Phaser.Display.Color.HexStringToColor(COLORS.navyLight).color, 1);
    g.lineStyle(2, Phaser.Display.Color.HexStringToColor(COLORS.brass).color, 1);
    g.fillRoundedRect(x - w / 2, y - h / 2, w, h, 4);
    g.strokeRoundedRect(x - w / 2, y - h / 2, w, h, 4);
    const t = this.add
      .text(x, y, label, {
        fontFamily: 'Courier New, monospace',
        fontSize: '14px',
        color: COLORS.teal,
      })
      .setOrigin(0.5);
    const zone = this.add.zone(x, y, w, h).setInteractive({ useHandCursor: true });
    zone.on('pointerup', onClick);
    void t;
  }
}
