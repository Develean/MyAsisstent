import * as Crypto from 'expo-crypto';

export const PBKDF2_PREFIX = 'pbkdf2$sha256$';
export const DEFAULT_PBKDF2_ITERATIONS = 100_000;
const FALLBACK_PBKDF2_ITERATIONS = 25_000;
const MIN_PBKDF2_ITERATIONS = 10_000;
const MAX_PBKDF2_ITERATIONS = 1_000_000;

const utf8ToBytes = (text: string): Uint8Array<ArrayBuffer> => {
  if (typeof TextEncoder !== 'undefined') {
    const encoded = new TextEncoder().encode(text);
    const copy = new Uint8Array(new ArrayBuffer(encoded.length));
    copy.set(encoded);
    return copy;
  }
  const out: number[] = [];
  for (let i = 0; i < text.length; i++) {
    let charCode = text.charCodeAt(i);
    if (charCode < 0x80) out.push(charCode);
    else if (charCode < 0x800) {
      out.push(0xc0 | (charCode >> 6), 0x80 | (charCode & 0x3f));
    } else if (charCode < 0xd800 || charCode >= 0xe000) {
      out.push(
        0xe0 | (charCode >> 12),
        0x80 | ((charCode >> 6) & 0x3f),
        0x80 | (charCode & 0x3f)
      );
    } else {
      i++;
      charCode = 0x10000 + (((charCode & 0x3ff) << 10) | (text.charCodeAt(i) & 0x3ff));
      out.push(
        0xf0 | (charCode >> 18),
        0x80 | ((charCode >> 12) & 0x3f),
        0x80 | ((charCode >> 6) & 0x3f),
        0x80 | (charCode & 0x3f)
      );
    }
  }
  const buf = new Uint8Array(new ArrayBuffer(out.length));
  buf.set(out);
  return buf;
};

const bytesToHex = (bytes: Uint8Array): string =>
  Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

const SHA256_K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

/**
 * Pure-JS SHA-256 (RFC 6234) over raw bytes, used for HMAC-SHA256 / PBKDF2
 * when WebCrypto SubtleCrypto is unavailable.
 */
const sha256Bytes = (input: Uint8Array): Uint8Array => {
  const paddedLen = Math.ceil((input.length + 9) / 64) * 64;
  const msg = new Uint8Array(paddedLen);
  msg.set(input);
  msg[input.length] = 0x80;

  const bitLen = input.length * 8;
  const hiBits = Math.floor(bitLen / 0x100000000);
  const loBits = bitLen >>> 0;
  msg[paddedLen - 8] = (hiBits >>> 24) & 0xff;
  msg[paddedLen - 7] = (hiBits >>> 16) & 0xff;
  msg[paddedLen - 6] = (hiBits >>> 8) & 0xff;
  msg[paddedLen - 5] = hiBits & 0xff;
  msg[paddedLen - 4] = (loBits >>> 24) & 0xff;
  msg[paddedLen - 3] = (loBits >>> 16) & 0xff;
  msg[paddedLen - 2] = (loBits >>> 8) & 0xff;
  msg[paddedLen - 1] = loBits & 0xff;

  const H = new Int32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const w = new Int32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] =
        (msg[offset + i * 4] << 24) |
        (msg[offset + i * 4 + 1] << 16) |
        (msg[offset + i * 4 + 2] << 8) |
        msg[offset + i * 4 + 3];
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
    }

    let a = H[0], b = H[1], c = H[2], d = H[3];
    let e = H[4], f = H[5], g = H[6], h = H[7];

    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) | 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) | 0;
      h = g;
      g = f;
      f = e;
      e = (d + temp1) | 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) | 0;
    }

    H[0] = (H[0] + a) | 0;
    H[1] = (H[1] + b) | 0;
    H[2] = (H[2] + c) | 0;
    H[3] = (H[3] + d) | 0;
    H[4] = (H[4] + e) | 0;
    H[5] = (H[5] + f) | 0;
    H[6] = (H[6] + g) | 0;
    H[7] = (H[7] + h) | 0;
  }

  const out = new Uint8Array(32);
  for (let i = 0; i < 8; i++) {
    out[i * 4] = (H[i] >>> 24) & 0xff;
    out[i * 4 + 1] = (H[i] >>> 16) & 0xff;
    out[i * 4 + 2] = (H[i] >>> 8) & 0xff;
    out[i * 4 + 3] = H[i] & 0xff;
  }
  return out;
};

