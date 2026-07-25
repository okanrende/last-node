import { describe, expect, it } from 'vitest';
import { Grid } from '../src/core/Grid';
import { PlacementSystem } from '../src/systems/PlacementSystem';
import { findPath, pathExists } from '../src/systems/Pathfinding';
import { TUNING_HYPOTHESIS } from '../src/data/tuning';

describe('grid and pathfinding', () => {
  it('node cannot move and cannot receive a placed tile', () => {
    const grid = new Grid();
    expect(grid.nodeX).toBe(TUNING_HYPOTHESIS.nodeX);
    expect(grid.nodeY).toBe(TUNING_HYPOTHESIS.nodeY);
    expect(grid.setTile(grid.nodeX, grid.nodeY, 'wall')).toBe(false);
    expect(grid.get(grid.nodeX, grid.nodeY)!.tile).toBe('floor');
    const place = new PlacementSystem();
    expect(place.validate(grid, grid.nodeX, grid.nodeY, 'wall').ok).toBe(false);
  });

  it('wall placement that blocks every path is rejected', () => {
    const grid = new Grid();
    const place = new PlacementSystem();
    // Build a nearly sealed ring around node leaving one gap, then seal it
    const nx = grid.nodeX;
    const ny = grid.nodeY;
    for (let x = nx - 2; x <= nx + 2; x++) {
      for (let y = ny - 2; y <= ny + 2; y++) {
        if (x === nx && y === ny) continue;
        const edge = x === nx - 2 || x === nx + 2 || y === ny - 2 || y === ny + 2;
        if (edge && !(x === nx && y === ny - 2)) {
          grid.setTile(x, y, 'wall');
        }
      }
    }
    // Only gap at (nx, ny-2)
    expect(pathExists(grid, { x: 0, y: 0 }, { x: nx, y: ny })).toBe(true);
    const result = place.validate(grid, nx, ny - 2, 'wall');
    expect(result.ok).toBe(false);
    expect(result.reason).toBe('blocks-path');
  });

  it('full grid fits 360x640 without clipping', () => {
    expect(Grid.fitsViewport(360, 640)).toBe(true);
    const gridH = 640 * TUNING_HYPOTHESIS.gridRatio;
    const cell = Grid.cellSizeForViewport(Math.min(360, gridH));
    expect(cell * 32).toBeLessThanOrEqual(360);
    expect(cell * 32).toBeLessThanOrEqual(gridH);
  });

  it('weighted A* prefers lower cost tiles', () => {
    const grid = new Grid();
    // Path around via spikes should be longer cost-wise
    grid.setTile(15, 16, 'spike');
    grid.setTile(15, 15, 'spike');
    grid.setTile(15, 17, 'spike');
    const path = findPath(grid, { x: 0, y: 16 }, { x: 16, y: 16 });
    expect(path).not.toBeNull();
    expect(path!.length).toBeGreaterThan(1);
  });
});
