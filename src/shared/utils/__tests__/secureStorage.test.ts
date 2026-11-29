import { describe, it, expect, beforeEach, mock } from 'bun:test';

const storeMap = new Map<string, string>();
mock.module('expo-secure-store', () => ({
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
}));

const { SecureStorageAdapter } = await import('../secureStorage');

describe('SecureStorageAdapter (Chunked & Cross-Platform)', () => {
  beforeEach(() => {
    storeMap.clear();
  });

  it('stores and retrieves small values directly without chunking', async () => {
    await SecureStorageAdapter.setItem('short_key', 'hello_token');
    expect(storeMap.get('short_key')).toBe('hello_token');
    expect(await SecureStorageAdapter.getItem('short_key')).toBe('hello_token');
  });

  it('automatically chunks payloads larger than 1800 bytes so Android 2048-byte limit never fails', async () => {
    const bigSessionJson = JSON.stringify({
      access_token: 'A'.repeat(1600),
      provider_token: 'B'.repeat(1500),
      provider_refresh_token: 'C'.repeat(900),
    });
    expect(bigSessionJson.length).toBeGreaterThan(4000);

    await SecureStorageAdapter.setItem('sb_session', bigSessionJson);
    expect(storeMap.get('sb_session__chunks')).toBe('3');
    expect(storeMap.has('sb_session')).toBe(false);

    const restored = await SecureStorageAdapter.getItem('sb_session');
    expect(restored).toBe(bigSessionJson);

    await SecureStorageAdapter.removeItem('sb_session');
    expect(storeMap.size).toBe(0);
    expect(await SecureStorageAdapter.getItem('sb_session')).toBeNull();
  });

  it('cleans up old chunk keys when overwriting a large value with a short one', async () => {
    await SecureStorageAdapter.setItem('k', 'X'.repeat(3800));
    expect(storeMap.get('k__chunks')).toBe('3');

    await SecureStorageAdapter.setItem('k', 'short');
    expect(storeMap.has('k__chunks')).toBe(false);
    expect(storeMap.has('k__chunk_0')).toBe(false);
    expect(await SecureStorageAdapter.getItem('k')).toBe('short');
  });
});

