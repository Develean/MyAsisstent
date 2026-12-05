/**
 * Pure TypeScript AI Voice Command types, tool definitions, and deterministic Indonesian NLP parser.
 * Works 100% offline/locally AND validates structured actions returned by Gemini Cloud AI.
 */

export type AiVoiceToolName =
  | 'add_schedule'
  | 'update_schedule'
  | 'create_task'
  | 'update_task'
  | 'complete_task'
  | 'create_exam'
  | 'update_exam'
  | 'add_note'
  | 'start_focus'
  | 'pause_focus'
  | 'reset_focus'
  | 'delete_task'
  | 'delete_schedule'
  | 'delete_exam'
  | 'query_summary'
  | 'navigate_to';

export interface ConversationTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface AiVoiceToolCall {
  tool: AiVoiceToolName;
  args: Record<string, any>;
  riskLevel: 'low' | 'medium' | 'high';
  label: string;
}

export interface ParsedVoiceIntent {
  transcript?: string;
  replyText: string;
  toolCalls: AiVoiceToolCall[];
  usedCloudAi?: boolean;
  model?: string;
}

const INDONESIAN_DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

const MONTH_MAP: Record<string, number> = {
  januari: 1, jan: 1,
  februari: 2, feb: 2,
  maret: 3, mar: 3,
  april: 4, apr: 4,
  mei: 5,
  juni: 6, jun: 6,
  juli: 7, jul: 7,
  agustus: 8, agt: 8, agu: 8,
  september: 9, sep: 9, sept: 9,
  oktober: 10, okt: 10,
  november: 11, nov: 11,
  desember: 12, des: 12,
};

const pad2 = (n: number) => String(n).padStart(2, '0');

