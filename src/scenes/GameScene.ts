import Phaser from 'phaser';
import { COLORS } from '../data/colors';
import { TUNING_HYPOTHESIS } from '../data/tuning';
import { TOOLBAR_TILES, TILE_DEFS, type TileId } from '../data/tiles';
import { ENEMY_DEFS } from '../data/enemies';
import { getGameContext } from '../game/GameContext';
import { GameRun } from '../systems/GameRun';
import { drawTechnician } from '../ui/drawTechnician';
import type { ActiveRunSnapshot } from '../core/SaveSystem';

export class GameScene extends Phaser.Scene {
  private run!: GameRun;
  private gridG!: Phaser.GameObjects.Graphics;
  private entityG!: Phaser.GameObjects.Graphics;
  private fxG!: Phaser.GameObjects.Graphics;
  private techG!: Phaser.GameObjects.Graphics;
  private hudText!: Phaser.GameObjects.Text;
  private toast!: Phaser.GameObjects.Text;
  private toolbarLabels: Phaser.GameObjects.Text[] = [];
  private cell = 10;
  private gridOriginX = 0;
  private gridOriginY = 0;
  private longPress?: Phaser.Time.TimerEvent;
  private touchStart?: { x: number; y: number; cellX: number; cellY: number };
  private cardLaunched = false;
  private animT = 0;
  private pose: 'idle' | 'run' | 'cast' = 'idle';

  constructor() {
    super('Game');
  }

  create(): void {
    const ctx = getGameContext();
    if (ctx.save.activeRun && !ctx.run) {
      ctx.run = GameRun.hydrate(
        ctx.save.activeRun as unknown as Record<string, unknown>,
        ctx.telemetry,
      );
    }
    if (!ctx.run) {
      this.scene.start('ZoneSelect');
      return;
    }
    this.run = ctx.run;
    this.run.speedMult = ctx.save.settings.slowMotion ? 0.7 : 1;
    this.cardLaunched = false;

    this.cameras.main.setBackgroundColor(COLORS.navy);
    this.computeLayout();

    this.gridG = this.add.graphics();
    this.entityG = this.add.graphics();
    this.fxG = this.add.graphics();
    this.techG = this.add.graphics();
    this.hudText = this.add.text(8, 6, '', {
      fontFamily: 'Courier New, monospace',
      fontSize: `${Math.round(12 * ctx.save.settings.uiScale)}px`,
      color: COLORS.white,
    });
    this.toast = this.add
      .text(this.scale.width / 2, this.gridOriginY - 8, '', {
        fontFamily: 'Courier New, monospace',
        fontSize: '14px',
        color: COLORS.teal,
      })
      .setOrigin(0.5, 1);

    this.buildToolbar();
    this.drawGrid();
    this.bindInput();

    this.toast.setText(`WAVE ${this.run.wave} — PREP`);
    this.time.delayedCall(2000, () => this.toast.setText(''));

    this.events.on('resume', () => {
      this.cardLaunched = false;
    });
  }

  private computeLayout(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    const top = h * TUNING_HYPOTHESIS.hudTopRatio;
    const gridArea = h * TUNING_HYPOTHESIS.gridRatio;
    this.cell = Math.floor(Math.min(w, gridArea) / TUNING_HYPOTHESIS.gridSize);
    const gridPx = this.cell * TUNING_HYPOTHESIS.gridSize;
    this.gridOriginX = Math.floor((w - gridPx) / 2);
    this.gridOriginY = Math.floor(top + (gridArea - gridPx) / 2);
  }

