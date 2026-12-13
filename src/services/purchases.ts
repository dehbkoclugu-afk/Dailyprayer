/**
 * RevenueCat boundary. Production never invents prices, trials, or entitlement.
 * Expo Go keeps an explicit development-only mock so the funnel remains testable.
 */
import { Linking, Platform } from 'react-native';
import Constants from 'expo-constants';
import type { CustomerInfo, PurchasesPackage, PurchasesStoreProduct } from 'react-native-purchases';
import { useEntitlementStore } from '@/state/useEntitlementStore';
import { useUserStore } from '@/state/useUserStore';
import { reportError } from '@/lib/reportError';
import { logMetaPurchase } from './metaSdk';
import {
  classifyPurchaseError,
  matchesPlan,
  plusSnapshot,
  isCachedEntitlementValid,
  planIdForPackage,
  freeTrial,
  type PlanId,
} from './purchases.logic';

export type { PlanId } from './purchases.logic';

export interface PurchasePlan {
  id: PlanId;
  storePackage: PurchasesPackage | null;
  playProduct?: PurchasesStoreProduct;
  price: string;
  monthlyPrice: string | null;
  trialEligible: boolean;
  trialDays: number | null;
}

export interface PurchaseCatalog {
  status: 'ready' | 'unavailable';
  plans: PurchasePlan[];
  mock: boolean;
}

export type PurchaseResult =
  | { status: 'purchased' }
  | { status: 'cancelled' }
  | { status: 'pending' }
  | { status: 'unavailable' }
  | { status: 'failed' };

const DEV_PLANS: PurchasePlan[] = [
  { storePackage: null, id: 'annual', price: '$59.99', monthlyPrice: '$4.99', trialEligible: true, trialDays: 7 },
  { storePackage: null, id: 'monthly', price: '$9.99', monthlyPrice: '$9.99', trialEligible: false, trialDays: null },
  { storePackage: null, id: 'lifetime', price: '$129.99', monthlyPrice: null, trialEligible: false, trialDays: null },
];

const apiKey =
  Platform.OS === 'ios'
    ? process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY
    : process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY;
const configuredEntitlementId =
  process.env.EXPO_PUBLIC_REVENUECAT_ENTITLEMENT_ID?.trim();
const entitlementIds = Array.from(
  new Set(
    [
      configuredEntitlementId,
      'Lumen Plus',
      'plus',
      'Lumen Pro',
      'lumen_pro',
      'lumen-pro',
    ].filter((id): id is string => Boolean(id)),
  ),
);

let rc: typeof import('react-native-purchases').default | null = null;
let initPromise: Promise<void> | null = null;

let revision = 0;
let refreshPromise: Promise<void> | null = null;

/** Do not let an expired SDK cache re-enable a lapsed offline subscription. */
function applyCustomerInfo(info: CustomerInfo): boolean {
  revision++;
  const snapshot = plusSnapshot(info, entitlementIds);
  const active = isCachedEntitlementValid(snapshot);
  useEntitlementStore.getState().setEntitlement({ ...snapshot, active });
  return active;
}

/** Configure once. A slow customer-info read must not block restore or a catalog retry. */
export function initPurchases(): Promise<void> {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    if (!apiKey || Platform.OS === 'web') return;
    const Purchases = (await import('react-native-purchases')).default;
    Purchases.configure({ apiKey });
    Purchases.addCustomerInfoUpdateListener(applyCustomerInfo);
    rc = Purchases;
  })().catch((error) => {
    initPromise = null;
    reportError(error, 'purchases-configure');
  });
  return initPromise;
}

/** Recheck on foreground and paywall visits, including after an offline launch. */
export function refreshPurchases(): Promise<void> {
  useEntitlementStore.getState().expireIfLapsed();
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    await initPurchases();
    if (!rc) return;
    const before = revision;
    try {
      const info = await rc.getCustomerInfo();
      // A restore, purchase or SDK listener may have supplied fresher data.
      if (before === revision) applyCustomerInfo(info);
    } catch {
      useEntitlementStore.getState().expireIfLapsed();
    }
  })().finally(() => { refreshPromise = null; });
  return refreshPromise;
}

function displayPrice(product: PurchasesStoreProduct): string {
  return product.defaultOption?.fullPricePhase?.price.formatted ?? product.priceString;
}