const formatDateYYYYMMDD = (d: Date): string =>
  `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

const addDays = (base: Date, days: number): Date => {
  const next = new Date(base.getTime());
  next.setDate(next.getDate() + days);
  return next;
};

/**
 * Extracts Indonesian day of week (Senin..Minggu) from a voice transcript.
 */
export const extractDayOfWeek = (text: string, now: Date = new Date()): string | null => {
  const lower = text.toLowerCase();
  if (lower.includes('hari ini')) return INDONESIAN_DAYS[now.getDay()];
  if (lower.includes('besok')) return INDONESIAN_DAYS[addDays(now, 1).getDay()];
  if (lower.includes('lusa')) return INDONESIAN_DAYS[addDays(now, 2).getDay()];

  for (const day of INDONESIAN_DAYS) {
    const regex = new RegExp(`\\b${day.toLowerCase()}\\b`, 'i');
    if (regex.test(lower)) return day;
  }
  return null;
};

/**
 * Extracts YYYY-MM-DD target date from Indonesian natural language ("besok", "lusa", "3 hari lagi", "5 Desember", "2026-12-05", "Jumat").
 */
export const extractTargetDate = (text: string, now: Date = new Date()): string | null => {
  const lower = text.toLowerCase();

  const isoMatch = lower.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (isoMatch) return isoMatch[1];

  if (lower.includes('hari ini')) return formatDateYYYYMMDD(now);
  if (lower.includes('besok')) return formatDateYYYYMMDD(addDays(now, 1));
  if (lower.includes('lusa')) return formatDateYYYYMMDD(addDays(now, 2));

  const inDaysMatch = lower.match(/(\d+)\s*hari\s*(lagi|ke\s*depan)/i);
  if (inDaysMatch) {
    const offset = Math.min(365, Math.max(0, parseInt(inDaysMatch[1], 10)));
    return formatDateYYYYMMDD(addDays(now, offset));
  }

  const inWeeksMatch = lower.match(/(\d+|se)\s*minggu\s*(lagi|depan)/i);
  if (inWeeksMatch) {
    const weeks = inWeeksMatch[1] === 'se' ? 1 : Math.min(52, parseInt(inWeeksMatch[1], 10));
    return formatDateYYYYMMDD(addDays(now, weeks * 7));
  }
  if (lower.includes('minggu depan')) {
    return formatDateYYYYMMDD(addDays(now, 7));
  }

  // "5 Desember", "tanggal 12 Nov 2026"
  const monthNames = Object.keys(MONTH_MAP).join('|');
  const dmRegex = new RegExp(`\\b(\\d{1,2})\\s+(${monthNames})(?:\\s+(\\d{4}))?\\b`, 'i');
  const dmMatch = lower.match(dmRegex);
  if (dmMatch) {
    const day = parseInt(dmMatch[1], 10);
    const month = MONTH_MAP[dmMatch[2].toLowerCase()];
    let year = dmMatch[3] ? parseInt(dmMatch[3], 10) : now.getFullYear();
    const candidate = new Date(year, month - 1, day);
    if (!dmMatch[3] && candidate < new Date(now.getFullYear(), now.getMonth(), now.getDate())) {
      year += 1;
    }
    if (day >= 1 && day <= 31 && month >= 1 && month <= 12) {
      return `${year}-${pad2(month)}-${pad2(day)}`;
    }
  }

  // Day name -> next occurrence of that day
  for (let i = 0; i < INDONESIAN_DAYS.length; i++) {
    const day = INDONESIAN_DAYS[i];
    const regex = new RegExp(`\\b${day.toLowerCase()}\\b`, 'i');
    if (regex.test(lower)) {
      const currentIdx = now.getDay();
      let diff = i - currentIdx;
      if (diff <= 0) diff += 7;
      return formatDateYYYYMMDD(addDays(now, diff));
    }
  }

  return null;
};

const normalizeHour = (hourRaw: number, minRaw: number, period?: string): string => {
  let h = hourRaw;
  const p = (period || '').toLowerCase();
  if ((p === 'sore' || p === 'malam' || p === 'pm') && h >= 1 && h <= 11) {
    h += 12;
  } else if (p === 'siang' && h >= 1 && h <= 4) {
    h += 12;
  } else if (p === 'pagi' && h === 12) {
    h = 0;
  }
  h = Math.max(0, Math.min(23, h));
  const m = Math.max(0, Math.min(59, minRaw));
  return `${pad2(h)}:${pad2(m)}`;
};

const addMinutesToTime = (hhmm: string, deltaMins: number): string => {
  const [h, m] = hhmm.split(':').map(Number);
  const total = Math.min(23 * 60 + 55, (h || 0) * 60 + (m || 0) + deltaMins);
  return `${pad2(Math.floor(total / 60))}:${pad2(total % 60)}`;
};

/**
 * Extracts start & optional end time from Indonesian phrases:
 * "jam 08.00 sampai 09.30", "pukul 10:00-11:30", "jam 3 sore", "jam 14.15"
 */
export const extractTimeRange = (
  text: string
): { startTime: string; endTime: string } | null => {
  // Range: "08:00 - 09:30" or "jam 8 sampai jam 10" or "jam 08.00 hingga 09.30"
  const rangeRegex =
    /(?:jam|pukul)?\s*(\d{1,2})(?:[:.](\d{2}))?\s*(pagi|siang|sore|malam|am|pm)?\s*(?:-|sampai|hingga|sd|s\.d\.?|ke)\s*(?:jam|pukul)?\s*(\d{1,2})(?:[:.](\d{2}))?\s*(pagi|siang|sore|malam|am|pm)?/i;
  const rangeMatch = text.match(rangeRegex);
  if (rangeMatch) {
    const startH = parseInt(rangeMatch[1], 10);
    const startM = rangeMatch[2] ? parseInt(rangeMatch[2], 10) : 0;
    const endH = parseInt(rangeMatch[4], 10);
    const endM = rangeMatch[5] ? parseInt(rangeMatch[5], 10) : 0;
    const period = rangeMatch[6] || rangeMatch[3];
    if (startH <= 23 && endH <= 23) {
      const startTime = normalizeHour(startH, startM, rangeMatch[3] || period);
      const endTime = normalizeHour(endH, endM, period);
      return { startTime, endTime };
    }
  }

  // Single time: "jam 08.00", "pukul 3 sore", "jam 19:30"
  const singleRegex = /(?:jam|pukul)\s*(\d{1,2})(?:[:.](\d{2}))?\s*(pagi|siang|sore|malam|am|pm)?/i;
  const singleMatch = text.match(singleRegex);
  if (singleMatch) {
    const h = parseInt(singleMatch[1], 10);
    const m = singleMatch[2] ? parseInt(singleMatch[2], 10) : 0;
    if (h <= 23) {
      const startTime = normalizeHour(h, m, singleMatch[3]);
      return { startTime, endTime: addMinutesToTime(startTime, 90) };
    }
  }

  return null;
};

const extractRoom = (text: string): string => {
  const match = text.match(/\b(?:di\s+)?(?:ruang(?:an)?|kelas|lab)\s+([a-z0-9\-\s]{1,20})/i);
  if (!match) return '';
  return match[1]
    .replace(/\b(hari|jam|pukul|sampai|mulai|pada|dengan|dan)\b.*$/i, '')
    .trim();
};

const cleanEntityPhrase = (raw: string): string => {
  return raw
    .replace(
      /\b(?:hari\s+(?:ini|senin|selasa|rabu|kamis|jumat|sabtu|minggu)|senin|selasa|rabu|kamis|jumat|sabtu|minggu|besok|lusa|minggu\s+depan)\b/gi,
      ' '
    )
    .replace(
      /\b(?:jam|pukul)\s*\d{1,2}(?:[:.]\d{2})?\s*(?:pagi|siang|sore|malam|am|pm)?(?:\s*(?:-|sampai|hingga|sd|s\.d\.?|ke)\s*(?:jam|pukul)?\s*\d{1,2}(?:[:.]\d{2})?\s*(?:pagi|siang|sore|malam|am|pm)?)?/gi,
      ' '
    )
    .replace(/\b\d{1,2}[:.]\d{2}\s*-\s*\d{1,2}[:.]\d{2}\b/gi, ' ')
    .replace(/\b(?:di\s+)?(?:ruang(?:an)?|lab)\s+[a-z0-9\-]+/gi, ' ')
    .replace(/\b(?:deadline|kumpul(?:kan)?|pengumpulan|tenggat|tanggal|pada|di|untuk)\b/gi, ' ')
    .replace(/\b(?:prioritas\s+(?:tinggi|mendesak|urgent|penting|normal|rendah|santai)|mendesak|urgent)\b/gi, ' ')
    .replace(/\b\d+\s*hari\s*(?:lagi|ke\s*depan)\b/gi, ' ')
    .replace(/\b\d{4}-\d{2}-\d{2}\b/g, ' ')
    .replace(
      new RegExp(`\\b\\d{1,2}\\s+(?:${Object.keys(MONTH_MAP).join('|')})(?:\\s+\\d{4})?\\b`, 'gi'),
      ' '
    )
    .replace(/\s+/g, ' ')
    .trim();
};

const toTitleCase = (s: string): string =>
  s
    .split(' ')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

const SUBJECT_STUDY_TIPS: Array<{
  keywords: string[];
  label: string;
  tip: string;
}> = [
  {
    keywords: ['fisika', 'physics', 'gerak', 'gaya', 'newton', 'energi', 'listrik', 'gelombang', 'optik'],
    label: 'Fisika',
    tip: 'Yuk kita taklukin Fisika bareng! Mulai dari 3 langkah cepat: (1) pahami konsep & satuan dasarnya dulu sebelum hafal rumus, (2) gambar sketsa/diagram gaya untuk tiap soal cerita, dan (3) kerjain 3 soal bertahap dari mudah ke sedang. Bab apa yang lagi kamu pelajari? Atau mau aku mulai timer fokus 25 menit?',
  },
  {
    keywords: ['matematika', 'mtk', 'math', 'kalkulus', 'aljabar', 'trigonometri', 'integral', 'turunan', 'matriks', 'peluang'],
    label: 'Matematika',
    tip: 'Siap bantuin Matematika! Cara paling efektif: (1) catat 1 contoh soal + langkahnya di kertas kosong, (2) tutup solusinya lalu coba kerjain ulang sendiri, dan (3) latihan 3–5 soal variasi biar polanya nempel. Lagi bahas bab apa nih? Mau sekalian mulai fokus 25 menit?',
  },
  {
    keywords: ['kimia', 'chemistry', 'stoikiometri', 'mol', 'reaksi', 'asam', 'basa', 'organik', 'periodik'],
    label: 'Kimia',
    tip: 'Ayo bedah Kimia santai aja! Coba urutan ini: (1) pahami pola reaksi & tabel periodiknya dulu, (2) latihan penyetaraan reaksi & konversi mol pelan-pelan, lalu (3) rangkum 5 rumus inti di satu halaman. Bab Kimia mana yang lagi bikin bingung?',
  },
  {
    keywords: ['biologi', 'biology', 'sel', 'genetika', 'anatomi', 'ekosistem', 'metabolisme'],
    label: 'Biologi',
    tip: 'Buat Biologi biar cepat nempel tanpa hafalan kaku: (1) bikin peta konsep alur prosesnya, (2) pakai singkatan unik buat istilah Latin, dan (3) jelasin ulang materinya pakai bahasamu sendiri dalam 2 menit. Mau fokus bahas bab Biologi apa hari ini?',
  },
  {
    keywords: ['inggris', 'english', 'grammar', 'tenses', 'vocab', 'reading'],
    label: 'Bahasa Inggris',
    tip: 'Yuk latihan Bahasa Inggris! Coba baca 1 paragraf pendek, tandai 5 kosakata baru, lalu buat 1 kalimat sendiri dari tiap kata itu. Kalau mau sekalian set timer fokus 20 menit, tinggal bilang ya!',
  },
  {
    keywords: ['sejarah', 'ekonomi', 'geografi', 'sosiologi', 'pkn', 'indo', 'indonesia'],
    label: 'materi ini',
    tip: 'Biar gampang ingat materi bacaan: pakai teknik 5W+1H, bikin timeline singkat poin-poin penting, lalu uji diri sendiri tanpa lihat catatan. Mau aku mulai sesi fokus 25 menit biar makin konsen?',
  },
  {
    keywords: ['informatika', 'komputer', 'coding', 'pemrograman', 'algoritma', 'python', 'javascript'],
    label: 'Informatika',
    tip: 'Untuk Informatika/coding, paling cepat langsung praktik: baca 1 konsep, tulis kode mini 10–15 baris, lalu ubah-ubah inputnya biar paham cara kerjanya. Lagi belajar topik apa nih?',
  },
];

const tryBuildNaturalConversationReply = (raw: string, lower: string): ParsedVoiceIntent | null => {
  // Greetings
  if (/^(?:halo|hai|hi|hello|hey|pagi|selamat\s+(?:pagi|siang|sore|malam)|assalamualaikum|p|yo)\b[!.?,\s]*(?:aiko)?[!.?,\s]*$/i.test(raw)) {
    return {
      replyText: 'Hai! Aku Aiko, siap nemenin kamu belajar hari ini. Mau cek jadwal, catat tugas, mulai fokus, atau bahas materi pelajaran nih?',
      toolCalls: [],
    };
  }

  // Gratitude / Acknowledgement
  if (/^(?:makasih|terima\s*kasih|thanks|thank\s*you|thx|sip|oke|ok|mantap|keren)\b/i.test(lower)) {
    return {
      replyText: 'Sama-sama! Semangat terus ya, kalau butuh atur jadwal atau ditemenin belajar panggil aku aja kapan pun.',
      toolCalls: [],
    };
  }

  // Who are you
  if (/\b(siapa\s+kamu|kamu\s+siapa|kenalan|apa\s+bisa|bisa\s+apa)\b/i.test(lower)) {
    return {
      replyText: 'Aku Aiko, teman belajarmu di MyAsisten! Aku bisa bantu atur jadwal kelas, catat PR & ujian, nemenin timer fokus, sampai kasih strategi belajar per mapel. Mau mulai dari mana?',
      toolCalls: [],
    };
  }

  // Motivation / Tired / Stressed
  if (/\b(capek|lelah|malas|mager|bosan|bosen|stres|stress|ngantuk|pusing|burnout|semangatin|motivasi)\b/i.test(lower)) {
    return {
      replyText: 'Tarik napas dulu sebentar ya, wajar banget kok ngerasa capek. Nggak usah langsung lama — coba cicil 10 atau 15 menit aja dulu biar momentumnya jalan. Mau aku set fokus 15 menit yang santai?',
      toolCalls: [],
    };
  }

  // Study help / Tutoring ("bantu belajar fisika", "ajarin matematika", "bingung kimia", "tips belajar")
  if (
    /\b(bantu|ajarin|ajari|jelasin|jelaskan|belajar|bingung|susah|sulit|tips|cara\s+belajar|persiapan|review|riview|materi|rumus|paham|ngerti)\b/i.test(
      lower
    )
  ) {
    const matched = SUBJECT_STUDY_TIPS.find((entry) =>
      entry.keywords.some((kw) => lower.includes(kw))
    );
    if (matched) {
      return {
        replyText: matched.tip,
        toolCalls: [],
      };
    }
    return {
      replyText:
        'Siap, yuk belajar bareng! Biar efektif, pilih 1 topik spesifik dulu, baca ringkasannya 10 menit, lalu langsung coba 3 soal latihan. Mapel dan bab apa yang mau kamu kuasai sekarang? Atau bilang "Mulai fokus 25 menit" biar langsung jalan!',
      toolCalls: [],
    };
  }

  return null;
};

/**
 * Deterministic Indonesian Voice/Text Command Parser.
 * Parses natural Indonesian student commands into safe, validated tool calls.
 */
export const parseIndonesianVoiceCommand = (
  transcript: string,
  now: Date = new Date()
): ParsedVoiceIntent => {
  const raw = transcript.trim();
  const lower = raw.toLowerCase();

  if (!raw) {
    return {
      replyText: 'Silakan ucapkan atau ketik perintahmu, misalnya "Set jadwal Matematika Senin jam 08.00".',
      toolCalls: [],
    };
  }

  // 1. Navigation commands
  if (/^(?:buka|ke|pergi\s+ke|tampilkan)\s+(?:halaman\s+|tab\s+)?(beranda|home|jadwal|fokus|timer|profil|profile)\b/i.test(lower)) {
    const tabMap: Record<string, string> = {
      beranda: 'Beranda',
      home: 'Beranda',
      jadwal: 'Jadwal',
      fokus: 'Fokus',
      timer: 'Fokus',
      profil: 'Profil',
      profile: 'Profil',
    };
    const match = lower.match(/(beranda|home|jadwal|fokus|timer|profil|profile)/i);
    const targetTab = match ? tabMap[match[1].toLowerCase()] : 'Beranda';
    return {
      replyText: `Membuka halaman ${targetTab}.`,
      toolCalls: [
        {
          tool: 'navigate_to',
          args: { tab: targetTab },
          riskLevel: 'low',
          label: `Buka tab ${targetTab}`,
        },
      ],
    };
  }

  // 2. Focus / Pomodoro Timer commands
  if (/\b(jeda|pause|hentikan|stop)\b.*\b(fokus|timer|pomodoro|belajar)\b/i.test(lower)) {
    return {
      replyText: 'Timer fokus dijeda.',
      toolCalls: [
        { tool: 'pause_focus', args: {}, riskLevel: 'low', label: 'Jeda timer fokus' },
      ],
    };
  }

  if (/\b(reset|ulang)\b.*\b(fokus|timer|pomodoro)\b/i.test(lower)) {
    return {
      replyText: 'Timer fokus direset ke durasi awal.',
      toolCalls: [
        { tool: 'reset_focus', args: {}, riskLevel: 'low', label: 'Reset timer fokus' },
      ],
    };
  }

  if (/\b(mulai|set|atur|nyalakan|jalankan)\b.*\b(fokus|timer|pomodoro|sesi\s+belajar)\b/i.test(lower)) {
    const minsMatch = lower.match(/(\d{1,3})\s*menit/i);
    const hoursMatch = lower.match(/(\d{1,2})\s*jam/i);
    let minutes = 25;
    if (minsMatch) minutes = Math.max(1, Math.min(180, parseInt(minsMatch[1], 10)));
    else if (hoursMatch) minutes = Math.max(1, Math.min(180, parseInt(hoursMatch[1], 10) * 60));

    return {
      replyText: `Siap! Memulai sesi fokus selama ${minutes} menit.`,
      toolCalls: [
        {
          tool: 'start_focus',
          args: { minutes },
          riskLevel: 'low',
          label: `Mulai Fokus ${minutes} menit`,
        },
      ],
    };
  }

  // 3. Query / Summary questions ("jadwal hari ini apa", "tugas apa yang belum selesai", "ujian kapan")
  if (
    /\b(apa\s+saja|apa\s+ada|cek|lihat|daftar|tunjukkan|kapan|berapa|ringkasan)\b/i.test(lower) &&
    !/\b(tambah|buat|set|atur|jadwalkan|catat|hapus|buang|selesaikan)\b/i.test(lower)
  ) {
    const day = extractDayOfWeek(raw, now);
    const topic = lower.includes('ujian') || lower.includes('uts') || lower.includes('uas')
      ? 'exams'
      : lower.includes('tugas') || lower.includes('pr')
        ? 'tasks'
        : lower.includes('jadwal') || lower.includes('pelajaran') || lower.includes('kelas')
          ? 'schedules'
          : 'all';

    return {
      replyText: 'Sebentar, aku cek datamu dulu ya.',
      toolCalls: [
        {
          tool: 'query_summary',
          args: { topic, dayOfWeek: day || INDONESIAN_DAYS[now.getDay()] },
          riskLevel: 'low',
          label: `Cek ringkasan ${topic}`,
        },
      ],
    };
  }

  // 4. Delete commands (HIGH RISK -> always requires explicit confirmation!)
  if (/\b(hapus|buang|batalkan|delete)\b/i.test(lower)) {
    const targetPhrase = cleanEntityPhrase(
      raw.replace(/^.*?\b(?:hapus|buang|batalkan|delete)\s+(?:tugas|pr|jadwal|ujian|uts|uas|ulangan)?\s*/i, '')
    );

    if (lower.includes('ujian') || lower.includes('uts') || lower.includes('uas') || lower.includes('ulangan')) {
      return {
        replyText: `Konfirmasi dulu ya: kamu yakin ingin menghapus ujian "${targetPhrase || 'tersebut'}"?`,
        toolCalls: [
          {
            tool: 'delete_exam',
            args: { query: targetPhrase },
            riskLevel: 'high',
            label: `Hapus Ujian: ${targetPhrase || 'sesuai pencarian'}`,
          },
        ],
      };
    }

    if (lower.includes('jadwal') || lower.includes('pelajaran') || lower.includes('kelas')) {
      const day = extractDayOfWeek(raw, now);
      return {
        replyText: `Konfirmasi dulu ya: kamu yakin ingin menghapus jadwal "${targetPhrase || day || 'tersebut'}"?`,
        toolCalls: [
          {
            tool: 'delete_schedule',
            args: { query: targetPhrase, dayOfWeek: day },
            riskLevel: 'high',
            label: `Hapus Jadwal: ${targetPhrase || day || 'sesuai pencarian'}`,
          },
        ],
      };
    }

    return {
      replyText: `Konfirmasi dulu ya: kamu yakin ingin menghapus tugas "${targetPhrase || 'tersebut'}"?`,
      toolCalls: [
        {
          tool: 'delete_task',
          args: { query: targetPhrase },
          riskLevel: 'high',
          label: `Hapus Tugas: ${targetPhrase || 'sesuai pencarian'}`,
        },
      ],
    };
  }

  // 4b. Update / Edit commands ("ubah/ganti/geser/pindah jadwal Matematika ke jam 10", "ubah tugas ...", "ubah ujian ...")
  if (/\b(ubah|ganti|edit|geser|pindah(?:kan)?|update)\b/i.test(lower)) {
    const newDay = extractDayOfWeek(raw, now);
    const newTime = extractTimeRange(raw);
    const newDate = extractTargetDate(raw, now);
    const newRoom = extractRoom(raw);
    const targetPhrase = cleanEntityPhrase(
      raw.replace(
        /\b(tolong|coba|ubah|ganti|edit|geser|pindah(?:kan)?|update|jadwal|pelajaran|mapel|kelas|tugas|pr|ujian|uts|uas|ulangan|jadi|menjadi|ke)\b/gi,
        ' '
      )
    );

    if (lower.includes('ujian') || lower.includes('uts') || lower.includes('uas') || lower.includes('ulangan')) {
      return {
        replyText: `Oke, aku perbarui jadwal ujian "${targetPhrase || 'tersebut'}" ya!`,
        toolCalls: [
          {
            tool: 'update_exam',
            args: {
              query: targetPhrase,
              ...(newDate ? { examDate: newDate } : {}),
            },
            riskLevel: 'medium',
            label: `Perbarui Ujian: ${targetPhrase || 'terdekat'}`,
          },
        ],
      };
    }

    if (lower.includes('tugas') || lower.includes('pr')) {
      const priority = /\b(mendesak|urgent|penting)\b/i.test(lower)
        ? 'urgent'
        : /\b(santai|rendah)\b/i.test(lower)
          ? 'low'
          : undefined;
      return {
        replyText: `Siap, aku ubah tugas "${targetPhrase || 'tersebut'}" ya!`,
        toolCalls: [
          {
            tool: 'update_task',
            args: {
              query: targetPhrase,
              ...(newDate ? { deadlineDate: newDate } : {}),
              ...(newTime ? { deadlineTime: newTime.startTime } : {}),
              ...(priority ? { priority } : {}),
            },
            riskLevel: 'medium',
            label: `Perbarui Tugas: ${targetPhrase || 'terdekat'}`,
          },
        ],
      };
    }

    return {
      replyText: `Sip, aku geser jadwal "${targetPhrase || 'tersebut'}" ya!`,
      toolCalls: [
        {
          tool: 'update_schedule',
          args: {
            query: targetPhrase,
            ...(newDay ? { dayOfWeek: newDay } : {}),
            ...(newTime ? { startTime: newTime.startTime, endTime: newTime.endTime } : {}),
            ...(newRoom ? { room: newRoom } : {}),
          },
          riskLevel: 'medium',
          label: `Perbarui Jadwal: ${targetPhrase || 'sesuai pencarian'}`,
        },
      ],
    };
  }

  // 5. Complete Task ("selesaikan tugas fisika", "tugas matematika sudah beres")
  if (
    /\b(selesaikan|tandai\s+selesai|sudah\s+selesai|sudah\s+beres|bereskan|centang)\b/i.test(lower)
  ) {
    const query = cleanEntityPhrase(
      raw
        .replace(/\b(tolong|coba|selesaikan|tandai\s+selesai|sudah\s+selesai|sudah\s+beres|bereskan|centang|tugas|pr)\b/gi, ' ')
    );
    return {
      replyText: `Siap! Menandai tugas "${query || 'terdekat'}" sebagai selesai.`,
      toolCalls: [
        {
          tool: 'complete_task',
          args: { query },
          riskLevel: 'medium',
          label: `Tandai selesai: ${query || 'tugas aktif'}`,
        },
      ],
    };
  }

  // 6. Create Exam ("set ujian UTS Matematika tanggal 5 Desember", "tambah ulangan Biologi 3 hari lagi")
  if (/\b(ujian|uts|uas|ulangan|kuis|quiz)\b/i.test(lower)) {
    const examDate = extractTargetDate(raw, now) || formatDateYYYYMMDD(addDays(now, 3));
    const cleaned = cleanEntityPhrase(
      raw.replace(/\b(tolong|coba|set|atur|tambah(?:kan)?|buat(?:kan)?|jadwalkan|ada)\b/gi, ' ')
    );
    const title = toTitleCase(cleaned || 'Ujian Sekolah').slice(0, 100);

    return {
      replyText: `Jadwal ujian "${title}" berhasil diatur untuk tanggal ${examDate}.`,
      toolCalls: [
        {
          tool: 'create_exam',
          args: { title, examDate, subjectName: title.replace(/\b(Ujian|Uts|Uas|Ulangan|Kuis|Quiz)\b/gi, '').trim() },
          riskLevel: 'medium',
          label: `Set Ujian: ${title} (${examDate})`,
        },
      ],
    };
  }

  // 7. Add Note ("catat ...", "buat catatan ...")
  if (/\b(catat(?:an)?|tulis\s+catatan|simpan\s+catatan)\b/i.test(lower)) {
    const content = raw
      .replace(/^.*?\b(?:buat(?:kan)?\s+catatan|simpan\s+catatan|tulis\s+catatan|catat(?:an)?)\s*(?:bahwa|kalau|tentang|:)?\s*/i, '')
      .trim()
      .slice(0, 1500);
    const date = extractTargetDate(raw, now) || formatDateYYYYMMDD(now);

    return {
      replyText: `Catatan tersimpan: "${content || raw}".`,
      toolCalls: [
        {
          tool: 'add_note',
          args: { content: content || raw, date },
          riskLevel: 'medium',
          label: 'Simpan Catatan Cepat',
        },
      ],
    };
  }

  // 8. Set Schedule ("set jadwal Matematika Senin jam 08.00 sampai 09.30", "jadwalkan les Fisika besok jam 16.00")
  if (
    /\b(jadwal(?:kan)?|pelajaran|kelas|mata\s+pelajaran|mapel|les|kuliah)\b/i.test(lower) &&
    !/\b(tugas|pr|makalah|laporan|soal)\b/i.test(lower)
  ) {
    const explicitDateMatch =
      /\b\d{4}-\d{2}-\d{2}\b/i.test(lower) ||
      new RegExp(`\\b\\d{1,2}\\s+(?:${Object.keys(MONTH_MAP).join('|')})\\b`, 'i').test(lower);
    const specificDate = explicitDateMatch ? extractTargetDate(raw, now) : null;
    const dayOfWeek = specificDate
      ? INDONESIAN_DAYS[new Date(`${specificDate}T12:00:00`).getDay()]
      : extractDayOfWeek(raw, now) || INDONESIAN_DAYS[now.getDay()];
    const timeRange = extractTimeRange(raw) || { startTime: '08:00', endTime: '09:30' };
    const room = extractRoom(raw);
    const subjectRaw = cleanEntityPhrase(
      raw.replace(
        /\b(tolong|coba|set|atur|tambah(?:kan)?|buat(?:kan)?|masukkan|jadwalkan|jadwal|pelajaran|mata\s+pelajaran|mapel|kelas|baru)\b/gi,
        ' '
      )
    );
    const subjectName = toTitleCase(subjectRaw || 'Belajar Mandiri').slice(0, 60);

    return {
      replyText: `Jadwal ${subjectName} ${specificDate ? `tanggal ${specificDate}` : `hari ${dayOfWeek}`} pukul ${timeRange.startTime} - ${timeRange.endTime}${room ? ` (${room})` : ''} sudah diatur!`,
      toolCalls: [
        {
          tool: 'add_schedule',
          args: {
            subjectName,
            dayOfWeek,
            startTime: timeRange.startTime,
            endTime: timeRange.endTime,
            room,
            ...(specificDate ? { specificDate } : {}),
          },
          riskLevel: 'medium',
          label: `Set Jadwal: ${subjectName} (${specificDate || dayOfWeek}, ${timeRange.startTime}-${timeRange.endTime})`,
        },
      ],
    };
  }

  // 9. Create Task ("tambah tugas PR Fisika deadline besok", "ingatkan kerjakan makalah...")
  if (
    /\b(tugas|pr|pekerjaan\s+rumah|makalah|laporan|latihan|kerjakan|ingatkan|reminder|deadline|kumpul)\b/i.test(
      lower
    )
  ) {
    const deadlineDate = extractTargetDate(raw, now) || formatDateYYYYMMDD(addDays(now, 1));
    const timeRange = extractTimeRange(raw);
    const deadlineTime = timeRange ? timeRange.startTime : '23:59';
    const priority: 'low' | 'normal' | 'urgent' = /\b(mendesak|urgent|penting|prioritas\s+tinggi|segera)\b/i.test(lower)
      ? 'urgent'
      : /\b(santai|rendah|prioritas\s+rendah)\b/i.test(lower)
        ? 'low'
        : 'normal';

    const titleRaw = cleanEntityPhrase(
      raw.replace(
        /\b(tolong|coba|tambah(?:kan)?|buat(?:kan)?|set|atur|ingatkan|aku|saya|untuk|tugas\s+baru|tugas|reminder)\b/gi,
        ' '
      )
    );
    const title = toTitleCase(titleRaw || raw).slice(0, 120);

    return {
      replyText: `Sip! ${title} sudah aku catat dengan deadline ${deadlineDate} pukul ${deadlineTime}.`,
      toolCalls: [
        {
          tool: 'create_task',
          args: {
            title,
            deadlineDate,
            deadlineTime,
            priority,
            autoSubtasks: true,
          },
          riskLevel: 'medium',
          label: `Tambah Tugas: ${title}`,
        },
      ],
    };
  }

  // 10. Natural conversation, study help, and motivation (warm Aiko tutor fallback)
  const convo = tryBuildNaturalConversationReply(raw, lower);
  if (convo) {
    return convo;
  }

  // Fallback: if time or day was clearly stated, treat as schedule; otherwise friendly Aiko prompt
  const maybeTime = extractTimeRange(raw);
  const maybeDay = extractDayOfWeek(raw, now);
  if (maybeTime && maybeDay) {
    const subjectName = toTitleCase(cleanEntityPhrase(raw) || 'Sesi Belajar').slice(0, 60);
    return {
      replyText: `Sip! Jadwal ${subjectName} hari ${maybeDay} jam ${maybeTime.startTime}–${maybeTime.endTime} sudah aku simpan.`,
      toolCalls: [
        {
          tool: 'add_schedule',
          args: {
            subjectName,
            dayOfWeek: maybeDay,
            startTime: maybeTime.startTime,
            endTime: maybeTime.endTime,
            room: extractRoom(raw),
          },
          riskLevel: 'medium',
          label: `Set Jadwal: ${subjectName} (${maybeDay}, ${maybeTime.startTime})`,
        },
      ],
    };
  }

  return {
    replyText:
      'Boleh ceritain lebih detail? Kamu bisa minta aku bantu strategi belajar mapel tertentu, atau langsung suruh atur jadwal, catat PR, dan mulai timer fokus!',
    toolCalls: [],
  };
};