  private buildToolbar(): void {
    const ctx = getGameContext();
    const w = this.scale.width;
    const h = this.scale.height;
    const top = h * (TUNING_HYPOTHESIS.hudTopRatio + TUNING_HYPOTHESIS.gridRatio);
    const btnW = Math.floor((w - 16) / 4);
    const btnH = Math.floor((h - top - 8) / 2);

    TOOLBAR_TILES.forEach((tile, i) => {
      const col = i % 4;
      const row = Math.floor(i / 4);
      const x = 8 + col * btnW;
      const y = top + 4 + row * btnH;
      const g = this.add.graphics();
      const selected = this.run.placement.selected === tile;
      g.fillStyle(
        Phaser.Display.Color.HexStringToColor(selected ? COLORS.navyLight : COLORS.charcoal).color,
        1,
      );
      g.lineStyle(
        2,
        Phaser.Display.Color.HexStringToColor(selected ? COLORS.teal : COLORS.brass).color,
        1,
      );
      g.fillRoundedRect(x, y, btnW - 4, btnH - 4, 3);
      g.strokeRoundedRect(x, y, btnW - 4, btnH - 4, 3);
      g.setData('tile', tile);
      g.setData('baseX', x);
      g.setData('baseY', y);

      const label = this.add
        .text(x + (btnW - 4) / 2, y + (btnH - 4) / 2, `${i + 1}:${TILE_DEFS[tile].label}`, {
          fontFamily: 'Courier New, monospace',
          fontSize: `${Math.round(10 * ctx.save.settings.uiScale)}px`,
          color: TILE_DEFS[tile].helpsEnemies ? COLORS.amber : COLORS.white,
          align: 'center',
        })
        .setOrigin(0.5);
      this.toolbarLabels.push(label);

      this.add
        .zone(x + (btnW - 4) / 2, y + (btnH - 4) / 2, btnW - 4, btnH - 4)
        .setInteractive({ useHandCursor: true })
        .on('pointerup', () => {
          this.run.placement.setSelected(tile);
          this.scene.restart();
        });
    });

    this.add
      .text(w - 8, 8, '❚❚', {
        fontFamily: 'Courier New, monospace',
        fontSize: '16px',
        color: COLORS.brass,
      })
      .setOrigin(1, 0)
      .setInteractive({ useHandCursor: true })
      .on('pointerup', () => this.openPause());
  }

