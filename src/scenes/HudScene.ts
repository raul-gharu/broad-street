import Phaser from 'phaser';
import { soundEngine } from '../audio/SoundEngine.ts';
import { touchControls } from '../game/TouchControls.ts';
import { computeComboRank } from '../rules/combat.ts';
import { BLOOD_TIER_LABELS, BloodTier, FOCUS_DURATION, FOCUS_MAX, GAME_HEIGHT, GAME_WIDTH } from '../rules/constants.ts';

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  focus: number;
  focusActiveTimer: number;
  suitTier: BloodTier;
  score: number;
  comboCount: number;
  lastDiscipline: string | null;
  lastMoveLabel: string;
  ammo: number;
  levelNumber: number;
  levelName: string;
  landmarkHint: string;
  showGoPrompt: boolean;
  targetEnemy: { name: string; hp: number; maxHp: number } | null;
  boss: { name: string; title: string; portraitKey: string; hp: number; maxHp: number; accentColor: number } | null;
}

export default class HudScene extends Phaser.Scene {
  private portrait!: Phaser.GameObjects.Image;
  private portraitFrame!: Phaser.GameObjects.Rectangle;
  private suitBadge!: Phaser.GameObjects.Text;
  private hpFill!: Phaser.GameObjects.Rectangle;
  private hpLag!: Phaser.GameObjects.Rectangle;
  private hpText!: Phaser.GameObjects.Text;
  private focusFill!: Phaser.GameObjects.Rectangle;
  private focusText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private stageText!: Phaser.GameObjects.Text;
  private landmarkText!: Phaser.GameObjects.Text;
  private comboContainer!: Phaser.GameObjects.Container;
  private comboNumText!: Phaser.GameObjects.Text;
  private comboRankText!: Phaser.GameObjects.Text;
  private moveTagText!: Phaser.GameObjects.Text;
  private ammoContainer!: Phaser.GameObjects.Container;
  private ammoText!: Phaser.GameObjects.Text;
  private goPrompt!: Phaser.GameObjects.Container;
  private enemyBarContainer!: Phaser.GameObjects.Container;
  private enemyNameText!: Phaser.GameObjects.Text;
  private enemyHpFill!: Phaser.GameObjects.Rectangle;
  private bossBarContainer!: Phaser.GameObjects.Container;
  private bossPortrait!: Phaser.GameObjects.Image;
  private bossNameText!: Phaser.GameObjects.Text;
  private bossTitleText!: Phaser.GameObjects.Text;
  private bossHpFill!: Phaser.GameObjects.Rectangle;
  private bannerContainer!: Phaser.GameObjects.Container;
  private bannerTitle!: Phaser.GameObjects.Text;
  private bannerSub!: Phaser.GameObjects.Text;
  private pauseModal!: Phaser.GameObjects.Container;
  private muteBtn!: Phaser.GameObjects.Text;
  private touchBtn!: Phaser.GameObjects.Text;
  private shakeToggleText!: Phaser.GameObjects.Text;
  private flashToggleText!: Phaser.GameObjects.Text;

  private lastTier: BloodTier = 0;
  private lagHpRatio = 1;
  private pulseClock = 0;
  private bannerTimer = 0;

  constructor() {
    super('hud');
  }

