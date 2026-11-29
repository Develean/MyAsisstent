import { describe, it, expect, beforeEach, mock } from 'bun:test';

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

// Mock Supabase
let mockSupabaseUser: any = null;
let mockSupabaseError: any = null;
mock.module('./supabaseAuth', () => ({
  supabase: {
    auth: {
      signInWithIdToken: async (params: any) => {
        if (mockSupabaseError) return { data: null, error: mockSupabaseError };
        mockSupabaseUser = { id: 'supa_user_123', email: 'siswa@gmail.com' };
        return { data: { user: mockSupabaseUser, session: { access_token: 'supa_jwt_token' } }, error: null };
      },
      signOut: async () => {
        mockSupabaseUser = null;
        return { error: null };
      },
      getSession: async () => ({
        data: { session: mockSupabaseUser ? { access_token: 'supa_jwt_token' } : null },
        error: null,
      }),
    },
  },
}));

const { GoogleIntegrationService } = await import('../services/googleIntegrationService');

describe('GoogleIntegrationService', () => {
  beforeEach(() => {
    secureStoreMap.clear();
    mockSupabaseUser = null;
    mockSupabaseError = null;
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
    expect(secureStoreMap.get('gdrive_access_token')).toBe('g_access_123');
    expect(secureStoreMap.get('gdrive_refresh_token')).toBe('g_refresh_456');

    const status = await GoogleIntegrationService.getConnectionStatus();
    expect(status.isConnected).toBe(true);
    expect(status.accountEmail).toBe('siswa@gmail.com');
  });

  it('handles invalid_grant error during token refresh by clearing tokens cleanly', async () => {
    secureStoreMap.set('gdrive_access_token', 'expired_token');
    secureStoreMap.set('gdrive_refresh_token', 'revoked_refresh_token');

    // Simulate mock fetch for google oauth endpoint returning invalid_grant
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => {
      return new Response(JSON.stringify({ error: 'invalid_grant', error_description: 'Token revoked' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    };

    try {
      const refreshRes = await GoogleIntegrationService.refreshDriveAccessToken();
      expect(refreshRes.ok).toBe(false);
      expect(refreshRes.error).toContain('invalid_grant');

      // Tokens should be cleared
      expect(secureStoreMap.get('gdrive_access_token')).toBeUndefined();
      expect(secureStoreMap.get('gdrive_refresh_token')).toBeUndefined();
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('disconnects Google cleanly without affecting local user account', async () => {
    secureStoreMap.set('gdrive_access_token', 'valid_token');
    secureStoreMap.set('gdrive_refresh_token', 'valid_refresh');
    secureStoreMap.set('gdrive_account_email', 'siswa@gmail.com');

    const disconnectRes = await GoogleIntegrationService.disconnect();
    expect(disconnectRes.ok).toBe(true);

    const status = await GoogleIntegrationService.getConnectionStatus();
    expect(status.isConnected).toBe(false);
    expect(status.accountEmail).toBeUndefined();
  });
});