const sha256Fallback = (text: string): string => bytesToHex(sha256Bytes(utf8ToBytes(text)));

const hmacSha256 = (keyBytes: Uint8Array, message: Uint8Array): Uint8Array => {
  const blockSize = 64;
  const keyBlock = new Uint8Array(blockSize);
  if (keyBytes.length > blockSize) {
    keyBlock.set(sha256Bytes(keyBytes));
  } else {
    keyBlock.set(keyBytes);
  }

  const innerPad = new Uint8Array(blockSize + message.length);
  const outerPad = new Uint8Array(blockSize + 32);
  for (let i = 0; i < blockSize; i++) {
    innerPad[i] = keyBlock[i] ^ 0x36;
    outerPad[i] = keyBlock[i] ^ 0x5c;
  }
  innerPad.set(message, blockSize);
  const innerHash = sha256Bytes(innerPad);
  outerPad.set(innerHash, blockSize);
  return sha256Bytes(outerPad);
};

/**
 * Pure-JS PBKDF2-HMAC-SHA256 (RFC 2898) deriving a 32-byte (256-bit) key.
 */
const pbkdf2Sha256PureJs = (
  passwordBytes: Uint8Array,
  saltBytes: Uint8Array,
  iterations: number
): Uint8Array => {
  const blockInput = new Uint8Array(saltBytes.length + 4);
  blockInput.set(saltBytes);
  blockInput[saltBytes.length] = 0;
  blockInput[saltBytes.length + 1] = 0;
  blockInput[saltBytes.length + 2] = 0;
  blockInput[saltBytes.length + 3] = 1; // Block index 1 (32 bytes = 256 bits)

  let u = hmacSha256(passwordBytes, blockInput);
  const derived = new Uint8Array(32);
  derived.set(u);

  for (let i = 1; i < iterations; i++) {
    u = hmacSha256(passwordBytes, u);
    for (let j = 0; j < 32; j++) {
      derived[j] ^= u[j];
    }
  }
  return derived;
};

const derivePbkdf2Hex = async (
  password: string,
  salt: string,
  iterations: number
): Promise<string> => {
  const passBytes = utf8ToBytes(password);
  const saltBytes = utf8ToBytes(salt);

  const subtle = typeof globalThis !== 'undefined' ? globalThis.crypto?.subtle : undefined;
  if (subtle && typeof subtle.importKey === 'function' && typeof subtle.deriveBits === 'function') {
    try {
      const keyMaterial = await subtle.importKey('raw', passBytes, { name: 'PBKDF2' }, false, [
        'deriveBits',
      ]);
      const bits = await subtle.deriveBits(
        {
          name: 'PBKDF2',
          salt: saltBytes,
          iterations,
          hash: 'SHA-256',
        },
        keyMaterial,
        256
      );
      return bytesToHex(new Uint8Array(bits));
    } catch {
      // Fall through to pure-JS PBKDF2-HMAC-SHA256
    }
  }

  return bytesToHex(pbkdf2Sha256PureJs(passBytes, saltBytes, iterations));
};

/**
 * Fills a byte buffer strictly from a CSPRNG.
 * Fails closed instead of falling back to insecure Math.random().
 */
const fillRandomBytes = (bytes: Uint8Array<ArrayBuffer>): void => {
  try {
    if (typeof Crypto.getRandomValues === 'function') {
      Crypto.getRandomValues(bytes);
      return;
    }
  } catch {
    // Try WebCrypto CSPRNG next
  }

  try {
    if (typeof globalThis !== 'undefined' && typeof globalThis.crypto?.getRandomValues === 'function') {
      globalThis.crypto.getRandomValues(bytes);
      return;
    }
  } catch {
    // Fall through to fail-closed error
  }

  throw new Error(
    'Cryptographically secure random number generator (CSPRNG) is unavailable in this environment.'
  );
};

