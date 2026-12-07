import {
  CATEGORY_MAP,
  LearnCategoryId,
  MicroBook,
  MOCK_MICRO_BOOKS,
} from '../data/mockBooks';

export interface BookSearchResult {
  books: MicroBook[];
  matchedCategory?: LearnCategoryId;
  cleanQuery: string;
}

const CATEGORY_ALIASES: Record<LearnCategoryId, string[]> = {
  math: [
    'math',
    'matematika',
    'mtk',
    'hitung',
    'aljabar',
    'geometri',
    'kalkulus',
    'peluang',
    'probabilitas',
    'statistika',
    'trigonometri',
    'bilangan',
    'pecahan',
    'persamaan',
    'logaritma',
  ],
  informatika: [
    'informatika',
    'komputer',
    'coding',
    'koding',
    'pemrograman',
    'program',
    'python',
    'javascript',
    'algoritma',
    'struktur data',
    'jaringan',
    'internet',
    'database',
    'sql',
    'web',
    'html',
    'css',
    'ai',
    'kecerdasan buatan',
    'keamanan siber',
    'cyber',
  ],
  bahasa: [
    'bahasa',
    'inggris',
    'english',
    'indonesia',
    'menulis',
    'tulis',
    'grammar',
    'kosakata',
    'vocabulary',
    'speaking',
    'public speaking',
    'presentasi',
    'membaca',
    'baca',
    'esai',
    'kalimat',
    'puebi',
    'eyd',
  ],
  life_skill: [
    'life skill',
    'lifeskill',
    'keterampilan hidup',
    'manajemen waktu',
    'waktu',
    'produktivitas',
    'kebiasaan',
    'habit',
    'keuangan',
    'finansial',
    'uang',
    'menabung',
    'stres',
    'mental',
    'emosi',
    'komunikasi',
    'asertif',
    'belajar efektif',
    'fokus',
    'catatan',
  ],
  basic_knowledge: [
    'basic knowledge',
    'basic',
    'pengetahuan umum',
    'pengetahuan dasar',
    'wawasan',
    'sains',
    'ipa',
    'fisika',
    'biologi',
    'kimia',
    'sejarah',
    'ekonomi',
    'psikologi',
    'filsafat',
    'logika',
    'berpikir kritis',
    'critical thinking',
    'literasi',
    'ilmiah',
  ],
};

const STOP_WORDS = new Set([
  'tolong',
  'coba',
  'bisa',
  'bantu',
  'aku',
  'saya',
  'gue',
  'gua',
  'dong',
  'ya',
  'yuk',
  'aiko',
  'cari',
  'carikan',
  'cariin',
  'temukan',
  'rekomendasi',
  'rekomendasikan',
  'saran',
  'sarankan',
  'kasih',
  'tampilkan',
  'lihat',
  'liat',
  'buka',
  'bukakan',
  'baca',
  'mau',
  'ingin',
  'pengen',
  'pingin',
  'ada',
  'gak',
  'ga',
  'nggak',
  'tidak',
  'kah',
  'apa',
  'aja',
  'saja',
  'buku',
  'bukunya',
  'pustaka',
  'perpustakaan',
  'menu',
  'halaman',
  'tab',
  'belajar',
  'materi',
  'modul',
  'bacaan',
  'pelajaran',
  'tentang',
  'mengenai',
  'soal',
  'yang',
  'di',
  'ke',
  'dari',
  'untuk',
  'buat',
  'dengan',
  'dan',
  'atau',
]);

export function normalizeBookSearchQuery(rawQuery: string): string {
  const cleaned = rawQuery
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return '';

  const tokens = cleaned
    .split(' ')
    .filter((tok) => tok.length >= 2 && !STOP_WORDS.has(tok));

  return tokens.join(' ').trim();
}

