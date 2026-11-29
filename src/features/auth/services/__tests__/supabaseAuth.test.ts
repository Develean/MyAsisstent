import { describe, it, expect } from 'bun:test';
import { SupabaseAuthService, SUPABASE_URL, SUPABASE_ANON_KEY, isSupabaseConfigured } from '../supabaseAuth';

describe('SupabaseAuthService', () => {
  it('detects Supabase configuration state correctly based on environment', () => {
    expect(typeof isSupabaseConfigured).toBe('boolean');
    const expectedConfigured = Boolean(
      SUPABASE_URL &&
        SUPABASE_ANON_KEY &&
        SUPABASE_URL.startsWith('https://') &&
        !SUPABASE_URL.includes('your-project-ref') &&
        SUPABASE_ANON_KEY !== 'your-anon-key-here' &&
        SUPABASE_ANON_KEY.length > 20
    );
    expect(isSupabaseConfigured).toBe(expectedConfigured);
  });

  it('provides active cloud auth methods', () => {
    expect(typeof SupabaseAuthService.signUp).toBe('function');
    expect(typeof SupabaseAuthService.verifyEmailOtp).toBe('function');
    expect(typeof SupabaseAuthService.resendOtp).toBe('function');
    expect(typeof SupabaseAuthService.signIn).toBe('function');
  });
});

