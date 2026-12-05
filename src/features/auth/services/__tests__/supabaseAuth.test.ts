import { describe, it, expect } from 'bun:test';
import {
  SupabaseAuthService,
  computeIsSupabaseConfigured,
  isSupabaseConfigured,
} from '../supabaseAuth';

describe('SupabaseAuthService', () => {
  it('detects Supabase configuration state correctly based on URL and key validity', () => {
    expect(typeof isSupabaseConfigured).toBe('boolean');
    expect(
      computeIsSupabaseConfigured(
        'https://example-project.supabase.co',
        'sb_publishable_valid_key_1234567890'
      )
    ).toBe(true);
    expect(computeIsSupabaseConfigured('', '')).toBe(false);
    expect(
      computeIsSupabaseConfigured('https://your-project-ref.supabase.co', 'valid_key_123456789012345')
    ).toBe(false);
    expect(
      computeIsSupabaseConfigured('https://example-project.supabase.co', 'your-anon-key-here')
    ).toBe(false);
    expect(
      computeIsSupabaseConfigured('http://insecure.supabase.co', 'sb_publishable_valid_key_1234567890')
    ).toBe(false);
    expect(computeIsSupabaseConfigured('https://example-project.supabase.co', 'short')).toBe(false);
  });

  it('provides active cloud auth methods', () => {
    expect(typeof SupabaseAuthService.signUp).toBe('function');
    expect(typeof SupabaseAuthService.verifyEmailOtp).toBe('function');
    expect(typeof SupabaseAuthService.resendOtp).toBe('function');
    expect(typeof SupabaseAuthService.signIn).toBe('function');
  });
});

