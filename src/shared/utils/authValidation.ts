export interface ValidationResult {
  isValid: boolean;
  message: string;
}

const COMMON_PASSWORDS = new Set([
  '12345678',
  'password',
  'qwertyui',
  'myasisten',
  '11111111',
  'admin123',
  'rahasia1',
  'belajar1',
]);

export const DISPOSABLE_EMAIL_DOMAINS = new Set([
  '10minutemail.com',
  '10minutemail.net',
  'burnermail.io',
  'crazymailing.com',
  'dispostable.com',
  'dropmail.me',
  'fakemailgenerator.com',
  'generator.email',
  'getairmail.com',
  'guerrillamail.biz',
  'guerrillamail.com',
  'guerrillamail.de',
  'guerrillamail.net',
  'guerrillamail.org',
  'guerrillamailblock.com',
  'inboxkitten.com',
  'internxt.com',
  'mailcatch.com',
  'maildrop.cc',
  'mailinator.com',
  'mohmal.com',
  'mytrashmail.com',
  'nada.ltd',
  'sharklasers.com',
  'temp-mail.org',
  'tempmail.com',
  'tempmail.net',
  'tempmailaddress.com',
  'throwawaymail.com',
  'trashmail.com',
  'trashmail.net',
  'yopmail.com',
  'yopmail.net',
]);

/**
 * Checks if an email address belongs to a known temporary/disposable provider.
 */
export const isDisposableEmail = (email: string): boolean => {
  const parts = email.trim().toLowerCase().split('@');
  if (parts.length !== 2) return false;
  return DISPOSABLE_EMAIL_DOMAINS.has(parts[1]);
};

/**
 * Validates student name (2 to 60 characters).
 */
export const validateName = (name: string): ValidationResult => {
  const v = name.trim();
  if (v.length === 0) {
    return { isValid: false, message: 'Nama lengkap tidak boleh kosong.' };
  }
  if (v.length < 2) {
    return { isValid: false, message: 'Nama minimal 2 karakter.' };
  }
  if (v.length > 60) {
    return { isValid: false, message: 'Nama maksimal 60 karakter.' };
  }
  return { isValid: true, message: '' };
};

/**
 * Validates email format, RFC 5321 length (max 254 chars), and blocks disposable temp domains.
 */
export const validateEmail = (
  email: string,
  options?: { checkDisposable?: boolean }
): ValidationResult => {
  const v = email.trim();
  if (v.length === 0) {
    return { isValid: false, message: 'Email tidak boleh kosong.' };
  }
  if (v.length > 254) {
    return { isValid: false, message: 'Email maksimal 254 karakter.' };
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(v)) {
    return {
      isValid: false,
      message: 'Format email tidak valid (contoh: siswa@sekolah.com).',
    };
  }
  if (options?.checkDisposable !== false && isDisposableEmail(v)) {
    return {
      isValid: false,
      message: 'Email sementara (temp mail) tidak diizinkan. Gunakan email pribadi atau sekolah.',
    };
  }
  return { isValid: true, message: '' };
};

/**
 * Validates login password (non-empty only, preserves legacy credentials).
 * NOTE: Whitespace is preserved (no trim).
 */
export const validateLoginPassword = (password: string): ValidationResult => {
  if (password.length === 0) {
    return { isValid: false, message: 'Kata sandi tidak boleh kosong.' };
  }
  return { isValid: true, message: '' };
};

/**
 * Validates registration password (min 8, max 128 chars, rejects common passwords).
 * NOTE: Whitespace is preserved (no trim).
 */
export const validateRegisterPassword = (password: string): ValidationResult => {
  if (password.length === 0) {
    return { isValid: false, message: 'Kata sandi tidak boleh kosong.' };
  }
  if (password.length < 8) {
    return { isValid: false, message: 'Kata sandi minimal 8 karakter.' };
  }
  if (password.length > 128) {
    return { isValid: false, message: 'Kata sandi maksimal 128 karakter.' };
  }
  if (COMMON_PASSWORDS.has(password.toLowerCase())) {
    return {
      isValid: false,
      message: 'Kata sandi terlalu mudah ditebak. Gunakan kombinasi huruf dan angka.',
    };
  }
  return { isValid: true, message: '' };
};

/**
 * Validates confirm password against original password.
 */
export const validateConfirmPassword = (
  password: string,
  confirm: string
): ValidationResult => {
  if (confirm.length === 0) {
    return { isValid: false, message: 'Konfirmasi kata sandi tidak boleh kosong.' };
  }
  if (confirm !== password) {
    return { isValid: false, message: 'Konfirmasi kata sandi tidak cocok.' };
  }
  return { isValid: true, message: '' };
};

