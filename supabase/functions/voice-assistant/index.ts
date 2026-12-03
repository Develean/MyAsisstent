// Deno / Supabase Edge Function: voice-assistant
// 1. Interprets natural Indonesian student voice (multimodal audio) or text commands
//    into structured app tool calls using Gemini 3.8 Flash (with automatic fallback chain).
// 2. Generates natural human-like Indonesian voice replies via Gemini 3.8 Flash-Lite TTS
//    wrapped into standard playable audio/wav (replacing robotic browser eSpeak TTS).
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

/**
 * Wraps raw signed 16-bit little-endian PCM base64 (Gemini TTS audio/L16)
 * into a standard 44-byte RIFF/WAV base64 payload playable across all browsers and Expo AV.
 */
function wrapPcm16Base64AsWav(pcmBase64: string, sampleRate = 24000, numChannels = 1): string {
  const binary = atob(pcmBase64);
  const pcmLen = binary.length;
  const wavBytes = new Uint8Array(44 + pcmLen);
  const view = new DataView(wavBytes.buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) {
      wavBytes[offset + i] = s.charCodeAt(i);
    }
  };

  const bitsPerSample = 16;
  const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
  const blockAlign = numChannels * (bitsPerSample / 8);

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + pcmLen, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM fmt chunk size
  view.setUint16(20, 1, true); // PCM format tag
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeStr(36, 'data');
  view.setUint32(40, pcmLen, true);

  for (let i = 0; i < pcmLen; i++) {
    wavBytes[44 + i] = binary.charCodeAt(i);
  }

  let outBinary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < wavBytes.length; i += chunkSize) {
    outBinary += String.fromCharCode(...wavBytes.subarray(i, i + chunkSize));
  }
  return btoa(outBinary);
}

function sanitizeTranscript(rawTranscript: unknown, fallback: string): string {
  if (typeof rawTranscript !== 'string') return fallback;
  const cleaned = rawTranscript.trim();
  if (!cleaned) return fallback;

  const lower = cleaned.toLowerCase();
  // Guard against any lightweight model accidentally echoing system prompt or context JSON
  if (
    lower.includes('todaydate') ||
    lower.includes('activetaskscount') ||
    lower.includes('dengarkan audio') ||
    lower.includes('transkripsikan') ||
    lower.includes('toolcalls') ||
    cleaned.startsWith('{')
  ) {
    return fallback;
  }

  return cleaned.slice(0, 300);
}

