# Rencana v1.1 — Asisten AI Pengelola Aplikasi (Voice Agent)

> **Status**: 📝 DRAFT — menunggu keputusan di bagian [9. Keputusan yang Dibutuhkan](#9-keputusan-yang-dibutuhkan)
> **Menggantikan**: baris "v1.1 Voice Companion" di Master Roadmap (`student_app_roadmap.md`) dan bagian 6.A/6.B di `phase_1_discovery_spec.md`
> **Tanggal**: 9 November 2026

**Tujuan:** Tombol tengah `(+)` diganti menjadi tombol **mikrofon**. Siswa cukup bicara (atau mengetik) ke maskot, lalu AI yang **menjalankan seluruh fitur aplikasi**: tugas, subtask, ujian, mapel, jadwal, catatan, timer fokus, navigasi, sekaligus menjawab pertanyaan belajar.

---

## 1. Apa yang Sudah Ada di Plan Lama

| Sudah direncanakan (v1.1 lama) | Status di plan baru |
| :--- | :--- |
| Push-to-Talk Voice Controller ("The Mascot Comes Alive") | ✅ Dipertahankan, diperluas jadi agen yang bisa memanggil semua fitur |
| Tombol tengah berubah jadi Mic saat voice aktif | ✅ Dipertahankan. Mic jadi default, input manual tetap ada lewat tekan lama |
| Visual Action Card 3 detik auto-confirm | ✅ Dipertahankan, ditambah tingkat risiko dan Undo |
| Study Tutor Q&A | ✅ Dipertahankan |
| Cloudflare Worker sebagai proxy, API key tidak pernah ada di APK | ✅ Dipertahankan |
| Zero-PII dan rate-limit per perangkat | ✅ Dipertahankan dan diperjelas |
| Pesan ramah saat offline, lalu buka form manual | ✅ Dipertahankan |
| **Model Gemini 2.0 Flash** | ❌ **Usang**: model ini sudah dimatikan pada 1 Juni 2026. Ganti dengan model Gemini Flash generasi terbaru. Nama model hanya disimpan di env Worker supaya bisa diganti tanpa rilis APK |
| "Intent Extractor" (hanya untuk menambah tugas dari suara) | ⚠️ **Kurang**: permintaan baru adalah AI mengelola *semua* sistem, jadi butuh **function calling** dengan katalog tool lengkap |

## 2. Temuan dari Analisis Kode Saat Ini

1. **Logika mutasi tersebar di sekitar 10 komponen UI.** Setiap layar memanggil sendiri `dispatch(...)`, lalu `LocalDataRepository.save*()`, lalu `LocalNotificationService.schedule*()`. Contohnya ada di `QuickAddModal.tsx:133-200`, `TaskDetailModal.tsx` (7 tempat), `SubjectDetailModal.tsx`, `NotesModal.tsx`, `FocusScreen.tsx`, dan lain-lain. Akibatnya **AI tidak punya satu pintu yang aman untuk menjalankan aksi**. **Prasyarat utamanya adalah Command Layer** (Sprint 1).
2. **Belum ada test framework** (tidak ada jest dan tidak ada skrip `test`). Agen AI butuh pengujian otomatis untuk validator dan command.
3. **`expo-av` terpasang tetapi tidak dipakai di mana pun**, dan paketnya sudah deprecated. Hapus saja. Kalau perlu merekam audio, pakai `expo-audio`.
4. **STT on-device (`expo-speech-recognition`) butuh Development Build**, tidak bisa jalan di Expo Go.
5. **`app.json` belum punya izin mikrofon** (`RECORD_AUDIO`, `NSMicrophoneUsageDescription`, `NSSpeechRecognitionUsageDescription`).
6. **`MascotPuppetView` sudah punya lip-sync, mood, dan reaksi**, jadi bisa dipakai ulang sebagai "wajah" asisten. Perlu dua prop tambahan: `speaking` dan `externalMood`.
7. **Golden rule "offline-first, 0 server"**: v1.0 tetap 100% offline. AI hanya fitur tambahan yang butuh internet, dan semua fitur inti tetap bisa dipakai manual.

---

## 3. Arsitektur

```mermaid
flowchart TD
    Mic["Tombol Mic - tab tengah"] --> Sheet["Voice Sheet: maskot + transkrip + kolom ketik"]
    Sheet --> STT["STT on-device id-ID"]
    STT --> Agent["AgentClient di HP"]
    Sheet -->|"ketik manual"| Agent
    Agent -->|"pesan + snapshot konteks + skema tool"| Worker["Cloudflare Worker ai-proxy"]
    Worker -->|"API key di secret"| Gemini["Gemini Flash - function calling"]
    Gemini --> Worker --> Agent
    Agent --> Policy["Validator + Kebijakan Konfirmasi"]
    Policy -->|"risiko rendah"| Cmd["Command Layer"]
    Policy -->|"risiko sedang"| Card["Action Card 3 detik + Undo"]
    Policy -->|"risiko tinggi"| Confirm["Konfirmasi eksplisit"]
    Card --> Cmd
    Confirm --> Cmd
    Cmd --> Redux["Redux"]
    Cmd --> SQLite["SQLite"]
    Cmd --> Notif["Notifikasi lokal"]
    Agent --> TTS["TTS expo-speech + lip-sync maskot"]
```

**Prinsip desain**
- **Tool dieksekusi di HP, bukan di server.** Data siswa tetap di SQLite lokal. Worker hanya proxy *stateless*.
- **Satu kali bolak-balik untuk sebagian besar perintah.** Klien mengirim *snapshot konteks* ringkas (≤ 2 KB): tugas aktif beserta ID, ujian 14 hari ke depan, jadwal hari ini, daftar mapel beserta ID, status timer, dan tanggal/jam lokal. Pertanyaan seperti "tugas apa hari ini?" bisa dijawab model tanpa memanggil tool baca.
- **UI manual dan AI memakai Command Layer yang sama**, jadi aturan EXP, notifikasi, dan persistensi tidak bisa dilewati AI.
- **AI tidak pernah menyentuh Redux atau SQLite langsung.** Model hanya boleh memanggil tool yang ada di katalog, dan semua argumennya divalidasi di klien.

### Struktur folder baru

```
src/core/commands/        # Command Layer: satu fungsi per aksi domain (dispatch + persist + notif)
src/features/assistant/
  ├── tools/              # Katalog tool: skema, validator, risk level, pemetaan ke command
  ├── agentClient.ts      # Kirim ke Worker, terima tool calls / teks, jalankan loop
  ├── contextSnapshot.ts  # Bangun snapshot ringkas & bebas PII dari Redux
  ├── speech/             # STT (on-device) + TTS
  └── components/         # MicTabButton, VoiceSheet, ActionCard, UndoToast
workers/ai-proxy/         # Cloudflare Worker (wrangler), terpisah dari bundle app
```

---

## 4. Katalog Tool AI

| Tool | Parameter utama | Risiko | Kebijakan |
| :--- | :--- | :--- | :--- |
| `navigate_to` | `tab: Beranda/Jadwal/Fokus/Profil` | Rendah | Langsung |
| `set_task_filter` | `filter` | Rendah | Langsung |
| `start_focus` | `minutes 1–180`, `taskId?` | Rendah | Langsung |
| `pause_focus` / `reset_focus` | – | Rendah | Langsung |
| `create_task` | `title`, `deadlineDate`, `subjectId?`, `priority`, `autoSubtasks` | Sedang | Action Card 3 detik + Undo |
| `update_task` | `taskId`, field yang diubah | Sedang | Action Card + Undo |
| `complete_task` / `toggle_subtask` | `taskId` / `subtaskId` | Sedang | Action Card + Undo |
| `add_subtask` | `taskId`, `title` | Sedang | Action Card + Undo |
| `create_exam` | `title`, `examDate`, `subjectId?` | Sedang | Action Card + Undo |
| `create_subject` / `add_schedule` | `name`, `room` / `subjectId`, `day`, `start`, `end` | Sedang | Action Card + Undo |
| `add_note` | `subjectId`, `date`, `content` | Sedang | Action Card + Undo |
| `delete_task` / `delete_exam` / `delete_schedule` / `delete_subject` / `delete_note` | ID | **Tinggi** | Konfirmasi eksplisit "Ya, hapus" |
| Aksi apa pun pada lebih dari 3 item sekaligus | – | **Tinggi** | Konfirmasi eksplisit dengan daftar item |
| Tutor Q&A | – (jawaban teks) | – | Hanya teks dan suara |

**Sengaja tidak diberikan ke AI:** restore/backup data, reset onboarding, menambah EXP langsung (menjaga aturan anti-farming), dan mengubah streak.

**Aturan validasi di klien (anti prompt-injection dan halusinasi):**
- Setiap `taskId`, `subjectId`, dan ID lainnya **harus ada** di state lokal. Kalau tidak ada, tolak dan minta model bertanya ulang.
- Tanggal harus format `YYYY-MM-DD`, tidak boleh di masa lalu untuk deadline, dan maksimal 365 hari ke depan.
- Panjang string dibatasi (judul ≤ 120 karakter, catatan ≤ 2000 karakter).
- Tool yang tidak dikenal diabaikan.

---

## 5. UX Tombol Mic dan Voice Sheet

| Interaksi | Perilaku |
| :--- | :--- |
| **Tap mic** | Voice Sheet terbuka dan langsung mendengarkan. Berhenti otomatis saat siswa diam (*end-of-speech*) |
| **Tekan lama mic** | Membuka `QuickAddModal` manual (jalur `+` lama tetap ada) |
| **"Ketik saja"** di sheet | Kolom teks untuk kelas yang berisik, aksesibilitas, atau mic yang ditolak |
| **Offline** | Pesan maskot *"Kamu sedang offline. Fitur suara butuh internet. Yuk tulis manual dulu!"* dan tombol 1-tap ke form manual |
| **Izin mic ditolak** | Penjelasan singkat, tombol "Buka Pengaturan", dan kolom ketik tetap bisa dipakai |

**Status visual tombol mic:** Idle (biru, ikon `Mic`) → Mendengar (cincin berdenyut sesuai volume) → Berpikir (titik-titik) → Berbicara (maskot lip-sync) → Selesai (centang singkat).

**Contoh perintah yang harus berhasil:**
- "Besok ada PR matematika halaman 20 sampai 25" → `create_task` dengan subtask otomatis
- "Tugas apa aja yang belum selesai?" → dijawab dari snapshot, tanpa tool
- "Mulai fokus 25 menit buat tugas biologi" → `start_focus` dengan `taskId` yang cocok
- "Tambah ujian PTS fisika tanggal 20" → `create_exam`
- "Hapus tugas sejarah" → konfirmasi eksplisit
- "Jelasin fotosintesis singkat dong" → Tutor Q&A

---

## 6. Keamanan, Privasi, dan Biaya

- **API key hanya ada di secret Worker**, tidak pernah di APK atau repo.
- **ID instalasi anonim** (UUID acak yang disimpan di SQLite) dipakai untuk rate-limit. Default **60 permintaan/hari/perangkat** ditambah batas global harian di Worker. Nilainya bisa diubah lewat env.
- **Zero-PII**: snapshot **tidak** memuat nama, sekolah, atau kelas siswa. Nama hanya dipakai lokal untuk sapaan TTS. Dengan STT on-device, **audio tidak pernah keluar dari HP**.
- **Worker tidak menyimpan isi percakapan.** Log hanya berisi jumlah permintaan, latensi, dan kode error.
- **Pengguna di bawah umur (15–18 tahun)**: system prompt membatasi topik ke belajar dan produktivitas dengan nada ramah. Konten di luar itu ditolak dengan sopan.
- **Biaya**: Worker free tier plus model Flash. Panggilan tool tidak memakan biaya tambahan karena dieksekusi di HP.

---

## 7. Sprint (Fase 8 — Rilis v1.1)

> Golden rule tetap berlaku: setiap sprint selesai dan diverifikasi dulu sebelum lanjut ke sprint berikutnya. Setiap sprint akan dibuatkan rencana implementasi detail sendiri (TDD, langkah per file) setelah keputusan di bagian 9 disepakati.

### Sprint 0 — Fondasi Build dan Test
- Pasang `expo-dev-client` dan profil EAS `development` (diperlukan untuk STT on-device).
- Hapus `expo-av` yang tidak terpakai. Tambahkan `jest-expo` dan skrip `test`, lalu jalankan di CI (`.github/workflows/ci.yml`).
- Tambahkan izin mikrofon dan speech di `app.json`.
- ✅ **Selesai jika**: development build terpasang di emulator, `bun run test` (jest) hijau, dan CI menjalankan typecheck + test.

### Sprint 1 — Command Layer (prasyarat, tanpa perubahan UI)
- `src/core/commands/`: `createTask`, `updateTask`, `completeTask`, `toggleSubtask`, `addSubtask`, `deleteTask`, `createExam`, `deleteExam`, `createSubject`, `addSchedule`, `deleteSchedule`, `deleteSubject`, `addNote`, `deleteNote`, `startFocus`, `pauseFocus`, `resetFocus`. Setiap command menggabungkan dispatch, repository, dan notifikasi, lalu mengembalikan `{ ok, entity, undo? }`.
- Refactor sekitar 10 komponen UI supaya memakai command tersebut, sehingga perilakunya identik dan duplikasinya hilang.
- ✅ **Selesai jika**: unit test per command lulus (state, persistensi, dan notifikasi dipanggil) dan alur manual tetap berjalan sama di emulator.

### Sprint 2 — Katalog Tool, Validator, Snapshot (tanpa jaringan)
- Skema tool (JSON Schema yang kompatibel dengan function calling Gemini), validator, risk level, dan pemetaan ke command.
- `contextSnapshot.ts` bebas PII dengan ukuran ≤ 2 KB.
- ✅ **Selesai jika**: test dengan tool call palsu sudah mencakup ID tidak ada, tanggal lampau, tool tidak dikenal, string terlalu panjang, dan aksi massal yang harus minta konfirmasi.

### Sprint 3 — Cloudflare Worker `ai-proxy`
- Endpoint `POST /v1/assist`: menerima pesan, snapshot, dan skema tool, lalu meneruskannya ke Gemini Flash dan mengembalikan teks dan/atau tool calls.
- System prompt dengan persona maskot berbahasa Indonesia santai, rate-limit per ID instalasi, batas global, nama model di env, dan tanpa logging isi percakapan.
- ✅ **Selesai jika**: `wrangler dev` dan test terhadap set evaluasi berisi **50 ucapan siswa** (termasuk slang seperti "pr mtk", "bsk", "ulangan") mencapai **≥ 90% tool dan argumen benar**.

### Sprint 4 — Tombol Mic dan Voice Sheet
- `MicTabButton` menggantikan `FloatingAddButton` (tap untuk bicara, tekan lama untuk form manual).
- `VoiceSheet` berisi maskot, transkrip live, kolom ketik, chip saran, deteksi offline, dan alur izin mic.
- ✅ **Selesai jika**: semua status (idle, mendengar, berpikir, berbicara, error, offline, izin ditolak) bisa diuji di emulator dan input manual tetap bisa dijangkau dalam ≤ 2 tap.

### Sprint 5 — Action Card, Undo, TTS, Lip-sync
- `ActionCard` dengan auto-confirm 3 detik dan tombol Batal, `UndoToast` selama 5 detik, serta konfirmasi eksplisit untuk aksi berisiko tinggi.
- TTS `expo-speech` (id-ID) disinkronkan dengan prop `speaking` di `MascotPuppetView`, ditambah toggle **Mode Senyap**.
- Mendukung multi-aksi dalam satu kalimat ("tambah tugas fisika besok terus mulai fokus 25 menit").
- ✅ **Selesai jika**: tidak ada aksi hapus tanpa konfirmasi, Undo mengembalikan state dan SQLite, dan latensi rata-rata perintah "tambah tugas" di 4G **< 3 detik**.

### Sprint 6 — Tutor Q&A dan QA Perangkat
- Mode tanya jawab belajar dengan jawaban ringkas yang bisa dibacakan.
- Uji di HP menengah ke bawah (RAM, frame drop saat sheet dan maskot animasi) dan usability test dengan 5 siswa.
- ✅ **Selesai jika**: siswa baru bisa menambah tugas lewat suara tanpa diajari dalam < 1 menit.

### Stretch (opsional)
- Parser aturan offline untuk 5 perintah paling sering (tambah tugas, mulai fokus, navigasi), supaya mic tetap berguna tanpa internet.

```mermaid
flowchart LR
    S0["S0 Build & Test"] --> S1["S1 Command Layer"] --> S2["S2 Tool & Validator"] --> S3["S3 Worker"] --> S4["S4 Mic & Sheet"] --> S5["S5 Action Card & TTS"] --> S6["S6 Tutor & QA"]
```

---

## 8. Risiko dan Mitigasi

| Risiko | Mitigasi |
| :--- | :--- |
| AI salah mengenali maksud lalu membuat atau menghapus data yang salah | Action Card + Undo, konfirmasi eksplisit untuk hapus, dan validasi ID di klien |
| STT kurang akurat untuk slang atau logat | Transkrip bisa diedit sebelum dikirim, kolom ketik, dan set evaluasi 50 ucapan |
| Kuota atau biaya membengkak | Rate-limit per perangkat dan global, snapshot ringkas, dan model Flash |
| Model dimatikan lagi (seperti 2.0 Flash) | Nama model hanya di env Worker, bisa diganti tanpa update APK |
| Worker disalahgunakan pihak luar | Rate-limit, batas ukuran body, dan (opsional, v1.2) verifikasi integritas app |
| Refactor Command Layer merusak alur lama | Sprint 1 khusus refactor dengan test dan uji manual sebelum fitur AI disentuh |

---

## 9. Keputusan yang Dibutuhkan

| # | Pertanyaan | Opsi | Rekomendasi |
| :--- | :--- | :--- | :--- |
| D1 | Speech-to-text | **A.** On-device `expo-speech-recognition` (gratis, audio tidak keluar HP, **wajib dev build**) · **B.** Rekam audio lalu kirim ke Gemini (jalan di Expo Go, lebih mahal, audio dikirim ke cloud) | **A** |
| D2 | Backend AI | **A.** Cloudflare Worker (sesuai plan lama, $0) · **B.** Firebase AI Logic (tanpa server sendiri, tapi bertentangan dengan keputusan "tanpa Firebase") | **A** |
| D3 | Maskot membalas dengan suara (TTS)? | Ya, dengan toggle Mode Senyap · Teks saja | Ya + toggle |
| D4 | Cara pakai mic | Tap lalu berhenti otomatis · Tahan selama bicara | Tap |
| D5 | Boleh AI menghapus data? | Ya, dengan konfirmasi eksplisit · Tidak, hapus hanya manual | Ya + konfirmasi |
