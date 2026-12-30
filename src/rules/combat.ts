import {
  BLOOD_TIER_THRESHOLDS,
  BloodTier,
  CRIT_DAMAGE_MULT,
  FOCUS_ACTIVE_CRIT,
  FOCUS_BASE_CRIT,
  FOCUS_DAMAGE_MULT,
  FOCUS_DURATION,
  FOCUS_MAX,
  Z_TOLERANCE_MELEE,
} from './constants.ts';

export type Discipline = 'KICKBOXING' | 'MUAY THAI' | 'TAEKWONDO' | 'GUN-FU';

export type HeroMoveId =
  | 'jab'
  | 'cross'
  | 'hook'
  | 'uppercut'
  | 'shin_kick'
  | 'elbow'
  | 'knee'
  | 'roundhouse'
  | 'spin_kick'
  | 'fly_kick'
  | 'clinch_throw'
  | 'shoot'
  | 'gun_fu';

export interface MoveSpec {
  id: HeroMoveId;
  label: string;
  discipline: Discipline;
  animKey: string;
  damage: number;
  rangeX: number;
  reachBehind: number;
  zTolerance: number;
  startupMs: number;
  activeMs: number;
  recoveryMs: number;
  hitStopMs: number;
  shakeTrauma: number;
  knockbackX: number;
  launchZ: number;
  knockdown: boolean;
  focusGain: number;
  bloodGain: number;
  lungeX: number;
  isProjectile?: boolean;
  ammoCost?: number;
}

