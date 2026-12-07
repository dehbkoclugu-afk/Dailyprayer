import { Platform } from 'react-native';
import { getLocales } from 'expo-localization';
import { reportError } from '@/lib/reportError';
import {
  buildMetaPurchaseEvents,
  isMissingNativeModuleError,
  resolveAdMeasurementEnabled,
  type MetaPurchaseInput,
} from './metaSdk.logic';

export {
  EEA_UK_CH_REGIONS,
  buildMetaPurchaseEvents,
  isEeaRegion,
  isMissingNativeModuleError,
  resolveAdMeasurementEnabled,
  type MetaPurchaseEvent,
  type MetaPurchaseInput,
} from './metaSdk.logic';

export function getDeviceRegionCode(): string | null {
  try {
    return getLocales()[0]?.regionCode ?? null;
  } catch {
    return null;
  }
}

export async function syncMetaSdk(preference: boolean | null): Promise<void> {
  if (Platform.OS === 'web') return;
  const enabled = resolveAdMeasurementEnabled(preference, getDeviceRegionCode());
  try {
    const { AppEventsLogger, Settings } = await import('react-native-fbsdk-next');
    if (enabled) {
      // Initialize before toggling flags so Android UserSettingsManager persists and publishes installs.
      Settings.initializeSDK();
      Settings.setAutoLogAppEventsEnabled(true);
      Settings.setAdvertiserIDCollectionEnabled(true);
      AppEventsLogger.flush();
    } else {
      Settings.setAutoLogAppEventsEnabled(false);
      Settings.setAdvertiserIDCollectionEnabled(false);
    }
  } catch (error) {
    // Expected in Expo Go / unit tests where the native Meta SDK module isn't linked.
    if (!isMissingNativeModuleError(error) || (typeof __DEV__ !== 'undefined' && __DEV__)) {
      reportError(error, 'meta-sdk-sync');
    }
  }
}

export async function logMetaPurchase(
  preference: boolean | null,
  input: MetaPurchaseInput,
): Promise<void> {
  if (Platform.OS === 'web') return;
  if (!resolveAdMeasurementEnabled(preference, getDeviceRegionCode())) return;
  const events = buildMetaPurchaseEvents(input);
  if (!events.length) return;
  try {
    const { AppEventsLogger, Settings } = await import('react-native-fbsdk-next');
    Settings.initializeSDK();
    for (const item of events) {
      if (item.type === 'purchase') {
        AppEventsLogger.logPurchase(item.value, item.currency, {
          [AppEventsLogger.AppEventParams.ContentID]: item.contentId,
        });
      } else {
        const eventName = AppEventsLogger.AppEvents[item.name];
        if (eventName) {
          AppEventsLogger.logEvent(eventName, item.value, {
            [AppEventsLogger.AppEventParams.Currency]: item.currency,
            [AppEventsLogger.AppEventParams.ContentID]: item.contentId,
          });
        }
      }
    }
    AppEventsLogger.flush();
  } catch (error) {
    if (!isMissingNativeModuleError(error) || (typeof __DEV__ !== 'undefined' && __DEV__)) {
      reportError(error, 'meta-sdk-purchase');
    }
  }
}
