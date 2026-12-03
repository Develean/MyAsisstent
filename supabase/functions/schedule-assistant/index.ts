// Deno / Supabase Edge Function: schedule-assistant
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  handleCorsPreflight,
  isPlainObject,
  makeJsonResponse,
  parseRequestJson,
  safeParseJsonObject,
  validateScheduleProposal,
} from '../_shared/security.ts';

const HOURLY_LIMIT = 5;
const DAILY_LIMIT = 20;

serve(async (req: Request) => {
  const preflight = handleCorsPreflight(req);
  if (preflight) return preflight;

  if (req.method !== 'POST') {
    return makeJsonResponse(req, { error: 'Method Not Allowed' }, 405);
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ') || authHeader.trim().length <= 7) {
      return makeJsonResponse(req, { error: 'Unauthorized: Missing Authorization header' }, 401);
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') || '';
    const geminiApiKey = Deno.env.get('GEMINI_API_KEY') || '';
    const geminiModel = Deno.env.get('GEMINI_MODEL_ID') || 'gemini-3.8-flash';

    if (!geminiApiKey) {
      return makeJsonResponse(req, { error: 'AI service not configured' }, 503);
    }

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    // 1. Verify caller identity via Supabase JWT
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();
    if (userError || !user) {
      return makeJsonResponse(req, { error: 'Unauthorized: Invalid Supabase token' }, 401);
    }

    // 2. Validate incoming request schema before consuming rate limits
    const body = await parseRequestJson(req);
    if (!body || !isPlainObject(body.sanitizedPayload) || !Array.isArray(body.conflicts)) {
      return makeJsonResponse(
        req,
        { error: 'Invalid request body: sanitizedPayload object and conflicts array are required.' },
        400
      );
    }

    const slots = Array.isArray(body.sanitizedPayload.slots)
      ? body.sanitizedPayload.slots.slice(0, 200)
      : [];
    const tasks = Array.isArray(body.sanitizedPayload.tasks)
      ? body.sanitizedPayload.tasks.slice(0, 200)
      : [];
    const conflicts = body.conflicts.slice(0, 100);
    const sanitizedPayload = { slots, tasks };

    // 3. Check Global Circuit Breaker
    const { data: cb } = await supabase
      .from('ai_global_circuit_breaker')
      .select('circuit_open_until')
      .eq('id', 1)
      .single();

    if (cb?.circuit_open_until && new Date(cb.circuit_open_until) > new Date()) {
      return makeJsonResponse(
        req,
        {
          error: 'Circuit Breaker Open',
          message:
            'Layanan AI sedang diistirahatkan sementara karena batas kuota server tercapai. Menggunakan penjadwal lokal.',
          retryAfter: 600,
        },
        503
      );
    }

    // 4. Atomic Per-User Rate Limit (checks & increments BOTH hourly and daily in one locked TX)
    const { data: limitRows, error: limitErr } = await supabase.rpc('consume_ai_rate_limit', {
      p_user_id: user.id,
      p_hourly_limit: HOURLY_LIMIT,
      p_daily_limit: DAILY_LIMIT,
    });

    if (limitErr) {
      console.error('[schedule-assistant] Rate limit RPC error:', limitErr.message);
      return makeJsonResponse(
        req,
        { error: 'Rate limit service unavailable. Please retry later.' },
        503
      );
    }

    const limitResult = Array.isArray(limitRows) ? limitRows[0] : limitRows;
    if (limitResult && limitResult.allowed === false) {
      const isDaily = limitResult.limit_reason === 'daily';
      return makeJsonResponse(
        req,
        {
          error: 'Rate Limit Exceeded',
          limitScope: limitResult.limit_reason,
          message: isDaily
            ? `Batas penggunaan AI harian (${DAILY_LIMIT} kali/hari) tercapai. Gunakan penjadwal lokal hari ini.`
            : `Batas penggunaan AI Anda adalah ${HOURLY_LIMIT} kali per jam. Silakan coba lagi nanti atau gunakan penjadwal lokal.`,
        },
        429
      );
    }

    // 5. Construct prompt and invoke Gemini API using x-goog-api-key header (never in URL query string)
    const systemPrompt = `You are an elite student schedule optimization engine.
Analyze the provided schedule slots, tasks, and detected conflicts.
Constraints:
- You must ONLY return structured JSON adhering to the schema:
  {
    "reasoning": string,
    "operations": Array<{
      "action": "MOVE_TASK" | "ADJUST_SCHEDULE",
      "entityType": "tasks" | "schedules",
      "entityId": number,
      "previousValues": object,
      "newValues": object
    }>
  }
- Exams (isExam: true) and completed tasks are IMMUTABLE. Never change them.
- Never schedule any activity between 22:00 and 06:00.
- Maximum 5 operations.
- Ensure all conflicts are strictly resolved without creating new overlaps.`;

    const generationConfig: Record<string, unknown> = {
      responseMimeType: 'application/json',
      temperature: 0.1,
    };
    if (geminiModel.startsWith('gemini-3')) {
      generationConfig.thinkingConfig = { thinkingLevel: 'low' };
    }

    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(geminiModel)}:generateContent`;

    const geminiRes = await fetch(geminiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': geminiApiKey,
      },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents: [
          {
            parts: [
              {
                text: JSON.stringify({
                  schedule: sanitizedPayload,
                  detectedConflicts: conflicts,
                }),
              },
            ],
          },
        ],
        generationConfig,
      }),
      signal: AbortSignal.timeout(15000),
    });

    if (!geminiRes.ok) {
      if (geminiRes.status === 429) {
        const openUntil = new Date(Date.now() + 10 * 60 * 1000).toISOString();
        await supabase
          .from('ai_global_circuit_breaker')
          .update({ circuit_open_until: openUntil })
          .eq('id', 1);

        return makeJsonResponse(req, { error: 'Gemini Rate Limit Exceeded', circuitOpen: true }, 429);
      }
      return makeJsonResponse(req, { error: 'Gemini API Error' }, 502);
    }

    const geminiData = await geminiRes.json();
    const responseParts = geminiData.candidates?.[0]?.content?.parts || [];
    const answerPart =
      responseParts.find((p: any) => !p?.thought && typeof p?.text === 'string') ||
      responseParts[0];

    const parsedObj = safeParseJsonObject(String(answerPart?.text || ''));
    const proposal = validateScheduleProposal(parsedObj);
    if (!proposal) {
      return makeJsonResponse(req, { error: 'Invalid AI proposal schema' }, 502);
    }

    return makeJsonResponse(req, { proposal }, 200);
  } catch (err) {
    console.error('[schedule-assistant] Unexpected error:', err);
    return makeJsonResponse(req, { error: 'Internal Server Error' }, 500);
  }
});
