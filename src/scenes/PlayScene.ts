import Phaser from 'phaser';
import { soundEngine } from '../audio/SoundEngine.ts';
import { HitStopAndCamera } from '../game/HitStopAndCamera.ts';
import { touchControls } from '../game/TouchControls.ts';
import {
  CombatMetricsState,
  HERO_MOVES,
  HeroMoveId,
  MoveSpec,
  createCombatMetrics,
  isWithinHorizontalStrike,
  isWithinZLane,
  recordHeroDamaged,
  resetStageSuit,
  resolveHeroStrike,
  selectHeavyComboMove,
  selectLightComboMove,
  stepCombatTimers,
  tryActivateFocus,
} from '../rules/combat.ts';
import {
  BLOOD_TIER_LABELS,
  BloodTier,
  DEFAULT_HERO_CONFIG,
  FIXED_DT,
  FOCUS_MAX,
  FOCUS_SPEED_MULT,
  GAME_HEIGHT,
  GAME_WIDTH,
  GRAVITY_Z,
  HERO_BASE_SPEED_X,
  HERO_BASE_SPEED_Y,
  HERO_DASH_COOLDOWN,
  HERO_DASH_DURATION,
  HERO_DASH_SPEED,
  HERO_JUMP_VELOCITY,
  STREET_Y_MAX,
  STREET_Y_MIN,
  Z_TOLERANCE_PROJECTILE,
} from '../rules/constants.ts';
import {
  BossId,
  EnemyArchetype,
  LEVELS,
  LevelConfig,
  PROP_FRAME_INDEX,
  PropKind,
} from '../rules/levels.ts';
import type { HudSnapshot } from './HudScene.ts';

interface EnemyEntity {
  id: number;
  kind: EnemyArchetype | 'boss';
  bossId?: BossId;
  displayName: string;
  spriteKey: string;
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Ellipse;
  x: number;
  y: number;
  z: number;
  vz: number;
  vx: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  speedX: number;
  speedY: number;
  damage: number;
  state: 'idle' | 'move' | 'windup' | 'attack' | 'hurt' | 'knockdown' | 'getup' | 'special' | 'counter' | 'dead';
  stateTimer: number;
  attackCooldown: number;
  specialCooldown: number;
  slotSide: 1 | -1;
  slotOffsetY: number;
  hitThisAttack: boolean;
  flashTimer: number;
  burstLeft: number;
  burstTimer: number;
  chargeDir: 1 | -1;
  telegraphGfx?: Phaser.GameObjects.Graphics;
  specialType?: 'charge' | 'slam' | 'dash_slash' | 'counter' | 'burst' | 'roll';
}

interface PropEntity {
  kind: PropKind;
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Ellipse;
  x: number;
  y: number;
  hp: number;
  drop: 'health' | 'score' | 'none';
  broken: boolean;
}

interface PickupEntity {
  kind: 'gun' | 'health' | 'score';
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Ellipse;
  label?: Phaser.GameObjects.Text;
  x: number;
  y: number;
  ammoAmount: number;
  bobPhase: number;
  collected: boolean;
}

interface ProjectileEntity {
  fromHero: boolean;
  x: number;
  y: number;
  vx: number;
  damage: number;
  life: number;
  gfx: Phaser.GameObjects.Rectangle;
  trail: Phaser.GameObjects.Rectangle;
}

interface AtmoParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  color: number;
}

export interface PlayInitData {
  levelIndex?: number;
  totalScore?: number;
}

export default class PlayScene extends Phaser.Scene {
  private levelIndex = 0;
  private level!: LevelConfig;
  private metrics!: CombatMetricsState;
  private feel = new HitStopAndCamera();

  // Fixed-step accumulator
  private accumulator = 0;
  private elapsedSec = 0;
  private paused = false;
  private stageFinished = false;
  private propsSmashed = 0;

  // Camera & Zone state
  private camScrollX = 0;
  private currentZoneIdx = 0;
  private zoneLocked = false;
  private zoneWaveIdx = 0;
  private pendingSpawns: Array<{ timeLeft: number; type: EnemyArchetype; side: 'left' | 'right'; y: number }> = [];
  private bossSpawned = false;
  private showGoPrompt = false;
  private nextEntityId = 1;

  // Hero state
  private heroSprite!: Phaser.GameObjects.Sprite;
  private heroShadow!: Phaser.GameObjects.Ellipse;
  private heroX = 160;
  private heroY = 430;
  private heroZ = 0;
  private heroVz = 0;
  private heroFacing: 1 | -1 = 1;
  private heroHp = 120;
  private heroMaxHp = 120;
  private heroState: 'idle' | 'walk' | 'attack' | 'dash' | 'hurt' | 'knockdown' | 'getup' | 'focus' | 'dead' = 'idle';
  private heroStateTimer = 0;
  private heroInvulnTimer = 0;
  private heroFlashTimer = 0;
  private heroDashCooldown = 0;
  private heroDashDirX = 1;
  private heroDashDirY = 0;
  private heroComboStepLight = 0;
  private heroComboStepHeavy = 0;
  private heroComboWindow = 0;
  private activeMove: MoveSpec | null = null;
  private activeMoveElapsedMs = 0;
  private activeMoveHitIds = new Set<number>();
  private activeMoveFiredProj = false;
  private bufferedAction: 'light' | 'heavy' | 'shoot' | 'jump' | 'dash' | null = null;
  private bufferTimer = 0;
  private afterimageTimer = 0;

  // Entities & Visuals
  private enemies: EnemyEntity[] = [];
  private props: PropEntity[] = [];
  private pickups: PickupEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private lastTargetEnemy: EnemyEntity | null = null;
  private bloodDecalGfx!: Phaser.GameObjects.Graphics;
  private atmoGfx!: Phaser.GameObjects.Graphics;
  private atmoParticles: AtmoParticle[] = [];
  private focusOverlay!: Phaser.GameObjects.Rectangle;
  private digbethTrain?: Phaser.GameObjects.Container;
  private worldTelegraphGfx!: Phaser.GameObjects.Graphics;
  private hudSyncTimer = 0;

  // Keyboard keys
  private keys!: {
    left: Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
    up: Phaser.Input.Keyboard.Key;
    down: Phaser.Input.Keyboard.Key;
    a: Phaser.Input.Keyboard.Key;
    d: Phaser.Input.Keyboard.Key;
    w: Phaser.Input.Keyboard.Key;
    s: Phaser.Input.Keyboard.Key;
    j: Phaser.Input.Keyboard.Key;
    z: Phaser.Input.Keyboard.Key;
    k: Phaser.Input.Keyboard.Key;
    x: Phaser.Input.Keyboard.Key;
    l: Phaser.Input.Keyboard.Key;
    c: Phaser.Input.Keyboard.Key;
    space: Phaser.Input.Keyboard.Key;
    shift: Phaser.Input.Keyboard.Key;
    e: Phaser.Input.Keyboard.Key;
    q: Phaser.Input.Keyboard.Key;
    p: Phaser.Input.Keyboard.Key;
    esc: Phaser.Input.Keyboard.Key;
  };

  constructor() {
    super('play');
  }

  public init(data: PlayInitData = {}): void {
    this.levelIndex = Phaser.Math.Clamp(data.levelIndex ?? 0, 0, LEVELS.length - 1);
    this.level = LEVELS[this.levelIndex];
    this.metrics = createCombatMetrics();
    this.metrics.score = data.totalScore ?? 0;
    resetStageSuit(this.metrics); // Reset suit pristine at the start of every stage

    this.feel.reset();
    this.accumulator = 0;
    this.elapsedSec = 0;
    this.paused = false;
    this.stageFinished = false;
    this.propsSmashed = 0;

    this.camScrollX = 0;
    this.currentZoneIdx = 0;
    this.zoneLocked = false;
    this.zoneWaveIdx = 0;
    this.pendingSpawns = [];
    this.bossSpawned = false;
    this.showGoPrompt = false;
    this.nextEntityId = 1;

    this.heroX = 160;
    this.heroY = 432;
    this.heroZ = 0;
    this.heroVz = 0;
    this.heroFacing = 1;
    this.heroHp = 120;
    this.heroMaxHp = 120;
    this.heroState = 'idle';
    this.heroStateTimer = 0;
    this.heroInvulnTimer = 0.6;
    this.heroFlashTimer = 0;
    this.heroDashCooldown = 0;
    this.heroComboStepLight = 0;
    this.heroComboStepHeavy = 0;
    this.heroComboWindow = 0;
    this.activeMove = null;
    this.activeMoveElapsedMs = 0;
    this.activeMoveHitIds.clear();
    this.activeMoveFiredProj = false;
    this.bufferedAction = null;
    this.bufferTimer = 0;
    this.afterimageTimer = 0;

    this.enemies = [];
    this.props = [];
    this.pickups = [];
    this.projectiles = [];
    this.lastTargetEnemy = null;
    this.atmoParticles = [];
    this.hudSyncTimer = 0;
  }

