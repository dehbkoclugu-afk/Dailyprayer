import type { GuidedPrayer } from '@/data/prayers';
import type { ReadingPlan } from '@/data/plans';
import { singleParam, validPlanDay } from '@/lib/routeValidation';

export type BenefitId = 1 | 2 | 3 | 4;

export interface PaywallContext {
  titleKey:
    | 'paywall.title'
    | 'paywall.titleOnboarding'
    | 'paywall.titleSleep'
    | 'paywall.titlePrayer'
    | 'paywall.titlePlan';
  hero:
    | 'A8-paywall-hero'
    | 'A13-plan-cover'
    | 'A10-tonight-night'
    | 'A19-ritual-prayer';
  benefits: BenefitId[];
}

const GENERAL: PaywallContext = {
  titleKey: 'paywall.title',
  hero: 'A8-paywall-hero',
  benefits: [1, 2, 3, 4],
};

export function resolvePaywallContext(from: string | string[] | undefined): PaywallContext {
  if (Array.isArray(from)) return GENERAL;
  if (from === 'onboarding') {
    return {
      titleKey: 'paywall.titleOnboarding',
      hero: 'A13-plan-cover',
      benefits: [1, 2, 3, 4],
    };
  }
  if (from === 'sleep') {
    return {
      titleKey: 'paywall.titleSleep',
      hero: 'A10-tonight-night',
      benefits: [3, 1, 4, 2],
    };
  }
  if (from === 'prayer') {
    return {
      titleKey: 'paywall.titlePrayer',
      hero: 'A19-ritual-prayer',
      benefits: [1, 3, 4, 2],
    };
  }
  if (from === 'plan') {
    return {
      titleKey: 'paywall.titlePlan',
      hero: 'A13-plan-cover',
      benefits: [4, 2, 1, 3],
    };
  }
  return GENERAL;
}

type Param = string | string[] | undefined;
export interface OfferParams {
  from?: Param;
  item?: Param;
  day?: Param;
}

/** Resolve only local catalog entries. A URL cannot supply a redirect or preview text. */
export function offerTarget(
  { from, item, day }: OfferParams,
  prayers: readonly GuidedPrayer[],
  plans: readonly ReadingPlan[],
) {
  const id = singleParam(item);
  if (!id) return null;
  if (from === 'plan') {
    const plan = plans.find((p) => p.id === id && p.plus);
    if (!plan) return null;
    const index = validPlanDay(day, plan.days);
    if (day !== undefined && index === null) return null;
    return {
      kind: 'plan' as const,
      content: plan,
      route: index === null
        ? { pathname: '/plan/[id]' as const, params: { id } }
        : { pathname: '/plan/[id]/[day]' as const, params: { id, day: String(index) } },
    };
  }
  if (from !== 'prayer' && from !== 'sleep') return null;
  const prayer = prayers.find((p) => p.id === id && p.plus && p.script.length > 0);
  if (!prayer || (prayer.category === 'sleep') !== (from === 'sleep')) return null;
  return {
    kind: 'prayer' as const,
    content: prayer,
    route: { pathname: '/player' as const, params: { id } },
  };
}
