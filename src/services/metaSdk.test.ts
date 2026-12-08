import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildMetaPurchaseEvents,
  isEeaRegion,
  isMissingNativeModuleError,
  resolveAdMeasurementEnabled,
  resolveIosMetaTrackingState,
} from './metaSdk.logic.ts';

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

test('maps trials, subscriptions, and lifetime purchases to Meta App Events', () => {
  assert.deepEqual(
    buildMetaPurchaseEvents({ planId: 'annual', price: 59.99, currencyCode: 'usd', isTrial: true }),
    [{ type: 'event', name: 'StartTrial', value: 59.99, currency: 'USD', contentId: 'annual' }],
  );
  assert.deepEqual(
    buildMetaPurchaseEvents({ planId: 'monthly', price: 9.99, currencyCode: 'BRL', isTrial: false }),
    [
      { type: 'purchase', value: 9.99, currency: 'BRL', contentId: 'monthly' },
      { type: 'event', name: 'Subscribe', value: 9.99, currency: 'BRL', contentId: 'monthly' },
    ],
  );
  assert.deepEqual(
    buildMetaPurchaseEvents({ planId: 'lifetime', price: 129.99, currencyCode: 'USD', isTrial: false }),
    [{ type: 'purchase', value: 129.99, currency: 'USD', contentId: 'lifetime' }],
  );
  assert.deepEqual(
    buildMetaPurchaseEvents({ planId: 'annual', price: -1, currencyCode: 'USD', isTrial: false }),
    [],
  );
});

test('distinguishes missing native module errors from real runtime errors', () => {
  assert.equal(isMissingNativeModuleError(new Error('Cannot find native module FBSettings')), true);
  assert.equal(isMissingNativeModuleError(new Error('Facebook SDK app ID is missing')), false);
});

test('enforces iOS ATT before enabling Meta advertiser tracking and IDFA', () => {
  assert.deepEqual(resolveIosMetaTrackingState(false, 'granted'), {
    shouldPromptAtt: false,
    advertiserTrackingEnabled: false,
    advertiserIdCollectionEnabled: false,
    autoLogAppEventsEnabled: false,
  });
  assert.deepEqual(resolveIosMetaTrackingState(true, 'undetermined'), {
    shouldPromptAtt: true,
    advertiserTrackingEnabled: false,
    advertiserIdCollectionEnabled: false,
    autoLogAppEventsEnabled: true,
  });
  assert.deepEqual(resolveIosMetaTrackingState(true, 'denied'), {
    shouldPromptAtt: false,
    advertiserTrackingEnabled: false,
    advertiserIdCollectionEnabled: false,
    autoLogAppEventsEnabled: true,
  });
  assert.deepEqual(resolveIosMetaTrackingState(true, 'granted'), {
    shouldPromptAtt: false,
    advertiserTrackingEnabled: true,
    advertiserIdCollectionEnabled: true,
    autoLogAppEventsEnabled: true,
  });
});
