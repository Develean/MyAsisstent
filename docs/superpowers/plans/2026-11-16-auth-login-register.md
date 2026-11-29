# Rencana Implementasi Halaman Login & Register Tervalidasi

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task.
> **Skill Alignment (Integrated Standards):**
> - **andrej-karpathy**: Simplicity first (tanpa abstraksi berlebih, implementasi bedah/surgical, kode seminimal mungkin yang menyelesaikan masalah).
> - **react-best-practices (Vercel)**: Optimasi re-render form, stable callbacks (`useCallback`), derived state untuk indikator validasi, eliminasi render waterfalls.
> - **security-and-hardening**: Defense-in-depth, hardware keystore, sanitasi data, constant-time compare, dan zero credential logging.
> - **ui-ux-pro-max & frontend-design**: Ergonomi visual terukur, WCAG AA contrast (5.2:1 & 4.8:1), anti-overflow untuk viewport 360×640 dp.

**Goal:** Membangun sistem autentikasi (Login & Register) offline-first yang tervalidasi ketat, mengamankan kredensial lokal via salted SHA-256 + CSPRNG, token sesi tersimpan di hardware-backed SecureStore, rate-limiting lokal anti brute-force, pertahanan lapis ganda di repository, isolasi data backup, serta menyajikan layout ringkas tanpa *AI slop* yang nyaman diuji pada layar 360×640 dp hingga iOS modern.

**Architecture:** 
- **Model Data:** Single-User per Perangkat secara tegas (1 profil siswa per instalasi lokal). Tabel kredensial `user_accounts` dan sesi `active_sessions` (`CHECK (id = 1)`). Jika akun sudah ada di perangkat, pendaftaran akun baru ditolak untuk melindungi data jadwal/tugas lama dari kebocoran antar pengguna.
- **Keamanan Sesi & Hardware Keystore:** Token sesi acak 32-byte disimpan di `expo-secure-store` (Android Keystore / iOS Keychain). SQLite hanya menyimpan hash SHA-256 dari token sesi aktif.
- **Model Ancaman & Kriptografi:** Model ancaman lokal (mencegah pembacaan kasual/inspeksi file SQLite). Menggunakan CSPRNG `Crypto.getRandomValues` (16-byte hex salt), salted SHA-256 via `expo-crypto`, dan verifikasi via `timingSafeEqual`.
- **Defense-in-Depth:** Validasi ulang wajib dijalankan di level repository sebelum menyentuh query SQLite, independen dari validasi UI.
- **Rate Limiting Lokal:** Membatasi 5x percobaan gagal berturut-turut dengan penalti lockout 30 detik.
- **Migrasi Non-Destruktif & `completeUserCredentials`:** Pengguna lama onboarding otomatis masuk sesi, ditandai `needs_credentials = 1`. Tombol daftar atau banner otomatis membuka alur `CompleteCredentialsModal`. Tombol logout dilindungi dialog peringatan.
- **Reset Store:** Root Redux reducer mereset seluruh state slice (`auth`, `user`, `tasks`, `schedules`, `exams`, `notes`, `focus`) kembali ke `initialState` saat logout.

**Tech Stack:** React Native 0.88, Expo SDK 58, TypeScript, Redux Toolkit, `expo-sqlite`, `expo-crypto`, `expo-secure-store`, `expo-splash-screen`, Lucide Icons (`lucide-react-native`).

---

## 4 Pilar Prioritas Keamanan (Fondasi Utama)

1. **Token Sesi di Hardware Keystore (`expo-secure-store`):**
   * Token sesi tidak disimpan polos di SQLite.
   * Saat login berhasil, bangkitkan `rawSessionToken` (string acak CSPRNG 32-byte), simpan di `SecureStore.setItemAsync('auth_session_token', rawSessionToken)`.
   * Tabel `active_sessions` di SQLite hanya menyimpan `token_hash = SHA256(rawSessionToken)`.
   * Saat verifikasi startup, ambil token dari SecureStore, hitung hash-nya, lalu cocokkan dengan `active_sessions.token_hash`. Jika token tidak ada atau tidak cocok, sesi otomatis ditolak (`null`).
2. **Validasi Ulang di Repository (Defense-in-Depth):**
   * Dilarang berasumsi bahwa data yang masuk ke repository sudah bersih dari UI.
   * `registerUser()`, `authenticateUser()`, dan `completeUserCredentials()` memvalidasi ulang: panjang nama (2-60), format email (maks 254), password min 8 karakter (maks 128), serta penolakan kata sandi pasaran sebelum menyentuh query.
