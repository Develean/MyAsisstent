import * as SecureStore from 'expo-secure-store';

const CHUNK_SIZE = 1800; // Safe margin below Android SecureStore's 2048-byte limit
const CHUNK_COUNT_SUFFIX = '__chunks';
const chunkKey = (key: string, idx: number) => `${key}__chunk_${idx}`;

const hasWebLocalStorage = (): boolean => {
  try {
    return (
      typeof window !== 'undefined' &&
      typeof window.localStorage !== 'undefined' &&
      typeof window.localStorage.getItem === 'function'
    );
  } catch {
    return false;
  }
};

const isNativeSecureStoreAvailable = async (): Promise<boolean> => {
  try {
    if (typeof SecureStore.isAvailableAsync === 'function') {
      return await SecureStore.isAvailableAsync();
    }
    return typeof SecureStore.getItemAsync === 'function';
  } catch {
    return false;
  }
};

/**
 * Cross-platform secure storage adapter:
 * - Native (Android/iOS): Hardware Keystore via expo-secure-store with automatic chunking (>1800 bytes)
 *   so large Supabase/Google OAuth session payloads never fail Android's 2048-byte limit.
 * - Web: Graceful fallback to window.localStorage when expo-secure-store is unavailable.
 */
export const SecureStorageAdapter = {
  async getItem(key: string): Promise<string | null> {
    if (await isNativeSecureStoreAvailable()) {
      try {
        const countStr = await SecureStore.getItemAsync(`${key}${CHUNK_COUNT_SUFFIX}`);
        if (countStr) {
          const count = Number(countStr);
          if (Number.isInteger(count) && count > 0) {
            const parts: string[] = [];
            for (let i = 0; i < count; i++) {
              const part = await SecureStore.getItemAsync(chunkKey(key, i));
              if (part === null) return null;
              parts.push(part);
            }
            return parts.join('');
          }
        }
        return await SecureStore.getItemAsync(key);
      } catch {
        // Fall through to web storage if available
      }
    }

    if (hasWebLocalStorage()) {
      try {
        return window.localStorage.getItem(key);
      } catch {
        return null;
      }
    }
    return null;
  },

  async setItem(key: string, value: string): Promise<void> {
    if (await isNativeSecureStoreAvailable()) {
      try {
        // Clean up any prior chunked entries before writing
        const prevCountStr = await SecureStore.getItemAsync(`${key}${CHUNK_COUNT_SUFFIX}`);
        const prevCount = prevCountStr ? Number(prevCountStr) : 0;

        if (value.length <= CHUNK_SIZE) {
          await SecureStore.setItemAsync(key, value);
          if (prevCount > 0) {
            await SecureStore.deleteItemAsync(`${key}${CHUNK_COUNT_SUFFIX}`);
            for (let i = 0; i < prevCount; i++) {
              await SecureStore.deleteItemAsync(chunkKey(key, i));
            }
          }
          return;
        }

        const totalChunks = Math.ceil(value.length / CHUNK_SIZE);
        for (let i = 0; i < totalChunks; i++) {
          const slice = value.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
          await SecureStore.setItemAsync(chunkKey(key, i), slice);
        }
        await SecureStore.setItemAsync(`${key}${CHUNK_COUNT_SUFFIX}`, String(totalChunks));
        await SecureStore.deleteItemAsync(key);

        for (let i = totalChunks; i < prevCount; i++) {
          await SecureStore.deleteItemAsync(chunkKey(key, i));
        }
        return;
      } catch {
        // Fall through to web storage if available
      }
    }

    if (hasWebLocalStorage()) {
      try {
        window.localStorage.setItem(key, value);
      } catch {}
    }
  },

  async removeItem(key: string): Promise<void> {
    if (await isNativeSecureStoreAvailable()) {
      try {
        const countStr = await SecureStore.getItemAsync(`${key}${CHUNK_COUNT_SUFFIX}`);
        const count = countStr ? Number(countStr) : 0;
        if (count > 0) {
          for (let i = 0; i < count; i++) {
            await SecureStore.deleteItemAsync(chunkKey(key, i));
          }
          await SecureStore.deleteItemAsync(`${key}${CHUNK_COUNT_SUFFIX}`);
        }
        await SecureStore.deleteItemAsync(key);
        return;
      } catch {
        // Fall through to web storage if available
      }
    }

    if (hasWebLocalStorage()) {
      try {
        window.localStorage.removeItem(key);
      } catch {}
    }
  },
};

