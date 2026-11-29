import { describe, expect, it } from 'bun:test';
import {
  validateName,
  validateEmail,
  validateLoginPassword,
  validateRegisterPassword,
  validateConfirmPassword,
} from '../authValidation';

describe('authValidation', () => {
  describe('validateName', () => {
    it('rejects empty or whitespace-only name', () => {
      expect(validateName('').isValid).toBe(false);
      expect(validateName('   ').isValid).toBe(false);
      expect(validateName('   ').message).toBe('Nama lengkap tidak boleh kosong.');
    });

    it('rejects names shorter than 2 characters', () => {
      expect(validateName('A').isValid).toBe(false);
      expect(validateName('A').message).toBe('Nama minimal 2 karakter.');
    });

    it('rejects names longer than 60 characters', () => {
      const longName = 'A'.repeat(61);
      expect(validateName(longName).isValid).toBe(false);
      expect(validateName(longName).message).toBe('Nama maksimal 60 karakter.');
    });

    it('accepts valid student names', () => {
      expect(validateName('Budi Santoso').isValid).toBe(true);
      expect(validateName('  Siti Rahma  ').isValid).toBe(true);
    });
  });

  describe('validateEmail', () => {
    it('rejects empty email', () => {
      expect(validateEmail('').isValid).toBe(false);
      expect(validateEmail('   ').isValid).toBe(false);
      expect(validateEmail('').message).toBe('Email tidak boleh kosong.');
    });

    it('rejects invalid email formats', () => {
      expect(validateEmail('siswa').isValid).toBe(false);
      expect(validateEmail('siswa@').isValid).toBe(false);
      expect(validateEmail('siswa@sekolah').isValid).toBe(false);
      expect(validateEmail('siswa@sekolah.').isValid).toBe(false);
    });

    it('rejects emails exceeding 254 characters (RFC 5321)', () => {
      const longEmail = 'a'.repeat(245) + '@sekolah.com';
      expect(validateEmail(longEmail).isValid).toBe(false);
      expect(validateEmail(longEmail).message).toBe('Email maksimal 254 karakter.');
    });

    it('rejects temporary / disposable email domains during registration', () => {
      const tempEmails = [
        'budi@tempmail.com',
        'siswa@10minutemail.com',
        'tester@mailinator.com',
        'student@yopmail.com',
        'anak@guerrillamail.com',
        'fake@trashmail.com',
      ];
      for (const temp of tempEmails) {
        const res = validateEmail(temp);
        expect(res.isValid).toBe(false);
        expect(res.message).toBe(
          'Email sementara (temp mail) tidak diizinkan. Gunakan email pribadi atau sekolah.'
        );
      }
    });

    it('allows disposable emails when checkDisposable is false (e.g. login)', () => {
      expect(validateEmail('budi@tempmail.com', { checkDisposable: false }).isValid).toBe(true);
    });

    it('accepts valid student emails with auto-trim', () => {
      expect(validateEmail('siswa@sekolah.sch.id').isValid).toBe(true);
      expect(validateEmail('  budi.santoso@gmail.com  ').isValid).toBe(true);
      expect(validateEmail('siswa@sman1-jakarta.sch.id').isValid).toBe(true);
    });
  });

  describe('validateLoginPassword', () => {
    it('rejects empty password', () => {
      expect(validateLoginPassword('').isValid).toBe(false);
      expect(validateLoginPassword('').message).toBe('Kata sandi tidak boleh kosong.');
    });

    it('accepts any non-empty password (including short or with spaces)', () => {
      expect(validateLoginPassword('12345').isValid).toBe(true);
      expect(validateLoginPassword('  secret  ').isValid).toBe(true);
    });
  });

  describe('validateRegisterPassword', () => {
    it('rejects empty password', () => {
      expect(validateRegisterPassword('').isValid).toBe(false);
      expect(validateRegisterPassword('').message).toBe('Kata sandi tidak boleh kosong.');
    });

    it('rejects password shorter than 8 characters', () => {
      expect(validateRegisterPassword('pass12').isValid).toBe(false);
      expect(validateRegisterPassword('pass12').message).toBe('Kata sandi minimal 8 karakter.');
    });

    it('rejects password longer than 128 characters', () => {
      const longPass = 'p'.repeat(129);
      expect(validateRegisterPassword(longPass).isValid).toBe(false);
      expect(validateRegisterPassword(longPass).message).toBe('Kata sandi maksimal 128 karakter.');
    });

    it('rejects common/trivial passwords', () => {
      expect(validateRegisterPassword('12345678').isValid).toBe(false);
      expect(validateRegisterPassword('password').isValid).toBe(false);
      expect(validateRegisterPassword('PASSWORD').isValid).toBe(false);
      expect(validateRegisterPassword('myasisten').isValid).toBe(false);
      expect(validateRegisterPassword('admin123').isValid).toBe(false);
      expect(validateRegisterPassword('rahasia1').isValid).toBe(false);
    });

    it('accepts valid passwords', () => {
      expect(validateRegisterPassword('Rahasia#2026').isValid).toBe(true);
      expect(validateRegisterPassword('BelajarKuat123!').isValid).toBe(true);
    });
  });

  describe('validateConfirmPassword', () => {
    it('rejects empty confirm password', () => {
      expect(validateConfirmPassword('Rahasia#2026', '').isValid).toBe(false);
      expect(validateConfirmPassword('Rahasia#2026', '').message).toBe(
        'Konfirmasi kata sandi tidak boleh kosong.'
      );
    });

    it('rejects mismatching confirm password', () => {
      expect(validateConfirmPassword('Rahasia#2026', 'Rahasia#2027').isValid).toBe(false);
      expect(validateConfirmPassword('Rahasia#2026', 'Rahasia#2027').message).toBe(
        'Konfirmasi kata sandi tidak cocok.'
      );
    });

    it('accepts exact matching confirm password', () => {
      expect(validateConfirmPassword('Rahasia#2026', 'Rahasia#2026').isValid).toBe(true);
    });
  });
});