3. **Rate Limiting Lokal (Anti Brute-Force):**
   * Catat `failed_attempts` dan `locked_until_ms`.
   * Jika user gagal login 5 kali berturut-turut, kunci login selama 30 detik.
   * Tampilkan pesan countdown: *"Terlalu banyak percobaan gagal. Silakan tunggu {secondsLeft} detik sebelum mencoba lagi."* Kunci terbuka otomatis setelah waktu lockout berlalu.
4. **Isolasi Penuh Ekspor Cadangan Data (Sanitasi Backup):**
   * Pada `src/features/profile/ProfileScreen.tsx` (`handleBackupNow`) dan modul backup lainnya, dilarang keras menyertakan data kredensial (`password_hash`, `salt`, `user_accounts`).
   * Ekspor backup JSON hanya memuat data belajar publik: `profile`, `subjects`, `schedules`, `tasks`, `exams`, dan `notes`.

---

## Praktik Kecil Wajib (Security Hygiene & UX Standards)

* **Aturan Single-User Registrasi:**
  * Sebelum mendaftarkan akun baru, cek apakah tabel `user_accounts` sudah terisi.
  * Jika akun sudah ada dan `needs_credentials === 1`: Arahkan tombol Daftar langsung membuka modal `CompleteCredentialsModal` untuk mengamankan akun tersebut.
  * Jika akun sudah ada dan normal (`needs_credentials === 0`): Tolak pembuatan akun kedua dengan pesan tegas: *"Perangkat ini sudah terhubung dengan akun {email}. MyAsisten dirancang untuk 1 pengguna per perangkat. Silakan masuk menggunakan akun tersebut."*
* **Batas Panjang Input Terukur (UI & DB):**
  * Nama: `maxLength={60}`, minimal 2 karakter.
  * Email: `maxLength={254}` (RFC 5321).
  * Kata Sandi: `maxLength={128}`, minimal 8 karakter (dinaikkan dari 6) dan menolak kata sandi pasaran (*common passwords*).
* **Zero Password Retention:** Kata sandi HANYA boleh disimpan pada local component state (`useState`) selama form aktif. Dilarang keras menyimpan string kata sandi di Redux store, Redux action payload, AsyncStorage, SQLite polos, atau memori global.
* **Kosongkan State Password Setelah Submit:** Segera setelah tombol submit ditekan (baik proses berhasil atau gagal), panggil `setPassword('')` dan `setConfirmPassword('')`.
* **Zero Credential Logging:** Dilarang menulis `console.log(password)`, `console.log(form)`, atau logging kredensial dalam bentuk apa pun.
* **Jangan `trim()` Password:** Spasi pada kata sandi adalah karakter yang sah (passphrase). Hanya `email` dan `name` yang diproses `.trim()`. Kata sandi diproses apa adanya.
* **Integrasi Password Manager:**
  * Field Email: `autoComplete="email"`, `textContentType="emailAddress"`.
  * Field Password Login: `autoComplete="current-password"`, `textContentType="password"`.
  * Field Password Register: `autoComplete="new-password"`, `textContentType="newPassword"`.
* **Sanitasi Error DB Tak Terduga:** Error SQLite mentah (seperti *syntax error*, *disk full*, *table locked*) dilarang dibocorkan ke antarmuka pengguna. Jika terjadi unhandled SQLite exception, tangkap via `try/catch` dan tampilkan pesan generik: *"Terjadi kendala pada sistem lokal. Silakan coba beberapa saat lagi."*

---

## Global Constraints & Visual Criteria
- **Standar Aksesibilitas & Rasio Kontras (WCAG AA):**
  - Minimum tap target $\ge 48\text{px}$ pada seluruh field input dan tombol CTA.
  - Teks tombol `#FFFFFF` di atas latar `#2563EB`: rasio kontras terverifikasi **5.2:1** (lolos batas minimum AA 4.5:1).
  - Teks error `#DC2626` di atas kartu `#FFFFFF`: rasio kontras terverifikasi **4.8:1**.
  - Teks konfirmasi kata sandi cocok: menggunakan `#15803D` di atas `#FFFFFF` dengan rasio kontras terverifikasi **4.6:1** (lolos WCAG AA).
  - Setiap pesan error menampilkan ikon `AlertCircle` (12px) mendampingi teks, dengan properti `accessibilityLiveRegion="polite"`.
  - Toggle mata kata sandi memiliki label dinamis: `accessibilityLabel={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}`.
