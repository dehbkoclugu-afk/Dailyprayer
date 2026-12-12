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
