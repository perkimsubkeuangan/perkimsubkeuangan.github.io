// ========================================================
// FILE 6/6: panduan.js  (Pusat Panduan Interaktif ERP SPJ — Akses Semua Pengguna)
// Dapat diakses baik dari Layar Login (sebelum masuk) maupun dari dalam aplikasi (Header & Sidebar).
// Tidak memerlukan perubahan backend.
// ========================================================
const PANDUAN = (function () {
    'use strict';

    const STORAGE_KEY = 'erp_panduan_checks_v1';

    const ROLES = [
        { id: 'ALL',            label: 'Semua Role',     cls: 'bg-slate-800 text-white' },
        { id: 'PPTK',           label: 'PPTK',           cls: 'bg-blue-600 text-white' },
        { id: 'STAFF_PPK',      label: 'STAFF_PPK',      cls: 'bg-purple-600 text-white' },
        { id: 'VERIFIKATOR',    label: 'VERIFIKATOR',    cls: 'bg-emerald-600 text-white' },
        { id: 'BENDAHARA',      label: 'BENDAHARA',      cls: 'bg-cyan-700 text-white' },
        { id: 'STAFF_KEUANGAN', label: 'STAFF_KEUANGAN', cls: 'bg-sky-600 text-white' },
        { id: 'PIMPINAN',       label: 'PIMPINAN',       cls: 'bg-indigo-600 text-white' },
        { id: 'SUPER_ADMIN',    label: 'SUPER_ADMIN',    cls: 'bg-amber-600 text-white' }
    ];

    const ROLE_BADGE_MAP = {
        PPTK:           'bg-blue-50 text-blue-700 border-blue-200',
        STAFF_PPK:      'bg-purple-50 text-purple-700 border-purple-200',
        VERIFIKATOR:    'bg-emerald-50 text-emerald-700 border-emerald-200',
        BENDAHARA:      'bg-cyan-50 text-cyan-800 border-cyan-200',
        STAFF_KEUANGAN: 'bg-sky-50 text-sky-700 border-sky-200',
        PIMPINAN:       'bg-indigo-50 text-indigo-700 border-indigo-200',
        SUPER_ADMIN:    'bg-amber-50 text-amber-800 border-amber-200'
    };

    const MODULES = [
        {
            id: 'akses',
            judul: 'Login, Tahun Anggaran & Akun Saya',
            singkat: 'Login & Akun',
            ikon: 'fa-solid fa-right-to-bracket',
            warna: 'text-emerald-600 bg-emerald-50 border-emerald-200',
            roles: ['PPTK', 'STAFF_PPK', 'VERIFIKATOR', 'BENDAHARA', 'STAFF_KEUANGAN', 'PIMPINAN', 'SUPER_ADMIN'],
            ringkas: 'Cara masuk sesuai Tahun Anggaran, reset kata sandi mandiri lewat kode OTP email, serta memperbarui profil dan password akun sendiri.',
            shortcut: { label: 'Buka Akun Saya', roles: ['PPTK', 'STAFF_PPK', 'VERIFIKATOR', 'BENDAHARA', 'STAFF_KEUANGAN', 'PIMPINAN', 'SUPER_ADMIN'], fn: () => { if (typeof bukaModalAkunSaya === 'function') bukaModalAkunSaya('profil'); } },
            bagian: [
                {
                    judul: 'Masuk ke Sistem (Login)',
                    langkah: [
                        { judul: 'Pilih Tahun Anggaran terlebih dahulu', detail: 'Pada layar login, pilih Tahun Anggaran (mis. TA 2026 atau TA 2027) sebelum mengetik password. Setiap tahun anggaran terhubung ke database & folder Google Drive yang terpisah.' },
                        { judul: 'Masukkan Username / NIP dan Kata Sandi', detail: 'Ketik Username (huruf kecil) dan Kata Sandi, lalu klik tombol Masuk Ke Sistem. Salah password 5 kali berturut-turut akan mengunci login selama 15 menit demi keamanan.' },
                        { judul: 'Perhatikan Banner Tahun Arsip / Uji Coba', detail: 'Jika masuk ke tahun anggaran lama (arsip) atau tahun depan (uji coba), sistem menampilkan banner penanda di atas halaman agar tidak salah input transaksi.' },
                        { judul: 'Gunakan tombol Refresh (pojok kanan atas)', detail: 'Klik ikon putar di header kapan saja untuk menarik data paling segar langsung dari server dan membersihkan cache sementara.' }
                    ]
                },
                {
                    judul: 'Lupa Kata Sandi (Reset Mandiri via OTP Email)',
                    langkah: [
                        { judul: 'Klik "Lupa kata sandi?" di layar login', detail: 'Masukkan Username / NIP Anda lalu klik Kirim Kode OTP.' },
                        { judul: 'Cek Email & masukkan 6 digit kode OTP', detail: 'Kode OTP dikirim ke email utama yang terdaftar di profil akun (cek folder Spam bila belum masuk; berlaku 10 menit).' },
                        { judul: 'Buat Password Baru (minimal 8 karakter)', detail: 'Ketik password baru beserta konfirmasinya, lalu klik Simpan Password Baru. Seluruh sesi login lama otomatis dicabut.' }
                    ]
                },
                {
                    judul: 'Perbarui Profil & Ganti Password Mandiri',
                    langkah: [
                        { judul: 'Buka menu Profil di pojok kanan atas', detail: 'Klik ikon pengguna → pilih Profil & Akun Saya atau Ganti Password.' },
                        { judul: 'Lengkapi Unit Kerja, Email & No. WA', detail: 'Data ini otomatis terisi saat membuat pengajuan SPJ baru. Email bisa diisi lebih dari 1 alamat dipisahkan tanda koma (maksimal 5 email).' },
                        { judul: 'Ganti Password secara berkala', detail: 'Pada tab Ganti Password, masukkan password saat ini dan password baru (min. 8 karakter). Sesi di perangkat lain akan otomatis keluar.' }
                    ]
                }
            ],
            tips: [
                'Akun SUPER_ADMIN tidak memakai fitur reset OTP email demi keamanan; perubahan password admin dilakukan melalui pengelolaan akun internal.',
                'Perubahan Nama Lengkap, Username, NIP, atau Role hanya dapat dilakukan oleh SUPER_ADMIN.'
            ]
        },
        {
            id: 'dashboard',
            judul: 'Dashboard Utama & Monitoring Anggaran',
            singkat: 'Dashboard',
            ikon: 'fa-solid fa-gauge-high',
            warna: 'text-emerald-700 bg-emerald-50 border-emerald-200',
            roles: ['PPTK', 'VERIFIKATOR', 'BENDAHARA', 'PIMPINAN', 'SUPER_ADMIN'],
            ringkas: 'Memantau sisa pagu tahunan, grafik realisasi per triwulan, antrean berkas prioritas SLA, serta pencarian dan ekspor daftar SPJ.',
            shortcut: { label: 'Buka Dashboard Semua', roles: ['PPTK', 'VERIFIKATOR', 'BENDAHARA', 'PIMPINAN', 'SUPER_ADMIN'], fn: () => { if (typeof setJenisTampilan === 'function') setJenisTampilan('ALL'); } },
            bagian: [
                {
                    judul: 'Membaca Ringkasan & Grafik Realisasi',
                    langkah: [
                        { judul: 'Pantau 4 Kartu KPI Utama', detail: 'Lihat Sisa Pagu Tahunan (beserta persentase serapan), Total Cair (GU selesai PB + LS disetujui), Berkas Pencairan GU, dan Berkas Pencairan LS. Klik kartu GU atau LS untuk langsung membuka tabelnya.' },
                        { judul: 'Cek Grafik & Rincian Triwulan', detail: 'Grafik menampilkan perbandingan Pagu, Cair, dan Proses per Triwulan (bagi PPTK, grafik menampilkan jumlah berkas GU vs LS per status). Klik tombol Rincian Triwulan untuk membuka detail TW I–IV.' },
                        { judul: 'Gunakan kotak "Perlu Tindakan Segera"', detail: 'Klik angka Verifikasi, Perlu Revisi, atau Siap PB (GU) untuk langsung menyaring tabel ke antrean tersebut, atau klik salah satu dari 5 Berkas Prioritas Terlama untuk langsung membuka detailnya.' },
                        { judul: 'Cari, Filter & Export ke Excel', detail: 'Gunakan kotak pencarian, filter Status, filter Milik Saya / Semua PPTK (khusus PPTK), Urutan, tombol Reset, dan tombol Export untuk mengunduh data tabel saat ini ke file Excel (.xlsx).' }
                    ]
                }
            ],
            tips: [
                'Penentuan Triwulan pada GU dibaca otomatis dari bulan pada Nomor NPD (contoh: .../P2/4/2026 masuk Triwulan II), sedangkan LS dibaca dari tanggal pengajuan.',
                'Pengajuan berstatus DITOLAK otomatis dikeluarkan dari perhitungan realisasi pagu.'
            ]
        },
        {
            id: 'spj_gu',
            judul: 'Pengajuan & Revisi SPJ GU (Ganti Uang)',
            singkat: 'SPJ GU',
            ikon: 'fa-solid fa-file-invoice-dollar',
            warna: 'text-indigo-700 bg-indigo-50 border-indigo-200',
            roles: ['PPTK', 'SUPER_ADMIN'],
            ringkas: 'Alur lengkap PPTK mengajukan SPJ Ganti Uang berbasis Nomor NPD, mengunggah berkas (≤ 10 MB maupun > 10 MB), hingga perbaikan revisi.',
            shortcut: { label: 'Buka Data SPJ GU', roles: ['PPTK', 'SUPER_ADMIN'], fn: () => { if (typeof setJenisTampilan === 'function') setJenisTampilan('GU'); } },
            bagian: [
                {
                    judul: 'Mengajukan SPJ GU Baru',
                    langkah: [
                        { judul: 'Klik "Buat SPJ Baru" atau menu Data SPJ GU → Buat SPJ GU', detail: 'Pastikan pilihan Jenis Surat adalah Ganti Uang (GU).' },
                        { judul: 'Lengkapi Formulir Pengajuan', detail: 'Isi Tanggal Pengajuan, Nomor NPD, Unit Kerja, Program, Kegiatan, Sub Kegiatan, Uraian, Nominal Bruto, serta periksa Email dan No. WhatsApp.' },
                        { judul: 'Klik "Lanjut ke Form Upload"', detail: 'Sistem menyimpan data pengajuan dan langsung menampilkan 2 slot lampiran: Slot 1 (Dok. Keuangan) dan Slot 2 (Dok. SPJ).' },
                        { judul: 'Unggah Berkas (Pilih sesuai ukuran file)', detail: 'File ≤ 10 MB: klik Upload Langsung (format PDF, JPG, PNG, DOC/DOCX, XLS/XLSX; maks. 10 file/slot). File > 10 MB: klik Via Google Form — berkas otomatis diberi awalan ID SPJ dan masuk ke folder GU/.../[No. NPD]/ di Google Drive.' }
                    ]
                },
                {
                    judul: 'Edit Data & Perbaikan Saat Status REVISI',
                    langkah: [
                        { judul: 'Edit sebelum diverifikasi (status BELUM_DIPROSES)', detail: 'Jika ingin mengganti file sebelum diperiksa Verifikator, hapus dulu file lama lewat ikon tempat sampah (🗑) lalu unggah file baru. Untuk ubah teks/NPD/nominal, klik EDIT DATA TEKS.' },
                        { judul: 'Saat dikembalikan (status REVISI)', detail: 'Klik tombol Detail pada baris SPJ, baca daftar catatan perbaikan dari Verifikator di panel kanan bawah.' },
                        { judul: 'Unggah File Revisi di Panel Kiri (Auto-Swap)', detail: 'Klik Revisi Langsung (≤ 10 MB) atau Revisi via Google Form (> 10 MB) pada slot yang diperbaiki. File lama tidak perlu dihapus — sistem otomatis memindahkannya ke folder Revisi/ dan mencatatnya di bagian 3 (Riwayat Versi Lama), sementara file baru langsung menjadi berkas final.' },
                        { judul: 'Cek perubahan status ke SUDAH_REVISI', detail: 'Setelah file revisi masuk, status otomatis berubah menjadi SUDAH_REVISI agar Verifikator memeriksa ulang.' }
                    ]
                }
            ],
            tips: [
                'Jika mengunggah file > 10 MB lewat Google Form saat REVISI dan terdapat lebih dari 1 file dalam slot yang sama, pilih semua file tersebut sekaligus dalam 1 kali kirim Form agar file pertama tidak ikut tergeser ke folder Revisi.',
                'Bila berkas sudah terlanjur diunggah manual ke folder Google Drive (wajib diawali ID SPJ), buka Detail SPJ lalu klik tombol Cek File Drive agar tautannya langsung terpasang.'
            ]
        },
        {
            id: 'bap_ls',
            judul: 'Modul BAP LS & Cetak PDF A4',
            singkat: 'Modul BAP LS',
            ikon: 'fa-solid fa-print',
            warna: 'text-blue-700 bg-blue-50 border-blue-200',
            roles: ['STAFF_PPK', 'PPTK', 'VERIFIKATOR', 'BENDAHARA', 'PIMPINAN', 'SUPER_ADMIN'],
            ringkas: 'Pembuatan, pengeditan, perhitungan pajak/retensi otomatis, dan ekspor PDF A4 (2 halaman) Berita Acara Pembayaran LS.',
            shortcut: { label: 'Buka Modul BAP LS', roles: ['STAFF_PPK', 'PPTK', 'VERIFIKATOR', 'BENDAHARA', 'PIMPINAN', 'SUPER_ADMIN'], fn: () => { if (typeof setJenisTampilan === 'function') setJenisTampilan('BAP'); } },
            bagian: [
                {
                    judul: 'Membuat BAP LS Baru (Khusus STAFF_PPK & SUPER_ADMIN)',
                    langkah: [
                        { judul: 'Buka menu Modul BAP LS → klik "Buat BAP Baru"', detail: 'Pilih salah satu dari 5 Tahap Pembayaran: UM (Fisik), I (100) (Termin I pasca-UM), 100 (Fisik tanpa UM), UM JASA, atau 100 JASA.' },
                        { judul: 'Tarik Data Otomatis dari BAP UM (untuk I (100) & 100 JASA)', detail: 'Untuk termin pelunasan pasca-UM, pilih BAP UM pada kotak biru "Tarik Data dari BAP Uang Muka" (atau klik tombol Buat I (100) / Buat 100 JASA langsung di tabel Riwayat BAP). Sisa persentase dan data kontrak terisi otomatis.' },
                        { judul: 'Lengkapi Kontrak, Addendum, Kode Berkas & Pembayaran', detail: 'Isi PPTK, Program/Kegiatan/Sub Kegiatan, Uraian, No. & Tgl Kontrak, Nilai Kontrak Awal, Kode Berkas (untuk Rekap Pencairan LS), Persentase UM (bila tahap UM/UM JASA), Skema Retensi 5% atau Jaminan Pemeliharaan, BAST/BA Pemeriksaan, dan DAK.' },
                        { judul: 'Pilih Penyedia / CV & Cek Pratinjau Hitungan', detail: 'Pilih CV dari dropdown DB_PENYEDIA (otomatis mengisi Direktur, NPWP, Alamat, Bank, No. Rekening) atau pilih "+ Penyedia / CV baru". Pastikan Pratinjau Hitungan (Bruto, Potongan, Pembayaran BAP Ini, DPP, PPN 11%, PPh 4(2) 1,75% / PPh 23 2%, dan Bersih Transfer) sudah sesuai.' },
                        { judul: 'Klik "Simpan & Generate BAP"', detail: 'Server menghitung ulang seluruh nominal dan menerbitkan Nomor BAP resmi secara berurutan.' }
                    ]
                },
                {
                    judul: 'Preview, Cetak PDF A4 & Edit Data BAP',
                    langkah: [
                        { judul: 'Klik "Preview / Cetak" pada tabel Riwayat BAP', detail: 'Server membuat PDF A4 (2 halaman) langsung dari template Spreadsheet (proses ±5–15 detik).' },
                        { judul: 'Unduh atau Cetak Langsung', detail: 'Di jendela preview, cek ringkasan internal potongan pajak (tidak ikut tercetak pada PDF), lalu klik Download PDF atau Cetak Langsung.' },
                        { judul: 'Edit Data BAP bila perlu koreksi', detail: 'Klik Edit Data (Nomor BAP tetap, tahap terkunci). Bila BAP sudah diajukan SPJ LS-nya, koreksi uraian/program/kegiatan/sub kegiatan otomatis menyelaraskan baris SPJ LS dan folder Drive-nya, sementara No. Kontrak & nominal pembayaran dikunci.' }
                    ]
                }
            ],
            tips: [
                'Tombol Hapus BAP hanya tersedia untuk SUPER_ADMIN dan otomatis ditolak bila BAP sudah diajukan SPJ LS-nya atau masih memiliki BAP lanjutan pada kontrak yang sama.',
                'Untuk tahap UM dan UM JASA, persentase uang muka diisi manual sesuai kontrak (mis. 30 atau 50).'
            ]
        },
        {
            id: 'spj_ls',
            judul: 'Pengajuan SPJ LS (Tarik Data dari BAP)',
            singkat: 'SPJ LS',
            ikon: 'fa-solid fa-file-signature',
            warna: 'text-purple-700 bg-purple-50 border-purple-200',
            roles: ['PPTK', 'SUPER_ADMIN'],
            ringkas: 'Mengajukan SPJ Langsung (LS) yang terhubung 1-banding-1 dengan BAP LS yang sudah dibuat oleh STAFF_PPK.',
            shortcut: { label: 'Buka Data SPJ LS', roles: ['PPTK', 'SUPER_ADMIN'], fn: () => { if (typeof setJenisTampilan === 'function') setJenisTampilan('LS'); } },
            bagian: [
                {
                    judul: 'Langkah Pengajuan SPJ LS',
                    langkah: [
                        { judul: 'Pastikan BAP LS sudah dibuat oleh STAFF_PPK', detail: 'Setiap 1 BAP LS hanya dapat diajukan menjadi 1 pengajuan SPJ LS (tidak bisa ganda).' },
                        { judul: 'Mulai dari Modul BAP LS atau menu Data SPJ LS', detail: 'Cara cepat: buka Modul BAP LS → klik tombol ungu "Ajukan SPJ" pada baris BAP milik Anda. Cara alternatif: buka Data SPJ LS → klik Buat SPJ LS → pilih kontrak pada kotak ungu "Tarik Data dari Kontrak / BAP".' },
                        { judul: 'Periksa data otomatis & lengkapi kontak', detail: 'Nomor Kontrak, Penyedia/CV, Tahap, Program/Kegiatan/Sub Kegiatan, Uraian, dan Nominal (Pembayaran BAP Ini) terisi otomatis dan terkunci sesuai BAP. Pastikan Unit Kerja, Email, dan No. WA sudah benar.' },
                        { judul: 'Unggah Berkas Final SPJ LS', detail: 'Klik Lanjut ke Form Upload → unggah Slot 1 (Kwitansi) dan Slot 2 (Berkas LS) via Upload Langsung (≤ 10 MB) atau Google Form (> 10 MB). Berkas masuk ke folder LS/.../[No. Kontrak] - [Tahap]/.' },
                        { judul: 'Cetak Tanda Terima Antrean LS (bila diperlukan)', detail: 'Gunakan tombol cetak nomor antrean LS dari daftar/detail SPJ LS. SPJ LS dinyatakan selesai (Clear/Cair) begitu statusnya menjadi DISETUJUI.' }
                    ]
                }
            ],
            tips: [
                'Jika BAP milik Anda tidak muncul di dropdown "Tarik Data dari Kontrak / BAP", pastikan: (1) Nama PPTK di BAP sama persis dengan nama akun Anda, dan (2) BAP tersebut belum pernah diajukan SPJ LS sebelumnya.',
                'Untuk SPJ LS tidak ada tahap Pindahbuku GU; begitu Verifikator menyetujui (DISETUJUI), datanya langsung masuk ke Rekap Pencairan LS dan Arsip SPJ Clear.'
            ]
        },
        {
            id: 'verifikasi',
            judul: 'Verifikasi Pengajuan SPJ (GU & LS)',
            singkat: 'Verifikasi SPJ',
            ikon: 'fa-solid fa-clipboard-check',
            warna: 'text-emerald-700 bg-emerald-50 border-emerald-200',
            roles: ['VERIFIKATOR', 'BENDAHARA', 'SUPER_ADMIN'],
            ringkas: 'Memeriksa kelengkapan berkas SPJ baru maupun hasil revisi PPTK, lalu memberikan keputusan Setujui, Revisi, atau Tolak.',
            shortcut: { label: 'Buka Antrean Verifikasi', roles: ['VERIFIKATOR', 'BENDAHARA', 'SUPER_ADMIN'], fn: () => { if (typeof saringDariDashboard === 'function') saringDariDashboard('PERLU_VERIFIKASI'); else if (typeof setJenisTampilan === 'function') setJenisTampilan('ALL'); } },
            bagian: [
                {
                    judul: 'Langkah Pemeriksaan & Keputusan Verifikator',
                    langkah: [
                        { judul: 'Saring ke Antrean Verifikasi', detail: 'Pada Dashboard Semua / Data SPJ GU / Data SPJ LS, pilih filter status "Semua Antrean Verifikasi" (menampilkan berkas BELUM_DIPROSES dan SUDAH_REVISI).' },
                        { judul: 'Buka Detail & Periksa Lampiran Final', detail: 'Klik Verifikasi / Detail pada baris SPJ. Periksa kesesuaian uraian, nominal, riwayat log, dan buka seluruh dokumen di panel Lampiran Berkas Final.' },
                        { judul: 'Pilih Keputusan Verifikasi', detail: '• SETUJUI: SPJ GU masuk ke Antrean Pindahbuku; SPJ LS langsung selesai (Clear) dan masuk ke Rekap Pencairan LS + Arsip.\n• REVISI: Ketik daftar catatan perbaikan (tekan Enter untuk penomoran otomatis 1., 2., dst.) lalu klik Simpan. Email otomatis terkirim ke PPTK.\n• TOLAK: Isi alasan penolakan lalu klik Simpan (nominal tidak mengurangi pagu).' },
                        { judul: 'Gunakan Tombol Komunikasi & Koreksi Cepat', detail: 'Tersedia tombol EDIT TEKS (koreksi minor), Hubungi via WhatsApp, dan Kirim Notifikasi Email ke PPTK untuk mengirim ulang pemberitahuan.' }
                    ]
                }
            ],
            tips: [
                'Role BENDAHARA juga memiliki kewenangan penuh sebagai VERIFIKATOR untuk menyetujui, meminta revisi, maupun menolak SPJ.',
                'Saat memeriksa berkas berstatus SUDAH_REVISI, berkas terbaru selalu berada di Slot 1 & Slot 2 (Lampiran Berkas Final), sedangkan file lama sebelum diperbaiki tersimpan rapi di bagian 3 (Riwayat Versi Lama).'
            ]
        },
        {
            id: 'pindahbuku',
            judul: 'Modul Pindahbuku, BKU, Kwitansi & Pajak GU',
            singkat: 'Pindahbuku & BKU',
            ikon: 'fa-solid fa-money-bill-transfer',
            warna: 'text-cyan-800 bg-cyan-50 border-cyan-200',
            roles: ['BENDAHARA', 'VERIFIKATOR', 'PIMPINAN', 'SUPER_ADMIN'],
            ringkas: 'Pembuatan Surat Pemindahbukuan (GU & Non-SPJ), cetak HTML A4 + Lembar Verifikasi, gerbang finalisasi upload scan sah bank, serta otomatisasi BKU, Rekap Kwitansi, dan Rekap Pajak GU.',
            shortcut: { label: 'Buka Pindahbuku & BKU', roles: ['BENDAHARA', 'VERIFIKATOR', 'PIMPINAN', 'SUPER_ADMIN'], fn: () => { if (typeof setJenisTampilan === 'function') setJenisTampilan('PB'); } },
            bagian: [
                {
                    judul: '1. Pengaturan Pejabat & Master Penerima (Sekali di Awal)',
                    langkah: [
                        { judul: 'Cek Pejabat & Rekening Asal', detail: 'Klik tombol "Pejabat & Rek. Asal" untuk memastikan Nama/NIP PA, PPK, Bendahara Pengeluaran, No. Rekening Asal, Kode SKPD, dan Biaya Transfer Antarbank (default Rp 2.900 selain Bank Jatim) sudah benar.' },
                        { judul: 'Kelola Master Penerima', detail: 'Klik "Master Penerima" untuk menyimpan daftar rekening pegawai, TFL, atau rekanan. Penerima baru yang diketik di form Surat PB juga otomatis tersimpan ke master ini.' }
                    ]
                },
                {
                    judul: '2. Membuat Draft Surat PB (Jalur SPJ GU & Non-SPJ)',
                    langkah: [
                        { judul: 'Dari SPJ GU (DISETUJUI) atau Buat PB Non-SPJ', detail: 'Untuk GU: buka sub-tab Antrean Siap PB → klik Buat Surat PB (data NPD, Sub Kegiatan, dan target nominal otomatis terisi). Untuk Gaji/TPP/THR: klik tombol Buat PB Non-SPJ di kanan atas (centang opsi "numpang lewat BKU" agar saldo UP tidak berkurang).' },
                        { judul: 'Isi Rincian Multi-Penerima & Potongan', detail: 'Klik Tambah Baris Penerima. Pilih nama penerima (rekening, bank, NPWP/NIK, dan Potongan Bank otomatis terisi), isi Keterangan & Bruto, lalu pilih skema pajak cepat (Bebas, PPh 21, PPh 23, Mamin 10%+PPh, PPN+PPh22) atau ketik manual.' },
                        { judul: 'Cek Silang Nominal & Simpan Draft PB', detail: 'Pastikan Total Bruto cocok 100% dengan Nominal SPJ GU, lalu klik Simpan Draft PB. Draft tersimpan dengan status MENUNGGU BUKTI BANK (status SPJ GU belum berubah di tahap ini).' }
                    ]
                },
                {
                    judul: '3. Cetak A4 & Finalisasi Upload Bukti PB Sah',
                    langkah: [
                        { judul: 'Cetak Surat PB & Lembar Verifikasi (A4)', detail: 'Di sub-tab Daftar Surat PB, klik tombol PB untuk mencetak Surat Permohonan Pemindahbukuan Dana dan tombol Verif (khusus GU) untuk Lembar Verifikasi SPJ. Draft masih bisa diedit/dihapus selama belum diunggah bukti sahnya.' },
                        { judul: 'Upload Scan PB Bertanda Tangan & Stempel Bank Jatim', detail: 'Setelah surat dicetak, ditandatangani PA & Bendahara, dan distempel validasi bank, scan ke PDF/JPG/PNG (maks. 10 MB) → klik Upload Bukti → isi Tanggal Cair → klik Upload & Selesaikan PB.' },
                        { judul: '4 Otomatisasi Berjalan Sekaligus', detail: 'Begitu bukti sah terunggah: (1) SPJ GU otomatis menjadi SUDAH DIPINDAHBUKUKAN + email PPTK terkirim + masuk Arsip Clear, (2) tercatat di BKU, (3) nomor Kwitansi GU terbentuk otomatis, dan (4) baris berpajak masuk ke Rekap Pajak GU.' }
                    ]
                },
                {
                    judul: '4. Mengelola Sub-Tab BKU, Kwitansi & Pajak GU',
                    langkah: [
                        { judul: 'Buku Kas Umum (BKU)', detail: 'Klik Input UP / SP2D GU untuk mencatat pencairan UP/GU masuk agar Saldo Kas Akhir BKU akurat. Gunakan ikon pensil untuk melengkapi No. SPM dan klik Export BKU untuk mengunduh Excel.' },
                        { judul: 'Rekap Kwitansi GU', detail: 'Edit uraian kwitansi lewat ikon pensil atau klik Tambah Pecahan bila 1 PB perlu dipecah menjadi beberapa kwitansi, lalu Export KWT.' },
                        { judul: 'Rekap Pajak GU', detail: 'Klik tombol NTPN pada tiap baris pajak untuk melengkapi No. SPM, No. SP2D, Kode Akun, NTPN, ID Billing, dan status (SUDAH_SETOR / BUPOT / LAPOR), lalu Export Pajak.' }
                    ]
                }
            ],
            tips: [
                'Role VERIFIKATOR dan PIMPINAN dapat membuka seluruh sub-tab Modul Pindahbuku & BKU serta mencetak surat dalam mode lihat saja.',
                'Data Modul Pindahbuku dimuat secara Lazy Load (baru diambil saat menu PB dibuka pertama kali) agar login & kerja harian SPJ/BAP tetap cepat.'
            ]
        },
        {
            id: 'rekap_ls',
            judul: 'Rekap Pencairan LS (Monitoring SPM)',
            singkat: 'Rekap Pencairan LS',
            ikon: 'fa-solid fa-table-list',
            warna: 'text-teal-700 bg-teal-50 border-teal-200',
            roles: ['BENDAHARA', 'SUPER_ADMIN'],
            ringkas: 'Rekapitulasi 1 baris per kontrak untuk seluruh SPJ LS berstatus DISETUJUI, pelengkapan No. SPM UM & Termin, koreksi pajak opsional, dan ekspor Excel 19 kolom.',
            shortcut: { label: 'Buka Rekap Pencairan LS', roles: ['BENDAHARA', 'SUPER_ADMIN'], fn: () => { if (typeof setJenisTampilan === 'function') setJenisTampilan('REKAP_LS'); } },
            bagian: [
                {
                    judul: 'Melengkapi Data Pencairan & Ekspor Excel',
                    langkah: [
                        { judul: 'Buka menu Rekap Pencairan LS', detail: 'Seluruh kontrak yang SPJ LS-nya sudah DISETUJUI otomatis dirangkum menjadi 1 baris per kontrak (menggabungkan tahap UM dan Termin).' },
                        { judul: 'Klik "Input / Edit" pada kontrak terkait', detail: 'Isi Kode Berkas (bila belum diisi di BAP), No. SPM UM, No. SPM Termin, serta Catatan Bendahara.' },
                        { judul: 'Koreksi Pajak Opsional (bila ada perlakuan khusus)', detail: 'PPN & PPh terhitung otomatis dari BAP. Jika ada kondisi khusus (mis. bebas PPN), ketik angka koreksi secara manual atau klik "Reset Pajak ke Otomatis BAP" untuk mengembalikan.' },
                        { judul: 'Simpan & Export Excel (.xlsx)', detail: 'Gunakan filter "Belum Ada No. SPM" untuk memantau kontrak yang belum diproses, lalu klik Export Excel (.xlsx) untuk mengunduh rekap 19 kolom lengkap.' }
                    ]
                }
            ],
            tips: [
                'Kontrak baru muncul di Rekap Pencairan LS setelah SPJ LS-nya berstatus DISETUJUI (bukan saat masih berupa draft BAP).'
            ]
        },
        {
            id: 'arsip',
            judul: 'Arsip SPJ Clear & Pencatatan Ordner',
            singkat: 'Arsip SPJ Clear',
            ikon: 'fa-solid fa-box-archive',
            warna: 'text-sky-700 bg-sky-50 border-sky-200',
            roles: ['STAFF_KEUANGAN', 'VERIFIKATOR', 'BENDAHARA', 'PIMPINAN', 'SUPER_ADMIN'],
            ringkas: 'Pengunduhan berkas final yang sudah sah/selesai (GU Selesai PB & LS Disetujui) dan pencatatan nomor ordner/rak arsip fisik.',
            shortcut: { label: 'Buka Arsip SPJ Clear', roles: ['STAFF_KEUANGAN', 'VERIFIKATOR', 'BENDAHARA', 'PIMPINAN', 'SUPER_ADMIN'], fn: () => { if (typeof setJenisTampilan === 'function') setJenisTampilan('ARSIP'); } },
            bagian: [
                {
                    judul: 'Mengunduh Berkas Final & Menandai Ordner',
                    langkah: [
                        { judul: 'Buka menu Arsip SPJ Clear', detail: 'Role STAFF_KEUANGAN otomatis langsung masuk ke menu ini saat login. Hanya berkas yang sudah selesai (GU = SUDAH DIPINDAHBUKUKAN, LS = DISETUJUI) yang tampil.' },
                        { judul: 'Unduh Berkas Final di Kolom "Berkas Final Siap Unduh"', detail: 'Klik tombol biru (Dok. Keuangan / Kwitansi), hijau (Dok. SPJ / Berkas LS), indigo (Bukti PB khusus GU), atau ungu (PDF BAP khusus LS). Semua file di kolom ini adalah versi final.' },
                        { judul: 'Tandai Sudah Diarsipkan & Catat Nomor Ordner', detail: 'Khusus STAFF_KEUANGAN & SUPER_ADMIN: setelah ditata ke ordner fisik, klik Tandai Arsip → pilih SUDAH DIARSIPKAN → isi No. Ordner / Lokasi Rak (mis. Ordner GU-04 / Rak B2) → klik Simpan Status Arsip.' },
                        { judul: 'Pantau Progres & Export Rekap Arsip', detail: 'Klik kartu Belum Diarsipkan untuk melihat sisa pekerjaan, dan klik Export Rekap Arsip untuk mengunduh daftar ordner ke Excel.' }
                    ]
                }
            ],
            tips: [
                'File revisi lama otomatis dipisahkan oleh sistem agar petugas arsip tidak keliru mengunduh berkas lama. Jika tetap ingin melihat versi lama, klik ikon folder di kolom Aksi.'
            ]
        },
        {
            id: 'master',
            judul: 'Pengaturan Master, Pagu & Log Audit',
            singkat: 'Master & Admin',
            ikon: 'fa-solid fa-gears',
            warna: 'text-amber-700 bg-amber-50 border-amber-200',
            roles: ['SUPER_ADMIN', 'STAFF_PPK', 'VERIFIKATOR', 'BENDAHARA'],
            ringkas: 'Pengelolaan Master Penyedia/CV, Pejabat & Penerima PB, Data PPTK & Akun 7 Role, Nomenklatur DPA, Pagu Anggaran, serta Audit Log sistem.',
            shortcut: { label: 'Buka Pengaturan Master', roles: ['SUPER_ADMIN', 'STAFF_PPK', 'VERIFIKATOR', 'BENDAHARA'], fn: () => { if (typeof bukaModalSuperAdmin === 'function') bukaModalSuperAdmin(sesiAktif.role === 'SUPER_ADMIN' ? 'pptk' : 'penyedia'); } },
            bagian: [
                {
                    judul: 'Master Penyedia / CV (STAFF_PPK, VERIFIKATOR, BENDAHARA & SUPER_ADMIN)',
                    langkah: [
                        { judul: 'Buka Master Penyedia / CV dari Sidebar', detail: 'Tambah penyedia baru atau klik ikon pensil untuk memperbarui Direktur, NPWP, Alamat, Bank, No. Rekening, dan data Akta.' },
                        { judul: 'Sinkronisasi otomatis perubahan nama CV', detail: 'Jika Nama Penyedia/CV diubah (koreksi ejaan sesuai rekening), sistem otomatis menyelaraskan nama pada seluruh BAP & SPJ tahun aktif dan mencatatnya di LOG_SISTEM.' }
                    ]
                },
                {
                    judul: 'Pengelolaan Khusus SUPER_ADMIN',
                    langkah: [
                        { judul: 'Atur Pagu Tahunan & Triwulan I–IV', detail: 'Di Dashboard Semua klik tombol "Atur Pagu" → isi Pagu Tahunan dan TW I–IV → klik Simpan Pagu.' },
                        { judul: 'Kelola Data PPTK & Data Akun (7 Role)', detail: 'Buat/edit akun dan reset password (min. 8 karakter). Untuk pegawai mutasi/pensiun, gunakan tombol Nonaktifkan (ikon daya) agar riwayat tetap terjaga. Tersedia tombol Cabut Sesi, Uji Password, dan Audit Password.' },
                        { judul: 'Kelola Master Program, Kegiatan & Sub Kegiatan', detail: 'Pada tab Program & Subkeg., tambah atau edit nomenklatur DPA. Aktifkan centang sinkronisasi saat edit agar baris SPJ, BAP, dan folder Drive terkait ikut disesuaikan otomatis.' },
                        { judul: 'Pantau Log Aktivitas (Audit Trail)', detail: 'Buka tab Log Aktivitas untuk memeriksa rekam jejak sistem (login, ubah status, edit rekening, hapus data). Saring khusus "⚠ Hanya Risiko & Hapus" dan klik Export bila diperlukan.' }
                    ]
                }
            ],
            tips: [
                'Tombol Hapus permanen untuk Akun, Penyedia, Nomenklatur, BAP, dan SPJ hanya muncul bagi SUPER_ADMIN. Data yang masih dipakai transaksi otomatis dilindungi dari penghapusan tidak sengaja.',
                'Saat SUPER_ADMIN menghapus baris SPJ, file fisik di Google Drive tetap dipertahankan sebagai cadangan pengaman.'
            ]
        }
    ];

    const FLOWS = {
        GU: {
            judul: 'Alur Kerja SPJ GU (Ganti Uang)',
            warna: 'indigo',
            steps: [
                {
                    no: 1, label: 'Pengajuan SPJ GU', role: 'PPTK', status: 'BELUM_DIPROSES', modulId: 'spj_gu',
                    ringkas: 'PPTK mengisi form SPJ GU berbasis Nomor NPD dan mengunggah Slot 1 (Dok. Keuangan) + Slot 2 (Dok. SPJ).',
                    detail: ['File ≤ 10 MB diunggah langsung di aplikasi; file > 10 MB via Google Form (otomatis masuk folder GU/.../[No. NPD]/).', 'Bulan pada Nomor NPD menentukan alokasi realisasi Triwulan pada Dashboard.']
                },
                {
                    no: 2, label: 'Verifikasi Berkas', role: 'VERIFIKATOR / BENDAHARA', status: 'REVISI ↔ SUDAH_REVISI → DISETUJUI', modulId: 'verifikasi',
                    ringkas: 'Verifikator memeriksa berkas final dan memilih SETUJUI, REVISI (berkas dikembalikan + email PPTK), atau TOLAK.',
                    detail: ['Jika REVISI, PPTK mengunggah berkas perbaikan di panel kiri — file lama otomatis pindah ke folder Revisi/ (auto-swap) dan status menjadi SUDAH_REVISI.', 'Jika SETUJUI, SPJ GU otomatis muncul di Antrean Siap PB pada Modul Pindahbuku.']
                },
                {
                    no: 3, label: 'Draft & Cetak Surat PB', role: 'BENDAHARA', status: 'MENUNGGU_BUKTI_BANK', modulId: 'pindahbuku',
                    ringkas: 'Bendahara menarik data SPJ GU, mengisi rincian multi-penerima & potongan pajak/bank, lalu mencetak Surat PB & Lembar Verifikasi (A4).',
                    detail: ['Status SPJ GU di tahap ini masih DISETUJUI (belum berubah sampai bukti sah bank diunggah).', 'Surat dicetak, ditandatangani PA & Bendahara, lalu diajukan ke Bank Jatim untuk validasi & stempel.']
                },
                {
                    no: 4, label: 'Upload Bukti PB Sah', role: 'BENDAHARA', status: 'SUDAH DIPINDAHBUKUKAN', modulId: 'pindahbuku',
                    ringkas: 'Bendahara mengunggah scan Surat PB bertanda tangan & stempel Bank Jatim sebagai gerbang finalisasi.',
                    detail: ['Otomatis mengubah SPJ GU menjadi SUDAH DIPINDAHBUKUKAN + kirim email & link bukti ke PPTK.', 'Otomatis mencatat pengeluaran ke BKU, membentuk nomor Rekap Kwitansi GU, dan memasukkan potongan pajak ke Rekap Pajak GU.']
                },
                {
                    no: 5, label: 'Pengarsipan Final', role: 'STAFF_KEUANGAN', status: 'SUDAH_DIARSIPKAN', modulId: 'arsip',
                    ringkas: 'Staff Keuangan mengunduh Dok. Keuangan, Dok. SPJ, dan Bukti PB final di menu Arsip SPJ Clear lalu mencatat No. Ordner/Rak.',
                    detail: ['Hanya berkas final yang tampil agar tidak tertukar dengan berkas revisi lama.', 'Daftar ordner dapat diekspor ke Excel sebagai rekap arsip fisik.']
                }
            ]
        },
        LS: {
            judul: 'Alur Kerja SPJ LS (Langsung)',
            warna: 'purple',
            steps: [
                {
                    no: 1, label: 'Buat BAP LS & PDF A4', role: 'STAFF_PPK', status: 'Tercatat di DB_KONTRAK_LS', modulId: 'bap_ls',
                    ringkas: 'Staff PPK menginput BAP LS (UM, I (100), 100, UM JASA, atau 100 JASA) dan mencetak dokumen PDF A4 (2 halaman).',
                    detail: ['Server otomatis menghitung Bruto, Retensi 5% / Jaminan, Pembayaran BAP Ini, DPP, PPN 11%, PPh 4(2) / PPh 23, dan Bersih Transfer.', 'Untuk tahap I (100) & 100 JASA pasca-UM, cukup tarik data dari BAP UM agar nilai sisa & data kontrak otomatis terisi.']
                },
                {
                    no: 2, label: 'Pengajuan SPJ LS', role: 'PPTK', status: 'BELUM_DIPROSES', modulId: 'spj_ls',
                    ringkas: 'PPTK menarik data dari BAP LS (1 BAP = 1 SPJ LS) dan mengunggah Slot 1 (Kwitansi) + Slot 2 (Berkas LS).',
                    detail: ['Nomor Kontrak, CV, Tahap, Uraian, dan Nominal otomatis terkunci mengikuti nilai Pembayaran BAP Ini.', 'Berkas otomatis tersimpan di folder LS/.../[No. Kontrak] - [Tahap]/.']
                },
                {
                    no: 3, label: 'Verifikasi SPJ LS', role: 'VERIFIKATOR / BENDAHARA', status: 'DISETUJUI (Clear / Cair)', modulId: 'verifikasi',
                    ringkas: 'Verifikator memeriksa berkas LS. Bila ada kekurangan dapat dikembalikan (REVISI); bila lengkap klik SETUJUI.',
                    detail: ['Khusus SPJ LS, status DISETUJUI langsung dihitung sebagai Realisasi Cair di Dashboard (tidak melalui Pindahbuku GU).', 'Kontrak otomatis masuk ke menu Rekap Pencairan LS dan Arsip SPJ Clear.']
                },
                {
                    no: 4, label: 'Rekap Pencairan LS (SPM)', role: 'BENDAHARA', status: 'No. SPM UM & Termin Tercatat', modulId: 'rekap_ls',
                    ringkas: 'Bendahara melengkapi Kode Berkas, No. SPM UM, No. SPM Termin, dan koreksi pajak opsional lalu ekspor Excel 19 kolom.',
                    detail: ['Menggabungkan sisi Uang Muka dan Termin dalam 1 baris per kontrak secara otomatis.', 'Nominal pajak default mengambil hasil hitung BAP dan tetap dapat dikoreksi bila ada ketentuan khusus.']
                },
                {
                    no: 5, label: 'Pengarsipan Final LS', role: 'STAFF_KEUANGAN', status: 'SUDAH_DIARSIPKAN', modulId: 'arsip',
                    ringkas: 'Staff Keuangan mengunduh Kwitansi, Berkas LS, dan PDF BAP di menu Arsip SPJ Clear lalu mencatat No. Ordner/Rak.',
                    detail: ['PDF BAP LS dapat langsung dibuka/diunduh dari tombol ungu PDF BAP di tabel Arsip.', 'Status arsip dan lokasi ordner terekam rapi di riwayat SPJ.']
                }
            ]
        }
    };

    const MATRIX = [
        { role: 'PPTK',           dash: 'Lihat (Pagu Thn)', gu: 'Ajukan & Revisi', ls: 'Ajukan & Revisi', bap: 'Lihat & Ajukan SPJ', pb: '—',               rls: '—',          arsip: '—',          master: '—' },
        { role: 'STAFF_PPK',      dash: '—',                gu: '—',               ls: '—',               bap: 'Buat, Edit & Cetak', pb: '—',               rls: '—',          arsip: '—',          master: 'Penyedia/CV' },
        { role: 'VERIFIKATOR',    dash: 'Penuh (TW I–IV)',  gu: 'Verifikasi',      ls: 'Verifikasi',      bap: 'Lihat & Cetak PDF',  pb: 'Lihat & Cetak',   rls: '—',          arsip: 'Lihat Saja', master: 'Penyedia/CV' },
        { role: 'BENDAHARA',      dash: 'Penuh (TW I–IV)',  gu: 'Verifikasi',      ls: 'Verifikasi',      bap: 'Lihat & Cetak PDF',  pb: 'Kelola Penuh',    rls: 'Kelola Penuh', arsip: 'Lihat Saja', master: 'CV, Pejabat & Penerima PB' },
        { role: 'STAFF_KEUANGAN', dash: '—',                gu: '—',               ls: '—',               bap: '—',                  pb: '—',               rls: '—',          arsip: 'Kelola Penuh', master: '—' },
        { role: 'PIMPINAN',       dash: 'Penuh (TW I–IV)',  gu: 'Lihat Saja',      ls: 'Lihat Saja',      bap: 'Lihat & Cetak PDF',  pb: 'Lihat Saja',      rls: '—',          arsip: 'Lihat Saja', master: '—' },
        { role: 'SUPER_ADMIN',    dash: 'Penuh + Atur Pagu', gu: 'Penuh + Hapus',  ls: 'Penuh + Hapus',   bap: 'Penuh + Hapus',      pb: 'Kelola Penuh',    rls: 'Kelola Penuh', arsip: 'Kelola Penuh', master: 'Semua 7 Tab + Audit Log' }
    ];

    const FAQS = [
        {
            q: 'Ukuran file PDF saya lebih dari 10 MB, bagaimana cara mengunggahnya?',
            a: 'Gunakan tombol "Via Google Form (> 10 MB)" pada slot lampiran yang sesuai. ID SPJ akan terisi otomatis di Form. Setelah dikirim, sistem otomatis mengganti nama file dengan awalan ID SPJ dan memindahkannya ke folder Google Drive yang sesuai. Tunggu beberapa detik lalu klik tombol Refresh di aplikasi.'
        },
        {
            q: 'Saat revisi via Google Form (> 10 MB) ada 2 file di slot yang sama, bagaimana agar file ke-1 tidak ikut tergeser?',
            a: 'Unggah seluruh file untuk slot tersebut sekaligus dalam 1 kali kirim Google Form (bukan dikirim dua kali terpisah). Dengan cara ini seluruh file baru langsung menjadi berkas final, sedangkan versi lama sebelumnya tetap tersimpan aman di folder Revisi/.'
        },
        {
            q: 'Kenapa status SPJ GU belum berubah menjadi "SUDAH DIPINDAHBUKUKAN" padahal saya sudah membuat Surat PB?',
            a: 'Pembuatan Surat PB menyimpan data sebagai Draft dengan status MENUNGGU_BUKTI_BANK. Status SPJ GU (serta pencatatan otomatis BKU, Kwitansi, dan Pajak GU) baru aktif setelah surat dicetak, ditandatangani PA & Bendahara, distempel Bank Jatim, lalu file scan-nya diunggah melalui tombol "Upload Bukti".'
        },
        {
            q: 'Kenapa BAP LS yang baru dibuat tidak muncul di dropdown "Tarik Data dari Kontrak / BAP" saat buat SPJ LS?',
            a: 'Periksa 3 hal: (1) Pastikan kolom PPTK pada BAP tersebut sesuai dengan nama akun PPTK yang login, (2) Pastikan BAP tersebut belum pernah diajukan SPJ LS sebelumnya (1 BAP = 1 SPJ LS), dan (3) Pastikan Tahun Anggaran saat login sama dengan tempat BAP dibuat lalu klik tombol Refresh.'
        },
        {
            q: 'Bagaimana jika ada salah ketik Nomor NPD, Program, atau Sub Kegiatan setelah berkas terlanjur diunggah?',
            a: 'Selama SPJ masih berstatus BELUM_DIPROSES / REVISI (atau oleh Verifikator/Admin), buka Detail SPJ lalu klik "EDIT DATA TEKS". Sistem otomatis mengganti nama/memindahkan folder Google Drive agar tetap rapi mengikuti data terbaru.'
        },
        {
            q: 'Saya sudah upload file manual langsung ke Google Drive, apakah bisa dihubungkan ke aplikasi?',
            a: 'Bisa. Pastikan nama file di folder SPJ terkait diawali dengan ID SPJ-nya (mis. SPJ-...), lalu buka Detail SPJ di aplikasi dan klik tombol "Cek File Drive" di kotak Lampiran Berkas Final.'
        },
        {
            q: 'Ada pegawai yang mutasi atau pensiun, apakah akunnya sebaiknya dihapus?',
            a: 'Jangan dihapus. Gunakan tombol Nonaktifkan (ikon daya) di Pengaturan Master → Data Akun. Akun tidak bisa login lagi dan sesi aktifnya langsung terputus, sementara seluruh riwayat SPJ & BAP atas nama pegawai tersebut tetap utuh untuk keperluan audit.'
        },
        {
            q: 'Lupa kata sandi atau akun terkunci karena salah password 5 kali?',
            a: 'Klik "Lupa kata sandi?" di halaman login untuk mereset kata sandi secara mandiri lewat kode OTP 6 digit ke email profil akun (reset OTP sekaligus membuka kunci login 15 menit). Jika email belum pernah diisi di profil, hubungi SUPER_ADMIN untuk reset manual.'
        },
        {
            q: 'Saya mengubah data langsung di Google Sheets ERP_MASTER, kenapa belum muncul di aplikasi?',
            a: 'Data master di-cache selama 10 menit agar aplikasi lebih cepat. Klik tombol Refresh (ikon putar) di pojok kanan atas aplikasi — tombol tersebut mengirim perintah segarkan penuh (bypass cache) sehingga perubahan langsung terbaca.'
        },
        {
            q: 'Kenapa saat klik menu Pindahbuku & BKU pertama kali ada animasi loading sebentar?',
            a: 'Modul Pindahbuku, BKU, Rekap Kwitansi, dan Pajak GU menggunakan mekanisme Lazy Load: data 7 tab PB baru dimuat saat menu PB pertama kali dibuka agar proses login serta pekerjaan SPJ & BAP harian jauh lebih cepat. Setelah dimuat sekali, perpindahan tab menjadi instan.'
        }
    ];

    // ---------- State ----------
    let tabAktif = 'modul';       // 'modul' | 'alur' | 'akses' | 'faq'
    let roleFilter = 'ALL';
    let modulAktif = 'akses';
    let flowAktif = 'GU';
    let flowStepAktif = 0;
    let queryCari = '';
    let checks = {};
    let modalDibuat = false;

    const e = (s) => (typeof escapeHtml === 'function')
        ? escapeHtml(s)
        : String(s === null || s === undefined ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

    function roleLogin() {
        return (typeof sesiAktif !== 'undefined' && sesiAktif && sesiAktif.role) ? sesiAktif.role : '';
    }

    function muatChecks() {
        try { checks = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {}; }
        catch (err) { checks = {}; }
    }
    function simpanChecks() {
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(checks)); } catch (err) {}
    }

    function buatModalDom() {
        if (modalDibuat && document.getElementById('modalPanduan')) return;
        const wrap = document.createElement('div');
        wrap.id = 'modalPanduan';
        wrap.className = 'fixed inset-0 bg-sipd-navy/70 backdrop-blur-sm z-[450] hidden items-center justify-center p-2 sm:p-4 overflow-y-auto';
        wrap.addEventListener('click', (ev) => { if (ev.target === wrap) tutup(); });
        wrap.innerHTML = `
        <div class="bg-white rounded-xl shadow-2xl max-w-6xl w-full h-[92vh] sm:h-[88vh] flex flex-col overflow-hidden border border-slate-200 my-auto">
            <!-- Header -->
            <div class="bg-gradient-to-r from-sipd-navy to-slate-800 text-white px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
                <div class="flex items-center gap-3 min-w-0">
                    <div class="w-9 h-9 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 flex items-center justify-center text-base shrink-0">
                        <i class="fa-solid fa-book-open"></i>
                    </div>
                    <div class="min-w-0">
                        <h2 class="text-sm sm:text-base font-bold tracking-tight leading-tight flex items-center gap-2 flex-wrap">
                            <span>Pusat Panduan Interaktif ERP SPJ</span>
                            <span id="pndBadgeRoleLogin" class="hidden text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 font-bold"></span>
                        </h2>
                        <p class="text-[11px] text-slate-300 mt-0.5 truncate">Panduan langkah demi langkah seluruh modul &middot; DISPERKIMTAN Kab. Blitar</p>
                    </div>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                    <button type="button" onclick="PANDUAN.cetak()" class="px-3 py-1.5 bg-white/15 hover:bg-white/25 text-white border border-white/20 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors" title="Cetak atau Simpan PDF Panduan">
                        <i class="fa-solid fa-print"></i><span class="hidden sm:inline">Cetak / PDF</span>
                    </button>
                    <button type="button" onclick="PANDUAN.tutup()" class="w-8 h-8 rounded-lg bg-white/10 hover:bg-red-500/80 text-white border border-white/15 flex items-center justify-center transition-colors" title="Tutup (Esc)">
                        <i class="fa-solid fa-xmark"></i>
                    </button>
                </div>
            </div>

            <!-- Bar Tab & Pencarian -->
            <div class="bg-slate-50 border-b border-slate-200 px-4 sm:px-6 py-2.5 flex flex-col md:flex-row md:items-center justify-between gap-2.5 shrink-0">
                <div class="flex items-center gap-1.5 overflow-x-auto pb-0.5 md:pb-0">
                    <button type="button" id="pndTab-modul" onclick="PANDUAN.setTab('modul')" class="pnd-tab-btn px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors flex items-center gap-1.5"><i class="fa-solid fa-list-check"></i> Panduan Modul</button>
                    <button type="button" id="pndTab-alur"  onclick="PANDUAN.setTab('alur')"  class="pnd-tab-btn px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5"><i class="fa-solid fa-diagram-project"></i> Alur Kerja Visual</button>
                    <button type="button" id="pndTab-akses" onclick="PANDUAN.setTab('akses')" class="pnd-tab-btn px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5"><i class="fa-solid fa-user-shield"></i> Peta Hak Akses</button>
                    <button type="button" id="pndTab-faq"   onclick="PANDUAN.setTab('faq')"   class="pnd-tab-btn px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5"><i class="fa-solid fa-circle-question"></i> Tanya Jawab (FAQ)</button>
                </div>
                <div class="relative w-full md:w-72 shrink-0">
                    <i class="fa-solid fa-magnifying-glass absolute left-3 top-2.5 text-slate-400 text-xs"></i>
                    <input type="text" id="pndSearchInput" oninput="PANDUAN.cari(this.value)" placeholder="Cari panduan (cth: revisi, 10 MB, NTPN, BKU)..." class="w-full pl-8 pr-8 py-1.5 bg-white border border-slate-300 rounded-lg text-xs outline-none focus:border-sipd-emerald focus:ring-1 focus:ring-sipd-emerald">
                    <button type="button" id="pndClearSearch" onclick="PANDUAN.cari('')" class="hidden absolute right-2 top-1.5 w-5 h-5 rounded text-slate-400 hover:text-slate-700 items-center justify-center"><i class="fa-solid fa-xmark text-[10px]"></i></button>
                </div>
            </div>

            <!-- Filter Role Bar (khusus tab Panduan Modul) -->
            <div id="pndRoleBar" class="bg-white border-b border-slate-200 px-4 sm:px-6 py-2 flex items-center gap-1.5 overflow-x-auto shrink-0"></div>

            <!-- Konten Utama -->
            <div id="pndBody" class="flex-1 overflow-hidden flex flex-col md:flex-row min-h-0 bg-white"></div>

            <!-- Footer -->
            <div class="bg-slate-50 border-t border-slate-200 px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 shrink-0">
                <span id="pndFooterInfo"><i class="fa-solid fa-circle-info text-sipd-emerald me-1"></i>Centang tiap langkah untuk menandai progres praktik Anda (tersimpan otomatis di browser ini).</span>
                <div class="flex items-center gap-2">
                    <button type="button" onclick="PANDUAN.resetCentang()" class="text-[11px] text-slate-500 hover:text-red-600 font-semibold px-2 py-1 rounded hover:bg-red-50 transition-colors"><i class="fa-solid fa-rotate-left me-1"></i>Reset Centang</button>
                    <button type="button" onclick="PANDUAN.tutup()" class="px-4 py-1 bg-sipd-navy hover:bg-slate-800 text-white rounded font-bold text-xs">Tutup</button>
                </div>
            </div>
        </div>`;
        document.body.appendChild(wrap);
        modalDibuat = true;
    }

    document.addEventListener('keydown', (ev) => {
        if (ev.key === 'Escape') {
            const el = document.getElementById('modalPanduan');
            if (el && !el.classList.contains('hidden')) tutup();
        }
    });

    function cocokCari(mod, q) {
        if (!q) return true;
        const bag = [mod.judul, mod.singkat, mod.ringkas, mod.roles.join(' '), (mod.tips || []).join(' ')];
        mod.bagian.forEach(b => {
            bag.push(b.judul);
            b.langkah.forEach(l => { bag.push(l.judul); bag.push(l.detail); });
        });
        return bag.join(' ').toLowerCase().includes(q);
    }

    function modulTersaring() {
        const q = queryCari.toLowerCase();
        return MODULES.filter(m => {
            if (roleFilter !== 'ALL' && !m.roles.includes(roleFilter)) return false;
            return cocokCari(m, q);
        });
    }

    function hitungProgresModul(mod) {
        let total = 0, selesai = 0;
        mod.bagian.forEach((b, bi) => {
            b.langkah.forEach((_, li) => {
                total++;
                if (checks[`${mod.id}_${bi}_${li}`]) selesai++;
            });
        });
        return { total, selesai, persen: total ? Math.round((selesai / total) * 100) : 0 };
    }

    function renderRoleBar() {
        const bar = document.getElementById('pndRoleBar');
        if (!bar) return;
        bar.classList.toggle('hidden', tabAktif !== 'modul');
        if (tabAktif !== 'modul') return;
        const rl = roleLogin();
        bar.innerHTML = `<span class="text-[10px] font-bold uppercase text-slate-400 tracking-wider mr-1 shrink-0">Filter Peran:</span>` +
            ROLES.map(r => {
                const aktif = roleFilter === r.id;
                const penandaSaya = (rl && r.id === rl) ? ' <span class="text-[9px] opacity-90">(Anda)</span>' : '';
                const cls = aktif
                    ? `${r.cls} shadow-sm font-bold`
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-600 font-semibold';
                return `<button type="button" onclick="PANDUAN.setRole('${r.id}')" class="px-2.5 py-1 rounded-full text-[11px] whitespace-nowrap transition-colors ${cls}">${e(r.label)}${penandaSaya}</button>`;
            }).join('');
    }

    function renderTabButtons() {
        ['modul', 'alur', 'akses', 'faq'].forEach(t => {
            const btn = document.getElementById('pndTab-' + t);
            if (!btn) return;
            if (t === tabAktif) {
                btn.className = 'pnd-tab-btn px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors flex items-center gap-1.5 bg-sipd-navy text-white shadow-sm';
            } else {
                btn.className = 'pnd-tab-btn px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 text-slate-600 hover:bg-slate-200/70';
            }
        });
    }

    function renderModulTab(body) {
        const list = modulTersaring();
        if (list.length === 0) {
            body.innerHTML = `<div class="flex-1 flex flex-col items-center justify-center p-10 text-center text-slate-400">
                <i class="fa-solid fa-magnifying-glass text-3xl mb-3 text-slate-300"></i>
                <div class="text-sm font-bold text-slate-600">Tidak ada panduan yang cocok dengan "${e(queryCari)}"</div>
                <p class="text-xs mt-1">Coba kata kunci lain atau ubah filter peran ke <b>Semua Role</b>.</p>
                <button type="button" onclick="PANDUAN.cari(''); PANDUAN.setRole('ALL');" class="mt-3 px-4 py-1.5 bg-sipd-navy text-white rounded-lg text-xs font-bold">Reset Pencarian &amp; Filter</button>
            </div>`;
            return;
        }
        if (!list.some(m => m.id === modulAktif)) modulAktif = list[0].id;
        const mod = list.find(m => m.id === modulAktif) || list[0];
        const prog = hitungProgresModul(mod);
        const rl = roleLogin();

        const navHtml = list.map(m => {
            const aktif = m.id === mod.id;
            const pr = hitungProgresModul(m);
            return `<button type="button" onclick="PANDUAN.pilihModul('${m.id}')" class="w-full text-left px-3 py-2.5 rounded-lg border transition-all flex items-center gap-2.5 ${aktif ? 'bg-emerald-50 border-emerald-300 text-sipd-navy shadow-sm' : 'bg-white border-transparent hover:bg-slate-50 text-slate-600'}">
                <div class="w-7 h-7 rounded-md border flex items-center justify-center text-xs shrink-0 ${m.warna}"><i class="${m.ikon}"></i></div>
                <div class="min-w-0 flex-1">
                    <div class="text-xs ${aktif ? 'font-extrabold text-sipd-navy' : 'font-semibold text-slate-700'} truncate">${e(m.singkat)}</div>
                    <div class="text-[10px] text-slate-400 mt-0.5 flex items-center gap-1.5">
                        <span>${pr.selesai}/${pr.total} langkah</span>
                        ${pr.persen === 100 ? '<i class="fa-solid fa-circle-check text-emerald-500"></i>' : ''}
                    </div>
                </div>
            </button>`;
        }).join('');

        // Tombol pintasan langsung ke menu (jika sudah login & punya hak akses)
        let btnShortcut = '';
        if (rl && mod.shortcut && mod.shortcut.roles.includes(rl)) {
            btnShortcut = `<button type="button" onclick="PANDUAN.jalanPintasan('${mod.id}')" class="px-3.5 py-2 bg-sipd-emerald hover:bg-emerald-700 text-white rounded-lg text-xs font-bold shadow-sm flex items-center gap-1.5 whitespace-nowrap transition-colors"><i class="fa-solid fa-arrow-up-right-from-square"></i> ${e(mod.shortcut.label)}</button>`;
        }

        const roleBadges = mod.roles.map(r => `<span class="px-2 py-0.5 rounded border text-[10px] font-bold ${ROLE_BADGE_MAP[r] || 'bg-slate-100 text-slate-600 border-slate-200'}">${e(r)}</span>`).join(' ');

        const bagianHtml = mod.bagian.map((b, bi) => {
            const stepsHtml = b.langkah.map((l, li) => {
                const key = `${mod.id}_${bi}_${li}`;
                const checked = !!checks[key];
                return `<label class="flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-all ${checked ? 'bg-emerald-50/50 border-emerald-200' : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/50'}">
                    <input type="checkbox" ${checked ? 'checked' : ''} onchange="PANDUAN.toggleCheck('${key}')" class="mt-0.5 w-4 h-4 accent-emerald-600 rounded cursor-pointer shrink-0">
                    <div class="min-w-0 flex-1">
                        <div class="text-xs font-bold ${checked ? 'line-through text-emerald-800/75' : 'text-sipd-slate'} flex items-center gap-1.5">
                            <span class="inline-flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-extrabold shrink-0 ${checked ? 'bg-emerald-600 text-white' : 'bg-sipd-navy text-white'}">${li + 1}</span>
                            <span>${e(l.judul)}</span>
                        </div>
                        <p class="text-xs text-slate-600 mt-1.5 leading-relaxed whitespace-pre-line">${e(l.detail)}</p>
                    </div>
                </label>`;
            }).join('');
            return `<div class="space-y-2.5">
                <h4 class="text-xs font-extrabold uppercase tracking-wider text-sipd-navy flex items-center gap-2 border-b border-slate-200 pb-1.5">
                    <span class="w-1.5 h-4 bg-sipd-emerald rounded-full"></span> ${e(b.judul)}
                </h4>
                <div class="space-y-2">${stepsHtml}</div>
            </div>`;
        }).join('');

        const tipsHtml = (mod.tips && mod.tips.length)
            ? `<div class="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-1.5">
                <div class="text-xs font-extrabold text-amber-900 flex items-center gap-1.5"><i class="fa-solid fa-lightbulb text-amber-500"></i> Catatan Penting &amp; Tips Lapangan</div>
                <ul class="list-disc ml-5 text-xs text-amber-900/90 space-y-1 leading-relaxed">
                    ${mod.tips.map(t => `<li>${e(t)}</li>`).join('')}
                </ul>
            </div>` : '';

        body.innerHTML = `
            <!-- Sidebar Daftar Modul -->
            <aside class="w-full md:w-64 bg-slate-50/70 border-b md:border-b-0 md:border-r border-slate-200 p-3 overflow-x-auto md:overflow-y-auto shrink-0 table-scroll">
                <div class="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2 mb-2 hidden md:block">Daftar Modul (${list.length})</div>
                <div class="flex md:flex-col gap-1.5 min-w-max md:min-w-0">${navHtml}</div>
            </aside>
            <!-- Detail Modul Aktif -->
            <section class="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 table-scroll min-h-0">
                <div class="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div class="space-y-2 min-w-0">
                        <div class="flex items-center gap-2.5">
                            <div class="w-9 h-9 rounded-lg border flex items-center justify-center text-base shrink-0 ${mod.warna}"><i class="${mod.ikon}"></i></div>
                            <div>
                                <h3 class="text-base font-extrabold text-sipd-slate leading-tight">${e(mod.judul)}</h3>
                                <p class="text-xs text-slate-500 mt-0.5 leading-relaxed">${e(mod.ringkas)}</p>
                            </div>
                        </div>
                        <div class="flex flex-wrap items-center gap-1.5 pt-1">
                            <span class="text-[10px] font-bold text-slate-400 uppercase mr-1">Peran Terkait:</span>
                            ${roleBadges}
                        </div>
                    </div>
                    <div class="shrink-0 flex flex-col items-start sm:items-end gap-2">
                        ${btnShortcut}
                        <div class="w-40">
                            <div class="flex justify-between text-[10px] font-bold text-slate-500 mb-1"><span>Progres Praktik</span><span class="text-emerald-700">${prog.persen}%</span></div>
                            <div class="h-1.5 bg-slate-200 rounded-full overflow-hidden"><div class="h-full bg-sipd-emerald transition-all duration-300" style="width:${prog.persen}%"></div></div>
                        </div>
                    </div>
                </div>

                ${bagianHtml}
                ${tipsHtml}
            </section>`;
    }

    function renderAlurTab(body) {
        const fl = FLOWS[flowAktif] || FLOWS.GU;
        if (flowStepAktif >= fl.steps.length) flowStepAktif = 0;
        const st = fl.steps[flowStepAktif];
        const isGu = flowAktif === 'GU';

        const stepsHtml = fl.steps.map((s, idx) => {
            const aktif = idx === flowStepAktif;
            const ring = isGu
                ? (aktif ? 'bg-indigo-600 text-white border-indigo-700 shadow-md scale-[1.02]' : 'bg-white hover:bg-indigo-50 text-slate-700 border-indigo-200')
                : (aktif ? 'bg-purple-600 text-white border-purple-700 shadow-md scale-[1.02]' : 'bg-white hover:bg-purple-50 text-slate-700 border-purple-200');
            return `<div class="flex items-center gap-2 shrink-0 md:shrink">
                <button type="button" onclick="PANDUAN.pilihStepAlur(${idx})" class="w-44 md:w-full text-left p-3 rounded-xl border transition-all ${ring}">
                    <div class="flex items-center justify-between gap-2 mb-1">
                        <span class="text-[10px] font-extrabold uppercase tracking-wider ${aktif ? 'text-white/80' : 'text-slate-400'}">Tahap ${s.no}</span>
                        <span class="text-[9px] px-1.5 py-0.5 rounded font-bold ${aktif ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'}">${e(s.role.split(' ')[0])}</span>
                    </div>
                    <div class="text-xs font-extrabold leading-snug">${e(s.label)}</div>
                </button>
                ${idx < fl.steps.length - 1 ? '<i class="fa-solid fa-arrow-right text-slate-300 hidden md:inline shrink-0"></i>' : ''}
            </div>`;
        }).join('');

        body.innerHTML = `<div class="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 table-scroll">
            <div class="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h3 class="text-base font-extrabold text-sipd-slate">Diagram Alur Kerja Interaktif</h3>
                    <p class="text-xs text-slate-500 mt-0.5">Klik setiap tahap untuk melihat pelaku, perubahan status, dan otomatisasi sistem.</p>
                </div>
                <div class="inline-flex rounded-lg border border-slate-200 p-1 bg-slate-100">
                    <button type="button" onclick="PANDUAN.setFlow('GU')" class="px-3.5 py-1.5 rounded-md text-xs font-bold transition-colors ${isGu ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:text-indigo-700'}"><i class="fa-solid fa-file-invoice-dollar me-1"></i> Alur SPJ GU</button>
                    <button type="button" onclick="PANDUAN.setFlow('LS')" class="px-3.5 py-1.5 rounded-md text-xs font-bold transition-colors ${!isGu ? 'bg-purple-600 text-white shadow-sm' : 'text-slate-600 hover:text-purple-700'}"><i class="fa-solid fa-file-signature me-1"></i> Alur SPJ LS</button>
                </div>
            </div>

            <!-- Baris Node Alur -->
            <div class="flex md:grid md:grid-cols-5 gap-2 overflow-x-auto pb-2">${stepsHtml}</div>

            <!-- Kartu Detail Tahap Terpilih -->
            <div class="bg-slate-50 border ${isGu ? 'border-indigo-200' : 'border-purple-200'} rounded-xl p-5 space-y-4">
                <div class="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3">
                    <div>
                        <div class="text-[10px] font-extrabold uppercase tracking-wider ${isGu ? 'text-indigo-600' : 'text-purple-600'}">Tahap ${st.no} dari ${fl.steps.length} &middot; ${e(fl.judul)}</div>
                        <h4 class="text-lg font-extrabold text-sipd-slate mt-0.5">${e(st.label)}</h4>
                    </div>
                    <div class="flex flex-wrap gap-2">
                        <span class="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-slate-700"><i class="fa-solid fa-user-tag me-1 text-slate-400"></i>Pelaku: ${e(st.role)}</span>
                        <span class="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-800"><i class="fa-solid fa-flag me-1"></i>Status: ${e(st.status)}</span>
                    </div>
                </div>

                <p class="text-sm text-slate-700 font-medium leading-relaxed">${e(st.ringkas)}</p>
                <ul class="list-disc ml-5 text-xs text-slate-600 space-y-1.5 leading-relaxed">
                    ${st.detail.map(d => `<li>${e(d)}</li>`).join('')}
                </ul>

                <div class="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200">
                    <div class="flex gap-2">
                        <button type="button" ${flowStepAktif === 0 ? 'disabled' : ''} onclick="PANDUAN.pilihStepAlur(${flowStepAktif - 1})" class="px-3 py-1.5 bg-white hover:bg-slate-100 disabled:opacity-40 border border-slate-300 rounded-lg text-xs font-bold text-slate-700"><i class="fa-solid fa-chevron-left me-1"></i>Sebelumnya</button>
                        <button type="button" ${flowStepAktif >= fl.steps.length - 1 ? 'disabled' : ''} onclick="PANDUAN.pilihStepAlur(${flowStepAktif + 1})" class="px-3 py-1.5 bg-white hover:bg-slate-100 disabled:opacity-40 border border-slate-300 rounded-lg text-xs font-bold text-slate-700">Berikutnya<i class="fa-solid fa-chevron-right ms-1"></i></button>
                    </div>
                    <button type="button" onclick="PANDUAN.bukaModul('${st.modulId}')" class="px-4 py-1.5 ${isGu ? 'bg-indigo-600 hover:bg-indigo-700' : 'bg-purple-600 hover:bg-purple-700'} text-white rounded-lg text-xs font-bold shadow-sm"><i class="fa-solid fa-book-open me-1.5"></i>Buka Panduan Lengkap Tahap Ini</button>
                </div>
            </div>
        </div>`;
    }

    function renderAksesTab(body) {
        const rl = roleLogin();
        const rows = MATRIX.map(m => {
            const isMe = rl && m.role === rl;
            const badge = ROLE_BADGE_MAP[m.role] || 'bg-slate-100 text-slate-700 border-slate-200';
            const cell = (val) => val === '—'
                ? '<span class="text-slate-300">—</span>'
                : `<span class="text-[11px] font-semibold text-slate-700">${e(val)}</span>`;
            return `<tr class="${isMe ? 'bg-emerald-50/70' : 'hover:bg-slate-50'} border-b border-slate-100">
                <td class="p-3 whitespace-nowrap">
                    <span class="px-2 py-0.5 rounded border text-[10px] font-extrabold ${badge}">${e(m.role)}</span>
                    ${isMe ? '<span class="ml-1.5 text-[9px] px-1.5 py-0.5 rounded-full bg-emerald-600 text-white font-bold">Anda</span>' : ''}
                </td>
                <td class="p-3">${cell(m.dash)}</td>
                <td class="p-3">${cell(m.gu)}</td>
                <td class="p-3">${cell(m.ls)}</td>
                <td class="p-3">${cell(m.bap)}</td>
                <td class="p-3">${cell(m.pb)}</td>
                <td class="p-3">${cell(m.rls)}</td>
                <td class="p-3">${cell(m.arsip)}</td>
                <td class="p-3">${cell(m.master)}</td>
            </tr>`;
        }).join('');

        body.innerHTML = `<div class="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 table-scroll">
            <div>
                <h3 class="text-base font-extrabold text-sipd-slate">Peta Hak Akses 7 Peran (Role)</h3>
                <p class="text-xs text-slate-500 mt-0.5">Hak akses ditegakkan di server sehingga setiap peran hanya melihat menu dan tombol sesuai kewenangannya.</p>
            </div>
            <div class="overflow-x-auto border border-slate-200 rounded-xl table-scroll">
                <table class="w-full text-left border-collapse text-xs min-w-[920px]">
                    <thead class="bg-slate-100 text-slate-600 uppercase text-[10px] font-bold">
                        <tr>
                            <th class="p-3 border-b border-slate-200">Peran (Role)</th>
                            <th class="p-3 border-b border-slate-200">Dashboard</th>
                            <th class="p-3 border-b border-slate-200">SPJ GU</th>
                            <th class="p-3 border-b border-slate-200">SPJ LS</th>
                            <th class="p-3 border-b border-slate-200">Modul BAP LS</th>
                            <th class="p-3 border-b border-slate-200">Pindahbuku &amp; BKU</th>
                            <th class="p-3 border-b border-slate-200">Rekap Pencairan LS</th>
                            <th class="p-3 border-b border-slate-200">Arsip Clear</th>
                            <th class="p-3 border-b border-slate-200">Master Data</th>
                        </tr>
                    </thead>
                    <tbody class="bg-white">${rows}</tbody>
                </table>
            </div>
        </div>`;
    }

    function renderFaqTab(body) {
        const q = queryCari.toLowerCase();
        const items = FAQS.filter(f => !q || `${f.q} ${f.a}`.toLowerCase().includes(q));
        const listHtml = items.length
            ? items.map((f, i) => `<details ${i === 0 || !!q ? 'open' : ''} class="group bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                <summary class="cursor-pointer px-4 py-3 text-xs sm:text-sm font-bold text-sipd-slate flex items-center justify-between gap-3 list-none hover:bg-slate-50 select-none">
                    <span class="flex items-center gap-2.5"><span class="w-6 h-6 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-extrabold flex items-center justify-center shrink-0">${i + 1}</span><span>${e(f.q)}</span></span>
                    <i class="fa-solid fa-chevron-down text-slate-400 text-xs transition-transform group-open:rotate-180 shrink-0"></i>
                </summary>
                <div class="px-4 pb-4 pt-1 text-xs text-slate-600 leading-relaxed border-t border-slate-100 bg-slate-50/50">${e(f.a)}</div>
            </details>`).join('')
            : `<div class="text-center py-12 text-slate-400 text-xs font-medium">Tidak ada pertanyaan yang cocok dengan "${e(queryCari)}".</div>`;

        body.innerHTML = `<div class="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3 table-scroll">
            <div class="mb-2">
                <h3 class="text-base font-extrabold text-sipd-slate">Tanya Jawab &amp; Solusi Cepat (FAQ)</h3>
                <p class="text-xs text-slate-500 mt-0.5">Jawaban cepat untuk kendala yang paling sering ditemui saat memakai aplikasi.</p>
            </div>
            <div class="space-y-2.5">${listHtml}</div>
        </div>`;
    }

    function render() {
        const badge = document.getElementById('pndBadgeRoleLogin');
        const rl = roleLogin();
        if (badge) {
            if (rl) { badge.textContent = 'Login: ' + rl; badge.classList.remove('hidden'); }
            else badge.classList.add('hidden');
        }
        const clearBtn = document.getElementById('pndClearSearch');
        if (clearBtn) {
            clearBtn.classList.toggle('hidden', !queryCari);
            clearBtn.classList.toggle('flex', !!queryCari);
        }
        renderTabButtons();
        renderRoleBar();
        const body = document.getElementById('pndBody');
        if (!body) return;
        if (tabAktif === 'modul') renderModulTab(body);
        else if (tabAktif === 'alur') renderAlurTab(body);
        else if (tabAktif === 'akses') renderAksesTab(body);
        else if (tabAktif === 'faq') renderFaqTab(body);
    }

    function buka(modulAwal) {
        muatChecks();
        buatModalDom();
        const rl = roleLogin();
        // Otomatis arahkan filter ke peran user yang login (kecuali SUPER_ADMIN / belum login -> Semua)
        if (!modulAwal) {
            roleFilter = (rl && rl !== 'SUPER_ADMIN') ? rl : 'ALL';
            tabAktif = 'modul';
        } else {
            roleFilter = 'ALL';
            tabAktif = 'modul';
            modulAktif = modulAwal;
        }
        queryCari = '';
        const inp = document.getElementById('pndSearchInput');
        if (inp) inp.value = '';

        const el = document.getElementById('modalPanduan');
        el.classList.remove('hidden');
        el.classList.add('flex');
        render();
    }

    function tutup() {
        const el = document.getElementById('modalPanduan');
        if (el) { el.classList.add('hidden'); el.classList.remove('flex'); }
    }

    function setTab(t) { tabAktif = t; render(); }
    function setRole(r) { roleFilter = r; render(); }
    function pilihModul(id) { modulAktif = id; render(); }
    function bukaModul(id) { tabAktif = 'modul'; roleFilter = 'ALL'; modulAktif = id; render(); }
    function setFlow(f) { flowAktif = f; flowStepAktif = 0; render(); }
    function pilihStepAlur(idx) {
        const fl = FLOWS[flowAktif] || FLOWS.GU;
        if (idx >= 0 && idx < fl.steps.length) { flowStepAktif = idx; render(); }
    }
    function cari(val) {
        queryCari = String(val || '').trim();
        const inp = document.getElementById('pndSearchInput');
        if (inp && inp.value !== queryCari && val === '') inp.value = '';
        render();
    }
    function toggleCheck(key) {
        if (checks[key]) delete checks[key];
        else checks[key] = true;
        simpanChecks();
        render();
    }
    function resetCentang() {
        checks = {};
        simpanChecks();
        render();
        if (typeof showToast === 'function') showToast('Seluruh tanda centang panduan telah direset.', 'info', 2500);
    }
    function jalanPintasan(modId) {
        const mod = MODULES.find(m => m.id === modId);
        if (!mod || !mod.shortcut || typeof mod.shortcut.fn !== 'function') return;
        tutup();
        mod.shortcut.fn();
    }

    function cetak() {
        const mods = (roleFilter === 'ALL') ? MODULES : MODULES.filter(m => m.roles.includes(roleFilter));
        const labelRole = roleFilter === 'ALL' ? 'Semua Peran (Lengkap)' : ('Khusus Peran: ' + roleFilter);
        const ta = (typeof CONFIG !== 'undefined' && CONFIG.TAHUN_ANGGARAN) ? CONFIG.TAHUN_ANGGARAN : '2026';

        const htmlMods = mods.map((m, idx) => `
            <div class="mod">
                <h2>${idx + 1}. ${e(m.judul)}</h2>
                <div class="meta"><b>Peran terkait:</b> ${e(m.roles.join(', '))}</div>
                <p class="desc">${e(m.ringkas)}</p>
                ${m.bagian.map(b => `
                    <h3>${e(b.judul)}</h3>
                    <ol>${b.langkah.map(l => `<li><b>${e(l.judul)}:</b> ${e(l.detail).replace(/\n/g, '<br>')}</li>`).join('')}</ol>
                `).join('')}
                ${(m.tips && m.tips.length) ? `<div class="tips"><b>Catatan Penting:</b><ul>${m.tips.map(t => `<li>${e(t)}</li>`).join('')}</ul></div>` : ''}
            </div>`).join('');

        const win = window.open('', '_blank', 'width=920,height=780');
        if (!win) {
            if (typeof showToast === 'function') showToast('Pop-up diblokir browser. Izinkan pop-up untuk mencetak panduan.', 'warning');
            return;
        }
        win.document.write(`<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8"><title>Panduan ERP SPJ DISPERKIMTAN</title>
        <style>
            @page { size: A4 portrait; margin: 15mm; }
            body { font-family: Arial, Helvetica, sans-serif; color: #1e293b; font-size: 11px; line-height: 1.5; margin: 0; padding: 16px; }
            .no-print { text-align: right; margin-bottom: 12px; }
            .no-print button { padding: 8px 16px; background: #101D38; color: #fff; border: none; border-radius: 6px; font-weight: bold; cursor: pointer; font-size: 12px; }
            @media print { .no-print { display: none; } body { padding: 0; } }
            .kop { border-bottom: 3px double #101D38; padding-bottom: 8px; margin-bottom: 14px; text-align: center; }
            .kop h1 { margin: 0; font-size: 15px; color: #101D38; }
            .kop p { margin: 3px 0 0; font-size: 11px; color: #475569; }
            .mod { margin-bottom: 18px; page-break-inside: avoid; border-bottom: 1px solid #e2e8f0; padding-bottom: 12px; }
            h2 { font-size: 13px; color: #101D38; margin: 0 0 4px; background: #f1f5f9; padding: 5px 8px; border-left: 4px solid #059669; }
            h3 { font-size: 11.5px; color: #0f172a; margin: 8px 0 4px; }
            .meta { font-size: 10px; color: #475569; margin: 4px 0; }
            .desc { margin: 4px 0 6px; color: #334155; }
            ol { margin: 4px 0 8px 18px; padding: 0; }
            ol li { margin-bottom: 4px; }
            .tips { background: #fffbeb; border: 1px solid #fde68a; padding: 7px 10px; border-radius: 5px; margin-top: 6px; font-size: 10.5px; }
            .tips ul { margin: 4px 0 0 16px; padding: 0; }
        </style></head><body>
            <div class="no-print"><button onclick="window.print()">Cetak / Simpan PDF (A4)</button></div>
            <div class="kop">
                <h1>PANDUAN PENGGUNAAN SISTEM ERP SPJ GU &amp; LS</h1>
                <p>DINAS PERUMAHAN RAKYAT, KAWASAN PERMUKIMAN, DAN PERTANAHAN KABUPATEN BLITAR &middot; TA ${e(String(ta))}</p>
                <p><b>${e(labelRole)}</b></p>
            </div>
            ${htmlMods}
        </body></html>`);
        win.document.close();
    }

    return { buka, tutup, setTab, setRole, pilihModul, bukaModul, setFlow, pilihStepAlur, cari, toggleCheck, resetCentang, jalanPintasan, cetak };
})();
