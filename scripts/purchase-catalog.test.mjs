import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';
import * as logic from '../src/services/purchases.logic.ts';

function storePurchases(sdk, { platform = 'android', state, key = 'test', log = () => {} } = {}) {
  const source = readFileSync(new URL('../src/services/purchases.ts', import.meta.url), 'utf8');
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText;
  const store = { getState: () => state ?? { setEntitlement() {}, expireIfLapsed() {} } };
  const imports = {
    'react-native': { Platform: { OS: platform } },
    'expo-constants': {},
    'react-native-purchases': sdk,
    '@/state/useEntitlementStore': { useEntitlementStore: store },
    '@/state/useUserStore': { useUserStore: store },
    '@/lib/reportError': { reportError: assert.fail },
    './metaSdk': { logMetaPurchase: log },
    './purchases.logic': logic,
  };
  const exports = {};
  const run = new Function('exports', 'require', 'process', '__DEV__', code);
  run(exports, (name) => imports[name], { env: { EXPO_PUBLIC_REVENUECAT_ANDROID_KEY: key, EXPO_PUBLIC_REVENUECAT_IOS_KEY: key } }, false);
  return exports;
}

function offering(price) {
  const option = {
    id: 'annual-' + price,
    freePhase: { billingPeriod: { unit: 'DAY', value: 7 }, billingCycleCount: 1 },
  };
  const product = { identifier: option.id, priceString: price, defaultOption: option };
  return { current: { availablePackages: [{ packageType: 'ANNUAL', identifier: option.id, product }] } };
}

test('a late catalog cannot replace the Android offer shown by a retry', async () => {
  const first = Promise.withResolvers();
  const retry = Promise.withResolvers();
  const responses = [first.promise, retry.promise];
  const customerInfo = { entitlements: { active: { plus: { periodType: 'TRIAL', expirationDate: '2030-01-01' } } } };
  const orders = [];
  const purchases = storePurchases({
    configure() {},
    addCustomerInfoUpdateListener() {},
    getCustomerInfo: async () => customerInfo,
    INTRO_ELIGIBILITY_STATUS: { INTRO_ELIGIBILITY_STATUS_ELIGIBLE: 2 },
    getOfferings: () => responses.shift(),
    async purchaseSubscriptionOption(option) {
      orders.push(option.id);
      return { customerInfo };
    },
  });

  await purchases.initPurchases();
  const slow = purchases.loadPlans();
  const current = purchases.loadPlans();
  retry.resolve(offering('59.99'));
  const [displayed] = (await current).plans;
  first.resolve(offering('69.99'));
  await slow;

  assert.equal(displayed.price, '59.99');
  assert.equal(displayed.trialDays, 7);
  assert.deepEqual(await purchases.purchase(displayed), { status: 'purchased' });
  assert.deepEqual(orders, ['annual-59.99']);
});

const noAccess = { entitlements: { active: {} } };
const lifetime = { entitlements: { active: { plus: { expirationDate: null } } } };
const expired = { entitlements: { active: { plus: { expirationDate: '2001-01-01T00:00:00Z' } } } };

function fixture(overrides = {}, options = {}) {
  let listener;
  const events = [];
  const state = {
    isPlus: false,
    expiresAt: null,
    setEntitlement({ active, expiresAt }) {
      state.isPlus = active;
      state.expiresAt = expiresAt;
    },
    expireIfLapsed() {
      if (state.expiresAt && Date.parse(state.expiresAt) <= Date.now()) state.isPlus = false;
    },
  };
  const sdk = {
    configure() {},
    addCustomerInfoUpdateListener(next) { listener = next; },
    getCustomerInfo: async () => noAccess,
    getOfferings: async () => offering('59.99'),
    INTRO_ELIGIBILITY_STATUS: { INTRO_ELIGIBILITY_STATUS_ELIGIBLE: 2 },
    ...overrides,
  };
  const api = storePurchases(sdk, { state, log: (_, data) => events.push(data), ...options });
  return { api, state, events, update: info => listener(info) };
}

test('foreground retries an offline startup, coalesces reads and drops expired SDK entries', async () => {
  let reads = 0;
  const { api, state, update } = fixture({
    async getCustomerInfo() {
      if (++reads === 1) throw new Error('offline');
      return lifetime;
    },
  });
  await api.refreshPurchases();
  assert.equal(state.isPlus, false);
  await Promise.all([api.refreshPurchases(), api.refreshPurchases()]);
  assert.equal(reads, 2);
  assert.equal(state.isPlus, true);
  update(expired);
  assert.equal(state.isPlus, false);
});

test('a slow startup cannot block restore or revoke the restored access later', async () => {
  const read = Promise.withResolvers();
  const started = Promise.withResolvers();
  const { api, state, events } = fixture({
    getCustomerInfo() { started.resolve(); return read.promise; },
    restorePurchases: async () => lifetime,
  });
  const refresh = api.refreshPurchases();
  await started.promise;
  assert.equal(await api.restore(), true);
  read.resolve(noAccess);
  await refresh;
  assert.equal(state.isPlus, true);
  assert.deepEqual(events, []);
});

test('restoring nothing, lapsed access and store errors have distinct outcomes', async () => {
  const answers = [noAccess, expired, new Error('store offline')];
  const { api, state } = fixture({
    async restorePurchases() {
      const reply = answers.shift();
      if (reply instanceof Error) throw reply;
      return reply;
    },
  });
  assert.equal(await api.restore(), false);
  assert.equal(await api.restore(), false);
  await assert.rejects(api.restore(), /store offline/);
  assert.equal(state.isPlus, false);
});

test('a missing production key cannot offer mock prices or simulate a purchase', async () => {
  const { api, state } = fixture({}, { key: '' });
  assert.deepEqual(await api.loadPlans(), { status: 'unavailable', plans: [], mock: false });
  assert.deepEqual(await api.purchase({ id: 'annual' }), { status: 'unavailable' });
  await assert.rejects(api.restore(), /unavailable/);
  assert.equal(state.isPlus, false);
});

test('iOS cancellation, pending and declined orders never grant Plus or send conversion events', async () => {
  const codes = ['1', '20', '2'];
  const { api, state, events, update } = fixture({
    checkTrialOrIntroductoryPriceEligibility: async () => ({}),
    async purchasePackage() { throw { code: codes.shift() }; },
  }, { platform: 'ios' });
  const [plan] = (await api.loadPlans()).plans;
  for (const status of ['cancelled', 'pending', 'failed']) {
    assert.deepEqual(await api.purchase(plan), { status });
    assert.equal(state.isPlus, false);
  }
  assert.deepEqual(events, []);
  update(lifetime);
  assert.equal(state.isPlus, true);
});

test('iOS charges the package shown and logs only the confirmed purchase', async () => {
  const orders = [];
  const { api, state, events } = fixture({
    checkTrialOrIntroductoryPriceEligibility: async () => ({}),
    async purchasePackage(pkg) { orders.push(pkg); return { customerInfo: lifetime }; },
  }, { platform: 'ios' });
  const [plan] = (await api.loadPlans()).plans;
  assert.equal(plan.trialEligible, false);
  assert.deepEqual(await api.purchase(plan), { status: 'purchased' });
  assert.deepEqual(orders, [plan.storePackage]);
  assert.equal(state.isPlus, true);
  assert.equal(events.length, 1);
  assert.equal(events[0].isTrial, false);
});
