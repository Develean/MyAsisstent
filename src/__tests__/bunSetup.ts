import { mock } from 'bun:test';
import * as nodeCrypto from 'crypto';

// Pre-mock React Native & Expo native modules before any test file loads so Bun
// never tries to parse Flow syntax in node_modules/react-native/index.js regardless
// of test file execution order (especially across OS/filesystem differences in CI).
const defaultSecureStore = new Map<string, string>();

mock.module('react-native', () => ({
  Platform: {
    OS: 'ios',
    select: <T>(specifics: { ios?: T; android?: T; web?: T; default?: T }) =>
      specifics.ios ?? specifics.default,
  },
}));

mock.module('expo-secure-store', () => ({
  isAvailableAsync: async () => true,
  setItemAsync: async (key: string, value: string) => {
    defaultSecureStore.set(key, value);
  },
  getItemAsync: async (key: string) => defaultSecureStore.get(key) ?? null,
  deleteItemAsync: async (key: string) => {
    defaultSecureStore.delete(key);
  },
  setItem: (key: string, value: string) => {
    defaultSecureStore.set(key, value);
  },
  getItem: (key: string) => defaultSecureStore.get(key) ?? null,
}));

mock.module('expo-crypto', () => ({
  CryptoDigestAlgorithm: {
    SHA256: 'SHA-256',
    SHA512: 'SHA-512',
  },
  getRandomBytes: (byteCount: number) => new Uint8Array(nodeCrypto.randomBytes(byteCount)),
  getRandomBytesAsync: async (byteCount: number) => new Uint8Array(nodeCrypto.randomBytes(byteCount)),
  digestStringAsync: async (algorithm: string, data: string) => {
    const algo = String(algorithm || 'sha256').toLowerCase().replace('-', '');
    return nodeCrypto.createHash(algo).update(data).digest('hex');
  },
}));
