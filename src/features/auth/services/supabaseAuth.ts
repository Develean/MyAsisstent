import { createClient } from '@supabase/supabase-js';
import { SecureStorageAdapter } from '../../../shared/utils/secureStorage';

const rawUrl =
  process.env.EXPO_PUBLIC_SUPABASE_URL ||
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  '';
const rawAnonKey =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  '';

// Automatically sanitize URL in case user copied the REST endpoint or included trailing slashes
export const SUPABASE_URL = rawUrl
  .trim()
  .replace(/\/rest\/v1\/?$/, '')
  .replace(/\/+$/, '');

export const SUPABASE_ANON_KEY = rawAnonKey.trim();

export const computeIsSupabaseConfigured = (url: string, anonKey: string): boolean =>
  Boolean(
    url &&
      anonKey &&
      url.startsWith('https://') &&
      !url.includes('your-project-ref') &&
      anonKey !== 'your-anon-key-here' &&
      anonKey.length > 20
  );

export const isSupabaseConfigured = computeIsSupabaseConfigured(SUPABASE_URL, SUPABASE_ANON_KEY);

export const supabase = createClient(
  SUPABASE_URL || 'https://placeholder.supabase.co',
  SUPABASE_ANON_KEY || 'placeholder-anon-key',
  {
    auth: {
      storage: SecureStorageAdapter,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
      flowType: 'pkce',
    },
  }
);

export interface CloudAuthResult {
  ok: boolean;
  needsEmailVerification?: boolean;
  canFallbackLocal?: boolean;
  error?: string;
  user?: {
    id: string;
    email: string;
    name: string;
  };
}

const classifySupabaseSignupError = (rawMessage: string): { message: string; canFallbackLocal: boolean } => {
  const lower = String(rawMessage || '').toLowerCase();
  if (lower.includes('already registered') || lower.includes('user already exists')) {
    return {
      message: 'Email ini sudah terdaftar. Silakan masuk di tab Masuk.',
      canFallbackLocal: false,
    };
  }
  if (lower.includes('password') && (lower.includes('short') || lower.includes('weak') || lower.includes('at least'))) {
    return {
      message: 'Kata sandi terlalu lemah. Gunakan minimal 8 karakter kombinasi huruf dan angka.',
      canFallbackLocal: false,
    };
  }
  if (lower.includes('invalid email') || lower.includes('unable to validate email')) {
    return {
      message: 'Format alamat email tidak diterima server. Periksa kembali emailmu.',
      canFallbackLocal: false,
    };
  }
  // Infrastructure / rate-limit / SMTP / network errors -> safe to fall back to local PBKDF2 registration
  if (
    lower.includes('rate limit') ||
    lower.includes('over_email_send_rate_limit') ||
    lower.includes('confirmation email') ||
    lower.includes('error sending') ||
    lower.includes('smtp') ||
    lower.includes('network') ||
    lower.includes('failed to fetch') ||
    lower.includes('fetch') ||
    lower.includes('timeout') ||
    lower.includes('503') ||
    lower.includes('502') ||
    lower.includes('504') ||
    lower.includes('500')
  ) {
    return {
      message: rawMessage,
      canFallbackLocal: true,
    };
  }
  return {
    message: rawMessage || 'Gagal mendaftarkan akun di server cloud.',
    canFallbackLocal: false,
  };
};

export class SupabaseAuthService {
  /**
   * Registers a user in Supabase. Sends a 6-digit confirmation OTP to email.
   */
  static async signUp(
    name: string,
    email: string,
    pass: string
  ): Promise<CloudAuthResult> {
    if (!isSupabaseConfigured) {
      return {
        ok: false,
        error: 'Supabase belum dikonfigurasi. Silakan isi EXPO_PUBLIC_SUPABASE_URL dan KEY di file .env.',
      };
    }

    try {
      const cleanEmail = email.trim().toLowerCase();
      const cleanName = name.trim();

      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password: pass,
        options: {
          data: {
            name: cleanName,
          },
        },
      });

