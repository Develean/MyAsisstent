/**
 * Pure URL callback parser & scope constants for Google OAuth (Supabase PKCE + Implicit fallback).
 * Zero React Native runtime dependencies so it can be unit-tested cleanly anywhere.
 */

export const GOOGLE_DRIVE_SCOPES = [
  'openid',
  'email',
  'profile',
  'https://www.googleapis.com/auth/drive.appdata',
].join(' ');

export interface ParsedOAuthCallback {
  code?: string;
  accessToken?: string;
  refreshToken?: string;
  providerToken?: string;
  providerRefreshToken?: string;
  error?: string;
  errorDescription?: string;
}

/**
 * Extracts query and hash parameters from an OAuth redirect URL.
 */
export const parseOAuthCallbackUrl = (url: string): ParsedOAuthCallback => {
  const result: ParsedOAuthCallback = {};
  if (!url) return result;

  const parseSegment = (segment: string) => {
    if (!segment) return;
    const params = new URLSearchParams(segment);
    const code = params.get('code');
    const accessToken = params.get('access_token');
    const refreshToken = params.get('refresh_token');
    const providerToken = params.get('provider_token');
    const providerRefreshToken = params.get('provider_refresh_token');
    const error = params.get('error');
    const errorDescription = params.get('error_description');

    if (code) result.code = code;
    if (accessToken) result.accessToken = accessToken;
    if (refreshToken) result.refreshToken = refreshToken;
    if (providerToken) result.providerToken = providerToken;
    if (providerRefreshToken) result.providerRefreshToken = providerRefreshToken;
    if (error) result.error = error;
    if (errorDescription) result.errorDescription = errorDescription;
  };

  try {
    const hashIndex = url.indexOf('#');
    const queryIndex = url.indexOf('?');

    if (queryIndex !== -1) {
      const queryEnd = hashIndex !== -1 && hashIndex > queryIndex ? hashIndex : url.length;
      parseSegment(url.slice(queryIndex + 1, queryEnd));
    }

    if (hashIndex !== -1) {
      parseSegment(url.slice(hashIndex + 1));
    }
  } catch {
    // Malformed URL safely returns empty parsed object
  }

  return result;
};

/**
 * Translates raw OAuth / Supabase errors into clear, actionable Indonesian messages.
 */
export const formatGoogleOAuthError = (rawMessage: string): string => {
  const lower = (rawMessage || '').toLowerCase();
  if (lower.includes('provider is not enabled') || lower.includes('unsupported provider')) {
    return 'Login Google belum diaktifkan di Dashboard Supabase (Authentication -> Providers -> Google).';
  }
  if (lower.includes('access_denied') || lower.includes('cancel')) {
    return 'Proses masuk dengan Google dibatalkan.';
  }
  if (lower.includes('redirect_uri_mismatch') || lower.includes('redirect')) {
    return 'URL Redirect OAuth belum terdaftar di Supabase / Google Cloud Console.';
  }
  if (lower.includes('network') || lower.includes('fetch')) {
    return 'Tidak dapat terhubung ke server. Periksa koneksi internetmu.';
  }
  return rawMessage || 'Gagal masuk dengan akun Google. Silakan coba lagi.';
};

