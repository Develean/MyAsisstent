import * as SecureStore from 'expo-secure-store';
import { generateSessionToken } from './cryptoUtils';

const DEVICE_ID_KEY = 'myasisten_device_id';

let cachedDeviceId: string | null = null;

/**
 * Returns a persistent unique device ID for tie-breaking and CRDT sync.
 */
export const getDeviceIdSync = (): string => {
  if (cachedDeviceId) return cachedDeviceId;
  try {
    const existing = SecureStore.getItem(DEVICE_ID_KEY);
    if (existing) {
      cachedDeviceId = existing;
      return existing;
    }
    const newId = `dev_${generateSessionToken().slice(0, 16)}`;
    SecureStore.setItem(DEVICE_ID_KEY, newId);
    cachedDeviceId = newId;
    return newId;
  } catch {
    if (!cachedDeviceId) {
      cachedDeviceId = `dev_${Date.now().toString(36)}`;
    }
    return cachedDeviceId;
  }
};

