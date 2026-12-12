import assert from 'node:assert/strict';
import test from 'node:test';
import { getPlans } from '@/data/plans';
import { getPrayers } from '@/data/prayers';
import { offerTarget, resolvePaywallContext } from './paywallContext.logic.ts';

test('resolves every supported paywall source', () => {
  assert.deepEqual(resolvePaywallContext('onboarding'), {
    titleKey: 'paywall.titleOnboarding',
    hero: 'A13-plan-cover',
    benefits: [1, 2, 3, 4],
  });
  assert.deepEqual(resolvePaywallContext('sleep'), {
    titleKey: 'paywall.titleSleep',
    hero: 'A10-tonight-night',
    benefits: [3, 1, 4, 2],
  });
  assert.deepEqual(resolvePaywallContext('prayer'), {
    titleKey: 'paywall.titlePrayer',
    hero: 'A19-ritual-prayer',
    benefits: [1, 3, 4, 2],
  });
  assert.deepEqual(resolvePaywallContext('plan'), {
    titleKey: 'paywall.titlePlan',
    hero: 'A13-plan-cover',
    benefits: [4, 2, 1, 3],
  });
});

test('uses the general presentation for profile and untrusted values', () => {
  const general = {
    titleKey: 'paywall.title',
    hero: 'A8-paywall-hero',
    benefits: [1, 2, 3, 4],
  };
  assert.deepEqual(resolvePaywallContext('profile'), general);
  assert.deepEqual(resolvePaywallContext(undefined), general);
  assert.deepEqual(resolvePaywallContext(['sleep']), general);
  assert.deepEqual(resolvePaywallContext('unknown'), general);
});

const prayers = getPrayers('pt');
const plans = getPlans('pt');

test('offer previews and destinations use the same localized premium content', () => {
  for (const prayer of prayers) {
    const from = prayer.category === 'sleep' ? 'sleep' : 'prayer';
    const result = offerTarget({ from, item: prayer.id }, prayers, plans);
    if (prayer.plus) {
      assert.equal(result?.content, prayer);
      assert.deepEqual(result?.route, { pathname: '/player', params: { id: prayer.id } });
    } else assert.equal(result, null);
  }
  for (const plan of plans.filter((p) => p.plus)) {
    const params = { from: 'plan', item: plan.id };
    const result = offerTarget(params, prayers, plans);
    assert.equal(result?.content, plan);
    assert.deepEqual(result?.route, { pathname: '/plan/[id]', params: { id: plan.id } });
    for (const day of ['0', String(plan.days - 1)]) {
      assert.deepEqual(offerTarget({ ...params, day }, prayers, plans)?.route, {
        pathname: '/plan/[id]/[day]', params: { id: plan.id, day },
      });
    }
    assert.equal(offerTarget({ ...params, day: String(plan.days) }, prayers, plans), null);
  }
});

test('missing, mismatched or ambiguous offer parameters have no destination', () => {
  for (const input of [
    { from: 'sleep' },
    { from: 'sleep', item: ['into-rest'] },
    { from: ['sleep'], item: 'into-rest' },
    { from: 'profile', item: 'into-rest' },
    { from: 'prayer', item: 'into-rest' },
    { from: 'sleep', item: 'bless-my-family' },
    { from: 'plan', item: 'peace-7' },
    { from: 'plan', item: 'gratitude-7', day: '-1' },
  ]) assert.equal(offerTarget(input, prayers, plans), null);
});
