import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from './rules/constants.ts';
import BootScene from './scenes/BootScene.ts';
import GameOverScene from './scenes/GameOverScene.ts';
import HudScene from './scenes/HudScene.ts';
import PlayScene from './scenes/PlayScene.ts';
import StageClearScene from './scenes/StageClearScene.ts';
import TitleScene from './scenes/TitleScene.ts';

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game-container',
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: '#07080d',
  pixelArt: true,
  roundPixels: true,
  antialias: false,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [BootScene, TitleScene, PlayScene, HudScene, StageClearScene, GameOverScene],
};

new Phaser.Game(config);
