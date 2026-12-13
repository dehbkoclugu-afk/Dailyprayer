import type { CustomerInfo, PurchasesStoreProduct } from 'react-native-purchases';

interface TrialProduct {
  introPrice: { price: number; periodUnit: string; periodNumberOfUnits: number; cycles: number } | null;
  defaultOption: {
    freePhase: {
      billingPeriod: { unit: string; value: number };
      billingCycleCount: number | null;
    } | null;
  } | null;
}

/** Play filters offers for the customer. On iOS an eligible intro may still cost money. */
export function freeTrial(platform: string, product: TrialProduct, iosEligible: boolean) {
  const intro = product.introPrice;
  const phase = product.defaultOption?.freePhase;
  let period: { unit: string; count: number } | undefined;
  if (platform === 'android' && phase) {
    period = { unit: phase.billingPeriod.unit, count: phase.billingPeriod.value * (phase.billingCycleCount ?? 1) };
  } else if (platform === 'ios' && iosEligible && intro?.price === 0) {
    period = { unit: intro.periodUnit, count: intro.periodNumberOfUnits * intro.cycles };
  }
  if (!period || !Number.isInteger(period.count) || period.count <= 0) {
    return { trialEligible: false, trialDays: null };
  }
  const days = period.unit === 'DAY' ? period.count : period.unit === 'WEEK' ? period.count * 7 : null;
  return { trialEligible: true, trialDays: days };
}

export type PlanId = 'monthly' | 'annual' | 'lifetime';
export type PurchaseFailure = 'cancelled' | 'pending' | 'failed';

const CANCELLED = '1';
const PAYMENT_PENDING = '20';

export function classifyPurchaseError(error: unknown): PurchaseFailure {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String(error.code)
      : '';
  if (code === CANCELLED) return 'cancelled';
  if (code === PAYMENT_PENDING) return 'pending';
  return 'failed';
}

export function planIdForPackage(packageType: string, identifier: string): PlanId | null {
  if (packageType === 'ANNUAL') return 'annual';
  if (packageType === 'MONTHLY') return 'monthly';
  if (packageType === 'LIFETIME') return 'lifetime';

  const id = identifier.toLowerCase();
  if (id.includes('annual') || id.includes('yearly')) return 'annual';
  if (id.includes('monthly')) return 'monthly';
  if (id.includes('lifetime')) return 'lifetime';
  return null;
}

export function hasActiveEntitlement(
  active: Record<string, unknown>,
  entitlementIds: readonly string[],
): boolean {
  return entitlementIds.some((id) => Boolean(active[id]));
}

export interface EntitlementSnapshot {
  active: boolean;
  /** ISO date the active entitlement lapses; null for lifetime or inactive. */
  expiresAt: string | null;
}

/** Collapse RevenueCat's active entitlements into what the app caches offline. */
export function entitlementSnapshot(
  active: Record<string, unknown>,
  entitlementIds: readonly string[],
): EntitlementSnapshot {
  const matches = entitlementIds
    .map((id) => active[id])
    .filter((value): value is { expirationDate?: string | null } => Boolean(value) && typeof value === 'object');
  const dates = matches.map((value) => value.expirationDate);
  if (dates.some((date) => date === null)) return { active: true, expiresAt: null };
  const latest = dates
    .filter((date): date is string => typeof date === 'string')
    .map((date) => Date.parse(date))
    .filter(Number.isFinite)
    .sort((a, b) => b - a)[0];
  if (latest === undefined) return { active: false, expiresAt: null };
  return { active: true, expiresAt: new Date(latest).toISOString() };
}

/** A cached entitlement is trusted offline only until its known expiry. */
export function isCachedEntitlementValid(
  snapshot: EntitlementSnapshot,
  now: number = Date.now(),
): boolean {
  if (!snapshot.active) return false;
  if (snapshot.expiresAt === null) return true;
  return Date.parse(snapshot.expiresAt) > now;
}

/** A package name is marketing metadata. Check the product and the actual renewal. */
export function matchesPlan(platform: string, id: PlanId, product: PurchasesStoreProduct): boolean {
  if (!product.priceString?.trim() || !(product.price > 0)) return false;
  if (id === 'lifetime') {
    const sku = platform === 'ios' ? 'selaora_lifetime' : 'lumen_lifetime';
    return product.identifier === sku && product.productCategory === 'NON_SUBSCRIPTION'
      && !product.subscriptionPeriod && !product.defaultOption;
  }
  const periods = id === 'monthly' ? ['P1M'] : ['P1Y', 'P12M'];
  if (product.productCategory !== 'SUBSCRIPTION' || !periods.includes(product.subscriptionPeriod ?? '')) {
    return false;
  }
  if (platform === 'ios') return product.identifier === 'selaora_' + id;
  const option = product.defaultOption;
  if (platform !== 'android' || !option || option.isPrepaid || option.productId !== 'lumen_plus') return false;
  const base = option.id.split(':')[0];
  const allowed = id === 'monthly' ? base === 'monthly' : base === 'annual-v2' || base === 'annualbr';
  const renewal = option.fullPricePhase;
  return allowed && product.identifier === 'lumen_plus:' + base
    && option.storeProductId === product.identifier
    && periods.includes(option.billingPeriod?.iso8601 ?? '')
    && periods.includes(renewal?.billingPeriod.iso8601 ?? '')
    && !!renewal?.price.formatted && renewal.price.amountMicros > 0;
}

/** Play can report a paid plan before the offering and entitlement mappings catch up. */
export function plusSnapshot(info: CustomerInfo, ids: readonly string[]): EntitlementSnapshot {
  const mapped = entitlementSnapshot(info.entitlements.active, ids);
  if (isCachedEntitlementValid(mapped)) return mapped;
  for (const sku of info.activeSubscriptions ?? []) {
    if (sku !== 'lumen_plus:annual-v2' && sku !== 'lumen_plus') continue;
    const sub = info.subscriptionsByProductIdentifier?.[sku];
    if (!sub?.isActive || sub.refundedAt || sub.store !== 'PLAY_STORE' || !sub.expiresDate) continue;
    const snapshot = { active: true, expiresAt: sub.expiresDate };
    if (isCachedEntitlementValid(snapshot)) return snapshot;
  }
  return mapped;
}
