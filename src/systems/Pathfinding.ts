import { Grid } from '../core/Grid';

export interface Point {
  x: number;
  y: number;
}

interface NodeRec {
  x: number;
  y: number;
  g: number;
  f: number;
  parent: number;
}

const DIRS: Point[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
];

/**
 * Weighted A* on 4-connected grid.
 * Returns path from start to goal inclusive, or null if unreachable.
 */
export function findPath(
  grid: Grid,
  start: Point,
  goal: Point,
  opts?: { ignoreWalls?: boolean },
): Point[] | null {
  if (!grid.inBounds(start.x, start.y) || !grid.inBounds(goal.x, goal.y)) return null;

  const size = grid.size;
  const open: NodeRec[] = [];
  const closed = new Uint8Array(size * size);
  const gScore = new Float64Array(size * size);
  gScore.fill(Infinity);

  const startIdx = grid.idx(start.x, start.y);
  const h0 = Math.abs(start.x - goal.x) + Math.abs(start.y - goal.y);
  open.push({ x: start.x, y: start.y, g: 0, f: h0, parent: -1 });
  gScore[startIdx] = 0;

  const cameFrom = new Int32Array(size * size);
  cameFrom.fill(-1);

  while (open.length > 0) {
    let best = 0;
    for (let i = 1; i < open.length; i++) {
      if (open[i]!.f < open[best]!.f) best = i;
    }
    const cur = open[best]!;
    open[best] = open[open.length - 1]!;
    open.pop();

    const cidx = grid.idx(cur.x, cur.y);
    if (closed[cidx]) continue;
    closed[cidx] = 1;

    if (cur.x === goal.x && cur.y === goal.y) {
      const path: Point[] = [];
      let idx = cidx;
      while (idx !== -1) {
        const x = idx % size;
        const y = (idx / size) | 0;
        path.push({ x, y });
        idx = cameFrom[idx]!;
      }
      path.reverse();
      return path;
    }

    for (const d of DIRS) {
      const nx = cur.x + d.x;
      const ny = cur.y + d.y;
      if (!grid.inBounds(nx, ny)) continue;
      const nidx = grid.idx(nx, ny);
      if (closed[nidx]) continue;

      const isGoal = nx === goal.x && ny === goal.y;
      if (!isGoal && !grid.isPassable(nx, ny, opts?.ignoreWalls)) continue;

      let stepCost = isGoal ? 1 : grid.pathCost(nx, ny);
      // Phase Shift: walls are traversable with a normal step cost.
      if (!Number.isFinite(stepCost) && opts?.ignoreWalls && grid.get(nx, ny)?.tile === 'wall') {
        stepCost = 1;
      }
      if (!Number.isFinite(stepCost)) continue;

      const tg = cur.g + stepCost;
      if (tg >= gScore[nidx]!) continue;
      gScore[nidx] = tg;
      cameFrom[nidx] = cidx;
      const h = Math.abs(nx - goal.x) + Math.abs(ny - goal.y);
      open.push({ x: nx, y: ny, g: tg, f: tg + h, parent: cidx });
    }
  }
  return null;
}

export function pathExists(
  grid: Grid,
  start: Point,
  goal: Point,
  opts?: { ignoreWalls?: boolean },
): boolean {
  return findPath(grid, start, goal, opts) !== null;
}

/** Edge spawn cells (perimeter, excluding corners duplicates via set) */
export function edgeSpawnPoints(size: number): Point[] {
  const pts: Point[] = [];
  for (let x = 0; x < size; x++) {
    pts.push({ x, y: 0 });
    pts.push({ x, y: size - 1 });
  }
  for (let y = 1; y < size - 1; y++) {
    pts.push({ x: 0, y });
    pts.push({ x: size - 1, y });
  }
  return pts;
}

/** True if every active spawn can still reach the node */
export function allSpawnsReachNode(grid: Grid, spawns: Point[]): boolean {
  const goal = { x: grid.nodeX, y: grid.nodeY };
  for (const s of spawns) {
    if (!pathExists(grid, s, goal)) return false;
  }
  return true;
}
