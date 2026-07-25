export interface Projectile {
  uid: number;
  x: number;
  y: number;
  targetUid: number;
  damage: number;
  speed: number;
  chainLeft: number;
  chainDamagePct: number;
  pierceArmor: number;
  isBossShot: boolean;
  /** Direction for boss rays (unit vector) */
  vx: number;
  vy: number;
  alive: boolean;
  /** Shape cue for accessibility: 'bolt' | 'diamond' | 'bar' */
  shape: 'bolt' | 'diamond' | 'bar';
}

let nextProjId = 1;

export function createProjectile(partial: Omit<Projectile, 'uid' | 'alive'>): Projectile {
  return { ...partial, uid: nextProjId++, alive: true };
}

export function resetProjectileIds(): void {
  nextProjId = 1;
}