export function detectLearnCategory(rawText: string): LearnCategoryId | undefined {
  const lower = rawText.toLowerCase();
  let bestCat: LearnCategoryId | undefined;
  let bestScore = 0;

  for (const [catId, aliases] of Object.entries(CATEGORY_ALIASES) as [
    LearnCategoryId,
    string[],
  ][]) {
    let score = 0;
    for (const alias of aliases) {
      if (alias.includes(' ')) {
        if (lower.includes(alias)) score += 3;
      } else {
        const re = new RegExp(`\\b${alias}\\b`, 'i');
        if (re.test(lower)) score += 2;
        else if (alias.length >= 4 && lower.includes(alias)) score += 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestCat = catId;
    }
  }

  return bestScore > 0 ? bestCat : undefined;
}

export function isBookSearchRequestText(text: string): boolean {
  const lower = text.toLowerCase();
  if (/\b(buku|pustaka|perpustakaan|modul\s+belajar|bacaan|e-?book|micro-?book)\b/i.test(lower)) {
    return true;
  }
  if (
    /\b(buka|ke|pergi\s+ke|pindah\s+ke|tampilkan|lihat)\s+(?:menu|halaman|tab)?\s*belajar\b/i.test(
      lower
    )
  ) {
    return true;
  }
  if (
    /\b(cari(?:kan|in)?|rekomendasi(?:kan)?|buka(?:kan)?|ada\s+(?:gak|ga|nggak)?)\b/i.test(lower) &&
    /\b(materi|modul|bacaan|buku|pustaka)\b/i.test(lower)
  ) {
    return true;
  }
  return false;
}

export function wantsDirectOpenBook(text: string): boolean {
  return /\b(buka(?:kan)?|baca|mulai\s+baca)\b.*\b(buku|modul|materi)\b/i.test(text);
}

/**
 * Searches the curated 25-book Belajar catalog using fuzzy Indonesian matching
 * across book titles, subtitles, categories/aliases, and chapter titles.
 */
export function searchMicroBooksForAi(
  rawQuery: string,
  explicitCategory?: string,
  catalog: MicroBook[] = MOCK_MICRO_BOOKS
): BookSearchResult {
  const cleanQuery = normalizeBookSearchQuery(rawQuery);
  const validExplicitCat =
    explicitCategory && explicitCategory in CATEGORY_MAP
      ? (explicitCategory as LearnCategoryId)
      : undefined;
  const detectedCat = validExplicitCat || detectLearnCategory(rawQuery);

  // Pure category browse (e.g. "carikan buku matematika" -> cleanQuery is "matematika" or "")
  const tokens = cleanQuery ? cleanQuery.split(' ').filter(Boolean) : [];
  const isPureCategoryQuery =
    Boolean(detectedCat) &&
    (tokens.length === 0 ||
      tokens.every((t) =>
        CATEGORY_ALIASES[detectedCat!].some((alias) => alias === t || alias.includes(t))
      ));

  if (isPureCategoryQuery && detectedCat) {
    const inCategory = catalog.filter((b) => b.category === detectedCat);
    return {
      books: inCategory,
      matchedCategory: detectedCat,
      cleanQuery: '',
    };
  }

  if (!cleanQuery) {
    return {
      books: catalog.slice(0, 6),
      matchedCategory: detectedCat,
      cleanQuery: '',
    };
  }

  const scored = catalog
    .map((book) => {
      const catLabel = CATEGORY_MAP[book.category].label.toLowerCase();
      const titleLower = book.title.toLowerCase();
      const subtitleLower = book.subtitle.toLowerCase();
      const chaptersLower = book.chapters.map((c) => c.title.toLowerCase()).join(' ');
      const bodySample = book.chapters
        .map((c) => c.takeaway.toLowerCase())
        .join(' ');

      let score = 0;

      if (titleLower === cleanQuery) score += 100;
      else if (titleLower.includes(cleanQuery)) score += 60;
      if (subtitleLower.includes(cleanQuery)) score += 35;
      if (chaptersLower.includes(cleanQuery)) score += 28;
      if (catLabel.includes(cleanQuery)) score += 25;
      if (bodySample.includes(cleanQuery)) score += 15;

      for (const tok of tokens) {
        if (titleLower.includes(tok)) score += 18;
        if (subtitleLower.includes(tok)) score += 11;
        if (chaptersLower.includes(tok)) score += 9;
        if (catLabel.includes(tok)) score += 8;
        if (bodySample.includes(tok)) score += 4;
      }

      if (detectedCat && book.category === detectedCat) {
        score += 6;
      }

      return { book, score };
    })
    .filter((entry) => entry.score >= 8)
    .sort((a, b) => b.score - a.score);

  if (scored.length > 0) {
    return {
      books: scored.map((s) => s.book),
      matchedCategory: detectedCat,
      cleanQuery,
    };
  }

  if (detectedCat) {
    return {
      books: catalog.filter((b) => b.category === detectedCat),
      matchedCategory: detectedCat,
      cleanQuery: '',
    };
  }

  return {
    books: [],
    matchedCategory: undefined,
    cleanQuery,
  };
}