export const HERO_MOVES: Record<HeroMoveId, MoveSpec> = {
  // Kickboxing — crisp boxing strings & launching uppercut
  jab: {
    id: 'jab',
    label: 'LEAD JAB',
    discipline: 'KICKBOXING',
    animKey: 'jab',
    damage: 11,
    rangeX: 68,
    reachBehind: 12,
    zTolerance: Z_TOLERANCE_MELEE,
    startupMs: 55,
    activeMs: 95,
    recoveryMs: 110,
    hitStopMs: 24,
    shakeTrauma: 0.14,
    knockbackX: 46,
    launchZ: 0,
    knockdown: false,
    focusGain: 5,
    bloodGain: 2,
    lungeX: 16,
  },
  cross: {
    id: 'cross',
    label: 'STRAIGHT CROSS',
    discipline: 'KICKBOXING',
    animKey: 'cross',
    damage: 14,
    rangeX: 74,
    reachBehind: 12,
    zTolerance: Z_TOLERANCE_MELEE,
    startupMs: 65,
    activeMs: 100,
    recoveryMs: 130,
    hitStopMs: 32,
    shakeTrauma: 0.2,
    knockbackX: 62,
    launchZ: 0,
    knockdown: false,
    focusGain: 6,
    bloodGain: 3,
    lungeX: 24,
  },
  hook: {
    id: 'hook',
    label: 'HEAVY HOOK',
    discipline: 'KICKBOXING',
    animKey: 'hook',
    damage: 19,
    rangeX: 76,
    reachBehind: 14,
    zTolerance: Z_TOLERANCE_MELEE + 4,
    startupMs: 85,
    activeMs: 110,
    recoveryMs: 160,
    hitStopMs: 44,
    shakeTrauma: 0.34,
    knockbackX: 96,
    launchZ: 0,
    knockdown: false,
    focusGain: 8,
    bloodGain: 4,
    lungeX: 26,
  },
  uppercut: {
    id: 'uppercut',
    label: 'LAUNCH UPPERCUT',
    discipline: 'KICKBOXING',
    animKey: 'uppercut',
    damage: 25,
    rangeX: 74,
    reachBehind: 12,
    zTolerance: Z_TOLERANCE_MELEE + 4,
    startupMs: 95,
    activeMs: 120,
    recoveryMs: 210,
    hitStopMs: 56,
    shakeTrauma: 0.46,
    knockbackX: 130,
    launchZ: 270,
    knockdown: true,
    focusGain: 12,
    bloodGain: 5,
    lungeX: 22,
  },

  // Muay Thai — brutal close-range shin kicks, stepping elbows, and clinch knees
  shin_kick: {
    id: 'shin_kick',
    label: 'LOW SHIN KICK',
    discipline: 'MUAY THAI',
    animKey: 'shin_kick',
    damage: 16,
    rangeX: 78,
    reachBehind: 10,
    zTolerance: Z_TOLERANCE_MELEE + 2,
    startupMs: 75,
    activeMs: 105,
    recoveryMs: 150,
    hitStopMs: 38,
    shakeTrauma: 0.28,
    knockbackX: 72,
    launchZ: 0,
    knockdown: false,
    focusGain: 7,
    bloodGain: 3,
    lungeX: 18,
  },
  elbow: {
    id: 'elbow',
    label: 'STEPPING ELBOW',
    discipline: 'MUAY THAI',
    animKey: 'elbow',
    damage: 22,
    rangeX: 66,
    reachBehind: 16,
    zTolerance: Z_TOLERANCE_MELEE + 4,
    startupMs: 70,
    activeMs: 110,
    recoveryMs: 160,
    hitStopMs: 52,
    shakeTrauma: 0.42,
    knockbackX: 105,
    launchZ: 0,
    knockdown: false,
    focusGain: 10,
    bloodGain: 6,
    lungeX: 36,
  },
  knee: {
    id: 'knee',
    label: 'CLINCH KNEE',
    discipline: 'MUAY THAI',
    animKey: 'knee',
    damage: 24,
    rangeX: 62,
    reachBehind: 16,
    zTolerance: Z_TOLERANCE_MELEE + 6,
    startupMs: 65,
    activeMs: 110,
    recoveryMs: 155,
    hitStopMs: 55,
    shakeTrauma: 0.45,
    knockbackX: 88,
    launchZ: 120,
    knockdown: false,
    focusGain: 11,
    bloodGain: 6,
    lungeX: 28,
  },

  // Taekwondo — long-reach high roundhouses, spinning back kicks, and flying jump kicks
  roundhouse: {
    id: 'roundhouse',
    label: 'HIGH ROUNDHOUSE',
    discipline: 'TAEKWONDO',
    animKey: 'roundhouse',
    damage: 23,
    rangeX: 90,
    reachBehind: 14,
    zTolerance: Z_TOLERANCE_MELEE + 6,
    startupMs: 90,
    activeMs: 120,
    recoveryMs: 175,
    hitStopMs: 48,
    shakeTrauma: 0.38,
    knockbackX: 135,
    launchZ: 120,
    knockdown: false,
    focusGain: 10,
    bloodGain: 4,
    lungeX: 24,
  },
  spin_kick: {
    id: 'spin_kick',
    label: 'SPINNING BACK KICK',
    discipline: 'TAEKWONDO',
    animKey: 'spin_kick',
    damage: 30,
    rangeX: 96,
    reachBehind: 22,
    zTolerance: Z_TOLERANCE_MELEE + 8,
    startupMs: 110,
    activeMs: 130,
    recoveryMs: 220,
    hitStopMs: 60,
    shakeTrauma: 0.56,
    knockbackX: 230,
    launchZ: 210,
    knockdown: true,
    focusGain: 14,
    bloodGain: 6,
    lungeX: 30,
  },
  fly_kick: {
    id: 'fly_kick',
    label: 'FLYING JUMP KICK',
    discipline: 'TAEKWONDO',
    animKey: 'fly_kick',
    damage: 22,
    rangeX: 88,
    reachBehind: 12,
    zTolerance: Z_TOLERANCE_MELEE + 4,
    startupMs: 45,
    activeMs: 220,
    recoveryMs: 110,
    hitStopMs: 48,
    shakeTrauma: 0.38,
    knockbackX: 165,
    launchZ: 150,
    knockdown: true,
    focusGain: 10,
    bloodGain: 4,
    lungeX: 40,
  },

  // Grapple / Throw
  clinch_throw: {
    id: 'clinch_throw',
    label: 'CLINCH THROW',
    discipline: 'MUAY THAI',
    animKey: 'clinch_throw',
    damage: 28,
    rangeX: 68,
    reachBehind: 24,
    zTolerance: Z_TOLERANCE_MELEE + 6,
    startupMs: 75,
    activeMs: 125,
    recoveryMs: 210,
    hitStopMs: 58,
    shakeTrauma: 0.52,
    knockbackX: 260,
    launchZ: 230,
    knockdown: true,
    focusGain: 13,
    bloodGain: 5,
    lungeX: 10,
  },

  // Situational Gun-Fu
  shoot: {
    id: 'shoot',
    label: 'TACTICAL 9MM',
    discipline: 'GUN-FU',
    animKey: 'shoot',
    damage: 28,
    rangeX: 520,
    reachBehind: 0,
    zTolerance: 24,
    startupMs: 55,
    activeMs: 70,
    recoveryMs: 145,
    hitStopMs: 28,
    shakeTrauma: 0.24,
    knockbackX: 95,
    launchZ: 0,
    knockdown: false,
    focusGain: 8,
    bloodGain: 4,
    lungeX: -6,
    isProjectile: true,
    ammoCost: 1,
  },
  gun_fu: {
    id: 'gun_fu',
    label: 'GUN-FU FINISHER',
    discipline: 'GUN-FU',
    animKey: 'gun_fu',
    damage: 46,
    rangeX: 88,
    reachBehind: 14,
    zTolerance: Z_TOLERANCE_MELEE + 6,
    startupMs: 70,
    activeMs: 115,
    recoveryMs: 190,
    hitStopMs: 65,
    shakeTrauma: 0.62,
    knockbackX: 230,
    launchZ: 185,
    knockdown: true,
    focusGain: 16,
    bloodGain: 8,
    lungeX: 30,
    ammoCost: 1,
  },
};

