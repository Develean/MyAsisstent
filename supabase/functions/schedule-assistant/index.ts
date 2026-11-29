// Deno / Supabase Edge Function: schedule-assistant
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized: Missing Authorization header' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') || '';
    const geminiApiKey = Deno.env.get('GEMINI_API_KEY') || '';
    const geminiModel = Deno.env.get('GEMINI_MODEL_ID') || 'gemini-3.8-flash';

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    // 1. Verify caller identity via Supabase JWT
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized: Invalid Supabase token' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // 2. Check Global Circuit Breaker
    const { data: cb } = await supabase
      .from('ai_global_circuit_breaker')
      .select('*')
      .eq('id', 1)
      .single();

    if (cb?.circuit_open_until && new Date(cb.circuit_open_until) > new Date()) {
      return new Response(
        JSON.stringify({
          error: 'Circuit Breaker Open',
          message: 'Layanan AI sedang diistirahatkan sementara karena batas kuota server tercapai. Menggunakan penjadwal lokal.',
          retryAfter: 600,
        }),
        { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 3. Check Per-User Rate Limit (5 req/hr, 20 req/day)
    const { data: userLimit } = await supabase
      .from('ai_user_limits')
      .select('*')
      .eq('user_id', user.id)
      .single();

    if (userLimit && userLimit.hourly_count >= 5) {
      return new Response(
        JSON.stringify({
          error: 'Rate Limit Exceeded',
          message: 'Batas penggunaan AI Anda adalah 5 kali per jam. Silakan coba lagi nanti atau gunakan penjadwal lokal.',
        }),
        { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { sanitizedPayload, conflicts } = await req.json();

    // 4. Construct prompt and invoke Gemini API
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

    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${geminiApiKey}`;

    const geminiRes = await fetch(geminiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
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
    });

    if (!geminiRes.ok) {
      if (geminiRes.status === 429) {
        // Trip Circuit Breaker for 10 minutes
        const openUntil = new Date(Date.now() + 10 * 60 * 1000).toISOString();
        await supabase
          .from('ai_global_circuit_breaker')
          .update({ circuit_open_until: openUntil })
          .eq('id', 1);

        return new Response(
          JSON.stringify({ error: 'Gemini Rate Limit Exceeded', circuitOpen: true }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      return new Response(JSON.stringify({ error: 'Gemini API Error' }), {
        status: 502,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const geminiData = await geminiRes.json();
    const responseParts = geminiData.candidates?.[0]?.content?.parts || [];
    const answerPart =
      responseParts.find((p: any) => !p?.thought && typeof p?.text === 'string') ||
      responseParts[0];
    const rawText = String(answerPart?.text || '{}')
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '');
    const proposal = JSON.parse(rawText || '{}');

    // Increment user usage count
    await supabase.from('ai_user_limits').upsert({
      user_id: user.id,
      hourly_count: (userLimit?.hourly_count || 0) + 1,
      daily_count: (userLimit?.daily_count || 0) + 1,
    });

    return new Response(JSON.stringify({ proposal }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err?.message || 'Internal Server Error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

