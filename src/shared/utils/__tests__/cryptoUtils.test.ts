import { describe, it, expect, mock } from 'bun:test';
import * as nodeCrypto from 'node:crypto';

mock.module('expo-crypto', () => ({
  CryptoDigestAlgorithm: {
    SHA256: 'SHA-256',
  },
  getRandomValues: <T extends ArrayBufferView | null>(array: T): T => {
    if (!array) return array;
    const buffer = Buffer.from(array.buffer, array.byteOffset, array.byteLength);
    nodeCrypto.randomFillSync(buffer);
    return array;
  },
  digestStringAsync: async (_algorithm: string, data: string): Promise<string> => {
    return nodeCrypto.createHash('sha256').update(data).digest('hex');
  },
}));

// Import after mock
const {
  PBKDF2_PREFIX,
  generateSalt,
  generateSessionToken,
  hashPasswordWithSalt,
  verifyPasswordWithSalt,
  isLegacyPasswordHash,
  hashString,
  timingSafeEqual,
} = await import('../cryptoUtils');

describe('cryptoUtils', () => {
  it('generates a 32-character hex salt by default', () => {
    const salt1 = generateSalt();
    const salt2 = generateSalt();
    expect(salt1.length).toBe(32);
    expect(salt2.length).toBe(32);
    expect(salt1).not.toBe(salt2);
  });

  it('generates a 64-character session token by default', () => {
    const token1 = generateSessionToken();
    const token2 = generateSessionToken();
    expect(token1.length).toBe(64);
    expect(token2.length).toBe(64);
    expect(token1).not.toBe(token2);
  });

  it('hashes password with PBKDF2-HMAC-SHA256 deterministically and verifies cleanly', async () => {
    const salt = 'a1b2c3d4e5f60718293a4b5c6d7e8f90';
    const pass = 'Siswa1234!';
    const hash1 = await hashPasswordWithSalt(pass, salt, 10_000);
    const hash2 = await hashPasswordWithSalt(pass, salt, 10_000);
    expect(hash1).toBe(hash2);
    expect(hash1.startsWith(`${PBKDF2_PREFIX}10000$`)).toBe(true);
    expect(isLegacyPasswordHash(hash1)).toBe(false);

    expect(await verifyPasswordWithSalt(pass, salt, hash1)).toBe(true);
    expect(await verifyPasswordWithSalt('WrongPass!', salt, hash1)).toBe(false);
  });

  it('supports backward-compatible verification of legacy SHA-256 hashes and flags them for upgrade', async () => {
    const salt = 'legacy_salt_1234567890abcdef1234';
    const pass = 'LegacyPass99!';
    const legacyHash = await hashString(salt + pass);

    expect(isLegacyPasswordHash(legacyHash)).toBe(true);
    expect(await verifyPasswordWithSalt(pass, salt, legacyHash)).toBe(true);
    expect(await verifyPasswordWithSalt('OtherPass99!', salt, legacyHash)).toBe(false);
  });

  it('produces different hashes for different salts with same password', async () => {
    const saltA = generateSalt();
    const saltB = generateSalt();
    const pass = 'Siswa1234!';
    const hashA = await hashPasswordWithSalt(pass, saltA, 10_000);
    const hashB = await hashPasswordWithSalt(pass, saltB, 10_000);
    expect(hashA).not.toBe(hashB);
  });

  it('preserves leading and trailing whitespace in password (no trim)', async () => {
    const salt = generateSalt();
    const hashWithSpace = await hashPasswordWithSalt(' rahasia 123 ', salt, 10_000);
    const hashTrimmed = await hashPasswordWithSalt('rahasia 123', salt, 10_000);
    expect(hashWithSpace).not.toBe(hashTrimmed);
  });

  it('hashes raw string correctly', async () => {
    const raw = 'my-session-token-123';
    const hash1 = await hashString(raw);
    const hash2 = await hashString(raw);
    expect(hash1).toBe(hash2);
    expect(hash1.length).toBe(64);
  });

  it('timingSafeEqual correctly compares identical and non-identical strings', () => {
    const strA = 'abcdef1234567890';
    const strB = 'abcdef1234567890';
    const strC = 'abcdef1234567891';
    const strD = 'abcdef';

    expect(timingSafeEqual(strA, strB)).toBe(true);
    expect(timingSafeEqual(strA, strC)).toBe(false);
    expect(timingSafeEqual(strA, strD)).toBe(false);
  });
});