  private bindInput(): void {
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (p.y < this.gridOriginY || p.y > this.gridOriginY + this.cell * 32) return;
      const cell = this.screenToCell(p.x, p.y);
      if (!cell) return;
      this.touchStart = { x: p.x, y: p.y, cellX: cell.x, cellY: cell.y };
      this.run.placement.setMagnifier(p.x, p.y - 48, cell.x, cell.y);
      this.run.placement.setPreview(cell.x, cell.y, this.run.grid, this.run.activeSpawnPoints);
      this.longPress = this.time.delayedCall(450, () => {
        if (this.touchStart) {
          this.run.tryRemove(this.touchStart.cellX, this.touchStart.cellY);
          this.touchStart = undefined;
          this.run.placement.clearMagnifier();
        }
      });
    });

    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!this.touchStart) return;
      const cell = this.screenToCell(p.x, p.y);
      if (!cell) return;
      this.run.placement.setMagnifier(p.x, p.y - 48, cell.x, cell.y);
      this.run.placement.setPreview(cell.x, cell.y, this.run.grid, this.run.activeSpawnPoints);
      this.touchStart.cellX = cell.x;
      this.touchStart.cellY = cell.y;
    });

    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (this.longPress) {
        this.longPress.remove(false);
        this.longPress = undefined;
      }
      if (!this.touchStart) {
        this.run.placement.clearMagnifier();
        return;
      }
      const { cellX, cellY } = this.touchStart;
      this.touchStart = undefined;
      this.run.placement.clearMagnifier();

      const cell = this.run.grid.get(cellX, cellY);
      if (cell?.tile === 'beacon' && p.leftButtonReleased()) {
        if (this.run.tryActivateBeacon(cellX, cellY)) return;
      }
      if (p.rightButtonReleased()) {
        this.run.tryRemove(cellX, cellY);
        return;
      }
      if (this.run.tryPlace(cellX, cellY)) {
        getGameContext().sfx.tilePlace();
      }
    });

    // Desktop keys
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
      if (e.code.startsWith('Digit')) {
        const n = Number(e.key);
        if (n >= 1 && n <= 8) {
          this.run.placement.setSelected(TOOLBAR_TILES[n - 1]!);
          this.scene.restart();
        }
      }
      if (e.code === 'Space') {
        e.preventDefault();
        this.run.setPaused(!this.run.paused);
      }
      if (e.code === 'Escape') this.openPause();

      const ctx = getGameContext();
      if (!ctx.isProd && ctx.save.settings.showDebug) {
        if (e.key === 'F1') this.run.debugAdvanceWave();
        if (e.key === 'F2') this.run.debugSpawnBoss('static');
        if (e.key === 'F3') this.run.debugGrantEnergy(3);
        if (e.key === 'F4') this.run.debugSetHp(this.run.node.maxHp);
      }
    });
  }

  private openPause(): void {
    this.run.setPaused(true);
    this.persist();
    this.scene.pause();
    this.scene.launch('Pause', { from: 'Game' });
  }

  private screenToCell(sx: number, sy: number): { x: number; y: number } | null {
    const x = Math.floor((sx - this.gridOriginX) / this.cell);
    const y = Math.floor((sy - this.gridOriginY) / this.cell);
    if (!this.run.grid.inBounds(x, y)) return null;
    return { x, y };
  }

  private cellToScreen(x: number, y: number): { x: number; y: number } {
    return {
      x: this.gridOriginX + x * this.cell + this.cell / 2,
      y: this.gridOriginY + y * this.cell + this.cell / 2,
    };
  }

  update(_: number, delta: number): void {
    const ctx = getGameContext();
    const dt = delta / 1000;
    this.animT += dt;

    if (ctx.harnessDriving) {
      // E2E harness owns simulation stepping; still render + handle outcomes.
    } else if (this.run.phase === 'card_pick' && !this.cardLaunched) {
      this.cardLaunched = true;
      ctx.sfx.waveClear();
      this.persist();
      this.scene.pause();
      this.scene.launch('CardPick');
      return;
    } else {
      this.run.update(dt);
    }

    if (this.run.phase === 'victory') {
      ctx.lastReport = this.run.report();
      this.applyVictoryUnlock();
      this.persist(true);
      this.scene.start('Victory');
      return;
    }
    if (this.run.phase === 'defeat') {
      ctx.lastReport = this.run.report();
      this.persist(true);
      ctx.sfx.nodeHit();
      this.scene.start('GameOver');
      return;
    }

    this.drawGrid();
    this.drawEntities();
    this.updateHud();

    // Technician pose
    this.pose = this.run.projectiles.some((p) => !p.isBossShot)
      ? 'cast'
      : this.run.phase === 'wave'
        ? 'run'
        : 'idle';
    const np = this.cellToScreen(this.run.node.x, this.run.node.y);
    drawTechnician(this.techG, np.x, np.y, this.cell * 1.6, this.pose, this.animT);
  }

  private drawGrid(): void {
    const g = this.gridG;
    g.clear();
    const size = this.run.grid.size;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const cell = this.run.grid.get(x, y)!;
        const px = this.gridOriginX + x * this.cell;
        const py = this.gridOriginY + y * this.cell;
        const color = this.tileColor(cell.tile);
        g.fillStyle(color, 1);
        g.fillRect(px, py, this.cell - 1, this.cell - 1);

        // Shape identifiers for tiles
        this.drawTileShape(g, cell.tile, px, py, cell.beaconActive > 0);

        if (cell.tile === 'wall') {
          g.lineStyle(1, Phaser.Display.Color.HexStringToColor(COLORS.brass).color, 0.6);
          g.strokeRect(px + 1, py + 1, this.cell - 3, this.cell - 3);
        }
      }
    }

    // Confirm highlight
    const hl = this.run.placement.confirmHighlight;
    if (hl) {
      g.lineStyle(2, Phaser.Display.Color.HexStringToColor(COLORS.teal).color, 1);
      g.strokeRect(
        this.gridOriginX + hl.x * this.cell,
        this.gridOriginY + hl.y * this.cell,
        this.cell - 1,
        this.cell - 1,
      );
    }

    // Magnifier
    const mag = this.run.placement.magnifier;
    if (mag) {
      const m = this.cell * 2.2;
      g.fillStyle(Phaser.Display.Color.HexStringToColor(COLORS.navyMid).color, 0.9);
      g.fillCircle(mag.screenX, mag.screenY, m);
      g.lineStyle(2, Phaser.Display.Color.HexStringToColor(COLORS.teal).color, 1);
      g.strokeCircle(mag.screenX, mag.screenY, m);
      g.fillStyle(this.tileColor(this.run.placement.selected), 1);
      g.fillRect(mag.screenX - this.cell / 2, mag.screenY - this.cell / 2, this.cell, this.cell);
    }

    // Debug coords
    const ctx = getGameContext();
    if (!ctx.isProd && ctx.save.settings.showDebug) {
      // light grid labels every 8
    }
  }

  private tileColor(tile: TileId): number {
    const map: Record<TileId, string> = {
      floor: COLORS.floor,
      wall: COLORS.wall,
      spike: COLORS.spike,
      slow: COLORS.slow,
      redirect: COLORS.redirect,
      booster: COLORS.booster,
      beacon: COLORS.beacon,
      hazard: COLORS.hazard,
    };
    return Phaser.Display.Color.HexStringToColor(map[tile]).color;
  }

  private drawTileShape(
    g: Phaser.GameObjects.Graphics,
    tile: TileId,
    px: number,
    py: number,
    beaconOn: boolean,
  ): void {
    const c = this.cell;
    const cx = px + c / 2;
    const cy = py + c / 2;
    const ink = Phaser.Display.Color.HexStringToColor(COLORS.white).color;
    g.lineStyle(1, ink, 0.7);
    g.fillStyle(ink, 0.35);
    switch (TILE_DEFS[tile].shape) {
      case 'triangle':
        g.fillTriangle(cx, py + 2, px + 2, py + c - 2, px + c - 2, py + c - 2);
        break;
      case 'circle':
        g.strokeCircle(cx, cy, c * 0.28);
        break;
      case 'arrow':
        g.lineBetween(px + 2, cy, px + c - 2, cy);
        g.lineBetween(px + c - 2, cy, cx, py + 2);
        g.lineBetween(px + c - 2, cy, cx, py + c - 2);
        break;
      case 'diamond':
        g.strokePoints(
          [
            new Phaser.Geom.Point(cx, py + 2),
            new Phaser.Geom.Point(px + c - 2, cy),
            new Phaser.Geom.Point(cx, py + c - 2),
            new Phaser.Geom.Point(px + 2, cy),
          ],
          true,
        );
        break;
      case 'star':
        g.fillCircle(cx, cy, c * 0.18);
        if (beaconOn) {
          g.lineStyle(1, Phaser.Display.Color.HexStringToColor(COLORS.teal).color, 1);
          g.strokeCircle(cx, cy, c * 0.4);
        }
        break;
      case 'hex':
        g.strokeRect(px + 3, py + 3, c - 6, c - 6);
        break;
      default:
        break;
    }
  }

  private drawEntities(): void {
    const g = this.entityG;
    const fx = this.fxG;
    g.clear();
    fx.clear();

    // Node pedestal under technician
    const np = this.cellToScreen(this.run.node.x, this.run.node.y);
    g.lineStyle(2, Phaser.Display.Color.HexStringToColor(COLORS.brass).color, 1);
    g.strokeCircle(np.x, np.y, this.cell * 0.45);

    for (const e of this.run.enemies) {
      if (!e.alive && !e.isDecoy) continue;
      const p = this.cellToScreen(e.x, e.y);
      const def = ENEMY_DEFS[e.type];
      const col = e.isDecoy
        ? Phaser.Display.Color.HexStringToColor(COLORS.teal).color
        : Phaser.Display.Color.HexStringToColor(COLORS.amber).color;
      g.fillStyle(col, e.isDecoy ? 0.5 : 1);
      this.drawEnemyShape(g, def.shape, p.x, p.y, this.cell * 0.35);
    }

    for (const p of this.run.projectiles) {
      const col = p.isBossShot
        ? Phaser.Display.Color.HexStringToColor(COLORS.danger).color
        : Phaser.Display.Color.HexStringToColor(COLORS.teal).color;
      const sp = this.cellToScreen(p.x, p.y);
      g.fillStyle(col, 1);
      if (p.shape === 'bar') {
        g.fillRect(sp.x - 4, sp.y - 1, 8, 2);
        // non-color cue: tick marks
        g.fillRect(sp.x - 4, sp.y - 3, 2, 6);
      } else if (p.shape === 'diamond') {
        g.fillTriangle(sp.x, sp.y - 4, sp.x + 3, sp.y, sp.x, sp.y + 4);
        g.fillTriangle(sp.x, sp.y - 4, sp.x - 3, sp.y, sp.x, sp.y + 4);
      } else {
        g.fillCircle(sp.x, sp.y, 2);
      }
    }

    // Bosses
    if (this.run.staticBoss?.alive) {
      const b = this.run.staticBoss;
      const x = this.gridOriginX + b.x * this.cell;
      const y = this.gridOriginY + b.y * this.cell;
      g.fillStyle(Phaser.Display.Color.HexStringToColor(COLORS.amber).color, 0.85);
      g.fillRect(x, y, b.size * this.cell, b.size * this.cell);
      g.lineStyle(2, Phaser.Display.Color.HexStringToColor(COLORS.white).color, 1);
      // shape cue: concentric squares (not color-only)
      g.strokeRect(x + 2, y + 2, b.size * this.cell - 4, b.size * this.cell - 4);
      g.strokeRect(x + 6, y + 6, b.size * this.cell - 12, b.size * this.cell - 12);

      if (b.state === 'TELEGRAPH_PULSE' || b.state === 'PULSE') {
        const reduced = getGameContext().save.settings.reducedFlash;
        fx.lineStyle(
          2,
          Phaser.Display.Color.HexStringToColor(COLORS.teal).color,
          reduced ? 0.4 : 0.9,
        );
        fx.strokeCircle(
          x + (b.size * this.cell) / 2,
          y + (b.size * this.cell) / 2,
          b.telegraphPulseRadius * this.cell,
        );
        // motion rings as shape cue
        fx.strokeCircle(
          x + (b.size * this.cell) / 2,
          y + (b.size * this.cell) / 2,
          Math.max(4, b.telegraphPulseRadius * this.cell - 6),
        );
      }
      if (b.dischargeLine && (b.state === 'TELEGRAPH_DISCHARGE' || b.state === 'DISCHARGE')) {
        fx.lineStyle(2, Phaser.Display.Color.HexStringToColor(COLORS.danger).color, 1);
        for (let i = 1; i < b.dischargeLine.length; i++) {
          const a = b.dischargeLine[i - 1]!;
          const c = b.dischargeLine[i]!;
          // dashed shape cue
          if (i % 2 === 0) continue;
          fx.lineBetween(
            this.gridOriginX + a.x * this.cell + this.cell / 2,
            this.gridOriginY + a.y * this.cell + this.cell / 2,
            this.gridOriginX + c.x * this.cell + this.cell / 2,
            this.gridOriginY + c.y * this.cell + this.cell / 2,
          );
        }
      }
    }

    if (this.run.cascadeBoss?.alive) {
      const b = this.run.cascadeBoss;
      const x = this.gridOriginX + b.x * this.cell;
      const y = this.gridOriginY + b.y * this.cell;
      g.fillStyle(Phaser.Display.Color.HexStringToColor(COLORS.danger).color, 0.8);
      g.fillRect(x, y, b.size * this.cell, b.size * this.cell);
      // chevron pattern shape cue
      g.lineStyle(2, Phaser.Display.Color.HexStringToColor(COLORS.white).color, 1);
      for (let i = 0; i < 3; i++) {
        const yy = y + 6 + i * 8;
        g.lineBetween(x + 4, yy, x + b.size * this.cell - 4, yy + 4);
      }
      for (const ray of b.rays) {
        const len = 10 * this.cell;
        const cx = x + (b.size * this.cell) / 2;
        const cy = y + (b.size * this.cell) / 2;
        fx.lineStyle(
          ray.style === 'solid' ? 3 : 2,
          Phaser.Display.Color.HexStringToColor(COLORS.amber).color,
          ray.telegraphing ? 0.7 : 1,
        );
        // pattern by style for non-color telegraph
        if (ray.style === 'dashed') {
          for (let s = 0; s < 8; s++) {
            if (s % 2) continue;
            const t0 = s / 8;
            const t1 = (s + 1) / 8;
            fx.lineBetween(
              cx + Math.cos(ray.angle) * len * t0,
              cy + Math.sin(ray.angle) * len * t0,
              cx + Math.cos(ray.angle) * len * t1,
              cy + Math.sin(ray.angle) * len * t1,
            );
          }
        } else if (ray.style === 'chevron') {
          fx.lineBetween(cx, cy, cx + Math.cos(ray.angle) * len, cy + Math.sin(ray.angle) * len);
          const ex = cx + Math.cos(ray.angle) * len * 0.5;
          const ey = cy + Math.sin(ray.angle) * len * 0.5;
          fx.lineBetween(
            ex,
            ey,
            ex + Math.cos(ray.angle + 2.5) * 8,
            ey + Math.sin(ray.angle + 2.5) * 8,
          );
        } else {
          fx.lineBetween(cx, cy, cx + Math.cos(ray.angle) * len, cy + Math.sin(ray.angle) * len);
        }
      }
      if (b.denialActive || b.denialTelegraphTimer > 0) {
        fx.lineStyle(2, Phaser.Display.Color.HexStringToColor(COLORS.danger).color, 0.8);
        fx.strokeCircle(x + (b.size * this.cell) / 2, y + (b.size * this.cell) / 2, 3 * this.cell);
        // hash marks
        fx.lineBetween(x, y, x + b.size * this.cell, y + b.size * this.cell);
      }
    }
  }

  private drawEnemyShape(
    g: Phaser.GameObjects.Graphics,
    shape: string,
    x: number,
    y: number,
    r: number,
  ): void {
    switch (shape) {
      case 'triangle':
        g.fillTriangle(x, y - r, x - r, y + r, x + r, y + r);
        break;
      case 'square':
        g.fillRect(x - r, y - r, r * 2, r * 2);
        break;
      case 'diamond':
        g.fillTriangle(x, y - r, x + r, y, x, y + r);
        g.fillTriangle(x, y - r, x - r, y, x, y + r);
        break;
      case 'hex':
        g.fillRect(x - r * 0.7, y - r, r * 1.4, r * 2);
        break;
      case 'cross':
        g.fillRect(x - r * 0.3, y - r, r * 0.6, r * 2);
        g.fillRect(x - r, y - r * 0.3, r * 2, r * 0.6);
        break;
      default:
        g.fillCircle(x, y, r);
    }
  }

  private updateHud(): void {
    const r = this.run;
    const phase =
      r.phase === 'prep'
        ? `PREP ${r.prepTimer.toFixed(1)}s`
        : r.phase === 'wave'
          ? `WAVE ${r.wave}`
          : r.phase.toUpperCase();
    const boss = r.staticBoss?.alive
      ? ` | STATIC ${Math.ceil(r.staticBoss.hp)}`
      : r.cascadeBoss?.alive
        ? ` | CASCADE ${Math.ceil(r.cascadeBoss.hp)}`
        : '';
    this.hudText.setText(
      `HP ${Math.ceil(r.node.hp)}/${r.node.maxHp}  EN ${r.energy.current}/${r.energy.cap}  ${phase}${boss}`,
    );

    const ctx = getGameContext();
    if (!ctx.isProd && ctx.save.settings.showDebug) {
      this.hudText.setText(
        this.hudText.text + `\nseed ${r.seed} rng ${r.rng.getState()} t ${r.runTimeSec.toFixed(1)}`,
      );
    }
  }

  private applyVictoryUnlock(): void {
    const ctx = getGameContext();
    const zone = this.run.zoneId;
    const report = this.run.report();
    const prog = ctx.save.zoneProgress[zone];
    prog.wins += 1;
    if (!prog.bestGrade || 'SABC'.indexOf(report.grade!) < 'SABC'.indexOf(prog.bestGrade)) {
      prog.bestGrade = report.grade;
    }
    if (zone === 'quiet-grid' && !ctx.save.unlockedZones.includes('frayed-edge')) {
      ctx.save.unlockedZones.push('frayed-edge');
      ctx.save.zoneProgress['frayed-edge'].unlocked = true;
    }
    if (zone === 'frayed-edge' && !ctx.save.unlockedZones.includes('black-node')) {
      ctx.save.unlockedZones.push('black-node');
      ctx.save.zoneProgress['black-node'].unlocked = true;
    }
    ctx.save.tutorialComplete = true;
  }

  private persist(clearActive = false): void {
    const ctx = getGameContext();
    if (clearActive) {
      ctx.save.activeRun = null;
    } else {
      ctx.save.activeRun = this.run.serialize() as unknown as ActiveRunSnapshot;
    }
    ctx.saveSystem.save(ctx.save);
  }
}
