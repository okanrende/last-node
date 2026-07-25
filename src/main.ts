import Phaser from 'phaser';
import { TUNING_HYPOTHESIS } from './data/tuning';
import { COLORS } from './data/colors';
import { BootScene } from './scenes/BootScene';
import { MenuScene } from './scenes/MenuScene';
import { ZoneSelectScene } from './scenes/ZoneSelectScene';
import { GameScene } from './scenes/GameScene';
import { CardPickScene } from './scenes/CardPickScene';
import { PauseScene } from './scenes/PauseScene';
import { GameOverScene } from './scenes/GameOverScene';
import { VictoryScene } from './scenes/VictoryScene';
import { SaveSystem } from './core/SaveSystem';
import { Sfx } from './audio/Sfx';
import { TelemetrySystem } from './systems/Telemetry';
import { setGameContext } from './game/GameContext';

const saveSystem = new SaveSystem();
const save = saveSystem.load();
const telemetry = new TelemetrySystem();
const sfx = new Sfx(save.settings);

setGameContext({
  saveSystem,
  save,
  run: null,
  sfx,
  telemetry,
  pendingZone: null,
  lastReport: null,
  isProd: import.meta.env.PROD,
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
void game;
