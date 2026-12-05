import * as SecureStore from 'expo-secure-store';

const CHUNK_SIZE = 1800; // Safe margin below Android SecureStore's 2048-byte limit
const CHUNK_COUNT_SUFFIX = '__chunks';
const chunkKey = (key: string, idx: number) => `${key}__chunk_${idx}`;

/**
 * Explicit allowlist of non-sensitive UI preference keys permitted to persist
 * in browser localStorage on Web when native hardware SecureStore is absent.
 *
 * SECURITY: Auth session tokens, Supabase JWTs, and Google OAuth tokens are NOT
 * in this allowlist and are NEVER written to browser localStorage (preventing
 * persistent XSS token theft). On Web they remain strictly in-memory.
 */
const NON_SENSITIVE_WEB_PREF_KEYS = new Set<string>([
  'myasisten_app_settings_v1',
  'myasisten_manual_offline_mode',
]);

const webMemoryStore = new Map<string, string>();

const isNonSensitiveWebKey = (key: string): boolean => NON_SENSITIVE_WEB_PREF_KEYS.has(key);

/**
 * Short-lived OAuth PKCE verifier keys (e.g. `sb-<ref>-auth-token-code-verifier`)
 * must survive same-tab full-page redirects during browser OAuth login.
 * They are stored in tab-scoped `window.sessionStorage` (never `localStorage`)
 * and deleted immediately by Supabase after `exchangeCodeForSession`.
 */
const isEphemeralPkceVerifierKey = (key: string): boolean =>
  key.endsWith('-code-verifier') || key.includes('code-verifier');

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

const hasWebSessionStorage = (): boolean => {
  try {
    return (
      typeof window !== 'undefined' &&
      typeof window.sessionStorage !== 'undefined' &&
      typeof window.sessionStorage.getItem === 'function'
    );
  } catch {
    return false;
  }
};

export interface NativeSecureStoreLike {
  isAvailableAsync?: () => Promise<boolean>;
  getItemAsync?: (key: string) => Promise<string | null>;
  setItemAsync?: (key: string, value: string) => Promise<void>;
  deleteItemAsync?: (key: string) => Promise<void>;
}

const isNativeSecureStoreAvailable = async (nativeStore: NativeSecureStoreLike): Promise<boolean> => {
  try {
    if (typeof nativeStore.isAvailableAsync === 'function') {
      return await nativeStore.isAvailableAsync();
    }
    return typeof nativeStore.getItemAsync === 'function';
  } catch {
    return false;
  }
};

/**
 * Factory for the cross-platform secure storage adapter:
 * - Native (Android/iOS): Hardware Keystore via expo-secure-store with automatic chunking (>1800 bytes)
 *   so large Supabase/Google OAuth session payloads never fail Android's 2048-byte limit.
 * - Web: Sensitive tokens stay strictly in-memory (never written to localStorage to mitigate XSS theft).
 *   Only explicitly allowlisted non-sensitive UI preferences fall back to localStorage.
 */
