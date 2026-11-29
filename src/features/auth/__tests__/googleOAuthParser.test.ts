import { describe, it, expect } from 'bun:test';
import {
  GOOGLE_DRIVE_SCOPES,
  parseOAuthCallbackUrl,
  formatGoogleOAuthError,
} from '../services/googleOAuthParser';

describe('googleOAuthParser', () => {
  it('requests identity and personal Google Drive appdata scope', () => {
    expect(GOOGLE_DRIVE_SCOPES).toContain('openid');
    expect(GOOGLE_DRIVE_SCOPES).toContain('email');
    expect(GOOGLE_DRIVE_SCOPES).toContain('profile');
    expect(GOOGLE_DRIVE_SCOPES).toContain('https://www.googleapis.com/auth/drive.appdata');
  });

  it('parses PKCE authorization code from callback URL query string', () => {
    const url = 'myasisten://auth/callback?code=pkce_code_abc123&state=xyz';
    const parsed = parseOAuthCallbackUrl(url);
    expect(parsed.code).toBe('pkce_code_abc123');
    expect(parsed.error).toBeUndefined();
  });

  it('parses implicit session and Google provider tokens from URL hash fragment', () => {
    const url =
      'exp://192.168.1.10:8081/--/auth/callback#access_token=supa_jwt&refresh_token=supa_ref&provider_token=ya29.google_drive_tok&provider_refresh_token=1//google_ref';
    const parsed = parseOAuthCallbackUrl(url);
    expect(parsed.accessToken).toBe('supa_jwt');
    expect(parsed.refreshToken).toBe('supa_ref');
    expect(parsed.providerToken).toBe('ya29.google_drive_tok');
    expect(parsed.providerRefreshToken).toBe('1//google_ref');
  });

  it('parses OAuth errors cleanly from both query and hash segments', () => {
    const url = 'myasisten://auth/callback?error=access_denied&error_description=User+cancelled';
    const parsed = parseOAuthCallbackUrl(url);
    expect(parsed.error).toBe('access_denied');
    expect(parsed.errorDescription).toBe('User cancelled');
  });

  it('formats common OAuth configuration errors into clear Indonesian messages', () => {
    expect(formatGoogleOAuthError('Unsupported provider: provider is not enabled')).toContain(
      'Dashboard Supabase'
    );
    expect(formatGoogleOAuthError('access_denied')).toContain('dibatalkan');
    expect(formatGoogleOAuthError('redirect_uri_mismatch')).toContain('URL Redirect');
  });
});

