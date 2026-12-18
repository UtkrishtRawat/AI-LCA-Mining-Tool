// Run with: node --test tests/calculator.test.js
const test = require('node:test');
const assert = require('node:assert');
const { calculateImpact, circularBenefit, blendedPerTon } = require('../app.js');

test('ore needed per ton of metal follows grade and recovery', () => {
  const r = calculateImpact({ metal: 'copper', oreGrade: 0.8, recovery: 85, volume: 1 });
  // 1 / (0.008 * 0.85) = 147.06 tons of ore
  assert.ok(Math.abs(r.orePerTonMetal - 147.06) < 0.1);
});

test('lower ore grade means higher impact per ton', () => {
  const rich = calculateImpact({ metal: 'copper', oreGrade: 2, recovery: 85 });
  const poor = calculateImpact({ metal: 'copper', oreGrade: 0.5, recovery: 85 });
  assert.ok(poor.perTon.co2Kg > rich.perTon.co2Kg);
  assert.ok(poor.perTon.wasteT > rich.perTon.wasteT);
});

test('metal choice changes the result (different default grade)', () => {
  const copper = calculateImpact({ metal: 'copper' });
  const steel = calculateImpact({ metal: 'steel' });
  assert.notStrictEqual(Math.round(copper.perTon.co2Kg), Math.round(steel.perTon.co2Kg));
});

test('recycled route is lower than primary with sample factors', () => {
  const primary = calculateImpact({ metal: 'aluminum', method: 'primary' });
  const recycled = calculateImpact({ metal: 'aluminum', method: 'recycled' });
  assert.ok(recycled.perTon.co2Kg < primary.perTon.co2Kg);
});

test('totals scale with volume', () => {
  const r = calculateImpact({ metal: 'zinc', volume: 100 });
  assert.ok(Math.abs(r.totals.co2Kg - r.perTon.co2Kg * 100) < 1e-6);
});

test('bad inputs are clamped instead of producing NaN/Infinity', () => {
  const r = calculateImpact({ metal: 'copper', oreGrade: 0, recovery: 0, volume: -5 });
  assert.ok(Number.isFinite(r.perTon.co2Kg));
  assert.strictEqual(r.totals.co2Kg, 0);
});

test('raising recycled share reduces blended CO2', () => {
  const b = circularBenefit({ metal: 'copper', currentRate: 50, targetRate: 75 });
  assert.ok(b.co2ReductionPct > 0);
  assert.ok(b.co2AvoidedKgPer1000t > 0);
  // Edge case that used to divide by zero:
  const fromZero = circularBenefit({ metal: 'copper', currentRate: 0, targetRate: 50 });
  assert.ok(Number.isFinite(fromZero.co2ReductionPct));
});

test('blended impact at 100% recycled equals recycled route', () => {
  const blended = blendedPerTon('lead', 100);
  const recycled = calculateImpact({ metal: 'lead', method: 'recycled' }).perTon;
  assert.ok(Math.abs(blended.co2Kg - recycled.co2Kg) < 1e-9);
});