- **Spesifikasi State Input:**
  - *Default:* background `#F8FAFC`, border `1px solid #E2E8F0`, warna teks `#0F1B33`.
  - *Focus (Aktif):* background `#FFFFFF`, border `1.5px solid #2563EB`.
  - *Error:* background `#FEF2F2`, border `1.5px solid #DC2626`.
  - *Disabled (Saat Submit / Locked):* opacity `0.65`, `pointerEvents="none"`.
- **Geometri Form Ringkas (Optimal untuk Layar 360×640 dp):**
  - Background kanvas: `#F3F6FA`.
  - Kartu form: background `#FFFFFF`, border `1px solid #EDF1F7`, `borderRadius: 20`, padding `18px`.
  - Tinggi input: `48px`, `borderRadius: 14`, padding horizontal `14px`.
  - Form Register **disederhanakan menjadi 4 field inti**: Nama Lengkap, Email, Kata Sandi, Konfirmasi Kata Sandi. (Data Jenjang & Sekolah dipindah ke Profil untuk mencegah form tertutup keyboard).
- **Target Perangkat Uji:**
  - Android Layar Kecil (360×640 dp, hdpi/xhdpi).
  - Android Layar Standar (393×852 dp, xxhdpi).
  - iOS: iPhone SE (375×667 pt) dan iPhone 15 Pro (393×852 pt).

---

## Review Focus
1. **Pencegahan Pendaftaran Akun Ganda (Single-User Enforcement):** Mencoba mendaftar saat akun sudah ada akan ditolak secara ramah, memastikan data belajar lokal tidak tertimpa atau terbagi.
2. **Akun Migrasi Ditolak Login Konvensional:** Akun dengan `needs_credentials = 1` tidak memiliki password. Jika dicoba login via form, tolak dengan pesan: *"Akun ini belum memiliki kata sandi. Silakan lengkapi akun terlebih dahulu."*
3. **Email Normalization & Duplicate Handling:** Seluruh input email wajib diproses `.trim().toLowerCase()`. Database menerapkan `COLLATE NOCASE`. Error SQLite `UNIQUE constraint failed: user_accounts.email` ditangkap dan dikembalikan sebagai: *"Email ini sudah terdaftar. Silakan gunakan email lain atau masuk ke akunmu."*
4. **Anti-Enumeration pada Login:** Input kata sandi salah maupun email belum terdaftar menghasilkan pesan seragam: *"Email atau kata sandi salah. Silakan periksa kembali."*
5. **Pencegahan Startup Flash:** Splash screen (`expo-splash-screen`) ditahan hingga verifikasi sesi tuntas di Redux, mencegah kedipan `AuthScreen` bagi pengguna yang sudah login.
6. **Keamanan Toggle Mata iOS:** Menggunakan komponen `TextInput` tunggal tanpa mengubah `key` komponen (cukup toggle boolean `secureTextEntry`), disertai `autoCorrect={false}` dan `spellCheck={false}` untuk mencegah bug teks terhapus saat berpindah fokus di iOS.
7. **Auto-Focus ke Field Bermasalah:** Saat submit ditekan dalam keadaan tidak valid, kursor otomatis fokus ke field pertama yang bermasalah (Nama $\rightarrow$ Email $\rightarrow$ Kata Sandi $\rightarrow$ Konfirmasi).
8. **Indikator Real-Time Konfirmasi Kata Sandi:** Saat field konfirmasi diisi dan cocok dengan kata sandi, tampilkan label mikro hijau `#15803D` (*"Kata sandi cocok"*) dengan ikon `Check` (12px).
9. **Isolasi Backup:** Memastikan file backup JSON tidak membocorkan hash password atau data auth.

---

### Task 1: Kriptografi CSPRNG & Salted Hashing

**Files:**
- Create: `src/shared/utils/cryptoUtils.ts`
- Create: `src/shared/utils/__tests__/cryptoUtils.test.ts`

- [ ] **Step 1:** Buat `src/shared/utils/cryptoUtils.ts`:
  - `generateSalt(byteLength = 16): string`: Menggunakan `Crypto.getRandomValues(new Uint8Array(byteLength))` dari `expo-crypto`, diubah ke format hex string (32 karakter).
  - `generateSessionToken(byteLength = 32): string`: Menggunakan CSPRNG untuk membuat token sesi acak berkekuatan tinggi.
  - `hashPasswordWithSalt(password: string, salt: string): Promise<string>`: Menggunakan `Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, salt + password)`. (Jangan `trim()` password!).
  - `hashString(raw: string): Promise<string>`: Menghitung SHA-256 hash langsung untuk token sesi.
  - `timingSafeEqual(a: string, b: string): boolean`: Bandingkan dua string hash menggunakan perbandingan bitwise XOR berwaktu konstan untuk mencegah *timing attack*.
