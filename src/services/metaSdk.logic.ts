/** ISO 3166-1 alpha-2 regions in the EEA, UK, and Switzerland where ad measurement defaults off until enabled. */
export const EEA_UK_CH_REGIONS: ReadonlySet<string> = new Set([
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR',
  'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL',
  'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'IS', 'LI', 'NO',
  'GB', 'CH',
]);

export function isEeaRegion(regionCode?: string | null): boolean {
  if (!regionCode) return false;
  return EEA_UK_CH_REGIONS.has(regionCode.trim().toUpperCase());
}

/**
 * Explicit user preference always wins. When unset (`null`), Meta ad-install
 * measurement defaults to off in the EEA/UK/CH and on elsewhere.
 */
export function resolveAdMeasurementEnabled(
  preference: boolean | null,
  regionCode?: string | null,
): boolean {
  if (typeof preference === 'boolean') return preference;
  return !isEeaRegion(regionCode);
}

export interface MetaPurchaseInput {
  planId: 'monthly' | 'annual' | 'lifetime';
  price: number;
  currencyCode: string;
  isTrial: boolean;
}

export type MetaPurchaseEvent =
  | { type: 'purchase'; value: number; currency: string; contentId: string }
  | { type: 'event'; name: 'StartTrial' | 'Subscribe'; value: number; currency: string; contentId: string };

/** Map a completed store purchase or free trial to the Meta App Events disclosed in legal.ts. */
export function buildMetaPurchaseEvents(input: MetaPurchaseInput): MetaPurchaseEvent[] {
  const currency = input.currencyCode.trim().toUpperCase();
  if (!Number.isFinite(input.price) || input.price < 0 || !currency) return [];
  if (input.isTrial) {
    return [{ type: 'event', name: 'StartTrial', value: input.price, currency, contentId: input.planId }];
  }
  if (input.planId === 'lifetime') {
    return [{ type: 'purchase', value: input.price, currency, contentId: input.planId }];
  }
  return [
    { type: 'purchase', value: input.price, currency, contentId: input.planId },
    { type: 'event', name: 'Subscribe', value: input.price, currency, contentId: input.planId },
  ];
}

/** True only when the native Meta SDK module isn't linked (Expo Go / Node tests). */
export function isMissingNativeModuleError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? '');
  return /Cannot find native module|NativeModule|null is not an object|undefined is not an object|Cannot read propert/i.test(
    message,
  );
}

export type IosTrackingStatus = 'granted' | 'denied' | 'undetermined' | 'restricted' | 'unavailable';

export interface IosMetaTrackingState {
  shouldPromptAtt: boolean;
  advertiserTrackingEnabled: boolean;
  advertiserIdCollectionEnabled: boolean;
  autoLogAppEventsEnabled: boolean;
}

/**
 * Resolve iOS ATT & Meta SDK flags. On iOS, IDFA / ATE are enabled only when
 * both in-app ad measurement is active and Apple's ATT prompt is granted.
 */
export function resolveIosMetaTrackingState(
  adMeasurementEnabled: boolean,
  attStatus: IosTrackingStatus,
): IosMetaTrackingState {
  if (!adMeasurementEnabled) {
    return {
      shouldPromptAtt: false,
      advertiserTrackingEnabled: false,
      advertiserIdCollectionEnabled: false,
      autoLogAppEventsEnabled: false,
    };
  }
  const granted = attStatus === 'granted';
  return {
    shouldPromptAtt: attStatus === 'undetermined',
    advertiserTrackingEnabled: granted,
    advertiserIdCollectionEnabled: granted,
    autoLogAppEventsEnabled: true,
  };
}