export async function loadPlans(): Promise<PurchaseCatalog> {
  await initPurchases();
  if (!rc) {
    return __DEV__
      ? { status: 'ready', plans: DEV_PLANS, mock: true }
      : { status: 'unavailable', plans: [], mock: false };
  }

  void refreshPurchases();
  try {
    const offering = (await rc.getOfferings()).current;
    if (!offering) return { status: 'unavailable', plans: [], mock: false };

    const recognized: { id: PlanId; pkg: PurchasesPackage | null; product: PurchasesStoreProduct }[] = [];
    for (const pkg of offering.availablePackages) {
      const id = planIdForPackage(pkg.packageType, pkg.identifier);
      if (!id || recognized.some((plan) => plan.id === id) || !matchesPlan(Platform.OS, id, pkg.product)) continue;
      recognized.push({ id, pkg, product: pkg.product });
    }

    // The retired "yearly" base plan actually renewed monthly. While the default
    // offering still refers to it, look up only its replacement in this storefront.
    if (Platform.OS === 'android' && offering.identifier === 'default'
      && !recognized.some(({ id }) => id === 'annual')) {
      const products = await rc.getProducts(['lumen_plus']).catch(() => []);
      const product = products.find((item) =>
        item.identifier === 'lumen_plus:annual-v2' && matchesPlan('android', 'annual', item));
      if (product) recognized.unshift({ id: 'annual', pkg: null, product });
    }
    if (recognized.length === 0) {
      return { status: 'unavailable', plans: [], mock: false };
    }

    const eligibility: Record<string, { status: number }> = Platform.OS === 'ios'
      ? await rc.checkTrialOrIntroductoryPriceEligibility(
          recognized.map(({ product }) => product.identifier),
        ).catch(() => ({}))
      : {};

    return {
      status: 'ready',
      mock: false,
      plans: recognized.map(({ id, pkg, product }) => {
        const eligible = eligibility[product.identifier]?.status ===
          rc!.INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_ELIGIBLE;
        return {
          id,
          storePackage: pkg,
          ...(!pkg ? { playProduct: product } : {}),
          price: displayPrice(product),
          monthlyPrice: product.pricePerMonthString,
          ...freeTrial(Platform.OS, product, eligible),
        };
      }),
    };
  } catch {
    return { status: 'unavailable', plans: [], mock: false };
  }
}

export async function purchase(plan: PurchasePlan): Promise<PurchaseResult> {
  await initPurchases();
  if (!rc) {
    if (!__DEV__ || !DEV_PLANS.includes(plan)) return { status: 'unavailable' };
    useEntitlementStore.getState().setEntitlement({ active: true, expiresAt: null });
    return { status: 'purchased' };
  }

  try {
    // A timed-out request may resolve after a retry. Only charge the displayed offer.
    const pkg = plan.storePackage;
    const product = pkg?.product ?? plan.playProduct;
    if (!product || !matchesPlan(Platform.OS, plan.id, product) || plan.price !== displayPrice(product)) {
      return { status: 'unavailable' };
    }
    const option = Platform.OS === 'android' ? product.defaultOption : null;
    if (!option && !pkg) return { status: 'unavailable' };
    const { customerInfo } = option
      ? await rc.purchaseSubscriptionOption(option)
      : await rc.purchasePackage(pkg!);
    if (!applyCustomerInfo(customerInfo)) return { status: 'failed' };
    const isTrial = Boolean(option?.freePhase) || entitlementIds.some(
      (id) => customerInfo.entitlements.active[id]?.periodType === 'TRIAL',
    );
    void logMetaPurchase(useUserStore.getState().adMeasurementEnabled, {
      planId: plan.id,
      price: product.price,
      currencyCode: product.currencyCode,
      isTrial,
    });
    return { status: 'purchased' };
  } catch (error) {
    return { status: classifyPurchaseError(error) };
  }
}

/**
 * Restore store purchases. Resolves true/false for found/not found and rejects
 * only when the store could not be reached, so callers can show a retry.
 */
export async function restore(): Promise<boolean> {
  await initPurchases();
  if (!rc) {
    if (__DEV__) return useEntitlementStore.getState().isPlus;
    throw new Error('Purchases are unavailable');
  }
  return applyCustomerInfo(await rc.restorePurchases());
}

export async function openSubscriptionManagement(): Promise<void> {
  const androidPackage = Constants.expoConfig?.android?.package ?? 'com.lumen.dailyprayer';
  const url =
    Platform.OS === 'ios'
      ? 'https://apps.apple.com/account/subscriptions'
      : `https://play.google.com/store/account/subscriptions?package=${encodeURIComponent(androidPackage)}`;
  await Linking.openURL(url);
}

/** RevenueCat's anonymous app user ID, quoted to support for data requests. */
export async function getSupportId(): Promise<string | null> {
  await initPurchases();
  if (!rc) return null;
  try {
    return await rc.getAppUserID();
  } catch {
    return null;
  }
}
