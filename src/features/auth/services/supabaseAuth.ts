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

export const isSupabaseConfigured = Boolean(
  SUPABASE_URL &&
    SUPABASE_ANON_KEY &&
    SUPABASE_URL.startsWith('https://') &&
    !SUPABASE_URL.includes('your-project-ref') &&
    SUPABASE_ANON_KEY !== 'your-anon-key-here' &&
    SUPABASE_ANON_KEY.length > 20
);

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
  error?: string;
  user?: {
    id: string;
    email: string;
    name: string;
  };
}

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
        return { ok: false, error: error.message };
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

