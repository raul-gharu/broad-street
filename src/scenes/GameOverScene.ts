import Phaser from 'phaser';
import { soundEngine } from '../audio/SoundEngine.ts';
import { GAME_HEIGHT, GAME_WIDTH } from '../rules/constants.ts';
import { LEVELS } from '../rules/levels.ts';

export interface GameOverData {
  levelIndex: number;
  score: number;
  maxCombo: number;
}

export default class GameOverScene extends Phaser.Scene {
  private payload!: GameOverData;

  constructor() {
    super('gameover');
  }

  public init(data: GameOverData): void {
    this.payload = data;
    soundEngine.stopMusic();
  }

  public create(): void {
    const lvl = LEVELS[this.payload.levelIndex] ?? LEVELS[0];
    this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, lvl.bgKey).setDisplaySize(GAME_WIDTH, GAME_HEIGHT).setAlpha(0.2);

    this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, 460, 310, 0x0b0c14, 0.94)
      .setStrokeStyle(2.5, 0xdc2626, 0.95);

    this.add
      .text(GAME_WIDTH / 2, 154, 'KNOCKED OUT', {
        fontFamily: 'Impact, "Arial Black", sans-serif',
        fontSize: '48px',
        color: '#ef4444',
        letterSpacing: 4,
      })
      .setOrigin(0.5);

    this.add
      .text(GAME_WIDTH / 2, 206, `${lvl.name}  ·  SCORE ${String(this.payload.score).padStart(6, '0')}  ·  MAX COMBO ${this.payload.maxCombo}`, {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#d8cfc0',
      })
      .setOrigin(0.5);

    const retry = this.add
      .rectangle(GAME_WIDTH / 2, 286, 260, 44, 0xd4222c)
      .setStrokeStyle(2, 0xf4ece0)
      .setInteractive({ useHandCursor: true });
    this.add
      .text(GAME_WIDTH / 2, 286, 'RETRY STAGE  [ENTER]', {
        fontFamily: 'Impact, "Arial Black", sans-serif',
        fontSize: '20px',
        color: '#fff8ee',
        letterSpacing: 1.5,
      })
      .setOrigin(0.5);

    const titleBtn = this.add
      .text(GAME_WIDTH / 2, 348, 'RETURN TO TITLE  [ESC]', {
        fontFamily: 'monospace',
        fontSize: '13px',
        color: '#b8a790',
        backgroundColor: '#181e30',
        padding: { x: 16, y: 8 },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    const doRetry = () => this.scene.start('play', { levelIndex: this.payload.levelIndex, totalScore: 0 });
    const doTitle = () => this.scene.start('title');

    retry.on('pointerdown', doRetry);
    titleBtn.on('pointerdown', doTitle);
    this.input.keyboard?.once('keydown-ENTER', doRetry);
    this.input.keyboard?.once('keydown-SPACE', doRetry);
    this.input.keyboard?.once('keydown-ESC', doTitle);
  }
}
