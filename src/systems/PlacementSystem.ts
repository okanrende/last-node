import type { Grid } from '../core/Grid';
import type { TileId } from '../data/tiles';
import { TILE_DEFS } from '../data/tiles';
import { allSpawnsReachNode, edgeSpawnPoints, type Point } from './Pathfinding';

export interface PlacementPreview {
  x: number;
  y: number;
  tile: TileId;
  valid: boolean;
  reason?: string;
}

export interface PlacementResult {
  ok: boolean;
  reason?: string;
  cost: number;
}

/**
 * Placement validation + magnified cursor preview state (mobile accuracy).
 * Isolated from combat logic per design note.
 */
export class PlacementSystem {
  selected: TileId = 'wall';
  preview: PlacementPreview | null = null;
  confirmHighlight: Point | null = null;
  /** Magnified cursor near finger */
  magnifier: { screenX: number; screenY: number; cellX: number; cellY: number } | null = null;

  setSelected(tile: TileId): void {
    this.selected = tile;
  }

  setPreview(x: number, y: number, grid: Grid, activeSpawns?: Point[]): void {
    const check = this.validate(grid, x, y, this.selected, activeSpawns);
    this.preview = {
      x,
      y,
      tile: this.selected,
      valid: check.ok,
      reason: check.reason,
    };
    this.confirmHighlight = check.ok ? { x, y } : null;
  }

  setMagnifier(screenX: number, screenY: number, cellX: number, cellY: number): void {
    this.magnifier = { screenX, screenY, cellX, cellY };
  }

  clearMagnifier(): void {
    this.magnifier = null;
  }

  validate(
    grid: Grid,
    x: number,
    y: number,
    tile: TileId,
    activeSpawns?: Point[],
  ): PlacementResult {
    if (!grid.inBounds(x, y)) return { ok: false, reason: 'oob', cost: 0 };
    if (grid.isNodeCell(x, y)) return { ok: false, reason: 'node', cost: 0 };

    const cost = TILE_DEFS[tile].energyCost;

    if (tile === 'floor') {
      return { ok: true, cost: 0 };
    }

    // Tentatively place wall and check paths
    if (tile === 'wall') {
      const prev = grid.get(x, y)!;
      const prevTile = prev.tile;
      const prevDur = prev.durability;
      grid.setTile(x, y, 'wall');
      const spawns = activeSpawns?.length
        ? activeSpawns
        : edgeSpawnPoints(grid.size).filter((p) => !(p.x === x && p.y === y));
      // Must keep at least one path from each cardinal edge mid-point
      const checkpoints: Point[] = [
        { x: Math.floor(grid.size / 2), y: 0 },
        { x: Math.floor(grid.size / 2), y: grid.size - 1 },
        { x: 0, y: Math.floor(grid.size / 2) },
        { x: grid.size - 1, y: Math.floor(grid.size / 2) },
        ...spawns.slice(0, 8),
      ];
      const unique = new Map<string, Point>();
      for (const p of checkpoints) unique.set(`${p.x},${p.y}`, p);
      const ok = allSpawnsReachNode(grid, [...unique.values()]);
      // restore
      prev.tile = prevTile;
      prev.durability = prevDur;
      if (!ok) return { ok: false, reason: 'blocks-path', cost };
    }

    return { ok: true, cost };
  }

  place(grid: Grid, x: number, y: number, tile: TileId, activeSpawns?: Point[]): PlacementResult {
    const v = this.validate(grid, x, y, tile, activeSpawns);
    if (!v.ok) return v;
    grid.setTile(x, y, tile === 'floor' ? 'floor' : tile);
    return v;
  }
}