- [ ] **Step 2:** Tulis unit test di `cryptoUtils.test.ts`:
  - Di Jest Node environment, mock `expo-crypto` menggunakan modul bawaan `node:crypto` (`randomBytes` dan `createHash('sha256')`).
  - Uji: salt selalu 32 karakter hex acak.
  - Uji: salt berbeda menghasilkan hash berbeda untuk kata sandi yang sama.
  - Uji: spasi di awal/akhir password diperhitungkan (tidak terpotong).
  - Uji: `timingSafeEqual` mengembalikan `true` untuk string identik, dan `false` untuk string berbeda karakter/panjang.
- [ ] **Step 3:** Jalankan test suite untuk memastikan lulus.

---

### Task 2: Skema SQLite, Hardware Keystore Sesi, Rate Limiting, & Repository

**Files:**
- Modify: `package.json` (pastikan `expo-secure-store` terpasang)
- Modify: `src/db/client.ts`
- Modify: `src/db/repository.ts`
- Create: `src/db/__tests__/authRepository.test.ts`

- [ ] **Step 1:** Modifikasi `initDatabase` di `src/db/client.ts`:
  - Pastikan `PRAGMA foreign_keys = ON;` dijalankan di awal.
  - Eksekusi pembuatan tabel kredensial, sesi, dan rate limit:
  ```sql
  CREATE TABLE IF NOT EXISTS user_accounts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    salt TEXT NOT NULL,
    needs_credentials INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    last_login TEXT
  );

  CREATE TABLE IF NOT EXISTS active_sessions (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    user_id INTEGER NOT NULL,
    token_hash TEXT NOT NULL,
    logged_in_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES user_accounts (id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS auth_rate_limit (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    failed_attempts INTEGER NOT NULL DEFAULT 0,
    locked_until_ms INTEGER NOT NULL DEFAULT 0
  );
  ```
- [ ] **Step 2:** Tambahkan logika migrasi pengguna lama di `initDatabase`:
  - Periksa apakah `user_profile` memiliki data dengan `has_completed_onboarding = 1` dan `user_accounts` masih kosong.
  - Jika ya: Masukkan user migrasi dengan `name = user_profile.name`, `email = 'local_user_' || date() || '@myasisten.local'`, `salt = ''`, `password_hash = ''`, dan `needs_credentials = 1`.
  - Buat sesi token migrasi, simpan token di SecureStore, dan hash-nya di `active_sessions` agar pengguna lama langsung aktif tanpa terputus.
