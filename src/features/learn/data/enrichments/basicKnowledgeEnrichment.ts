import type { ChapterEnrichment } from '../types';

export const BASIC_KNOWLEDGE_ENRICHMENT: Record<string, ChapterEnrichment[]> = {
  'bk-berpikir-kritis': [
    {
      introParagraph:
        'Kalau kamu mulai benar-benar dari nol, bayangkan "berpikir kritis" bukan sebagai sikap nyinyir atau selalu membantah semua orang, melainkan sebagai rem sadar sebelum otakmu langsung percaya. Setiap hari kita menerima ratusan potongan informasi—dari grup keluarga, video pendek 30 detik, sampai potongan grafik di media sosial. Tanpa alat penyaring dasar, otak cenderung menilai informasi berdasarkan seberapa meyakinkan nada bicaranya, bukan seberapa kuat buktinya.',
      deepeningParagraphs: [
        'Supaya kamu benar-benar bisa mempraktikkannya dari nol, gunakan uji tiga langkah setiap kali melihat klaim baru. Pertama, pisahkan kalimat fakta dan kalimat opini: kalimat "jumlah pendaftar naik 18% menurut laporan BPS 2024" bisa dicek benar-salahnya di dokumen resmi, sedangkan "kebijakan ini pasti gagal total" adalah penilaian subjektif. Kedua, telusuri sumber primernya—apakah info itu berasal dari data lembaga asli atau cuma tangkapan layar ulang tanpa konteks? Ketiga, periksa apakah ada informasi penting yang sengaja dipotong, seperti periode waktu atau jumlah sampelnya.',
        'Kesalahan paling sering yang bikin pemula terjebak adalah menyamakan "ramai dibagikan" atau "diucapkan orang terkenal" dengan "pasti benar". Padahal, dalam literatur filsafat penalaran (Stanford Encyclopedia of Philosophy, Hitchcock 2022), kualitas sebuah klaim berdiri sepenuhnya di atas validitas bukti dan penalaran, bukan popularitas pembicaranya. Begitu kamu terbiasa menanyakan "mana buktinya dan siapa sumber aslinya?", kamu sudah naik kelas dari konsumen informasi pasif menjadi pemikir yang jernih.',
      ],
      citation: {
        quote:
          'Berpikir kritis adalah pemikiran yang terarah dan teliti untuk mengevaluasi klaim berdasarkan bukti objektif serta penalaran yang jernih, bukan menerima informasi pertama yang terasa meyakinkan.',
        source: 'Stanford Encyclopedia of Philosophy — Critical Thinking (Hitchcock, 2022)',
        url: 'https://plato.stanford.edu/entries/critical-thinking/',
      },
    },
    {
      introParagraph:
        'Sebelum kita membedah istilah "bias kognitif", pahami dulu cara dasar otak manusia bekerja: otak kita boros energi dan dirancang berevolusi untuk mengambil keputusan cepat agar selamat. Karena itu, psikolog membedakan dua mode berpikir—mode cepat yang otomatis berbasis insting, dan mode lambat yang analitis. Jalan pintas mental (heuristik) sangat membantu saat menyeberang jalan, tetapi sering menipu kita saat mengevaluasi data, argumen, atau keputusan studi yang kompleks.',
      deepeningParagraphs: [
        'Ambil contoh konkret cara kerja confirmation bias di keseharian pelajar. Misalkan sejak SMP kamu percaya bahwa "aku memang nggak bakat Matematika". Setiap kali mendapat nilai kuis 60, otakmu langsung mencatatnya sebagai bukti mutlak ("tuh kan, aku nggak bakat!"). Sebaliknya, saat kamu bisa mengerjakan 4 soal dengan benar, otakmu mengecilkannya ("ah, itu cuma soal gampang"). Tanpa sadar, kamu sendiri yang menyaring realitas hanya untuk membenarkan label awalmu.',
        'Cara melatih diri agar benar-benar bisa keluar dari jebakan bias bukanlah dengan merasa "aku orangnya objektif"—justru orang yang merasa paling kebal bias paling mudah tertipu (disebut bias blind spot dalam OpenStax Psychology 2e). Terapkan teknik "Steelman": setiap kali kamu yakin 100% pada satu pendapat, paksa dirimu menuliskan versi TERKUAT dan paling masuk akal dari sudut pandang yang berlawanan. Kalau setelah menguji argumen terkuat lawan pendapatmu masih kokoh secara data, barulah keyakinanmu layak dipegang.',
      ],
      citation: {
        quote:
          'Confirmation bias adalah kecenderungan kognitif untuk mencari, menafsirkan, dan mengingat informasi hanya dengan cara yang mengonfirmasi keyakinan awal seseorang sambil mengabaikan bukti tandingan.',
        source: 'OpenStax Psychology 2e — Chapter 7.3 Problem Solving & Cognitive Biases',
        url: 'https://openstax.org/books/psychology-2e/pages/1-introduction',
      },
    },
    {
      introParagraph:
        'Pernah merasa kalah debat padahal sebenarnya kamu punya data yang benar, sementara lawan bicaramu cuma bersuara keras atau mengalihkan topik? Kemungkinan besar kamu baru saja berhadapan dengan cacat logika (logical fallacy). Mempelajari cacat logika dari nol sangat penting bukan untuk menghafal istilah Latin yang keren, melainkan supaya kamu langsung sadar saat sebuah argumen "terdengar meyakinkan" padahal alur pikirnya bolong.',
      deepeningParagraphs: [
        'Mari bedah tiga pola paling sering muncul agar kamu bisa langsung mengenalinya di dunia nyata. Pertama, Ad Hominem: alih-alih menjawab isi argumen, orang menyerang pribadi pembicaranya ("Usulan jadwal piket dari Raka nggak usah dipakai, dia aja sering telat!"). Kedua, Straw Man: lawan bicara memelintir pendapatmu jadi versi ekstrem agar gampang diserang ("Kamu minta tugas dikurangi di akhir pekan? Jadi kamu mau siswa nggak belajar sama sekali?!"). Ketiga, Bandwagon: membenarkan sesuatu semata karena banyak orang melakukannya.',
        'Begitu kamu mendeteksi cacat logika, jangan terpancing emosi atau sekadar berteriak "kamu Ad Hominem!". Strategi yang benar-benar efektif adalah mengembalikan pembicaraan ke inti substansi dengan tenang: "Terlepas dari siapa yang mengusulkan, mari kita cek apakah pembagian jadwal ini adil untuk semua hari." Dengan begitu, kamu menjaga diskusi tetap rasional sekaligus terlihat jauh lebih matang.',
      ],
      citation: {
        quote:
          'Kesesatan logika informal terjadi ketika premis sebuah argumen tampak persuasif secara psikologis atau emosional, tetapi gagal memberikan dukungan rasional yang sah terhadap kesimpulannya.',
        source: 'OpenStax Introduction to Philosophy — Chapter 5 Logic and Reasoning',
        url: 'https://openstax.org/books/introduction-to-philosophy/pages/1-introduction',
      },
    },
    {
      introParagraph:
        'Kebanyakan orang menyelesaikan masalah dengan cara analogi—meniru apa yang biasa dilakukan orang lain ("semua orang belajar SKS semalam sebelum ujian, ya aku ikut saja"). Cara ini cepat, tetapi membuat kita terjebak pada keterbatasan lama. Berpikir dari First Principles (prinsip pertama), metode yang sejak zaman Aristoteles dipakai para ilmuwan dan insinyur, mengajak kita membongkar masalah sampai ke fakta paling dasar lalu merakit solusi dari nol.',
      deepeningParagraphs: [
        'Begini cara mempraktikkannya langkah demi langkah. Pertama, tulis masalah dan asumsi yang kamu anggap "sudah dari sananya", misalnya: "Aku nggak bisa jago bahasa Inggris karena nggak mampu bayar kursus mahal." Kedua, tanyakan "Apakah ini fakta mutlak atau cuma kebiasaan umum?" lalu uraikan apa saja bahan dasar yang sebenarnya dibutuhkan otak untuk menguasai bahasa: paparan kosakata dalam konteks harian, latihan berbicara/menulis rutin 20 menit, dan umpan balik koreksi kesalahan.',
        'Ketiga, rangkai ulang solusi langsung dari bahan dasar tadi tanpa terikat asumsi mahal: kamu bisa mendengar podcast/artikel gratis, menulis 5 kalimat harian, lalu mengoreksi pola kalimat lewat kamus/latihan mandiri. Perhatikan bedanya—begitu asumsi lama dibongkar sampai akarnya, masalah yang tadinya tampak buntu langsung terbuka menjadi langkah-langkah konkret yang bisa kamu jalankan sendiri hari ini.',
      ],
      citation: {
        quote:
          'Penalaran dari prinsip pertama memecah persoalan rumit hingga ke kebenaran fundamental yang paling dasar dan tidak dapat direduksi lagi, lalu membangun solusi baru secara mandiri dari fondasi tersebut.',
        source: 'Stanford Encyclopedia of Philosophy — Critical Thinking & First Principles',
        url: 'https://plato.stanford.edu/entries/critical-thinking/',
      },
    },
  ],
  'bk-literasi-sains': [
    {
      introParagraph:
        'Banyak pelajar mengira sains adalah tumpukan rumus dan istilah Latin yang harus dihafal mati-matian untuk ujian. Padahal, kalau ditarik dari titik nol, sains adalah cara manusia menguji rasa penasaran secara jujur agar tidak tertipu oleh tebakan sendiri. Siapa pun—termasuk kamu—sebenarnya memakai logika ilmiah setiap kali mengecek kenapa lampu kamar mati: kamu menduga bohlamnya putus (hipotesis), menggantinya dengan bohlam baru (eksperimen), lalu melihat apakah lampunya menyala (pengamatan hasil).',
      deepeningParagraphs: [
        'Salah satu kesalahpahaman terbesar di masyarakat adalah kalimat "ah, itu kan baru teori!". Dalam bahasa sehari-hari, "teori" memang berarti tebakan. Namun menurut OpenStax Biology 2e (Bab 1.1), dalam sains kata "teori" justru adalah level penjelasan TERTINGGI yang sudah lolos ratusan hingga ribuan pengujian independen, seperti Teori Gravitasi atau Teori Kuman Penyakit. Sementara tebakan awal yang baru mau diuji disebut "hipotesis".',
        'Agar kamu benar-benar bisa merumuskan hipotesis ilmiah yang sah dari nol, pastikan selalu memuat tiga elemen: variabel bebas (hal yang sengaja diubah, misal durasi tidur 5 jam vs 8 jam), variabel terikat (hal yang diukur secara objektif, misal skor tes reaksi), dan prediksi yang jelas ("Jika durasi tidur ditingkatkan, maka waktu reaksi akan lebih cepat"). Tanpa ukuran yang jelas, sebuah pernyataan hanya menjadi dugaan kabur yang tidak bisa dibuktikan.',
      ],
      citation: {
        quote:
          'Dalam sains, teori ilmiah bukanlah sekadar dugaan, melainkan penjelasan menyeluruh yang telah diuji berulang kali dan didukung oleh himpunan bukti empiris yang sangat kuat.',
        source: 'OpenStax Biology 2e — Chapter 1.1 The Science of Biology',
        url: 'https://openstax.org/books/biology-2e/pages/1-1-the-science-of-biology',
      },
    },
    {
      introParagraph:
        'Bayangkan ada suplemen baru yang diklaim bisa menyembuhkan flu dalam sehari. Kalau kamu meminumnya lalu besok sembuh, apakah itu otomatis bukti bahwa suplemennya manjur? Belum tentu—bisa jadi tubuhmu memang sembuh alami, atau kamu hanya merasa lebih baik karena yakin obatnya ampuh (efek plasebo). Di sinilah ilmuwan merancang eksperimen terkontrol agar kita tidak tertipu oleh kebetulan.',
      deepeningParagraphs: [
        'Langkah-langkah membangun eksperimen yang benar dimulai dari membagi peserta secara acak menjadi dua kelompok: kelompok perlakuan (diberi obat asli) dan kelompok kontrol (diberi plasebo yang bentuk dan rasanya identik tanpa zat aktif). Semua faktor lain—usia, pola makan, durasi pengamatan—dijaga sama. Lalu dipakai sistem double-blind: baik peserta maupun peneliti yang memeriksa gejala sama-sama tidak tahu siapa mendapat obat asli sampai data selesai dianalisis, sehingga prasangka manusia tidak merusak hasil (OpenStax Psychology 2e, Bab 2.3).',
        'Keterampilan paling penting yang harus kamu kuasai dari bab ini adalah membedakan korelasi (dua hal bergerak bersamaan) dari kausalitas (satu hal menyebabkan hal lain). Data nyata sering memperlihatkan penjualan es krim dan angka kecelakaan kolam renang naik bersamaan tiap musim kemarau. Bukan es krim yang menyebabkan orang tenggelam, melainkan variabel ketiga (confounding variable): cuaca panas membuat orang membeli es krim sekaligus berenang lebih sering. Setiap kali melihat dua grafik bergerak bareng, selalu cari dulu: adakah faktor ketiga di belakangnya?',
      ],
      citation: {
        quote:
          'Eksperimen terkontrol membandingkan kelompok perlakuan dengan kelompok kontrol, sementara desain double-blind mencegah ekspektasi peserta maupun peneliti membiaskan hasil pengukuran.',
        source: 'OpenStax Psychology 2e — Chapter 2.3 Analyzing Findings (Experimental Design)',
        url: 'https://openstax.org/books/psychology-2e/pages/1-introduction',
      },
    },
    {
      introParagraph:
        'Bagaimana cara membedakan pengetahuan ilmiah dari klaim yang cuma terdengar pintar? Filsuf sains Karl Popper pada abad ke-20 menemukan kunci yang sampai hari ini dipakai ilmuwan sedunia: falsifiabilitas (kemampuan untuk dibuktikan salah). Sekilas terdengar terbalik—bukannya sains mencari kebenaran? Justru karena satu saja bukti penyangkal bisa menggugurkan klaim, sains menjadi jujur dan terus berkembang.',
      deepeningParagraphs: [
        'Mari bandingkan dua pernyataan secara konkret agar kamu paham bedanya dari nol. Pernyataan pertama: "Air murni pada tekanan 1 atmosfer selalu mendidih pada 100°C." Pernyataan ini bersifat falsifiable—siapa pun bisa memanaskan air murni dengan termometer terkalibrasi, dan bila mendidih di 80°C pada 1 atm, klaimnya langsung gugur. Pernyataan kedua: "Gelang ini memancarkan aura keberuntungan tak kasat mata yang tidak bisa dideteksi alat ukur apa pun, dan kalau kamu sial berarti auramu sedang tertutup."',
        'Perhatikan trik pada pernyataan kedua: ia sengaja dibuat kebal terhadap ujian apa pun! Menang dibilang berkat gelang, kalah dibilang auranya tertutup. Menurut Stanford Encyclopedia of Philosophy (entri Karl Popper), klaim yang tidak menyediakan syarat apa pun untuk membuktikannya salah berada di luar ranah sains. Lain kali kamu membaca klaim besar, ajukan satu pertanyaan jitu: "Bukti nyata seperti apa yang akan membuatmu mengakui klaim ini keliru?" Jika tidak ada jawabannya, itu bukan sains.',
      ],
      citation: {
        quote:
          'Kriteria demarkasi sains menurut Karl Popper adalah falsifiabilitas: suatu teori tergolong ilmiah hanya jika secara prinsip dapat diuji dan dibayangkan bukti pengamatan yang mampu menyangkalnya.',
        source: 'Stanford Encyclopedia of Philosophy — Karl Popper (Thornton, 2022)',
        url: 'https://plato.stanford.edu/entries/popper/',
      },
    },
    {
      introParagraph:
        'Di era toko daring dan media sosial, pseudosains (ilmu semu) sering menyamar rapi memakai jas lab, grafik keren, dan kata-kata fisika seperti "kuantum", "detoks ion", atau "frekuensi sel". Tujuannya satu: meminjam wibawa sains agar produk atau narasinya terlihat kredibel tanpa pernah melewati proses pengujian ilmiah yang ketat.',
      deepeningParagraphs: [
        'Supaya kamu benar-benar bisa mendeteksi pseudosains sendiri dalam 30 detik, jalankan daftar periksa empat titik. Pertama, apakah buktinya hanya berupa testimoni personal ("kata 500 pembeli manjur") alih-alih uji klinis berpembanding? Testimoni sangat rentan bias seleksi dan efek plasebo. Kedua, apakah klaimnya menjanjikan "menyembuhkan segala penyakit" atau "100% tanpa efek samping"? Di dunia nyata, senyawa yang cukup kuat memberi efek biologis hampir selalu punya batasan dosis dan potensi efek samping.',
        'Ketiga, cek apakah ada publikasi yang melewati peer review (penilaian sejawat oleh ilmuwan independen) atau sekadar klaim sepihak produsen. Keempat, waspadai narasi konspirasi seperti "rahasia yang disembunyikan dokter dunia"—ilmuwan justru berlomba-lomba mempublikasikan temuan terobosan untuk meraih pengakuan global. Dengan empat radar ini, dompet dan kesehatanmu terlindungi dari klaim semu.',
      ],
      citation: {
        quote:
          'Pengetahuan ilmiah dibangun melalui pengujian berulang, keterbukaan metode, dan penelaahan sejawat (peer review), bukan testimoni anekdotal atau istilah teknis tanpa bukti terukur.',
        source: 'OpenStax Biology 2e — Chapter 1.1 Scientific Reasoning & Peer Review',
        url: 'https://openstax.org/books/biology-2e/pages/1-1-the-science-of-biology',
      },
    },
  ],
  'bk-sejarah-dunia-modern': [
    {
      introParagraph:
        'Sering bertanya-tanya kenapa hidup kita sekarang diatur ketat oleh jam masuk sekolah 07.00, sistem gaji bulanan, kota-kota padat penduduk, dan pabrik yang memproduksi jutaan barang seragam? Jawabannya bukan karena manusia selalu hidup begitu sejak dulu. Selama ribuan tahun, mayoritas manusia adalah petani yang ritme kerjanya mengikuti matahari dan musim. Semuanya berubah drastis sejak satu titik balik besar: Revolusi Industri.',
      deepeningParagraphs: [
        'Menurut OpenStax World History Volume 2 (Bab 6.3), Revolusi Industri pertama meledak di Inggris sekitar tahun 1760 ketika mesin pemintal tekstil dan mesin uap (yang disempurnakan James Watt) memanfaatkan energi batu bara. Sebelumnya, tenaga manusia dan hewan terbatas; dengan batu bara dan uap, satu pabrik bisa menghasilkan kain puluhan kali lebih cepat dari pengrajin rumahan. Akibatnya, jutaan penduduk desa berpindah ke kota (urbanisasi) mencari kerja di pabrik.',
        'Perubahan ini juga melahirkan sistem waktu modern. Karena mesin pabrik mahal dan harus beroperasi serentak, pekerja wajib datang tepat waktu saat peluit pabrik berbunyi—pola disiplin jam kerja inilah yang kemudian membentuk sistem transportasi kereta api, perkantoran, hingga bel sekolah yang kamu dengar setiap pagi. Memahami Revolusi Industri membuatmu sadar bahwa gaya hidup modern kita adalah produk langsung dari transisi energi dan teknologi 250 tahun terakhir.',
      ],
      citation: {
        quote:
          'Revolusi Industri bermula di Inggris sekitar tahun 1760 ketika mekanisasi tekstil, mesin uap, dan tenaga batu bara mengubah produksi rumahan berskala kecil menjadi sistem pabrik massal.',
        source: 'OpenStax World History, Vol. 2 — Chapter 6.3 The First Industrial Revolution',
        url: 'https://openstax.org/books/world-history-volume-2/pages/1-introduction',
      },
    },
    {
      introParagraph:
        'Kalau kamu pernah mendengar berita tentang PBB, IMF, Bank Dunia, atau kenapa kurs Dolar AS memengaruhi harga laptop dan HP di Indonesia, semua lembaga dan aturan itu lahir dari trauma kolektif dua tragedi terbesar abad ke-20: Perang Dunia I (1914–1918) dan Perang Dunia II (1939–1945). Memahami peta peristiwa ini dari nol membantu kamu membaca berita ekonomi dan internasional dengan jernih.',
      deepeningParagraphs: [
        'Ketika Perang Dunia II mendekati akhir pada Juli 1944, delegasi dari 44 negara Sekutu berkumpul di Bretton Woods, Amerika Serikat. Mereka belajar dari pelajaran pahit masa antara dua perang: depresi ekonomi 1930-an dan perang dagang antarnegara telah memicu ekstremisme politik dan perang baru. Maka lahirlah Dana Moneter Internasional (IMF) untuk menjaga stabilitas keuangan global dan Bank Dunia untuk membiayai rekonstruksi, dengan Dolar AS menjadi mata uang patokan utama perdagangan dunia (OpenStax World History Vol. 2, Bab 13).',
        'Setahun kemudian pada 1945, Perserikatan Bangsa-Bangsa (PBB) resmi berdiri sebagai forum diplomasi agar sengketa antarnegara tidak langsung meledak menjadi perang global ketiga. Dampaknya terasa langsung di dompet kita hari ini: karena banyak komoditas dan komponen elektronik diperdagangkan dalam Dolar AS, kenaikan kurs Dolar sebesar 10% (misal dari Rp15.000 ke Rp16.500) otomatis membuat harga barang impor USD 100 naik Rp150.000 meski harga pabriknya tidak berubah.',
      ],
      citation: {
        quote:
          'Konferensi Bretton Woods pada Juli 1944 yang dihadiri 44 negara membentuk IMF dan Bank Dunia untuk menstabilkan sistem moneter serta perdagangan internasional pasca-Perang Dunia II.',
        source: 'OpenStax World History, Vol. 2 — Chapter 13 Post-War Global Institutions',
        url: 'https://openstax.org/books/world-history-volume-2/pages/1-introduction',
      },
    },
    {
      introParagraph:
        'Usai 1945, dunia tidak langsung damai total melainkan terbelah menjadi dua blok ideologi raksasa yang saling bersaing tanpa perang nuklir langsung: blok Barat pimpinan Amerika Serikat (kapitalisme-demokrasi liberal) dan blok Timur pimpinan Uni Soviet (komunisme-ekonomi terpusat). Masa persaingan politik, spionase, perlombaan antariksa, dan perang proksi dari 1947 hingga runtuhnya Uni Soviet tahun 1991 inilah yang disebut Perang Dingin.',
      deepeningParagraphs: [
        'Di tengah tarikan dua kekuatan raksasa itu, terjadi gelombang sejarah yang sangat dekat dengan kita: dekolonisasi. Puluhan negara di Asia dan Afrika—termasuk Indonesia pada 17 Agustus 1945—memproklamasikan kemerdekaan dari penjajahan Eropa. Namun negara-negara baru ini ditekan untuk memilih memihak blok AS atau Soviet. Sebagai jawaban cerdas, Indonesia bersama India, Burma, Pakistan, dan Sri Lanka memelopori Konferensi Asia-Afrika (KAA) 1955 di Bandung yang dihadiri 29 negara.',
        'Dari Bandung lahir Dasasila Bandung dan cikal bakal Gerakan Non-Blok (1961), yang menegaskan kedaulatan negara berkembang untuk tidak menjadi pion pakta militer mana pun. Prinsip politik luar negeri "Bebas Aktif" Indonesia hingga hari ini berakar langsung dari sejarah tersebut: bebas menentukan sikap mandiri sesuai kepentingan nasional, namun aktif menjaga perdamaian dan kerja sama ekonomi lintas kawasan.',
      ],
      citation: {
        quote:
          'Konferensi Asia-Afrika 1955 di Bandung mempertemukan 29 negara merdeka baru yang menolak ditarik ke blok Perang Dingin AS maupun Uni Soviet, menjadi fondasi Gerakan Non-Blok.',
        source: 'OpenStax World History, Vol. 2 — Chapter 14 Cold War and Decolonization',
        url: 'https://openstax.org/books/world-history-volume-2/pages/1-introduction',
      },
    },
    {
      introParagraph:
        'Tahukah kamu bahwa internet yang kamu pakai membuka aplikasi ini sebenarnya berawal dari proyek riset pertahanan dan universitas lebih dari setengah abad lalu? Banyak orang menyamakan "Internet" dengan "Web (WWW)", padahal keduanya adalah dua penemuan berbeda yang lahir terpisah 20 tahun dan saling melengkapi.',
      deepeningParagraphs: [
        'Internet berawal pada 1969 dari ARPANET di Amerika Serikat, jaringan komputer pertama yang memecah data menjadi paket-paket kecil (packet switching) agar komunikasi tetap berjalan walau satu jalur terputus. Lalu pada 1989 di laboratorium fisika CERN di Swiss, ilmuwan komputer Tim Berners-Lee menciptakan World Wide Web (WWW)—sistem berbagi dokumen saling terhubung lewat URL, HTTP, dan HTML. Menurut arsip resmi CERN, keputusan krusialnya pada 1993 adalah merilis teknologi Web secara GRATIS dan terbuka tanpa paten untuk seluruh umat manusia.',
        'Cara paling mudah membedakan keduanya: bayangkan Internet sebagai seluruh jaringan jalan raya global (kabel bawah laut, menara seluler, satelit, router), sedangkan Web hanyalah salah satu layanan utama yang melaju di atas jalan raya itu (halaman situs di browser). Layanan lain seperti panggilan suara, email, atau transfer data gim daring juga memakai jalan raya Internet. Keputusan membuka Web secara gratis di 1993 itulah yang memicu ledakan smartphone, e-commerce, pendidikan terbuka, hingga AI modern yang kini ada di genggamanmu.',
      ],
      citation: {
        quote:
          'World Wide Web diciptakan oleh Tim Berners-Lee di CERN pada tahun 1989 sebagai sistem berbagi informasi terbuka berbasis HTTP, HTML, dan URL, lalu dibuka gratis untuk publik pada 1993.',
        source: 'CERN — The Birth of the Web (Official Historical Archive)',
        url: 'https://home.cern/science/computing/birth-web',
      },
    },
  ],
  'bk-literasi-ekonomi': [
    {
      introParagraph:
        'Ekonomi bukan cuma urusan grafik rumit di kementerian atau bursa saham—ekonomi pada dasarnya adalah ilmu tentang bagaimana manusia mengelola sumber daya yang terbatas (uang, waktu, bahan baku) untuk memenuhi kebutuhan yang tak terbatas. Kamu sebenarnya sudah mempraktikkan ilmu ekonomi setiap kali membandingkan harga makanan di kantin atau menunggu diskon di toko daring.',
      deepeningParagraphs: [
        'Hukum paling dasar yang menggerakkan hampir semua harga di dunia adalah interaksi Permintaan (Demand) dan Penawaran (Supply). Bayangkan saat musim hujan ekstrem merusak sebagian besar kebun cabai di Jawa: pasokan barang di pasar (Supply) anjlok drastis, sementara orang-orang dan warung makan (Demand) tetap membutuhkannya setiap hari. Karena barang langka diperebutkan banyak pembeli, harga otomatis terdorong naik sampai hanya pembeli yang paling butuh yang sanggup menebusnya.',
        'Sebaliknya, ketika panen raya tiba, pasokan cabai membanjiri pasar sehingga penjual berlomba menurunkan harga agar dagangannya cepat laku sebelum membusuk. Menurut OpenStax Principles of Economics 3e (Bab 3.1), titik harga di mana jumlah barang yang ingin dibeli masyarakat sama persis dengan jumlah yang ingin dijual produsen disebut harga keseimbangan (equilibrium). Begitu paham mekanisme ini, kamu tidak lagi sekadar kaget melihat harga naik-turun, tetapi langsung bisa membaca penyebab di balik pergeserannya.',
      ],
      citation: {
        quote:
          'Harga keseimbangan pasar terbentuk pada perpotongan kurva permintaan dan penawaran, yaitu titik saat jumlah barang yang diminta pembeli sama persis dengan jumlah yang ditawarkan penjual.',
        source: 'OpenStax Principles of Economics 3e — Chapter 3.1 Demand, Supply, and Equilibrium',
        url: 'https://openstax.org/books/principles-economics-3e/pages/1-introduction',
      },
    },
    {
      introParagraph:
        'Ingat nggak dulu uang Rp5.000 bisa dapat semangkuk bakso plus es teh, sementara sekarang Rp5.000 sering kali cuma cukup buat parkir dan air mineral? Kertas uangnya tidak mengecil, angka nolnya juga sama—yang berubah adalah daya belinya. Fenomena menyusutnya daya beli uang seiring kenaikan harga barang secara umum dan terus-menerus inilah yang disebut inflasi.',
      deepeningParagraphs: [
        'Penting untuk tidak salah kaprah dari nol: kenaikan harga satu barang saja (misalnya hanya harga cabai naik seminggu) belum disebut inflasi. Berdasarkan penjelasan resmi Bank Indonesia, inflasi terjadi jika kenaikan harga meluas pada sebagian besar kelompok kebutuhan masyarakat secara berkelanjutan, dan diukur setiap bulan melalui Indeks Harga Konsumen (IHK) oleh Badan Pusat Statistik (BPS) yang mencakup makanan, transportasi, perumahan, hingga pendidikan.',
        'Mari hitung dampak nyatanya biar terasa langsung. Misalkan inflasi tahunan sebesar 4% dan kamu menyimpan Rp1.000.000 di celengan tanpa imbal hasil selama setahun. Di akhir tahun, keranjang barang yang tadinya seharga Rp1.000.000 kini naik menjadi Rp1.000.000 × 1,04 = Rp1.040.000. Angka uangmu memang tetap Rp1.000.000, tetapi kamu kini kekurangan Rp40.000 untuk membeli barang yang sama. Itulah alasan mengapa menabung jangka panjang hanya di celengan diam-diam menggerus hasil kerja kerasmu.',
      ],
      citation: {
        quote:
          'Inflasi adalah kenaikan harga barang dan jasa secara umum dan terus-menerus dalam jangka waktu tertentu, yang di Indonesia diukur melalui Indeks Harga Konsumen (IHK).',
        source: 'Bank Indonesia — Edukasi Moneter: Pengenalan Inflasi',
        url: 'https://www.bi.go.id/id/fungsi-utama/moneter/inflasi/Default.aspx',
      },
    },
    {
      introParagraph:
        'Pernah dengar di berita "Bank Indonesia menahan atau menaikkan BI-Rate"? Bagi pemula, istilah suku bunga acuan sering terdengar jauh dari hidup sehari-hari. Padahal, cara paling gampang memahaminya adalah melihat suku bunga sebagai "harga sewa dari uang". Saat kamu meminjam uang ke bank, kamu membayar bunga; saat kamu menitipkan uang di bank/deposito, bank membayar bunga kepadamu.',
      deepeningParagraphs: [
        'Bagaimana mekanisme suku bunga mengendalikan ekonomi? Bayangkan ekonomi seperti mobil yang melaju terlalu kencang sehingga harga-harga mulai naik tak terkendali (inflasi tinggi). Untuk mengeremnya, bank sentral menaikkan suku bunga acuan. Akibatnya, bunga pinjaman ikut naik: meminjam Rp10.000.000 dengan bunga 9%/tahun (bunga Rp900.000) terasa jauh lebih berat dibanding saat bunga 6%/tahun (Rp600.000). Orang dan perusahaan pun menunda utang konsumtif serta lebih tertarik menabung, sehingga peredaran uang melambat dan kenaikan harga mereda.',
        'Sebaliknya, saat ekonomi sedang lesu dan banyak toko sepi pembeli, bank sentral menurunkan suku bunga agar biaya cicilan lebih ringan dan pelaku usaha berani berekspansi. Memahami tuas gas-dan-rem kebijakan moneter ini membantu kamu membaca kenapa bunga cicilan KPR, kredit motor, hingga imbal hasil tabungan/reksa dana bisa naik-turun mengikuti keputusan bank sentral.',
      ],
      citation: {
        quote:
          'Perubahan suku bunga kebijakan bank sentral memengaruhi suku bunga simpanan dan kredit perbankan, yang selanjutnya mengatur laju permintaan masyarakat untuk menjaga kestabilan inflasi.',
        source: 'Bank Indonesia — Transmisi Kebijakan Moneter & Inflasi',
        url: 'https://www.bi.go.id/id/fungsi-utama/moneter/inflasi/Default.aspx',
      },
    },
    {
      introParagraph:
        'Setiap kali kamu memilih satu hal dalam hidup, diam-diam kamu sedang menolak hal lain. Kalau kamu menghabiskan Sabtu sore selama 3 jam untuk nongkrong, kamu kehilangan kesempatan memakai 3 jam yang sama untuk tidur, mengerjakan tugas, atau melatih skill baru. Dalam ekonomi, nilai dari alternatif TERBAIK berikutnya yang kamu korbankan itulah yang disebut Biaya Peluang (Opportunity Cost).',
      deepeningParagraphs: [
        'Banyak orang hanya menghitung biaya yang keluar dari dompet (biaya eksplisit) dan melupakan biaya peluang (biaya implisit). Contoh nyatanya: saat kamu memilih membeli tiket konser seharga Rp300.000 di malam sebelum ujian, biaya nyatanya bukan cuma Rp300.000, melainkan Rp300.000 DITAMBAH hilangnya waktu persiapan ujian dan istirahat malam itu. Begitu pula saat kuliah: biaya peluang kuliah 4 tahun bukan cuma UKT, melainkan juga potensi gaji yang bisa diperoleh jika langsung bekerja—itulah sebabnya waktu kuliah harus dimaksimalkan agar nilai baliknya jauh melampaui biaya peluangnya.',
        'Cara menerapkan konsep ini setiap hari sangat sederhana: sebelum bilang "ya" pada pembelian besar, kepanitiaan baru, atau ajakan dadakan, tanyakan satu kalimat ajaib: "Kalau aku bilang YA untuk ini, hal penting apa yang terpaksa aku katakan TIDAK?" Pertanyaan tunggal ini melatihmu mengambil keputusan waktu dan uang seperti ekonom yang matang.',
      ],
      citation: {
        quote:
          'Opportunity cost mengukur biaya sebuah pilihan berdasarkan nilai alternatif terbaik berikutnya yang harus dikorbankan akibat sumber daya waktu maupun uang yang terbatas.',
        source: 'OpenStax Principles of Economics 3e — Chapter 2.1 How Individuals Make Choices',
        url: 'https://openstax.org/books/principles-economics-3e/pages/1-introduction',
      },
    },
  ],
  'bk-cara-kerja-otak': [
    {
      introParagraph:
        'Pernah duduk di depan buku 2 jam penuh, membaca semua barisnya dari atas sampai bawah, lalu 10 menit kemudian lupa total apa yang barusan dibaca? Tenang—otakmu tidak rusak. Kamu cuma sedang melanggar batas arsitektur memori manusia. Untuk bisa belajar cepat dari nol, kamu perlu mengenal "meja kerja" kecil di kepala kita bernama Memori Kerja (Working Memory).',
      deepeningParagraphs: [
        'Menurut riset kognitif modern yang dirangkum OpenStax Psychology 2e (Bab 8.1, merujuk Cowan 2001/2010), memori kerja manusia rata-rata hanya mampu menahan sekitar 4 potongan informasi baru (chunks) sekaligus dalam satu waktu! Bayangkan kamu berusaha menghafal 12 angka acak `202608171945` satu per satu—meja kerjamu langsung penuh dan berantakan. Namun begitu kamu mengelompokkannya menjadi 3 potongan bermakna (teknik Chunking): `2026` (tahun) — `08-17` (17 Agustus) — `1945` (kemerdekaan), 12 digit itu seketika muat di memori kerja tanpa beban.',
        'Cara menerapkan ini saat belajar pelajaran sulit (seperti Biologi, Sejarah, atau Coding): jangan pernah mencoba menelan satu bab utuh sekaligus sambil membuka notifikasi HP (notifikasi saja sudah memakan 1–2 slot meja kerjamu!). Pecah materi menjadi 3–4 konsep inti yang saling terhubung, pahami polanya satu per satu, lalu gabungkan ke peta besar di pikiranmu.',
      ],
      citation: {
        quote:
          'Kapasitas memori kerja manusia sangat terbatas—rata-rata hanya menampung sekitar 4 potongan informasi bermakna (chunks) secara bersamaan sebelum mengalami kelebihan beban kognitif.',
        source: 'OpenStax Psychology 2e — Chapter 8.1 How Memory Functions (Cowan, 2001/2010)',
        url: 'https://openstax.org/books/psychology-2e/pages/1-introduction',
      },
    },
    {
      introParagraph:
        'Jika kamu menanyakan cara belajar favorit kebanyakan pelajar, jawabannya hampir selalu sama: membaca ulang catatan berkali-kali sambil menstabilo warna-warni. Masalahnya, membaca ulang menciptakan "ilusi kompetensi"—mata kita mengenali kalimatnya sehingga otak merasa "oh, aku sudah paham", padahal saat lembar soal ujian dibagikan tanpa catatan, kepala mendadak kosong.',
      deepeningParagraphs: [
        'Ilmu psikologi belajar menemukan teknik yang jauh lebih ampuh: Active Recall (mengingat aktif / menguji diri sendiri). Dalam eksperimen terkenal Roediger & Karpicke (Psychological Science, 2006), sekelompok mahasiswa diminta membaca teks berulang kali, sedangkan kelompok lain membaca sekali lalu menutup buku dan menuliskan ulang apa yang diingat. Hasilnya mengejutkan: setelah 1 minggu, kelompok baca ulang hanya mengingat 42% materi, sedangkan kelompok yang menguji diri mengingat 56%—jauh lebih tinggi meski waktu belajarnya sama!',
        'Begini cara mempraktikkannya dari nol setiap habis membaca satu sub-bab: TUTUP buku atau layar HP-mu, ambil kertas kosong, lalu jelaskan ulang konsepnya dengan bahasamu sendiri seolah sedang mengajari teman yang belum tahu apa-apa (sering disebut Teknik Feynman). Bagian mana yang bikin kamu tersendat? Justru di titik tersendat itulah belajarmu yang sesungguhnya terjadi—buka buku hanya untuk menambal bagian bolong tersebut, lalu tutup dan coba lagi.',
      ],
      citation: {
        quote:
          'Dalam studi Roediger & Karpicke (2006), peserta yang melatih active recall (menguji ingatan sendiri) mempertahankan sekitar 56% materi setelah 1 minggu, jauh melampaui peserta yang hanya membaca ulang (42%).',
        source: 'Roediger & Karpicke, Psychological Science (2006) — Test-Enhanced Learning (NIH/PubMed)',
        url: 'https://pubmed.ncbi.nlm.nih.gov/16507066/',
      },
    },
    {
      introParagraph:
        'Kenapa hafalan sistem kebut semalam (SKS) 5 jam sebelum ujian langsung lenyap 2 hari setelah ujian selesai? Lebih dari seabad lalu, psikolog Hermann Ebbinghaus memetakan "Kurva Lupa" (Forgetting Curve): tanpa pengulangan, ingatan baru kita merosot tajam dalam 24–48 jam pertama. Otak sengaja membuang info yang hanya mampir sekali karena dianggap tidak penting bagi kelangsungan hidup.',
      deepeningParagraphs: [
        'Solusi paling cerdas bukan belajar lebih lama, melainkan membagi waktu belajar yang sama menjadi beberapa sesi pendek berjarak—teknik ini disebut Spaced Repetition (pengulangan berjeda). Contoh konkretnya: daripada belajar 4 jam nonstop pada malam sebelum ujian, pecah jadi 4 sesi × 1 jam atau bahkan 8 sesi × 30 menit dengan pola jadwal hari ke-1 (belajar pertama + buat flashcard), hari ke-2 (ulang 10 menit), hari ke-5 (ulang 10 menit), dan hari ke-12 (review cepat).',
        'Setiap kali kamu memanggil ulang materi TEPAT ketika ingatan mulai samar, otak menerima sinyal biologis kuat: "Oh, informasi ini terus dipakai—simpan permanen!" Akibatnya, kurva lupa melandai drastis. Itulah alasan aplikasi ini menyertakan fitur Flashcard & Kuis di setiap buku: agar kamu bisa menguji ingatan secara berjeda tanpa perlu membaca ulang satu buku penuh dari awal.',
      ],
      citation: {
        quote:
          'Efek jeda (spacing effect) membuktikan bahwa sesi belajar yang disebar lintas beberapa hari menghasilkan retensi jangka panjang jauh lebih tinggi dibandingkan belajar menumpuk dalam satu waktu (massed practice).',
        source: 'OpenStax Psychology 2e — Chapter 8.3 & 8.4 Enhancing Memory (Spacing Effect)',
        url: 'https://openstax.org/books/psychology-2e/pages/1-introduction',
      },
    },
    {
      introParagraph:
        'Banyak pelajar bangga begadang sampai pukul 02.00 pagi demi mengejar materi ujian, lalu masuk kelas dengan mata merah dan segelas kopi. Padahal dari sudut pandang neurosains, belajar keras tanpa tidur ibarat mengetik makalah panjang berjam-jam di komputer lalu mencabut colokan listriknya tanpa pernah menekan tombol "Save".',
      deepeningParagraphs: [
        'Menurut OpenStax Psychology 2e (Bab 4.3), selama kita tidur nyenyak—khususnya pada fase tidur gelombang lambat (slow-wave sleep) dan tidur REM—otak justru sangat sibuk bekerja. Memori baru yang siang hari hanya tersimpan sementara di hipokampus diputar ulang (memory replay), disaring, dan dipindahkan secara bertahap ke neokorteks menjadi memori jangka panjang yang kokoh. Selain itu, saat tidur otak juga membersihkan sisa metabolisme sel agar fokus keesokan harinya kembali tajam.',
        'Cara konkret menerapkannya mulai malam ini: jadikan tidur 7–8 jam sebagai bagian wajib dari strategi belajar, bukan musuhnya. Lakukan review ringan flashcard 30 menit sebelum tidur, jauhkan cahaya biru layar HP 20 menit sebelum memejamkan mata, lalu biarkan otakmu mengonsolidasikan materi secara otomatis saat kamu terlelap. Kamu akan kaget merasakan betapa jernihnya daya ingatmu di pagi hari dibanding saat begadang.',
      ],
      citation: {
        quote:
          'Tidur memainkan peran vital dalam konsolidasi memori: selama fase tidur gelombang lambat dan REM, otak memproses ulang dan memindahkan informasi baru dari hipokampus menuju penyimpanan jangka panjang di neokorteks.',
        source: 'OpenStax Psychology 2e — Chapter 4.3 Stages of Sleep & Memory Consolidation',
        url: 'https://openstax.org/books/psychology-2e/pages/1-introduction',
      },
    },
  ],
};
