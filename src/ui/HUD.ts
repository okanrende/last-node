import type { GameRun } from '../systems/GameRun';

/** Pure HUD string builder — rendering lives in GameScene. */
export function formatHud(run: GameRun, showDebug: boolean): string {
  const phase =
    run.phase === 'prep'
      ? `PREP ${run.prepTimer.toFixed(1)}s`
      : run.phase === 'wave'
        ? `WAVE ${run.wave}`
        : run.phase.toUpperCase();
  const boss = run.staticBoss?.alive
    ? ` | STATIC ${Math.ceil(run.staticBoss.hp)}`
    : run.cascadeBoss?.alive
      ? ` | CASCADE ${Math.ceil(run.cascadeBoss.hp)}`
      : '';
  let text = `HP ${Math.ceil(run.node.hp)}/${run.node.maxHp}  EN ${run.energy.current}/${run.energy.cap}  ${phase}${boss}`;
  if (showDebug) {
    text += `\nseed ${run.seed} rng ${run.rng.getState()} t ${run.runTimeSec.toFixed(1)}`;
  }
  return text;
}
