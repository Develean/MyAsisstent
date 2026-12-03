# MyAsisten (v2.0.0 — Aiko Dewdrop Edition)

Asisten belajar mobile lintas platform (Android, iOS, Web) berbasis **React Native + Expo** dengan maskot air interaktif **Aiko**, manajemen jadwal kelas, tugas, ujian, timer fokus dengan EXP progresif, sinkronisasi Google Drive, serta asisten suara & chat AI berbasis Gemini.

## Fitur Utama

- **Beranda & Maskot Aiko (60fps Fluid Rig):** Sapaan proaktif sesuai jadwal, tugas mendesak, dan hitung mundur ujian dengan ekspresi animasi vektor + efek cipratan air.
- **Jadwal, Tugas & Ujian:** Strip kalender mingguan, ikon mata pelajaran semantik, kartu ujian dengan hitung mundur `H-X`, dan *progressive disclosure* detail ruangan & pengajar saat baris diketuk.
- **Mode Fokus:** Slider durasi interaktif, sistem EXP progresif, pelacakan streak harian, serta grafik waktu belajar pekan ini dengan perbandingan pekan lalu.
- **Asisten Suara & Chat Aiko:** Tahan tombol mikrofon tengah (*Push-to-Talk*) untuk perintah suara atau ketuk 2x untuk beralih ke mode chat teks, lengkap dengan 3 pilihan suara neural (`Leda`, `Aoede`, `Puck`).
- **Offline-First + Google Drive Sync:** SQLite lokal dengan migrasi berversi (`PRAGMA user_version`), antrean sinkronisasi offline, dan cadangan/pulihkan JSON lokal.
- **Mode Terang & Gelap:** Token tema Dewdrop konsisten di seluruh layar, navigasi, dan modal.

## Prasyarat

- [Bun](https://bun.sh/) `>= 1.2` (digunakan untuk package management dan test runner bawaan `bun:test`)
- Node.js `>= 20` (opsional, untuk tooling Expo CLI bila diperlukan)
- Android Studio / Xcode / Expo Go untuk menjalankan di emulator atau perangkat fisik
- [Supabase CLI](https://supabase.com/docs/guides/cli) (opsional, hanya bila mendeploy Edge Functions & migrasi Postgres)

## Setup Lokal

1. **Install dependensi:**
   ```bash
   bun install --frozen-lockfile
   ```

2. **Konfigurasi environment klien:**
   ```bash
   cp .env.example .env
   ```
   Isi `EXPO_PUBLIC_SUPABASE_URL` dan `EXPO_PUBLIC_SUPABASE_ANON_KEY` dari dashboard proyek Supabase Anda.

3. **Jalankan aplikasi:**
   ```bash
   bun run start      # Metro dev server (Expo)
   bun run android    # Buka di Android emulator / device
   bun run ios        # Buka di iOS simulator
   bun run web        # Buka di browser Web
   ```

## Menjalankan Test & Verifikasi

Proyek ini menggunakan **Bun Test** (`bun:test`) untuk seluruh unit test di `**/__tests__/*.test.ts`.

```bash
bun test             # Jalankan seluruh unit test
bun run typecheck    # Pemeriksaan tipe TypeScript (tsc --noEmit)
bun run check        # Jalankan typecheck + seluruh unit test sekaligus
```

GitHub Actions ([.github/workflows/ci.yml](.github/workflows/ci.yml)) menjalankan `bun run typecheck`, `bun test`, dan validasi `expo config` pada setiap push dan pull request.

## Deploy Supabase Migrations & Edge Functions

1. **Terapkan migrasi Postgres** (termasuk RPC `consume_ai_rate_limit` untuk rate limit atomik per-jam & harian):
   ```bash
   supabase db push
   ```

2. **Set secrets server-side di Supabase:**
   ```bash
   supabase secrets set \
     GEMINI_API_KEY="your-gemini-api-key" \
     GEMINI_MODEL_ID="gemini-3.8-flash" \
     ALLOWED_ORIGINS="https://your-web-domain.com,http://localhost:8081" \
     GOOGLE_CLIENT_ID="your-google-client-id" \
     GOOGLE_CLIENT_SECRET="your-google-client-secret"
   ```

3. **Deploy Edge Functions:**
   ```bash
   supabase functions deploy schedule-assistant
   supabase functions deploy voice-assistant
   supabase functions deploy google-token-refresh
   ```

## Arsitektur Singkat & Keamanan

- **Root App Modular:** `App.tsx` hanya mengatur provider & routing utama; logika bootstrap, klaim EXP fokus, dan Push-to-Talk dipisah ke `src/shell/hooks/` dan `src/shell/components/`.
- **Password Hashing:** Menggunakan **PBKDF2-HMAC-SHA256** (`100.000` iterasi via WebCrypto / fallback RFC 2898) dengan salt CSPRNG *fail-closed* (tanpa fallback `Math.random()`) serta migrasi transparan untuk hash lama saat login.
- **Penyimpanan Token:** Android/iOS memakai Hardware Keystore (`expo-secure-store` dengan chunking otomatis >1800 byte); di Web, token sensitif disimpan **hanya di memori** dan tidak pernah ditulis ke `localStorage`.
- **PII Sanitizer:** Mengganti nama mapel/tugas dengan token unik bebas tabrakan sebelum dikirim ke Cloud AI dan mengembalikan nama aslinya saat menampilkan proposal.
- **Edge Functions:** Allowlist CORS (`ALLOWED_ORIGINS`), kunci Gemini dikirim lewat header `x-goog-api-key` (bukan query URL), validasi schema input & output JSON, timeout fetch, serta rate limiting per-jam + harian yang atomik di Postgres.

## Catatan Stack Versi

Dependensi saat ini menggunakan stack modern terbaru (**Expo SDK 58**, **React 19.3**, **React Native 0.88.1**, **TypeScript 6.0.3**) yang sudah terverifikasi lulus typecheck, test, dan kompilasi bundle Android Hermes. Selalu gunakan `bun install --frozen-lockfile` agar versi transitif tetap terkunci dan stabil saat upgrade atau kolaborasi tim.
