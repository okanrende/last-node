import { TUNING_HYPOTHESIS } from './tuning';

export type ZoneId = 'quiet-grid' | 'frayed-edge' | 'black-node';

export interface ZoneDef {
  id: ZoneId;
  name: string;
  description: string;
  /** Multiplier on spawn intervals (<1 = faster spawns) */
  spawnIntervalMult: number;
  energyCap: number;
  unlockAfter?: ZoneId;
}

export const ZONE_DEFS: Record<ZoneId, ZoneDef> = {
  'quiet-grid': {
    id: 'quiet-grid',
    name: 'Quiet Grid',
    description: 'No modifier. Learn the relay.',
    spawnIntervalMult: 1,
    energyCap: TUNING_HYPOTHESIS.defaultEnergyCap,
  },
  'frayed-edge': {
    id: 'frayed-edge',
    name: 'Frayed Edge',
    description: 'Spawn intervals 20% shorter (~+25% rate).',
    spawnIntervalMult: TUNING_HYPOTHESIS.frayedEdgeSpawnIntervalMult,
    energyCap: TUNING_HYPOTHESIS.defaultEnergyCap,
    unlockAfter: 'quiet-grid',
  },
  'black-node': {
    id: 'black-node',
    name: 'Black Node',
    description: 'Max energy capped at 5.',
    spawnIntervalMult: 1,
    energyCap: TUNING_HYPOTHESIS.blackNodeEnergyCap,
    unlockAfter: 'frayed-edge',
  },
};

export const ZONE_UNLOCK_ORDER: ZoneId[] = ['quiet-grid', 'frayed-edge', 'black-node'];