- [ ] **Step 3:** Implementasikan repository methods di `src/db/repository.ts` dengan **Defense-in-Depth**:
  - `checkRateLimit()`: Cek apakah waktu saat ini `< locked_until_ms`. Jika ya, hitung sisa detik dan kembalikan `{ isLocked: true, retryAfterSeconds }`. Jika sudah lewat, panggil `resetRateLimit()`.
  - `recordFailedAttempt()`: Tambahkan counter gagal. Jika counter mencapai $\ge 5$, set `locked_until_ms = Date.now() + 30000` (lockout 30 detik).
  - `resetRateLimit()`: Reset counter ke 0 dan `locked_until_ms = 0`.
  - `hasExistingAccount()`: `SELECT COUNT(*) as count FROM user_accounts;`.
  - `registerUser(name: string, email: string, password: string)`:
    - **Single-User Enforcement:** Jika `hasExistingAccount() > 0`, tolak dengan error: *"Perangkat ini sudah memiliki akun terdaftar. MyAsisten dirancang untuk 1 pengguna per perangkat."*
    - **Validasi Ulang Repository:** Cek `cleanName.length >= 2 && cleanName.length <= 60`, email regex valid (`cleanEmail.length <= 254`), `password.length >= 8 && password.length <= 128`, dan tolak common passwords.
    - Normalisasi: `const cleanEmail = email.trim().toLowerCase(); const cleanName = name.trim();`
    - Bangkitkan salt via `generateSalt()`, hitung `hashPasswordWithSalt(password, salt)`.
    - Simpan ke `user_accounts`. Tangkap SQLite constraint error `UNIQUE constraint failed: user_accounts.email` $\rightarrow$ kembalikan `{ ok: false, error: 'Email ini sudah terdaftar. Silakan gunakan email lain atau masuk ke akunmu.' }`.
    - Buat `rawSessionToken`, simpan ke `SecureStore.setItemAsync('auth_session_token', rawSessionToken)`, dan simpan `hashString(rawSessionToken)` ke `active_sessions`.
  - `completeUserCredentials(userId: number, email: string, password: string)`:
    - Validasi: Format email valid, email duplicate check (NOCASE), password min 8 char (max 128), bukan common password.
    - Salt baru + hash kata sandi baru.
    - Eksekusi: `UPDATE user_accounts SET email = ?, password_hash = ?, salt = ?, needs_credentials = 0 WHERE id = ?;`.
    - Perbarui sesi aktif dan kembalikan `{ ok: true, user }`.
  - `authenticateUser(email: string, password: string)`:
    - **Cek Rate Limit:** Jika terkunci, tolak seketika dengan sisa detik lockout.
    - **Validasi Ulang Repository:** Cek email dan password tidak kosong.
    - Normalisasi email: `.trim().toLowerCase()`.
    - Query: `SELECT * FROM user_accounts WHERE email = ? COLLATE NOCASE;`.
    - Jika user ditemukan tapi `needs_credentials === 1` $\rightarrow$ tolak dengan: *"Akun ini belum memiliki kata sandi. Silakan lengkapi akun terlebih dahulu."*
    - Jika user tidak ditemukan $\rightarrow$ panggil `recordFailedAttempt()`, return `{ ok: false, error: 'Email atau kata sandi salah. Silakan periksa kembali.' }`.
    - Hitung hash kata sandi input dengan `row.salt`, bandingkan menggunakan `timingSafeEqual(expectedHash, computedHash)`.
    - Jika tidak cocok $\rightarrow$ panggil `recordFailedAttempt()`, return `{ ok: false, error: 'Email atau kata sandi salah. Silakan periksa kembali.' }`.
    - Jika cocok: Panggil `resetRateLimit()`, update `last_login`, buat token sesi baru di SecureStore + hash di `active_sessions`, return `{ ok: true, user }`.
  - `getActiveSessionUser()`: Ambil token dari SecureStore. Jika null $\rightarrow$ return null. Hitung hash-nya, cocokkan dengan `active_sessions.token_hash`. Jika cocok kembalikan user akun aktif, jika tidak cocok kembalikan null.
  - `clearActiveSession()`: Hapus token dari `SecureStore` dan jalankan `DELETE FROM active_sessions;`.
- [ ] **Step 4:** Tulis unit test di `src/db/__tests__/authRepository.test.ts` menggunakan `better-sqlite3` in-memory database (`new Database(':memory:')`) dengan `PRAGMA foreign_keys = ON;` dan mock `expo-secure-store`:
  - Uji: Validasi ulang repository menolak data tidak valid sebelum query.
  - Uji: Single-user enforcement menolak pendaftaran akun kedua.
  - Uji: Akun migrasi (`needs_credentials = 1`) ditolak login biasa.
  - Uji: `completeUserCredentials` berhasil mengubah akun migrasi menjadi akun penuh.
  - Uji: Rate limit mengunci setelah 5 kali gagal berturut-turut, dan terbuka setelah lockout selesai.
  - Uji: Token SecureStore yang tidak cocok menyebabkan sesi ditolak (`null`).
  - Uji: Penolakan email duplikat *case-insensitive* (`COLLATE NOCASE`).
- [ ] **Step 5:** Jalankan `npx tsc --noEmit`.

---

### Task 3: Mesin Validasi Form Independen (`authValidation.ts`)

**Files:**
- Create: `src/shared/utils/authValidation.ts`
- Create: `src/shared/utils/__tests__/authValidation.test.ts`

