import assert from 'node:assert/strict';
import test from 'node:test';
import {
  HERO_MOVES,
  computeBloodTier,
  computeComboRank,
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
} from './combat.ts';
import { FOCUS_MAX } from './constants.ts';
import { LEVELS } from './levels.ts';

test('3-discipline martial arts move routing works cleanly', () => {
  assert.equal(selectLightComboMove(0, false, false), 'jab');
  assert.equal(selectLightComboMove(1, false, false), 'cross');
  assert.equal(selectLightComboMove(2, true, false), 'elbow'); // Muay Thai elbow
  assert.equal(selectLightComboMove(3, false, true), 'uppercut'); // Kickboxing uppercut
  assert.equal(selectHeavyComboMove(0, false, true, false), 'fly_kick'); // Taekwondo jump kick
  assert.equal(selectHeavyComboMove(0, true, false, false), 'knee'); // Muay Thai clinch knee
  assert.equal(selectHeavyComboMove(0, true, false, true), 'clinch_throw');
  assert.equal(selectHeavyComboMove(1, false, false, false), 'roundhouse'); // Taekwondo roundhouse
  assert.equal(selectHeavyComboMove(2, false, false, false), 'spin_kick'); // Taekwondo back kick
});

test('2.5D Z-lane and directional horizontal strike checks enforce bounds', () => {
  assert.equal(isWithinZLane(400, 424, 30), true);
  assert.equal(isWithinZLane(400, 445, 30), false);
  assert.equal(isWithinHorizontalStrike(200, 1, 260, 70, 12), true);
  assert.equal(isWithinHorizontalStrike(200, -1, 260, 70, 12), false);
  assert.equal(isWithinHorizontalStrike(200, -1, 140, 70, 12), true);
});

test('4-tier blood-reactive suit progresses during stage and resets between levels', () => {
  const m = createCombatMetrics();
  assert.equal(m.suitTier, 0);
  for (let i = 0; i < 6; i++) resolveHeroStrike(m, HERO_MOVES.elbow, 0.9);
  assert.ok(m.suitTier >= 2, `Expected tier >= 2, got ${m.suitTier}`);
  recordHeroDamaged(m, 30);
  assert.equal(m.comboCount, 0);
  for (let i = 0; i < 8; i++) resolveHeroStrike(m, HERO_MOVES.gun_fu, 0.01);
  assert.equal(m.suitTier, 3);
  assert.equal(computeBloodTier(0), 0);
  resetStageSuit(m);
  assert.equal(m.suitTier, 0);
  assert.equal(m.bloodIntensity, 0);
  assert.equal(m.ammo, 0);
});

test('Focus gauge activates at full meter, boosts damage/crits, and decays cleanly', () => {
  const m = createCombatMetrics();
  assert.equal(tryActivateFocus(m), false);
  m.focus = FOCUS_MAX;
  assert.equal(tryActivateFocus(m), true);
  assert.equal(m.focus, 0);
  assert.ok(m.focusActiveTimer > 0);
  const hit = resolveHeroStrike(m, HERO_MOVES.roundhouse, 0.25); // 0.25 < 0.48 focus crit
  assert.equal(hit.isCrit, true);
  assert.ok(hit.damage > HERO_MOVES.roundhouse.damage * 2);
  stepCombatTimers(m, 10);
  assert.equal(m.focusActiveTimer, 0);
  assert.equal(m.comboCount, 0);
  assert.equal(computeComboRank(25), 'WICK');
});

test('All 3 Birmingham levels define gun-fu zones, props, and end bosses', () => {
  assert.equal(LEVELS.length, 3);
  for (const lvl of LEVELS) {
    assert.ok(lvl.zones.some((z) => z.isGunZone && (z.gunAmmo ?? 0) > 0), `${lvl.name} missing gun zone`);
    assert.ok(lvl.zones.some((z) => z.isBossZone), `${lvl.name} missing boss zone`);
    assert.ok(lvl.props.length >= 6, `${lvl.name} missing destructible props`);
  }
});
