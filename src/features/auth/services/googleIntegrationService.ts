import { SecureStorageAdapter } from '../../../shared/utils/secureStorage';
import { supabase } from './supabaseAuth';

export const GDRIVE_ACCESS_TOKEN_KEY = 'gdrive_access_token';
export const GDRIVE_REFRESH_TOKEN_KEY = 'gdrive_refresh_token';
export const GDRIVE_ACCOUNT_EMAIL_KEY = 'gdrive_account_email';
export const GDRIVE_DISPLAY_NAME_KEY = 'gdrive_display_name';
export const GDRIVE_AVATAR_URL_KEY = 'gdrive_avatar_url';
export const GDRIVE_LAST_SYNC_KEY = 'gdrive_last_sync_at';

export interface GoogleAuthPayload {
  accessToken: string;
  refreshToken?: string;
  idToken: string;
  userEmail: string;
  nonce?: string;
}

export interface DriveSessionTokensPayload {
  accessToken: string;
  refreshToken?: string;
  userEmail: string;
  displayName?: string;
  avatarUrl?: string;
}

export interface GoogleConnectionStatus {
  isConnected: boolean;
  accountEmail?: string;
  displayName?: string;
  avatarUrl?: string;
  lastSyncAt?: string;
}

export class GoogleIntegrationService {
  /**
   * Stores Google Drive OAuth tokens returned directly from Supabase Google OAuth flow.
   */
  static async storeDriveSessionTokens(
    payload: DriveSessionTokensPayload
  ): Promise<{ ok: boolean; email?: string; error?: string }> {
    try {
      await SecureStorageAdapter.setItem(GDRIVE_ACCESS_TOKEN_KEY, payload.accessToken);
      if (payload.refreshToken) {
        await SecureStorageAdapter.setItem(GDRIVE_REFRESH_TOKEN_KEY, payload.refreshToken);
      }
      await SecureStorageAdapter.setItem(GDRIVE_ACCOUNT_EMAIL_KEY, payload.userEmail);
      if (payload.displayName) {
        await SecureStorageAdapter.setItem(GDRIVE_DISPLAY_NAME_KEY, payload.displayName);
      }
      if (payload.avatarUrl) {
        await SecureStorageAdapter.setItem(GDRIVE_AVATAR_URL_KEY, payload.avatarUrl);
      }
      return { ok: true, email: payload.userEmail };
    } catch (err: any) {
      console.warn('[GoogleIntegrationService] Failed to store Drive tokens:', err);
      return { ok: false, error: err?.message || 'Gagal menyimpan token Google Drive' };
    }
  }

  /**
   * Process and securely store dual OAuth tokens after direct Google Sign-In.
   */
  static async handleAuthTokens(payload: GoogleAuthPayload): Promise<{ ok: boolean; email?: string; error?: string }> {
    try {
      // 1. Store Google Drive REST API access and refresh tokens
      await SecureStorageAdapter.setItem(GDRIVE_ACCESS_TOKEN_KEY, payload.accessToken);
      if (payload.refreshToken) {
        await SecureStorageAdapter.setItem(GDRIVE_REFRESH_TOKEN_KEY, payload.refreshToken);
      }
      await SecureStorageAdapter.setItem(GDRIVE_ACCOUNT_EMAIL_KEY, payload.userEmail);

      // 2. Exchange Google ID token for verified Supabase session (for Edge Function)
      if (payload.idToken) {
        const { error: supaErr } = await supabase.auth.signInWithIdToken({
          provider: 'google',
          token: payload.idToken,
          nonce: payload.nonce,
        });

        if (supaErr) {
          console.warn('[GoogleIntegrationService] Supabase ID token exchange warning:', supaErr.message);
        }
      }

      return { ok: true, email: payload.userEmail };
    } catch (err: any) {
      console.warn('[GoogleIntegrationService] Failed to handle auth tokens:', err);
      return { ok: false, error: err?.message || 'Gagal menyimpan kredensial Google' };
    }
  }

  /**
   * Returns current Google connection status and connected email.
   */
  static async getConnectionStatus(): Promise<GoogleConnectionStatus> {
    try {
      const accessToken = await SecureStorageAdapter.getItem(GDRIVE_ACCESS_TOKEN_KEY);
      const email = await SecureStorageAdapter.getItem(GDRIVE_ACCOUNT_EMAIL_KEY);
      const displayName = await SecureStorageAdapter.getItem(GDRIVE_DISPLAY_NAME_KEY);
      const avatarUrl = await SecureStorageAdapter.getItem(GDRIVE_AVATAR_URL_KEY);
      const lastSync = await SecureStorageAdapter.getItem(GDRIVE_LAST_SYNC_KEY);

      return {
        isConnected: Boolean(accessToken && email),
        accountEmail: email || undefined,
        displayName: displayName || undefined,
        avatarUrl: avatarUrl || undefined,
        lastSyncAt: lastSync || undefined,
      };
    } catch {
      return { isConnected: false };
    }
  }