export interface CombatMetricsState {
  comboCount: number;
  comboTimer: number;
  maxCombo: number;
  focus: number;
  focusActiveTimer: number;
  bloodIntensity: number;
  suitTier: BloodTier;
  score: number;
  ammo: number;
  lastDiscipline: Discipline | null;
  lastMoveLabel: string;
}

export function createCombatMetrics(): CombatMetricsState {
  return {
    comboCount: 0,
    comboTimer: 0,
    maxCombo: 0,
    focus: 0,
    focusActiveTimer: 0,
    bloodIntensity: 0,
    suitTier: 0,
    score: 0,
    ammo: 0,
    lastDiscipline: null,
    lastMoveLabel: '',
  };
}

export function computeBloodTier(intensity: number): BloodTier {
  if (intensity >= BLOOD_TIER_THRESHOLDS[3]) return 3;
  if (intensity >= BLOOD_TIER_THRESHOLDS[2]) return 2;
  if (intensity >= BLOOD_TIER_THRESHOLDS[1]) return 1;
  return 0;
}

export function resetStageSuit(state: CombatMetricsState): void {
  state.bloodIntensity = 0;
  state.suitTier = 0;
  state.comboCount = 0;
  state.comboTimer = 0;
  state.ammo = 0;
}

export function selectLightComboMove(step: number, closeEnemy: boolean, holdingForward: boolean): HeroMoveId {
  if (closeEnemy && step === 2) return 'elbow'; // Seamless Muay Thai elbow mid-chain at close quarters
  if (holdingForward && step === 3) return 'uppercut';
  const chain: HeroMoveId[] = ['jab', 'cross', 'hook', 'uppercut'];
  return chain[Math.min(step, chain.length - 1)];
}

