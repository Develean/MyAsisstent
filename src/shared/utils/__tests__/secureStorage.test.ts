import { describe, it, expect, beforeEach } from 'bun:test';
import { createSecureStorageAdapter } from '../secureStorage';

describe('SecureStorageAdapter (Chunked & Cross-Platform)', () => {
  const storeMap = new Map<string, string>();
  const nativeAdapter = createSecureStorageAdapter({
    isAvailableAsync: async () => true,
    setItemAsync: async (key: string, value: string) => {
      if (value.length > 2048) {
        throw new Error('Value exceeds Android SecureStore 2048-byte limit');
      }
      storeMap.set(key, value);
    },
    getItemAsync: async (key: string) => storeMap.get(key) ?? null,
    deleteItemAsync: async (key: string) => {
      storeMap.delete(key);
    },
  });

  const webAdapter = createSecureStorageAdapter({
    isAvailableAsync: async () => false,
  });

  beforeEach(() => {
    storeMap.clear();
    webAdapter.clearWebMemoryStore();
  });

  it('stores and retrieves small values directly without chunking on native', async () => {
    await nativeAdapter.setItem('short_key', 'hello_token');
    expect(storeMap.get('short_key')).toBe('hello_token');
    expect(await nativeAdapter.getItem('short_key')).toBe('hello_token');
  });

  it('automatically chunks payloads larger than 1800 bytes so Android 2048-byte limit never fails', async () => {
    const bigSessionJson = JSON.stringify({
      access_token: 'A'.repeat(1600),
      provider_token: 'B'.repeat(1500),
      provider_refresh_token: 'C'.repeat(900),
    });
    expect(bigSessionJson.length).toBeGreaterThan(4000);

    await nativeAdapter.setItem('sb_session', bigSessionJson);
    expect(storeMap.get('sb_session__chunks')).toBe('3');
    expect(storeMap.has('sb_session')).toBe(false);

    const restored = await nativeAdapter.getItem('sb_session');
    expect(restored).toBe(bigSessionJson);

    await nativeAdapter.removeItem('sb_session');
    expect(storeMap.size).toBe(0);
    expect(await nativeAdapter.getItem('sb_session')).toBeNull();
  });

  it('cleans up old chunk keys when overwriting a large value with a short one', async () => {
    await nativeAdapter.setItem('k', 'X'.repeat(3800));
    expect(storeMap.get('k__chunks')).toBe('3');

    await nativeAdapter.setItem('k', 'short');
    expect(storeMap.has('k__chunks')).toBe(false);
    expect(storeMap.has('k__chunk_0')).toBe(false);
    expect(await nativeAdapter.getItem('k')).toBe('short');
  });

  it('keeps sensitive auth tokens memory-only on Web, stores PKCE code verifier in sessionStorage across redirect, and allows non-sensitive prefs in localStorage', async () => {
    const localStorageMap = new Map<string, string>();
    const sessionStorageMap = new Map<string, string>();
    const prevWindow = (globalThis as any).window;
    (globalThis as any).window = {
      localStorage: {
        getItem: (k: string) => localStorageMap.get(k) ?? null,
        setItem: (k: string, v: string) => localStorageMap.set(k, v),
        removeItem: (k: string) => localStorageMap.delete(k),
      },
      sessionStorage: {
        getItem: (k: string) => sessionStorageMap.get(k) ?? null,
        setItem: (k: string, v: string) => sessionStorageMap.set(k, v),
        removeItem: (k: string) => sessionStorageMap.delete(k),
      },
    };

    try {
      await webAdapter.setItem('auth_session_token', 'super-secret-token-xyz');
      expect(localStorageMap.has('auth_session_token')).toBe(false);
      expect(sessionStorageMap.has('auth_session_token')).toBe(false);
      expect(await webAdapter.getItem('auth_session_token')).toBe('super-secret-token-xyz');

      // PKCE verifier must survive same-tab OAuth redirect (memory wiped) via sessionStorage, never localStorage
      await webAdapter.setItem('sb-proj-auth-token-code-verifier', 'pkce-verifier-123');
      expect(localStorageMap.has('sb-proj-auth-token-code-verifier')).toBe(false);
      expect(sessionStorageMap.get('sb-proj-auth-token-code-verifier')).toBe('pkce-verifier-123');
      webAdapter.clearWebMemoryStore();
      expect(await webAdapter.getItem('sb-proj-auth-token-code-verifier')).toBe('pkce-verifier-123');
      await webAdapter.removeItem('sb-proj-auth-token-code-verifier');
      expect(sessionStorageMap.has('sb-proj-auth-token-code-verifier')).toBe(false);

      await webAdapter.setItem('myasisten_app_settings_v1', '{"darkMode":true}');
      expect(localStorageMap.get('myasisten_app_settings_v1')).toBe('{"darkMode":true}');

      await webAdapter.removeItem('auth_session_token');
      expect(await webAdapter.getItem('auth_session_token')).toBeNull();
    } finally {
      (globalThis as any).window = prevWindow;
    }
  });
});
