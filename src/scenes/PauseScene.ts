import Phaser from 'phaser';
import { COLORS } from '../data/colors';
import { getGameContext } from '../game/GameContext';

export class PauseScene extends Phaser.Scene {
  private settingsOnly = false;
  private from = 'Game';

  constructor() {
    super('Pause');
  }

  init(data: { from?: string; settingsOnly?: boolean }): void {
    this.from = data.from ?? 'Game';
    this.settingsOnly = Boolean(data.settingsOnly);
  }

  create(): void {
    const { width, height } = this.scale;
    const ctx = getGameContext();
    const g = this.add.graphics();
    g.fillStyle(0x0a1428, 0.9);
    g.fillRect(0, 0, width, height);

    this.add
      .text(width / 2, 48, this.settingsOnly ? 'SETTINGS' : 'PAUSED', {
        fontFamily: 'Courier New, monospace',
        fontSize: '22px',
        color: COLORS.brass,
      })
      .setOrigin(0.5);

    const s = ctx.save.settings;
    const rows: Array<{ label: string; toggle: () => void; value: () => string }> = [
      {
        label: 'Mute',
        value: () => (s.muted ? 'ON' : 'OFF'),
        toggle: () => {
          s.muted = !s.muted;
          ctx.sfx.setSettings(s);
        },
      },
      {
        label: 'SFX Volume',
        value: () => s.sfxVolume.toFixed(1),
        toggle: () => {
          s.sfxVolume = s.sfxVolume >= 1 ? 0.2 : Math.round((s.sfxVolume + 0.2) * 10) / 10;
          ctx.sfx.setSettings(s);
        },
      },
      {
        label: 'Reduced Flash',
        value: () => (s.reducedFlash ? 'ON' : 'OFF'),
        toggle: () => {
          s.reducedFlash = !s.reducedFlash;
        },
      },
      {
        label: '0.7x Speed',
        value: () => (s.slowMotion ? 'ON' : 'OFF'),
        toggle: () => {
          s.slowMotion = !s.slowMotion;
          if (ctx.run) ctx.run.speedMult = s.slowMotion ? 0.7 : 1;
        },
      },
      {
        label: 'UI Scale',
        value: () => s.uiScale.toFixed(1),
        toggle: () => {
          s.uiScale = s.uiScale >= 1.4 ? 0.8 : Math.round((s.uiScale + 0.2) * 10) / 10;
        },
      },
    ];

    if (!ctx.isProd) {
      rows.push({
        label: 'Debug HUD',
        value: () => (s.showDebug ? 'ON' : 'OFF'),
        toggle: () => {
          s.showDebug = !s.showDebug;
        },
      });
    }

    rows.forEach((row, i) => {
      const y = 100 + i * 44;
      const t = this.add
        .text(40, y, `${row.label}: ${row.value()}`, {
          fontFamily: 'Courier New, monospace',
          fontSize: '14px',
          color: COLORS.teal,
        })
        .setInteractive({ useHandCursor: true });
      t.on('pointerup', () => {
        row.toggle();
        ctx.saveSystem.save(ctx.save);
        t.setText(`${row.label}: ${row.value()}`);
      });
    });

    if (!this.settingsOnly) {
      this.add
        .text(width / 2, height - 100, 'RESUME', {
          fontFamily: 'Courier New, monospace',
          fontSize: '16px',
          color: COLORS.teal,
        })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true })
        .on('pointerup', () => {
          ctx.run?.setPaused(false);
          ctx.saveSystem.save(ctx.save);
          this.scene.stop();
          this.scene.resume('Game');
        });

      this.add
        .text(width / 2, height - 60, 'ABANDON RUN', {
          fontFamily: 'Courier New, monospace',
          fontSize: '14px',
          color: COLORS.danger,
        })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true })
        .on('pointerup', () => {
          ctx.run = null;
          ctx.save.activeRun = null;
          ctx.saveSystem.save(ctx.save);
          this.scene.stop('Game');
          this.scene.stop();
          this.scene.start('Menu');
        });
    } else {
      this.add
        .text(width / 2, height - 60, 'BACK', {
          fontFamily: 'Courier New, monospace',
          fontSize: '16px',
          color: COLORS.white,
        })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true })
        .on('pointerup', () => {
          ctx.saveSystem.save(ctx.save);
          this.scene.stop();
          if (this.from === 'Menu') this.scene.resume('Menu');
        });
    }

    if (!ctx.isProd) {
      this.add
        .text(width / 2, height - 140, 'COPY TELEMETRY', {
          fontFamily: 'Courier New, monospace',
          fontSize: '12px',
          color: COLORS.amber,
        })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true })
        .on('pointerup', async () => {
          const json = ctx.telemetry.exportJson();
          try {
            await navigator.clipboard.writeText(json);
          } catch {
            console.log(json);
          }
        });
    }
  }
}
