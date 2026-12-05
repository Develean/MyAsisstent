import { describe, it, expect, beforeEach, afterEach, mock, spyOn } from 'bun:test';

const secureStoreMap = new Map<string, string>();
mock.module('expo-secure-store', () => ({
  setItemAsync: async (key: string, value: string) => {
    secureStoreMap.set(key, value);
  },
  getItemAsync: async (key: string) => {
    return secureStoreMap.get(key) || null;
  },
  deleteItemAsync: async (key: string) => {
    secureStoreMap.delete(key);
  },
}));

const { SecureStorageAdapter } = await import('../../../shared/utils/secureStorage');
const { supabase } = await import('../services/supabaseAuth');
const { GoogleIntegrationService } = await import('../services/googleIntegrationService');

let mockSupabaseUser: any = null;
let mockSupabaseError: any = null;
let spies: Array<{ mockRestore: () => void }> = [];

describe('GoogleIntegrationService', () => {
  beforeEach(async () => {
    secureStoreMap.clear();
    await SecureStorageAdapter.removeItem('gdrive_access_token');
    await SecureStorageAdapter.removeItem('gdrive_refresh_token');
    await SecureStorageAdapter.removeItem('gdrive_account_email');
    await SecureStorageAdapter.removeItem('gdrive_display_name');
    await SecureStorageAdapter.removeItem('gdrive_avatar_url');
    await SecureStorageAdapter.removeItem('gdrive_last_sync_at');
    mockSupabaseUser = null;
    mockSupabaseError = null;

    spies = [
      spyOn(supabase.auth, 'signInWithIdToken').mockImplementation(async () => {
        if (mockSupabaseError) return { data: { user: null, session: null }, error: mockSupabaseError } as any;
        mockSupabaseUser = { id: 'supa_user_123', email: 'siswa@gmail.com' };
        return {
          data: { user: mockSupabaseUser, session: { access_token: 'supa_jwt_token' } },
          error: null,
        } as any;
      }),
      spyOn(supabase.auth, 'signOut').mockImplementation(async () => {
        mockSupabaseUser = null;
        return { error: null } as any;
      }),
      spyOn(supabase.auth, 'getSession').mockImplementation(async () => ({
        data: { session: mockSupabaseUser ? { access_token: 'supa_jwt_token' } : null },
        error: null,
      }) as any),
    ];
  });

  afterEach(() => {
    for (const s of spies) s.mockRestore();
    spies = [];
  });

  it('stores Google Drive access & refresh tokens and acquires Supabase session', async () => {
    const res = await GoogleIntegrationService.handleAuthTokens({
      accessToken: 'g_access_123',
      refreshToken: 'g_refresh_456',
      idToken: 'g_id_token_789',
      userEmail: 'siswa@gmail.com',
      nonce: 'raw_nonce_xyz',
    });

    expect(res.ok).toBe(true);
    expect(res.email).toBe('siswa@gmail.com');

    // Tokens securely stored
    expect(await SecureStorageAdapter.getItem('gdrive_access_token')).toBe('g_access_123');
    expect(await SecureStorageAdapter.getItem('gdrive_refresh_token')).toBe('g_refresh_456');

    const status = await GoogleIntegrationService.getConnectionStatus();
    expect(status.isConnected).toBe(true);
    expect(status.accountEmail).toBe('siswa@gmail.com');
  });

  it('handles invalid_grant error during token refresh by clearing tokens cleanly', async () => {
    await SecureStorageAdapter.setItem('gdrive_access_token', 'expired_token');
    await SecureStorageAdapter.setItem('gdrive_refresh_token', 'revoked_refresh_token');

    // Simulate mock fetch for google oauth endpoint returning invalid_grant
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async () => {
      return new Response(JSON.stringify({ error: 'invalid_grant', error_description: 'Token revoked' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as any;

    try {
      const refreshRes = await GoogleIntegrationService.refreshDriveAccessToken();
      expect(refreshRes.ok).toBe(false);
      expect(refreshRes.error).toContain('invalid_grant');

      // Tokens should be cleared
      expect(await SecureStorageAdapter.getItem('gdrive_access_token')).toBeNull();
      expect(await SecureStorageAdapter.getItem('gdrive_refresh_token')).toBeNull();
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('disconnects Google cleanly without affecting local user account', async () => {
    await SecureStorageAdapter.setItem('gdrive_access_token', 'valid_token');
    await SecureStorageAdapter.setItem('gdrive_refresh_token', 'valid_refresh');
    await SecureStorageAdapter.setItem('gdrive_account_email', 'siswa@gmail.com');

    const disconnectRes = await GoogleIntegrationService.disconnect();
    expect(disconnectRes.ok).toBe(true);

    const status = await GoogleIntegrationService.getConnectionStatus();
    expect(status.isConnected).toBe(false);
    expect(status.accountEmail).toBeUndefined();
  });
});

