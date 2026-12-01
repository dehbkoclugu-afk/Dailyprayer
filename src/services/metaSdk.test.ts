import assert from 'node:assert/strict';
import test from 'node:test';
import { isEeaRegion, resolveAdMeasurementEnabled } from './metaSdk.logic.ts';

test('recognizes EEA, UK, and Swiss region codes case-insensitively', () => {
  assert.equal(isEeaRegion('de'), true);
  assert.equal(isEeaRegion('FR'), true);
  assert.equal(isEeaRegion('GB'), true);
  assert.equal(isEeaRegion('CH'), true);
  assert.equal(isEeaRegion('US'), false);
  assert.equal(isEeaRegion('TR'), false);
  assert.equal(isEeaRegion(null), false);
});

test('ad measurement defaults off in EEA/UK/CH and respects explicit preference', () => {
  assert.equal(resolveAdMeasurementEnabled(null, 'DE'), false);
  assert.equal(resolveAdMeasurementEnabled(null, 'GB'), false);
  assert.equal(resolveAdMeasurementEnabled(null, 'CH'), false);
  assert.equal(resolveAdMeasurementEnabled(null, 'US'), true);
  assert.equal(resolveAdMeasurementEnabled(null, 'TR'), true);
  assert.equal(resolveAdMeasurementEnabled(true, 'DE'), true);
  assert.equal(resolveAdMeasurementEnabled(false, 'US'), false);
});