- [ ] **Step 1:** Buat `src/shared/utils/authValidation.ts`:
  - `COMMON_PASSWORDS` set: daftar kata sandi pasaran (`12345678`, `password`, `qwertyui`, `myasisten`, dll).
  - `validateName(name: string)`:
    - Trim whitespace: `const v = name.trim();`
    - Jika `v.length === 0` $\rightarrow$ `{ isValid: false, message: 'Nama lengkap tidak boleh kosong.' }`.
    - Jika `v.length < 2` $\rightarrow$ `{ isValid: false, message: 'Nama minimal 2 karakter.' }`.
    - Jika `v.length > 60` $\rightarrow$ `{ isValid: false, message: 'Nama maksimal 60 karakter.' }`.
    - Else $\rightarrow$ `{ isValid: true, message: '' }`.
  - `validateEmail(email: string)`:
    - Trim whitespace: `const v = email.trim();`
    - Jika `v.length === 0` $\rightarrow$ `{ isValid: false, message: 'Email tidak boleh kosong.' }`.
    - Jika `v.length > 254` $\rightarrow$ `{ isValid: false, message: 'Email maksimal 254 karakter.' }`.
    - Jika `!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)` $\rightarrow$ `{ isValid: false, message: 'Format email tidak valid (contoh: siswa@sekolah.com).' }`.
    - Else $\rightarrow$ `{ isValid: true, message: '' }`.
  - `validateLoginPassword(password: string)`:
    - Jangan trim password! Hanya cek tidak boleh kosong: jika `password.length === 0` $\rightarrow$ `{ isValid: false, message: 'Kata sandi tidak boleh kosong.' }`. Else $\rightarrow$ `{ isValid: true, message: '' }`.
  - `validateRegisterPassword(password: string)`:
    - Jangan trim password!
    - Jika `password.length === 0` $\rightarrow$ `{ isValid: false, message: 'Kata sandi tidak boleh kosong.' }`.
    - Jika `password.length < 8` $\rightarrow$ `{ isValid: false, message: 'Kata sandi minimal 8 karakter.' }`.
    - Jika `password.length > 128` $\rightarrow$ `{ isValid: false, message: 'Kata sandi maksimal 128 karakter.' }`.
    - Jika `COMMON_PASSWORDS.has(password.toLowerCase())` $\rightarrow$ `{ isValid: false, message: 'Kata sandi terlalu mudah ditebak. Gunakan kombinasi huruf dan angka.' }`.
    - Else $\rightarrow$ `{ isValid: true, message: '' }`.
  - `validateConfirmPassword(password: string, confirm: string)`:
    - Jika `confirm.length === 0` $\rightarrow$ `{ isValid: false, message: 'Konfirmasi kata sandi tidak boleh kosong.' }`.
    - Jika `confirm !== password` $\rightarrow$ `{ isValid: false, message: 'Konfirmasi kata sandi tidak cocok.' }`.
    - Else $\rightarrow$ `{ isValid: true, message: '' }`.
- [ ] **Step 2:** Tulis unit test di `authValidation.test.ts` untuk memverifikasi seluruh cabang kondisi di atas (mencakup batas panjang 60, 254, 128, password 7 vs 8 karakter, dan common password rejection).
- [ ] **Step 3:** Jalankan test suite lokal untuk memastikan hijau.

---

### Task 4: Redux State & Root Reducer Reset

**Files:**
- Create: `src/features/auth/authSlice.ts`
- Modify: `src/store/store.ts`

- [ ] **Step 1:** Buat `src/features/auth/authSlice.ts`:
  ```typescript
  export interface AuthUser {
    id: number;
    name: string;
    email: string;
    needsCredentials?: boolean;
  }

  export interface AuthState {
    isAuthenticated: boolean;
    user: AuthUser | null;
    isLoading: boolean;
    authError: string | null;
    lockoutSecondsLeft: number;
  }
  ```
  - Pastikan kata sandi TIDAK PERNAH masuk ke dalam action atau state slice ini!
  - Aksi: `setAuthenticatedUser(user)`, `clearSession()`, `setAuthLoading(boolean)`, `setAuthError(string | null)`, `setLockoutTimer(number)`, `updateNeedsCredentials(boolean)`.
- [ ] **Step 2:** Modifikasi `src/store/store.ts` dengan **Root Reducer Reset Pattern**:
  - Gabungkan reducer aplikasi via `combineReducers`: `auth`, `user`, `tasks`, `schedule`, `notes`, `focus`.
  - Buat `rootReducer(state, action)`:
    ```typescript
    const combinedReducer = combineReducers({ ... });
    export const rootReducer = (state: any, action: any) => {
      if (action.type === 'auth/clearSession') {
        state = undefined; // Bersihkan seluruh memori slice ke initialState masing-masing!
      }
      return combinedReducer(state, action);
    };
    ```
- [ ] **Step 3:** Jalankan `npx tsc --noEmit`.

---

### Task 5: UI AuthScreen & CompleteCredentialsModal (Ergonomi Keyboard, Accessibility, Auto-Focus)

**Files:**
- Create: `src/features/auth/components/LoginForm.tsx`
- Create: `src/features/auth/components/RegisterForm.tsx`
- Create: `src/features/auth/components/CompleteCredentialsModal.tsx`
- Create: `src/features/auth/components/SecureCredentialsBanner.tsx`
- Create: `src/features/auth/AuthScreen.tsx`

