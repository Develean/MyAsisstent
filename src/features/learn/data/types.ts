export type LearnCategoryId =
  | 'basic_knowledge'
  | 'life_skill'
  | 'math'
  | 'informatika'
  | 'bahasa';

export interface LearnCategoryMeta {
  id: LearnCategoryId;
  label: string;
  shortLabel: string;
  cardBgLight: string;
  cardBgDark: string;
  accent: string;
  accentSoftLight: string;
  accentSoftDark: string;
  inkOutlineLight: string;
  inkOutlineDark: string;
}

export interface ChapterCitation {
  /** Kutipan atau fakta empiris berbasis data nyata */
  quote: string;
  /** Sumber otoritatif spesifik (penulis/lembaga, dokumen/bab, tahun) */
  source: string;
  /** Tautan resmi sumber terbuka yang bisa diverifikasi pembaca */
  url?: string;
}

export interface BookChapter {
  title: string;
  subheading: string;
  paragraphs: string[];
  /** Kutipan / data faktual terverifikasi beserta sumber eksplisitnya */
  citation?: ChapterCitation;
  takeaway: string;
}

export interface BookFlashcard {
  id: string;
  front: string;
  back: string;
  example?: string;
}

export interface BookQuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface MicroBook {
  id: string;
  title: string;
  subtitle: string;
  category: LearnCategoryId;
  readMinutes: number;
  rating: number;
  level: 'Pemula' | 'Menengah';
  illustrationVariant: 'a' | 'b';
  tiltDeg: number;
  sources?: string[];
  chapters: BookChapter[];
  flashcards: BookFlashcard[];
  quiz: BookQuizQuestion[];
}

export interface ChapterEnrichment {
  /** Paragraf fondasi dari nol (sebelum masuk mekanisme inti) agar pemula total langsung paham */
  introParagraph: string;
  /** Paragraf pendalaman langkah-demi-langkah, bedah contoh nyata, jebakan umum & cara praktik sampai bisa */
  deepeningParagraphs: string[];
  /** Kutipan faktual terverifikasi + sumber resmi untuk bab ini */
  citation: ChapterCitation;
}
