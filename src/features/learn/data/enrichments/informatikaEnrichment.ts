import type { ChapterEnrichment } from '../types';

export const INFORMATIKA_ENRICHMENT: Record<string, ChapterEnrichment[]> = {
  'if-algoritma-struktur': [
    {
      introParagraph:
        'Sebelum menyentuh bahasa pemrograman apa pun, pahami dulu dari nol kenapa komputer butuh "Struktur Data". Bayangkan kamu punya 5.000 lembar catatan pelajaran. Kalau semua dilempar acak ke dalam satu kardus, mencari satu halaman butuh waktu lama; tapi kalau disusun rapi di rak bernomor urut atau diberi indeks abjad, mencarinya cuma butuh satu detik. Struktur data adalah cara kita menata data di memori komputer agar operasi yang paling sering kita lakukan berjalan secepat mungkin.',
      deepeningParagraphs: [
        'Dua struktur data paling wajib dikuasai pertama kali adalah Array dan Hash Map (di Python disebut `dict`, di JavaScript `Object`/`Map`). Array menyimpan data berjejer rapat dalam blok memori bernomor indeks `0, 1, 2, ...`, sehingga mengambil elemen urutan ke-500 (`daftar[500]`) secepat kilat—cukup 1 lompatan memori atau `O(1)`. Kelemahannya: jika kamu mencari berdasarkan nama ("cari nomor Budi") di Array tak terurut berisi 50.000 kontak, komputer terpaksa mengecek satu per satu hingga 50.000 langkah.',
        'Di sinilah Hash Map bersinar: ia memakai fungsi matematika (hash function) yang langsung mengubah kunci `"Budi"` menjadi alamat laci penyimpanan nomor HP-nya! Hasilnya, mencari kontak `"Budi"` di antara 50.000 maupun 50 juta kontak rata-rata tetap cuma butuh 1 langkah (`O(1)`). Aturan praktis memilihnya: pakai Array saat urutan posisi itu penting, pakai Hash Map saat kamu sering mencari cepat berdasarkan kunci/ID unik.',
      ],
      citation: {
        quote:
          'Array menyimpan elemen pada blok memori berdampingan sehingga akses berbasis indeks berbiaya O(1), sedangkan Hash Table memetakan kunci ke alamat memori melalui fungsi hash untuk pencarian rata-rata O(1).',
        source: 'Harvard CS50 — Lecture 5 Data Structures & OpenDSA',
        url: 'https://cs50.harvard.edu/x/',
      },
    },
    {
      introParagraph:
        'Terkadang dalam membuat aplikasi, kita sengaja TIDAK mengizinkan data diambil acak dari tengah—kita membatasi pintu keluar-masuknya demi menjaga urutan kerja yang tertib. Dua aturan antrean paling terkenal di ilmu komputer adalah Stack (tumpukan) dan Queue (antrean), dan keduanya kamu pakai ratusan kali sehari tanpa sadar.',
      deepeningParagraphs: [
        'Stack mengikuti aturan LIFO (Last-In, First-Out—yang terakhir masuk, pertama keluar), persis tumpukan piring di dapur. Jika kamu menumpuk data `A`, lalu `B`, lalu `C`, maka saat memanggil `pop()` (ambil satu), yang keluar adalah `C`! Pola ini dipakai langsung pada tombol Undo (`Ctrl+Z`) di editor teks dan tombol Back di browser: aksi terakhir yang kamu lakukan adalah aksi pertama yang dibatalkan. Komputer juga memakai Call Stack untuk mengingat fungsi mana yang sedang dijalankan.',
        'Sebaliknya, Queue mengikuti aturan FIFO (First-In, First-Out—yang pertama masuk, pertama keluar), persis antrean kasir. Jika `A`, `B`, `C` masuk berurutan, maka saat memanggil `dequeue()`, yang keluar adalah `A` terlebih dahulu! Pola ini dipakai pada antrean cetak printer, daftar putar musik, hingga pesan chat yang masuk ke server. Begitu melihat kebutuhan "batalkan yang terakhir" → pilih Stack; melihat kebutuhan "layani yang datang duluan secara adil" → pilih Queue.',
      ],
      citation: {
        quote:
          'Stack menerapkan disiplin LIFO (Last-In, First-Out) yang vital bagi mekanisme Undo dan call stack eksekusi program, sedangkan Queue menerapkan FIFO (First-In, First-Out) bagi penjadwalan dan antrean tugas.',
        source: 'OpenDSA — Data Structures and Algorithms (Stacks & Queues)',
        url: 'https://opendsa-server.cs.vt.edu/',
      },
    },
    {
      introParagraph:
        'Bayangkan kamu diminta menebak satu angka rahasia antara 1 sampai 1.000, dan setiap kali menebak, temanmu hanya menjawab "terlalu kecil", "terlalu besar", atau "tepat!". Jika kamu menebak urut dari 1, 2, 3, ..., di skenario terburuk kamu butuh 1.000 tebakan. Tetapi jika kamu selalu menebak angka persis di TENGAH (500 → 250 → 125 ...), kamu dijamin ketemu dalam maksimal 10 tebakan saja! Itulah esensi Binary Search.',
      deepeningParagraphs: [
        'Mari kita jalankan simulasi Binary Search langkah demi langkah pada array terurut `[2, 5, 9, 14, 19, 23, 30]` untuk mencari angka `23`. Langkah 1: batas kiri indeks `0`, kanan indeks `6`, tengah indeks `3` → nilainya `14`. Karena `23 > 14`, kita yakin 100% angka `23` tidak mungkin ada di sebelah kiri—buang seluruh `[2, 5, 9, 14]` sekaligus! Langkah 2: sisa `[19, 23, 30]`, tengahnya indeks `5` → nilainya `23`. KETEMU hanya dalam 2 langkah (bandingkan dengan 6 langkah pencarian linear dari depan).',
        'Skalanya mencengangkan: pada 1.000.000 data terurut, Linear Search bisa butuh 1.000.000 langkah, sedangkan Binary Search maksimal hanya butuh `⌈log2(1.000.000)⌉ = 20` langkah! Satu syarat mutlak yang tidak boleh dilupakan pemula: Binary Search HANYA boleh dipakai pada data yang SUDAH TERURUT. Jika datanya masih acak, membuang separuh sisi justru berisiko membuang jawaban yang dicari.',
      ],
      citation: {
        quote:
          'Binary Search membagi dua ruang pencarian terurut pada setiap langkah, menekan kompleksitas waktu dari O(n) menjadi O(log n) sehingga satu juta elemen cukup dicari dalam maksimal 20 perbandingan.',
        source: 'Harvard CS50 — Lecture 3 Algorithms (Searching)',
        url: 'https://cs50.harvard.edu/x/',
      },
    },
    {
      introParagraph:
        'Kenapa programmer tidak mengukur kecepatan algoritma pakai stopwatch dalam satuan detik? Karena kode yang sama berjalan 0,01 detik di laptop mahal bisa memakan 0,2 detik di HP lama. Agar adil di semua mesin, ilmuwan komputer memakai Notasi Big-O: cara mengukur bagaimana JUMLAH LANGKAH kerja bertumbuh ketika jumlah datanya `n` diperbesar 10×, 100×, atau 1.000× lipat.',
      deepeningParagraphs: [
        'Dari nol, cukup kuasai 4 anak tangga Big-O paling sering muncul. `O(1)` (Konstan): mau datanya 10 atau 10 juta, tetap 1 langkah (akses indeks Array / Hash Map). `O(log n)` (Logaritmik): data naik 2× lipat, langkah cuma nambah 1 (Binary Search). `O(n)` (Linear): data naik 10×, langkah ikut naik 10× (satu buah loop membaca seluruh daftar). `O(n²)` (Kuadratik): biasanya muncul saat ada loop di dalam loop (nested loop), misalnya membandingkan setiap siswa dengan setiap siswa lainnya.',
        'Lihat bahayanya `O(n²)` pada angka nyata: saat `n = 10`, `10² = 100` langkah (terasa instan). Saat pengguna aplikasimu naik jadi `n = 10.000`, `10.000² = 100.000.000` langkah—aplikasi langsung hang! Dengan kebiasaan mengecek Big-O sebelum menulis kode (misalnya mengganti nested loop pencarian `O(n²)` menjadi lookup Hash Map `O(n)`), kamu langsung naik kelas dari sekadar "kode jalan" menjadi insinyur perangkat lunak yang siap skala besar.',
      ],
      citation: {
        quote:
          'Notasi asimtotik Big-O mendeskripsikan batas atas laju pertumbuhan operasi algoritma terhadap ukuran masukan n, membedakan solusi yang skalabel dari solusi yang melambat drastis pada data besar.',
        source: 'OpenDSA — Algorithm Analysis & Asymptotic Big-O Notation',
        url: 'https://opendsa-server.cs.vt.edu/',
      },
    },
  ],
  'if-cara-kerja-internet': [
    {
      introParagraph:
        'Setiap kali kamu mengetik alamat situs lalu halaman muncul dalam sekejap mata, di balik layar sebenarnya terjadi percakapan terstruktur antara dua komputer: perangkatmu (disebut Client) dan komputer khusus penyimpan data situs web yang menyala 24 jam di pusat data (disebut Server). Memahami pola Client-Server dari nol adalah kunci memahami hampir seluruh dunia pemrograman web dan aplikasi mobile.',
      deepeningParagraphs: [
        'Bagaimana surat permintaan dari HP-mu tahu harus dikirim ke komputer server yang mana di antara miliaran perangkat di bumi? Jawabannya adalah Alamat IP (Internet Protocol)—deretan angka unik pengenal tiap perangkat di jaringan (misalnya IPv4 seperti `142.250.190.78` atau IPv6 yang jauh lebih panjang). Saat kamu membuka profil di sebuah aplikasi, HP-mu (Client) membungkus permintaan ("tolong kirim data profil X") ke dalam paket kecil bertuliskan alamat IP pengirim dan IP tujuan, lalu router-router di seluruh dunia meneruskannya hingga tiba di Server.',
        'Server kemudian memeriksa izin akses, mengambil data dari basis data, lalu mengirim balik paket jawaban (Response) berisi teks, gambar, atau JSON ke alamat IP HP-mu untuk digambar di layar. Jadi setiap kali internet terasa "loading", kamu kini tahu persis prosesnya: paket Request sedang menempuh perjalanan ke Server, atau Server sedang sibuk merakit Response sebelum mengirimkannya kembali.',
      ],
      citation: {
        quote:
          'Web bekerja di atas arsitektur Client-Server: browser bertindak sebagai klien yang mengirim permintaan melalui jaringan beralamat IP menuju server penyimpan sumber daya.',
        source: 'MDN Web Docs — An Overview of HTTP & How the Web Works',
        url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview',
      },
    },
    {
      introParagraph:
        'Manusia gampang mengingat nama seperti `wikipedia.org`, tetapi router internet hanya mengerti angka alamat IP. Kalau kamu harus menghafal deretan angka `198.35.26.96` setiap kali mau membuka satu situs, tidak ada orang yang betah memakai internet. Solusinya adalah DNS (Domain Name System)—buku kontak raksasa terdistribusi milik seluruh dunia.',
      deepeningParagraphs: [
        'Begini alur kerja DNS langkah demi langkah saat kamu mengetik `developer.mozilla.org` di browser. Pertama, browser mengecek memori simpannya sendiri (cache): "Apakah aku baru saja mengunjungi situs ini?" Jika belum, ia bertanya ke DNS Resolver (biasanya milik penyedia internet atau DNS publik seperti `1.1.1.1` / `8.8.8.8`). Resolver lalu bertanya berjenjang dari Root Server → server akhiran `.org` (TLD) → hingga server pengelola domain `mozilla.org` (Authoritative Nameserver) yang akhirnya menjawab: "Alamat IP-nya sekian!"',
        'Seluruh perjalanan estafet itu biasanya selesai dalam puluhan milidetik dan hasilnya disimpan sementara (TTL/cache) agar klik berikutnya makin cepat. Pemahaman ini berguna langsung saat Wi-Fi bermasalah: jika browser gagal membuka nama domain (`DNS_PROBE_FINISHED_NXDOMAIN`), koneksi internetnya sering kali masih hidup, hanya "buku kontak" DNS-nya saja yang sedang gangguan.',
      ],
      citation: {
        quote:
          'Domain Name System (DNS) berfungsi memetakan nama domain yang mudah diingat manusia menjadi alamat IP numerik yang dibutuhkan protokol jaringan untuk menemukan server tujuan.',
        source: 'MDN Web Docs — How the Web Works & DNS Overview',
        url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview',
      },
    },
    {
      introParagraph:
        'Begitu alamat IP server ketemu, browser tidak langsung melempar data mentah-mentah ke jaringan. Internet melewati puluhan router publik yang bisa kehilangan paket atau bahkan diintip pihak tak bertanggung jawab di Wi-Fi umum. Karena itu ada dua lapisan pelindung sebelum halaman web dikirim: TCP (memastikan paket utuh dan urut) dan TLS (mengacak/mengenkripsi isi pesan).',
      deepeningParagraphs: [
        'Pertama, TCP melakukan "Jabat Tangan 3 Arah" (3-Way Handshake): Client menyapa `SYN` ("Halo, siap koneksi?"), Server membalas `SYN-ACK` ("Siap, aku dengar kamu!"), lalu Client mengonfirmasi `ACK` ("Oke, mulai kirim data!"). Dengan TCP, bila satu paket foto hilang di tengah jalan, penerima otomatis meminta pengiriman ulang sehingga halaman tidak rusak.',
        'Kedua, pada alamat `https://`, lapisan enkripsi TLS (Transport Layer Security) langsung berjalan. Server menunjukkan Sertifikat Digital resmi yang ditandatangani Otoritas Sertifikat (CA) untuk membuktikan "aku benar-benar server bank asli, bukan peniru", lalu Client dan Server menyepakati kunci enkripsi rahasia untuk sesi tersebut. Akibatnya, meski kamu sedang memakai Wi-Fi kafe gratis, peretas di jaringan yang sama hanya melihat deretan karakter acak—bukan password atau isi chat-mu.',
      ],
      citation: {
        quote:
          'HTTPS melapisi protokol HTTP dengan enkripsi TLS (Transport Layer Security) untuk menjamin kerahasiaan, keutuhan data, dan keaslian identitas server di jaringan publik.',
        source: 'MDN Web Docs — An Overview of HTTP (HTTPS & TLS)',
        url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview',
      },
    },
    {
      introParagraph:
        'Setelah jalur aman `TCP + TLS` tersambung, barulah browser dan server saling bertukar surat memakai bahasa standar bernama HTTP (Hypertext Transfer Protocol). Mengetahui struktur dasar HTTP dan arti kode statusnya adalah skill wajib siapa pun yang ingin paham web atau mulai belajar coding backend/frontend.',
      deepeningParagraphs: [
        'Setiap permintaan HTTP membawa sebuah Kata Kerja (Method) yang jelas maksudnya: `GET` untuk meminta data (membuka halaman/gambar), `POST` untuk mengirim data baru (mengirim formulir atau login), `PUT`/`PATCH` untuk memperbarui data, dan `DELETE` untuk menghapus data. Server kemudian membalas dengan tiga digit Kode Status HTTP (standar IETF RFC 9110) yang langsung memberi tahu nasib permintaanmu.',
        'Cukup hafalkan digit pertamanya dari nol: awalan `2xx` berarti SUKSES (`200 OK`, `201 Created`); awalan `3xx` berarti DIALIHKAN ke alamat lain (`301`/`302 Redirect`); awalan `4xx` berarti KESALAHAN DI SISI KLIEN/PERMINTAAN (`401` belum login, `403` tidak punya izin, `404` alamat URL tidak ditemukan); dan awalan `5xx` berarti KESALAHAN DI DALAM SERVER (`500 Internal Server Error`, `503` server kelebihan beban). Setelah menerima `200 OK` berisi HTML, CSS, dan JavaScript, browser langsung membangun DOM, memberi gaya warna/tata letak, dan menggambarnya ke layar dalam hitungan milidetik.',
      ],
      citation: {
        quote:
          'Standar IETF RFC 9110 mengelompokkan kode status HTTP ke lima kelas semantik: 1xx informasi, 2xx berhasil (200 OK), 3xx pengalihan, 4xx kesalahan klien (404), dan 5xx kesalahan server (500).',
        source: 'IETF RFC 9110 & MDN Web Docs — HTTP Response Status Codes',
        url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview',
      },
    },
  ],
  'if-dasar-database': [
    {
      introParagraph:
        'Kalau kamu pernah memakai Excel atau Google Sheets, sebenarnya kamu sudah punya setengah fondasi untuk memahami Basis Data Relasional (seperti PostgreSQL, MySQL, atau SQLite). Setiap "Tabel" ibarat satu lembar spreadsheet: kolom mendefinisikan jenis atribut (misalnya `nama`, `kelas`, `email`), sedangkan setiap baris menyimpan satu catatan data nyata.',
      deepeningParagraphs: [
        'Bedanya dengan spreadsheet biasa, basis data relasional memecah data ke beberapa tabel terpisah yang saling terhubung agar tidak terjadi duplikasi berantakan. Bayangkan perpustakaan sekolah: daripada mengetik ulang nama, kelas, dan alamat siswa setiap kali ia meminjam buku, kita membuat dua tabel—tabel `siswa` dan tabel `peminjaman`. Di tabel `siswa`, kita beri kolom `siswa_id` sebagai Primary Key (kunci utama unik yang tidak boleh kembar dan tidak boleh kosong; jangan pakai kolom `nama` karena dua siswa bisa sama-sama bernama "Budi").',
        'Lalu di tabel `peminjaman`, kita cukup menyimpan kolom `siswa_id` sebagai Foreign Key (kunci tamu) yang menunjuk balik ke `siswa.siswa_id`. Menurut dokumentasi resmi PostgreSQL, aturan Foreign Key menjaga integritas data secara otomatis: sistem akan menolak pencatatan peminjaman jika `siswa_id`-nya tidak terdaftar, dan kalau alamat seorang siswa berubah, kita cukup mengeditnya di SATU baris tabel `siswa` saja!',
      ],
      citation: {
        quote:
          'Primary Key mengidentifikasi setiap baris secara unik dalam satu tabel, sementara Foreign Key menegakkan integritas rujukan agar relasi antar tabel tetap konsisten tanpa data yatim.',
        source: 'PostgreSQL Official Documentation — Tutorial & Table Constraints',
        url: 'https://www.postgresql.org/docs/current/tutorial.html',
      },
    },
    {
      introParagraph:
        'Bahasa untuk "mengobrol" dengan basis data relasional adalah SQL (Structured Query Language). Berita baiknya buat pemula dari nol: SQL adalah salah satu bahasa komputer paling ramah manusia karena sintaksnya hampir sama persis dengan kalimat perintah bahasa Inggris sehari-hari.',
      deepeningParagraphs: [
        'Empat klausa inti yang langsung bikin kamu bisa mengolah data nyata adalah `SELECT`, `FROM`, `WHERE`, dan `ORDER BY` (+ `LIMIT`). Misalkan kita punya tabel `nilai(nama, mapel, skor)` dan ingin melihat 3 siswa dengan nilai Matematika tertinggi. Susun langkah demi langkah: pertama, pilih kolom yang ingin dilihat (`SELECT nama, skor FROM nilai`); kedua, saring hanya baris Matematika (`WHERE mapel = \'Matematika\'`); ketiga, urutkan dari skor terbesar ke kecil (`ORDER BY skor DESC`); keempat, ambil 3 baris teratas saja (`LIMIT 3`).',
        'Gabungkan semuanya menjadi satu kalimat lengkap: `SELECT nama, skor FROM nilai WHERE mapel = \'Matematika\' ORDER BY skor DESC LIMIT 3;`. Kebiasaan penting sejak hari pertama belajar SQL: hindari selalu menulis `SELECT *` (ambil semua kolom) di aplikasi nyata—sebutkan kolom yang benar-benar dibutuhkan saja supaya jaringan lebih hemat dan kode jauh lebih mudah dibaca.',
      ],
      citation: {
        quote:
          'Pernyataan SQL SELECT mengambil kolom pilihan dari tabel, menyaring baris melalui predikat WHERE, mengurutkan keluaran dengan ORDER BY, dan membatasi jumlah baris memakai LIMIT.',
        source: 'PostgreSQL Official Documentation — Tutorial: Querying a Table',
        url: 'https://www.postgresql.org/docs/current/tutorial.html',
      },
    },
    {
      introParagraph:
        'Karena data di basis data relasional sengaja dipecah ke beberapa tabel (`siswa`, `peminjaman`, `buku`), suatu saat kita pasti perlu menggabungkannya kembali dalam satu laporan (misalnya menampilkan Nama Siswa bersandingan dengan Judul Buku yang dipinjam). Operasi penyambung antar tabel inilah yang disebut `JOIN`.',
      deepeningParagraphs: [
        'Dua jenis JOIN yang paling wajib dibedakan dari nol adalah `INNER JOIN` dan `LEFT JOIN`. Bayangkan tabel kiri `siswa` berisi 100 siswa, dan tabel kanan `peminjaman` mencatat 40 siswa yang pernah meminjam buku. Jika kamu menulis `SELECT s.nama, p.judul_buku FROM siswa s INNER JOIN peminjaman p ON s.siswa_id = p.siswa_id;`, hasilnya HANYA menampilkan 40 siswa yang punya pasangan data di kedua tabel—60 siswa yang belum pernah meminjam otomatis hilang!',
        'Sebaliknya, jika kepala sekolah meminta daftar SELURUH 100 siswa beserta buku yang dipinjam (atau kosong/`NULL` bagi yang belum meminjam), kamu wajib memakai `LEFT JOIN`: seluruh baris dari tabel kiri (`siswa`) dipertahankan utuh, lalu kolom kanan diisi data pinjaman jika ada atau `NULL` jika belum ada. Salah memilih `INNER` vs `LEFT JOIN` adalah sumber bug laporan angka hilang paling sering di proyek nyata—jadi selalu tanyakan dulu: "Baris yang belum punya pasangan mau dibuang atau tetap ditampilkan?"',
      ],
      citation: {
        quote:
          'INNER JOIN hanya mengembalikan baris yang memiliki kecocokan di kedua tabel, sedangkan LEFT JOIN mempertahankan seluruh baris tabel kiri dan mengisi NULL bila tidak ditemukan pasangan di tabel kanan.',
        source: 'PostgreSQL Official Documentation — Joins Between Tables',
        url: 'https://www.postgresql.org/docs/current/tutorial.html',
      },
    },
    {
      introParagraph:
        'Saat tabelmu baru berisi 50 baris, query SQL apa pun terasa instan. Namun ketika aplikasimu tumbuh hingga 2 juta baris transaksi, query sederhana `WHERE email = \'andi@mail.com\'` bisa mendadak melambat berdetik-detik karena basis data terpaksa membaca seluruh 2 juta baris dari awal sampai akhir (Sequential Scan). Cara membuat pencarian kembali ngebut adalah Indeks.',
      deepeningParagraphs: [
        'Analogi terbaik Indeks Basis Data adalah daftar indeks alfabetis di halaman belakang buku tebal 1.000 halaman. Tanpa indeks, untuk mencari topik "Fotosintesis", kamu harus membalik halaman 1 sampai 1.000 satu per satu (`O(n)`). Dengan indeks (umumnya memakai struktur pohon seimbang bernama B-Tree di PostgreSQL/SQLite), mesin database langsung melompat menuju lokasi baris target dalam beberapa lompatan saja (`O(log n)`): 2 juta baris cukup ditempuh sekitar 21 langkah!',
        'Namun seperti semua keputusan teknik, indeks punya harga (trade-off): setiap indeks memakan ruang penyimpanan ekstra dan sedikit memperlambat operasi tulis (`INSERT`, `UPDATE`, `DELETE`) karena database harus ikut merapikan "daftar isi" tiap kali data berubah. Jadi aturan praktisnya: pasang indeks pada kolom yang sering dipakai di `WHERE`, `JOIN`, atau `ORDER BY` (Primary Key biasanya sudah otomatis terindeks), dan jangan asal mengindeks semua kolom.',
      ],
      citation: {
        quote:
          'Indeks B-Tree memungkinkan mesin basis data menemukan baris sasaran tanpa pemindaian tabel penuh (Sequential Scan), meningkatkan kecepatan pencarian dari O(n) menjadi O(log n) dengan trade-off biaya penulisan.',
        source: 'PostgreSQL Official Documentation — Chapter 11 Indexes',
        url: 'https://www.postgresql.org/docs/current/tutorial.html',
      },
    },
  ],
  'if-keamanan-digital': [
    {
      introParagraph:
        'Banyak orang mengira "enkripsi" dan "hashing" itu istilah kembar yang artinya sama-sama "mengacak data". Padahal di dunia keamanan siber, keduanya punya fungsi yang bertolak belakang—dan salah memilih salah satunya bisa menyebabkan kebocoran jutaan password pengguna.',
      deepeningParagraphs: [
        'Enkripsi itu DUA ARAH (bisa dikunci dan bisa dibuka kembali memakai kunci rahasia)—cocok untuk mengirim pesan chat atau menyimpan file dokumen yang memang perlu dibaca ulang oleh penerima yang sah. Sebaliknya, Hashing itu SATU ARAH (seperti blender buah: mudah mengubah apel jadi jus, mustahil mengubah jus kembali jadi apel utuh). Password akun TIDAK BOLEH disimpan dalam teks biasa maupun enkripsi dua arah; saat kamu login, sistem cukup mem-hash password yang baru kamu ketik lalu mencocokkan hasil hash-nya dengan hash tersimpan di server.',
        'Menurut OWASP Password Storage Cheat Sheet, hash cepat seperti MD5/SHA-1 sudah tidak aman lagi untuk password karena GPU modern dapat menebak miliaran kombinasi per detik. Standar aman saat ini adalah fungsi hash yang sengaja dibuat lambat dan memakan memori (seperti Argon2id, scrypt, atau PBKDF2) ditambah "Salt" (string acak unik per pengguna) agar dua orang yang kebetulan memakai password sama menghasilkan kode hash yang sama sekali berbeda. Tanda bahaya besar bagi kamu sebagai pengguna: jika ada situs yang mengirim balik password aslimu lewat email saat klik "Lupa Password", artinya situs itu tidak mem-hash passwordmu dengan benar!',
      ],
      citation: {
        quote:
          'Password pengguna tidak boleh disimpan dalam teks polos atau enkripsi dua arah; OWASP merekomendasikan algoritma hashing satu arah yang lambat dengan salt unik seperti Argon2id, scrypt, atau PBKDF2.',
        source: 'OWASP — Password Storage Cheat Sheet',
        url: 'https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html',
      },
    },
    {
      introParagraph:
        'Selama bertahun-tahun kita diajari membuat password rumit pendek seperti `Budi@2008!` lalu disuruh menggantinya tiap 3 bulan. Anehnya, aturan lama itu justru membuat orang memakai pola mudah ditebak (nama + angka + tanda seru) atau menempelkannya di sticky note. Panduan keamanan modern dari lembaga standar Amerika (NIST SP 800-63B-4) telah merevisi total cara kita membuat kata sandi.',
      deepeningParagraphs: [
        'Berdasarkan NIST SP 800-63B-4, faktor paling menentukan kekuatan password adalah PANJANGNYA dan keunikannya, bukan sekadar menyelipkan simbol `@` pada kata pendek. Bandingkan `Budi@2008` (9 karakter, pola kamus yang ditebak mesin dalam hitungan menit) dengan passphrase 4 kata acak tidak berhubungan: `kucing-sepeda-hujan-kompas` (26 karakter). Passphrase tersebut jauh lebih mudah kamu ketik dan ingat, tetapi secara matematis butuh waktu melampaui usia alam semesta untuk ditebak secara acak!',
        'Aturan emas kedua: JANGAN PERNAH memakai satu password yang sama untuk dua layanan berbeda—bila satu situs kecil bocor, peretas otomatis mencoba kombinasi email + password tersebut di email utama, media sosial, dan rekening bankmu (serangan Credential Stuffing). Pakai Password Manager untuk menyimpan password unik tiap akun, lalu aktifkan lapis pertahanan kedua (2FA/MFA berbasis Authenticator App atau Passkey) terutama di akun email utama yang menjadi kunci induk seluruh akunmu.',
      ],
      citation: {
        quote:
          'NIST SP 800-63B-4 menekankan penggunaan kata sandi/passphrase yang panjang, pengecekan terhadap daftar kata sandi bocor, serta autentikasi multi-faktor (MFA) dibanding aturan simbol rumit yang mudah ditebak.',
        source: 'NIST Special Publication 800-63B-4 — Digital Identity Guidelines',
        url: 'https://csrc.nist.gov/pubs/sp/800/63/b/4/final',
      },
    },
    {
      introParagraph:
        'Sistem enkripsi secanggih apa pun tetap bisa runtuh dalam 10 detik jika manusianya sendiri yang tertipu dan menyerahkan kunci rumah. Teknik manipulasi psikologis untuk menipu korban agar mengklik tautan palsu, mengunduh file berbahaya (`.apk` berkedok undangan/resi paket), atau membacakan kode OTP inilah yang disebut Rekayasa Sosial dan Phishing.',
      deepeningParagraphs: [
        'Pelaku phishing hampir selalu memicu emosi panik atau serakah ("Akun Anda akan diblokir dalam 2 jam!", "Selamat, Anda menang hadiah!"). Cara jitu melatih mata agar kebal phishing adalah teknik "Baca Domain dari Kanan ke Kiri". Lihat contoh tautan jebakan ini: `https://accounts.google.com.verifikasi-hadiah.xyz/login`. Pemula hanya melihat `https://accounts.google.com` di depan lalu percaya. Padahal, temukan tanda garis miring `/` pertama setelah `https://`, lalu baca dua kata tepat di sebelah kirinya: `verifikasi-hadiah.xyz`! Pemilik situs itu adalah `verifikasi-hadiah.xyz`, sedangkan `accounts.google.com` di depan cuma subdomain palsu.',
        'Tambahkan dua kebiasaan anti-bobol: pertama, jangan pernah memasang file `.apk` yang dikirim lewat pesan chat tak dikenal; kedua, ingat bahwa tidak ada petugas bank, kurir, atau layanan resmi mana pun yang sah meminta kode OTP, PIN, atau password-mu. Jika ragu menerima pesan mendesak, tutup pesannya lalu buka aplikasi resminya secara manual untuk mengecek status akunmu.',
      ],
      citation: {
        quote:
          'Serangan phishing mengandalkan manipulasi urgensi dan penyamaran domain untuk mencuri kredensial atau OTP; autentikasi tahan-phishing (seperti Passkey/WebAuthn) dan verifikasi domain mencegah kebocoran akun.',
        source: 'NIST SP 800-63B-4 — Phishing-Resistant Authentication Guidelines',
        url: 'https://csrc.nist.gov/pubs/sp/800/63/b/4/final',
      },
    },
    {
      introParagraph:
        'Setiap pencarian, tanda suka, izin lokasi, hingga unggahan cerita yang kamu buat meninggalkan catatan permanen bernama Jejak Digital. Banyak pelajar merasa "aku bukan orang terkenal, buat apa peduli privasi?", padahal data kebiasaan harianmu dikumpulkan oleh pelacak (cookie pihak ketiga & data broker) untuk memprofilkan minat, kelemahan impulsif, hingga bisa memengaruhi proses seleksi beasiswa atau rekrutmen kerja bertahun-tahun kemudian.',
      deepeningParagraphs: [
        'Memahami cookie dari nol itu sederhana: First-Party Cookie dibuat oleh situs yang sedang kamu buka agar kamu tetap login dan isi keranjang belanjamu tidak hilang—ini berguna. Yang perlu dibatasi adalah Third-Party Tracking Cookie yang menempel di puluhan situs berbeda untuk mengikuti gerak-gerikmu lintas web demi iklan tertarget. Browser modern kini menyediakan pengaturan bawaan untuk memblokir pelacak pihak ketiga ini.',
        'Lakukan "Audit Privasi 5 Menit" sekali tiap semester: (1) buka pengaturan akun Google/media sosial dan cabut akses aplikasi pihak ketiga yang sudah tidak dipakai, (2) ubah izin Lokasi, Kamera, dan Mikrofon aplikasi di HP menjadi "Hanya saat aplikasi digunakan", dan (3) terapkan prinsip "Uji Halaman Depan" sebelum mengunggah sesuatu—tanyakan apakah kamu tetap nyaman jika unggahan itu dibaca dosen, HRD, atau dirimu 5 tahun mendatang.',
      ],
      citation: {
        quote:
          'Pengelolaan cookie pihak ketiga, pembatasan izin aplikasi berdasarkan prinsip hak minimal, serta peninjauan akses aplikasi terhubung secara efektif menekan paparan jejak digital pengguna.',
        source: 'MDN Web Docs — Using HTTP Cookies & Web Privacy Controls',
        url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview',
      },
    },
  ],
  'if-dasar-ai-ml': [
    {
      introParagraph:
        'Pada pemrograman tradisional, manusia menulis aturan eksplisit langkah demi langkah ("Jika suhu > 38°C, tampilkan Demam"). Masalahnya, bagaimana cara menulis aturan manual untuk mengenali wajah kucing di foto yang sudut, warna, dan pencahayaannya selalu berubah-ubah? Di sinilah Machine Learning (ML) lahir: alih-alih memberi aturan kaku, kita memberi komputer ribuan contoh data beserta jawabannya agar komputer menemukan pola matematisnya sendiri.',
      deepeningParagraphs: [
        'Dalam Google Machine Learning Crash Course, ada dua jalur belajar paling mendasar: Supervised Learning (belajar dengan "kunci jawaban", misal ribuan foto berlabel "kucing" dan "anjing" untuk klasifikasi, atau data luas rumah & harga untuk regresi) dan Unsupervised Learning (tanpa label, komputer mengelompokkan pola serupa sendiri, seperti mengelompokkan pendengar musik dengan selera mirip).',
        'Satu konsep terpenting yang wajib dipahami dari nol agar kamu mengerti batas AI adalah Overfitting. Bayangkan seorang siswa menghafal persis kunci jawaban 50 soal tryout tanpa paham konsepnya—di tryout nilainya 100%, tapi di ujian asli dengan angka diganti nilainya anjlok jadi 50%. Model ML mengalami hal persis sama jika ia terlalu menghafal detail kebetulan pada data latih (misalnya latar rumput foto apel) sehingga gagal mengenali foto apel baru di atas meja. Itulah sebabnya insinyur ML selalu memisahkan data menjadi Training Set (untuk latihan) dan Test Set (soal ujian baru yang belum pernah dilihat model).',
      ],
      citation: {
        quote:
          'Machine Learning melatih model untuk menggeneralisasi pola dari data; overfitting terjadi ketika model terlalu menghafal noise data latih sehingga performanya merosot pada data baru.',
        source: 'Google Developers — Machine Learning Crash Course (Generalization & Overfitting)',
        url: 'https://developers.google.com/machine-learning/crash-course',
      },
    },
    {
      introParagraph:
        'Pernah penasaran bagaimana AI bahasa modern bisa memahami kalimat panjang Bahasa Indonesia dan langsung menulis esai atau kode program? Di balik layar, AI tidak "membaca huruf" seperti manusia. Ia memecah teks menjadi potongan kecil bernama Token (kata atau suku kata), mengubah setiap token menjadi deretan angka (vektor), lalu memprosesnya melalui jutaan hingga miliaran bobot matematis bernama Neural Network.',
      deepeningParagraphs: [
        'Lompatan besar yang melahirkan era AI modern terjadi pada tahun 2017 lewat makalah peneliti Google berjudul "Attention Is All You Need" yang memperkenalkan arsitektur Transformer. Sebelumnya, model bahasa membaca kata satu per satu dari kiri ke kanan sehingga sering lupa awal paragraf pada teks panjang. Transformer memakai mekanisme Self-Attention: setiap kata langsung "saling menoleh" dan menghitung bobot keterkaitan dengan seluruh kata lain dalam kalimat secara serentak!',
        'Lihat contoh konkret cara kerja Self-Attention pada dua kalimat ini: (1) "Aku menabung di **bank** dekat sekolah" vs (2) "Mereka duduk santai di **bank** sungai." Pada kalimat pertama, kata `bank` memberi bobot perhatian kuat pada kata `menabung`, sehingga maknanya langsung dipahami sebagai lembaga keuangan. Pada kalimat kedua, `bank` terhubung kuat dengan `sungai`, sehingga maknanya dipahami sebagai tepian sungai. Mekanisme konteks paralel inilah rahasia kefasihan AI generasi terbaru.',
      ],
      citation: {
        quote:
          'Arsitektur Transformer mengandalkan mekanisme Self-Attention untuk menghitung hubungan kontekstual antar setiap token secara paralel, memungkinkan pemahaman bahasa jarak jauh jauh lebih efektif.',
        source: 'Vaswani et al. (Google Research, 2017) & Google ML Crash Course — Transformers',
        url: 'https://developers.google.com/machine-learning/crash-course',
      },
    },
    {
      introParagraph:
        'Salah satu kesalahpahaman paling berbahaya tentang Large Language Model (LLM) seperti Gemini atau ChatGPT adalah mengiranya seperti database ensiklopedia yang selalu mengeluarkan fakta tersimpan. Padahal, inti kerja LLM dari nol sebenarnya jauh lebih sederhana namun mengejutkan: ia adalah mesin prediksi probabilitas super canggih yang menebak "token apa yang paling masuk akal muncul berikutnya" berdasarkan miliaran teks yang pernah dipelajarinya.',
      deepeningParagraphs: [
        'Pemahaman mekanisme prediksi ini langsung menjelaskan fenomena paling terkenal pada AI: Halusinasi. Jika kamu meminta LLM menyebutkan 3 judul jurnal beserta nomor halaman tentang topik yang sangat spesifik dan langka, LLM tidak punya tombol "cek kebenaran absolut"—ia akan merangkai nama penulis, judul yang terdengar sangat akademis, dan tahun terbit yang secara pola bahasa tampak 100% meyakinkan, padahal buku atau angka itu fiktif!',
        'Dua parameter lain yang juga perlu kamu kenal adalah Context Window (batas total teks yang bisa "diingat" AI dalam satu percakapan—ibarat memori kerjanya) dan Temperature (pengatur seberapa kreatif vs konservatif pilihan katanya). Aturan emas memakai LLM untuk studi: perlakukan AI sebagai mitra brainstorming dan tutor konsep yang luar biasa cepat, tetapi WAJIB verifikasi setiap angka, kutipan hukum/medis, dan daftar pustaka ke sumber primernya langsung.',
      ],
      citation: {
        quote:
          'Large Language Model menghasilkan keluaran dengan memprediksi token berikutnya secara probabilistik, sehingga dapat menghasilkan halusinasi—pernyataan keliru yang tampak meyakinkan secara bahasa.',
        source: 'Google Developers — Machine Learning Crash Course (LLMs & Limitations)',
        url: 'https://developers.google.com/machine-learning/crash-course',
      },
    },
    {
      introParagraph:
        'Kualitas jawaban AI sangat mencerminkan kualitas instruksi (prompt) yang kamu berikan—prinsip klasik komputer: "garbage in, garbage out". Jika kamu mengetik prompt kabur seperti "jelasin fotosintesis", kamu hanya mendapat rangkuman generik seperti buku paket lama. Dengan struktur prompting yang tepat, kamu bisa mengubah AI menjadi tutor pribadi yang sabar membimbingmu dari nol sampai paham.',
      deepeningParagraphs: [
        'Gunakan formula 4 unsur setiap kali menyusun prompt belajar: (1) Peran & Level Pembaca ("Berperan sebagai tutor Biologi untuk siswa SMA pemula"), (2) Tugas & Ruang Lingkup Jelas ("Jelaskan tahap reaksi terang dan reaksi gelap fotosintesis dari nol memakai analogi dapur"), (3) Format Keluaran ("Sajikan dalam 3 paragraf singkat lalu tabel perbandingan input-output"), dan (4) Interaksi Aktif ("Jangan langsung beri jawabannya—uji aku dengan 2 soal singkat di akhir dan koreksi jawabanku").',
        'Untuk soal hitungan atau logika rumit, tambahkan teknik Chain-of-Thought ("Uraikan langkah demi langkah sebelum menarik kesimpulan akhir") dan Few-Shot (sertakan 1 contoh format jawaban yang kamu inginkan). Terakhir, pegang teguh etika belajar: menggunakan AI untuk menyalin tugas bulat-bulat hanya memindahkan kecerdasan ke mesin sementara otakmu tetap kosong—gunakan AI untuk membedah bagian yang belum kamu mengerti, menguji argumenmu, dan memeriksa tulisanmu sendiri.',
      ],
      citation: {
        quote:
          'Prompt yang spesifik memuat konteks, peran, contoh keluaran (few-shot), dan permintaan penalaran bertahap (chain-of-thought) secara nyata meningkatkan ketepatan dan kegunaan keluaran LLM.',
        source: 'Google Developers — Machine Learning Crash Course & Prompting Best Practices',
        url: 'https://developers.google.com/machine-learning/crash-course',
      },
    },
  ],
};