export const createSecureStorageAdapter = (nativeStore: NativeSecureStoreLike) => ({
  async getItem(key: string): Promise<string | null> {
    if (await isNativeSecureStoreAvailable(nativeStore)) {
      try {
        const countStr = await nativeStore.getItemAsync?.(`${key}${CHUNK_COUNT_SUFFIX}`);
        if (countStr) {
          const count = Number(countStr);
          if (Number.isInteger(count) && count > 0) {
            const parts: string[] = [];
            for (let i = 0; i < count; i++) {
              const part = await nativeStore.getItemAsync?.(chunkKey(key, i));
              if (part === null || part === undefined) return null;
              parts.push(part);
            }
            return parts.join('');
          }
        }
        return (await nativeStore.getItemAsync?.(key)) ?? null;
      } catch {
        // Fall through to web storage strategy
      }
    }

    if (isEphemeralPkceVerifierKey(key) && hasWebSessionStorage()) {
      try {
        return window.sessionStorage.getItem(key) ?? webMemoryStore.get(key) ?? null;
      } catch {
        return webMemoryStore.get(key) ?? null;
      }
    }

    if (isNonSensitiveWebKey(key) && hasWebLocalStorage()) {
      try {
        return window.localStorage.getItem(key);
      } catch {
        return webMemoryStore.get(key) ?? null;
      }
    }
    return webMemoryStore.get(key) ?? null;
  },

  async setItem(key: string, value: string): Promise<void> {
    if (await isNativeSecureStoreAvailable(nativeStore)) {
      try {
        const prevCountStr = await nativeStore.getItemAsync?.(`${key}${CHUNK_COUNT_SUFFIX}`);
        const prevCount = prevCountStr ? Number(prevCountStr) : 0;

        if (value.length <= CHUNK_SIZE) {
          await nativeStore.setItemAsync?.(key, value);
          if (prevCount > 0) {
            await nativeStore.deleteItemAsync?.(`${key}${CHUNK_COUNT_SUFFIX}`);
            for (let i = 0; i < prevCount; i++) {
              await nativeStore.deleteItemAsync?.(chunkKey(key, i));
            }
          }
          return;
        }

        const totalChunks = Math.ceil(value.length / CHUNK_SIZE);
        for (let i = 0; i < totalChunks; i++) {
          const slice = value.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
          await nativeStore.setItemAsync?.(chunkKey(key, i), slice);
        }
        await nativeStore.setItemAsync?.(`${key}${CHUNK_COUNT_SUFFIX}`, String(totalChunks));
        await nativeStore.deleteItemAsync?.(key);

        for (let i = totalChunks; i < prevCount; i++) {
          await nativeStore.deleteItemAsync?.(chunkKey(key, i));
        }
        return;
      } catch {
        // Fall through to web storage strategy
      }
    }

    if (isEphemeralPkceVerifierKey(key) && hasWebSessionStorage()) {
      try {
        window.sessionStorage.setItem(key, value);
        webMemoryStore.set(key, value);
        return;
      } catch {
        // Fall through to memory store
      }
    }

    if (isNonSensitiveWebKey(key) && hasWebLocalStorage()) {
      try {
        window.localStorage.setItem(key, value);
        return;
      } catch {
        // Fall through to memory store
      }
    }

    // Security cleanup: ensure any legacy plaintext token in localStorage/sessionStorage is removed
    if (!isNonSensitiveWebKey(key) && hasWebLocalStorage()) {
      try {
        window.localStorage.removeItem(key);
      } catch {}
    }
    if (!isEphemeralPkceVerifierKey(key) && hasWebSessionStorage()) {
      try {
        window.sessionStorage.removeItem(key);
      } catch {}
    }
    webMemoryStore.set(key, value);
  },

  async removeItem(key: string): Promise<void> {
    if (await isNativeSecureStoreAvailable(nativeStore)) {
      try {
        const countStr = await nativeStore.getItemAsync?.(`${key}${CHUNK_COUNT_SUFFIX}`);
        const count = countStr ? Number(countStr) : 0;
        if (count > 0) {
          for (let i = 0; i < count; i++) {
            await nativeStore.deleteItemAsync?.(chunkKey(key, i));
          }
          await nativeStore.deleteItemAsync?.(`${key}${CHUNK_COUNT_SUFFIX}`);
        }
        await nativeStore.deleteItemAsync?.(key);
        return;
      } catch {
        // Fall through to web storage cleanup
      }
    }

    webMemoryStore.delete(key);
    if (hasWebSessionStorage()) {
      try {
        window.sessionStorage.removeItem(key);
      } catch {}
    }
    if (hasWebLocalStorage()) {
      try {
        window.localStorage.removeItem(key);
      } catch {}
    }
  },

  /**
   * Clears the in-memory Web token store (used on logout or test teardown).
   */
  clearWebMemoryStore(): void {
    webMemoryStore.clear();
  },
});

export const SecureStorageAdapter = createSecureStorageAdapter(SecureStore);