export function selectHeavyComboMove(
  step: number,
  closeEnemy: boolean,
  inAir: boolean,
  holdingBack: boolean
): HeroMoveId {
  if (inAir) return 'fly_kick';
  if (closeEnemy && holdingBack) return 'clinch_throw';
  if (closeEnemy && step === 0) return 'knee';
  if (closeEnemy && step === 1) return 'shin_kick';
  const chain: HeroMoveId[] = ['shin_kick', 'roundhouse', 'spin_kick'];
  return chain[Math.min(step, chain.length - 1)];
}

export function isWithinZLane(yA: number, yB: number, tolerance: number): boolean {
  return Math.abs(yA - yB) <= tolerance;
}

export function isWithinHorizontalStrike(
  attackerX: number,
  facing: 1 | -1,
  targetX: number,
  rangeX: number,
  reachBehind: number
): boolean {
  const dx = (targetX - attackerX) * facing;
  return dx >= -reachBehind && dx <= rangeX;
}

export function resolveHeroStrike(
  state: CombatMetricsState,
  move: MoveSpec,
  rngValue: number
): { damage: number; isCrit: boolean; tierChanged: boolean; newTier: BloodTier } {
  const focusActive = state.focusActiveTimer > 0;
  const critChance = focusActive ? FOCUS_ACTIVE_CRIT : FOCUS_BASE_CRIT;
  const isCrit = rngValue < critChance;
  const comboMult = 1 + Math.min(state.comboCount, 20) * 0.025;
  let dmg = move.damage * comboMult;
  if (focusActive) dmg *= FOCUS_DAMAGE_MULT;
  if (isCrit) dmg *= CRIT_DAMAGE_MULT;
  const finalDamage = Math.round(dmg);

  state.comboCount += 1;
  state.comboTimer = 2.6;
  if (state.comboCount > state.maxCombo) state.maxCombo = state.comboCount;

  if (!focusActive) {
    const streakBonus = state.comboCount >= 5 ? 2 : 0;
    state.focus = Math.min(FOCUS_MAX, state.focus + move.focusGain + streakBonus);
  }

  const prevTier = state.suitTier;
  state.bloodIntensity += move.bloodGain + (isCrit ? 2 : 0);
  state.suitTier = computeBloodTier(state.bloodIntensity);

  state.score += finalDamage * (10 + Math.min(state.comboCount, 15));
  state.lastDiscipline = move.discipline;
  state.lastMoveLabel = move.label;

  return {
    damage: finalDamage,
    isCrit,
    tierChanged: state.suitTier !== prevTier,
    newTier: state.suitTier,
  };
}

export function recordHeroDamaged(state: CombatMetricsState, damageTaken: number): { tierChanged: boolean; newTier: BloodTier } {
  state.comboCount = 0;
  state.comboTimer = 0;
  const prevTier = state.suitTier;
  state.bloodIntensity += Math.max(3, Math.round(damageTaken * 0.3));
  state.suitTier = computeBloodTier(state.bloodIntensity);
  return { tierChanged: state.suitTier !== prevTier, newTier: state.suitTier };
}

export function tryActivateFocus(state: CombatMetricsState): boolean {
  if (state.focus < FOCUS_MAX || state.focusActiveTimer > 0) return false;
  state.focus = 0;
  state.focusActiveTimer = FOCUS_DURATION;
  return true;
}

export function stepCombatTimers(state: CombatMetricsState, dt: number): void {
  if (state.comboTimer > 0) {
    state.comboTimer = Math.max(0, state.comboTimer - dt);
    if (state.comboTimer === 0) {
      state.comboCount = 0;
    }
  }
  if (state.focusActiveTimer > 0) {
    state.focusActiveTimer = Math.max(0, state.focusActiveTimer - dt);
  }
}

export function computeComboRank(combo: number): string {
  if (combo >= 25) return 'WICK';
  if (combo >= 16) return 'S';
  if (combo >= 10) return 'A';
  if (combo >= 5) return 'B';
  return 'C';
}
