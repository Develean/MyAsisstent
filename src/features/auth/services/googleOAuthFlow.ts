import { Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { makeRedirectUri } from 'expo-auth-session';
import {
  supabase,
  isSupabaseConfigured,
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
} from './supabaseAuth';
import { GoogleIntegrationService } from './googleIntegrationService';
import {
  GOOGLE_DRIVE_SCOPES,
  parseOAuthCallbackUrl,
  formatGoogleOAuthError,
} from './googleOAuthParser';

// Ensures web popup / auth redirects complete cleanly if used
WebBrowser.maybeCompleteAuthSession();

export interface GoogleOAuthResult {
  ok: boolean;
  cancelled?: boolean;
  redirecting?: boolean;
  error?: string;
  redirectUriUsed?: string;
  hasDriveAccess?: boolean;
  user?: {
    name: string;
    email: string;
    avatarUrl?: string;
  };
}

export class GoogleOAuthFlow {
  /**
   * Generates the proper OAuth callback Redirect URI for Expo Go, standalone Android/iOS, or Web.
   */
  static getRedirectUri(): string {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      return `${window.location.origin}${window.location.pathname}`;
    }
    return makeRedirectUri({
      scheme: 'myasisten',
      path: 'auth/callback',
    });
  }

  /**
   * Pre-flight check against Supabase Auth settings to confirm Google provider is enabled
   * BEFORE opening the browser (prevents silent browser dismiss on misconfigured Supabase projects).
   */
  static async checkGoogleProviderEnabled(): Promise<{
    enabled: boolean;
    error?: string;
  }> {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), 8000) : null;

    try {
      const res = await fetch(`${SUPABASE_URL}/auth/v1/settings`, {
        headers: { apikey: SUPABASE_ANON_KEY },
        ...(controller ? { signal: controller.signal } : {}),
      });

      if (!res.ok) {
        if (res.status === 540 || res.status === 503 || res.status === 521 || res.status === 522) {
          return {
            enabled: false,
            error: `Project Supabase sedang tidak aktif / PAUSED (HTTP ${res.status}). Buka Dashboard Supabase -> klik "Restore Project", tunggu 1-2 menit, lalu coba lagi.`,
          };
        }
        return {
          enabled: false,
          error: `Server Supabase merespons HTTP ${res.status} (${SUPABASE_URL}). Periksa EXPO_PUBLIC_SUPABASE_URL & KEY di .env.`,
        };
      }

      const settings = await res.json();
      if (settings?.external?.google === false) {
        return {
          enabled: false,
          error:
            'Provider Google belum diaktifkan di Dashboard Supabase. Buka Supabase -> Authentication -> Providers -> Google, aktifkan, lalu isi Client ID & Client Secret dari Google Cloud Console.',
        };
      }

      return { enabled: true };
    } catch (err: any) {
      const detail =
        err?.name === 'AbortError'
          ? 'Request timeout (8 detik)'
          : err?.message || String(err || 'Network error');
      return {
        enabled: false,
        error: `Gagal terhubung ke Supabase (${SUPABASE_URL}). Detail: ${detail}. Pastikan project Supabase tidak di-PAUSE (Free tier auto-pause setelah 7 hari) dan coba ganti DNS HP/WiFi ke 1.1.1.1 atau dns.google.`,
      };
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }
  }

  /**
   * Exchanges an OAuth callback URL (PKCE ?code=... or implicit #access_token=...) for a Supabase session
   * and persists the user's personal Google Drive tokens in secure storage.
   */
  static async exchangeCallbackUrl(callbackUrl: string): Promise<GoogleOAuthResult> {
    const parsed = parseOAuthCallbackUrl(callbackUrl);

    if (parsed.error) {
      const isCancelled = parsed.error === 'access_denied';
      return {
        ok: false,
        cancelled: isCancelled,
        error: formatGoogleOAuthError(parsed.errorDescription || parsed.error),
      };
    }

    let session: any = null;

    if (parsed.code) {
      const exchange = await supabase.auth.exchangeCodeForSession(parsed.code);
      if (exchange.error || !exchange.data?.session) {
        return {
          ok: false,
          error: formatGoogleOAuthError(
            exchange.error?.message || 'Gagal menukarkan kode otorisasi Google.'
          ),
        };
      }
      session = exchange.data.session;
    } else if (parsed.accessToken && parsed.refreshToken) {
      const setRes = await supabase.auth.setSession({
        access_token: parsed.accessToken,
        refresh_token: parsed.refreshToken,
      });
      if (setRes.error || !setRes.data?.session) {
        return {
          ok: false,
          error: formatGoogleOAuthError(
            setRes.error?.message || 'Gagal memverifikasi sesi Google.'
          ),
        };
      }
      session = setRes.data.session;
    } else {
      return {
        ok: false,
        error: 'Respons login Google tidak membawa kode verifikasi yang valid.',
      };
    }

    const email: string = session.user?.email || '';
    const metadata = session.user?.user_metadata || {};
    const name: string =
      metadata.full_name ||
      metadata.name ||
      (email ? email.split('@')[0] : 'Siswa');
    const avatarUrl: string = metadata.avatar_url || metadata.picture || '';

    if (!email) {
      return {
        ok: false,
        error: 'Akun Google tidak memberikan alamat email. Pastikan izin email disetujui.',
      };
    }

    const driveAccessToken: string | undefined =
      session.provider_token || parsed.providerToken;
    const driveRefreshToken: string | undefined =
      session.provider_refresh_token || parsed.providerRefreshToken;

    if (driveAccessToken) {
      await GoogleIntegrationService.storeDriveSessionTokens({
        accessToken: driveAccessToken,
        refreshToken: driveRefreshToken,
        userEmail: email,
        displayName: name,
        avatarUrl,
      });
    }

    return {
      ok: true,
      hasDriveAccess: Boolean(driveAccessToken),
      user: {
        name,
        email,
        avatarUrl,
      },
    };
  }

  private static pendingWebRedirectPromise: Promise<GoogleOAuthResult | null> | null = null;

  /**
   * Synchronous check for whether the current Web URL carries a Google OAuth callback
   * (?code=, #access_token=, or ?error=). Used by AuthScreen to avoid replaying the
   * welcome gate while finishing a redirect login.
   */
  static hasPendingWebRedirect(): boolean {
    if (Platform.OS !== 'web' || typeof window === 'undefined') {
      return false;
    }
    if (this.pendingWebRedirectPromise) return true;
    const parsed = parseOAuthCallbackUrl(window.location.href);
    return Boolean(parsed.code || parsed.accessToken || parsed.error);
  }

  /**
   * On Web, completes the Google OAuth flow automatically when returning from Supabase redirect.
   * Deduplicates concurrent calls (e.g. React StrictMode double-effect) so stripping `?code=`
   * from the URL never drops an in-flight token exchange.
   */
  static async completeWebRedirectIfPresent(): Promise<GoogleOAuthResult | null> {
    if (Platform.OS !== 'web' || typeof window === 'undefined') {
      return null;
    }

    if (this.pendingWebRedirectPromise) {
      return this.pendingWebRedirectPromise;
    }

    const currentUrl = window.location.href;
    const parsed = parseOAuthCallbackUrl(currentUrl);
    if (!parsed.code && !parsed.accessToken && !parsed.error) {
      return null;
    }

    // Clean sensitive OAuth params from the browser URL immediately
    try {
      window.history.replaceState({}, document.title, window.location.pathname);
    } catch {}

    const promise = this.exchangeCallbackUrl(currentUrl).finally(() => {
      // Clear once resolved so future OAuth logins in the same tab work cleanly
      if (this.pendingWebRedirectPromise === promise) {
        this.pendingWebRedirectPromise = null;
      }
    });
    this.pendingWebRedirectPromise = promise;
    return promise;
  }

  /**
   * Launches Google OAuth 2.0 via Supabase PKCE requesting both profile identity
   * AND personal Google Drive (drive.appdata) scope.
   */
  static async signInWithGoogle(): Promise<GoogleOAuthResult> {
    if (!isSupabaseConfigured) {
      return {
        ok: false,
        error:
          'Supabase belum dikonfigurasi di .env. Pastikan EXPO_PUBLIC_SUPABASE_URL dan KEY terisi.',
      };
    }

    try {
      // 1. Pre-flight check so users get immediate clear feedback if Google Provider isn't enabled
      const preflight = await this.checkGoogleProviderEnabled();
      if (!preflight.enabled) {
        return {
          ok: false,
          error: preflight.error,
        };
      }

      const redirectTo = this.getRedirectUri();

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
          scopes: GOOGLE_DRIVE_SCOPES,
          queryParams: {
            access_type: 'offline',
            prompt: 'consent select_account',
          },
          skipBrowserRedirect: true,
        },
      });

      if (error || !data?.url) {
        return {
          ok: false,
          redirectUriUsed: redirectTo,
          error: formatGoogleOAuthError(error?.message || 'URL autentikasi Google tidak tersedia.'),
        };
      }

      // On Web: navigate full tab directly to avoid popup blockers & COOP restrictions
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.location.assign(data.url);
        return { ok: false, redirecting: true, redirectUriUsed: redirectTo };
      }

      // On Native (Android / iOS / Expo Go): open system AuthSession browser
      const authResult = await WebBrowser.openAuthSessionAsync(data.url, redirectTo, {
        showInRecents: true,
      });

      if (authResult.type === 'cancel') {
        return { ok: false, cancelled: true, redirectUriUsed: redirectTo };
      }

      if (authResult.type === 'dismiss') {
        return {
          ok: false,
          redirectUriUsed: redirectTo,
          error: `Browser ditutup sebelum kembali ke aplikasi. Pastikan URL Redirect berikut sudah didaftarkan di Supabase (Authentication -> URL Configuration -> Redirect URLs): ${redirectTo}`,
        };
      }

      if (authResult.type !== 'success' || !authResult.url) {
        return {
          ok: false,
          redirectUriUsed: redirectTo,
          error: 'Autentikasi Google tidak selesai. Silakan coba lagi.',
        };
      }

      const result = await this.exchangeCallbackUrl(authResult.url);
      return { ...result, redirectUriUsed: redirectTo };
    } catch (err: any) {
      return {
        ok: false,
        error: formatGoogleOAuthError(
          err?.message || 'Terjadi kendala saat menghubungkan akun Google.'
        ),
      };
    }
  }
}
