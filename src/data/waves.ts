import type { EnemyId } from './enemies';

export interface WaveComposition {
  [key: string]: number | undefined;
  drone?: number;
  runner?: number;
  heavy?: number;
  sapper?: number;
  splitter?: number;
}

export interface WaveDef {
  wave: number;
  /** Target maximum active duration in seconds (hypothesis) */
  targetMaxActiveSec: number;
  composition: WaveComposition;
  boss?: 'static' | 'cascade';
}

/** TUNING_HYPOTHESIS: wave schedule */
export const WAVE_DEFS: WaveDef[] = [
  { wave: 1, targetMaxActiveSec: 30, composition: { drone: 8 } },
  { wave: 2, targetMaxActiveSec: 32, composition: { drone: 10 } },
  { wave: 3, targetMaxActiveSec: 32, composition: { drone: 8, runner: 2 } },
  {
    wave: 4,
    targetMaxActiveSec: 35,
    composition: { drone: 6, runner: 4, splitter: 2 },
  },
  { wave: 5, targetMaxActiveSec: 55, composition: {}, boss: 'static' },
  {
    wave: 6,
    targetMaxActiveSec: 38,
    composition: { drone: 8, runner: 4, heavy: 2 },
  },
  {
    wave: 7,
    targetMaxActiveSec: 38,
    composition: { drone: 6, runner: 6, splitter: 4 },
  },
  {
    wave: 8,
    targetMaxActiveSec: 40,
    composition: { drone: 8, runner: 4, splitter: 4, sapper: 2 },
  },
  {
    wave: 9,
    targetMaxActiveSec: 42,
    composition: { drone: 10, runner: 4, splitter: 4, sapper: 4, heavy: 1 },
  },
  { wave: 10, targetMaxActiveSec: 65, composition: {}, boss: 'cascade' },
];

export function flattenComposition(comp: WaveComposition): EnemyId[] {
  const out: EnemyId[] = [];
  const order: EnemyId[] = ['drone', 'runner', 'heavy', 'sapper', 'splitter'];
  for (const id of order) {
    const n = comp[id] ?? 0;
    for (let i = 0; i < n; i++) out.push(id);
  }
  return out;
}
