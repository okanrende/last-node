import Phaser from 'phaser';
import { COLORS } from '../data/colors';
import { getGameContext } from '../game/GameContext';
import { stackIncrement, stackTotal, type CardId } from '../data/cards';
import { rerollCost } from '../systems/UpgradeSystem';
import { buildMods } from '../systems/UpgradeSystem';

/**
 * Overlay-style card pick rendered as a scene on top of Game.
 * Game scene pauses simulation while this is active via run.phase.
 */
export class CardPickScene extends Phaser.Scene {
  constructor() {
    super('CardPick');
  }

  create(): void {
    const ctx = getGameContext();
    const run = ctx.run;
    if (!run || !run.offer) {
      this.scene.stop();
      return;
    }

    const { width, height } = this.scale;
    const overlay = this.add.graphics();
    overlay.fillStyle(0x0a1428, 0.85);
    overlay.fillRect(0, 0, width, height);

    this.add
      .text(width / 2, 28, `WAVE ${run.wave} CLEAR — PICK ONE`, {
        fontFamily: 'Courier New, monospace',
        fontSize: '14px',
        color: COLORS.brass,
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, 50, `Auto-pick in ${Math.ceil(run.cardTimer)}s`, {
        fontFamily: 'Courier New, monospace',
        fontSize: '11px',
        color: COLORS.white,
      })
      .setOrigin(0.5)
      .setName('timer');

    const mods = buildMods(run.cards);
    const cost = rerollCost(mods);

    run.offer.cards.forEach((card, i) => {
      const y = 80 + i * 145;
      this.drawCard(24, y, width - 48, 130, card.id, () => {
        run.pickCard(card.id);
        ctx.sfx.cardPick();
        this.persist(ctx);
        this.scene.stop();
        this.scene.resume('Game');
      });
    });

    const rerollLabel = run.offer.rerollUsed ? 'REROLL USED' : `REROLL (${cost} energy)`;
    const reroll = this.add
      .text(width / 2, height - 36, rerollLabel, {
        fontFamily: 'Courier New, monospace',
        fontSize: '13px',
        color: run.offer.rerollUsed ? '#666' : COLORS.teal,
      })
      .setOrigin(0.5);

    if (!run.offer.rerollUsed) {
      reroll.setInteractive({ useHandCursor: true }).on('pointerup', () => {
        if (run.tryReroll()) {
          ctx.sfx.reroll();
          this.scene.restart();
        }
      });
    }

    this.events.on('update', (_time: number, delta: number) => {
      // Game scene is paused during card pick — drive the run timer here.
      if (run.phase === 'card_pick') {
        run.update(delta / 1000);
      }
      const t = this.children.getByName('timer') as Phaser.GameObjects.Text | null;
      if (t && run.phase === 'card_pick') {
        t.setText(`Auto-pick in ${Math.ceil(run.cardTimer)}s`);
      }
      if (run.phase !== 'card_pick') {
        this.scene.stop();
        this.scene.resume('Game');
      }
    });
  }

  private drawCard(
    x: number,
    y: number,
    w: number,
    h: number,
    id: CardId,
    onPick: () => void,
  ): void {
    const ctx = getGameContext();
    const run = ctx.run!;
    const card = run.offer!.cards.find((c) => c.id === id)!;
    const stacks = run.cards.getStacks(id);
    const nextStacks = Math.min(stacks + 1, 3);
    const base = card.effects[0]?.value ?? 0;
    const nextInc = stackIncrement(base, nextStacks);
    const nextTotal = stackTotal(base, nextStacks);

    const g = this.add.graphics();
    g.fillStyle(Phaser.Display.Color.HexStringToColor(COLORS.navyLight).color, 1);
    g.lineStyle(2, Phaser.Display.Color.HexStringToColor(COLORS.brass).color, 1);
    g.fillRoundedRect(x, y, w, h, 6);
    g.strokeRoundedRect(x, y, w, h, 6);

    this.add.text(x + 12, y + 10, card.name, {
      fontFamily: 'Courier New, monospace',
      fontSize: '15px',
      color: COLORS.teal,
    });
    this.add.text(x + 12, y + 32, `${card.family}  ·  copies ${stacks}/3`, {
      fontFamily: 'Courier New, monospace',
      fontSize: '11px',
      color: COLORS.brass,
    });
    this.add.text(x + 12, y + 52, card.summary, {
      fontFamily: 'Courier New, monospace',
      fontSize: '12px',
      color: COLORS.white,
      wordWrap: { width: w - 24 },
    });
    const trade = card.tradeoff ?? (card.highRisk ? 'HIGH RISK' : '');
    if (trade) {
      this.add.text(x + 12, y + 88, trade, {
        fontFamily: 'Courier New, monospace',
        fontSize: '11px',
        color: COLORS.danger,
      });
    }
    this.add.text(
      x + 12,
      y + 108,
      `Next stack total: ${nextTotal.toFixed(2)} (Δ ${nextInc.toFixed(2)})`,
      {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        color: COLORS.amber,
      },
    );

    this.add
      .zone(x + w / 2, y + h / 2, w, h)
      .setInteractive({ useHandCursor: true })
      .on('pointerup', onPick);
  }

  private persist(ctx: ReturnType<typeof getGameContext>): void {
    if (!ctx.run) return;
    ctx.save.activeRun = {
      version: 1,
      ...(ctx.run.serialize() as object),
    } as never;
    ctx.saveSystem.save(ctx.save);
  }
}
