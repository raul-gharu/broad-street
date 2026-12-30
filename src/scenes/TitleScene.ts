import Phaser from 'phaser';
import { soundEngine } from '../audio/SoundEngine.ts';
import { touchControls } from '../game/TouchControls.ts';
import { GAME_HEIGHT, GAME_WIDTH } from '../rules/constants.ts';
import { LEVELS } from '../rules/levels.ts';

interface RainDrop {
  x: number;
  y: number;
  len: number;
  speed: number;
}

export default class TitleScene extends Phaser.Scene {
  private selectedStage = 0;
  private stageButtons: Phaser.GameObjects.Container[] = [];
  private rainGfx!: Phaser.GameObjects.Graphics;
  private drops: RainDrop[] = [];
  private muteLabel!: Phaser.GameObjects.Text;
  private touchLabel!: Phaser.GameObjects.Text;

  constructor() {
    super('title');
  }

  public init(): void {
    this.selectedStage = 0;
    this.stageButtons = [];
    this.drops = [];
    soundEngine.stopMusic();
  }

  public create(): void {
    // Full-bleed Hi-Bit Birmingham key art (480x270 scaled crisp 2x -> 960x540)
    const bg = this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'title_keyart');
    bg.setDisplaySize(GAME_WIDTH, GAME_HEIGHT);

    // Cinematic left-to-right gradient scrim so typography pops without obscuring the hero on the right
    const scrim = this.add.graphics();
    scrim.fillGradientStyle(0x070912, 0x070912, 0x070912, 0x070912, 0.88, 0.25, 0.92, 0.35);
    scrim.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    scrim.fillStyle(0x070912, 0.78);
    scrim.fillRect(0, GAME_HEIGHT - 64, GAME_WIDTH, 64);

    // Subtle animated rain streaks
    this.rainGfx = this.add.graphics();
    for (let i = 0; i < 42; i++) {
      this.drops.push({
        x: Math.random() * GAME_WIDTH,
        y: Math.random() * GAME_HEIGHT,
        len: 12 + Math.random() * 18,
        speed: 320 + Math.random() * 240,
      });
    }

    // Location badge
    this.add.text(44, 38, 'BIRMINGHAM, UK  ·  3-LEVEL ARCADE DEMO', {
      fontFamily: 'monospace',
      fontSize: '13px',
      color: '#f5a623',
      fontStyle: 'bold',
    });

    // Main title emblem
    this.add
      .text(44, 58, 'BROAD\nSTREET', {
        fontFamily: 'Impact, "Arial Black", sans-serif',
        fontSize: '72px',
        color: '#f4ece0',
        lineSpacing: -6,
        stroke: '#0a0c14',
        strokeThickness: 8,
      })
      .setShadow(0, 5, '#c81d25', 0, false, true);

    this.add.text(46, 224, 'MUAY THAI  ·  KICKBOXING  ·  TAEKWONDO  ·  GUN-FU', {
      fontFamily: 'monospace',
      fontSize: '12px',
      color: '#d8cfc0',
      fontStyle: 'bold',
    });

    // Primary START CAMPAIGN CTA button
    const startBg = this.add
      .rectangle(44, 254, 308, 48, 0xd4222c)
      .setOrigin(0, 0)
      .setStrokeStyle(2, 0xf4ece0, 0.9)
      .setInteractive({ useHandCursor: true });

    const startText = this.add
      .text(198, 278, 'PLAY BROAD STREET', {
        fontFamily: 'Impact, "Arial Black", sans-serif',
        fontSize: '23px',
        color: '#fff8ee',
        letterSpacing: 2,
      })
      .setOrigin(0.5);

    startBg.on('pointerover', () => {
      startBg.setFillStyle(0xf02e39);
      startText.setScale(1.03);
    });
    startBg.on('pointerout', () => {
      startBg.setFillStyle(0xd4222c);
      startText.setScale(1);
    });
    startBg.on('pointerdown', () => this.launchGame(this.selectedStage));

    // Stage Selector pills (1: Handsworth Park, 2: The Bullring, 3: Digbeth)
    this.add.text(44, 316, 'SELECT STARTING STAGE', {
      fontFamily: 'monospace',
      fontSize: '11px',
      color: '#b8a790',
    });

    LEVELS.forEach((lvl, idx) => {
      const y = 336 + idx * 38;
      const box = this.add
        .rectangle(0, 0, 344, 32, 0x101524, 0.85)
        .setOrigin(0, 0)
        .setStrokeStyle(2, 0x3b445e, 0.9)
        .setInteractive({ useHandCursor: true });
      const label = this.add.text(12, 8, `0${lvl.number}  ${lvl.name}`, {
        fontFamily: 'monospace',
        fontSize: '13px',
        color: '#f4ece0',
        fontStyle: 'bold',
      });
      const tag = this.add
        .text(334, 9, lvl.timeOfDay, {
          fontFamily: 'monospace',
          fontSize: '10px',
          color: lvl.accentHex,
        })
        .setOrigin(1, 0);

      const container = this.add.container(44, y, [box, label, tag]);
      box.on('pointerdown', () => {
        this.selectedStage = idx;
        this.refreshStageButtons();
      });
      box.on('pointerover', () => {
        if (this.selectedStage !== idx) box.setFillStyle(0x1b2338, 0.92);
      });
      box.on('pointerout', () => this.refreshStageButtons());
      this.stageButtons.push(container);
    });
    this.refreshStageButtons();