async function handleTtsRequest(
  text: string,
  voiceName: string,
  geminiApiKey: string
): Promise<Response> {
  const cleanText = String(text || '').trim().slice(0, 420);
  if (!cleanText) {
    return jsonResponse({ error: 'Missing text for TTS' }, 400);
  }

  const ttsModels = ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts'];
  // Leda = official Google Youthful voice (much brighter & cuter for Aiko mascot than adult Aoede)
  const selectedVoice = voiceName || 'Leda';
  const mascotStyle =
    'Cute, youthful, bubbly, cheerful cartoon mascot sidekick voice with playful energy, smiling bright tone, friendly casual Indonesian delivery';

  for (const ttsModel of ttsModels) {
    const ttsUrl = `https://generativelanguage.googleapis.com/v1beta/models/${ttsModel}:generateContent?key=${geminiApiKey}`;

    // Try with Gemini 3.8 TTS native speechMetadata.style first; fall back cleanly to plain payload if 400
    const payloads = [
      {
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: cleanText,
                speechMetadata: { style: mascotStyle },
              },
            ],
          },
        ],
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: selectedVoice },
            },
          },
        },
      },
      {
        contents: [{ parts: [{ text: cleanText }] }],
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: selectedVoice },
            },
          },
        },
      },
    ];

    for (const payload of payloads) {
      try {
        const res = await fetch(ttsUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(12000),
        });

        if (!res.ok) {
          // If 400 on speechMetadata payload, try plain payload immediately
          if (res.status === 400) continue;
          if ([404, 429, 500, 502, 503, 504].includes(res.status)) break;
          return jsonResponse({ error: `TTS HTTP ${res.status}`, model: ttsModel }, 502);
        }

        const data = await res.json();
        const parts = data?.candidates?.[0]?.content?.parts || [];
        const audioPart = parts.find((p: any) => p?.inlineData?.data);
        const inlineData = audioPart?.inlineData;
        if (!inlineData?.data) continue;

        const rawMime = String(inlineData.mimeType || 'audio/L16;rate=24000');
        const lowerMime = rawMime.toLowerCase();

        if (lowerMime.includes('l16') || lowerMime.includes('pcm')) {
          const rateMatch = rawMime.match(/rate=(\d+)/i);
          const baseRate = rateMatch ? parseInt(rateMatch[1], 10) : 24000;
          // Subtle +8% bright mascot lift (~1.3 semitones) for an unmistakable cute mascot timbre without chipmunk distortion
          const mascotSampleRate = Math.round(baseRate * 1.08);
          const wavBase64 = wrapPcm16Base64AsWav(inlineData.data, mascotSampleRate, 1);
          return jsonResponse({
            audioBase64: wavBase64,
            mimeType: 'audio/wav',
            model: ttsModel,
            voiceName: selectedVoice,
          });
        }

        return jsonResponse({
          audioBase64: inlineData.data,
          mimeType: rawMime.split(';')[0],
          model: ttsModel,
          voiceName: selectedVoice,
        });
      } catch {
        break;
      }
    }
  }

  return jsonResponse({ code: 'TTS_UNAVAILABLE', error: 'Layanan suara Aiko sedang sibuk.' }, 503);
}

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return jsonResponse({ error: 'Unauthorized' }, 401);
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') || '';
    const geminiApiKey = Deno.env.get('GEMINI_API_KEY') || '';
    const geminiModel = Deno.env.get('GEMINI_MODEL_ID') || 'gemini-3.8-flash';

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return jsonResponse({ error: 'Unauthorized' }, 401);
    }

    if (!geminiApiKey) {
      return jsonResponse(
        {
          code: 'MISSING_GEMINI_KEY',
          error: 'GEMINI_API_KEY not configured',
        },
        503
      );
    }

    const body = await req.json();

    // Branch 1: Natural Indonesian Neural Text-to-Speech (Aiko Youthful Mascot Voice via Leda)
    if (body?.action === 'tts') {
      return await handleTtsRequest(body.text, body.voiceName || 'Leda', geminiApiKey);
    }

    // Branch 2: Voice / Text Command Understanding (Aiko Persona + Multi-Turn Memory + Edit Tools)
    const { transcript, audioBase64, audioMimeType, contextSnapshot, conversationHistory } = body;

    if (!transcript && !audioBase64) {
      return jsonResponse({ error: 'Missing transcript or audioBase64' }, 400);
    }

    const contextSummary = JSON.stringify(contextSnapshot || {});

    const systemPrompt = `Kamu adalah Aiko, maskot dan asisten belajar AI Indonesia yang ceria, santai, akrab seperti teman sekelas, dan selalu siap membantu mengatur semua aktivitas belajar pengguna.
Konteks aplikasi saat ini (HANYA untuk referensi internal, JANGAN pernah disalin ke field transcript):
${contextSummary}

Balas HANYA dalam format JSON valid dengan struktur:
{
  "transcript": "transkrip persis ucapan suara pengguna dalam bahasa Indonesia (jika audio tidak jelas/hening, isi string kosong \"\")",
  "replyText": "balasan singkat bergaya Aiko yang ceria, santai, dan natural dalam bahasa Indonesia (maksimal 2 kalimat, tanpa emoji, tanpa markdown)",
  "toolCalls": [
    {
      "tool": "add_schedule | update_schedule | create_task | update_task | complete_task | create_exam | update_exam | add_note | start_focus | pause_focus | reset_focus | delete_task | delete_schedule | delete_exam | query_summary | navigate_to",
      "args": { ... },
      "riskLevel": "low | medium | high",
      "label": "label singkat aksi"
    }
  ]
}

Aturan PENTING:
- Kamu adalah Aiko! Gunakan gaya bicara santai, ceria, dan bersahabat (misal pakai "aku/kamu", "Sip!", "Oke beres!", "Yuk!"), tapi tetap jelas dan ringkas.
- Manfaatkan riwayat percakapan sebelumnya jika pengguna menyambung perintah (misal "eh ganti jadi jam 10 aja" atau "pindah ke hari Rabu" merujuk pada item yang baru dibahas).
- Field "transcript" HANYA boleh berisi kata-kata yang benar-benar diucapkan pengguna. DILARANG menyalin instruksi atau JSON konteks ke "transcript".
- Jika audio hening atau tidak jelas, isi "transcript": "", "toolCalls": [], dan minta pengguna mengulanginya dengan santai di "replyText".

Panduan args:
- add_schedule: { subjectName, dayOfWeek ("Senin".."Minggu"), startTime ("HH:mm"), endTime ("HH:mm"), room?, specificDate? ("YYYY-MM-DD" hanya jika untuk satu tanggal spesifik) } (riskLevel: "medium")
- update_schedule: { id?, query, newSubjectName?, dayOfWeek?, startTime?, endTime?, room?, specificDate? } (riskLevel: "medium")
- create_task: { title, deadlineDate ("YYYY-MM-DD"), deadlineTime? ("HH:mm"), priority ("low"|"normal"|"urgent"), subjectName?, autoSubtasks: true } (riskLevel: "medium")
- update_task: { id?, query, newTitle?, deadlineDate?, deadlineTime?, priority? } (riskLevel: "medium")
- complete_task: { query } (riskLevel: "medium")
- create_exam: { title, examDate ("YYYY-MM-DD"), subjectName? } (riskLevel: "medium")
- update_exam: { id?, query, newTitle?, examDate? } (riskLevel: "medium")
- add_note: { content, date ("YYYY-MM-DD"), subjectName? } (riskLevel: "medium")
- start_focus: { minutes (1-180) } (riskLevel: "low")
- pause_focus / reset_focus: {} (riskLevel: "low")
- delete_task / delete_schedule / delete_exam: { query, dayOfWeek? } (riskLevel: "high" WAJIB)
- query_summary: { topic ("all"|"schedules"|"tasks"|"exams"), dayOfWeek? } (riskLevel: "low")
- navigate_to: { tab ("Beranda"|"Jadwal"|"Fokus"|"Profil") } (riskLevel: "low")
- Untuk obrolan santai atau pertanyaan belajar biasa (tutor Q&A), jawab langsung dengan gaya Aiko di replyText dan toolCalls: [].`;

    const contents: any[] = [];
    if (Array.isArray(conversationHistory)) {
      for (const turn of conversationHistory.slice(-6)) {
        if (turn && typeof turn.text === 'string' && turn.text.trim()) {
          contents.push({
            role: turn.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: turn.text.trim().slice(0, 300) }],
          });
        }
      }
    }

    const currentParts: any[] = [];
    if (audioBase64) {
      const rawMime = String(audioMimeType || 'audio/webm').split(';')[0].trim().toLowerCase();
      const cleanMime = rawMime === 'audio/mp4' ? 'audio/m4a' : rawMime;
      currentParts.push({
        inline_data: {
          mime_type: cleanMime,
          data: audioBase64,
        },
      });
      currentParts.push({
        text: 'Transkripsikan ucapan di audio tersebut dan eksekusi perintahnya sesuai format JSON.',
      });
    } else {
      currentParts.push({
        text: String(transcript),
      });
    }
    contents.push({ role: 'user', parts: currentParts });

    const candidateModels = Array.from(
      new Set([geminiModel, 'gemini-3.6-flash', 'gemini-3.5-flash-lite'])
    );

    let lastStatus = 502;
    let lastErrorSummary = 'Semua model Gemini sedang sibuk sementara.';

    for (const modelId of candidateModels) {
      const generationConfig: Record<string, unknown> = {
        responseMimeType: 'application/json',
        temperature: 0.15,
        maxOutputTokens: 1024,
      };
      if (modelId.startsWith('gemini-3')) {
        generationConfig.thinkingConfig = { thinkingLevel: 'low' };
      }

      const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent?key=${geminiApiKey}`;
      let geminiRes: Response;
      try {
        geminiRes = await fetch(geminiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            system_instruction: { parts: [{ text: systemPrompt }] },
            contents,
            generationConfig,
          }),
          signal: AbortSignal.timeout(14000),
        });
      } catch (fetchErr: any) {
        lastStatus = 504;
        lastErrorSummary = fetchErr?.message || `Timeout on ${modelId}`;
        continue;
      }

      if (!geminiRes.ok) {
        lastStatus = geminiRes.status;
        const errBody = await geminiRes.text().catch(() => '');
        lastErrorSummary = `Gemini ${modelId} HTTP ${geminiRes.status}: ${errBody.slice(0, 180)}`;
        if ([404, 429, 500, 502, 503, 504].includes(geminiRes.status)) {
          continue;
        }
        return jsonResponse(
          {
            code: 'GEMINI_ERROR',
            error: `Gemini HTTP ${geminiRes.status}`,
            detail: errBody.slice(0, 240),
            model: modelId,
          },
          502
        );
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
      const parsed = JSON.parse(rawText);

      const safeTranscript = sanitizeTranscript(
        parsed?.transcript,
        audioBase64 ? '(Perintah Suara)' : String(transcript || '')
      );

      return jsonResponse({
        ...parsed,
        transcript: safeTranscript,
        model: modelId,
      });
    }

    return jsonResponse(
      {
        code: lastStatus === 429 ? 'GEMINI_RATE_LIMIT' : 'GEMINI_OVERLOADED',
        error:
          lastStatus === 429
            ? 'Kuota permintaan Gemini AI tercapai sementara. Coba lagi dalam beberapa saat.'
            : 'Server Gemini AI sedang mengalami lonjakan trafik tinggi (503). Coba tahan mikrofon dan bicara lagi beberapa detik lagi.',
        detail: lastErrorSummary,
        triedModels: candidateModels,
      },
      lastStatus === 429 ? 429 : 503
    );
  } catch (err: any) {
    return jsonResponse({ error: err?.message || 'Internal Server Error' }, 500);
  }
});
