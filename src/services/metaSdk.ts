import { Platform } from 'react-native';
import { getLocales } from 'expo-localization';
import { reportError } from '@/lib/reportError';
import { resolveAdMeasurementEnabled } from './metaSdk.logic';

export { EEA_UK_CH_REGIONS, isEeaRegion, resolveAdMeasurementEnabled } from './metaSdk.logic';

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
    const { Settings } = await import('react-native-fbsdk-next');
    Settings.setAutoLogAppEventsEnabled(enabled);
    Settings.setAdvertiserIDCollectionEnabled(enabled);
    if (enabled) Settings.initializeSDK();
  } catch (error) {
    // Expected in Expo Go / unit tests where the native Meta SDK module isn't linked.
    if (typeof __DEV__ !== 'undefined' && __DEV__) reportError(error, 'meta-sdk-sync');
  }
}
