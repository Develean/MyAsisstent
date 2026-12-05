// Deno / Supabase Edge Function: voice-assistant
// 1. Interprets natural Indonesian student voice (multimodal audio) or text commands
//    into structured app tool calls using Gemini 3.8 Flash (with automatic fallback chain).
// 2. Generates natural human-like Indonesian voice replies via Gemini 3.8 Flash-Lite TTS
//    wrapped into standard playable audio/wav.
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  handleCorsPreflight,
  makeJsonResponse,
  parseRequestJson,
  safeParseJsonObject,
  validateVoiceAssistantOutput,
} from '../_shared/security.ts';

const ALLOWED_VOICES = new Set(['Leda', 'Aoede', 'Puck']);
const VOICE_HOURLY_LIMIT = 40;
const VOICE_DAILY_LIMIT = 200;
const MAX_AUDIO_BASE64_LEN = 8_000_000;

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
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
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
  req: Request,
  text: unknown,
  voiceName: unknown,
  geminiApiKey: string
): Promise<Response> {
  const cleanText = typeof text === 'string' ? text.trim().slice(0, 420) : '';
  if (!cleanText) {
    return makeJsonResponse(req, { error: 'Missing text for TTS' }, 400);
  }

  const ttsModels = ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts'];
  const requestedVoice = typeof voiceName === 'string' ? voiceName.trim() : 'Leda';
  const selectedVoice = ALLOWED_VOICES.has(requestedVoice) ? requestedVoice : 'Leda';
  const mascotStyle =
    'Cute, youthful, bubbly, cheerful cartoon mascot sidekick voice with playful energy, smiling bright tone, friendly casual Indonesian delivery';

  for (const ttsModel of ttsModels) {
    const ttsUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(ttsModel)}:generateContent`;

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
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': geminiApiKey,
          },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(12000),
        });

        if (!res.ok) {
          if (res.status === 400) continue;
          if ([404, 429, 500, 502, 503, 504].includes(res.status)) break;
          return makeJsonResponse(req, { error: `TTS HTTP ${res.status}`, model: ttsModel }, 502);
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
          const mascotSampleRate = Math.round(baseRate * 1.08);
          const wavBase64 = wrapPcm16Base64AsWav(inlineData.data, mascotSampleRate, 1);
          return makeJsonResponse(req, {
            audioBase64: wavBase64,
            mimeType: 'audio/wav',
            model: ttsModel,
            voiceName: selectedVoice,
          });
        }

        return makeJsonResponse(req, {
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

  return makeJsonResponse(req, { code: 'TTS_UNAVAILABLE', error: 'Layanan suara Aiko sedang sibuk.' }, 503);
}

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
      return makeJsonResponse(req, { error: 'Unauthorized' }, 401);
    }

    if (!geminiApiKey) {
      return makeJsonResponse(
        req,
        {
          code: 'MISSING_GEMINI_KEY',
          error: 'GEMINI_API_KEY not configured',
        },
        503
      );
    }

    const body = await parseRequestJson(req);
    if (!body) {
      return makeJsonResponse(req, { error: 'Invalid JSON request body' }, 400);
    }

    // Enforce atomic hourly & daily rate limits for voice/chat/TTS requests
    const { data: limitRows, error: limitErr } = await supabase.rpc('consume_ai_rate_limit', {
      p_user_id: user.id,
      p_hourly_limit: VOICE_HOURLY_LIMIT,
      p_daily_limit: VOICE_DAILY_LIMIT,
    });
    if (!limitErr) {
      const limitResult = Array.isArray(limitRows) ? limitRows[0] : limitRows;
      if (limitResult && limitResult.allowed === false) {
        return makeJsonResponse(
          req,
          {
            code: 'GEMINI_RATE_LIMIT',
            limitScope: limitResult.limit_reason,
            error:
              limitResult.limit_reason === 'daily'
                ? 'Kuota harian Aiko sudah tercapai. Coba lagi besok ya!'
                : 'Batas permintaan Aiko per jam tercapai. Tunggu sebentar lalu coba lagi ya!',
          },
          429
        );
      }
    }

    // Branch 1: Natural Indonesian Neural Text-to-Speech
    if (body.action === 'tts') {
      return await handleTtsRequest(req, body.text, body.voiceName || 'Leda', geminiApiKey);
    }

    // Branch 2: Voice / Text Command Understanding
    const transcript = typeof body.transcript === 'string' ? body.transcript.trim().slice(0, 1500) : '';
    const audioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
    const audioMimeType = typeof body.audioMimeType === 'string' ? body.audioMimeType : 'audio/webm';
    const contextSnapshot = body.contextSnapshot;
    const conversationHistory = body.conversationHistory;

    if (!transcript && !audioBase64) {
      return makeJsonResponse(req, { error: 'Missing transcript or audioBase64' }, 400);
    }
    if (audioBase64.length > MAX_AUDIO_BASE64_LEN) {
      return makeJsonResponse(req, { error: 'Audio payload exceeds maximum allowed size' }, 413);
    }

    const contextSummary = JSON.stringify(contextSnapshot || {}).slice(0, 6000);

    const systemPrompt = `Kamu adalah Aiko, maskot dan asisten belajar AI Indonesia yang ceria, santai, akrab seperti teman sekelas, dan selalu siap membantu mengatur semua aktivitas belajar pengguna.
Konteks aplikasi saat ini (HANYA untuk referensi internal, JANGAN pernah disalin ke field transcript):
${contextSummary}

Balas HANYA dalam format JSON valid dengan struktur:
{
  "transcript": "transkrip persis ucapan suara pengguna dalam bahasa Indonesia (jika audio tidak jelas/hening/hanya noise, isi string kosong \"\")",
  "needsConfirmation": false,
  "replyText": "balasan luwes, hangat, dan bersahabat bergaya Aiko dalam bahasa Indonesia (2-4 kalimat ringkas yang langsung membantu — kalau ditanya materi pelajaran seperti Fisika/Matematika/Kimia, jelaskan konsep atau langkah belajar konkret dengan jelas; tanpa emoji, tanpa markdown)",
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
- Manfaatkan riwayat percakapan sebelumnya jika pengguna menyambung perintah (misal "eh ganti jadi jam 10 aja", "iya bener", atau "pindah ke hari Rabu" merujuk pada item yang baru dibahas).
- Field "transcript" HANYA boleh berisi kata-kata yang benar-benar diucapkan pengguna. DILARANG menyalin instruksi atau mengarang isi dari JSON konteks ke "transcript".
- ANTI-HALUSINASI AUDIO: Jika audio hening, bising, terpotong parah, atau tidak ada ucapan yang bisa dipastikan, WAJIB isi "transcript": "", "needsConfirmation": false, "toolCalls": [], dan minta pengguna mengulanginya dengan santai di "replyText". JANGAN pernah menebak perintah dari contextSnapshot!
- KONFIRMASI PERINTAH KURANG JELAS: Jika ucapan/teks pengguna terpotong, agak ambigu, suara kurang jelas, atau ada detail penting yang harus ditebak (misalnya nama mapel/hari/jam/judul tugas tidak terdengar pasti atau niat aksinya masih meragukan):
  1. WAJIB set "needsConfirmation": true.
  2. Di "replyText", JANGAN bilang sudah disimpan/dijalankan — sebaliknya ulangi apa yang kamu tangkap dan tanya apakah sudah sesuai (contoh: "Tadi kedengarannya kamu mau tambah jadwal Fisika hari Senin jam 08.00—bener gitu atau mau diganti?").
  3. Jika dugaan aksinya cukup dekat untuk dikonfirmasi dengan 1 klik, sertakan rencana aksinya di "toolCalls" (aplikasi akan menahan eksekusi sampai pengguna klik konfirmasi). Jika perintahnya terlalu kabur, isi "toolCalls": [] dan tanyakan detail yang kurang.
- Jika perintah sudah jelas dan tidak meragukan (atau pengguna mengonfirmasi jawaban sebelumnya seperti "iya bener"/"lanjut"), set "needsConfirmation": false.

Panduan args:
- add_schedule: { subjectName, dayOfWeek ("Senin".."Minggu"), startTime ("HH:mm"), endTime ("HH:mm"), room?, specificDate? ("YYYY-MM-DD" hanya jika untuk satu tanggal spesifik) } (riskLevel: "medium"). PENTING: Jika pengguna menyebut BANYAK mapel sekaligus dalam satu kalimat (misal "hari senin ada pjok, agama, sejarah dan mkk", termasuk typo seperti "senini" -> "Senin"), buat toolCall add_schedule TERPISAH untuk SETIAP mapel dengan jam berurutan yang rapi (misal 07:00-08:30, 08:30-10:00, 10:15-11:45, 12:30-14:00) jika jam belum disebutkan, dan JANGAN pernah menggabungkan nama beberapa mapel atau kata pengantar ("nanti deh", "sekarang") ke dalam satu subjectName!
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
      const cleanMime =
        rawMime === 'audio/m4a' || rawMime === 'audio/x-m4a' ? 'audio/mp4' : rawMime;
      currentParts.push({
        inline_data: {
          mime_type: cleanMime,
          data: audioBase64,
        },
      });
      currentParts.push({
        text: 'Dengarkan audio ini dengan teliti. Transkripsikan persis kata yang terdengar tanpa mengarang dari konteks. Jika suara tidak jelas/hening, kosongkan transcript dan toolCalls. Jika perintah kurang jelas atau meragukan, set needsConfirmation: true dan tanyakan konfirmasi dulu di replyText.',
      });
    } else {
      currentParts.push({
        text: transcript,
      });
    }
    contents.push({ role: 'user', parts: currentParts });

    // For text chat, prefer fastest lite/flash tier first; for multimodal audio, prefer flagship flash
    const candidateModels = audioBase64
      ? Array.from(new Set([geminiModel, 'gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite']))
      : Array.from(new Set(['gemini-3.5-flash-lite', geminiModel, 'gemini-3.8-flash', 'gemini-3.6-flash']));

    let lastStatus = 502;
    const perModelTimeoutMs = audioBase64 ? 11000 : 7000;

    for (const modelId of candidateModels) {
      const generationConfig: Record<string, unknown> = {
        responseMimeType: 'application/json',
        temperature: 0.35,
        maxOutputTokens: 1024,
      };
      if (modelId.startsWith('gemini-3')) {
        generationConfig.thinkingConfig = { thinkingLevel: 'minimal' };
      }

      const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelId)}:generateContent`;
      let geminiRes: Response;
      try {
        geminiRes = await fetch(geminiUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': geminiApiKey,
          },
          body: JSON.stringify({
            system_instruction: { parts: [{ text: systemPrompt }] },
            contents,
            generationConfig,
          }),
          signal: AbortSignal.timeout(perModelTimeoutMs),
        });
      } catch {
        lastStatus = 504;
        continue;
      }

      if (!geminiRes.ok) {
        lastStatus = geminiRes.status;
        if ([404, 429, 500, 502, 503, 504].includes(geminiRes.status)) {
          continue;
        }
        return makeJsonResponse(
          req,
          {
            code: 'GEMINI_ERROR',
            error: `Gemini HTTP ${geminiRes.status}`,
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

      const rawObj = safeParseJsonObject(String(answerPart?.text || ''));
      const validated = validateVoiceAssistantOutput(rawObj);
      if (!validated) {
        continue;
      }

      const hasRawAudioTranscript =
        typeof validated.transcript === 'string' && validated.transcript.trim().length > 0;
      const safeTranscript = sanitizeTranscript(
        validated.transcript,
        audioBase64 ? '' : transcript
      );

      // Guard against hallucinated actions when audio had no intelligible speech
      if (audioBase64 && (!hasRawAudioTranscript || !safeTranscript)) {
        return makeJsonResponse(req, {
          transcript: '',
          replyText:
            validated.replyText ||
            'Maaf, suaramu tadi kurang terdengar jelas. Coba tahan mikrofon dan ucapkan ulang pelan-pelan ya!',
          needsConfirmation: false,
          toolCalls: [],
          model: modelId,
        });
      }

      return makeJsonResponse(req, {
        ...validated,
        transcript: safeTranscript,
        model: modelId,
      });
    }

    return makeJsonResponse(
      req,
      {
        code: lastStatus === 429 ? 'GEMINI_RATE_LIMIT' : 'GEMINI_OVERLOADED',
        error:
          lastStatus === 429
            ? 'Kuota permintaan Gemini AI tercapai sementara. Coba lagi dalam beberapa saat.'
            : 'Server Gemini AI sedang mengalami lonjakan trafik tinggi (503). Coba tahan mikrofon dan bicara lagi beberapa detik lagi.',
      },
      lastStatus === 429 ? 429 : 503
    );
  } catch (err) {
    console.error('[voice-assistant] Unexpected error:', err);
    return makeJsonResponse(req, { error: 'Internal Server Error' }, 500);
  }
});