  public create(): void {
    this.lastTier = 0;
    this.lagHpRatio = 1;
    this.pulseClock = 0;
    this.bannerTimer = 0;

    // ---- Top-Left Hero Block ----
    this.add.rectangle(12, 10, 344, 88, 0x0a0d16, 0.84).setOrigin(0, 0).setStrokeStyle(1.5, 0xf4ece0, 0.28);
    this.portraitFrame = this.add.rectangle(52, 54, 68, 68, 0x161c2c).setStrokeStyle(2, 0xf4ece0, 0.85);
    this.portrait = this.add.image(52, 54, 'portrait_hero_t0').setDisplaySize(64, 64);

    this.add.text(94, 15, 'THE STRANGER', {
      fontFamily: 'Impact, "Arial Black", sans-serif',
      fontSize: '14px',
      color: '#f4ece0',
      letterSpacing: 1,
    });
    this.suitBadge = this.add
      .text(348, 17, 'T0 · PRISTINE CREAM', {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: '#d8cfc0',
        fontStyle: 'bold',
      })
      .setOrigin(1, 0);

    // HP Bar
    this.add.rectangle(94, 38, 254, 15, 0x1e2230).setOrigin(0, 0).setStrokeStyle(1, 0xf4ece0, 0.35);
    this.hpLag = this.add.rectangle(95, 39, 252, 13, 0xf5c542).setOrigin(0, 0);
    this.hpFill = this.add.rectangle(95, 39, 252, 13, 0x2ec46a).setOrigin(0, 0);
    this.hpText = this.add
      .text(344, 39, '120/120', {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: '#ffffff',
        fontStyle: 'bold',
      })
      .setOrigin(1, 0);

    // Focus / Adrenaline Bar
    this.add.rectangle(94, 58, 254, 12, 0x1a1c28).setOrigin(0, 0).setStrokeStyle(1, 0xf5a623, 0.45);
    this.focusFill = this.add.rectangle(95, 59, 0, 10, 0xf5a623).setOrigin(0, 0);
    this.focusText = this.add.text(97, 58, 'FOCUS 0%', {
      fontFamily: 'monospace',
      fontSize: '9px',
      color: '#fff6e0',
      fontStyle: 'bold',
    });

    this.scoreText = this.add.text(94, 76, 'SCORE  000000', {
      fontFamily: 'monospace',
      fontSize: '12px',
      color: '#fde68a',
      fontStyle: 'bold',
    });

    // ---- Top-Centre Stage & Landmark Pill ----
    this.add.rectangle(GAME_WIDTH / 2 + 22, 26, 262, 36, 0x0a0d16, 0.78).setStrokeStyle(1, 0xf4ece0, 0.22);
    this.stageText = this.add
      .text(GAME_WIDTH / 2 + 22, 17, 'STAGE 1 · HANDSWORTH PARK', {
        fontFamily: 'Impact, "Arial Black", sans-serif',
        fontSize: '13px',
        color: '#f4ece0',
        letterSpacing: 1,
      })
      .setOrigin(0.5);
    this.landmarkText = this.add
      .text(GAME_WIDTH / 2 + 22, 34, 'GROVE LANE GATES', {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: '#f5a623',
      })
      .setOrigin(0.5);

    // ---- Top-Right Utility Controls + Ammo + Combo ----
    const makeHudBtn = (x: number, txt: string, onClick: () => void): Phaser.GameObjects.Text => {
      const t = this.add
        .text(x, 12, txt, {
          fontFamily: 'monospace',
          fontSize: '10px',
          color: '#f4ece0',
          backgroundColor: '#121726',
          padding: { x: 7, y: 4 },
        })
        .setOrigin(1, 0)
        .setInteractive({ useHandCursor: true });
      t.on('pointerdown', onClick);
      return t;
    };

    makeHudBtn(GAME_WIDTH - 12, 'PAUSE [P]', () => this.scene.get('play').events.emit('toggle-pause'));
    this.touchBtn = makeHudBtn(GAME_WIDTH - 92, `TOUCH:${touchControls.isVisible() ? 'ON' : 'OFF'}`, () => {
      const v = touchControls.toggle();
      this.touchBtn.setText(`TOUCH:${v ? 'ON' : 'OFF'}`);
    });
    this.muteBtn = makeHudBtn(GAME_WIDTH - 172, `SFX:${soundEngine.isMuted() ? 'OFF' : 'ON'}`, () => {
      const m = soundEngine.toggleMute();
      this.muteBtn.setText(`SFX:${m ? 'OFF' : 'ON'}`);
    });

    // Ammo Badge (visible during gun-fu sections)
    const ammoBg = this.add.rectangle(0, 0, 152, 28, 0x0d1b2e, 0.92).setOrigin(1, 0).setStrokeStyle(1.5, 0x38bdf8, 0.85);
    this.ammoText = this.add
      .text(-10, 6, '9MM SIDEARM  12', {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#bae6fd',
        fontStyle: 'bold',
      })
      .setOrigin(1, 0);
    this.ammoContainer = this.add.container(GAME_WIDTH - 12, 42, [ammoBg, this.ammoText]).setVisible(false);

    // Combo Counter
    this.comboNumText = this.add
      .text(0, 0, '0 HITS', {
        fontFamily: 'Impact, "Arial Black", sans-serif',
        fontSize: '32px',
        color: '#fde68a',
        stroke: '#090b12',
        strokeThickness: 6,
      })
      .setOrigin(1, 0);
    this.comboRankText = this.add
      .text(-126, 4, 'C', {
        fontFamily: 'Impact, "Arial Black", sans-serif',
        fontSize: '26px',
        color: '#ef4444',
        stroke: '#090b12',
        strokeThickness: 5,
      })
      .setOrigin(1, 0);
    this.moveTagText = this.add
      .text(0, 36, '', {
        fontFamily: 'monospace',
        fontSize: '11px',
        color: '#f4ece0',
        backgroundColor: '#121726cc',
        padding: { x: 6, y: 2 },
      })
      .setOrigin(1, 0);
    this.comboContainer = this.add
      .container(GAME_WIDTH - 16, 76, [this.comboNumText, this.comboRankText, this.moveTagText])
      .setVisible(false);

    // ---- Arcade "GO ->" Prompt ----
    const goBg = this.add.rectangle(0, 0, 118, 44, 0xd4222c, 0.92).setStrokeStyle(2, 0xfff3d6);
    const goTxt = this.add
      .text(0, 0, 'GO  ->', {
        fontFamily: 'Impact, "Arial Black", sans-serif',
        fontSize: '26px',
        color: '#fff8ee',
      })
      .setOrigin(0.5);
    this.goPrompt = this.add.container(GAME_WIDTH - 82, 165, [goBg, goTxt]).setVisible(false);

    // ---- Bottom Regular Enemy HP Indicator ----
    const eBg = this.add.rectangle(0, 0, 224, 30, 0x0a0d16, 0.84).setOrigin(0.5).setStrokeStyle(1, 0xf4ece0, 0.25);
    this.enemyNameText = this.add
      .text(-102, -11, 'STREET BRAWLER', {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: '#f4ece0',
        fontStyle: 'bold',
      })
      .setOrigin(0, 0);
    const eTrack = this.add.rectangle(-102, 4, 204, 8, 0x262936).setOrigin(0, 0);
    this.enemyHpFill = this.add.rectangle(-102, 4, 204, 8, 0xef4444).setOrigin(0, 0);
    this.enemyBarContainer = this.add
      .container(GAME_WIDTH / 2, GAME_HEIGHT - 24, [eBg, this.enemyNameText, eTrack, this.enemyHpFill])
      .setVisible(false);

    // ---- Bottom Boss HP Bar ----
    const bBg = this.add.rectangle(0, 0, 470, 56, 0x0a0d16, 0.9).setOrigin(0.5).setStrokeStyle(2, 0xd4222c, 0.85);
    const bPortFrame = this.add.rectangle(-204, 0, 48, 48, 0x161c2c).setStrokeStyle(1.5, 0xf4ece0, 0.8);
    this.bossPortrait = this.add.image(-204, 0, 'portrait_boss1').setDisplaySize(44, 44);
    this.bossNameText = this.add
      .text(-172, -21, 'BOSS NAME', {
        fontFamily: 'Impact, "Arial Black", sans-serif',
        fontSize: '16px',
        color: '#f4ece0',
        letterSpacing: 1,
      })
      .setOrigin(0, 0);
    this.bossTitleText = this.add
      .text(224, -18, 'BOSS TITLE', {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: '#f5a623',
      })
      .setOrigin(1, 0);
    const bTrack = this.add.rectangle(-172, 4, 396, 14, 0x221b26).setOrigin(0, 0).setStrokeStyle(1, 0xf4ece0, 0.35);
    this.bossHpFill = this.add.rectangle(-171, 5, 394, 12, 0xdc2626).setOrigin(0, 0);
    this.bossBarContainer = this.add
      .container(GAME_WIDTH / 2, GAME_HEIGHT - 36, [
        bBg,
        bPortFrame,
        this.bossPortrait,
        this.bossNameText,
        this.bossTitleText,
        bTrack,
        this.bossHpFill,
      ])
      .setVisible(false);

    // ---- Centre Stage / Boss Intro Banner ----
    const banBg = this.add.rectangle(0, 0, 560, 82, 0x070912, 0.88).setStrokeStyle(2, 0xf5a623, 0.9);
    this.bannerTitle = this.add
      .text(0, -14, '', {
        fontFamily: 'Impact, "Arial Black", sans-serif',
        fontSize: '30px',
        color: '#f4ece0',
        letterSpacing: 3,
      })
      .setOrigin(0.5);
    this.bannerSub = this.add
      .text(0, 20, '', {
        fontFamily: 'monospace',
        fontSize: '13px',
        color: '#f5a623',
        fontStyle: 'bold',
      })
      .setOrigin(0.5);
    this.bannerContainer = this.add
      .container(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 48, [banBg, this.bannerTitle, this.bannerSub])
      .setVisible(false);

    // ---- Pause Modal ----
    this.buildPauseModal();

    // Event bindings (cleaned up on shutdown per phaser-core skill!)
    const onHud = (snap: HudSnapshot) => this.applySnapshot(snap);
    const onBanner = (payload: { title: string; subtitle: string; duration?: number }) => {
      this.bannerTitle.setText(payload.title);
      this.bannerSub.setText(payload.subtitle);
      this.bannerContainer.setVisible(true).setAlpha(1);
      this.bannerTimer = payload.duration ?? 2.4;
    };
    const onPauseState = (paused: boolean) => {
      this.pauseModal.setVisible(paused);
    };

    this.events.on('hud-update', onHud);
    this.events.on('show-banner', onBanner);
    this.events.on('pause-state', onPauseState);
    this.events.once('shutdown', () => {
      this.events.off('hud-update', onHud);
      this.events.off('show-banner', onBanner);
      this.events.off('pause-state', onPauseState);
    });
  }

