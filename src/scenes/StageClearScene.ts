import Phaser from 'phaser';
import { soundEngine } from '../audio/SoundEngine.ts';
import { BLOOD_TIER_LABELS, BloodTier, GAME_HEIGHT, GAME_WIDTH } from '../rules/constants.ts';
import { LEVELS } from '../rules/levels.ts';

export interface StageClearData {
  levelIndex: number;
  score: number;
  maxCombo: number;
  propsSmashed: number;
  suitTier: BloodTier;
  elapsedSec: number;
}

export default class StageClearScene extends Phaser.Scene {
  private payload!: StageClearData;

  constructor() {
    super('stage-clear');
  }

  public init(data: StageClearData): void {
    this.payload = data;
    soundEngine.setBossIntensity(false);
  }

  public create(): void {
    const lvl = LEVELS[this.payload.levelIndex];
    const isFinal = this.payload.levelIndex >= LEVELS.length - 1;

    const bg = this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, lvl.bgKey);
    bg.setDisplaySize(GAME_WIDTH, GAME_HEIGHT).setAlpha(0.32);

    this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, 540, 390, 0x0a0d18, 0.94)
      .setStrokeStyle(2.5, isFinal ? 0xfbbf24 : 0xf5a623, 0.95);

    this.add
      .text(GAME_WIDTH / 2, 114, isFinal ? 'BIRMINGHAM CLEARED' : `STAGE ${lvl.number} CLEARED`, {
        fontFamily: 'Impact, "Arial Black", sans-serif',
        fontSize: '42px',
        color: isFinal ? '#fde68a' : '#f4ece0',
        letterSpacing: 3,
      })
      .setOrigin(0.5);

    this.add
      .text(GAME_WIDTH / 2, 154, `${lvl.name}  ·  ${lvl.timeOfDay}`, {
        fontFamily: 'monospace',
        fontSize: '13px',
        color: lvl.accentHex,
        fontStyle: 'bold',
      })
      .setOrigin(0.5);

    // Hero portrait showing battle-worn cream suit state at end of stage
    this.add.rectangle(GAME_WIDTH / 2 - 170, 250, 94, 94, 0x161c2c).setStrokeStyle(2, 0xf4ece0, 0.85);
    this.add.image(GAME_WIDTH / 2 - 170, 250, `portrait_hero_t${this.payload.suitTier}`).setDisplaySize(88, 88);

    const mins = Math.floor(this.payload.elapsedSec / 60);
    const secs = Math.floor(this.payload.elapsedSec % 60);
    const rows = [
      ['TOTAL SCORE', String(this.payload.score).padStart(6, '0')],
      ['MAX COMBO', `${this.payload.maxCombo} HITS`],
      ['PROPS SMASHED', String(this.payload.propsSmashed)],
      ['CLEAR TIME', `${mins}:${String(secs).padStart(2, '0')}`],
      ['SUIT STATE', `T${this.payload.suitTier} · ${BLOOD_TIER_LABELS[this.payload.suitTier]}`],
    ];

    rows.forEach(([k, v], i) => {
      const y = 204 + i * 26;
      this.add.text(GAME_WIDTH / 2 - 96, y, k, {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#b8a790',
      });
      this.add
        .text(GAME_WIDTH / 2 + 220, y, v, {
          fontFamily: 'monospace',
          fontSize: '13px',
          color: '#f4ece0',
          fontStyle: 'bold',
        })
        .setOrigin(1, 0);
    });

    if (!isFinal) {
      this.add
        .text(GAME_WIDTH / 2, 352, 'SUIT CLEANED FOR NEXT STAGE — RETURNING TO PRISTINE CREAM', {
          fontFamily: 'monospace',
          fontSize: '10px',
          color: '#9ca3af',
        })
        .setOrigin(0.5);
    }

    const ctaText = isFinal ? 'RETURN TO TITLE  [ENTER]' : `NEXT: ${LEVELS[this.payload.levelIndex + 1].name}  [ENTER]`;
    const btn = this.add
      .rectangle(GAME_WIDTH / 2, 408, 360, 46, 0xd4222c)
      .setStrokeStyle(2, 0xf4ece0)
      .setInteractive({ useHandCursor: true });
    this.add
      .text(GAME_WIDTH / 2, 408, ctaText, {
        fontFamily: 'Impact, "Arial Black", sans-serif',
        fontSize: '20px',
        color: '#fff8ee',
        letterSpacing: 1.5,
      })
      .setOrigin(0.5);

    const proceed = () => {
      if (isFinal) {
        this.scene.start('title');
      } else {
        this.scene.start('play', {
          levelIndex: this.payload.levelIndex + 1,
          totalScore: this.payload.score,
        });
      }
    };

    btn.on('pointerdown', proceed);
    this.input.keyboard?.once('keydown-ENTER', proceed);
    this.input.keyboard?.once('keydown-SPACE', proceed);
  }
}