    // Quick utility pills (Sound + Touch Controls)
    const makeUtil = (x: number, text: string, cb: () => void): Phaser.GameObjects.Text => {
      const btn = this.add
        .text(x, 456, text, {
          fontFamily: 'monospace',
          fontSize: '11px',
          color: '#d8cfc0',
          backgroundColor: '#151b2c',
          padding: { x: 10, y: 5 },
        })
        .setInteractive({ useHandCursor: true });
      btn.on('pointerdown', cb);
      return btn;
    };

    this.muteLabel = makeUtil(44, `AUDIO: ${soundEngine.isMuted() ? 'OFF' : 'ON'}`, () => {
      soundEngine.unlock();
      const muted = soundEngine.toggleMute();
      this.muteLabel.setText(`AUDIO: ${muted ? 'OFF' : 'ON'}`);
    });

    this.touchLabel = makeUtil(152, `TOUCH PAD: ${touchControls.isVisible() ? 'ON' : 'AUTO/OFF'}`, () => {
      const vis = touchControls.toggle();
      this.touchLabel.setText(`TOUCH PAD: ${vis ? 'ON' : 'AUTO/OFF'}`);
    });

    // Crisp arcade controls legend across bottom bar
    this.add
      .text(
        GAME_WIDTH / 2,
        GAME_HEIGHT - 44,
        'MOVE: WASD / ARROWS   ·   LIGHT (KICKBOXING): J / Z   ·   HEAVY (MUAY THAI / TKD): K / X   ·   GUN-FU: L / C',
        {
          fontFamily: 'monospace',
          fontSize: '11px',
          color: '#f4ece0',
        }
      )
      .setOrigin(0.5);

    this.add
      .text(
        GAME_WIDTH / 2,
        GAME_HEIGHT - 22,
        'JUMP / FLY KICK: SPACE   ·   DASH (i-FRAMES): SHIFT   ·   FOCUS POWER-UP: E / Q   ·   PAUSE: P / ESC   ·   ENTER TO START',
        {
          fontFamily: 'monospace',
          fontSize: '11px',
          color: '#b8a790',
        }
      )
      .setOrigin(0.5);

    // Keyboard shortcuts
    const kb = this.input.keyboard;
    if (kb) {
      kb.on('keydown-ENTER', () => this.launchGame(this.selectedStage));
      kb.on('keydown-SPACE', () => this.launchGame(this.selectedStage));
      kb.on('keydown-J', () => this.launchGame(this.selectedStage));
      kb.on('keydown-UP', () => {
        this.selectedStage = (this.selectedStage + LEVELS.length - 1) % LEVELS.length;
        this.refreshStageButtons();
      });
      kb.on('keydown-DOWN', () => {
        this.selectedStage = (this.selectedStage + 1) % LEVELS.length;
        this.refreshStageButtons();
      });
      kb.on('keydown-W', () => {
        this.selectedStage = (this.selectedStage + LEVELS.length - 1) % LEVELS.length;
        this.refreshStageButtons();
      });
      kb.on('keydown-S', () => {
        this.selectedStage = (this.selectedStage + 1) % LEVELS.length;
        this.refreshStageButtons();
      });
    }
  }

  public update(_time: number, delta: number): void {
    const dt = Math.min(0.05, delta / 1000);
    this.rainGfx.clear();
    this.rainGfx.lineStyle(1, 0x9ec5ff, 0.22);
    for (const d of this.drops) {
      d.x -= d.speed * 0.22 * dt;
      d.y += d.speed * dt;
      if (d.y > GAME_HEIGHT + 20) {
        d.y = -20;
        d.x = Math.random() * (GAME_WIDTH + 140);
      }
      this.rainGfx.lineBetween(d.x, d.y, d.x - d.len * 0.22, d.y + d.len);
    }
  }

  private refreshStageButtons(): void {
    this.stageButtons.forEach((cont, idx) => {
      const box = cont.list[0] as Phaser.GameObjects.Rectangle;
      const active = idx === this.selectedStage;
      box.setFillStyle(active ? 0x1e2942 : 0x101524, active ? 0.96 : 0.78);
      box.setStrokeStyle(2, active ? 0xf5a623 : 0x3b445e, active ? 1 : 0.7);
    });
  }

  private launchGame(stageIndex: number): void {
    soundEngine.unlock();
    this.scene.start('play', { levelIndex: stageIndex, totalScore: 0 });
  }
}