/**
 * Generates a cryptographically secure pseudo-random salt.
 * @param byteLength Number of random bytes (default: 16 -> 32 hex chars)
 */
export const generateSalt = (byteLength = 16): string => {
  const bytes = new Uint8Array(new ArrayBuffer(byteLength));
  fillRandomBytes(bytes);
  return bytesToHex(bytes);
};

/**
 * Generates a high-entropy session token using CSPRNG.
 * @param byteLength Number of random bytes (default: 32 -> 64 hex chars)
 */
export const generateSessionToken = (byteLength = 32): string => {
  const bytes = new Uint8Array(new ArrayBuffer(byteLength));
  fillRandomBytes(bytes);
  return bytesToHex(bytes);
};

/**
 * Hashes a password with salt using PBKDF2-HMAC-SHA256 (key-stretched, brute-force resistant).
 * Output format: `pbkdf2$sha256$<iterations>$<64-char-hex>`
 * NOTE: Whitespace is preserved intentionally (do not trim password).
 */
export const hashPasswordWithSalt = async (
  password: string,
  salt: string,
  iterations?: number
): Promise<string> => {
  const hasNativeSubtle =
    typeof globalThis !== 'undefined' && typeof globalThis.crypto?.subtle?.deriveBits === 'function';
  const targetIterations =
    iterations ?? (hasNativeSubtle ? DEFAULT_PBKDF2_ITERATIONS : FALLBACK_PBKDF2_ITERATIONS);
  const safeIterations = Math.min(
    MAX_PBKDF2_ITERATIONS,
    Math.max(MIN_PBKDF2_ITERATIONS, Math.floor(targetIterations))
  );
  const derivedHex = await derivePbkdf2Hex(password, salt, safeIterations);
  return `${PBKDF2_PREFIX}${safeIterations}$${derivedHex}`;
};

/**
 * Checks whether a stored password hash uses the legacy single-pass SHA-256 format.
 */
export const isLegacyPasswordHash = (storedHash: string): boolean => {
  return !storedHash.startsWith(PBKDF2_PREFIX);
};

/**
 * Verifies a password against a stored hash (supports both PBKDF2-HMAC-SHA256 and legacy SHA-256).
 * Uses constant-time comparison to prevent timing attacks.
 */
export const verifyPasswordWithSalt = async (
  password: string,
  salt: string,
  storedHash: string
): Promise<boolean> => {
  if (!storedHash || !salt) return false;

  if (storedHash.startsWith(PBKDF2_PREFIX)) {
    const rest = storedHash.slice(PBKDF2_PREFIX.length);
    const sepIdx = rest.indexOf('$');
    if (sepIdx <= 0) return false;

    const iterStr = rest.slice(0, sepIdx);
    const expectedHex = rest.slice(sepIdx + 1);
    const parsedIterations = Number(iterStr);
    if (
      !Number.isInteger(parsedIterations) ||
      parsedIterations < MIN_PBKDF2_ITERATIONS ||
      parsedIterations > MAX_PBKDF2_ITERATIONS ||
      expectedHex.length !== 64
    ) {
      return false;
    }

    const derivedHex = await derivePbkdf2Hex(password, salt, parsedIterations);
    return timingSafeEqual(derivedHex, expectedHex);
  }

  // Backward-compatible legacy SHA-256 verification (upgraded on login by repository)
  const legacyHash = await hashString(salt + password);
  return timingSafeEqual(legacyHash, storedHash);
};

/**
 * Computes a direct SHA-256 hash of a string (used for high-entropy session tokens).
 */
export const hashString = async (raw: string): Promise<string> => {
  try {
    return await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, raw);
  } catch {
    return sha256Fallback(raw);
  }
};

/**
 * Constant-time string comparison to prevent timing attacks.
 */
export const timingSafeEqual = (a: string, b: string): boolean => {
  if (a.length !== b.length) {
    return false;
  }
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
};
