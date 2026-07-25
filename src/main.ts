import { TUNING_HYPOTHESIS } from './data/tuning';
import { COLORS } from './data/colors';
import { SaveSystem } from './core/SaveSystem';
import { Sfx } from './audio/Sfx';
import { TelemetrySystem } from './systems/Telemetry';
import { setGameContext } from './game/GameContext';
import { installHarness, parseE2EQuery } from './e2e/Harness';

async function boot(): Promise<void> {
  // Dynamic import keeps Phaser in a separate async chunk.
  const Phaser = (await import('phaser')).default;
  const { BootScene } = await import('./scenes/BootScene');
  const { MenuScene } = await import('./scenes/MenuScene');
  const { ZoneSelectScene } = await import('./scenes/ZoneSelectScene');
  const { GameScene } = await import('./scenes/GameScene');
  const { CardPickScene } = await import('./scenes/CardPickScene');
  const { PauseScene } = await import('./scenes/PauseScene');
  const { GameOverScene } = await import('./scenes/GameOverScene');
  const { VictoryScene } = await import('./scenes/VictoryScene');

  const saveSystem = new SaveSystem();
  const save = saveSystem.load();
  const telemetry = new TelemetrySystem();
  const sfx = new Sfx(save.settings);
  const query = parseE2EQuery();

  setGameContext({
    saveSystem,
    save,
    run: null,
    sfx,
    telemetry,
    pendingZone: null,
    lastReport: null,
    isProd: import.meta.env.PROD,
    harnessDriving: false,
  });

  const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    parent: 'app',
    backgroundColor: COLORS.navy,
    width: TUNING_HYPOTHESIS.viewportWidth,
    height: TUNING_HYPOTHESIS.viewportHeight,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    scene: [
      BootScene,
      MenuScene,
      ZoneSelectScene,
      GameScene,
      CardPickScene,
      PauseScene,
      GameOverScene,
      VictoryScene,
    ],
    input: {
      activePointers: 3,
    },
    render: {
      pixelArt: true,
      antialias: false,
    },
    banner: false,
  };

  const game = new Phaser.Game(config);
  const harness = installHarness(game);

  game.events.once('ready', () => {
    // Boot scene starts automatically; for e2e autostart wait until Menu then jump in.
    if (query.e2e && query.autostart && query.seed != null) {
      const start = () => {
        harness.startRun(query.seed!, query.zone);
        if (query.speed) harness.setSpeed(query.speed);
      };
      // Allow Boot → Menu transition, then start.
      setTimeout(start, 1400);
    }
  });
}

void boot();
