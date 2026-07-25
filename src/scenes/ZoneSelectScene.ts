import Phaser from 'phaser';
import { COLORS } from '../data/colors';
import { ZONE_DEFS, ZONE_UNLOCK_ORDER, type ZoneId } from '../data/zones';
import { getGameContext } from '../game/GameContext';
import { GameRun } from '../systems/GameRun';

export class ZoneSelectScene extends Phaser.Scene {
  constructor() {
    super('ZoneSelect');
  }

  create(): void {
    const { width, height } = this.scale;
    this.cameras.main.setBackgroundColor(COLORS.navy);
    const ctx = getGameContext();

    this.add
      .text(width / 2, 40, 'SELECT ZONE', {
        fontFamily: 'Courier New, monospace',
        fontSize: '22px',
        color: COLORS.brass,
      })
      .setOrigin(0.5);

    ZONE_UNLOCK_ORDER.forEach((id, i) => {
      const def = ZONE_DEFS[id];
      const unlocked = ctx.save.unlockedZones.includes(id);
      const prog = ctx.save.zoneProgress[id];
      const y = 110 + i * 120;
      const g = this.add.graphics();
      g.fillStyle(
        Phaser.Display.Color.HexStringToColor(unlocked ? COLORS.navyLight : COLORS.charcoal).color,
        1,
      );
      g.lineStyle(
        2,
        Phaser.Display.Color.HexStringToColor(unlocked ? COLORS.teal : COLORS.wall).color,
        1,
      );
      g.fillRoundedRect(24, y, width - 48, 100, 6);
      g.strokeRoundedRect(24, y, width - 48, 100, 6);

      this.add.text(40, y + 16, def.name, {
        fontFamily: 'Courier New, monospace',
        fontSize: '18px',
        color: unlocked ? COLORS.teal : '#666666',
      });
      this.add.text(40, y + 44, def.description, {
        fontFamily: 'Courier New, monospace',
        fontSize: '11px',
        color: COLORS.white,
        wordWrap: { width: width - 80 },
      });
      this.add.text(
        40,
        y + 72,
        unlocked ? `Wins: ${prog.wins}  Best: ${prog.bestGrade ?? '—'}` : 'LOCKED',
        {
          fontFamily: 'Courier New, monospace',
          fontSize: '11px',
          color: COLORS.brass,
        },
      );

      if (unlocked) {
        const zone = this.add
          .zone(width / 2, y + 50, width - 48, 100)
          .setInteractive({ useHandCursor: true });
        zone.on('pointerup', () => this.startZone(id));
      }
    });

    this.add
      .text(width / 2, height - 40, '← BACK', {
        fontFamily: 'Courier New, monospace',
        fontSize: '14px',
        color: COLORS.white,
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true })
      .on('pointerup', () => this.scene.start('Menu'));
  }

  private startZone(zoneId: ZoneId): void {
    const ctx = getGameContext();
    ctx.run = new GameRun({
      zoneId,
      telemetry: ctx.telemetry,
    });
    ctx.pendingZone = zoneId;
    ctx.save.activeRun = null;
    ctx.saveSystem.save(ctx.save);
    ctx.sfx.waveStart();
    this.scene.start('Game');
  }
}
