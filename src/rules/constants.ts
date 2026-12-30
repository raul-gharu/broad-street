export const GAME_WIDTH = 960;
export const GAME_HEIGHT = 540;
export const FIXED_DT = 1 / 60;

// 2.5D Belt-scroller street depth plane
export const STREET_Y_MIN = 352;
export const STREET_Y_MAX = 496;
export const Z_TOLERANCE_MELEE = 30;
export const Z_TOLERANCE_PROJECTILE = 24;

// Hero movement & physics tuning
export const HERO_BASE_SPEED_X = 255;
export const HERO_BASE_SPEED_Y = 168;
export const HERO_DASH_SPEED = 560;
export const HERO_DASH_DURATION = 0.21;
export const HERO_DASH_COOLDOWN = 0.52;
export const HERO_JUMP_VELOCITY = 475;
export const GRAVITY_Z = 1380;

// Focus / Adrenaline power-up tuning
export const FOCUS_MAX = 100;
export const FOCUS_DURATION = 9.0;
export const FOCUS_DAMAGE_MULT = 1.45;
export const FOCUS_SPEED_MULT = 1.28;
export const FOCUS_BASE_CRIT = 0.1;
export const FOCUS_ACTIVE_CRIT = 0.48;
export const CRIT_DAMAGE_MULT = 1.65;

// 4-Tier Blood-Reactive Cream Suit thresholds (per stage, resets on next stage)
export const BLOOD_TIER_THRESHOLDS: readonly [number, number, number, number] = [0, 12, 30, 56];

export type BloodTier = 0 | 1 | 2 | 3;

export const BLOOD_TIER_LABELS: Record<BloodTier, string> = {
  0: 'PRISTINE CREAM',
  1: 'CRIMSON CUFFS',
  2: 'COMBAT SPLATTER',
  3: 'CRIMSON-STREAKED',
};

export interface HeroVisualConfig {
  id: string;
  displayName: string;
  suitBaseName: string;
  spritePrefix: string;
  portraitPrefix: string;
  accentHex: string;
}

export const DEFAULT_HERO_CONFIG: HeroVisualConfig = {
  id: 'default-broad-street',
  displayName: 'THE STRANGER',
  suitBaseName: 'Tailored Cream Suit',
  spritePrefix: 'hero_t',
  portraitPrefix: 'portrait_hero_t',
  accentHex: '#f4ece0',
};