  /**
   * Refreshes the Google Drive access token using the stored refresh token.
   * Prefers the secure Supabase Edge Function (google-token-refresh) when a Supabase session is active,
   * and falls back to direct Google OAuth refresh for native PKCE clients.
   * If Google returns 'invalid_grant', clears tokens and prompts reconnection.
   */
  static async refreshDriveAccessToken(): Promise<{ ok: boolean; accessToken?: string; error?: string }> {
    try {
      const refreshToken = await SecureStorageAdapter.getItem(GDRIVE_REFRESH_TOKEN_KEY);
      if (!refreshToken) {
        return { ok: false, error: 'Tidak ada refresh token Google yang tersimpan' };
      }

      const clientId = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID || '';
      const supabaseUrl = (
        process.env.EXPO_PUBLIC_SUPABASE_URL ||
        process.env.NEXT_PUBLIC_SUPABASE_URL ||
        ''
      )
        .trim()
        .replace(/\/+$/, '');

      let response: Response | null = null;

      // Primary secure server-side refresh path when no native public clientId is set
      if (!clientId && supabaseUrl) {
        try {
          const { data: sessionData } = await supabase.auth.getSession();
          const jwtToken = sessionData?.session?.access_token;
          if (jwtToken) {
            const edgeRes = await fetch(`${supabaseUrl}/functions/v1/google-token-refresh`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${jwtToken}`,
              },
              body: JSON.stringify({ refreshToken }),
            });
            if (edgeRes.status !== 404 && edgeRes.status !== 500) {
              response = edgeRes;
            }
          }
        } catch {
          // Fall through to direct Google OAuth endpoint
        }
      }

      if (!response) {
        response = await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            grant_type: 'refresh_token',
            refresh_token: refreshToken,
            client_id: clientId,
          }).toString(),
        });
      }

      const data = await response.json();

      if (!response.ok) {
        if (data.error === 'invalid_grant') {
          await this.disconnect();
          return {
            ok: false,
            error: 'invalid_grant: Sesi Google telah berakhir atau dicabut. Silakan hubungkan kembali akun Google Anda.',
          };
        }
        return { ok: false, error: data.error_description || data.error || 'Gagal merefresh token' };
      }

      if (data.access_token) {
        await SecureStorageAdapter.setItem(GDRIVE_ACCESS_TOKEN_KEY, data.access_token);
        return { ok: true, accessToken: data.access_token };
      }

      return { ok: false, error: 'Respons token tidak valid' };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Gagal menghubungi server Google OAuth' };
    }
  }

  /**
   * Retrieve active Google Drive access token.
   */
  static async getDriveAccessToken(): Promise<string | null> {
    try {
      return await SecureStorageAdapter.getItem(GDRIVE_ACCESS_TOKEN_KEY);
    } catch {
      return null;
    }
  }

  /**
   * Update last sync timestamp.
   */
  static async setLastSyncTimestamp(isoString: string): Promise<void> {
    try {
      await SecureStorageAdapter.setItem(GDRIVE_LAST_SYNC_KEY, isoString);
    } catch {}
  }

  /**
   * Disconnects Google Service connection without touching local SQLite user account.
   */
  static async disconnect(): Promise<{ ok: boolean }> {
    try {
      await SecureStorageAdapter.removeItem(GDRIVE_ACCESS_TOKEN_KEY);
      await SecureStorageAdapter.removeItem(GDRIVE_REFRESH_TOKEN_KEY);
      await SecureStorageAdapter.removeItem(GDRIVE_ACCOUNT_EMAIL_KEY);
      await SecureStorageAdapter.removeItem(GDRIVE_DISPLAY_NAME_KEY);
      await SecureStorageAdapter.removeItem(GDRIVE_AVATAR_URL_KEY);
      await SecureStorageAdapter.removeItem(GDRIVE_LAST_SYNC_KEY);

      try {
        await supabase.auth.signOut();
      } catch {}

      return { ok: true };
    } catch {
      return { ok: false };
    }
  }
}

