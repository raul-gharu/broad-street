import Phaser from 'phaser';

export default class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  public preload(): void {
    const { width, height } = this.scale;
    const barW = 360;
    const barH = 14;
    const bx = (width - barW) / 2;
    const by = height / 2 + 24;

    this.add
      .text(width / 2, height / 2 - 22, 'BROAD STREET', {
        fontFamily: 'Impact, "Arial Black", sans-serif',
        fontSize: '36px',
        color: '#f4ece0',
        letterSpacing: 6,
      })
      .setOrigin(0.5);

    const status = this.add
      .text(width / 2, by + 28, 'LOADING BIRMINGHAM HI-BIT ASSETS...', {
        fontFamily: 'monospace',
        fontSize: '13px',
        color: '#b8a790',
      })
      .setOrigin(0.5);

    const frame = this.add.rectangle(bx + barW / 2, by + barH / 2, barW + 4, barH + 4, 0x1e2436);
    frame.setStrokeStyle(2, 0xf4ece0, 0.45);
    const fill = this.add.rectangle(bx, by + barH / 2, 0, barH, 0xf5a623).setOrigin(0, 0.5);

    this.load.on('progress', (val: number) => {
      fill.width = Math.round(barW * val);
      status.setText(`LOADING HI-BIT ASSETS... ${Math.round(val * 100)}%`);
    });

    // Backgrounds (Hi-Bit plates)
    this.load.image('title_keyart', 'assets/backgrounds/title_keyart.png');
    this.load.image('bg_level1_handsworth', 'assets/backgrounds/bg_level1_handsworth.png');
    this.load.image('bg_level2_bullring', 'assets/backgrounds/bg_level2_bullring.png');
    this.load.image('bg_level3_digbeth', 'assets/backgrounds/bg_level3_digbeth.png');

    // Portraits (4 hero blood tiers + 3 bosses)
    for (let t = 0; t < 4; t++) {
      this.load.image(`portrait_hero_t${t}`, `assets/portraits/portrait_hero_t${t}.png`);
    }
    this.load.image('portrait_boss1', 'assets/portraits/portrait_boss1.png');
    this.load.image('portrait_boss2', 'assets/portraits/portrait_boss2.png');
    this.load.image('portrait_boss3', 'assets/portraits/portrait_boss3.png');

    // Hero 4-tier blood-reactive sprite sheets (64x64, 48 frames)
    for (let t = 0; t < 4; t++) {
      this.load.spritesheet(`hero_t${t}`, `assets/sprites/hero_t${t}.png`, {
        frameWidth: 64,
        frameHeight: 64,
      });
    }

    // 4 Enemy sprite sheets (64x64, 24 frames)
    for (const key of ['enemy_brawler', 'enemy_striker', 'enemy_thug', 'enemy_gunman']) {
      this.load.spritesheet(key, `assets/sprites/${key}.png`, {
        frameWidth: 64,
        frameHeight: 64,
      });
    }

    // 3 Boss sprite sheets (80x80, 24 frames)
    for (const key of ['boss_bandstand', 'boss_bullring', 'boss_digbeth']) {
      this.load.spritesheet(key, `assets/sprites/${key}.png`, {
        frameWidth: 80,
        frameHeight: 80,
      });
    }