  public create(): void {
    this.cameras.main.setBounds(0, 0, this.level.worldWidth, GAME_HEIGHT);

    // 1. Multi-layer Birmingham Parallax Environment
    this.buildEnvironment();

    // 2. Destructible Birmingham Props
    this.spawnLevelProps();

    // 3. Hero Entity (2x crisp Hi-Bit scale -> 128x128 on 960x540)
    this.heroShadow = this.add.ellipse(this.heroX, this.heroY + 2, 46, 14, 0x05060b, 0.54);
    this.heroSprite = this.add
      .sprite(this.heroX, this.heroY, `${DEFAULT_HERO_CONFIG.spritePrefix}0`, 0)
      .setOrigin(0.5, 0.9)
      .setScale(2);
    this.playHeroAnim('idle');

    // 4. World telegraph layer (Boss charge corridors, Gunman red laser sights)
    this.worldTelegraphGfx = this.add.graphics().setDepth(900);

    // 5. Atmospheric particles & Per-Level Colour Grading Overlay
    this.buildAtmosphere();

    // 6. Keyboard Input Bindings
    const kb = this.input.keyboard!;
    this.keys = {
      left: kb.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT),
      right: kb.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT),
      up: kb.addKey(Phaser.Input.Keyboard.KeyCodes.UP),
      down: kb.addKey(Phaser.Input.Keyboard.KeyCodes.DOWN),
      a: kb.addKey(Phaser.Input.Keyboard.KeyCodes.A),
      d: kb.addKey(Phaser.Input.Keyboard.KeyCodes.D),
      w: kb.addKey(Phaser.Input.Keyboard.KeyCodes.W),
      s: kb.addKey(Phaser.Input.Keyboard.KeyCodes.S),
      j: kb.addKey(Phaser.Input.Keyboard.KeyCodes.J),
      z: kb.addKey(Phaser.Input.Keyboard.KeyCodes.Z),
      k: kb.addKey(Phaser.Input.Keyboard.KeyCodes.K),
      x: kb.addKey(Phaser.Input.Keyboard.KeyCodes.X),
      l: kb.addKey(Phaser.Input.Keyboard.KeyCodes.L),
      c: kb.addKey(Phaser.Input.Keyboard.KeyCodes.C),
      space: kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE),
      shift: kb.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT),
      e: kb.addKey(Phaser.Input.Keyboard.KeyCodes.E),
      q: kb.addKey(Phaser.Input.Keyboard.KeyCodes.Q),
      p: kb.addKey(Phaser.Input.Keyboard.KeyCodes.P),
      esc: kb.addKey(Phaser.Input.Keyboard.KeyCodes.ESC),
    };

    // 7. Launch parallel Arcade HUD scene
    if (this.scene.isActive('hud')) {
      this.scene.stop('hud');
    }
    this.scene.launch('hud');
    this.scene.bringToTop('hud');

    // Wire HUD control events cleanly
    const onTogglePause = () => this.togglePause();
    const onRestart = () => {
      this.paused = false;
      this.scene.restart({ levelIndex: this.levelIndex, totalScore: 0 });
    };
    const onReturnTitle = () => {
      this.paused = false;
      this.scene.stop('hud');
      this.scene.start('title');
    };
    const onToggleShake = (cb?: (on: boolean) => void) => {
      this.feel.settings.shakeStrength = this.feel.settings.shakeStrength > 0.4 ? 0.25 : 0.85;
      cb?.(this.feel.settings.shakeStrength > 0.4);
    };
    const onToggleFlash = (cb?: (reduced: boolean) => void) => {
      this.feel.settings.reduceFlashing = !this.feel.settings.reduceFlashing;
      cb?.(this.feel.settings.reduceFlashing);
    };

    this.events.on('toggle-pause', onTogglePause);
    this.events.on('restart-stage', onRestart);
    this.events.on('return-title', onReturnTitle);
    this.events.on('toggle-shake', onToggleShake);
    this.events.on('toggle-flash', onToggleFlash);
    this.events.once('shutdown', () => {
      this.events.off('toggle-pause', onTogglePause);
      this.events.off('restart-stage', onRestart);
      this.events.off('return-title', onReturnTitle);
      this.events.off('toggle-shake', onToggleShake);
      this.events.off('toggle-flash', onToggleFlash);
      soundEngine.setBossIntensity(false);
    });

    // Music + Stage Intro Banner
    soundEngine.setBossIntensity(false);
    soundEngine.startTrack(this.level.musicTrack);

    this.time.delayedCall(60, () => {
      this.emitBanner(`STAGE ${this.level.number} · ${this.level.name}`, `${this.level.timeOfDay}  —  ${this.level.subtitle}`, 2.6);
      this.pushHudSnapshot();
    });
  }

  private buildEnvironment(): void {
    const maxScroll = Math.max(1, this.level.worldWidth - GAME_WIDTH);
    // Display the 640x360 Hi-Bit Birmingham landmark panorama at 1536x405 covering upper sky + landmarks!
    // Calibrated scrollFactorX so scrollX=0 frames the left entrance landmark and scrollX=maxScroll frames the boss arena landmark!
    const panoW = 1536;
    const panoH = 420;
    const scrollFactorX = (panoW - GAME_WIDTH) / maxScroll;
    const bg = this.add
      .image(0, -18, this.level.bgKey)
      .setOrigin(0, 0)
      .setDisplaySize(panoW, panoH)
      .setScrollFactor(scrollFactorX, 0)
      .setDepth(1);

    // Optional Level 3 Animated Silhouette Train crossing Bordesley Viaduct!
    if (this.level.number === 3) {
      const cars: Phaser.GameObjects.GameObject[] = [];
      for (let i = 0; i < 6; i++) {
        cars.push(this.add.rectangle(i * 76, 0, 70, 18, 0x0b0e18, 0.92).setOrigin(0, 0.5));
        for (let w = 0; w < 4; w++) {
          cars.push(this.add.rectangle(i * 76 + 8 + w * 15, -1, 9, 5, 0xf6c453, 0.78).setOrigin(0, 0.5));
        }
      }
      // Headlight beam
      cars.push(this.add.triangle(466, 0, 0, -4, 48, -14, 48, 12, 0xfff3c4, 0.22).setOrigin(0, 0.5));
      this.digbethTrain = this.add.container(-520, 96, cars).setScrollFactor(scrollFactorX * 0.95, 0).setDepth(2);
    }

    // ScrollFactor 1.0 Street / Promenade Floor Plane (2.5D belt-scroller gameplay lane)
    const floorGfx = this.add.graphics().setDepth(4);
    const streetTop = STREET_Y_MIN - 14;
    const streetH = GAME_HEIGHT - streetTop;

    // Gradient tarmac/plaza base
    floorGfx.fillGradientStyle(
      this.level.floorTopColor,
      this.level.floorTopColor,
      this.level.floorBottomColor,
      this.level.floorBottomColor,
      0.92,
      0.92,
      0.98,
      0.98
    );
    floorGfx.fillRect(0, streetTop, this.level.worldWidth, streetH);

    // Crisp Birmingham kerbstone separating parallax architecture from walkable street
    floorGfx.fillStyle(this.level.curbColor, 1);
    floorGfx.fillRect(0, streetTop - 6, this.level.worldWidth, 10);
    floorGfx.fillStyle(this.level.curbHighlight, 0.75);
    floorGfx.fillRect(0, streetTop - 6, this.level.worldWidth, 2);

    // Subtle paving slabs / tarmac seam cues for authentic movement speed read
    floorGfx.lineStyle(1, this.level.laneLineColor, 0.35);
    for (let x = 0; x < this.level.worldWidth; x += 96) {
      floorGfx.lineBetween(x, streetTop + 4, x - 26, GAME_HEIGHT);
    }
    // Centre promenade / road dash marks
    floorGfx.fillStyle(this.level.curbHighlight, this.level.number === 1 ? 0.16 : 0.22);
    for (let x = 40; x < this.level.worldWidth; x += 140) {
      floorGfx.fillRect(x, (STREET_Y_MIN + STREET_Y_MAX) / 2, 54, 3);
    }

    // Rain-slicked reflections for Bullring & Digbeth
    if (this.level.number >= 2) {
      const reflColors = this.level.number === 2 ? [0x4ea8ff, 0xe2ecff, 0xf5a623] : [0xff4fa3, 0x38bdf8, 0xf59e0b];
      for (let x = 70; x < this.level.worldWidth; x += 180) {
        const col = reflColors[(x / 180) % reflColors.length | 0];
        floorGfx.fillStyle(col, 0.13);
        floorGfx.fillEllipse(x, STREET_Y_MIN + 46 + ((x * 13) % 72), 94, 16);
      }
    }

    // Persistent floor blood splatter decals drawn during combat
    this.bloodDecalGfx = this.add.graphics().setDepth(6);
    void bg;
  }

  private buildAtmosphere(): void {
    this.atmoGfx = this.add.graphics().setScrollFactor(0).setDepth(950);
    const count = this.level.atmosphere === 'rain' ? 75 : this.level.atmosphere === 'golden_dust' ? 38 : 34;
    for (let i = 0; i < count; i++) {
      if (this.level.atmosphere === 'rain') {
        this.atmoParticles.push({
          x: Math.random() * GAME_WIDTH,
          y: Math.random() * GAME_HEIGHT,
          vx: -115,
          vy: 510 + Math.random() * 190,
          size: 13 + Math.random() * 12,
          alpha: 0.22 + Math.random() * 0.25,
          color: 0xaad4ff,
        });
      } else if (this.level.atmosphere === 'golden_dust') {
        this.atmoParticles.push({
          x: Math.random() * GAME_WIDTH,
          y: Math.random() * GAME_HEIGHT,
          vx: 14 + Math.random() * 22,
          vy: -6 + Math.random() * 14,
          size: 2 + Math.random() * 2.5,
          alpha: 0.22 + Math.random() * 0.35,
          color: i % 3 === 0 ? 0xffd27d : 0xffa63d,
        });
      } else {
        // Digbeth drifting neon mist & embers
        const cols = [0xff4fa3, 0x38bdf8, 0xf59e0b, 0xd9f99d];
        this.atmoParticles.push({
          x: Math.random() * GAME_WIDTH,
          y: Math.random() * GAME_HEIGHT,
          vx: -18 - Math.random() * 24,
          vy: -8 + Math.random() * 16,
          size: 2.5 + Math.random() * 3.5,
          alpha: 0.16 + Math.random() * 0.26,
          color: cols[i % cols.length],
        });
      }
    }

    // Per-level signature colour-grade screen wash
    this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, this.level.gradeTint, this.level.gradeAlpha)
      .setScrollFactor(0)
      .setDepth(960)
      .setBlendMode(Phaser.BlendModes.ADD);

    // Heightened Focus power-up pulse overlay
    this.focusOverlay = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, this.level.focusGradeTint, 0)
      .setScrollFactor(0)
      .setDepth(965)
      .setBlendMode(Phaser.BlendModes.ADD);
  }

  private spawnLevelProps(): void {
    for (const p of this.level.props) {
      const baseFrame = PROP_FRAME_INDEX[p.kind];
      const shadow = this.add.ellipse(p.x, p.y + 4, 42, 12, 0x05060b, 0.44).setDepth(p.y - 2);
      const sprite = this.add
        .sprite(p.x, p.y, 'props_sheet', baseFrame)
        .setOrigin(0.5, 0.88)
        .setScale(1.45)
        .setDepth(p.y);
      this.props.push({
        kind: p.kind,
        sprite,
        shadow,
        x: p.x,
        y: p.y,
        hp: 2,
        drop: p.drop,
        broken: false,
      });
    }
  }

  private spawnPickup(kind: 'gun' | 'health' | 'score', x: number, y: number, ammoAmount = 12): void {
    const frame = kind === 'gun' ? 0 : kind === 'health' ? 1 : 2;
    const shadow = this.add.ellipse(x, y + 4, 30, 9, 0x05060b, 0.45).setDepth(y - 2);
    const sprite = this.add
      .sprite(x, y - 6, 'pickups_sheet', frame)
      .setOrigin(0.5, 0.85)
      .setScale(1.45)
      .setDepth(y);
    let label: Phaser.GameObjects.Text | undefined;
    if (kind === 'gun') {
      label = this.add
        .text(x, y - 48, '9MM SIDEARM  [L / C]', {
          fontFamily: 'monospace',
          fontSize: '10px',
          color: '#bae6fd',
          backgroundColor: '#0b1628dd',
          padding: { x: 5, y: 2 },
          fontStyle: 'bold',
        })
        .setOrigin(0.5)
        .setDepth(y + 10);
    }
    this.pickups.push({
      kind,
      sprite,
      shadow,
      label,
      x,
      y,
      ammoAmount,
      bobPhase: Math.random() * Math.PI * 2,
      collected: false,
    });
  }

  // ---- Main Update Loop (Fixed 60 FPS Simulation + Unscaled Shake) ----

  public update(_time: number, delta: number): void {
    // Pause key works anytime
    if (Phaser.Input.Keyboard.JustDown(this.keys.p) || Phaser.Input.Keyboard.JustDown(this.keys.esc)) {
      this.togglePause();
    }

    // Trauma shake decays smoothly on real wall-clock time even during hit-stop
    this.feel.updateShake();
    this.applyCameraPosition();

    if (this.paused || this.stageFinished) return;

    // Sample discrete JustDown inputs BEFORE fixed-step loop so no tap is missed during hit-stop
    this.captureInputBuffers();

    // Update ambient atmosphere smoothly even during short hit-stops
    const realDt = Math.min(0.05, delta / 1000);
    this.updateAtmosphere(realDt);

    if (this.feel.isFrozen()) {
      return;
    }

    this.accumulator = Math.min(this.accumulator + realDt, FIXED_DT * 4);
    while (this.accumulator >= FIXED_DT) {
      this.stepSimulation(FIXED_DT);
      this.accumulator -= FIXED_DT;
    }

    this.hudSyncTimer += realDt;
    if (this.hudSyncTimer >= 0.04) {
      this.hudSyncTimer = 0;
      this.pushHudSnapshot();
    }
  }

  private togglePause(): void {
    if (this.stageFinished || this.heroState === 'dead') return;
    this.paused = !this.paused;
    this.scene.get('hud').events.emit('pause-state', this.paused);
  }

  private captureInputBuffers(): void {
    const touch = touchControls.consumeSnapshot();
    const pressedLight = Phaser.Input.Keyboard.JustDown(this.keys.j) || Phaser.Input.Keyboard.JustDown(this.keys.z) || touch.justPressed.light;
    const pressedHeavy = Phaser.Input.Keyboard.JustDown(this.keys.k) || Phaser.Input.Keyboard.JustDown(this.keys.x) || touch.justPressed.heavy;
    const pressedShoot = Phaser.Input.Keyboard.JustDown(this.keys.l) || Phaser.Input.Keyboard.JustDown(this.keys.c) || touch.justPressed.shoot;
    const pressedJump = Phaser.Input.Keyboard.JustDown(this.keys.space) || touch.justPressed.jump;
    const pressedDash = Phaser.Input.Keyboard.JustDown(this.keys.shift) || touch.justPressed.dash;
    const pressedFocus = Phaser.Input.Keyboard.JustDown(this.keys.e) || Phaser.Input.Keyboard.JustDown(this.keys.q) || touch.justPressed.focus;

    if (pressedFocus && this.heroState !== 'dead' && this.heroState !== 'knockdown') {
      if (tryActivateFocus(this.metrics)) {
        soundEngine.playFocusActivate();
        this.heroInvulnTimer = Math.max(this.heroInvulnTimer, 0.55);
        this.heroState = 'focus';
        this.heroStateTimer = 0.24;
        this.activeMove = null;
        this.playHeroAnim('focus_roar');
        this.feel.addTrauma(0.55);
        this.spawnFloatingText(this.heroX, this.heroY - 96, 'ADRENALINE FOCUS!', '#fbbf24', '20px');
        this.pushHudSnapshot();
      }
    }

    if (pressedShoot) {
      this.bufferedAction = 'shoot';
      this.bufferTimer = 0.14;
    } else if (pressedHeavy) {
      this.bufferedAction = 'heavy';
      this.bufferTimer = 0.14;
    } else if (pressedLight) {
      this.bufferedAction = 'light';
      this.bufferTimer = 0.14;
    } else if (pressedDash) {
      this.bufferedAction = 'dash';
      this.bufferTimer = 0.12;
    } else if (pressedJump) {
      this.bufferedAction = 'jump';
      this.bufferTimer = 0.12;
    }

    // Store continuous touch move vector on instance for stepHero
    this._touchMoveX = touch.moveX;
    this._touchMoveY = touch.moveY;
  }

  private _touchMoveX = 0;
  private _touchMoveY = 0;

  private stepSimulation(dt: number): void {
    this.elapsedSec += dt;
    stepCombatTimers(this.metrics, dt);

    if (this.bufferTimer > 0) {
      this.bufferTimer -= dt;
      if (this.bufferTimer <= 0) this.bufferedAction = null;
    }

    this.stepZones(dt);
    this.stepHero(dt);
    this.stepEnemies(dt);
    this.stepProjectiles(dt);
    this.stepPickups(dt);
    this.updateCameraScroll(dt);
    this.drawWorldTelegraphs();
  }

  // ---- Zone & Wave Progression ----

  private stepZones(dt: number): void {
    // Process queued wave spawns
    for (let i = this.pendingSpawns.length - 1; i >= 0; i--) {
      this.pendingSpawns[i].timeLeft -= dt * 1000;
      if (this.pendingSpawns[i].timeLeft <= 0) {
        const sp = this.pendingSpawns.splice(i, 1)[0];
        this.spawnEnemy(sp.type, sp.side, sp.y);
      }
    }

    if (this.currentZoneIdx >= this.level.zones.length) return;
    const zone = this.level.zones[this.currentZoneIdx];

    // Trigger zone lock when camera reaches zone lockX
    if (!this.zoneLocked && this.camScrollX >= zone.lockX - 4) {
      this.camScrollX = zone.lockX;
      this.zoneLocked = true;
      this.zoneWaveIdx = 0;
      this.showGoPrompt = false;

      if (zone.isGunZone && zone.gunPickupX && zone.gunPickupY) {
        this.spawnPickup('gun', zone.gunPickupX, zone.gunPickupY, zone.gunAmmo ?? 12);
        this.emitBanner('GUN-FU SET-PIECE', 'GRAB THE 9MM SIDEARM  [L / C]  —  ARMED WAVE INCOMING', 2.4);
      }

      if (zone.isBossZone && !this.bossSpawned) {
        this.bossSpawned = true;
        soundEngine.playBossAlarm();
        soundEngine.setBossIntensity(true);
        this.spawnBoss();
        this.emitBanner(this.level.boss.name, `${this.level.boss.title}  ·  ${zone.landmarkHint}`, 2.6);
      }

      this.queueZoneWave(zone.waves[0]);
      return;
    }

    if (this.zoneLocked) {
      const aliveCount = this.enemies.filter((e) => e.state !== 'dead').length;
      if (aliveCount === 0 && this.pendingSpawns.length === 0) {
        this.zoneWaveIdx += 1;
        if (this.zoneWaveIdx < zone.waves.length) {
          this.queueZoneWave(zone.waves[this.zoneWaveIdx]);
        } else {
          // Zone Cleared!
          this.zoneLocked = false;
          this.currentZoneIdx += 1;
          if (this.currentZoneIdx >= this.level.zones.length) {
            this.completeStage();
          } else {
            this.showGoPrompt = true;
            soundEngine.playGoPrompt();
          }
        }
      }
    }
  }

  private queueZoneWave(wave: Array<{ type: EnemyArchetype; side: 'left' | 'right'; y: number; delayMs: number }> | undefined): void {
    if (!wave) return;
    for (const sp of wave) {
      this.pendingSpawns.push({ timeLeft: sp.delayMs, type: sp.type, side: sp.side, y: sp.y });
    }
  }

  private completeStage(): void {
    this.stageFinished = true;
    soundEngine.setBossIntensity(false);
    soundEngine.playGoPrompt();
    this.emitBanner(`STAGE ${this.level.number} CLEAR`, `${this.level.name} SECURED`, 1.8);
    this.time.delayedCall(1550, () => {
      this.scene.stop('hud');
      this.scene.start('stage-clear', {
        levelIndex: this.levelIndex,
        score: this.metrics.score,
        maxCombo: this.metrics.maxCombo,
        propsSmashed: this.propsSmashed,
        suitTier: this.metrics.suitTier,
        elapsedSec: this.elapsedSec,
      });
    });
  }

  // ---- Hero Movement & 3-Discipline + Gun-Fu Combat ----

  private stepHero(dt: number): void {
    if (this.heroInvulnTimer > 0) this.heroInvulnTimer = Math.max(0, this.heroInvulnTimer - dt);
    if (this.heroDashCooldown > 0) this.heroDashCooldown = Math.max(0, this.heroDashCooldown - dt);
    if (this.heroComboWindow > 0) {
      this.heroComboWindow = Math.max(0, this.heroComboWindow - dt);
      if (this.heroComboWindow === 0) {
        this.heroComboStepLight = 0;
        this.heroComboStepHeavy = 0;
      }
    }

    if (this.heroFlashTimer > 0) {
      this.heroFlashTimer -= dt;
      if (this.heroFlashTimer <= 0) this.heroSprite.clearTint();
    }

    // Jump Z physics
    if (this.heroZ > 0 || this.heroVz > 0) {
      this.heroZ += this.heroVz * dt;
      this.heroVz -= GRAVITY_Z * dt;
      if (this.heroZ <= 0) {
        this.heroZ = 0;
        this.heroVz = 0;
        if (this.activeMove?.id === 'fly_kick') {
          this.activeMove = null;
          this.heroState = 'idle';
        }
      }
    }

    const kbX =
      (this.keys.right.isDown || this.keys.d.isDown ? 1 : 0) -
      (this.keys.left.isDown || this.keys.a.isDown ? 1 : 0);
    const kbY =
      (this.keys.down.isDown || this.keys.s.isDown ? 1 : 0) -
      (this.keys.up.isDown || this.keys.w.isDown ? 1 : 0);
    const moveX = Math.abs(this._touchMoveX) > 0.12 ? this._touchMoveX : kbX;
    const moveY = Math.abs(this._touchMoveY) > 0.12 ? this._touchMoveY : kbY;

    if (this.heroState === 'dead') {
      this.syncHeroVisuals();
      return;
    }

    if (this.heroState === 'hurt' || this.heroState === 'knockdown' || this.heroState === 'getup' || this.heroState === 'focus') {
      this.heroStateTimer -= dt;
      if (this.heroStateTimer <= 0) {
        if (this.heroState === 'knockdown') {
          this.heroState = 'getup';
          this.heroStateTimer = 0.24;
          this.heroInvulnTimer = 0.7;
          this.playHeroAnim('getup');
        } else {
          this.heroState = 'idle';
        }
      }
      this.syncHeroVisuals();
      return;
    }

    if (this.heroState === 'dash') {
      this.heroStateTimer -= dt;
      this.heroX += this.heroDashDirX * HERO_DASH_SPEED * dt;
      this.heroY += this.heroDashDirY * HERO_DASH_SPEED * 0.55 * dt;
      this.clampHeroBounds();
      this.spawnAfterimage(0x7dd3fc);
      if (this.heroStateTimer <= 0) {
        this.heroState = 'idle';
      }
      this.syncHeroVisuals();
      return;
    }

    if (this.heroState === 'attack' && this.activeMove) {
      this.activeMoveElapsedMs += dt * 1000;
      const mv = this.activeMove;

      // Forward combat lunge during startup/early active
      if (this.activeMoveElapsedMs <= mv.startupMs + 55) {
        this.heroX += this.heroFacing * mv.lungeX * 3.8 * dt;
        this.clampHeroBounds();
      }

      // Active hit window
      if (this.activeMoveElapsedMs >= mv.startupMs && this.activeMoveElapsedMs <= mv.startupMs + mv.activeMs) {
        if (mv.isProjectile) {
          if (!this.activeMoveFiredProj) {
            this.activeMoveFiredProj = true;
            this.fireHeroBullet(mv);
          }
        } else {
          this.checkHeroMeleeHits(mv);
        }
      }

      // Allow snappy combo cancel late in recovery
      const totalMs = mv.startupMs + mv.activeMs + mv.recoveryMs;
      if (this.activeMoveElapsedMs >= mv.startupMs + mv.activeMs + mv.recoveryMs * 0.45 && this.bufferedAction) {
        const next = this.bufferedAction;
        if (next === 'dash' && this.heroDashCooldown <= 0) {
          this.startDash(moveX, moveY);
          this.syncHeroVisuals();
          return;
        }
        if (next === 'light' || next === 'heavy' || next === 'shoot') {
          this.consumeCombatAction(next, moveX);
          this.syncHeroVisuals();
          return;
        }
      }

      if (this.activeMoveElapsedMs >= totalMs) {
        this.activeMove = null;
        this.heroState = 'idle';
      }
      this.syncHeroVisuals();
      return;
    }

    // ---- Free movement & action triggers ----
    if (this.bufferedAction === 'dash' && this.heroDashCooldown <= 0 && this.heroZ === 0) {
      this.startDash(moveX, moveY);
      this.syncHeroVisuals();
      return;
    }
    if (this.bufferedAction === 'jump' && this.heroZ === 0) {
      this.bufferedAction = null;
      this.heroVz = HERO_JUMP_VELOCITY;
      this.heroZ = 1;
      soundEngine.playWhoosh(false);
      this.playHeroAnim('jump');
    }
    if (this.bufferedAction === 'light' || this.bufferedAction === 'heavy' || this.bufferedAction === 'shoot') {
      this.consumeCombatAction(this.bufferedAction, moveX);
      this.syncHeroVisuals();
      return;
    }

    const focusMult = this.metrics.focusActiveTimer > 0 ? FOCUS_SPEED_MULT : 1;
    if (Math.abs(moveX) > 0.08 || Math.abs(moveY) > 0.08) {
      const mag = Math.hypot(moveX, moveY);
      const nx = moveX / Math.max(1, mag);
      const ny = moveY / Math.max(1, mag);
      this.heroX += nx * HERO_BASE_SPEED_X * focusMult * dt;
      this.heroY += ny * HERO_BASE_SPEED_Y * focusMult * dt;
      if (Math.abs(moveX) > 0.1) this.heroFacing = moveX > 0 ? 1 : -1;
      this.clampHeroBounds();

      if (this.heroZ === 0) {
        this.heroState = 'walk';
        this.playHeroAnim('walk');
      }
      if (this.metrics.focusActiveTimer > 0) {
        this.afterimageTimer -= dt;
        if (this.afterimageTimer <= 0) {
          this.afterimageTimer = 0.055;
          this.spawnAfterimage(0xfbbf24);
        }
      }
    } else if (this.heroZ === 0) {
      this.heroState = 'idle';
      this.playHeroAnim('idle');
    }

    this.syncHeroVisuals();
  }

  private startDash(moveX: number, moveY: number): void {
    this.bufferedAction = null;
    this.activeMove = null;
    this.heroState = 'dash';
    this.heroStateTimer = HERO_DASH_DURATION;
    this.heroInvulnTimer = Math.max(this.heroInvulnTimer, HERO_DASH_DURATION + 0.06);
    this.heroDashCooldown = HERO_DASH_COOLDOWN;
    this.heroDashDirX = Math.abs(moveX) > 0.1 ? (moveX > 0 ? 1 : -1) : this.heroFacing;
    this.heroDashDirY = Math.abs(moveY) > 0.1 ? Math.sign(moveY) * 0.65 : 0;
    this.heroFacing = this.heroDashDirX >= 0 ? 1 : -1;
    soundEngine.playWhoosh(true);
    this.playHeroAnim('dash');
  }

  private consumeCombatAction(action: 'light' | 'heavy' | 'shoot', moveX: number): void {
    this.bufferedAction = null;
    if (Math.abs(moveX) > 0.15) this.heroFacing = moveX > 0 ? 1 : -1;

    const closeEnemy = this.hasCloseEnemy(74);
    const pointBlankEnemy = this.hasCloseEnemy(88);
    const holdingForward = moveX * this.heroFacing > 0.25;
    const holdingBack = moveX * this.heroFacing < -0.25;

    let moveId: HeroMoveId;
    if (action === 'shoot') {
      if (this.metrics.ammo <= 0) {
        // Seamlessly fall back to martial arts kick when out of ammo
        moveId = selectHeavyComboMove(this.heroComboStepHeavy, closeEnemy, this.heroZ > 6, holdingBack);
        this.heroComboStepHeavy = (this.heroComboStepHeavy + 1) % 3;
      } else {
        this.metrics.ammo = Math.max(0, this.metrics.ammo - 1);
        moveId = pointBlankEnemy ? 'gun_fu' : 'shoot';
        soundEngine.playGunshot(moveId === 'gun_fu');
        this.spawnBrassCasing(this.heroX + this.heroFacing * 12, this.heroY - this.heroZ - 58);
      }
    } else if (action === 'light') {
      if (this.heroZ > 8) {
        moveId = 'fly_kick';
      } else {
        moveId = selectLightComboMove(this.heroComboStepLight, closeEnemy, holdingForward);
        this.heroComboStepLight = (this.heroComboStepLight + 1) % 4;
      }
      soundEngine.playWhoosh(false);
    } else {
      moveId = selectHeavyComboMove(this.heroComboStepHeavy, closeEnemy, this.heroZ > 8, holdingBack);
      this.heroComboStepHeavy = (this.heroComboStepHeavy + 1) % 3;
      soundEngine.playWhoosh(true);
    }

    const spec = HERO_MOVES[moveId];
    this.activeMove = spec;
    this.activeMoveElapsedMs = 0;
    this.activeMoveHitIds.clear();
    this.activeMoveFiredProj = false;
    this.heroState = 'attack';
    this.heroComboWindow = 0.68;
    this.playHeroAnim(spec.animKey, true);
  }

  private hasCloseEnemy(maxDist: number): boolean {
    return this.enemies.some(
      (e) =>
        e.state !== 'dead' &&
        e.state !== 'knockdown' &&
        isWithinZLane(this.heroY, e.y, 34) &&
        Math.abs(e.x - this.heroX) <= maxDist
    );
  }

  private checkHeroMeleeHits(mv: MoveSpec): void {
    // 1. Check enemies
    for (const enemy of this.enemies) {
      if (enemy.state === 'dead' || enemy.state === 'knockdown' || this.activeMoveHitIds.has(enemy.id)) continue;
      if (!isWithinZLane(this.heroY, enemy.y, mv.zTolerance)) continue;
      if (!isWithinHorizontalStrike(this.heroX, this.heroFacing, enemy.x, mv.rangeX, mv.reachBehind)) continue;

      this.activeMoveHitIds.add(enemy.id);

      // Boss 2 Counter-Stance riposte check!
      if (enemy.state === 'counter' && mv.id !== 'gun_fu') {
        enemy.state = 'attack';
        enemy.stateTimer = 0.34;
        enemy.hitThisAttack = false;
        this.playEnemyAnim(enemy, 'special1', true);
        this.spawnFloatingText(enemy.x, enemy.y - 102, 'COUNTER!', '#38bdf8', '16px');
        this.damageHero(Math.round(enemy.damage * 0.85), enemy.x < this.heroX ? 1 : -1, false);
        continue;
      }

      this.applyHeroHitToEnemy(enemy, mv);
    }

    // 2. Check destructible Birmingham props
    for (const prop of this.props) {
      if (prop.broken) continue;
      const propKey = -1000 - this.props.indexOf(prop);
      if (this.activeMoveHitIds.has(propKey)) continue;
      if (!isWithinZLane(this.heroY, prop.y, 32)) continue;
      if (!isWithinHorizontalStrike(this.heroX, this.heroFacing, prop.x, mv.rangeX + 8, mv.reachBehind)) continue;

      this.activeMoveHitIds.add(propKey);
      this.hitProp(prop);
    }
  }

  private applyHeroHitToEnemy(enemy: EnemyEntity, mv: MoveSpec): void {
    const res = resolveHeroStrike(this.metrics, mv, Math.random());
    enemy.hp = Math.max(0, enemy.hp - res.damage);
    this.lastTargetEnemy = enemy;

    // Feedback bundle (game-feel skill)
    const hitTier = res.isCrit ? 'crit' : mv.damage >= 20 ? 'heavy' : 'light';
    soundEngine.playHit(hitTier);
    this.feel.triggerHitStop(res.isCrit ? Math.max(mv.hitStopMs, 78) : mv.hitStopMs);
    this.feel.addTrauma(res.isCrit ? Math.min(1, mv.shakeTrauma + 0.25) : mv.shakeTrauma);

    // Impact sparks & blood decals
    const hitX = (this.heroX + enemy.x) * 0.5 + this.heroFacing * 10;
    const hitY = enemy.y - 54;
    this.spawnHitSparks(hitX, hitY, res.isCrit);
    this.paintBloodDecal(enemy.x, enemy.y + 4, res.isCrit ? 1.5 : 1);

    // Floating damage + crit popup
    this.spawnFloatingText(
      enemy.x + (Math.random() - 0.5) * 16,
      enemy.y - 96,
      res.isCrit ? `CRIT ${res.damage}!` : `${res.damage}`,
      res.isCrit ? '#fbbf24' : '#fff8ee',
      res.isCrit ? '18px' : '14px'
    );

    // Phaser 4 fill tint flash (using setTint + TintModes.FILL per phaser-core skill!)
    if (!this.feel.settings.reduceFlashing) {
      enemy.sprite.setTint(res.isCrit ? 0xfbbf24 : 0xffffff).setTintMode(Phaser.TintModes.FILL);
      enemy.flashTimer = 0.085;
    }

    // Dynamic 4-tier Blood-Reactive Cream Suit progression!
    if (res.tierChanged) {
      this.onHeroSuitTierUp(res.newTier);
    }

    // Knockback & state transition
    const kbDir = enemy.x >= this.heroX ? 1 : -1;
    const bossResist = enemy.kind === 'boss' ? 0.52 : 1;
    enemy.vx = kbDir * mv.knockbackX * bossResist;

    if (enemy.hp <= 0) {
      enemy.state = 'dead';
      enemy.stateTimer = 0.85;
      enemy.vz = 220;
      enemy.z = 2;
      this.metrics.score += enemy.kind === 'boss' ? 2500 : 300;
      this.feel.triggerHitStop(enemy.kind === 'boss' ? 115 : 65);
      this.playEnemyAnim(enemy, 'knockdown', true);
      if (enemy.kind === 'boss') {
        this.spawnFloatingText(enemy.x, enemy.y - 115, 'K.O.!', '#fbbf24', '28px');
      }
    } else if (mv.knockdown && (enemy.kind !== 'boss' || mv.id === 'gun_fu' || mv.id === 'spin_kick')) {
      enemy.state = 'knockdown';
      enemy.stateTimer = enemy.kind === 'boss' ? 0.65 : 1.05;
      enemy.vz = Math.max(170, mv.launchZ * bossResist);
      enemy.z = 2;
      this.playEnemyAnim(enemy, 'knockdown', true);
    } else {
      // Boss super-armour during mid-special attacks (cannot be stun-locked out of telegraph)
      if (!(enemy.kind === 'boss' && enemy.state === 'special')) {
        enemy.state = 'hurt';
        enemy.stateTimer = enemy.kind === 'boss' ? 0.2 : 0.34;
        this.playEnemyAnim(enemy, 'hurt', true);
      }
    }
  }

  private onHeroSuitTierUp(tier: BloodTier): void {
    const currentAnim = this.heroSprite.anims.currentAnim?.key;
    const suffix = currentAnim ? currentAnim.replace(/^hero_t\d_/, '') : 'idle';
    this.heroSprite.setTexture(`${DEFAULT_HERO_CONFIG.spritePrefix}${tier}`);
    this.playHeroAnim(suffix, true);
    this.spawnFloatingText(this.heroX, this.heroY - 118, `SUIT TIER ${tier} · ${BLOOD_TIER_LABELS[tier]}`, '#ef4444', '12px');
    this.pushHudSnapshot();
  }

  private fireHeroBullet(mv: MoveSpec): void {
    const bx = this.heroX + this.heroFacing * 34;
    const by = this.heroY - this.heroZ - 58;
    const gfx = this.add.rectangle(bx, by, 14, 4, 0xfff3c4).setDepth(this.heroY + 5);
    const trail = this.add.rectangle(bx - this.heroFacing * 18, by, 28, 2, 0xf59e0b, 0.72).setDepth(this.heroY + 4);
    this.projectiles.push({
      fromHero: true,
      x: bx,
      y: this.heroY,
      vx: this.heroFacing * 780,
      damage: mv.damage,
      life: 0.72,
      gfx,
      trail,
    });
    this.feel.addTrauma(0.2);
  }

  private hitProp(prop: PropEntity): void {
    prop.hp -= 1;
    soundEngine.playPropBreak();
    this.feel.addTrauma(0.2);
    this.spawnHitSparks(prop.x, prop.y - 24, false);

    if (prop.hp === 1) {
      prop.sprite.setFrame(PROP_FRAME_INDEX[prop.kind] + 1);
      this.tweens.add({ targets: prop.sprite, x: prop.x + 5, duration: 45, yoyo: true, repeat: 2 });
    } else {
      prop.broken = true;
      this.propsSmashed += 1;
      this.metrics.score += 150;
      prop.sprite.destroy();
      prop.shadow.destroy();
      // Flying wooden/metal debris chunks
      for (let i = 0; i < 8; i++) {
        const chunk = this.add.rectangle(prop.x, prop.y - 20, 7, 5, i % 2 === 0 ? 0xb47842 : 0x566276).setDepth(prop.y + 4);
        this.tweens.add({
          targets: chunk,
          x: prop.x + (Math.random() - 0.5) * 110,
          y: prop.y + (Math.random() - 0.5) * 44,
          angle: Math.random() * 260,
          alpha: 0,
          duration: 360 + Math.random() * 140,
          onComplete: () => chunk.destroy(),
        });
      }
      if (prop.drop !== 'none') {
        this.spawnPickup(prop.drop, prop.x, prop.y);
      }
    }
  }

  private damageHero(amount: number, knockDir: 1 | -1, knockdown: boolean): void {
    if (this.heroInvulnTimer > 0 || this.heroState === 'dead') return;
    this.heroHp = Math.max(0, this.heroHp - amount);
    const tierRes = recordHeroDamaged(this.metrics, amount);
    if (tierRes.tierChanged) this.onHeroSuitTierUp(tierRes.newTier);

    soundEngine.playHit('heavy');
    this.feel.triggerHitStop(44);
    this.feel.addTrauma(0.42);
    this.paintBloodDecal(this.heroX, this.heroY + 4, 1.1);
    this.spawnFloatingText(this.heroX, this.heroY - 94, `-${amount}`, '#ef4444', '15px');

    if (!this.feel.settings.reduceFlashing) {
      this.heroSprite.setTint(0xef4444).setTintMode(Phaser.TintModes.FILL);
      this.heroFlashTimer = 0.12;
    }

    this.activeMove = null;
    this.heroX += knockDir * 24;
    this.clampHeroBounds();

    if (this.heroHp <= 0) {
      this.heroState = 'dead';
      this.heroVz = 180;
      this.heroZ = 2;
      this.playHeroAnim('knockdown', true);
      this.time.delayedCall(1200, () => {
        this.scene.stop('hud');
        this.scene.start('gameover', {
          levelIndex: this.levelIndex,
          score: this.metrics.score,
          maxCombo: this.metrics.maxCombo,
        });
      });
    } else if (knockdown) {
      this.heroState = 'knockdown';
      this.heroStateTimer = 0.72;
      this.heroInvulnTimer = 0.9;
      this.heroVz = 185;
      this.heroZ = 2;
      this.playHeroAnim('knockdown', true);
    } else {
      this.heroState = 'hurt';
      this.heroStateTimer = 0.28;
      this.heroInvulnTimer = 0.48;
      this.playHeroAnim('hurt', true);
    }
    this.pushHudSnapshot();
  }

  // ---- Enemies & 3 Distinct Boss AI ----

  private spawnEnemy(type: EnemyArchetype, side: 'left' | 'right', y: number): void {
    const x = side === 'left' ? Math.max(24, this.camScrollX - 36) : Math.min(this.level.worldWidth - 24, this.camScrollX + GAME_WIDTH + 36);
    const clampedY = Phaser.Math.Clamp(y, STREET_Y_MIN + 8, STREET_Y_MAX - 8);
    const stats: Record<EnemyArchetype, { name: string; key: string; hp: number; sx: number; sy: number; dmg: number }> = {
      brawler: { name: 'STREET BRAWLER', key: 'enemy_brawler', hp: 72, sx: 118, sy: 84, dmg: 11 },
      striker: { name: 'AGILE STRIKER', key: 'enemy_striker', hp: 58, sx: 174, sy: 120, dmg: 10 },
      thug: { name: 'PIPE ENFORCER', key: 'enemy_thug', hp: 88, sx: 126, sy: 88, dmg: 15 },
      gunman: { name: 'SYNDICATE GUNMAN', key: 'enemy_gunman', hp: 64, sx: 128, sy: 96, dmg: 14 },
    };
    const st = stats[type];
    const shadow = this.add.ellipse(x, clampedY + 2, 42, 13, 0x05060b, 0.5);
    const sprite = this.add.sprite(x, clampedY, st.key, 0).setOrigin(0.5, 0.9).setScale(2);

    const entity: EnemyEntity = {
      id: this.nextEntityId++,
      kind: type,
      displayName: st.name,
      spriteKey: st.key,
      sprite,
      shadow,
      x,
      y: clampedY,
      z: 0,
      vz: 0,
      vx: 0,
      facing: side === 'left' ? 1 : -1,
      hp: st.hp,
      maxHp: st.hp,
      speedX: st.sx,
      speedY: st.sy,
      damage: st.dmg,
      state: 'move',
      stateTimer: 0,
      attackCooldown: 0.6 + Math.random() * 0.6,
      specialCooldown: 2.5,
      slotSide: side === 'left' ? -1 : 1,
      slotOffsetY: (Math.random() - 0.5) * 28,
      hitThisAttack: false,
      flashTimer: 0,
      burstLeft: 0,
      burstTimer: 0,
      chargeDir: -1,
    };
    this.playEnemyAnim(entity, 'walk');
    this.enemies.push(entity);
  }

  private spawnBoss(): void {
    const b = this.level.boss;
    const x = Math.min(this.level.worldWidth - 70, this.camScrollX + GAME_WIDTH - 90);
    const y = 428;
    const shadow = this.add.ellipse(x, y + 4, 62, 18, 0x05060b, 0.58);
    const sprite = this.add.sprite(x, y, b.spriteKey, 0).setOrigin(0.5, 0.9).setScale(2.15);

    const entity: EnemyEntity = {
      id: this.nextEntityId++,
      kind: 'boss',
      bossId: b.id,
      displayName: b.name,
      spriteKey: b.spriteKey,
      sprite,
      shadow,
      x,
      y,
      z: 0,
      vz: 0,
      vx: 0,
      facing: -1,
      hp: b.maxHp,
      maxHp: b.maxHp,
      speedX: b.speedX,
      speedY: b.speedY,
      damage: b.damage,
      state: 'idle',
      stateTimer: 0.7,
      attackCooldown: 0.9,
      specialCooldown: 2.8,
      slotSide: 1,
      slotOffsetY: 0,
      hitThisAttack: false,
      flashTimer: 0,
      burstLeft: 0,
      burstTimer: 0,
      chargeDir: -1,
    };
    this.playEnemyAnim(entity, 'idle');
    this.enemies.push(entity);
  }

  private stepEnemies(dt: number): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];

      if (e.flashTimer > 0) {
        e.flashTimer -= dt;
        if (e.flashTimer <= 0) e.sprite.clearTint();
      }
      if (e.attackCooldown > 0) e.attackCooldown = Math.max(0, e.attackCooldown - dt);
      if (e.specialCooldown > 0) e.specialCooldown = Math.max(0, e.specialCooldown - dt);

      // Physics knockback & Z elevation
      if (Math.abs(e.vx) > 2) {
        e.x += e.vx * dt;
        e.vx *= Math.pow(0.06, dt);
      } else {
        e.vx = 0;
      }
      if (e.z > 0 || e.vz > 0) {
        e.z += e.vz * dt;
        e.vz -= GRAVITY_Z * dt;
        if (e.z <= 0) {
          e.z = 0;
          e.vz = 0;
        }
      }

      // Keep inside active zone arena
      const minX = this.camScrollX + 24;
      const maxX = this.camScrollX + GAME_WIDTH - 24;
      if (e.state !== 'move' || (e.x >= minX && e.x <= maxX)) {
        e.x = Phaser.Math.Clamp(e.x, Math.min(e.x, minX), Math.max(e.x, maxX));
      }
      e.y = Phaser.Math.Clamp(e.y, STREET_Y_MIN, STREET_Y_MAX);

      if (e.state === 'dead') {
        e.stateTimer -= dt;
        e.sprite.setAlpha(Math.max(0, e.stateTimer / 0.85));
        this.syncEnemyVisuals(e);
        if (e.stateTimer <= 0) {
          e.sprite.destroy();
          e.shadow.destroy();
          if (this.lastTargetEnemy?.id === e.id) this.lastTargetEnemy = null;
          this.enemies.splice(i, 1);
        }
        continue;
      }

      if (e.state === 'hurt' || e.state === 'knockdown' || e.state === 'getup') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          if (e.state === 'knockdown') {
            e.state = 'getup';
            e.stateTimer = 0.25;
            this.playEnemyAnim(e, 'getup', true);
          } else {
            e.state = 'move';
            this.playEnemyAnim(e, 'walk');
          }
        }
        this.syncEnemyVisuals(e);
        continue;
      }

      if (e.state === 'counter') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.state = 'move';
          this.playEnemyAnim(e, 'walk');
        }
        this.syncEnemyVisuals(e);
        continue;
      }

      if (e.state === 'windup') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          if (e.specialType) {
            this.executeBossSpecial(e);
          } else if (e.kind === 'gunman') {
            e.state = 'attack';
            e.stateTimer = 0.34;
            e.attackCooldown = 1.65;
            this.playEnemyAnim(e, 'attack', true);
            this.fireEnemyBullet(e);
          } else {
            e.state = 'attack';
            e.stateTimer = 0.32;
            e.hitThisAttack = false;
            e.attackCooldown = e.kind === 'striker' ? 0.9 : 1.25;
            this.playEnemyAnim(e, 'attack', true);
          }
        }
        this.syncEnemyVisuals(e);
        continue;
      }

      if (e.state === 'attack') {
        e.stateTimer -= dt;
        if (!e.hitThisAttack && e.kind !== 'gunman' && e.stateTimer < 0.22 && e.stateTimer > 0.08) {
          const reach = e.kind === 'thug' ? 84 : e.kind === 'boss' ? 88 : 66;
          if (
            this.heroZ < 32 &&
            isWithinZLane(e.y, this.heroY, 26) &&
            isWithinHorizontalStrike(e.x, e.facing, this.heroX, reach, 14)
          ) {
            e.hitThisAttack = true;
            this.damageHero(e.damage, e.facing, e.kind === 'boss');
          }
        }
        if (e.stateTimer <= 0) {
          e.state = 'move';
          this.playEnemyAnim(e, 'walk');
        }
        this.syncEnemyVisuals(e);
        continue;
      }

      if (e.state === 'special') {
        this.stepBossSpecial(e, dt);
        this.syncEnemyVisuals(e);
        continue;
      }

      // ---- AI Navigation & Flanking Slot Decision ----
      e.facing = this.heroX >= e.x ? 1 : -1;
      const distX = Math.abs(this.heroX - e.x);
      const distY = Math.abs(this.heroY - e.y);

      // Boss special attacks!
      if (e.kind === 'boss' && e.specialCooldown <= 0 && distX < 390) {
        this.beginBossSpecialTelegraph(e);
        this.syncEnemyVisuals(e);
        continue;
      }

      if (e.kind === 'gunman') {
        // Maintain tactical firing distance (220..360px) and align Z-lane
        const idealX = this.heroX + (e.x >= this.heroX ? 280 : -280);
        const clampedIdealX = Phaser.Math.Clamp(idealX, minX + 20, maxX - 20);
        if (distY < 20 && distX >= 140 && distX <= 420 && e.attackCooldown <= 0) {
          e.state = 'windup';
          e.stateTimer = 0.62; // Clear red laser telegraph before firing!
          this.playEnemyAnim(e, 'guard', true);
        } else {
          this.moveEnemyToward(e, clampedIdealX, this.heroY, dt);
        }
      } else {
        // Melee flanking slot left or right of hero so enemies spread out naturally
        const attackRange = e.kind === 'thug' ? 74 : e.kind === 'boss' ? 80 : 60;
        if (distX <= attackRange && distY <= 22 && e.attackCooldown <= 0) {
          e.state = 'windup';
          e.stateTimer = e.kind === 'striker' ? 0.24 : 0.36;
          e.specialType = undefined;
          this.playEnemyAnim(e, 'windup', true);
        } else {
          const targetX = this.heroX + e.slotSide * (attackRange - 6);
          const targetY = Phaser.Math.Clamp(this.heroY + e.slotOffsetY * 0.35, STREET_Y_MIN, STREET_Y_MAX);
          this.moveEnemyToward(e, targetX, targetY, dt);
        }
      }

      this.syncEnemyVisuals(e);
    }
  }

  private moveEnemyToward(e: EnemyEntity, tx: number, ty: number, dt: number): void {
    const dx = tx - e.x;
    const dy = ty - e.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 6) {
      e.x += (dx / dist) * e.speedX * dt;
      e.y += (dy / dist) * e.speedY * dt;
      if (e.state !== 'move') {
        e.state = 'move';
        this.playEnemyAnim(e, 'walk');
      }
    } else if (e.state !== 'idle') {
      e.state = 'idle';
      this.playEnemyAnim(e, 'idle');
    }
  }

  private beginBossSpecialTelegraph(e: EnemyEntity): void {
    e.facing = this.heroX >= e.x ? 1 : -1;
    e.chargeDir = e.facing;
    e.hitThisAttack = false;
    e.state = 'windup';
    e.specialCooldown = 3.8;

    if (e.bossId === 'bandstand') {
      e.specialType = Math.abs(this.heroX - e.x) > 130 ? 'charge' : 'slam';
      e.stateTimer = 0.62;
      this.spawnFloatingText(
        e.x,
        e.y - 112,
        e.specialType === 'charge' ? 'BULL CHARGE!' : 'GROUND SLAM!',
        '#f5a623',
        '15px'
      );
      this.playEnemyAnim(e, 'windup', true);
    } else if (e.bossId === 'bullring') {
      e.specialType = Math.random() < 0.38 ? 'counter' : 'dash_slash';
      if (e.specialType === 'counter') {
        e.state = 'counter';
        e.stateTimer = 0.95;
        e.specialType = undefined;
        this.spawnFloatingText(e.x, e.y - 112, 'COUNTER STANCE', '#38bdf8', '14px');
        this.playEnemyAnim(e, 'guard', true);
      } else {
        e.stateTimer = 0.42;
        this.spawnFloatingText(e.x, e.y - 112, 'COBALT DASH!', '#4ea8ff', '15px');
        this.playEnemyAnim(e, 'windup', true);
      }
    } else {
      // Digbeth Syndicate Lieutenant: 3-round laser burst or tactical roll
      e.specialType = Math.abs(this.heroX - e.x) < 120 && Math.random() < 0.45 ? 'roll' : 'burst';
      e.stateTimer = e.specialType === 'burst' ? 0.66 : 0.25;
      this.spawnFloatingText(
        e.x,
        e.y - 112,
        e.specialType === 'burst' ? '3-ROUND BURST!' : 'TACTICAL ROLL',
        '#ff4fa3',
        '15px'
      );
      this.playEnemyAnim(e, e.specialType === 'burst' ? 'guard' : 'windup', true);
    }
  }

  private executeBossSpecial(e: EnemyEntity): void {
    e.state = 'special';
    if (e.specialType === 'charge') {
      e.stateTimer = 0.62;
      soundEngine.playWhoosh(true);
      this.playEnemyAnim(e, 'special1', true);
    } else if (e.specialType === 'slam') {
      e.stateTimer = 0.46;
      soundEngine.playHit('crit');
      this.feel.addTrauma(0.65);
      this.playEnemyAnim(e, 'special2', true);
      // Immediate seismic ring check
      const ring = this.add.ellipse(e.x, e.y, 40, 14, 0xf5a623, 0.45).setStrokeStyle(3, 0xef4444).setDepth(e.y - 1);
      this.tweens.add({
        targets: ring,
        scaleX: 4.5,
        scaleY: 4.0,
        alpha: 0,
        duration: 360,
        onComplete: () => ring.destroy(),
      });
      if (this.heroZ < 24 && Math.hypot(this.heroX - e.x, (this.heroY - e.y) * 1.8) <= 135) {
        this.damageHero(e.damage + 6, this.heroX >= e.x ? 1 : -1, true);
      }
    } else if (e.specialType === 'dash_slash') {
      e.stateTimer = 0.34;
      soundEngine.playWhoosh(true);
      this.playEnemyAnim(e, 'special1', true);
    } else if (e.specialType === 'burst') {
      e.stateTimer = 0.56;
      e.burstLeft = 3;
      e.burstTimer = 0;
      this.playEnemyAnim(e, 'special1', true);
    } else if (e.specialType === 'roll') {
      e.stateTimer = 0.32;
      e.chargeDir = this.heroX >= e.x ? -1 : 1; // Roll away to firing range
      soundEngine.playWhoosh(false);
      this.playEnemyAnim(e, 'special2', true);
    }
  }

  private stepBossSpecial(e: EnemyEntity, dt: number): void {
    e.stateTimer -= dt;
    if (e.specialType === 'charge') {
      e.x += e.chargeDir * 440 * dt;
      if (!e.hitThisAttack && this.heroZ < 28 && isWithinZLane(e.y, this.heroY, 28) && Math.abs(e.x - this.heroX) < 58) {
        e.hitThisAttack = true;
        this.damageHero(e.damage + 4, e.chargeDir, true);
      }
    } else if (e.specialType === 'dash_slash') {
      e.x += e.chargeDir * 520 * dt;
      if (Math.random() < 0.45) {
        const g = this.add
          .sprite(e.x, e.y - e.z, e.spriteKey, e.sprite.frame.name)
          .setOrigin(0.5, 0.9)
          .setScale(2.15)
          .setFlipX(e.facing < 0)
          .setAlpha(0.42)
          .setTint(0x4ea8ff)
          .setDepth(e.y - 1);
        this.tweens.add({ targets: g, alpha: 0, duration: 170, onComplete: () => g.destroy() });
      }
      if (!e.hitThisAttack && this.heroZ < 30 && isWithinZLane(e.y, this.heroY, 28) && Math.abs(e.x - this.heroX) < 66) {
        e.hitThisAttack = true;
        this.damageHero(e.damage + 2, e.chargeDir, false);
      }
    } else if (e.specialType === 'burst') {
      e.burstTimer -= dt;
      if (e.burstLeft > 0 && e.burstTimer <= 0) {
        e.burstLeft -= 1;
        e.burstTimer = 0.14;
        this.fireEnemyBullet(e);
      }
    } else if (e.specialType === 'roll') {
      e.x += e.chargeDir * 360 * dt;
    }

    if (e.stateTimer <= 0) {
      e.specialType = undefined;
      e.state = 'move';
      this.playEnemyAnim(e, 'walk');
    }
  }

  private fireEnemyBullet(e: EnemyEntity): void {
    soundEngine.playGunshot(false);
    const bx = e.x + e.facing * 36;
    const by = e.y - 62;
    const gfx = this.add.rectangle(bx, by, 12, 4, 0xff5a7a).setDepth(e.y + 5);
    const trail = this.add.rectangle(bx - e.facing * 14, by, 22, 2, 0xdc2626, 0.72).setDepth(e.y + 4);
    this.projectiles.push({
      fromHero: false,
      x: bx,
      y: e.y,
      vx: e.facing * 520,
      damage: e.damage,
      life: 1.15,
      gfx,
      trail,
    });
  }

  // ---- Projectiles & Pickups ----

  private stepProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.x += p.vx * dt;
      p.life -= dt;
      p.gfx.x = p.x;
      p.trail.x = p.x - Math.sign(p.vx) * 16;

      let remove = p.life <= 0 || p.x < this.camScrollX - 40 || p.x > this.camScrollX + GAME_WIDTH + 40;

      if (!remove && p.fromHero) {
        for (const e of this.enemies) {
          if (e.state === 'dead' || e.state === 'knockdown') continue;
          if (isWithinZLane(p.y, e.y, Z_TOLERANCE_PROJECTILE) && Math.abs(p.x - e.x) <= 28) {
            this.applyHeroHitToEnemy(e, HERO_MOVES.shoot);
            remove = true;
            break;
          }
        }
      } else if (!remove && !p.fromHero) {
        if (this.heroZ < 30 && isWithinZLane(p.y, this.heroY, Z_TOLERANCE_PROJECTILE) && Math.abs(p.x - this.heroX) <= 24) {
          this.damageHero(p.damage, Math.sign(p.vx) >= 0 ? 1 : -1, false);
          remove = true;
        }
      }

      if (remove) {
        p.gfx.destroy();
        p.trail.destroy();
        this.projectiles.splice(i, 1);
      }
    }
  }

  private stepPickups(dt: number): void {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      if (pk.collected) continue;
      pk.bobPhase += dt * 4.5;
      pk.sprite.y = pk.y - 8 + Math.sin(pk.bobPhase) * 4;

      if (isWithinZLane(this.heroY, pk.y, 30) && Math.abs(this.heroX - pk.x) <= 36) {
        pk.collected = true;
        soundEngine.playPickup(pk.kind);
        if (pk.kind === 'gun') {
          this.metrics.ammo += pk.ammoAmount;
          this.spawnFloatingText(pk.x, pk.y - 54, `+${pk.ammoAmount} 9MM AMMO`, '#38bdf8', '14px');
        } else if (pk.kind === 'health') {
          const heal = 38;
          this.heroHp = Math.min(this.heroMaxHp, this.heroHp + heal);
          this.spawnFloatingText(pk.x, pk.y - 54, `+${heal} HP`, '#4ade80', '14px');
        } else {
          this.metrics.score += 500;
          this.spawnFloatingText(pk.x, pk.y - 54, '+500', '#fde68a', '14px');
        }
        pk.sprite.destroy();
        pk.shadow.destroy();
        pk.label?.destroy();
        this.pickups.splice(i, 1);
        this.pushHudSnapshot();
      }
    }
  }

  // ---- Visual Helpers, Camera, Telegraphs & Atmosphere ----

  private clampHeroBounds(): void {
    const leftBound = this.camScrollX + 34;
    const rightBound = this.zoneLocked
      ? this.camScrollX + GAME_WIDTH - 34
      : this.level.worldWidth - 34;
    this.heroX = Phaser.Math.Clamp(this.heroX, leftBound, rightBound);
    this.heroY = Phaser.Math.Clamp(this.heroY, STREET_Y_MIN, STREET_Y_MAX);
  }

  private updateCameraScroll(dt: number): void {
    if (this.zoneLocked) return;
    const desired = Phaser.Math.Clamp(this.heroX - GAME_WIDTH * 0.36, 0, this.level.worldWidth - GAME_WIDTH);
    if (desired > this.camScrollX) {
      this.camScrollX = Phaser.Math.Linear(this.camScrollX, desired, Math.min(1, dt * 6));
      if (this.showGoPrompt && desired - this.camScrollX < 18) {
        this.showGoPrompt = false;
      }
    }
  }

  private applyCameraPosition(): void {
    this.cameras.main.scrollX = Math.round(this.camScrollX + this.feel.offsetX);
    this.cameras.main.scrollY = Math.round(this.feel.offsetY);
  }

  private syncHeroVisuals(): void {
    this.heroSprite.setPosition(Math.round(this.heroX), Math.round(this.heroY - this.heroZ));
    this.heroSprite.setFlipX(this.heroFacing < 0);
    this.heroSprite.setDepth(this.heroY);
    this.heroShadow.setPosition(Math.round(this.heroX), Math.round(this.heroY + 3));
    const shadowScale = Phaser.Math.Clamp(1 - this.heroZ / 220, 0.55, 1);
    this.heroShadow.setScale(shadowScale).setDepth(this.heroY - 3);
    // Subtle i-frame blink
    if (this.heroInvulnTimer > 0 && this.heroState !== 'dash' && this.heroState !== 'dead') {
      this.heroSprite.setAlpha(Math.sin(this.elapsedSec * 40) > 0 ? 1 : 0.65);
    } else {
      this.heroSprite.setAlpha(1);
    }
  }

  private syncEnemyVisuals(e: EnemyEntity): void {
    e.sprite.setPosition(Math.round(e.x), Math.round(e.y - e.z));
    e.sprite.setFlipX(e.facing < 0);
    e.sprite.setDepth(e.y);
    e.shadow.setPosition(Math.round(e.x), Math.round(e.y + 3));
    e.shadow.setScale(Phaser.Math.Clamp(1 - e.z / 220, 0.55, 1)).setDepth(e.y - 3);
  }

  private playHeroAnim(name: string, force = false): void {
    const key = `${DEFAULT_HERO_CONFIG.spritePrefix}${this.metrics.suitTier}_${name}`;
    if (force || this.heroSprite.anims.currentAnim?.key !== key) {
      this.heroSprite.play(key, true);
    }
  }

  private playEnemyAnim(e: EnemyEntity, name: string, force = false): void {
    const key = `${e.spriteKey}_${name}`;
    if (force || e.sprite.anims.currentAnim?.key !== key) {
      e.sprite.play(key, true);
    }
  }

  private drawWorldTelegraphs(): void {
    this.worldTelegraphGfx.clear();
    for (const e of this.enemies) {
      if (e.state === 'windup') {
        if (e.kind === 'gunman' || e.specialType === 'burst') {
          // Crisp red tactical laser sight line
          this.worldTelegraphGfx.lineStyle(2, 0xff2e4c, 0.78);
          this.worldTelegraphGfx.lineBetween(e.x + e.facing * 28, e.y - 62, e.x + e.facing * 420, e.y - 62);
        } else if (e.specialType === 'charge' || e.specialType === 'dash_slash') {
          // Ground lane danger corridor
          const col = e.specialType === 'charge' ? 0xef4444 : 0x4ea8ff;
          this.worldTelegraphGfx.fillStyle(col, 0.22);
          const x0 = e.chargeDir > 0 ? e.x : e.x - 280;
          this.worldTelegraphGfx.fillRect(x0, e.y - 18, 280, 36);
          this.worldTelegraphGfx.lineStyle(2, col, 0.8);
          this.worldTelegraphGfx.strokeRect(x0, e.y - 18, 280, 36);
        } else if (e.specialType === 'slam') {
          this.worldTelegraphGfx.lineStyle(2, 0xf5a623, 0.85);
          this.worldTelegraphGfx.strokeEllipse(e.x, e.y, 240, 74);
        }
      } else if (e.state === 'counter') {
        this.worldTelegraphGfx.lineStyle(2.5, 0x38bdf8, 0.9);
        this.worldTelegraphGfx.strokeCircle(e.x, e.y - 54, 42);
      }
    }
  }

  private updateAtmosphere(dt: number): void {
    this.atmoGfx.clear();
    for (const p of this.atmoParticles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.y > GAME_HEIGHT + 24) {
        p.y = -18;
        p.x = Math.random() * (GAME_WIDTH + 120);
      }
      if (p.x < -20) p.x = GAME_WIDTH + 16;
      if (p.x > GAME_WIDTH + 20) p.x = -16;

      if (this.level.atmosphere === 'rain') {
        this.atmoGfx.lineStyle(1, p.color, p.alpha);
        this.atmoGfx.lineBetween(p.x, p.y, p.x - p.size * 0.22, p.y + p.size);
      } else {
        this.atmoGfx.fillStyle(p.color, p.alpha);
        this.atmoGfx.fillCircle(p.x, p.y, p.size);
      }
    }

    // Animated Digbeth commuter train across Bordesley Viaduct
    if (this.digbethTrain) {
      this.digbethTrain.x += 128 * dt;
      if (this.digbethTrain.x > 1680) this.digbethTrain.x = -560;
    }

    // Focus colour-grade pulse (respects accessibility reduceFlashing toggle)
    if (this.metrics.focusActiveTimer > 0) {
      const pulse = this.feel.settings.reduceFlashing ? 0.1 : 0.12 + 0.08 * Math.sin(this.elapsedSec * 7.5);
      this.focusOverlay.setAlpha(pulse);
    } else if (this.focusOverlay.alpha > 0) {
      this.focusOverlay.setAlpha(Math.max(0, this.focusOverlay.alpha - dt * 0.6));
    }
  }

  private spawnAfterimage(tint: number): void {
    const ghost = this.add
      .sprite(this.heroX, this.heroY - this.heroZ, this.heroSprite.texture.key, this.heroSprite.frame.name)
      .setOrigin(0.5, 0.9)
      .setScale(2)
      .setFlipX(this.heroFacing < 0)
      .setAlpha(0.45)
      .setTint(tint)
      .setDepth(this.heroY - 2);
    this.tweens.add({ targets: ghost, alpha: 0, duration: 180, onComplete: () => ghost.destroy() });
  }

  private spawnHitSparks(x: number, y: number, isCrit: boolean): void {
    const count = isCrit ? 12 : 6;
    const cols = isCrit ? [0xfbbf24, 0xef4444, 0xfff8ee] : [0xfff3c4, 0xf59e0b];
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const dist = (isCrit ? 48 : 28) + Math.random() * 20;
      const s = this.add.rectangle(x, y, isCrit ? 6 : 4, isCrit ? 6 : 4, cols[i % cols.length]).setDepth(920);
      this.tweens.add({
        targets: s,
        x: x + Math.cos(ang) * dist,
        y: y + Math.sin(ang) * dist,
        alpha: 0,
        scale: 0.2,
        duration: isCrit ? 260 : 170,
        onComplete: () => s.destroy(),
      });
    }
  }

  private spawnBrassCasing(x: number, y: number): void {
    const c = this.add.rectangle(x, y, 4, 2, 0xfbbf24).setDepth(910);
    this.tweens.add({
      targets: c,
      x: x - this.heroFacing * (18 + Math.random() * 14),
      y: y + 54,
      angle: 280,
      alpha: 0,
      duration: 380,
      onComplete: () => c.destroy(),
    });
  }

  private paintBloodDecal(x: number, y: number, scale = 1): void {
    this.bloodDecalGfx.fillStyle(0x9b1624, 0.52);
    this.bloodDecalGfx.fillEllipse(x + (Math.random() - 0.5) * 14, y, 14 * scale, 5 * scale);
    this.bloodDecalGfx.fillStyle(0xc81e30, 0.45);
    this.bloodDecalGfx.fillCircle(x + (Math.random() - 0.5) * 24, y + (Math.random() - 0.5) * 8, 2.5 * scale);
  }

  private spawnFloatingText(x: number, y: number, msg: string, color: string, size: string): void {
    const t = this.add
      .text(x, y, msg, {
        fontFamily: 'Impact, "Arial Black", sans-serif',
        fontSize: size,
        color,
        stroke: '#070912',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(940);
    this.tweens.add({
      targets: t,
      y: y - 34,
      alpha: 0,
      duration: 620,
      ease: 'Cubic.easeOut',
      onComplete: () => t.destroy(),
    });
  }

  private emitBanner(title: string, subtitle: string, duration = 2.4): void {
    const hud = this.scene.get('hud');
    if (hud && this.scene.isActive('hud')) {
      hud.events.emit('show-banner', { title, subtitle, duration });
    }
  }

  private pushHudSnapshot(): void {
    touchControls.updateButtonStates(this.metrics.ammo, this.metrics.focus >= FOCUS_MAX && this.metrics.focusActiveTimer <= 0);
    const hud = this.scene.get('hud');
    if (!hud || !this.scene.isActive('hud')) return;

    const bossEntity = this.enemies.find((e) => e.kind === 'boss' && e.state !== 'dead');
    const zone = this.level.zones[Math.min(this.currentZoneIdx, this.level.zones.length - 1)];

    const snap: HudSnapshot = {
      hp: this.heroHp,
      maxHp: this.heroMaxHp,
      focus: this.metrics.focus,
      focusActiveTimer: this.metrics.focusActiveTimer,
      suitTier: this.metrics.suitTier,
      score: this.metrics.score,
      comboCount: this.metrics.comboCount,
      lastDiscipline: this.metrics.lastDiscipline,
      lastMoveLabel: this.metrics.lastMoveLabel,
      ammo: this.metrics.ammo,
      levelNumber: this.level.number,
      levelName: this.level.name,
      landmarkHint: zone.landmarkHint,
      showGoPrompt: this.showGoPrompt,
      targetEnemy:
        !bossEntity && this.lastTargetEnemy && this.lastTargetEnemy.state !== 'dead'
          ? { name: this.lastTargetEnemy.displayName, hp: this.lastTargetEnemy.hp, maxHp: this.lastTargetEnemy.maxHp }
          : null,
      boss: bossEntity
        ? {
            name: this.level.boss.name,
            title: this.level.boss.title,
            portraitKey: this.level.boss.portraitKey,
            hp: bossEntity.hp,
            maxHp: bossEntity.maxHp,
            accentColor: this.level.boss.accentColor,
          }
        : null,
    };
    hud.events.emit('hud-update', snap);
  }
}