  private buildPauseModal(): void {
    const dim = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x05070e, 0.72);
    const card = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, 370, 320, 0x0f1422, 0.96)
      .setStrokeStyle(2, 0xf5a623, 0.9);
    const title = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 122, 'PAUSED', {
        fontFamily: 'Impact, "Arial Black", sans-serif',
        fontSize: '34px',
        color: '#f4ece0',
        letterSpacing: 4,
      })
      .setOrigin(0.5);

    const makeItem = (yOffset: number, label: string, cb: () => void): Phaser.GameObjects.Text => {
      const t = this.add
        .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + yOffset, label, {
          fontFamily: 'monospace',
          fontSize: '14px',
          color: '#f4ece0',
          backgroundColor: '#1b2338',
          padding: { x: 18, y: 8 },
          fixedWidth: 270,
          align: 'center',
        })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true });
      t.on('pointerover', () => t.setBackgroundColor('#2a3656'));
      t.on('pointerout', () => t.setBackgroundColor('#1b2338'));
      t.on('pointerdown', cb);
      return t;
    };

    const resumeBtn = makeItem(-68, 'RESUME FIGHT  [P]', () => this.scene.get('play').events.emit('toggle-pause'));
    const restartBtn = makeItem(-20, 'RESTART STAGE', () => this.scene.get('play').events.emit('restart-stage'));
    this.shakeToggleText = makeItem(28, 'SCREEN SHAKE: ON', () => {
      this.scene.get('play').events.emit('toggle-shake', (enabled: boolean) => {
        this.shakeToggleText.setText(`SCREEN SHAKE: ${enabled ? 'ON' : 'REDUCED'}`);
      });
    });
    this.flashToggleText = makeItem(76, 'REDUCE FLASHING: OFF', () => {
      this.scene.get('play').events.emit('toggle-flash', (reduced: boolean) => {
        this.flashToggleText.setText(`REDUCE FLASHING: ${reduced ? 'ON' : 'OFF'}`);
      });
    });
    const quitBtn = makeItem(124, 'RETURN TO TITLE', () => this.scene.get('play').events.emit('return-title'));

    this.pauseModal = this.add
      .container(0, 0, [dim, card, title, resumeBtn, restartBtn, this.shakeToggleText, this.flashToggleText, quitBtn])
      .setVisible(false);
  }

  private applySnapshot(s: HudSnapshot): void {
    // Live Blood-Reactive Cream Suit portrait update
    if (s.suitTier !== this.lastTier) {
      this.lastTier = s.suitTier;
      this.portrait.setTexture(`portrait_hero_t${s.suitTier}`);
      this.portraitFrame.setStrokeStyle(2.5, s.suitTier >= 2 ? 0xdc2626 : 0xf5a623, 1);
      this.tweens.add({
        targets: this.portrait,
        scaleX: 1.14,
        scaleY: 1.14,
        duration: 110,
        yoyo: true,
        ease: 'Back.easeOut',
      });
    }
    this.suitBadge.setText(`T${s.suitTier} · ${BLOOD_TIER_LABELS[s.suitTier]}`);
    this.suitBadge.setColor(s.suitTier === 0 ? '#d8cfc0' : s.suitTier === 1 ? '#fca5a5' : '#ef4444');

    // HP bar
    const hpRatio = Phaser.Math.Clamp(s.hp / Math.max(1, s.maxHp), 0, 1);
    this.hpFill.width = Math.round(252 * hpRatio);
    this.hpFill.setFillStyle(hpRatio > 0.5 ? 0x2ec46a : hpRatio > 0.25 ? 0xf5a623 : 0xef4444);
    this.hpText.setText(`${Math.max(0, Math.ceil(s.hp))}/${s.maxHp}`);
    this.lagHpRatio = Math.max(hpRatio, this.lagHpRatio - 0.015);
    this.hpLag.width = Math.round(252 * this.lagHpRatio);

    // Focus gauge
    if (s.focusActiveTimer > 0) {
      const ratio = Phaser.Math.Clamp(s.focusActiveTimer / FOCUS_DURATION, 0, 1);
      this.focusFill.width = Math.round(252 * ratio);
      this.focusFill.setFillStyle(0xef4444);
      this.focusText.setText(`FOCUS ACTIVE  ${s.focusActiveTimer.toFixed(1)}s`);
      this.portraitFrame.setStrokeStyle(2.5, 0xfbbf24, 1);
    } else {
      const ratio = Phaser.Math.Clamp(s.focus / FOCUS_MAX, 0, 1);
      this.focusFill.width = Math.round(252 * ratio);
      this.focusFill.setFillStyle(ratio >= 1 ? 0xfbbf24 : 0xf5a623);
      this.focusText.setText(ratio >= 1 ? 'FOCUS READY  [E / Q]' : `FOCUS  ${Math.floor(s.focus)}%`);
    }

    this.scoreText.setText(`SCORE  ${String(s.score).padStart(6, '0')}`);
    this.stageText.setText(`STAGE ${s.levelNumber} · ${s.levelName}`);
    this.landmarkText.setText(s.landmarkHint);

    // Ammo counter
    this.ammoContainer.setVisible(s.ammo > 0);
    if (s.ammo > 0) {
      this.ammoText.setText(`9MM SIDEARM  ${s.ammo}`);
    }

    // Combo display
    if (s.comboCount >= 2) {
      this.comboContainer.setVisible(true);
      this.comboNumText.setText(`${s.comboCount} HITS`);
      const rank = computeComboRank(s.comboCount);
      this.comboRankText.setText(rank);
      this.comboRankText.setColor(rank === 'WICK' ? '#fbbf24' : rank === 'S' ? '#ff4fa3' : '#ef4444');
      this.moveTagText.setText(s.lastDiscipline ? `${s.lastDiscipline} · ${s.lastMoveLabel}` : '');
    } else {
      this.comboContainer.setVisible(false);
    }

    // GO -> arrow
    this.goPrompt.setVisible(s.showGoPrompt);

    // Boss bar takes precedence over regular enemy bar
    if (s.boss) {
      this.enemyBarContainer.setVisible(false);
      this.bossBarContainer.setVisible(true);
      this.bossPortrait.setTexture(s.boss.portraitKey);
      this.bossNameText.setText(s.boss.name);
      this.bossTitleText.setText(s.boss.title);
      const ratio = Phaser.Math.Clamp(s.boss.hp / Math.max(1, s.boss.maxHp), 0, 1);
      this.bossHpFill.width = Math.round(394 * ratio);
    } else if (s.targetEnemy) {
      this.bossBarContainer.setVisible(false);
      this.enemyBarContainer.setVisible(true);
      this.enemyNameText.setText(s.targetEnemy.name);
      const ratio = Phaser.Math.Clamp(s.targetEnemy.hp / Math.max(1, s.targetEnemy.maxHp), 0, 1);
      this.enemyHpFill.width = Math.round(204 * ratio);
    } else {
      this.bossBarContainer.setVisible(false);
      this.enemyBarContainer.setVisible(false);
    }
  }

  public update(_time: number, delta: number): void {
    const dt = Math.min(0.05, delta / 1000);
    this.pulseClock += dt;
    if (this.goPrompt.visible) {
      this.goPrompt.setAlpha(0.55 + 0.45 * Math.abs(Math.sin(this.pulseClock * 5.2)));
    }
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0.35 && this.bannerTimer > 0) {
        this.bannerContainer.setAlpha(this.bannerTimer / 0.35);
      } else if (this.bannerTimer <= 0) {
        this.bannerContainer.setVisible(false);
      }
    }
  }
}