      if (error) {
        const classified = classifySupabaseSignupError(error.message);
        return {
          ok: false,
          error: classified.message,
          canFallbackLocal: classified.canFallbackLocal,
        };
      }

      // Supabase anti-enumeration: existing confirmed email returns user with empty identities[] and sends NO OTP
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        return {
          ok: false,
          error: 'Email ini sudah terdaftar. Silakan masuk menggunakan tab Masuk.',
          canFallbackLocal: false,
        };
      }

      // If user session is returned immediately (confirmation disabled in Supabase dashboard)
      if (data.session) {
        return {
          ok: true,
          needsEmailVerification: false,
          user: {
            id: data.user?.id || '',
            email: cleanEmail,
            name: cleanName,
          },
        };
      }

      // If user requires email verification OTP (default behavior)
      return {
        ok: true,
        needsEmailVerification: true,
        user: {
          id: data.user?.id || '',
          email: cleanEmail,
          name: cleanName,
        },
      };
    } catch (err: any) {
      return {
        ok: false,
        canFallbackLocal: true,
        error: err?.message || 'Gagal menghubungi server autentikasi cloud.',
      };
    }
  }

  /**
   * Verifies the 6-digit OTP token received in user email.
   */
  static async verifyEmailOtp(
    email: string,
    otpCode: string
  ): Promise<CloudAuthResult> {
    if (!isSupabaseConfigured) {
      return {
        ok: false,
        error: 'Supabase belum dikonfigurasi.',
      };
    }

    try {
      const cleanEmail = email.trim().toLowerCase();
      const cleanToken = otpCode.trim();

      const { data, error } = await supabase.auth.verifyOtp({
        email: cleanEmail,
        token: cleanToken,
        type: 'signup',
      });

      if (error) {
        // Fallback check for email confirmation type if signup type fails
        const retry = await supabase.auth.verifyOtp({
          email: cleanEmail,
          token: cleanToken,
          type: 'email',
        });
        if (retry.error) {
          return { ok: false, error: 'Kode verifikasi tidak valid atau sudah kadaluarsa.' };
        }
        return {
          ok: true,
          user: {
            id: retry.data.user?.id || '',
            email: cleanEmail,
            name: (retry.data.user?.user_metadata?.name as string) || 'Siswa',
          },
        };
      }

      return {
        ok: true,
        user: {
          id: data.user?.id || '',
          email: cleanEmail,
          name: (data.user?.user_metadata?.name as string) || 'Siswa',
        },
      };
    } catch (err: any) {
      return {
        ok: false,
        error: err?.message || 'Terjadi kesalahan saat memverifikasi kode OTP.',
      };
    }
  }

  /**
   * Resends the 6-digit email confirmation OTP.
   */
  static async resendOtp(email: string): Promise<{ ok: boolean; error?: string }> {
    if (!isSupabaseConfigured) {
      return { ok: false, error: 'Supabase belum dikonfigurasi.' };
    }

    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: email.trim().toLowerCase(),
      });

      if (error) {
        return { ok: false, error: error.message };
      }
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Gagal mengirim ulang kode OTP.' };
    }
  }

  /**
   * Online login with Supabase (with fallback capability).
   */
  static async signIn(
    email: string,
    pass: string
  ): Promise<CloudAuthResult> {
    if (!isSupabaseConfigured) {
      return { ok: false, error: 'Supabase belum dikonfigurasi.' };
    }

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password: pass,
      });

      if (error) {
        return { ok: false, error: error.message };
      }

      return {
        ok: true,
        user: {
          id: data.user?.id || '',
          email: data.user?.email || email,
          name: (data.user?.user_metadata?.name as string) || 'Siswa',
        },
      };
    } catch (err: any) {
      return {
        ok: false,
        error: err?.message || 'Gagal terhubung ke cloud auth.',
      };
    }
  }
}

