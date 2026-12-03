// Deno / Supabase Edge Function: google-token-refresh
// Securely refreshes Google Drive OAuth access tokens using server-side GOOGLE_CLIENT_SECRET
// so secrets are NEVER shipped in the mobile client bundle.
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  handleCorsPreflight,
  makeJsonResponse,
  parseRequestJson,
} from '../_shared/security.ts';

serve(async (req: Request) => {
  const preflight = handleCorsPreflight(req);
  if (preflight) return preflight;

  if (req.method !== 'POST') {
    return makeJsonResponse(req, { error: 'Method Not Allowed' }, 405);
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ') || authHeader.trim().length <= 7) {
      return makeJsonResponse(req, { error: 'Unauthorized' }, 401);
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') || '';
    const googleClientId = Deno.env.get('GOOGLE_CLIENT_ID') || '';
    const googleClientSecret = Deno.env.get('GOOGLE_CLIENT_SECRET') || '';

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return makeJsonResponse(req, { error: 'Unauthorized: Invalid session' }, 401);
    }

    const body = await parseRequestJson(req);
    const refreshToken = typeof body?.refreshToken === 'string' ? body.refreshToken.trim() : '';
    if (!refreshToken || refreshToken.length > 2048) {
      return makeJsonResponse(req, { error: 'Missing or invalid refreshToken' }, 400);
    }

    if (!googleClientId || !googleClientSecret) {
      return makeJsonResponse(req, { error: 'OAuth refresh service is not configured' }, 503);
    }

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
        client_id: googleClientId,
        client_secret: googleClientSecret,
      }).toString(),
      signal: AbortSignal.timeout(10000),
    });

    const tokenData = await tokenRes.json().catch(() => ({ error: 'Invalid OAuth response' }));
    if (!tokenRes.ok) {
      return makeJsonResponse(
        req,
        { error: 'Failed to refresh Google OAuth token' },
        tokenRes.status >= 400 && tokenRes.status < 500 ? 401 : 502
      );
    }

    return makeJsonResponse(
      req,
      {
        access_token: tokenData.access_token,
        expires_in: tokenData.expires_in,
        scope: tokenData.scope,
        token_type: tokenData.token_type,
      },
      200
    );
  } catch (err) {
    console.error('[google-token-refresh] Unexpected error:', err);
    return makeJsonResponse(req, { error: 'Internal Server Error' }, 500);
  }
});
