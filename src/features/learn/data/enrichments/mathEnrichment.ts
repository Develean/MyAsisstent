import type { ChapterEnrichment } from '../types';

export const MATH_ENRICHMENT: Record<string, ChapterEnrichment[]> = {
  'mt-probabilitas-dasar': [
    {
      introParagraph:
        'Kalau kamu baru belajar peluang dari nol, buang dulu bayangan rumus ribet—peluang sejatinya cuma perbandingan antara "berapa banyak cara hasil yang kita mau bisa terjadi" dibagi "berapa banyak TOTAL semua kemungkinan hasil yang setara". Bayangkan kamu punya kantong berisi 3 bola merah, 5 bola biru, dan 2 bola kuning (total 10 bola). Karena semua bola ukurannya sama, peluang menarik bola merah secara acak langsung kelihatan: 3 dari 10, atau 3/10 = 0,3 (30%).',
      deepeningParagraphs: [
        'Dari contoh kantong 10 bola tadi, mari praktikkan aturan komplemen biar kamu benar-benar menguasainya. Jika ditanya berapa peluang terambil BUKAN bola merah, kamu punya dua cara: hitung manual bola biru + kuning = 5 + 2 = 7 → 7/10 = 70%, ATAU pakai rumus komplemen P(Bukan Merah) = 1 - P(Merah) = 1 - 3/10 = 7/10 = 70%. Untuk kasus kecil dua cara sama mudahnya, tetapi untuk soal seperti "peluang muncul MINIMAL satu angka 6 dari 4 kali lempar dadu", menghitung lawan kejadiannya ("tidak ada angka 6 sama sekali": (5/6)⁴ ≈ 48,2%, lalu 1 - 48,2% = 51,8%) jauh lebih cepat dan bebas salah hitung.',
        'Kesalahan paling umum pemula dalam probabilitas adalah lupa memastikan apakah semua hasil di ruang sampel S benar-benar punya peluang setara (equally likely). Misalnya saat melempar dua dadu, jumlah mata dadu bisa 2 sampai 12 (ada 11 angka), tetapi peluang dapat jumlah 2 BUKAN 1/11! Jumlah 2 hanya punya 1 pasangan (1,1), sedangkan jumlah 7 punya 6 pasangan—jadi ruang sampel yang setara adalah 36 pasangan, bukan 11 angka. Selalu bangun ruang sampel setara dulu sebelum membagi!',
      ],
      citation: {
        quote:
          'Peluang kejadian A pada ruang sampel dengan hasil yang sama besar peluangnya didefinisikan sebagai P(A) = n(A) / n(S), dengan 0 ≤ P(A) ≤ 1 dan aturan komplemen P(A) = 1 - P(A\').',
        source: 'OpenStax Introductory Statistics 2e — Chapter 3.1 Terminology',
        url: 'https://openstax.org/books/introductory-statistics-2e/pages/1-introduction',
      },
    },
    {
      introParagraph:
        'Untuk memahami peluang bersyarat dari nol, bayangkan kamu sedang menebak apakah seorang siswa acak di sekolahmu suka Kimia. Tanpa informasi apa-apa, kamu membandingkannya terhadap seluruh 100 siswa di sekolah. Tetapi begitu seseorang membisikkan fakta baru—"siswa yang kita pilih ini SUDAH PASTI anggota klub Fisika (yang cuma berisi 40 orang)"—seluruh 60 siswa di luar klub Fisika langsung dicoret dari hitungan! Semesta ruang sampelmu menyempit menjadi 40 orang.',
      deepeningParagraphs: [
        'Mari hitung perlahan contoh klub tadi agar rumusnya menempel di kepala tanpa menghafal buta. Dari 40 anggota klub Fisika, ternyata 20 orang juga menyukai Kimia. Maka peluang seorang siswa suka Kimia DENGAN SYARAT ia diketahui anggota Fisika adalah P(Kimia | Fisika) = 20 / 40 = 0,5 (50%). Perhatikan pembaginya: kita membagi dengan 40 (jumlah anggota Fisika), BUKAN 100 (total siswa). Inilah makna sebenarnya dari garis tegak "|" pada rumus P(A | B) = P(A ∩ B) / P(B).',
        'Kekeliruan klasik yang bahkan sering menjebak orang dewasa adalah menukar urutan P(A | B) dengan P(B | A)—dikenal sebagai Prosecutor’s Fallacy. Peluang "tes positif JIKA benar-benar sakit" (95%) sangat berbeda dengan peluang "benar-benar sakit JIKA tes positif" (bisa cuma 16,1% bila penyakitnya langka 1%). Setiap kali membaca hasil tes medis, filter spam, atau prediksi cuaca, selalu tanyakan: "Ini peluang A jika B, atau B jika A?"',
      ],
      citation: {
        quote:
          'Peluang bersyarat P(A | B) = P(A ∩ B) / P(B) mempersempit ruang sampel hanya pada kejadian B yang sudah diketahui terjadi, dan menjadi landasan Teorema Bayes.',
        source: 'OpenStax Introductory Statistics 2e — Chapter 3.2 Independent & Mutually Exclusive Events',
        url: 'https://openstax.org/books/introductory-statistics-2e/pages/1-introduction',
      },
    },
    {
      introParagraph:
        'Kalau seseorang memberitahumu "rata-rata nilai kelas ini 65", jangan buru-buru menyimpulkan seluruh kelas nilainya jelek. Sebelum menelan angka rata-rata (mean), kita harus tahu cara kerja dua ukuran pemusatan utama dari nol: Mean menjumlahkan seluruh angka lalu membaginya rata, sedangkan Median mengurutkan seluruh angka dari terkecil ke terbesar lalu menunjuk angka yang berdiri tepat di tengah.',
      deepeningParagraphs: [
        'Lihat langkah hitungnya pada 5 nilai kuis ini: 70, 75, 80, 80, dan 20 (ada satu siswa yang sedang sakit dan cuma sempat mengisi sebagian soal). Pertama, urutkan datanya: 20, 70, 75, 80, 80. Sekarang hitung Mean = (20 + 70 + 75 + 80 + 80) / 5 = 325 / 5 = 65. Sekarang lihat Median (data urutan ke-3 dari 5): nilainya 75! Bandingkan keduanya: 4 dari 5 siswa nilainya 70–80, tetapi satu nilai ekstrem 20 langsung menarik rata-rata turun 10 poin jadi 65. Median (75) tidak bergeming sedikit pun oleh angka 20 tersebut.',
        'Bagaimana jika jumlah datanya genap, misalnya 6 data terurut: 10, 12, 14, 16, 18, 98? Karena tidak ada satu angka persis di tengah, kita cukup mengambil rata-rata dari dua angka tengah (urutan ke-3 dan ke-4): Median = (14 + 16) / 2 = 15, sementara Mean-nya melambung ke 28. Menurut OpenStax Introductory Statistics 2e (Bab 2.5), setiap kali kamu membaca statistik gaji, harga properti, atau nilai kelas yang rawan outlier, selalu cek Mediannya terlebih dahulu.',
      ],
      citation: {
        quote:
          'Ketika kumpulan data mengandung nilai ekstrem (outlier) atau distribusinya miring (skewed), median merupakan ukuran pemusatan yang lebih tahan dan jujur dibandingkan mean aritmetika.',
        source: 'OpenStax Introductory Statistics 2e — Chapter 2.5 & 2.6 Measures of Center and Skewness',
        url: 'https://openstax.org/books/introductory-statistics-2e/pages/1-introduction',
      },
    },
    {
      introParagraph:
        'Statistik bisa menjadi alat bantu luar biasa untuk melihat kebenaran, tetapi di tangan yang ceroboh angka yang 100% akurat pun bisa menghasilkan kesimpulan yang 100% terbalik. Dua jebakan paling terkenal yang wajib dikuasai pelajar dari nol adalah Gambler’s Fallacy (mengira kejadian acak punya ingatan) dan Paradoks Simpson (menggabungkan kelompok yang tidak sebanding).',
      deepeningParagraphs: [
        'Mari kita uji intuisi Gambler’s Fallacy pelan-pelan. Kalau sebuah koin setimbang dilempar 5 kali dan semuanya keluar Angka, peluang muncul 5 Angka berturut-turut SEBELUM lemparan dimulai memang kecil: (1/2)⁵ = 1/32 (3,1%). Kesalahan orang adalah mengira angka 3,1% itu memengaruhi lemparan ke-6. Begitu 5 lemparan pertama SUDAH terjadi, masa lalu tidak bisa mengubah fisik koin—lemparan ke-6 berdiri sendiri dengan peluang persis 1/2 (50% Angka, 50% Gambar).',
        'Sementara pada Paradoks Simpson, bayangkan kamu membandingkan Rumah Sakit rujukan besar (angka kematian 4%) vs Klinik umum kecil (angka kematian 1%). Jika kamu menelan angka gabungan mentah-mentah, Klinik terlihat 4× lebih hebat! Padahal begitu datanya dipecah berdasarkan tingkat keparahan pasien (variabel tersembunyi), RS besar menangani pasien gawat darurat kritis sedangkan klinik menangani flu ringan—pada pasien dengan tingkat keparahan sama, RS besar justru jauh lebih menyelamatkan nyawa. Pelajaran pentingnya: jangan pernah menarik kesimpulan dari angka agregat sebelum memecahnya per subkelompok.',
      ],
      citation: {
        quote:
          'Pada percobaan acak yang saling bebas, hasil lampau tidak mengubah peluang hasil berikutnya; sedangkan pada analisis data agregat, variabel perancu (confounding) dapat membalik arah tren (Paradoks Simpson).',
        source: 'OpenStax Introductory Statistics 2e — Chapter 3.2 Independence & Confounding',
        url: 'https://openstax.org/books/introductory-statistics-2e/pages/1-introduction',
      },
    },
  ],
  'mt-logika-matematika': [
    {
      introParagraph:
        'Logika matematika terdengar menyeramkan hanya karena simbolnya (`¬`, `∧`, `∨`), padahal intinya adalah tata bahasa paling jujur untuk menentukan apakah sebuah kalimat bernilai Benar atau Salah tanpa celah multitafsir. Dari nol, kenali dulu apa itu proposisi: kalimat deklaratif yang punya nilai kebenaran pasti (misalnya "7 adalah bilangan prima" = Benar), bukan pertanyaan ("Jam berapa sekarang?") atau perintah ("Tutup pintunya!").',
      deepeningParagraphs: [
        'Setelah paham kalimat tunggal, kita menggabungkannya dengan dua penghubung utama: DAN (`∧`, bernilai Benar HANYA jika KEDUA pernyataan benar) serta ATAU (`∨`, bernilai Benar jika MINIMAL SALAH SATU benar). Sekarang lihat bagian yang paling sering membuat pemula keliru: mencari negasi (ingkaran) kalimat majemuk. Misalkan ada pernyataan: "Saya membawa pulpen DAN membawa kalkulator." Negasinya BUKAN "Saya tidak membawa pulpen DAN tidak membawa kalkulator"!',
        'Pikirkan pelan-pelan: syarat agar kalimat "saya membawa keduanya" menjadi SALAH cukup salah satu saja tidak dibawa—entah tidak bawa pulpen, tidak bawa kalkulator, atau tidak bawa keduanya. Itulah isi Hukum De Morgan (OpenStax Contemporary Mathematics, Bab 2.4): `¬(p ∧ q) ≡ ¬p ∨ ¬q` (negasi dari DAN berubah menjadi ATAU) dan `¬(p ∨ q) ≡ ¬p ∧ ¬q` (negasi dari ATAU berubah menjadi DAN). Aturan ini bukan cuma keluar di ujian matematika, tapi dipakai setiap hari saat menulis kondisi `if` di pemrograman!',
      ],
      citation: {
        quote:
          'Hukum De Morgan menyatakan bahwa negasi konjungsi setara dengan disjungsi dari masing-masing negasinya: ¬(p ∧ q) ≡ (¬p ∨ ¬q), dan ¬(p ∨ q) ≡ (¬p ∧ ¬q).',
        source: 'OpenStax Contemporary Mathematics — Chapter 2.4 Truth Tables & De Morgan’s Laws',
        url: 'https://openstax.org/books/contemporary-mathematics/pages/2-1-statements-and-quantifiers',
      },
    },
    {
      introParagraph:
        'Dari semua tabel kebenaran di logika matematika, bagian yang paling sering bikin siswa garuk-garuk kepala adalah implikasi `p → q` ("Jika p, maka q"). Kenapa saat `p` Salah dan `q` Salah, pernyataan `p → q` tetap dianggap Benar? Cara paling jitu memahaminya dari nol adalah berhenti menghafal tabel B/S dan mulai membayangkan `p → q` sebagai SEBUAH KONTRAK JANJI.',
      deepeningParagraphs: [
        'Bayangkan gurumu berjanji: "Jika nilai ujianmu ≥ 80 (p), maka kamu bebas remedial (q)." Mari uji keempat skenario: (1) Nilaimu 85 dan bebas remedial → janji ditepati (Benar). (2) Nilaimu 85 TAPI tetap disuruh remedial → guru MELANGGAR janji (Salah!). (3) Nilaimu 70 dan ikut remedial → syarat tidak terpenuhi, guru tidak melanggar apa pun (Benar). (4) Nilaimu 70 tapi guru bermurah hati tetap membebaskanmu remedial → apakah guru melanggar janji "kalau ≥ 80 bebas"? Tidak! Karena janji itu tidak pernah melarang nilai 70 bebas (Benar).',
        'Dari analogi kontrak itu, kamu otomatis paham dua fakta penting tanpa menghafal: pertama, implikasi `p → q` HANYA salah pada satu kondisi tunggal (`p` Benar dan `q` Salah); kedua, negasi dari "Jika p maka q" bukanlah kalimat "Jika..." lagi, melainkan `p ∧ ¬q` ("Nilaimu ≥ 80 DAN kamu tetap ikut remedial"—persis kejadian yang membuktikan janji itu diingkari).',
      ],
      citation: {
        quote:
          'Pernyataan bersyarat (implikasi) p → q hanya bernilai salah ketika hipotesis p benar sementara kesimpulan q salah; oleh karena itu negasinya adalah p ∧ ¬q.',
        source: 'OpenStax Contemporary Mathematics — Chapter 2.5 Conditional Statements',
        url: 'https://openstax.org/books/contemporary-mathematics/pages/2-1-statements-and-quantifiers',
      },
    },
    {
      introParagraph:
        'Salah satu kesalahan penalaran paling berbahaya—baik di soal UTBK maupun di diskusi kehidupan nyata—adalah membalik kalimat "Jika A maka B" sembarangan menjadi "Jika B maka A". Padahal dalam logika, dua kalimat itu sama sekali berbeda nilainya! Mari kita bedah ketiga bentuk turunan implikasi dari nol supaya kamu tidak pernah tertukar lagi.',
      deepeningParagraphs: [
        'Ambil pernyataan dasar yang 100% Benar: "Jika suatu bilangan habis dibagi 4 (p), maka bilangan itu genap (q)." Sekarang coba kita balik urutannya menjadi Konvers (`q → p`): "Jika suatu bilangan genap, maka habis dibagi 4." Benarkah? SALAH! Angka 6 adalah bilangan genap, tetapi 6 tidak habis dibagi 4. Begitu pula Inversnya (`¬p → ¬q`): "Jika tidak habis dibagi 4, maka bukan genap"—SALAH juga karena angka 6 tidak habis dibagi 4 namun tetap genap.',
        'Sekarang lihat Kontraposisinya (`¬q → ¬p`, dibalik sekaligus dinegasikan): "Jika suatu bilangan BUKAN genap (ganjil), maka ia TIDAK habis dibagi 4." Benarkah? 100% PASTI BENAR! Menurut OpenStax Contemporary Mathematics (Bab 2.6), sebuah implikasi `p → q` SELALU ekuivalen logis dengan kontraposisinya `¬q → ¬p`. Jadi kapan pun kamu kesulitan membuktikan `p → q` secara langsung, kamu boleh membuktikan kontraposisinya `¬q → ¬p` dan hasilnya sah secara matematis.',
      ],
      citation: {
        quote:
          'Setiap implikasi p → q selalu ekuivalen secara logis dengan kontraposisinya (¬q → ¬p), namun tidak ekuivalen dengan konvers (q → p) maupun invers (¬p → ¬q).',
        source: 'OpenStax Contemporary Mathematics — Chapter 2.6 Equivalent Statements',
        url: 'https://openstax.org/books/contemporary-mathematics/pages/2-1-statements-and-quantifiers',
      },
    },
    {
      introParagraph:
        'Tujuan akhir belajar logika bukan sekadar mengisi tabel huruf B dan S, melainkan menarik kesimpulan yang kokoh dari beberapa premis dan langsung mencium argumen yang keliru. Ada dua aturan emas penarikan kesimpulan deduktif yang wajib kamu kuasai sampai otomatis: Modus Ponens dan Modus Tollens.',
      deepeningParagraphs: [
        'Modus Ponens bekerja lurus ke depan: jika "Jika Wi-Fi kampus mati (p), maka sistem absen offline (q)" benar, dan faktanya "Wi-Fi kampus mati (p)", maka kesimpulan sahnya "sistem absen offline (q)". Modus Tollens bekerja mundur lewat kontraposisi: jika premis kedua menyatakan "sistem absen sedang ONLINE (¬q)", maka kesimpulan yang 100% valid adalah "Wi-Fi kampus TIDAK mati (¬p)".',
        'Sekarang waspadai dua jebakan kembarannya yang tampak mirip padahal SALAH (fallacy): (1) Menegaskan akibat (`p → q` dan `q`, lalu menyimpulkan `p`): sistem absen offline BELUM TENTU karena Wi-Fi mati—bisa saja servernya sedang perawatan! (2) Menyangkal sebab (`p → q` dan `¬p`, lalu menyimpulkan `¬q`): Wi-Fi hidup belum tentu absen online kalau servernya sedang rusak. Dengan selalu mengecek pola Ponens (`p → q, p ⊢ q`) dan Tollens (`p → q, ¬q ⊢ ¬p`), kamu bisa membedah soal logika maupun argumen debat dengan presisi tinggi.',
      ],
      citation: {
        quote:
          'Modus Ponens ([p → q, p] ⊢ q) dan Modus Tollens ([p → q, ¬q] ⊢ ¬p) adalah dua bentuk inferensi deduktif valid yang menjamin kebenaran kesimpulan bila seluruh premisnya benar.',
        source: 'OpenStax Contemporary Mathematics — Chapter 2.7 Logical Arguments',
        url: 'https://openstax.org/books/contemporary-mathematics/pages/2-1-statements-and-quantifiers',
      },
    },
  ],
  'mt-fungsi-dan-grafik': [
    {
      introParagraph:
        'Kalau kata `f(x)` di papan tulis sering bikin kening berkerut, mari kita reset dari nol total: bayangkan fungsi sebagai mesin penjual minuman otomatis (vending machine). Kamu memasukkan satu kode masukan `x` (domain), mesin memprosesnya lewat satu aturan tetap `f`, lalu mengeluarkan TEPAT SATU minuman hasil `y = f(x)` (range). Mesin akan dianggap rusak kalau satu tombol yang sama tiba-tiba kadang mengeluarkan air putih, kadang kopi—begitu pula fungsi: satu nilai `x` tidak boleh menghasilkan dua nilai `y` berbeda.',
      deepeningParagraphs: [
        'Mari langsung terapkan ke contoh kehidupan nyata: tarif fotokopi di dekat sekolah mematok Rp500 per halaman ditambah biaya jilid tetap Rp2.000. Dalam bahasa fungsi, aturan mesinnya adalah `f(x) = 500x + 2.000`, dengan `x` adalah jumlah halaman. Kalau kamu mencetak 12 halaman, cukup masukkan `x = 12` ke mesin: `f(12) = 500(12) + 2.000 = 6.000 + 2.000 = Rp8.000`. Bahkan saat `x = 0`, `f(0) = 2.000` langsung memberi tahu arti konstanta 2.000: biaya tetap awal sebelum ada satu halaman pun yang dicetak.',
        'Bagaimana cara mengecek apakah sebuah kurva pada grafik adalah fungsi atau bukan? Menurut OpenStax Algebra and Trigonometry 2e (Bab 3.1), gunakan Uji Garis Vertikal (Vertical Line Test): bayangkan penggaris tegak lurus digeser dari kiri ke kanan melintasi grafik. Jika penggaris hanya memotong kurva di PALING BANYAK satu titik pada setiap posisi `x`, itu adalah fungsi. Jika memotong di dua titik sekaligus (seperti gambar lingkaran penuh), berarti satu `x` punya dua `y`—bukan fungsi!',
      ],
      citation: {
        quote:
          'Sebuah relasi merupakan fungsi jika setiap elemen pada daerah asal (domain x) dipetakan ke tepat satu elemen pada daerah hasil (range y), yang secara grafis memenuhi Vertical Line Test.',
        source: 'OpenStax Algebra and Trigonometry 2e — Chapter 3.1 Functions and Function Notation',
        url: 'https://openstax.org/books/algebra-and-trigonometry-2e/pages/1-introduction-to-prerequisites',
      },
    },
    {
      introParagraph:
        'Fungsi paling sederhana sekaligus paling sering dipakai memodelkan dunia nyata adalah Fungsi Linear: `f(x) = mx + b`, yang grafiknya selalu berupa garis lurus. Banyak siswa hafal rumusnya tetapi lupa arti dua huruf kunci `m` dan `b`. Padahal artinya super konkret: `b` adalah titik awal saat `x = 0`, dan `m` (gradien/kemiringan) adalah seberapa cepat `y` naik atau turun setiap kali `x` bertambah 1 langkah.',
      deepeningParagraphs: [
        'Mari kita kerjakan satu contoh lengkap dari nol sampai dapat rumusnya sendiri. Misalkan baterai HP-mu tersisa 80% pada menit ke-0, lalu dipakai menonton dan tersisa 50% pada menit ke-30 secara konstan. Kita punya dua titik data: `(0, 80)` dan `(30, 50)`. Langkah 1, hitung laju perubahannya: `m = (y2 - y1) / (x2 - x1) = (50 - 80) / (30 - 0) = -30 / 30 = -1`. Tanda minus langsung punya arti fisik: baterai BERKURANG 1% setiap 1 menit.',
        'Langkah 2, karena saat `t = 0` nilainya 80, maka `b = 80`. Jadilah model fungsinya: `B(t) = -1t + 80 = 80 - t`. Dengan rumus buatanmu sendiri ini, kamu langsung bisa memprediksi kapan baterai habis total (`B(t) = 0`): `80 - t = 0` → `t = 80 menit`. Begitu kamu melihat `m` sebagai "kecepatan perubahan" dan `b` sebagai "posisi start", membaca grafik garis lurus menjadi semudah membaca papan skor.',
      ],
      citation: {
        quote:
          'Pada fungsi linear f(x) = mx + b, gradien m = (y2 - y1) / (x2 - x1) mewakili laju perubahan konstan terhadap x, sedangkan konstanta b menyatakan nilai awal saat x = 0.',
        source: 'OpenStax Algebra and Trigonometry 2e — Chapter 4.1 Linear Functions',
        url: 'https://openstax.org/books/algebra-and-trigonometry-2e/pages/1-introduction-to-prerequisites',
      },
    },
    {
      introParagraph:
        'Tidak semua hal di alam bergerak lurus dengan kecepatan tetap—lemparan bola basket melengkung naik lalu turun, dan keuntungan usaha kadang naik hingga titik optimal lalu turun saat biaya produksi membengkak. Untuk memodelkan gerak melengkung yang punya satu puncak tertinggi atau satu lembah terendah, matematika memakai Fungsi Kuadrat: `f(x) = ax² + bx + c`.',
      deepeningParagraphs: [
        'Cara membaca grafik parabola dari nol cukup perhatikan tiga petunjuk cepat. Pertama, lihat tanda `a` di depan `x²`: jika `a > 0` parabola tersenyum (terbuka ke atas, punya titik minimum), jika `a < 0` parabola cemberut (terbuka ke bawah, punya titik maksimum). Kedua, cari sumbu simetri—posisi `x` tepat di titik puncak—memakai rumus `x_puncak = -b / (2a)`. Ketiga, masukkan `x_puncak` kembali ke `f(x)` untuk menemukan tinggi maksimum/minimumnya.',
        'Coba langsung pada kasus bola yang dilempar ke atas dengan tinggi `h(t) = -5t² + 20t` (meter, `t` dalam detik). Di sini `a = -5` (negatif → ada titik tertinggi) dan `b = 20`. Waktu mencapai puncak: `t = -20 / (2 × -5) = -20 / -10 = 2 detik`. Lalu masukkan `t = 2` ke rumus: `h(2) = -5(2²) + 20(2) = -20 + 40 = 20 meter`. Dalam 3 baris hitungan saja, kamu tahu bola mencapai puncak 20 meter tepat di detik ke-2 dan akan jatuh kembali ke tanah di detik ke-4 karena parabola selalu simetris!',
      ],
      citation: {
        quote:
          'Grafik fungsi kuadrat f(x) = ax² + bx + c berbentuk parabola simetris terhadap garis x = -b / (2a), dengan titik puncak berupa nilai minimum jika a > 0 dan nilai maksimum jika a < 0.',
        source: 'OpenStax Algebra and Trigonometry 2e — Chapter 5.1 Quadratic Functions',
        url: 'https://openstax.org/books/algebra-and-trigonometry-2e/pages/1-introduction-to-prerequisites',
      },
    },
    {
      introParagraph:
        'Perbedaan paling mendasar antara pertumbuhan linear dan eksponensial adalah operasinya: linear terus MENAMBAH angka tetap di tiap langkah (+10, +10, +10), sedangkan eksponensial terus MENGALIKAN dengan faktor tetap di tiap langkah (×2, ×2, ×2). Di awal, kurva eksponensial tampak lambat dan menipu mata, tetapi setelah melewati titik belok, kenaikannya meledak vertikal.',
      deepeningParagraphs: [
        'Mari kita bandingkan angkanya pada fungsi `f(x) = a · b^x` (OpenStax Algebra and Trigonometry 2e, Bab 6.1), di mana `a` adalah nilai awal dan `b` adalah faktor pengali. Misalkan koloni bakteri dimulai dari 100 sel dan membelah 2 kali lipat setiap jam: `N(t) = 100 × 2^t`. Pada jam ke-1 baru 200 sel, jam ke-3 baru `100 × 8 = 800` sel. Namun lihat jam ke-6 (waktunya cuma 2× lebih lama dari 3 jam): `N(6) = 100 × 64 = 6.400` sel—melonjak 8× lipat! Pada jam ke-10 sudah tembus 102.400 sel.',
        'Sebaliknya, jika faktor pengali `0 < b < 1` (misal `b = 0,5`), terjadi peluruhan eksponensial—seperti hilangnya kadar kafein di darah (waktu paruh ~5 jam) atau penyusutan nilai jual gadget tiap tahun. Memahami ciri kurva eksponensial membuatmu tidak kaget membaca grafik penyebaran virus, pertumbuhan akun viral, maupun efek bunga berbunga pada tabungan jangka panjang.',
      ],
      citation: {
        quote:
          'Fungsi eksponensial f(x) = a · b^x memiliki rasio pengali konstan b di setiap satuan langkah: menghasilkan pertumbuhan eksponensial untuk b > 1 dan peluruhan eksponensial untuk 0 < b < 1.',
        source: 'OpenStax Algebra and Trigonometry 2e — Chapter 6.1 Exponential Functions',
        url: 'https://openstax.org/books/algebra-and-trigonometry-2e/pages/1-introduction-to-prerequisites',
      },
    },
  ],
  'mt-persentase-bunga': [
    {
      introParagraph:
        'Persen (%) sebenarnya hanyalah cara singkat menulis pecahan "per seratus": 25% artinya 25/100 = 0,25. Namun cara paling cepat—dan paling anti salah—untuk menghitung perubahan persentase di kehidupan nyata bukan menghitung selisih lalu menambah/mengurang secara terpisah, melainkan memakai "Faktor Pengali". Naik `r%` artinya dikali `(1 + r)`, turun `r%` artinya dikali `(1 - r)`.',
      deepeningParagraphs: [
        'Kenapa Faktor Pengali begitu ampuh? Karena ia langsung membongkar jebakan "Asimetri Persentase" yang sering mengecoh orang dewasa sekalipun. Coba uji: jaket seharga Rp200.000 turun 20%, lalu bulan depan naik 20%. Banyak orang spontan menjawab harganya balik ke Rp200.000. Mari hitung dengan faktor pengali: turun 20% = `Rp200.000 × 0,80 = Rp160.000`. Lalu naik 20% dari harga BARU: `Rp160.000 × 1,20 = Rp192.000`! Harganya tetap lebih rendah Rp8.000 (atau `0,80 × 1,20 = 0,96`, turun bersih 4%).',
        'Lebih ekstrem lagi di dunia investasi/saham: jika nilai asetmu turun 50% (dari Rp1.000.000 menjadi Rp500.000), kenaikan 50% hanya membawanya ke `Rp500.000 × 1,50 = Rp750.000`! Untuk balik modal ke Rp1.000.000, kamu butuh kenaikan **100%** (2× lipat). Karena basis pembaginya menyusut setelah turun, persentase penurunan selalu lebih "menyakitkan" dibanding persentase kenaikan dengan angka yang sama.',
      ],
      citation: {
        quote:
          'Perubahan persentase berurutan bekerja secara multiplikatif terhadap basis terbaru melalui faktor pengali (1 + r) dan (1 - r), sehingga kenaikan dan penurunan persentase dengan angka sama tidak pernah saling meniadakan.',
        source: 'OpenStax College Algebra 2e — Chapter 1 Prerequisites & Percentage Models',
        url: 'https://openstax.org/books/college-algebra-2e/pages/1-introduction-to-prerequisites',
      },
    },
    {
      introParagraph:
        'Saat jalan ke mal atau belanja di e-commerce, kamu pasti sering melihat spanduk mencolok: "DISKON 50% + 20%!" Di kepala banyak pembeli, itu langsung terbaca sebagai diskon 70%. Padahal kasir tidak pernah menjumlahkan keduanya—toko menerapkan diskon kedua pada harga yang SUDAH terpotong diskon pertama.',
      deepeningParagraphs: [
        'Mari hitung perlahan memakai faktor pengali supaya kamu bisa mengecek promo dalam 5 detik di depan kasir. Misalkan sepatu berharga Rp400.000 dengan diskon 50% + 20%. Langkah 1 (diskon 50%): kamu membayar 50% = `Rp400.000 × 0,50 = Rp200.000`. Langkah 2 (diskon tambahan 20% dari Rp200.000): kamu membayar 80%-nya = `Rp200.000 × 0,80 = Rp160.000`. Total potonganmu adalah Rp240.000 dari Rp400.000, artinya diskon efektifnya cuma **60%**, bukan 70%!',
        'Rumus cepatnya super rapi: rasio bayar = `(1 - a)(1 - b)` = `0,50 × 0,80 = 0,40` (bayar 40%, berarti diskon efektif `1 - 0,40 = 60%`). Jadi kalau Toko A memberi diskon 50% + 20% (bayar Rp160.000) sedangkan Toko B memberi diskon langsung 65% (bayar `Rp400.000 × 0,35 = Rp140.000`), Toko B lebih hemat Rp20.000! Selain itu, urutan diskon tidak berpengaruh (`0,50 × 0,80` sama persis dengan `0,80 × 0,50`).',
      ],
      citation: {
        quote:
          'Diskon bertingkat a% diikuti b% menghasilkan faktor bayar (1 - a)(1 - b), sehingga diskon efektifnya sebesar 1 - (1 - a)(1 - b) dan selalu lebih kecil daripada penjumlahan langsung a + b.',
        source: 'Kemendikbudristek — Aritmetika Sosial & Persentase Kurikulum Merdeka',
        url: 'https://openstax.org/books/college-algebra-2e/pages/1-introduction-to-prerequisites',
      },
    },
    {
      introParagraph:
        'Ada dua jenis bunga di dunia keuangan yang sekilas terdengar mirip, tetapi dalam jangka panjang menghasilkan jarak kekayaan (atau tumpukan utang!) yang luar biasa jauh: Bunga Tunggal dan Bunga Majemuk. Pada bunga tunggal, bunga setiap tahun HANYA dihitung dari modal awal. Pada bunga majemuk, bunga yang kamu dapat tahun ini ikut digabungkan menjadi modal baru yang ikut berbunga tahun depan.',
      deepeningParagraphs: [
        'Mari kita bandingkan langkah demi langkah pada modal `P = Rp1.000.000` dengan bunga `r = 10%` per tahun selama 3 tahun. Pada Bunga Tunggal (`A = P(1 + r·t)`): tahun 1 tambah Rp100.000, tahun 2 tambah Rp100.000, tahun 3 tambah Rp100.000 → total `Rp1.300.000`. Sekarang lihat Bunga Majemuk (`A = P(1 + r)^t`): tahun 1 jadi `Rp1.100.000`; tahun 2 bunga 10% dihitung dari Rp1.100.000 (+Rp110.000) jadi `Rp1.210.000`; tahun 3 bunga 10% dihitung dari Rp1.210.000 (+Rp121.000) jadi `Rp1.331.000`.',
        'Di tahun ke-3 selisihnya baru Rp31.000 sehingga banyak orang meremehkannya. Tapi lihat apa yang terjadi pada tahun ke-20 (OpenStax Algebra and Trigonometry 2e, Bab 6.1): Bunga Tunggal hanya mencapai Rp3.000.000, sementara Bunga Majemuk melesat ke `Rp1.000.000 × (1,10)^20 ≈ Rp6.727.500`—lebih dari dua kali lipat! Efek bola salju yang sama berlaku terbalik pada utang kartu kredit/pinjol berbunga majemuk: sedikit saja menunda bayar, utangnya menggulung cepat di luar kendali.',
      ],
      citation: {
        quote:
          'Bunga majemuk mengikuti persamaan eksponensial A = P(1 + r/k)^(k·t), di mana imbal hasil tiap periode diinvestasikan kembali sehingga pertumbuhan nilai meningkat secara berlipat seiring waktu.',
        source: 'OpenStax Algebra and Trigonometry 2e — Chapter 6.1 Compound Interest Formula',
        url: 'https://openstax.org/books/algebra-and-trigonometry-2e/pages/1-introduction-to-prerequisites',
      },
    },
    {
      introParagraph:
        'Tidak ada orang yang membawa kalkulator ilmiah setiap saat untuk menghitung pangkat logaritma saat berdiskusi soal tabungan atau inflasi. Untungnya, matematikawan dan perencana keuangan memakai satu jalan pintas mental yang akurasinya luar biasa tinggi: Aturan 72.',
      deepeningParagraphs: [
        'Cara memakainya dari nol cuma satu pembagian sederhana: bagi angka `72` dengan persentase laju pertumbuhan tahunan `r` (`t ≈ 72 / r`), maka kamu langsung mendapat perkiraan berapa TAHUN yang dibutuhkan agar uangmu (atau harga barang akibat inflasi) naik menjadi 2 KALI LIPAT! Contoh konkret: jika instrumen tabungan/investasimu tumbuh rata-rata 9% per tahun, uang Rp10 juta akan mengganda jadi Rp20 juta dalam `72 / 9 = 8 tahun`.',
        'Sekarang pakai rumus yang sama untuk melihat "dampak senyap" inflasi: jika biaya kuliah naik rata-rata 6% per tahun, maka dalam `72 / 6 = 12 tahun`, biaya kuliah akan naik 2 kali lipat! Dengan membandingkan kedua angka tadi (uang mengganda 8 tahun vs biaya naik 2× dalam 12 tahun), kamu langsung punya alat ukur cepat apakah imbal hasil tabunganmu benar-benar menang melawan inflasi atau diam-diam kalah daya beli.',
      ],
      citation: {
        quote:
          'Aturan 72 (t ≈ 72 / r) merupakan aproksimasi praktis dari ln(2) ≈ 0,693 untuk memperkirakan waktu penggandaan nilai pada pertumbuhan majemuk maupun laju kenaikan harga akibat inflasi.',
        source: 'OpenStax Contemporary Mathematics — Chapter 6 Financial Mathematics',
        url: 'https://openstax.org/books/contemporary-mathematics/pages/2-1-statements-and-quantifiers',
      },
    },
  ],
  'mt-trigonometri-intuisi': [
    {
      introParagraph:
        'Trigonometri sering jadi momok siswa SMA karena langsung dijejali singkatan `sin`, `cos`, `tan` tanpa dijelaskan asal-usulnya. Padahal seluruh bangunan trigonometri berdiri di atas dua ide geometri super sederhana yang sudah dikenal sejak ribuan tahun lalu: Teorema Pythagoras pada segitiga siku-siku dan Kesebangunan segitiga.',
      deepeningParagraphs: [
        'Mulai dari Pythagoras dulu: pada setiap segitiga yang punya satu sudut tegak 90° (siku-siku), sisi terpanjang tepat di seberang sudut 90° disebut sisi miring (hipotenusa `c`), sedangkan dua sisi tegaknya `a` dan `b`. Selalu berlaku `a² + b² = c²`. Mari uji pada kasus nyata: sebuah tangga panjang 5 meter (`c = 5`) disandarkan ke tembok dengan kaki tangga berjarak 3 meter dari tembok (`a = 3`). Berapa tinggi ujung tangga di tembok? Masukkan angka: `3² + b² = 5²` → `9 + b² = 25` → `b² = 16` → `b = √16 = 4 meter`!',
        'Sekarang sambungkan ke Kesebangunan: bayangkan segitiga `(3, 4, 5)` tadi kamu perbesar 2 kali lipat menjadi `(6, 8, 10)` atau 10 kali lipat menjadi `(30, 40, 50)`. Bentuk dan semua sudutnya TIDAK berubah—dan perhatikan perbandingan sisi-sisinya: `3/5 = 6/10 = 30/50 = 0,6` selalu tetap konstan! Fakta bahwa perbandingan sisi segitiga siku-siku HANYA bergantung pada besar sudutnya (bukan seberapa besar gambarnya) inilah rahasia lahirnya `sin`, `cos`, dan `tan`.',
      ],
      citation: {
        quote:
          'Pada setiap segitiga siku-siku dengan sisi tegak a, b dan hipotenusa c berlaku a² + b² = c², dan setiap segitiga siku-siku yang sebangun mempertahankan rasio panjang sisi yang identik.',
        source: 'OpenStax Algebra and Trigonometry 2e — Chapter 7.1 Angles & Right Triangles',
        url: 'https://openstax.org/books/algebra-and-trigonometry-2e/pages/1-introduction-to-prerequisites',
      },
    },
    {
      introParagraph:
        'Setelah tahu bahwa perbandingan sisi segitiga siku-siku selalu tetap untuk sudut tertentu, para matematikawan cukup memberi nama pada tiga perbandingan utama terhadap sebuah sudut lancip `θ` (dibaca "teta"): `sin(θ)`, `cos(θ)`, dan `tan(θ)`. Jadi ketiga nama itu BUKAN sihir—hanya label singkat untuk pembagian dua sisi!',
      deepeningParagraphs: [
        'Trik anti tertukar dari nol adalah berdiri tepat di sudut `θ` lalu melihat ke sekeliling: sisi yang paling panjang dan berhadapan dengan sudut 90° selalu disebut **Miring**; sisi yang tepat berada di seberang matamu disebut **Depan**; dan sisi tegak yang menempel di sebelah kakimu disebut **Samping**. Maka: `sin(θ) = Depan / Miring` ("Demi"), `cos(θ) = Samping / Miring` ("Sami"), dan `tan(θ) = Depan / Samping` ("Desa").',
        'Ayo uji pada segitiga siku-siku `(6, 8, 10)` di mana sudut `θ` menghadap sisi `6`. Maka Depan = `6`, Samping = `8`, Miring = `10`. Hasilnya langsung mengalir: `sin(θ) = 6/10 = 0,6`; `cos(θ) = 8/10 = 0,8`; `tan(θ) = 6/8 = 0,75`. Sekarang coba kuadratkan dan jumlahkan `sin` dan `cos`: `(0,6)² + (0,8)² = 0,36 + 0,64 = 1`! Itu bukan kebetulan—karena `Depan² + Samping² = Miring²` (Pythagoras), maka `sin²(θ) + cos²(θ) = 1` selalu berlaku untuk sudut apa pun di alam semesta.',
      ],
      citation: {
        quote:
          'Untuk sudut lancip θ pada segitiga siku-siku: sin(θ) = depan/miring, cos(θ) = samping/miring, tan(θ) = depan/samping, dan identitas Pythagoras sin²(θ) + cos²(θ) = 1 selalu terpenuhi.',
        source: 'OpenStax Algebra and Trigonometry 2e — Chapter 7.2 Right Triangle Trigonometry',
        url: 'https://openstax.org/books/algebra-and-trigonometry-2e/pages/1-introduction-to-prerequisites',
      },
    },
    {
      introParagraph:
        'Kebanyakan siswa menderita menghafal tabel sudut istimewa `30°`, `45°`, `60°` lalu lupa total di tengah ujian. Padahal kalau kamu tahu cara menurunkannya dari DUA gambar bangun datar paling dasar (persegi dan segitiga sama sisi), kamu bisa merekonstruksi seluruh tabel itu dari nol dalam 15 detik kapan pun dibutuhkan!',
      deepeningParagraphs: [
        'Gambar 1 (untuk `45°`): ambil persegi bersisi `1 × 1`, lalu belah sepanjang diagonalnya. Kamu dapat segitiga siku-siku bersudut `45°–45°–90°` dengan sisi tegak `1` dan `1`. Pakai Pythagoras, sisi miringnya `√(1² + 1²) = √2`. Langsung ketemu: `sin(45°) = 1/√2 = (1/2)√2`, `cos(45°) = (1/2)√2`, dan `tan(45°) = 1/1 = 1`! Gambar 2 (untuk `30°` dan `60°`): ambil segitiga sama sisi bersisi `2` (semua sudut `60°`), belah persis di tengah dari puncak ke alas. Alasnya terbelah jadi `1`, sisi miringnya `2`, dan sudut puncak terbelah jadi `30°`. Tinggi tegaknya menurut Pythagoras adalah `√(2² - 1²) = √3`.',
        'Dari segitiga `(1, √3, 2)` itu semuanya terbuka lebar: `sin(30°) = depan/miring = 1/2`, `cos(30°) = √3/2 = (1/2)√3`, `sin(60°) = (1/2)√3`, dan `cos(60°) = 1/2`! Lalu saat sudut diperluas melampaui `90°` hingga `360°`, matematikawan memakai Lingkaran Satuan (jari-jari `r = 1`), di mana posisi setiap titik sudut `θ` adalah `(cos θ, sin θ)` (OpenStax Algebra and Trigonometry 2e, Bab 7.3).',
      ],
      citation: {
        quote:
          'Pada lingkaran satuan berjari-jari 1, setiap sudut θ berkorespondensi dengan koordinat titik (cos θ, sin θ), memperluas rasio trigonometri dari segitiga lancip ke seluruh putaran 360°.',
        source: 'OpenStax Algebra and Trigonometry 2e — Chapter 7.3 Unit Circle',
        url: 'https://openstax.org/books/algebra-and-trigonometry-2e/pages/1-introduction-to-prerequisites',
      },
    },
    {
      introParagraph:
        'Pertanyaan klasik di kelas matematika selalu sama: "Buat apa sih belajar sin-cos-tan di dunia nyata?" Jawabannya: setiap kali kamu bermain gim 3D, memakai GPS di HP, melihat arsitek mengukur tinggi gedung tanpa memanjat, atau menganalisis arah gaya di Fisika, mesin di belakang layarnya sedang menghitung `sin`, `cos`, dan `tan` ribuan kali per detik.',
      deepeningParagraphs: [
        'Mari kita selesaikan satu kasus pengukuran nyata dari nol. Kamu berdiri 20 meter dari kaki sebuah tiang bendera di lapangan, lalu melihat puncak tiang dengan sudut elevasi (sudut dongak mata dari garis mendatar) sebesar `45°`, sementara tinggi matamu dari tanah `1,6 meter`. Berapa tinggi tiang bendera? Kita tahu sisi Samping (`20 m`) dan ingin mencari sisi Depan (`Δh`, tinggi tiang di atas garis mata). Rasio yang menghubungkan Depan dan Samping adalah Tangen: `tan(45°) = Δh / 20`. Karena `tan(45°) = 1`, maka `Δh = 20 × 1 = 20 meter`. Jangan lupa tambahkan tinggi matamu `1,6 m` → tinggi total tiang = `21,6 meter`!',
        'Di pemrograman gim dan Fisika, trik paling sering dipakai adalah menguraikan kecepatan atau gaya miring `v` pada sudut `θ` menjadi gerak mendatar `vx = v · cos(θ)` dan gerak vertikal `vy = v · sin(θ)`. Begitu kamu menguasai tiga langkah—gambar segitiganya, tandai sisi Depan/Samping/Miring, lalu pilih `sin/cos/tan` yang cocok—soal cerita trigonometri berubah jadi teka-teki logis yang menyenangkan.',
      ],
      citation: {
        quote:
          'Rasio tangen (tan θ = tinggi / jarak horizontal) dan penguraian vektor (vx = v·cos θ, vy = v·sin θ) menjadi alat fundamental dalam survei teknik, fisika gerak, serta grafika komputer.',
        source: 'OpenStax Algebra and Trigonometry 2e — Chapter 7.2 & Chapter 10.8 Vectors',
        url: 'https://openstax.org/books/algebra-and-trigonometry-2e/pages/1-introduction-to-prerequisites',
      },
    },
  ],
};
