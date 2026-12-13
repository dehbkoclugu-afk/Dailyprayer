import { decodePersisted } from './persistedData';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { StateStorage } from 'zustand/middleware';
import { reportError } from '@/lib/reportError';

const unreadableKeys = new Set<string>();
export const hasUnreadableStorage = (except?: string): boolean =>
  Array.from(unreadableKeys).some((key) => key !== except);
export const markUnreadableStorage = (name: string): void => { unreadableKeys.add(name); };
export const clearUnreadableStorage = (name: string): void => { unreadableKeys.delete(name); };
export const clearAllUnreadableStorage = (): void => { unreadableKeys.clear(); };
export const isUnreadableStorage = (name: string): boolean => unreadableKeys.has(name);

/**
 * Zustand parses persisted JSON after StateStorage returns it. Validate first so
 * a truncated/corrupt value resets only its own store instead of blocking app startup.
 */
export const safePersistStorage: StateStorage = {
  getItem: async (name) => {
    let value: string | null;
    try {
      value = await AsyncStorage.getItem(name);
      unreadableKeys.delete(name);
    } catch (error) {
      // A failed read is not corrupt data: leave the persisted value intact.
      reportError(error, `storage read: ${name}`);
      unreadableKeys.add(name);
      return null;
    }
    if (value === null) return null;
    try {
      const decoded = decodePersisted(name, value);
      if (decoded.backup) {
        // Keep one local recovery copy before allowing a repaired store to write.
        const recovery = 'lumen-recovery:' + name;
        if (await AsyncStorage.getItem(recovery) === null) await AsyncStorage.setItem(recovery, value);
      }
      return decoded.value;
    } catch {
      unreadableKeys.add(name);
      return null;
    }
  },
  setItem: (name, value) => unreadableKeys.has(name)
    ? Promise.reject(new Error(`Storage read failed; refusing to overwrite ${name}`))
    : AsyncStorage.setItem(name, value),
  removeItem: (name) => AsyncStorage.removeItem(name),
};
