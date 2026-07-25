import { TUNING_HYPOTHESIS } from '../data/tuning';
import type { TileId } from '../data/tiles';
import { TILE_DEFS } from '../data/tiles';

export interface Cell {
  x: number;
  y: number;
  tile: TileId;
  durability: number;
  /** Beacon active remaining seconds */
  beaconActive: number;
}

export class Grid {
  readonly size: number;
  readonly nodeX: number;
  readonly nodeY: number;
  private cells: Cell[];

  constructor(size = TUNING_HYPOTHESIS.gridSize) {
    this.size = size;
    this.nodeX = TUNING_HYPOTHESIS.nodeX;
    this.nodeY = TUNING_HYPOTHESIS.nodeY;
    this.cells = [];
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        this.cells.push({
          x,
          y,
          tile: 'floor',
          durability: 0,
          beaconActive: 0,
        });
      }
    }
  }

  inBounds(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.size && y < this.size;
  }

  idx(x: number, y: number): number {
    return y * this.size + x;
  }

  get(x: number, y: number): Cell | null {
    if (!this.inBounds(x, y)) return null;
    return this.cells[this.idx(x, y)]!;
  }

  isNodeCell(x: number, y: number): boolean {
    return x === this.nodeX && y === this.nodeY;
  }

  isPassable(x: number, y: number, ignoreWalls = false): boolean {
    const c = this.get(x, y);
    if (!c) return false;
    if (this.isNodeCell(x, y)) return true;
    if (ignoreWalls && c.tile === 'wall') return true;
    return TILE_DEFS[c.tile].passable;
  }

  pathCost(x: number, y: number): number {
    const c = this.get(x, y);
    if (!c) return Infinity;
    if (this.isNodeCell(x, y)) return 1;
    return TILE_DEFS[c.tile].pathCost;
  }

  setTile(x: number, y: number, tile: TileId): boolean {
    if (!this.inBounds(x, y) || this.isNodeCell(x, y)) return false;
    const c = this.get(x, y)!;
    c.tile = tile;
    c.durability = tile === 'wall' ? TUNING_HYPOTHESIS.wallDurability : 0;
    c.beaconActive = 0;
    return true;
  }

  damageWall(x: number, y: number, amount = 1): boolean {
    const c = this.get(x, y);
    if (!c || c.tile !== 'wall') return false;
    c.durability -= amount;
    if (c.durability <= 0) {
      c.tile = 'floor';
      c.durability = 0;
      return true;
    }
    return false;
  }

  serialize(): Cell[] {
    return this.cells.map((c) => ({ ...c }));
  }

  hydrate(cells: Cell[]): void {
    if (cells.length !== this.cells.length) return;
    this.cells = cells.map((c) => ({ ...c }));
  }

  /** Pixel size for a cell so full grid fits in available square */
  static cellSizeForViewport(gridPx: number, size = TUNING_HYPOTHESIS.gridSize): number {
    return Math.floor(gridPx / size);
  }

  /** Returns whether a 32x32 grid fits in 360x640 without clipping */
  static fitsViewport(
    vw = TUNING_HYPOTHESIS.viewportWidth,
    vh = TUNING_HYPOTHESIS.viewportHeight,
  ): boolean {
    const gridH = vh * TUNING_HYPOTHESIS.gridRatio;
    const cell = Math.floor(Math.min(vw, gridH) / TUNING_HYPOTHESIS.gridSize);
    return cell * TUNING_HYPOTHESIS.gridSize <= vw && cell * TUNING_HYPOTHESIS.gridSize <= gridH;
  }
}