- [ ] **Step 1:** Buat `LoginForm.tsx`:
  - Input Email: `maxLength={254}`, `autoComplete="email"`, `textContentType="emailAddress"`, `keyboardType="email-address"`, `autoCapitalize="none"`, `returnKeyType="next"`.
  - Input Password: `maxLength={128}`, `autoComplete="current-password"`, `textContentType="password"`, `secureTextEntry={!showPassword}`, tombol mata berlabel dinamis `accessibilityLabel={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}`, `autoCorrect={false}`, `spellCheck={false}`, `returnKeyType="done"`.
  - Sanitasi State: Panggil `setPassword('')` segera setelah submit dijalankan. Dilarang me-log password!
  - Auto-Focus Error: Jika submit gagal validasi, panggil `ref.current?.focus()` pada field pertama yang error.
  - Penanganan Lockout: Jika terkunci oleh rate-limit, tombol submit dinonaktifkan dengan hitung mundur detik.
  - Tombol Submit (48px tinggi): Text *"Masuk ke Akun"*, status loading menampilkan `ActivityIndicator` putih `#FFFFFF`.
- [ ] **Step 2:** Buat `RegisterForm.tsx`:
  - **4 Field Inti:**
    1. Nama Lengkap (`maxLength={60}`, `autoComplete="name"`, `returnKeyType="next"`).
    2. Email (`maxLength={254}`, `autoComplete="email"`, `textContentType="emailAddress"`, `keyboardType="email-address"`, `autoCapitalize="none"`, `returnKeyType="next"`).
    3. Kata Sandi (min 8 karakter, `maxLength={128}`, `autoComplete="new-password"`, `textContentType="newPassword"`, `secureTextEntry`).
    4. Konfirmasi Kata Sandi (`maxLength={128}`, `autoComplete="new-password"`, `textContentType="newPassword"`, `secureTextEntry`, `returnKeyType="done"`).
  - Sanitasi State: Reset `setPassword('')` dan `setConfirmPassword('')` pasca submit. Dilarang `trim()` password!
  - Indikator kecocokan *live*: Teks hijau `#15803D` *"Kata sandi cocok"* dengan ikon `Check` (12px) saat kedua input identik dan valid.
  - Auto-Focus Error: Menekan tombol submit saat invalid memicu `ref.current?.focus()` pada field bermasalah urutan pertama (Nama $\rightarrow$ Email $\rightarrow$ Kata Sandi $\rightarrow$ Konfirmasi).
  - Tombol Submit (48px tinggi): Text *"Buat Akun Baru"*.
- [ ] **Step 3:** Buat `CompleteCredentialsModal.tsx`:
  - Modal form untuk pengguna migrasi: Input Email, Kata Sandi (min 8), Konfirmasi Kata Sandi.
  - Memanggil `LocalDataRepository.completeUserCredentials()`, memperbarui status Redux, dan menutup modal.
- [ ] **Step 4:** Buat `SecureCredentialsBanner.tsx`:
  - Banner peringatan di Beranda & Profil untuk user dengan `needs_credentials === 1`: *"Amankan akunmu dengan email & kata sandi agar data tidak hilang."* Membuka `CompleteCredentialsModal`.
- [ ] **Step 5:** Buat `AuthScreen.tsx`:
  - Dibungkus `KeyboardAvoidingView` (`behavior={Platform.OS === 'ios' ? 'padding' : undefined}`) dan `ScrollView` (`keyboardShouldPersistTaps="handled"`).
  - **Hero Header Ringkas:** Maskot `assets/semangat.png` (ukuran 72×72px), Judul *"MyAsisten"*, Subjudul *"Asisten Belajar & Jadwal Pintar"*.
  - **Segmented Control:** Bar switch instan `[ Masuk | Daftar ]` tanpa animasi jeda.
  - Jika perangkat sudah memiliki akun normal, tab "Daftar" menampilkan dialog pencegahan akun ganda. Jika memiliki akun migrasi, tab "Daftar" membuka `CompleteCredentialsModal`.
- [ ] **Step 6:** Verifikasi tampilan pada resolusi 360×640 dp.

---

### Task 6: Integrasi Auth Gate, Sanitasi Backup, & Dialog Logout Aman

**Files:**
- Modify: `App.tsx`
- Modify: `src/features/profile/ProfileScreen.tsx`