    // Destructible props (48x48) & Pickups (32x32)
    this.load.spritesheet('props_sheet', 'assets/props/props_sheet.png', {
      frameWidth: 48,
      frameHeight: 48,
    });
    this.load.spritesheet('pickups_sheet', 'assets/props/pickups_sheet.png', {
      frameWidth: 32,
      frameHeight: 32,
    });
  }

  public create(): void {
    this.registerHeroAnims();
    this.registerFighterAnims(['enemy_brawler', 'enemy_striker', 'enemy_thug', 'enemy_gunman']);
    this.registerFighterAnims(['boss_bandstand', 'boss_bullring', 'boss_digbeth']);
    this.scene.start('title');
  }

  private registerHeroAnims(): void {
    const defs: Array<{ name: string; frames: number[]; fps: number; repeat: number }> = [
      { name: 'idle', frames: [0, 1, 2, 3], fps: 7, repeat: -1 },
      { name: 'dash', frames: [4, 5], fps: 14, repeat: 0 },
      { name: 'walk', frames: [6, 7, 8, 9, 10, 11], fps: 11, repeat: -1 },
      { name: 'jab', frames: [12, 13], fps: 16, repeat: 0 },
      { name: 'cross', frames: [14, 15], fps: 15, repeat: 0 },
      { name: 'hook', frames: [16, 17], fps: 13, repeat: 0 },
      { name: 'uppercut', frames: [18, 19], fps: 13, repeat: 0 },
      { name: 'elbow', frames: [20, 21], fps: 14, repeat: 0 },
      { name: 'knee', frames: [22, 23], fps: 14, repeat: 0 },
      { name: 'shin_kick', frames: [24, 25], fps: 14, repeat: 0 },
      { name: 'roundhouse', frames: [26, 27], fps: 13, repeat: 0 },
      { name: 'spin_kick', frames: [28, 29], fps: 13, repeat: 0 },
      { name: 'jump', frames: [30, 31], fps: 8, repeat: 0 },
      { name: 'fly_kick', frames: [32, 33], fps: 14, repeat: 0 },
      { name: 'clinch_throw', frames: [34, 35], fps: 12, repeat: 0 },
      { name: 'shoot', frames: [36, 37, 38], fps: 16, repeat: 0 },
      { name: 'gun_fu', frames: [39, 40, 41], fps: 14, repeat: 0 },
      { name: 'hurt', frames: [42, 43], fps: 12, repeat: 0 },
      { name: 'knockdown', frames: [44, 45], fps: 10, repeat: 0 },
      { name: 'getup', frames: [46], fps: 8, repeat: 0 },
      { name: 'focus_roar', frames: [47], fps: 8, repeat: 0 },
    ];

    for (let t = 0; t < 4; t++) {
      const sheet = `hero_t${t}`;
      for (const def of defs) {
        const key = `${sheet}_${def.name}`;
        if (!this.anims.exists(key)) {
          this.anims.create({
            key,
            frames: this.anims.generateFrameNumbers(sheet, { frames: def.frames }),
            frameRate: def.fps,
            repeat: def.repeat,
          });
        }
      }
    }
  }

  private registerFighterAnims(keys: string[]): void {
    const defs: Array<{ name: string; frames: number[]; fps: number; repeat: number }> = [
      { name: 'idle', frames: [0, 1], fps: 5, repeat: -1 },
      { name: 'walk', frames: [2, 3, 4, 5], fps: 9, repeat: -1 },
      { name: 'windup', frames: [6, 7], fps: 9, repeat: 0 },
      { name: 'attack', frames: [8, 9, 10], fps: 13, repeat: 0 },
      { name: 'guard', frames: [11], fps: 6, repeat: 0 },
      { name: 'hurt', frames: [12, 13], fps: 12, repeat: 0 },
      { name: 'knockdown', frames: [14, 15, 16], fps: 10, repeat: 0 },
      { name: 'getup', frames: [17], fps: 8, repeat: 0 },
      { name: 'special1', frames: [18, 19, 20], fps: 12, repeat: 0 },
      { name: 'special2', frames: [21, 22, 23], fps: 11, repeat: 0 },
    ];

    for (const sheet of keys) {
      for (const def of defs) {
        const key = `${sheet}_${def.name}`;
        if (!this.anims.exists(key)) {
          this.anims.create({
            key,
            frames: this.anims.generateFrameNumbers(sheet, { frames: def.frames }),
            frameRate: def.fps,
            repeat: def.repeat,
          });
        }
      }
    }
  }
}
