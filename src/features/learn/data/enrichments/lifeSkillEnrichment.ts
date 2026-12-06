import type { ChapterEnrichment } from '../types';

export const LIFE_SKILL_ENRICHMENT: Record<string, ChapterEnrichment[]> = {
  'ls-manajemen-waktu': [
    {
      introParagraph:
        'Pernah merasa sibuk dari pagi sampai malam, balas banyak chat, ikut rapat sana-sini, tetapi menjelang tidur kamu bingung: "Kok tugas utamaku belum selesai juga ya?" Masalah utamanya bukan karena kamu malas, melainkan karena otak manusia secara alami lebih tertarik pada hal yang "berisik dan mendesak" dibanding hal yang diam-diam "penting".',
      deepeningParagraphs: [
        'Untuk menguasai prioritas dari nol, gunakan Matriks Eisenhower yang membagi semua tugas ke dalam empat kotak berdasarkan dua sumbu: Penting (berdampak besar pada tujuan belajarmu) dan Mendesak (tenggatnya sudah di depan mata). Kotak 1 (Penting & Mendesak, misal tugas dikumpul besok pagi) langsung kerjakan sekarang. Kotak 2 (Penting, Belum Mendesak, misal nyicil belajar UTS 2 minggu lagi atau latihan skill) adalah kotak emas orang sukses—jadwalkan di kalender sebelum berubah jadi panik di Kotak 1.',
        'Sementara itu, Kotak 3 (Mendesak tapi Kurang Penting, seperti obrolan grup membahas warna baju panitia) batasi waktunya cukup 5–10 menit atau delegasikan. Kotak 4 (Tidak Penting & Tidak Mendesak, seperti scroll media sosial tanpa tujuan) pangkas habis saat jam belajar. Latihan sederhana tiap pagi: tulis seluruh tugasmu di kertas, lalu beri tanda hanya 1–2 tugas di Kotak 1/2 yang HARUS tuntas hari ini sebelum kamu menyentuh hal lain.',
      ],
      citation: {
        quote:
          'Membedakan tugas yang mendesak dari yang benar-benar penting mencegah pelajar terjebak dalam kesibukan reaktif tanpa kemajuan berarti terhadap tujuan jangka panjang.',
        source: 'OpenStax College Success — Chapter 3.3 Prioritizing: Self-Management',
        url: 'https://openstax.org/books/college-success/pages/3-3-prioritizing-self-management',
      },
    },
    {
      introParagraph:
        'Daftar tugas (to-do list) biasa punya satu kelemahan fatal: daftar itu tidak punya batas waktu. Kamu bisa menulis 15 hal di catatan HP yang sebenarnya butuh 20 jam kerja, lalu merasa gagal di malam hari karena cuma mencoret 3 item. Cara keluar dari jebakan ini adalah teknik Time Blocking—memindahkan tugas dari daftar angan-angan ke slot jam nyata di kalender.',
      deepeningParagraphs: [
        'Begini cara menyusun Time Blocking yang realistis dari nol. Pertama, jangan menulis blok terlalu besar dan kabur seperti "19.00–22.00: Kerjakan Makalah" karena otak bakal kewalahan dan menunda. Ubah menjadi target mikro berbatas waktu jelas: "19.30–20.15: Buat kerangka 3 bab + tulis paragraf pembuka makalah". Kedua, selalu sisipkan waktu cadangan (buffer time) 15–20 menit di antara blok, karena di dunia nyata tugas hampir selalu sedikit molor (disebut Planning Fallacy).',
        'Kesalahan terbesar pemula saat mencoba Time Blocking adalah membuat jadwal seketat militer tanpa jeda, lalu begitu meleset 15 menit langsung merasa jadwalnya rusak dan berhenti total. Ingat: jadwal bukan penjara, melainkan kompas. Kalau satu blok bergeser, cukup geser blok berikutnya ke ruang buffer tanpa menyalahkan diri sendiri. Dengan begitu kamu melatih konsistensi jangka panjang.',
      ],
      citation: {
        quote:
          'Mengubah daftar tugas umum menjadi blok waktu terjadwal lengkap dengan ruang cadangan (buffer) secara nyata meningkatkan peluang penyelesaian tugas dibanding sekadar mengandalkan niat.',
        source: 'OpenStax College Success — Chapter 3.4 Time Management & Scheduling',
        url: 'https://openstax.org/books/college-success/pages/3-3-prioritizing-self-management',
      },
    },
    {
      introParagraph:
        'Satu jam belajar pukul 08.00 pagi saat pikiran masih segar sama sekali tidak setara dengan satu jam belajar pukul 23.00 saat kelopak mata sudah berat. Banyak pelajar memaksakan diri menambah jam kerja sampai larut, padahal menurut artikel klasik Harvard Business Review (Schwartz & McCarthy, 2007), jumlah jam dalam sehari itu tetap 24 jam, sedangkan energi fisik dan mental kita bisa dikelola dan diperbarui.',
      deepeningParagraphs: [
        'Langkah praktis dari nol untuk mengelola energi adalah mengenali "Jam Emas" biologismu sendiri. Amati selama 3 hari: pada rentang 2–3 jam mana kepalamu paling jernih dan cepat menangkap konsep sulit? Pasangkan pekerjaan kognitif paling berat (seperti mengerjakan soal Matematika, menulis analisis, atau belajar pemrograman) TEPAT di Jam Emas itu. Jangan pernah membuang jam fokus terbaikmu hanya untuk membalas chat, memilih font slide, atau merapikan file.',
        'Sebaliknya, saat grafik energimu turun—biasanya di siang bolong setelah makan atau sore setelah kelas—kerjakan tugas mekanis yang tidak butuh mikir keras, seperti merapikan catatan, mencatat jadwal, atau mengunduh materi. Dengan menyelaraskan tingkat kesulitan tugas pada gelombang energi harian, kamu bisa menyelesaikan pekerjaan 2 kali lebih cepat dengan rasa lelah yang jauh lebih kecil.',
      ],
      citation: {
        quote:
          'Waktu adalah sumber daya terbatas yang tetap 24 jam, sedangkan energi fisik, emosional, dan mental dapat diperluas serta diperbarui secara sistematis dengan menyelaraskan tugas terberat pada puncak energi.',
        source: 'Harvard Business Review — Manage Your Energy, Not Your Time (Schwartz & McCarthy, 2007)',
        url: 'https://hbr.org/2007/10/manage-your-energy-not-your-time',
      },
    },
    {
      introParagraph:
        'Anehnya, penyebab utama orang burnout saat belajar sering kali bukan kurangnya waktu istirahat, melainkan "istirahat palsu". Kamu berhenti mengerjakan tugas selama 15 menit, tetapi seluruh 15 menit itu dipakai menonton 30 video pendek berkecepatan tinggi di HP. Akibatnya, saat kembali ke meja belajar, otakmu justru makin lelah dan susah berkonsentrasi.',
      deepeningParagraphs: [
        'Menurut publikasi American Psychological Association (APA), perhatian terarah (directed attention) bekerja seperti otot yang cepat lelah jika terus dibombardir informasi baru. Ketika kamu scroll media sosial saat jeda, otakmu tetap memproses puluhan stimulus emosional dan visual tanpa henti. Istirahat yang benar-benar memulihkan fokus adalah jeda singkat tanpa layar: berdiri dari kursi, minum air putih, meregangkan leher, atau memandang objek jauh di luar jendela selama 5 menit.',
        'Gabungkan prinsip ini dengan siklus kerja terukur (seperti 25 menit fokus + 5 menit jeda, atau 45 menit fokus + 10 menit jeda—bisa langsung kamu jalankan di tab Fokus aplikasi ini). Kuncinya satu: saat bekerja, jauhkan HP dari jangkauan mata; saat jeda, benar-benar lepaskan mata dari layar. Dalam beberapa hari saja, kamu akan merasakan daya tahan belajarmu meningkat drastis tanpa rasa jenuh berlebihan.',
      ],
      citation: {
        quote:
          'Jeda singkat yang membebaskan otak dari paparan layar dan arus informasi baru secara signifikan memulihkan kapasitas perhatian terarah serta mencegah kelelahan kognitif.',
        source: 'American Psychological Association (APA) — Give Me a Break (Attention Restoration)',
        url: 'https://www.apa.org/monitor/2019/01/break',
      },
    },
  ],
  'ls-komunikasi-asertif': [
    {
      introParagraph:
        'Pernah nggak kamu kesal setengah mati karena teman kelompok nggak mengerjakan bagiannya, tapi akhirnya kamu cuma diam lalu mengerjakan semuanya sendiri sambil menggerutu? Atau sebaliknya, kamu meledak marah sampai hubungan jadi retak? Dua ekstrem itu punya nama: yang pertama disebut komunikasi Pasif (mengorbankan diri sendiri), dan yang kedua Agresif (melanggar batas orang lain). Di tengah-tengahnya ada keterampilan hidup paling penting: komunikasi Asertif.',
      deepeningParagraphs: [
        'Menurut panduan Mayo Clinic, bersikap asertif berarti berani menyampaikan pikiran, perasaan, dan batasan secara jujur dan jelas sambil tetap menghormati lawan bicara. Mari lihat perbedaannya langsung pada satu kasus nyata: teman kelompok belum mengirim slide padahal besok presentasi. Gaya Pasif: "Ya udah deh nggak apa-apa, biar aku kerjain sendiri aja malem ini." Gaya Agresif: "Kamu selalu bikin susah kelompok, nggak punya tanggung jawab banget sih!"',
        'Sekarang lihat gaya Asertif: "Besok jam 08.00 kita presentasi dan slide 4–6 masih kosong. Apakah kamu bisa kirim sebelum jam 20.00 malam ini, atau bagian mana yang butuh kita bagi ulang sekarang?" Perhatikan nadanya: nol hinaan pribadi, 100% jujur pada fakta, dan langsung mengarah pada solusi. Semakin sering kamu melatih kalimat netral berbasis fakta seperti ini, semakin kecil drama yang muncul di kerja tim.',
      ],
      citation: {
        quote:
          'Komunikasi asertif memungkinkan seseorang mengekspresikan kebutuhan, pendapat, dan batasan secara jujur serta tegas sambil tetap menghormati hak dan martabat lawan bicara.',
        source: 'Mayo Clinic — Being Assertive: Reduce Stress, Communicate Better',
        url: 'https://www.mayoclinic.org/healthy-lifestyle/stress-management/in-depth/assertive/art-20044644',
      },
    },
    {
      introParagraph:
        'Saat emosi sedang naik, mulut kita secara refleks sering memulai kalimat dengan kata "Kamu selalu..." atau "Kamu tuh nggak pernah...". Begitu kalimat itu keluar, otak lawan bicara otomatis menyalakan mode pertahanan diri (defensif): alih-alih mendengarkan masalahmu, ia sibuk menyiapkan serangan balik. Untuk memutus siklus ini dari nol, pakai rumus sederhana bernama "I-Statement".',
      deepeningParagraphs: [
        'Struktur I-Statement terdiri dari 4 potongan mudah diingat: (1) Perasaanmu ("Aku merasa..."), (2) Perilaku spesifik tanpa label kasar ("ketika..."), (3) Dampak nyatanya ("karena..."), dan (4) Harapan konkret ke depan ("Aku berharap..."). Bandingkan "Kamu selalu motong omonganku pas rapat, nggak sopan banget!" dengan versi I-Statement: "Aku merasa bingung melanjutkan alur presentasi ketika penjelasanku terpotong di tengah kalimat, karena poin datanya belum selesai. Boleh aku tuntaskan 1 menit dulu baru kita bahas masukanmu?"',
        'Menurut OpenStax Organizational Behavior (Bab 11 & 14), memfokuskan kalimat pada pengalaman pembicara dan perilaku spesifik secara drastis menurunkan sikap defensif dalam konflik kelompok. Kuncinya, pastikan setelah kata "Aku merasa..." kamu benar-benar menyebut emosi atau kondisi ("terburu-buru", "khawatir", "bingung")—bukan menyelipkan tuduhan seperti "Aku merasa kamu egois"!',
      ],
      citation: {
        quote:
          'Pernyataan "Saya" (I-Statement) menurunkan respons defensif karena berfokus pada pengalaman pembicara serta dampak perilaku spesifik, bukan melabeli karakter pribadi lawan bicara.',
        source: 'OpenStax Organizational Behavior — Chapter 11 Communication & Chapter 14 Conflict',
        url: 'https://openstax.org/books/organizational-behavior/pages/1-introduction',
      },
    },
    {
      introParagraph:
        'Banyak orang mengira komunikasi yang baik itu soal pintar bicara. Faktanya, separuh lebih dari komunikasi yang menyambung justru ditentukan oleh cara kita mendengar. Biasanya saat teman sedang bicara, kita tidak benar-benar mendengarkan—kepala kita sudah sibuk menyiapkan jawaban, menghakimi, atau menunggu giliran untuk bercerita tentang diri sendiri.',
      deepeningParagraphs: [
        'Dalam kerangka keterampilan hidup WHO (Interpersonal Communication), mendengar aktif (active listening) dilatih lewat tiga langkah konkret. Pertama, hadir utuh: letakkan HP menghadap bawah, jaga kontak mata wajar, dan biarkan lawan bicara menuntaskan kalimatnya tanpa disela. Kedua, lakukan parafrase singkat untuk mengecek pemahaman: "Jadi kalau aku tangkap, kamu paling berat di tugas praktikum yang bentrok sama jadwal latihan ya?"',
        'Ketiga, hindari langsung melempar nasihat sebelum diminta. Saat teman sedang stres bercerita bahwa nilai kuisnya turun, kalimat "Makanya kemarin belajar dong" hanya membuatnya menutup diri. Validasi dulu emosinya ("Kedengarannya minggu ini memang padat dan bikin capek banget ya"), lalu tanyakan: "Kamu lagi pengen cerita dulu biar lega, atau mau kita bedah bareng materinya?" Pertanyaan kecil ini membuatmu jadi pendengar yang benar-benar dipercaya.',
      ],
      citation: {
        quote:
          'Mendengar aktif menuntut perhatian penuh, kepekaan terhadap isyarat nonverbal, serta parafrase ulang untuk memastikan makna yang ditangkap selaras dengan maksud pembicara.',
        source: 'WHO Life Skills Education — Interpersonal Communication & Empathy',
        url: 'https://www.who.int/teams/mental-health-and-substance-use',
      },
    },
    {
      introParagraph:
        'Bagi banyak pelajar dan mahasiswa, mengucapkan kata "tidak" terasa jauh lebih sulit daripada mengerjakan tugas tambahan. Akibat takut dianggap tidak setia kawan (people pleasing), kita sering mengiyakan 4 kepanitiaan sekaligus—lalu ujung-ujungnya kewalahan, tugas berantakan, dan malah mengecewakan semua pihak.',
      deepeningParagraphs: [
        'Cara menolak secara sehat tanpa drama bisa kamu kuasai dengan pola 3 bagian: Apresiasi → Tolak Jelas → Alternatif (opsional). Contohnya saat diajak ikut kepanitiaan baru padahal UTS dan proyekmu sedang penuh: "Terima kasih banyak sudah ngajak dan percaya sama aku. Untuk bulan ini aku belum bisa gabung karena lagi fokus penuh mengejar UTS dan proyek kelas, jadi khawatir nggak bisa bantu maksimal. Kalau butuh bantuan, mungkin kamu bisa coba ajak Dito yang lagi luang."',
        'Dua jebakan yang harus kamu hindari saat menolak: pertama, jangan mengarang kebohongan rumit yang nanti bikin kamu sendiri kikuk; kedua, jangan menggantung dengan kalimat "nanti lihat dulu ya" padahal kamu sudah tahu tidak sanggup. Menolak dengan sopan dan tegas sejak awal justru menunjukkan kamu orang yang jujur dan menghargai waktu orang lain.',
      ],
      citation: {
        quote:
          'Menetapkan batasan sehat dengan menolak permintaan di luar kapasitas secara sopan namun jelas mencegah kelelahan kronis dan menjaga keandalan komitmen yang sudah diambil.',
        source: 'Mayo Clinic — Assertive Communication & Saying No Effectively',
        url: 'https://www.mayoclinic.org/healthy-lifestyle/stress-management/in-depth/assertive/art-20044644',
      },
    },
  ],
  'ls-keuangan-mahasiswa': [
    {
      introParagraph:
        'Pernah terima uang bulanan di tanggal 1, merasa masih banyak banget, lalu tiba-tiba di tanggal 18 saldo tinggal seperempat padahal kamu nggak merasa beli barang mahal? Masalahnya bukan selalu uang kurang, melainkan karena uangnya tidak diberi "tugas" sejak hari pertama masuk. Mengatur uang dari nol tidak butuh gaji besar—justru paling aman dilatih selagi nominalnya masih skala pelajar/mahasiswa.',
      deepeningParagraphs: [
        'Gunakan rumus anggaran 50/30/20 yang direkomendasikan portal edukasi OJK (Sikapi Uangmu) sebagai kompas awal. Misalkan uang bulananmu di luar kos adalah Rp1.500.000. Begitu uang masuk, langsung bagi: 50% (Rp750.000 atau Rp25.000/hari) untuk Kebutuhan Pokok (makan harian, transport, kuota/print tugas), 30% (Rp450.000 atau sekitar Rp110.000/minggu) untuk Keinginan (nongkrong, jajan kopi, hiburan), dan 20% (Rp300.000) untuk Tabungan & Dana Darurat.',
        'Kunci paling krusial yang membedakan orang yang berhasil menabung dan yang selalu gagal adalah urutan waktunya: SISIHKAN 20% DI DEPAN (hari pertama uang masuk), bukan menunggu sisa di akhir bulan! Kalau kamu menunggu sisa, pengeluaran kecil seperti kopi dan ongkir akan selalu melahap seluruh saldo. Dengan memindahkan Rp300.000 ke kantong terpisah di tanggal 1, otomatis kamu menyesuaikan gaya hidup pada Rp1.200.000 sisanya.',
      ],
      citation: {
        quote:
          'Pola anggaran 50/30/20 membantu memisahkan kebutuhan pokok (50%), keinginan gaya hidup (30%), dan tabungan/dana darurat (minimal 20%) yang disisihkan di awal periode.',
        source: 'OJK Sikapi Uangmu — Panduan Pengelolaan Keuangan & Anggaran Bulanan',
        url: 'https://sikapiuangmu.ojk.go.id/',
      },
    },
    {
      introParagraph:
        'Hidup jarang berjalan mulus sesuai rencana: charger laptop bisa tiba-tiba mati, ban motor bocor di malam hari, atau kamu butuh beli obat saat demam di perantauan. Kalau tidak punya cadangan khusus, kejadian darurat Rp300.000 saja bisa langsung merusak uang makan sebulan penuh atau memaksamu berutang. Di sinilah peran Dana Darurat.',
      deepeningParagraphs: [
        'Bagi pelajar dan mahasiswa, target dana darurat tidak perlu langsung belasan juta yang bikin ciut. Mulailah dari target realistis: 1 hingga 3 kali pengeluaran pokok bulananmu. Misalnya kebutuhan pokokmu Rp900.000/bulan, maka target tahap pertama cukup Rp900.000 sampai Rp1.800.000. Jika kamu rutin menyisihkan Rp200.000/bulan (atau Rp50.000/minggu), dalam 9 bulan bantalan aman Rp1,8 juta sudah terbentuk tanpa menyiksa uang makan.',
        'Agar dana darurat benar-benar selamat, simpan di rekening atau kantong tabungan terpisah yang mudah dicairkan saat darurat namun TIDAK terhubung ke QRIS belanja harianmu. Buat aturan tegas untuk dirimu sendiri: dana ini hanya boleh disentuh untuk kejadian mendesak, tak terduga, dan benar-benar perlu—bukan untuk tiket konser atau promo flash sale tengah malam!',
      ],
      citation: {
        quote:
          'Dana darurat berperan sebagai penyangga keuangan untuk kebutuhan mendesak dan tak terduga agar individu tidak terpaksa mengandalkan utang konsumtif berbunga tinggi.',
        source: 'OJK Sikapi Uangmu — Pentingnya Dana Darurat bagi Generasi Muda',
        url: 'https://sikapiuangmu.ojk.go.id/',
      },
    },
    {
      introParagraph:
        'Tombol "Beli Sekarang, Bayar Nanti" (Paylater / BNPL) dibuat semudah satu klik sampai rasanya seperti punya uang tambahan gratis. Padahal secara hukum dan finansial, Paylater adalah UTANG konsumtif resmi—dan banyak anak muda baru menyadari dampaknya ketika tagihan menumpuk atau pengajuan kerja/kreditnya ditolak bertahun-tahun kemudian.',
      deepeningParagraphs: [
        'Mari kita hitung biaya aslinya biar matamu terbuka. Misalkan kamu membeli headphone Rp1.000.000 pakai Paylater tenor 3 bulan dengan biaya layanan awal 2% dan bunga 3% per bulan. Biaya awal = Rp20.000; bunga 3 bulan = 3 × Rp30.000 = Rp90.000. Total uang yang keluar menjadi Rp1.110.000—kamu membayar ekstra 11% hanya dalam 3 bulan, setara bunga efektif puluhan persen per tahun! Belum lagi kalau telat bayar, denda harian berjalan terus.',
        'Fakta penting dari Otoritas Jasa Keuangan (OJK): seluruh layanan Paylater dan pinjaman daring berizin resmi melaporkan riwayat pembayaranmu ke SLIK OJK (Sistem Layanan Informasi Keuangan). Sekali catatanmu macet (kol 3–5) walau nominalnya cuma ratusan ribu saat kuliah, skor kreditmu bisa merah dan menghambat pengajuan KPR, kredit usaha, hingga pemeriksaan latar belakang kerja di perusahaan tertentu di masa depan. Aturan emasnya: kalau tidak sanggup bayar tunai hari ini untuk barang konsumtif, tunda dan tabung dulu.',
      ],
      citation: {
        quote:
          'Riwayat kredit layanan Buy Now Pay Later (Paylater) yang berizin OJK tercatat dalam Sistem Layanan Informasi Keuangan (SLIK) dan menjadi bahan penilaian kelayakan kredit di masa depan.',
        source: 'Otoritas Jasa Keuangan (OJK) — Edukasi SLIK & Layanan Paylater',
        url: 'https://sikapiuangmu.ojk.go.id/',
      },
    },
    {
      introParagraph:
        'Secara teori semua orang tahu harus hemat, tapi kenapa tiap lihat tulisan "Diskon 50% Berakhir dalam 01:12:04" atau melihat teman pakai barang tren terbaru, jari kita tetap gatal klik checkout? Itu bukan karena kamu kurang pintar matematika—itu karena otak kita merespons pemicu dopamin, rasa takut tertinggal (FOMO), dan ilusi kelangkaan.',
      deepeningParagraphs: [
        'Untuk melatih rem finansial dari nol sampai otomatis, terapkan dua trik praktis. Pertama, "Aturan Jeda 48 Jam": untuk setiap pembelian non-pokok di atas Rp100.000, masukkan saja ke keranjang lalu tutup aplikasinya selama 2 hari penuh. Mayoritas dorongan impulsif akan menguap begitu lonjakan emosi sesaatnya turun. Kedua, ubah harga barang ke satuan nyata yang akrab denganmu—misalnya baju Rp240.000 sama dengan 12 kali makan nasi padang atau 8 jam kerja paruh waktu. Apakah nilainya sepadan?',
        'Terakhir, biasakan "Audit 5 Menit Minggu Malam": buka riwayat mutasi e-wallet/bank seminggu terakhir dan jumlahkan pengeluaran jajan kecil (kopi, ongkir, camilan). Menurut OpenStax College Success (Bab 10.1), kesadaran arus kas sederhana seperti ini adalah kebiasaan tunggal paling ampuh menghentikan kebocoran anggaran tanpa membuat hidup terasa menderita.',
      ],
      citation: {
        quote:
          'Mengendalikan pengeluaran impulsif melalui jeda rasional dan pencatatan arus kas rutin merupakan fondasi utama kesehatan finansial jangka panjang bagi mahasiswa.',
        source: 'OpenStax College Success — Chapter 10.1 Personal Financial Planning',
        url: 'https://openstax.org/books/college-success/pages/10-1-personal-financial-planning',
      },
    },
  ],
  'ls-public-speaking': [
    {
      introParagraph:
        'Banyak pelajar mengira jago presentasi adalah bakat bawaan anak ekstrovert yang cerewet. Padahal, presentasi yang bikin satu ruangan menyimak bukan soal banyak bicara, melainkan soal struktur yang jernih. Tanpa struktur, pembicara yang lancar pun akan terdengar berputar-putar dan bikin audiens melirik HP dalam 30 detik.',
      deepeningParagraphs: [
        'Menurut panduan Toastmasters International, kamu bisa menyusun presentasi solid dari nol memakai formula 3 bagian: Pembuka (Hook + Tujuan), Isi (maksimal 3 poin utama), dan Penutup (Kunci Pesan + Aksi). Jangan mulai dengan kalimat datar "Selamat pagi, hari ini kami akan mempresentasikan bab 4". Buka dengan pertanyaan relevan atau fakta mengejutkan: "Siapa di sini yang kemarin begadang demi ujian, tapi pagi ini malah lupa materinya?" Dalam 5 detik, seluruh perhatian kelas langsung terkunci padamu.',
        'Di bagian isi, patuhi aturan maksimal 3 poin agar tidak melebihi kapasitas memori kerja pendengar—setiap poin cukup berisi 1 gagasan + 1 contoh/data konkret. Lalu tutup dengan mengikat kembali ke pembuka ("Jadi, nilai bagus bukan dimulai dari begadang, melainkan dari tidur cukup 7 jam malam ini"). Begitu punya kerangka 3 bagian ini, kamu nggak perlu menghafal naskah kata per kata sehingga bicaramu jauh lebih natural.',
      ],
      citation: {
        quote:
          'Presentasi yang efektif selalu bertumpu pada tiga bagian terstruktur: pembuka yang menangkap perhatian, isi terbatas pada 2–3 poin kunci yang mudah dicerna, dan penutup yang mengunci pesan utama.',
        source: 'Toastmasters International — Public Speaking Tips & Speech Organization',
        url: 'https://www.toastmasters.org/resources/public-speaking-tips',
      },
    },
    {
      introParagraph:
        'Jantung berdebar kencang, telapak tangan dingin, dan suara sedikit bergetar sebelum maju ke depan kelas itu 100% normal—bahkan pembicara profesional pun merasakannya. Reaksi itu bukan tanda kamu bakal gagal, melainkan sistem saraf simpatismu sedang memompa adrenalin untuk mempersiapkan tubuh menghadapi momen penting.',
      deepeningParagraphs: [
        'Menariknya, riset eksperimental psikolog Alison Wood Brooks yang dipublikasikan American Psychological Association (APA, 2014) menemukan fakta mengejutkan: mencoba memaksa diri "tenang, jangan gugup!" justru jarang berhasil karena jarak fisiologis antara cemas dan tenang terlalu jauh. Sebaliknya, peserta yang membingkai ulang rasa gugup sebagai antusiasme ("Aku bersemangat menyampaikan materi ini!") berbicara lebih lancar, lebih persuasif, dan dinilai lebih percaya diri oleh juri!',
        'Praktikkan ritual 60 detik tepat sebelum giliranmu maju: ambil 3 napas pelan (tarik 4 detik, hembuskan lebih panjang 6 detik untuk meredakan lonjakan adrenalin), ingatkan diri bahwa adrenalin ini adalah bahan bakar antusiasme, dan ucapkan 2 kalimat pertama dengan tempo 20% lebih lambat dari biasa. Begitu 15 detik awal lewat mulus, rasa grogi akan turun drastis dan kendali penuh kembali ke tanganmu.',
      ],
      citation: {
        quote:
          'Membingkai ulang kecemasan berbicara di depan umum sebagai rasa antusiasme (cognitive reframing) secara empiris meningkatkan kelancaran dan kualitas performa dibanding memaksa diri tenang.',
        source: 'American Psychological Association (APA) — Brooks (2014), Get Excited: Reappraising Pre-Performance Anxiety',
        url: 'https://www.apa.org/pubs/journals/releases/xge-a0035325.pdf',
      },
    },
    {
      introParagraph:
        'Pernah memperhatikan kenapa dua orang membaca teks yang sama persis bisa menghasilkan kesan yang jauh berbeda? Satu orang bikin kelas mengantuk dalam dua menit, sementara orang kedua terdengar berwibawa dan meyakinkan. Rahasianya ada pada dinamika suara (vocal variety), jeda hening, dan bahasa tubuh yang terbuka.',
      deepeningParagraphs: [
        'Musuh paling umum pembicara pemula adalah kata pengisi otomatis seperti "eee...", "umm...", "kayak...", dan "anu..." setiap kali otak sedang mencari kata berikutnya. Padahal menurut panduan Toastmasters, mengganti "eee..." dengan jeda diam 1–2 detik sambil mengatupkan bibir menciptakan efek psikologis luar biasa: di telinga audiens, jeda hening terdengar tenang, tegas, dan memberi mereka waktu mencerna poin pentingmu.',
        'Cara melatihnya dari nol sangat praktis: rekam dirimu berbicara 1 menit menggunakan perekam suara HP tanpa melihat catatan, lalu dengarkan ulang sambil menghitung berapa kali "eee..." muncul dan seberapa datar nadamu. Ulangi sekali lagi dengan menekankan kata kunci penting, menjaga bahu rileks, dan mengarahkan pandangan ke 3 titik ruangan (kiri, tengah, kanan) alih-alih terpaku ke layar proyektor. Cukup 3 kali latihan rekam, lompatan kualitas bicaramu langsung terasa nyata.',
      ],
      citation: {
        quote:
          'Variasi tempo, penekanan nada, kontak mata yang merata, dan penggantian kata pengisi dengan jeda hening terencana secara drastis meningkatkan kejelasan dan wibawa pembicara.',
        source: 'Toastmasters International — Vocal Variety & Eliminating Filler Words',
        url: 'https://www.toastmasters.org/resources/public-speaking-tips',
      },
    },
    {
      introParagraph:
        'Bagian yang paling sering bikin pelajar berkeringat dingin justru bukan saat presentasi, melainkan sesi Tanya Jawab (Q&A) di akhir—takut ditanya hal di luar slide atau diserang pertanyaan kritis. Padahal sesi Q&A adalah momen terbaik untuk membuktikan kamu benar-benar memahami topikmu, asalkan tahu cara mengelolanya dengan kepala dingin.',
      deepeningParagraphs: [
        'Gunakan teknik 3 detik sebelum menjawab pertanyaan apa pun: dengarkan sampai penanya selesai tanpa memotong, tarik napas 1 detik, lalu ulangi atau parafrase inti pertanyaannya ("Kalau saya tangkap, pertanyaannya soal dampak biaya di jangka panjang ya?"). Selain memberi otakmu waktu ekstra menyusun jawaban rapi, langkah ini memastikan seluruh ruangan ikut mendengar pertanyaannya.',
        'Lalu bagaimana jika dosen atau juri menanyakan angka spesifik yang benar-benar belum kamu ketahui? Berdasarkan panduan Harvard Business Review soal Q&A sulit, kesalahan fatal adalah mengarang jawaban asal-asalan—audiens hampir selalu bisa menciumnya dan kredibilitasmu langsung runtuh. Jawab dengan jujur dan elegan: "Pertanyaan bagus. Untuk angka pasti tahun 2025 saya belum memegang datanya di sini; berdasarkan referensi yang kami kaji trennya mengarah ke X, dan saya akan cek data lengkapnya lalu kirimkan setelah sesi ini." Kejujuran yang terstruktur justru membuatmu tampak profesional.',
      ],
      citation: {
        quote:
          'Saat menghadapi pertanyaan sulit dalam sesi Q&A, mengambil jeda sejenak, memparafrase inti pertanyaan, dan bersikap jujur ketika belum memegang data menjaga kredibilitas jauh lebih baik daripada berspekulasi.',
        source: 'Harvard Business Review — How to Handle Tough Questions During a Presentation',
        url: 'https://hbr.org/2018/05/how-to-handle-tough-questions-during-a-presentation',
      },
    },
  ],
  'ls-manajemen-stres': [
    {
      introParagraph:
        'Tidak semua stres itu musuh. Rasa tegang ringan menjelang lomba atau tenggat tugas justru membantu kita waspada dan mengeluarkan performa terbaik (disebut eustress). Masalah baru muncul ketika stres berlangsung terus-menerus berminggu-minggu tanpa fase pemulihan yang memadai—pada titik itulah stres biasa berubah menjadi burnout.',
      deepeningParagraphs: [
        'Agar kamu bisa mengenali batasnya dengan akurat, lihat definisi resmi World Health Organization (WHO) dalam ICD-11 (kode QD85, 2019). Burnout ditandai oleh tiga dimensi khas: (1) kehabisan energi atau kelelahan mendalam yang tak kunjung hilang meski sudah tidur akhir pekan, (2) jarak mental atau munculnya rasa sinis/mati rasa terhadap pelajaran atau aktivitas yang dulu kamu sukai, dan (3) merosotnya efektivitas kerja sehingga tugas sederhana terasa berat luar biasa.',
        'Membedakan keduanya dari nol menyelamatkanmu dari respons yang salah. Kalau kamu hanya lelah biasa pasca-ujian, tidur berkualitas dan libur 1–2 hari sudah mengembalikan tenagamu. Tetapi jika dua atau lebih sinyal burnout sudah bertahan berpekan-pekan, memaksakan diri dengan motivasi keras justru memperparah keadaan—kamu perlu memangkas beban non-prioritas, memulihkan jadwal tidur, dan berani bercerita kepada mentor, orang tua, atau konselor.',
      ],
      citation: {
        quote:
          'WHO dalam ICD-11 (QD85) mendefinisikan burnout sebagai sindrom akibat stres kronis yang belum berhasil dikelola, ditandai kelelahan energi, jarak mental/sinisme, dan turunnya efektivitas.',
        source: 'World Health Organization (WHO) — ICD-11 Burnout (QD85, 2019)',
        url: 'https://www.who.int/news/item/28-05-2019-burn-out-an-occupational-phenomenon-international-classification-of-diseases',
      },
    },
    {
      introParagraph:
        'Saat panik mendadak melanda—entah karena lihat jadwal ujian mepet atau menerima kabar buruk—nasihat "udah santai aja, jangan dipikirin" hampir tidak pernah mempan. Kenapa? Karena saat itu amigdala (alarm bahaya di otak) sedang aktif penuh dan membanjiri tubuh dengan hormon stres. Cara tercepat meredakannya bukan berdebat dengan pikiran, melainkan menenangkan tubuh terlebih dahulu.',
      deepeningParagraphs: [
        'Dalam buku panduan praktis WHO ("Doing What Matters in Times of Stress"), langkah pertolongan pertama disebut Grounding: menambatkan kembali perhatian dari badai pikiran ke realitas fisik detik ini. Caranya sangat konkret—pakai teknik 5-4-3-2-1: rasakan telapak kakimu menapak lantai, lalu amati dan sebutkan dalam hati 5 benda yang kamu lihat, 4 tekstur yang bisa disentuh, 3 suara yang terdengar, 2 aroma di sekitar, dan 1 rasa di lidah.',
        'Padukan dengan pernapasan kotak (Box Breathing 4-4-4-4): tarik napas lewat hidung 4 detik, tahan 4 detik, hembuskan pelan lewat mulut 4 detik, lalu tahan 4 detik sebelum mengulang 3–4 siklus. Mengatur hembusan napas pelan mengaktifkan sistem saraf parasimpatis (rem alami tubuh) sehingga detak jantung melambat dan otak bagian depan (prefrontal cortex) kembali mengambil alih kendali berpikir jernih.',
      ],
      citation: {
        quote:
          'Latihan grounding—memperlambat napas dan menambatkan perhatian pada pancaindra saat ini—membantu seseorang keluar dari badai pikiran cemas dan kembali memegang kendali di momen sekarang.',
        source: 'WHO — Doing What Matters in Times of Stress: An Illustrated Guide (Part 1: Grounding)',
        url: 'https://www.who.int/publications/i/item/9789240003927',
      },
    },
    {
      introParagraph:
        'Pernah kepalamu dipenuhi satu kalimat menakutkan yang berputar terus seperti kaset rusak—"Aku pasti gagal", "Aku nggak sepintar mereka", "Gimana kalau besok aku blank"? Semakin keras kamu mencoba mengusir pikiran itu, anehnya pikiran itu malah semakin keras berteriak. Dalam psikologi modern, terjebak dan percaya mentah-mentah pada narasi pikiran cemas disebut "terkait" (hooked).',
      deepeningParagraphs: [
        'Panduan WHO memperkenalkan teknik praktis bernama Unhooking (melepaskan kaitan) yang bisa kamu latih dalam 3 langkah. Pertama, SADARI saat pikiran berat muncul tanpa memarahi diri sendiri. Kedua, NAMAI dan beri jarak secara verbal: alih-alih berkata "Aku bodoh dan pasti gagal besok", ubah kalimat di kepalamu menjadi "Aku sedang memperhatikan pikiran bahwa aku takut gagal besok." Perbedaan 4 kata di depan itu besar sekali—ia mengubah "fakta mutlak" kembali menjadi sekadar "kalimat pikiran yang lewat".',
        'Ketiga, ARAHKAN ulang fokusmu pada satu aksi bermakna yang masih dalam kendalimu saat ini, sekecil apa pun—misalnya mengerjakan 2 soal latihan paling mudah atau merapikan catatan bab 1. Kamu tidak harus menunggu rasa takut hilang 100% dulu untuk bertindak; justru tindakan kecil itulah yang perlahan mengecilkan rasa cemasmu.',
      ],
      citation: {
        quote:
          'Teknik unhooking melatih kesadaran untuk menamai pikiran dan emosi berat yang muncul agar kita dapat melepaskan diri dari tarikannya dan kembali fokus pada tindakan yang bernilai.',
        source: 'WHO — Doing What Matters in Times of Stress (Part 2: Unhooking)',
        url: 'https://www.who.int/publications/i/item/9789240003927',
      },
    },
    {
      introParagraph:
        'Kebanyakan orang baru peduli pada kesehatan mental setelah benar-benar tumbang. Padahal mengelola stres jauh lebih ringan bila dirawat lewat kebiasaan pemulihan harian berdurasi kecil, bukan menunggu liburan panjang setahun sekali. Masalahnya, rencana besar seperti "mulai besok aku mau olahraga 1 jam dan meditasi 30 menit tiap hari" biasanya gugur di hari keempat.',
      deepeningParagraphs: [
        'Rahasia membangun daya tahan stres dari nol adalah Micro-Habits (kebiasaan mikro 2 menit) yang ditempelkan pada rutinitas yang sudah pasti kamu lakukan setiap hari. Polanya sederhana: "Setelah [rutinitas lama], aku akan melakukan [kebiasaan pemulihan 2 menit]." Contoh konkret: "Setelah menutup buku belajar malam, aku akan minum segelas air dan melakukan 3 kali napas lambat sebelum naik ke kasur," atau "Setelah makan siang, aku akan jalan kaki 5 menit tanpa melihat layar HP."',
        'Menurut rekomendasi American Psychological Association (APA), fondasi biologis pemulihan stres bertumpu pada empat pilar sederhana yang saling menguatkan: tidur teratur, gerak fisik ringan, koneksi sosial nyata dengan orang yang dipercaya, dan batas jelas antara jam belajar dan jam istirahat. Mulai dari satu kebiasaan 2 menit hari ini—karena konsistensi kecil yang dijaga tiap hari jauh mengalahkan semangat besar yang cuma bertahan seminggu.',
      ],
      citation: {
        quote:
          'Strategi manajemen stres yang berkelanjutan dibangun melalui kebiasaan harian kecil yang konsisten: tidur cukup, aktivitas fisik teratur, dukungan sosial, dan batas waktu istirahat yang jelas.',
        source: 'American Psychological Association (APA) — Healthy Ways to Handle Life’s Stressors',
        url: 'https://www.apa.org/topics/stress/tips',
      },
    },
  ],
};