- [ ] **Step 1:** Modifikasi `src/features/profile/ProfileScreen.tsx` (Sanitasi Backup):
  - Pada fungsi `handleBackupNow`, pastikan objek `backupData` HANYA mengekspor: `profile` (nama, jenjang, exp, streak), `subjects`, `schedules`, `tasks`, `exams`, dan `notes`.
  - **Dilarang keras menyertakan data kredensial, salt, atau password hash dalam format JSON apa pun!**
- [ ] **Step 2:** Modifikasi `App.tsx`:
  - Pasang `SplashScreen.preventAutoHideAsync()`.
  - Saat startup di `prepare()`:
    1. Inisialisasi SQLite database (`initDatabase`).
    2. Cek sesi aktif: `LocalDataRepository.getActiveSessionUser()` (validasi hash token via `SecureStore`).
    3. Jika sesi aktif ada: dispatch `setAuthenticatedUser(user)`, sinkronkan `userSlice`, dan set status autentikasi.
    4. Lepas splash screen dengan `SplashScreen.hideAsync()` hanya setelah status sesi Redux siap.
  - Auth Gate: Jika `isAuthenticated === true` render `BottomTabNavigator`, jika `false` render `AuthScreen`.
- [ ] **Step 3:** Modifikasi `src/features/profile/ProfileScreen.tsx` (Logout Flow):
  - Tambahkan tombol `Keluar Akun` di kartu bawah (ikon `LogOut`, border `#FECACA`, background `#FEF2F2`, teks `#DC2626`).
  - Jika `user.needsCredentials === true`:
    - Munculkan dialog peringatan keras: *"Peringatan: Akun Belum Diamankan. Kamu belum membuat email dan kata sandi. Jika keluar sekarang, data belajarmu tidak dapat diakses kembali. [Lengkapi Kredensial] [Tetap Keluar]"*.
  - Jika akun normal:
    - Munculkan konfirmasi: *"Keluar dari Akun?"*, *"Kamu perlu memasukkan email dan kata sandi kembali untuk masuk."*.
  - Saat konfirmasi: Panggil `LocalDataRepository.clearActiveSession()` (menghapus token di SecureStore dan record SQLite), dispatch `clearSession()` (memicu Root Reducer Reset ke seluruh store), lalu kembali ke `AuthScreen`.
- [ ] **Step 4:** Jalankan `npx tsc --noEmit`.

---

### Task 7: Verifikasi Menyeluruh & QA Matrix

- [ ] **Step 1:** Jalankan semua unit test: `bun run test` / `jest` (`cryptoUtils.test.ts`, `authValidation.test.ts`, `authRepository.test.ts`).
- [ ] **Step 2:** Uji batas panjang input (nama > 60 ditolak/terpotong, email > 254 ditolak, password < 8 ditolak).
- [ ] **Step 3:** Uji penolakan common password ("12345678", "password", dll).
- [ ] **Step 4:** Uji kasus input kosong pada Login dan Register (pesan error spesifik muncul, kursor otomatis fokus ke field pertama yang bermasalah).
- [ ] **Step 5:** Uji pendaftaran email duplikat dengan variasi huruf besar/kecil (`Budi@Sekolah.com` vs `budi@sekolah.com`) $\rightarrow$ ditolak dengan pesan: *"Email ini sudah terdaftar. Silakan gunakan email lain atau masuk ke akunmu."*.
- [ ] **Step 6:** Uji single-user enforcement: coba mendaftar akun baru saat akun sudah ada $\rightarrow$ ditolak dengan dialog tegas.
- [ ] **Step 7:** Uji login dengan password salah $\rightarrow$ muncul pesan anti-enumeration: *"Email atau kata sandi salah. Silakan periksa kembali."*.
- [ ] **Step 8:** Uji rate-limit lockout: coba login salah 5 kali berturut-turut $\rightarrow$ tombol terkunci selama 30 detik dengan hitung mundur.
- [ ] **Step 9:** Uji restart aplikasi (kill app dan buka kembali) $\rightarrow$ pastikan langsung masuk ke Beranda tanpa flash layar login.
- [ ] **Step 10:** Uji alur logout $\rightarrow$ verifikasi Redux store bersih (seluruh task dan schedule kosong di memori) dan kembali ke `AuthScreen`.
- [ ] **Step 11:** Uji ekspor backup di Profil $\rightarrow$ pastikan file JSON cadangan bersih dari password hash dan salt.
- [ ] **Step 12:** Uji responsivitas keyboard pada viewport 360×640 dp.
