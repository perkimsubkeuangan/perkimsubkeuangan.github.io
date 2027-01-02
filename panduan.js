// ============================================================================
// FILE 6/6: panduan.js  (Pusat Panduan Interaktif, Bagan Alur SVG & FAQ — v97)
// Diselaraskan penuh dengan Arsitektur Supabase + Drive Bridge + Lonceng 7 Role
// ============================================================================
const PANDUAN = (() => {
    const VERSI_PANDUAN = 'v10.3 FINAL • TA 2027 (SIPD Biru Cerah · Pohon DPA · Paket 3B)';
    let modalDibuat = false;
    let tabAktif = 'modul';
    let roleFilter = 'ALL';
    let modulAktifId = 'mulai';
    let baganAktifId = 'gu';
    let simpulBaganAktif = '';
    let kataCari = '';

    const SEMUA_ROLE = [
        { id: 'ALL', label: 'Semua Peran' },
        { id: 'PPTK', label: 'PPTK' },
        { id: 'STAFF_PPK', label: 'Staff PPK' },
        { id: 'VERIFIKATOR', label: 'Verifikator' },
        { id: 'BENDAHARA', label: 'Bendahara' },
        { id: 'STAFF_KEUANGAN', label: 'Staf Keuangan' },
        { id: 'PIMPINAN', label: 'Pimpinan' },
        { id: 'SUPER_ADMIN', label: 'Super Admin' }
    ];

    const MODUL_DATA = [
        {
            id: 'mulai',
            judul: '1. Masuk, Navigasi & Notifikasi Lonceng',
            singkat: 'Login, Lupa Password OTP, Lonceng Notifikasi, Esc & Refresh',
            ikon: 'fa-solid fa-compass',
            warna: 'emerald',
            roles: ['PPTK', 'STAFF_PPK', 'VERIFIKATOR', 'BENDAHARA', 'STAFF_KEUANGAN', 'PIMPINAN', 'SUPER_ADMIN'],
            ringkas: 'Cara masuk aplikasi, memakai Lonceng Notifikasi untuk semua peran, pintasan tombol Esc, dan menjaga posisi halaman saat refresh.',
            shortcut: { label: 'Buka Profil & Akun Saya', roles: ['PPTK', 'STAFF_PPK', 'VERIFIKATOR', 'BENDAHARA', 'STAFF_KEUANGAN', 'PIMPINAN', 'SUPER_ADMIN'], aksi: "PANDUAN.tutup(); bukaModalAkunSaya('profil');" },
            bagian: [
                {
                    judul: 'Masuk & Pengamanan Akun',
                    langkah: [
                        { id: 'm1', judul: 'Pilih Tahun Anggaran & Login', detail: 'Pilih Tahun Anggaran aktif (TA 2027), masukkan Username/NIP dan Kata Sandi. Sesi otomatis tersimpan aman di database Supabase (berlaku 6 jam).' },
                        { id: 'm2', judul: 'Lupa Password Mandiri via OTP Email', detail: 'Jika lupa sandi, klik "Lupa kata sandi?" di layar login untuk menerima kode OTP 6 digit di email terdaftar (berlaku 10 menit). Akun SUPER_ADMIN tidak dapat direset via OTP demi keamanan.' },
                        { id: 'm3', judul: 'Salah Password 5x (Jeda 15 Menit)', detail: 'Demi keamanan brute-force, salah sandi 5 kali berturut-turut memicu jeda 15 menit. Jika mendesak, minta SUPER_ADMIN menekan tombol Buka Kunci Login (ikon gembok terbuka) di Pengaturan Master.' },
                        { id: 'm4', judul: 'Lengkapi Email & Ganti Password Berkala', detail: 'Buka menu Profil (pojok kanan atas) → Profil & Akun Saya. Pastikan alamat email aktif terisi untuk menerima notifikasi status SPJ, lampiran Bukti PB Sah, dan OTP reset sandi.' }
                    ]
                },
                {
                    judul: 'Lonceng Notifikasi, Pintasan Esc & Refresh',
                    langkah: [
                        { id: 'm5', judul: 'Pantau Lonceng Notifikasi (Semua 7 Peran)', detail: 'Ikon Lonceng di pojok kanan atas menampilkan angka merah untuk antrean/perubahan status yang relevan dengan peran Anda (diperbarui otomatis tiap 2 menit tanpa memakai kuota email). Klik item untuk langsung melompat ke Detail SPJ atau modul terkait.' },
                        { id: 'm6', judul: 'Aktifkan Notif Desktop (Opsional)', detail: 'Di dalam panel Lonceng, aktifkan tombol "Notif Desktop" agar muncul pemberitahuan singkat di pojok layar komputer saat ada tugas baru.' },
                        { id: 'm7', judul: 'Gunakan Tombol Esc & Refresh Aman', detail: 'Tekan tombol Esc pada keyboard untuk menutup pop-up paling atas secara berurutan (otomatis dikunci saat proses simpan/unggah berlangsung). Saat menekan F5 atau Ctrl+Shift+R, aplikasi langsung kembali ke menu dan sub-tab terakhir yang sedang Anda buka tanpa berkedip ke layar login.' }
                    ]
                }
            ],
            tips: [
                'Setelah ada pembaruan aplikasi, cukup tekan Ctrl + Shift + R satu kali agar browser memuat versi terbaru.',
                'Gunakan tombol "Tandai Semua Dibaca" di panel Lonceng untuk merapikan angka notifikasi.'
            ]
        },
        {
            id: 'spj_gu',
            judul: '2. Pengajuan & Upload SPJ GU (PPTK)',
            singkat: 'Input NPD, Upload ≤ 10 MB & Google Form > 10 MB',
            ikon: 'fa-solid fa-file-invoice-dollar',
            warna: 'indigo',
            roles: ['PPTK', 'SUPER_ADMIN'],
            ringkas: 'Alur pembuatan pengajuan SPJ Ganti Uang (GU), pengunggahan 2 slot berkas, dan pemantauan status hingga cair.',
            shortcut: { label: 'Buka Form Buat SPJ Baru', roles: ['PPTK', 'SUPER_ADMIN'], aksi: "PANDUAN.tutup(); bukaFormSpjBaru();" },
            bagian: [
                {
                    judul: 'Membuat Pengajuan SPJ GU',
                    langkah: [
                        { id: 'gu1', judul: 'Klik "Buat SPJ Baru" di Sidebar', detail: 'Pilih Jenis Surat = GU, isi Tanggal Pengajuan, Nomor NPD SIPD lengkap (bulan & tahun di akhir nomor NPD dipakai sistem untuk menghitung triwulan Pagu), Program, Kegiatan, Sub Kegiatan, Nominal, dan Uraian.' },
                        { id: 'gu2', judul: 'Unggah 2 Slot Berkas Lampiran', detail: 'Setelah tersimpan, unggah berkas ke slot "1. Dokumen Keuangan" dan "2. Dokumen SPJ GU". File ≤ 10 MB (PDF/JPG/PNG) bisa langsung lewat tombol "Upload Langsung".' },
                        { id: 'gu3', judul: 'Berkas > 10 MB via Google Form (Auto-Refresh)', detail: 'Untuk file di atas 10 MB, klik "Via Google Form (> 10 MB)". Kolom ID PENGAJUAN sudah terisi otomatis — jangan diubah. Cukup unggah file yang diperlukan lalu Submit; saat kembali ke tab aplikasi, berkas otomatis tampil tanpa perlu Refresh manual.' },
                        { id: 'gu4', judul: 'Hapus File Salah Sebelum Diverifikasi', detail: 'Selama status masih BELUM_DIPROSES, jika salah unggah file, klik ikon tempat sampah merah untuk memindahkannya ke Trash Drive, lalu tombol Upload akan muncul kembali.' }
                    ]
                },
                {
                    judul: 'Menerima Bukti Pemindahbukuan (PB Sah)',
                    langkah: [
                        { id: 'gu5', judul: 'Unduh Bukti PB Tanpa Akses Google Drive', detail: 'Saat Bendahara menyelesaikan PB (status SUDAH DIPINDAHBUKUKAN), file scan Bukti PB Sah otomatis dikirim sebagai lampiran (attachment) langsung ke email PPTK, dan dapat diunduh kapan saja lewat tombol "Lihat / Unduh Bukti PB" di Detail SPJ tanpa perlu izin akses Google Drive.' }
                    ]
                }
            ],
            tips: [
                'Folder Google Drive ARSIP SPJ 2027 bersifat privat (Restricted) khusus Staf Keuangan — PPTK tidak perlu meminta akses Drive untuk mengunduh Bukti PB.',
                'Pastikan bulan dan tahun pada akhiran Nomor NPD sesuai Tahun Anggaran aktif (mis. .../1/2027) agar realisasi Pagu terbaca akurat.'
            ]
        },
        {
            id: 'bap_ls',
            judul: '3. Modul BAP LS & Pengajuan SPJ LS',
            singkat: 'Buat BAP 5 Tahap, Master PPK/DPA/SPD, Cetak A4 Instan & Ajukan LS',
            ikon: 'fa-solid fa-print',
            warna: 'blue',
            roles: ['STAFF_PPK', 'PPTK', 'VERIFIKATOR', 'BENDAHARA', 'SUPER_ADMIN'],
            ringkas: 'Pembuatan Berita Acara Pembayaran (BAP) LS dengan cetak A4 instan, pengaturan Master PPK/DPA/SPD, hingga pengajuan SPJ LS.',
            shortcut: { label: 'Buka Modul BAP LS', roles: ['STAFF_PPK', 'PPTK', 'VERIFIKATOR', 'BENDAHARA', 'SUPER_ADMIN'], aksi: "PANDUAN.tutup(); setJenisTampilan('BAP');" },
            bagian: [
                {
                    judul: 'Menyiapkan Master & Membuat BAP LS',
                    langkah: [
                        { id: 'bap1', judul: 'Cek Master PPK / DPA / SPD Tahun Berjalan', detail: 'SUPER_ADMIN / STAFF_PPK memastikan Nama/NIP/Pangkat PPK, Nomor & Tanggal DPA, serta SPD TW I–IV pada tombol "Master PPK / DPA / SPD" sudah sesuai Tahun Anggaran 2027.' },
                        { id: 'bap2', judul: 'Input BAP Baru Sesuai Tahap', detail: 'Pilih tahap (UM / I(100) / 100 / UM JASA / 100 JASA) serta Kualifikasi SBU & Tarif PPh (PP 9/2022: 1,75% / 2,65% / 4% Fisik, 3,5% / 6% Konsultansi, 2% PPh 23). Pratinjau menampilkan DPP Dasar PPh, DPP Nilai Lain (11/12) & PPN 12% (PMK 131/2024). Khusus akhir tahun bila Jaminan Pemeliharaan belum terbit, centang "Jaminan Pemeliharaan Menyusul" — Nomor & Tanggal BAP dikosongkan tanpa memakai register dan tombol SETUJUI Verifikator otomatis terkunci sampai jaminan dilengkapi.' },
                        { id: 'bap3', judul: 'Preview & Cetak BAP A4 Instan', detail: 'Klik "Preview / Cetak" untuk langsung melihat dokumen BAP 2 halaman A4 dalam format resmi dinas (kop lengkap, Romawi I–V, tabel Rekapitulasi, dan tanda tangan sejajar). Klik Cetak / Simpan PDF langsung dari browser tanpa jeda tunggu.' }
                    ]
                },
                {
                    judul: 'Mengajukan SPJ LS dari BAP',
                    langkah: [
                        { id: 'bap4', judul: 'Tarik Data BAP ke Form SPJ LS', detail: 'PPTK membuka Buat SPJ Baru → Jenis = LS → pilih BAP yang sudah dibuat (atau klik tombol "Ajukan SPJ LS" pada baris BAP). Nomor Kontrak, Penyedia, Tahap, dan Nominal Pembayaran BAP Ini otomatis terkunci dari server.' },
                        { id: 'bap5', judul: 'Unggah 2 Slot Berkas LS & Cetak Antrean', detail: 'Unggah berkas ke slot "1. Kwitansi" dan "2. Berkas Pencairan LS" (≤ 10 MB langsung atau > 10 MB via Google Form LS). Simpan/cetak Nomor Antrean LS (LS-0001 dst.) sebagai bukti pengajuan.' }
                    ]
                }
            ],
            tips: [
                'Realisasi Pagu untuk SPJ LS dihitung berdasarkan Tanggal Pengajuan dan mulai mengurangi Pagu segera setelah status berubah menjadi DISETUJUI.',
                'Jika ada pengajuan dengan tanggal di luar TA aktif, banner peringatan kuning akan tampil di bawah grafik Dashboard.'
            ]
        },
        {
            id: 'verif_revisi',
            judul: '4. Verifikasi & Alur Revisi Auto-Swap',
            singkat: 'Periksa Berkas, Catatan Revisi, Ganti File & Edit Data Teks',
            ikon: 'fa-solid fa-clipboard-check',
            warna: 'amber',
            roles: ['VERIFIKATOR', 'BENDAHARA', 'PPTK', 'SUPER_ADMIN'],
            ringkas: 'Standar pemeriksaan SPJ oleh Verifikator serta mekanisme perbaikan berkas (Auto-Swap) dan perbaikan teks oleh PPTK.',
            shortcut: { label: 'Buka Dashboard SPJ', roles: ['VERIFIKATOR', 'BENDAHARA', 'PPTK', 'SUPER_ADMIN'], aksi: "PANDUAN.tutup(); setJenisTampilan('ALL');" },
            bagian: [
                {
                    judul: 'Pemeriksaan oleh Verifikator (PPK-SKPD)',
                    langkah: [
                        { id: 'ver1', judul: 'Saring Antrean Verifikasi', detail: 'Gunakan Lonceng Notifikasi atau filter status BELUM_DIPROSES / SUDAH_REVISI, lalu klik Detail untuk memeriksa kelengkapan "1. Dokumen Keuangan / Kwitansi" dan "2. Dokumen SPJ GU / Berkas Pencairan LS".' },
                        { id: 'ver2', judul: 'Tentukan Keputusan (SETUJUI / REVISI / TOLAK)', detail: 'Klik SETUJUI bila lengkap, atau REVISI / TOLAK disertai catatan rincian kesalahan. Email pemberitahuan otomatis terkirim ke PPTK beserta Lonceng Notifikasi di web.' }
                    ]
                },
                {
                    judul: 'Perbaikan oleh PPTK (Berkas maupun Data Teks)',
                    langkah: [
                        { id: 'ver3', judul: 'Revisi Berkas (Auto-Swap Otomatis)', detail: 'Saat status REVISI, tombol di panel Lampiran Berkas Final berubah menjadi "Revisi Langsung" dan "Revisi via Google Form". Begitu berkas baru diunggah, berkas lama otomatis dipindahkan ke "3. Riwayat Versi Lama / Revisi" dan folder Revisi/ di Drive.' },
                        { id: 'ver4', judul: 'Revisi Data Teks Saja -> Otomatis SUDAH_REVISI', detail: 'Jika Verifikator hanya meminta koreksi teks (mis. salah ketik No. NPD, nominal, atau uraian) tanpa ganti PDF, PPTK cukup klik "EDIT DATA TEKS" → Simpan. Status otomatis berubah ke SUDAH_REVISI dan Verifikator langsung menerima notifikasi email & lonceng.' },
                        { id: 'ver5', judul: 'Catatan Verifikator Tetap Tampil untuk Acuan', detail: 'Selama status SUDAH_REVISI, catatan revisi terakhir dari Verifikator tetap ditampilkan di panel kanan bawah agar PPTK maupun Verifikator mudah mengecek ulang poin perbaikannya.' }
                    ]
                }
            ],
            tips: [
                'Pada status REVISI / SUDAH_REVISI, ikon hapus berkas disembunyikan dari PPTK demi menjaga keutuhan jejak audit; gunakan tombol Revisi untuk mengganti berkas.',
                'Verifikator langsung menerima email "Revisi Masuk — Perlu Cek Ulang" baik dari upload langsung, Google Form, maupun Edit Data Teks.'
            ]
        },
        {
            id: 'pindahbuku',
            judul: '5. Modul Pindahbuku, BKU, Kwitansi & Pajak GU',
            singkat: 'Draft PB, No. SPJ Manual, Cetak PB & Verif A4, Upload Bukti Sah',
            ikon: 'fa-solid fa-money-bill-transfer',
            warna: 'cyan',
            roles: ['BENDAHARA', 'VERIFIKATOR', 'PIMPINAN', 'SUPER_ADMIN'],
            ringkas: 'Pembuatan Surat Permohonan Pemindah Bukuan Dana (SPJ GU maupun Non-SPJ), cetak format resmi dinas, dan sinkronisasi otomatis ke BKU, Kwitansi & Pajak.',
            shortcut: { label: 'Buka Pindahbuku & BKU', roles: ['BENDAHARA', 'VERIFIKATOR', 'PIMPINAN', 'SUPER_ADMIN'], aksi: "PANDUAN.tutup(); setJenisTampilan('PB');" },
            bagian: [
                {
                    judul: 'Membuat & Mencetak Surat PB + Lembar Verifikasi',
                    langkah: [
                        { id: 'pb1', judul: 'Buat Draft dari Antrean SPJ GU atau PB Non-SPJ', detail: 'Buka sub-tab "Antrean Siap PB" untuk menarik SPJ GU (DISETUJUI) maupun SPJ LS Bendahara (CAIR_SP2D), atau klik "+ Buat PB Non-SPJ" untuk Gaji, TPP, dan THR (memakai nomor urut PB yang sama agar nomor ke Bank Jatim tidak loncat).' },
                        { id: 'pb2', judul: 'Isi No. SPJ (Opsional) & Rincian Penerima', detail: 'Isi rincian penerima & pilih skema pajak terkini: PPh 21 ASN Gol I–IV (0%/5%/15%), PPh 21 Bukan Pegawai 2,5% (PP 58/2023), PPh 23 2%, PBJT Mamin Daerah 10%, atau PPN 12%×11/12 + PPh 22 (PMK 131/2024). Biaya transfer antarbank (Rp 2.900 selain Bank Jatim) otomatis tercantum dengan catatan transparan pada cetakan Surat PB A4.' },
                        { id: 'pb3', judul: 'Cetak Surat PB & Lembar Verifikasi (A4)', detail: 'Klik tombol "PB" untuk mencetak Surat Permohonan Pemindah Bukuan Dana (header Potongan 2 tingkat + Lembar 1–4) dan tombol "Verif" untuk mencetak Lembar Verifikasi SPJ sesuai template resmi dinas.' }
                    ]
                },
                {
                    judul: 'Menyelesaikan PB (Gerbang Upload Bukti Bank Sah)',
                    langkah: [
                        { id: 'pb4', judul: 'Upload Scan Bukti PB Bertandatangan & Stempel Bank', detail: 'Setelah diproses Bank Jatim, klik "Upload Bukti", pilih Tanggal Cair (selaraskan dengan tanggal tanda terima kwitansi fisik) dan file scan (≤ 10 MB). Sistem menjalankan 4 otomatisasi sekaligus: (1) Status SPJ menjadi SUDAH DIPINDAHBUKUKAN + kirim email & lampiran Bukti PB, (2) Catat BKU (seimbang untuk LS Bendahara/Non-SPJ & terkunci permanen), (3) Buat Rekap Kwitansi GU, dan (4) Memecah otomatis Pajak Pusat (NTPN) vs PBJT Daerah (No. STS Kas Daerah).' },
                        { id: 'pb5', judul: 'Ekspor Excel BKU, PB, Kwitansi & Pajak', detail: 'Gunakan tombol Export Excel pada masing-masing sub-tab untuk mengunduh laporan siap pakai (termasuk kolom No. SPJ dan No. NPD pada Daftar PB).' }
                    ]
                }
            ],
            tips: [
                'Jika scan Bukti PB yang diunggah salah halaman, Bendahara dapat memakai tombol ikon putar (Ganti File Scan Bukti Sah) tanpa menggandakan catatan BKU/Kwitansi/Pajak.',
                'Untuk Gaji/TPP/THR yang hanya lewat rekening bendahara, aktifkan centang "Numpang Lewat BKU" agar tercatat masuk & keluar seimbang.'
            ]
        },
        {
            id: 'rekap_arsip',
            judul: '6. Rekap Pencairan LS & Arsip SPJ Clear',
            singkat: 'Isi No. SPM LS, Pengarsipan Nomor Ordner & Unduh Berkas Final',
            ikon: 'fa-solid fa-box-archive',
            warna: 'sky',
            roles: ['STAFF_KEUANGAN', 'BENDAHARA', 'VERIFIKATOR', 'PIMPINAN', 'SUPER_ADMIN'],
            ringkas: 'Monitoring No. SPM pada kontrak LS disetujui serta pusat pengarsipan berkas final (GU & LS) oleh Staf Keuangan.',
            shortcut: { label: 'Buka Arsip SPJ Clear', roles: ['STAFF_KEUANGAN', 'VERIFIKATOR', 'BENDAHARA', 'PIMPINAN', 'SUPER_ADMIN'], aksi: "PANDUAN.tutup(); setJenisTampilan('ARSIP');" },
            bagian: [
                {
                    judul: 'Rekap Pencairan LS (SPM: Staf PPK/Bendahara · SP2D: +Staf Keuangan)',
                    langkah: [
                        { id: 'ra1', judul: 'Lengkapi Nomor SPM UM & SPM Termin', detail: 'Buka menu "Rekap Pencairan LS". Pengajuan LS berstatus DISETUJUI (baik BAP >50 Jt maupun Non-BAP ≤50 Jt) otomatis tampil. Staf PPK / Bendahara mengisi No. & Tgl SPM (status PROSES_SPM), lalu Bendahara / Staf Keuangan / Staf PPK mengisi No. & Tgl SP2D (status CAIR_SP2D — sah mengurangi Pagu & masuk Arsip/Antrean PB).' }
                    ]
                },
                {
                    judul: 'Kelengkapan SPP/SPM Luar SIPD (Staf PPK & Verifikator/Bendahara Gaji)',
                    langkah: [
                        { id: 'ra_dspm1', judul: 'Input Sekali No. & Tgl SPM -> Cetak 4 Dokumen A4', detail: 'Buka menu "Kelengkapan SPP/SPM". Staf PPK mengelola semua jenis (UP, GU, LS, GD); Verifikator (yang merangkap Bendahara Gaji) dapat mengelola khusus jenis GD (Gaji/TPP/THR) serta melihat/mencetak semua jenis lainnya. Cukup input No. & Tgl SPM maka No. SPP, No. SPTJM SPP, dan No. SKPPD terisi otomatis dan siap cetak Paket 3-in-1 (SPTJM + SKPPD + Checklist 18 Varian) serta Rekapitulasi SPM.' }
                    ]
                },
                {
                    judul: 'Arsip SPJ Clear (Staf Keuangan)',
                    langkah: [
                        { id: 'ra2', judul: 'Unduh Berkas Final & Catat Nomor Ordner', detail: 'Buka menu "Arsip SPJ Clear". Seluruh SPJ Clear (GU & LS Bendahara Selesai PB serta LS Pihak Ketiga Cair SP2D) berkumpul di satu tabel. Khusus LS ber-BAP, centang konfirmasi bahwa scan/berkas fisik BAP bertanda tangan basah/TTE & bermeterai telah masuk arsip (UU 43/2009), lalu catat Nomor Ordner fisik.' }
                    ]
                }
            ],
            tips: [
                'Folder ARSIP SPJ 2027 di Google Drive tetap berstatus Restricted (khusus Gmail Staf Keuangan, Verifikator, Bendahara, dan Admin yang di-Share).',
                'Tombol "Bukti PB" pada tabel Arsip SPJ Clear memakai jalur proxy aman sehingga tetap terbuka meski browser sedang memakai akun Gmail lain.'
            ]
        },
        {
            id: 'admin_master',
            judul: '7. Pengaturan Master, Pagu & Backup (Admin)',
            singkat: 'Atur Pagu, Akun & Buka Kunci Login, Master BAP, Backup .xlsx',
            ikon: 'fa-solid fa-shield-halved',
            warna: 'slate',
            roles: ['SUPER_ADMIN'],
            ringkas: 'Pengelolaan data master, keamanan akun login, pengaturan Pagu anggaran tahunan/triwulan, audit log, dan backup Excel penuh.',
            shortcut: { label: 'Buka Pengaturan Master', roles: ['SUPER_ADMIN'], aksi: "PANDUAN.tutup(); bukaPanelAdmin('akun');" },
            bagian: [
                {
                    judul: 'Manajemen Akun & Keamanan',
                    langkah: [
                        { id: 'adm1', judul: 'Kelola Akun, Audit Password & Buka Kunci Login', detail: 'Di Pengaturan Master → Akun Login, admin dapat menambah/edit akun, menjalankan "Audit Password" untuk mendeteksi sandi lemah, menguji kecocokan sandi (ikon kunci), mencabut sesi paksa, serta menekan tombol "Buka Kunci Login" (ikon gembok terbuka) untuk mereset jeda 15 menit salah password.' },
                        { id: 'adm2', judul: 'Kelola Master Penyedia, Referensi & Pejabat PB', detail: 'Perubahan nama Program/Kegiatan/Sub Kegiatan dengan opsi sinkronisasi aktif otomatis memperbarui baris SPJ/BAP sekaligus merapikan nama folder di Google Drive.' }
                    ]
                },
                {
                    judul: 'Pagu Anggaran, Master BAP & Backup Lengkap',
                    langkah: [
                        { id: 'adm3', judul: 'Atur Pagu Anggaran 2027', detail: 'Klik menu "Atur Pagu Anggaran" di sidebar kiri (atau tombol "Atur Pagu" di kartu grafik) untuk mengatur Pagu Tahunan dan Triwulan I–IV.' },
                        { id: 'adm4', judul: 'Unduh Backup Excel (.xlsx) Rutin', detail: 'Klik tombol "Backup Excel (.xlsx)" di sidebar kiri untuk mengunduh cadangan lengkap multi-sheet seluruh tabel (termasuk Kelengkapan SPP/SPM & Rekap SPM). Pembatalan transaksi yang sudah terproses/terregister memakai mekanisme VOID (DIBATALKAN) dengan alasan tercatat demi audit SPIP; hanya SPJ BELUM_DIPROSES dan Draf BAP tanpa nomor register yang boleh dihapus permanen.' }
                    ]
                }
            ],
            tips: [
                'Lakukan Backup Excel (.xlsx) minimal sebulan sekali atau sebelum melakukan pembersihan/penutupan tahun anggaran.',
                'Data transaksi tersimpan permanen di PostgreSQL Supabase dan arsip dokumen tersimpan di Google Drive 15 GB akun keuangan.'
            ]
        }
    ];

    const BAGAN_DATA = {
        gu: {
            judul: 'Alur SPJ GU (Ganti Uang)',
            sub: 'Dari input NPD oleh PPTK hingga pemindahbukuan Bank Jatim dan pengarsipan Ordner.',
            simpul: [
                { id: 'g1', x: 30,  y: 95,  w: 155, h: 74, tipe: 'box', warna: '#4f46e5', judul: '1. Input SPJ GU', peran: 'PPTK', status: 'BELUM_DIPROSES', modul: 'spj_gu', detail: 'PPTK mengisi Nomor NPD, Program/Kegiatan/Sub Kegiatan, nominal, dan mengunggah 1. Dokumen Keuangan serta 2. Dokumen SPJ GU (≤10 MB langsung atau >10 MB via Google Form). Email & Lonceng langsung masuk ke Verifikator.' },
                { id: 'g2', x: 245, y: 80,  w: 150, h: 104, tipe: 'diamond', warna: '#d97706', judul: '2. Verifikasi', peran: 'VERIFIKATOR (PPK-SKPD)', status: 'Cek Berkas', modul: 'verif_revisi', detail: 'Verifikator memeriksa kelengkapan berkas & kesesuaian nominal. Keputusan bercabang: REVISI (kembali ke PPTK), DITOLAK (selesai/tidak dihitung pagu), atau DISETUJUI (lanjut ke Antrean PB).' },
                { id: 'g3', x: 245, y: 235, w: 155, h: 70, tipe: 'box', warna: '#0284c7', judul: 'Revisi Auto-Swap', peran: 'PPTK', status: 'REVISI → SUDAH_REVISI', modul: 'verif_revisi', detail: 'PPTK mengunggah file pengganti (file lama otomatis pindah ke folder Revisi/ & Riwayat) atau menyimpan Edit Data Teks. Status otomatis berubah ke SUDAH_REVISI dan Verifikator langsung mendapat email & lonceng cek ulang.' },
                { id: 'g4', x: 455, y: 95,  w: 160, h: 74, tipe: 'box', warna: '#0891b2', judul: '3. Draft & Cetak PB', peran: 'BENDAHARA', status: 'DISETUJUI → DRAFT PB', modul: 'pindahbuku', detail: 'Bendahara menarik SPJ GU dari Antrean Siap PB, mengisi No. SPJ (opsional) & rincian penerima/pajak, lalu mencetak Surat Permohonan Pemindah Bukuan Dana & Lembar Verifikasi SPJ (A4) untuk diajukan ke Bank Jatim.' },
                { id: 'g5', x: 675, y: 95,  w: 165, h: 74, tipe: 'box', warna: '#059669', judul: '4. Upload Bukti Sah', peran: 'BENDAHARA', status: 'SUDAH DIPINDAHBUKUKAN', modul: 'pindahbuku', detail: 'Unggah scan Bukti PB berstempel bank memicu 4 otomatisasi: update status SPJ GU (mengurangi Pagu), kirim email + lampiran Bukti PB langsung ke PPTK (bisa diunduh via proxy web tanpa akses Drive), catat BKU, buat Kwitansi GU & Rekap Pajak GU.' },
                { id: 'g6', x: 675, y: 235, w: 165, h: 70, tipe: 'box', warna: '#0284c7', judul: '5. Arsip SPJ Clear', peran: 'STAFF_KEUANGAN', status: 'SUDAH_DIARSIPKAN', modul: 'rekap_arsip', detail: 'Staf Keuangan menerima notifikasi lonceng, mengunduh berkas final + Bukti PB, lalu mencatat Nomor Ordner fisik pada menu Arsip SPJ Clear.' }
            ],
            panah: [
                { dari: 'g1', ke: 'g2', label: 'Kirim' },
                { dari: 'g2', ke: 'g3', label: 'Revisi', lengkung: 'kiri' },
                { dari: 'g3', ke: 'g2', label: 'Cek Ulang', lengkung: 'kanan' },
                { dari: 'g2', ke: 'g4', label: 'Disetujui' },
                { dari: 'g4', ke: 'g5', label: 'Stempel Bank' },
                { dari: 'g5', ke: 'g6', label: 'Arsipkan' }
            ]
        },
        ls: {
            judul: 'Alur BAP LS & SPJ LS (Langsung)',
            sub: 'Terintegrasi dari Modul BAP LS (cetak A4 instan) hingga Rekap Pencairan LS dan Arsip Clear.',
            simpul: [
                { id: 'l1', x: 30,  y: 95,  w: 155, h: 74, tipe: 'box', warna: '#2563eb', judul: '1. Buat BAP LS', peran: 'STAFF_PPK / PPTK', status: 'DATA KONTRAK & BAP', modul: 'bap_ls', detail: 'Input data kontrak & tahap (UM / I(100) / 100 / UM JASA / 100 JASA). Cetak dokumen BAP resmi 2 halaman A4 secara instan memakai data Master PPK, DPA, dan SPD.' },
                { id: 'l2', x: 240, y: 95,  w: 155, h: 74, tipe: 'box', warna: '#7c3aed', judul: '2. Ajukan SPJ LS', peran: 'PPTK', status: 'BELUM_DIPROSES', modul: 'bap_ls', detail: 'Pilih Sumber LS: Kontrak BAP (>50 Jt) atau Tanpa BAP (≤50 Jt), serta Jalur LS (Pihak Ketiga atau LS Bendahara), dapat Nomor Antrean LS, lalu unggah 1. Kwitansi & 2. Berkas Pencairan LS.' },
                { id: 'l3', x: 450, y: 80,  w: 150, h: 104, tipe: 'diamond', warna: '#d97706', judul: '3. Verifikasi LS', peran: 'VERIFIKATOR (PPK-SKPD)', status: 'Cek Berkas', modul: 'verif_revisi', detail: 'Pemeriksaan berkas LS oleh Verifikator (PPK-SKPD). Jika DISETUJUI, berkas masuk ke Rekap Pencairan LS untuk proses SPM & SP2D (belum dihitung cair hingga SP2D terbit).' },
                { id: 'l4', x: 450, y: 235, w: 155, h: 70, tipe: 'box', warna: '#0284c7', judul: 'Revisi LS', peran: 'PPTK / STAFF_PPK', status: 'SUDAH_REVISI', modul: 'verif_revisi', detail: 'Perbaikan berkas Kwitansi / Berkas Pencairan LS via tombol Revisi (Auto-Swap) atau koreksi BAP/data teks, lalu otomatis masuk kembali ke antrean Verifikator.' },
                { id: 'l5', x: 665, y: 40,  w: 175, h: 70, tipe: 'box', warna: '#0d9488', judul: '4A. Proses SPM & SP2D', peran: 'STAF PPK / BENDAHARA / STAF KEU', status: 'PROSES_SPM → CAIR_SP2D', modul: 'rekap_arsip', detail: 'Staf PPK/Bendahara mencatat No. & Tgl SPM (PROSES_SPM); Bendahara/Staf Keuangan/Staf PPK mencatat No. & Tgl SP2D (CAIR_SP2D -> realisasi Pagu berkurang & LS Bendahara masuk Antrean PB).' },
                { id: 'l6', x: 665, y: 175, w: 175, h: 70, tipe: 'box', warna: '#0284c7', judul: '4B. Arsip SPJ Clear', peran: 'STAFF_KEUANGAN', status: 'SUDAH_DIARSIPKAN', modul: 'rekap_arsip', detail: 'Staf Keuangan mengunduh Kwitansi, Berkas Pencairan LS, dan mencetak PDF BAP instan dari 1 tabel lalu mencatat Nomor Ordner fisik.' }
            ],
            panah: [
                { dari: 'l1', ke: 'l2', label: 'Tarik BAP' },
                { dari: 'l2', ke: 'l3', label: 'Antrean LS' },
                { dari: 'l3', ke: 'l4', label: 'Revisi', lengkung: 'kiri' },
                { dari: 'l4', ke: 'l3', label: 'Cek Ulang', lengkung: 'kanan' },
                { dari: 'l3', ke: 'l5', label: 'Disetujui' },
                { dari: 'l3', ke: 'l6', label: 'Disetujui' }
            ]
        },
        pb: {
            judul: 'Alur PB Mandiri / Non-SPJ (Gaji, TPP, THR)',
            sub: 'Jalur khusus Bendahara di luar Data SPJ agar nomor urut surat ke Bank Jatim tetap berkesinambungan.',
            simpul: [
                { id: 'p1', x: 40,  y: 110, w: 185, h: 78, tipe: 'box', warna: '#0891b2', judul: '1. Buat PB Non-SPJ', peran: 'BENDAHARA', status: 'DRAFT PB', modul: 'pindahbuku', detail: 'Klik "+ Buat PB Non-SPJ" di Modul Pindahbuku. Isi Tanggal, No. SPJ (opsional), Uraian (mis. Gaji/TPP), centang "Numpang Lewat BKU" bila dana hanya transit, lalu isi daftar penerima & potongan.' },
                { id: 'p2', x: 295, y: 110, w: 185, h: 78, tipe: 'box', warna: '#101d38', judul: '2. Cetak Surat PB A4', peran: 'BENDAHARA', status: 'MENUNGGU_BUKTI_BANK', modul: 'pindahbuku', detail: 'Cetak Surat Permohonan Pemindah Bukuan Dana dengan penomoran urut yang menyatu dengan PB SPJ GU, mintakan tanda tangan PA & Bendahara, lalu serahkan ke Bank Jatim.' },
                { id: 'p3', x: 550, y: 110, w: 195, h: 78, tipe: 'box', warna: '#059669', judul: '3. Upload Bukti Sah', peran: 'BENDAHARA', status: 'SELESAI_PB', modul: 'pindahbuku', detail: 'Unggah scan bukti stempel bank ke folder PB_NON_SPJ di Drive. Baris otomatis masuk ke BKU (in/out seimbang bila numpang lewat) dan Rekap Pajak GU bila ada potongan pajak.' }
            ],
            panah: [
                { dari: 'p1', ke: 'p2', label: 'Simpan Draft' },
                { dari: 'p2', ke: 'p3', label: 'Stempel Bank' }
            ]
        }
    };

    const PETA_AKSES = [
        { modul: 'Dashboard & Pohon Anggaran / DPA SIPD', PPTK: 'Lihat + Ekspor', STAFF_PPK: 'Lihat + Ekspor', VERIFIKATOR: 'Penuh', BENDAHARA: 'Penuh', STAFF_KEUANGAN: 'Lihat + Ekspor', PIMPINAN: 'Penuh', SUPER_ADMIN: 'Penuh + Upload RKA' },
        { modul: 'Lonceng Notifikasi Akun (Web)', PPTK: 'Aktif', STAFF_PPK: 'Aktif', VERIFIKATOR: 'Aktif', BENDAHARA: 'Aktif', STAFF_KEUANGAN: 'Aktif', PIMPINAN: 'Aktif', SUPER_ADMIN: 'Aktif' },
        { modul: 'Buat SPJ Baru, Upload & Revisi', PPTK: 'Milik Sendiri', STAFF_PPK: '-', VERIFIKATOR: '-', BENDAHARA: '-', STAFF_KEUANGAN: '-', PIMPINAN: '-', SUPER_ADMIN: 'Semua' },
        { modul: 'Verifikasi (Setujui / Revisi / Tolak)', PPTK: '-', STAFF_PPK: '-', VERIFIKATOR: 'Penuh', BENDAHARA: 'Lihat', STAFF_KEUANGAN: '-', PIMPINAN: 'Lihat', SUPER_ADMIN: 'Lihat' },
        { modul: 'Unduh Bukti PB Sah (Proxy Aman)', PPTK: 'Milik Sendiri', STAFF_PPK: '-', VERIFIKATOR: 'Semua', BENDAHARA: 'Semua', STAFF_KEUANGAN: 'Semua', PIMPINAN: 'Semua', SUPER_ADMIN: 'Semua' },
        { modul: 'Modul BAP LS & Cetak A4 Instan', PPTK: 'Milik Sendiri', STAFF_PPK: 'Penuh', VERIFIKATOR: 'Lihat/Cetak', BENDAHARA: 'Lihat/Cetak', STAFF_KEUANGAN: 'Lihat/Cetak', PIMPINAN: 'Lihat/Cetak', SUPER_ADMIN: 'Penuh' },
        { modul: 'Master PPK / DPA / SPD (BAP)', PPTK: '-', STAFF_PPK: 'Edit', VERIFIKATOR: '-', BENDAHARA: '-', STAFF_KEUANGAN: '-', PIMPINAN: '-', SUPER_ADMIN: 'Edit' },
        { modul: 'Modul Pindahbuku, BKU, Kwt & Pajak', PPTK: '-', STAFF_PPK: '-', VERIFIKATOR: 'Lihat', BENDAHARA: 'Penuh', STAFF_KEUANGAN: '-', PIMPINAN: 'Lihat', SUPER_ADMIN: 'Penuh' },
        { modul: 'Rekap Pencairan LS (SPM & SP2D)', PPTK: '-', STAFF_PPK: 'SPM & SP2D', VERIFIKATOR: 'Lihat/Ekspor', BENDAHARA: 'Penuh', STAFF_KEUANGAN: 'Input SP2D', PIMPINAN: '-', SUPER_ADMIN: 'Penuh' },
        { modul: 'Kelengkapan SPP/SPM Luar SIPD (A4)', PPTK: '-', STAFF_PPK: 'Penuh (Semua)', VERIFIKATOR: 'Kelola GD / Lihat Lainnya', BENDAHARA: 'Lihat/Cetak', STAFF_KEUANGAN: 'Lihat/Cetak', PIMPINAN: 'Lihat/Cetak', SUPER_ADMIN: 'Penuh (Semua)' },
        { modul: 'Arsip SPJ Clear & Catat Ordner', PPTK: '-', STAFF_PPK: '-', VERIFIKATOR: 'Lihat', BENDAHARA: 'Lihat', STAFF_KEUANGAN: 'Penuh', PIMPINAN: 'Lihat', SUPER_ADMIN: 'Penuh' },
        { modul: 'Pengaturan Master 8 Sub-Menu (Paket 3B)', PPTK: '-', STAFF_PPK: 'CV & DPA BAP', VERIFIKATOR: 'CV', BENDAHARA: 'CV, Kop & Rek PB', STAFF_KEUANGAN: '-', PIMPINAN: '-', SUPER_ADMIN: 'Penuh (8 Sub-Menu)' }
    ];

    const FAQ_DATA = [
        {
            q: 'Kenapa PPTK bisa mengunduh Bukti PB padahal folder Google Drive dikunci khusus Staf Keuangan?',
            a: 'Aplikasi memakai jalur Proxy Unduh Aman melalui Drive Bridge yang memverifikasi token login Anda. PPTK hanya diizinkan mengunduh Bukti PB milik pengajuannya sendiri, sekaligus menerima file Bukti PB langsung sebagai lampiran (attachment) di email notifikasi — sehingga folder ARSIP SPJ 2027 di Google Drive tetap 100% privat (Restricted).'
        },
        {
            q: 'Mengapa cetak BAP LS sekarang sangat cepat tanpa menunggu 5–15 detik?',
            a: 'Dokumen BAP LS kini dirender langsung menjadi format resmi A4 (2 halaman) di browser menggunakan data kontrak dari database Supabase dan data PPK/DPA/SPD dari menu "Master PPK / DPA / SPD".'
        },
        {
            q: 'Jika Verifikator hanya meminta perbaikan data teks (tanpa unggah PDF baru), apakah status berubah?',
            a: 'Ya. Saat PPTK menyimpan perubahan lewat tombol "EDIT DATA TEKS" pada pengajuan berstatus REVISI, server otomatis mengubah status ke SUDAH_REVISI, mencatat riwayat log, dan mengirim notifikasi email + lonceng ke Verifikator.'
        },
        {
            q: 'Bagaimana jika berkas SPJ yang diunggah berukuran lebih dari 10 MB?',
            a: 'Gunakan tombol "Via Google Form (> 10 MB)" (atau "Revisi via Google Form" saat revisi). Kolom ID PENGAJUAN sudah terisi otomatis — jangan diubah. Setelah kirim Form dan kembali ke tab aplikasi, berkas otomatis tampil tanpa perlu Refresh manual.'
        },
        {
            q: 'Apa perbedaan kolom "No. SPJ" dan "No. NPD" saat Bendahara membuat Surat PB?',
            a: '"No. SPJ (Cetak PB, Opsional)" diisi manual oleh Bendahara (boleh dikosongkan) dan hanya dicetak pada Surat Permohonan Pemindah Bukuan Dana serta ikut diekspor di Excel Daftar PB. Sementara "No. NPD" ditarik otomatis dari SPJ GU untuk dicetak di Lembar Verifikasi SPJ dan BKU.'
        },
        {
            q: 'Mengapa SPJ LS berstatus DISETUJUI atau PROSES_SPM belum mengurangi Total Cair Pagu?',
            a: 'Sesuai Permendagri 77/2020 & PP 71/2010 (SAP), belanja LS baru sah diakui sebagai realisasi cair setelah SP2D diterbitkan oleh BKAD. Begitu Bendahara, Staf Keuangan, atau Staf PPK mencatat No. & Tgl SP2D (status CAIR_SP2D), angka Total Cair Dashboard otomatis bertambah berdasarkan Tanggal SP2D.'
        },
        {
            q: 'Mengapa tombol SETUJUI Verifikator terkunci pada SPJ LS akhir tahun?',
            a: 'BAP terkait masih berstatus Draf Akhir Tahun (Jaminan Pemeliharaan Menyusul — Nomor & Tanggal BAP belum terbit). Verifikator tetap bisa memeriksa berkas/meminta REVISI, tetapi tombol SETUJUI baru terbuka otomatis setelah Staf PPK melengkapi Jaminan Pemeliharaan & Tanggal BAP di Modul BAP LS.'
        },
        {
            q: 'Apa bedanya Hapus Permanen dan Batalkan (Void) bagi Super Admin?',
            a: 'Hapus Permanen hanya diizinkan untuk SPJ berstatus BELUM_DIPROSES (belum diverifikasi/tanpa SPM) dan Draf BAP tanpa nomor register. Transaksi yang sudah masuk verifikasi atau BAP yang sudah memiliki Nomor Register wajib memakai mekanisme VOID (DIBATALKAN) dengan alasan tercatat agar urutan register tidak melompat dan jejak audit tetap utuh.'
        },
        {
            q: 'Apakah Lonceng Notifikasi memakan kuota email Gmail 100/hari atau penyimpanan Supabase?',
            a: 'Tidak sama sekali (0 email dan 0 byte storage Supabase). Lonceng Notifikasi membaca langsung data antrean aktif untuk seluruh 7 peran, sedangkan pengiriman email Gmail difokuskan secara hemat kuota untuk PPTK (status & Bukti PB) dan Verifikator (SPJ baru & revisi masuk).'
        },
        {
            q: 'Pegawai salah password 5 kali lalu terkena jeda 15 menit, bagaimana cara membukanya?',
            a: 'SUPER_ADMIN dapat membuka Pengaturan Master → Akun Login, lalu klik tombol ikon gembok terbuka (Buka Kunci Login) pada baris akun pegawai tersebut. Hitungan gagal login langsung direset ke 0 sehingga pegawai bisa masuk kembali saat itu juga.'
        },
        {
            q: 'Apakah data perlu menunggu cache 10 menit seperti sistem lama?',
            a: 'Tidak. Sistem kini berjalan di atas database PostgreSQL Supabase sehingga seluruh perubahan data (SPJ, BAP, Pindahbuku, Pagu, dan Akun) langsung tersimpan dan terbaca real-time.'
        }
    ];

    function esc(s) {
        return String(s === null || s === undefined ? '' : s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function kunciCentang() {
        const u = (typeof sesiAktif !== 'undefined' && sesiAktif.username) ? sesiAktif.username : 'tamu';
        return 'erp_panduan_chk_v97_' + u;
    }
    function bacaCentang() {
        try { return JSON.parse(localStorage.getItem(kunciCentang()) || '{}') || {}; } catch (e) { return {}; }
    }
    function simpanCentang(obj) {
        try { localStorage.setItem(kunciCentang(), JSON.stringify(obj || {})); } catch (e) {}
    }

    function buatModalDom() {
        if (modalDibuat && document.getElementById('modalPanduan')) return;
        const wrap = document.createElement('div');
        wrap.id = 'modalPanduan';
        wrap.className = 'fixed inset-0 bg-sipd-navy/70 backdrop-blur-sm z-[450] hidden items-center justify-center p-2 sm:p-4 overflow-y-auto';
        wrap.addEventListener('click', (ev) => { if (ev.target === wrap) tutup(); });
        wrap.innerHTML = `
        <div class="bg-white rounded-xl shadow-2xl max-w-6xl w-full h-[92vh] sm:h-[88vh] flex flex-col overflow-hidden border border-slate-200 my-auto">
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
                        <p class="text-[11px] text-slate-300 mt-0.5 truncate">${VERSI_PANDUAN} &middot; DISPERKIMTAN Kab. Blitar</p>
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

            <div class="bg-slate-50 border-b border-slate-200 px-4 sm:px-6 py-2.5 flex flex-col md:flex-row md:items-center justify-between gap-2.5 shrink-0">
                <div class="flex items-center gap-1.5 overflow-x-auto pb-0.5 md:pb-0">
                    <button type="button" id="pndTab-modul" onclick="PANDUAN.setTab('modul')" class="pnd-tab-btn px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors flex items-center gap-1.5"><i class="fa-solid fa-list-check"></i> Panduan Modul</button>
                    <button type="button" id="pndTab-alur"  onclick="PANDUAN.setTab('alur')"  class="pnd-tab-btn px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5"><i class="fa-solid fa-diagram-project"></i> Bagan Alur</button>
                    <button type="button" id="pndTab-akses" onclick="PANDUAN.setTab('akses')" class="pnd-tab-btn px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5"><i class="fa-solid fa-user-shield"></i> Peta Hak Akses</button>
                    <button type="button" id="pndTab-faq"   onclick="PANDUAN.setTab('faq')"   class="pnd-tab-btn px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5"><i class="fa-solid fa-circle-question"></i> Tanya Jawab (FAQ)</button>
                </div>
                <div class="relative w-full md:w-72 shrink-0">
                    <i class="fa-solid fa-magnifying-glass absolute left-3 top-2.5 text-slate-400 text-xs"></i>
                    <input type="text" id="pndSearchInput" oninput="PANDUAN.cari(this.value)" placeholder="Cari panduan (cth: revisi, lonceng, bukti PB, BAP)..." class="w-full pl-8 pr-8 py-1.5 bg-white border border-slate-300 rounded-lg text-xs outline-none focus:border-sipd-emerald focus:ring-1 focus:ring-sipd-emerald">
                    <button type="button" id="pndClearSearch" onclick="PANDUAN.cari('')" class="hidden absolute right-2 top-1.5 w-5 h-5 rounded text-slate-400 hover:text-slate-700 items-center justify-center"><i class="fa-solid fa-xmark text-[10px]"></i></button>
                </div>
            </div>

            <div id="pndRoleBar" class="bg-white border-b border-slate-200 px-4 sm:px-6 py-2 flex items-center gap-1.5 overflow-x-auto shrink-0"></div>
            <div id="pndBody" class="flex-1 overflow-hidden flex flex-col md:flex-row min-h-0 bg-white"></div>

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
        return bag.join(' ').toLowerCase().includes(q.toLowerCase());
    }

    function renderHeaderTab() {
        ['modul', 'alur', 'akses', 'faq'].forEach(t => {
            const b = document.getElementById('pndTab-' + t);
            if (!b) return;
            b.className = (t === tabAktif)
                ? 'pnd-tab-btn px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors flex items-center gap-1.5 bg-sipd-navy text-white shadow-sm'
                : 'pnd-tab-btn px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 text-slate-600 hover:bg-slate-200/70';
        });
        const rb = document.getElementById('pndRoleBar');
        if (rb) {
            rb.classList.toggle('hidden', tabAktif !== 'modul');
            if (tabAktif === 'modul') {
                rb.innerHTML = `<span class="text-[10px] font-bold uppercase text-slate-400 mr-1 whitespace-nowrap">Filter Peran:</span>` +
                    SEMUA_ROLE.map(r => {
                        const aktif = roleFilter === r.id;
                        return `<button type="button" onclick="PANDUAN.setRole('${r.id}')" class="px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap border transition-colors ${aktif ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'}">${esc(r.label)}</button>`;
                    }).join('');
            }
        }
    }

    function renderTabModul(body) {
        const chk = bacaCentang();
        const roleLogin = (typeof sesiAktif !== 'undefined' && sesiAktif.role) ? sesiAktif.role : '';
        const daftar = MODUL_DATA.filter(m => (roleFilter === 'ALL' || m.roles.includes(roleFilter)) && cocokCari(m, kataCari));

        if (!daftar.length) {
            body.innerHTML = `<div class="flex-1 flex flex-col items-center justify-center p-10 text-center text-slate-400">
                <i class="fa-solid fa-magnifying-glass text-3xl mb-3"></i>
                <p class="text-sm font-bold text-slate-600">Tidak ada panduan yang cocok dengan "${esc(kataCari)}".</p>
                <button type="button" onclick="PANDUAN.cari('')" class="mt-3 px-3 py-1.5 bg-sipd-navy text-white rounded text-xs font-bold">Reset Pencarian</button>
            </div>`;
            return;
        }
        if (!daftar.some(m => m.id === modulAktifId)) modulAktifId = daftar[0].id;
        const aktif = daftar.find(m => m.id === modulAktifId) || daftar[0];

        const sidebarHtml = daftar.map(m => {
            const total = m.bagian.reduce((a, b) => a + b.langkah.length, 0);
            const selesai = m.bagian.reduce((a, b) => a + b.langkah.filter(l => chk[l.id]).length, 0);
            const isAct = m.id === aktif.id;
            return `<button type="button" onclick="PANDUAN.pilihModul('${m.id}')" class="w-full text-left px-3 py-2.5 rounded-lg border transition-all ${isAct ? 'bg-emerald-50 border-emerald-300 shadow-sm' : 'bg-white border-transparent hover:bg-slate-50 hover:border-slate-200'}">
                <div class="flex items-start gap-2.5">
                    <div class="w-7 h-7 rounded-lg flex items-center justify-center text-xs shrink-0 mt-0.5 ${isAct ? 'bg-sipd-emerald text-white' : 'bg-slate-100 text-slate-500'}"><i class="${m.ikon}"></i></div>
                    <div class="min-w-0 flex-1">
                        <div class="text-xs font-bold ${isAct ? 'text-sipd-navy' : 'text-slate-700'} leading-snug">${esc(m.judul)}</div>
                        <div class="text-[10px] text-slate-500 truncate mt-0.5">${esc(m.singkat)}</div>
                        <div class="flex items-center gap-1.5 mt-1.5">
                            <div class="flex-1 h-1 bg-slate-200 rounded-full overflow-hidden"><div class="h-full bg-sipd-emerald" style="width:${total ? Math.round(selesai / total * 100) : 0}%"></div></div>
                            <span class="text-[9.5px] font-mono font-bold text-slate-500">${selesai}/${total}</span>
                        </div>
                    </div>
                </div>
            </button>`;
        }).join('');

        const bolehShortcut = aktif.shortcut && roleLogin && aktif.shortcut.roles.includes(roleLogin);
        const btnShortcut = bolehShortcut
            ? `<button type="button" onclick="${aktif.shortcut.aksi}" class="px-3 py-1.5 bg-sipd-emerald hover:bg-emerald-700 text-white rounded-lg text-xs font-bold shadow-sm flex items-center gap-1.5 shrink-0"><i class="fa-solid fa-arrow-up-right-from-square"></i>${esc(aktif.shortcut.label)}</button>`
            : '';

        const bagianHtml = aktif.bagian.map(b => `
            <div class="mb-5">
                <h4 class="text-xs font-extrabold uppercase tracking-wider text-sipd-navy mb-2.5 pb-1 border-b border-slate-200">${esc(b.judul)}</h4>
                <div class="space-y-2">
                    ${b.langkah.map((l, idx) => {
                        const checked = !!chk[l.id];
                        return `<label class="flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${checked ? 'bg-emerald-50/60 border-emerald-200' : 'bg-white border-slate-200 hover:bg-slate-50'}">
                            <input type="checkbox" ${checked ? 'checked' : ''} onchange="PANDUAN.toggleCentang('${l.id}', this.checked)" class="mt-0.5 w-4 h-4 accent-emerald-600 rounded shrink-0">
                            <div class="min-w-0 flex-1">
                                <div class="text-xs font-bold ${checked ? 'text-emerald-800 line-through' : 'text-slate-800'}">${idx + 1}. ${esc(l.judul)}</div>
                                <p class="text-[11.5px] text-slate-600 leading-relaxed mt-0.5">${esc(l.detail)}</p>
                            </div>
                        </label>`;
                    }).join('')}
                </div>
            </div>`).join('');

        const tipsHtml = (aktif.tips && aktif.tips.length)
            ? `<div class="bg-amber-50 border border-amber-200 rounded-lg p-3.5 mt-4">
                <div class="text-[11px] font-bold text-amber-900 uppercase mb-1.5"><i class="fa-solid fa-lightbulb text-amber-500 me-1.5"></i>Tips Penting</div>
                <ul class="list-disc pl-4 space-y-1 text-[11.5px] text-amber-900/90">${aktif.tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
            </div>` : '';

        body.innerHTML = `
            <div class="w-full md:w-72 border-b md:border-b-0 md:border-r border-slate-200 bg-slate-50/60 p-3 overflow-y-auto shrink-0 max-h-48 md:max-h-none space-y-1.5">${sidebarHtml}</div>
            <div class="flex-1 p-4 sm:p-6 overflow-y-auto">
                <div class="flex flex-wrap items-start justify-between gap-3 pb-4 mb-4 border-b border-slate-200">
                    <div class="min-w-0 flex-1">
                        <div class="flex flex-wrap items-center gap-1.5 mb-1.5">
                            ${aktif.roles.map(r => `<span class="text-[9.5px] px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-bold border border-slate-200">${esc(r)}</span>`).join('')}
                        </div>
                        <h3 class="text-base sm:text-lg font-extrabold text-sipd-navy">${esc(aktif.judul)}</h3>
                        <p class="text-xs text-slate-500 mt-0.5">${esc(aktif.ringkas)}</p>
                    </div>
                    ${btnShortcut}
                </div>
                ${bagianHtml}
                ${tipsHtml}
            </div>`;
    }

    function bangunSvgBagan(b) {
        const peta = {};
        b.simpul.forEach(s => { peta[s.id] = s; });

        const panahHtml = b.panah.map(p => {
            const a = peta[p.dari], c = peta[p.ke];
            if (!a || !c) return '';
            const ax = a.x + a.w / 2, ay = a.y + a.h / 2;
            const cx = c.x + c.w / 2, cy = c.y + c.h / 2;
            let d = '', lx = (ax + cx) / 2, ly = (ay + cy) / 2 - 6;

            if (p.lengkung === 'kiri') {
                const x1 = a.x + a.w * 0.3, y1 = a.y + a.h;
                const x2 = c.x + c.w * 0.3, y2 = c.y;
                d = `M ${x1} ${y1} C ${x1 - 24} ${(y1 + y2) / 2}, ${x2 - 24} ${(y1 + y2) / 2}, ${x2} ${y2}`;
                lx = x1 - 36; ly = (y1 + y2) / 2 + 4;
            } else if (p.lengkung === 'kanan') {
                const x1 = a.x + a.w * 0.72, y1 = a.y;
                const x2 = c.x + c.w * 0.72, y2 = c.y + c.h;
                d = `M ${x1} ${y1} C ${x1 + 24} ${(y1 + y2) / 2}, ${x2 + 24} ${(y1 + y2) / 2}, ${x2} ${y2}`;
                lx = x1 + 42; ly = (y1 + y2) / 2 + 4;
            } else if (Math.abs(ay - cy) < 35) {
                const x1 = a.x + a.w, y1 = ay, x2 = c.x, y2 = cy;
                d = `M ${x1} ${y1} L ${x2} ${y2}`;
                lx = (x1 + x2) / 2; ly = y1 - 8;
            } else if (Math.abs(ax - cx) < 35) {
                const x1 = ax, y1 = a.y + a.h, x2 = cx, y2 = c.y;
                d = `M ${x1} ${y1} L ${x2} ${y2}`;
                lx = x1 + 34; ly = (y1 + y2) / 2 + 3;
            } else {
                const x1 = a.x + a.w, y1 = ay, x2 = c.x, y2 = cy;
                const mx = (x1 + x2) / 2;
                d = `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`;
                lx = mx; ly = (y1 + y2) / 2 - 6;
            }
            return `<path d="${d}" fill="none" stroke="#64748b" stroke-width="2" marker-end="url(#pndArrow)" />
                ${p.label ? `<text x="${lx}" y="${ly}" text-anchor="middle" font-size="10" font-weight="700" fill="#475569">${esc(p.label)}</text>` : ''}`;
        }).join('');

        const simpulHtml = b.simpul.map(s => {
            const act = simpulBaganAktif === s.id;
            const stroke = act ? '#0f172a' : s.warna;
            const sw = act ? 3 : 1.8;
            const cx = s.x + s.w / 2, cy = s.y + s.h / 2;
            const shape = s.tipe === 'diamond'
                ? `<polygon points="${cx},${s.y} ${s.x + s.w},${cy} ${cx},${s.y + s.h} ${s.x},${cy}" fill="${act ? '#fffbeb' : '#ffffff'}" stroke="${stroke}" stroke-width="${sw}" />`
                : `<rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" rx="10" fill="${act ? '#ecfdf5' : '#ffffff'}" stroke="${stroke}" stroke-width="${sw}" />
                   <rect x="${s.x}" y="${s.y}" width="${s.w}" height="18" rx="8" fill="${s.warna}" />
                   <text x="${cx}" y="${s.y + 12.5}" text-anchor="middle" font-size="9" font-weight="700" fill="#ffffff">${esc(s.peran)}</text>`;
            const teksY = s.tipe === 'diamond' ? cy - 2 : s.y + 42;
            const subY  = s.tipe === 'diamond' ? cy + 14 : s.y + 59;
            return `<g onclick="PANDUAN.pilihSimpul('${s.id}')" style="cursor:pointer;">
                ${shape}
                <text x="${cx}" y="${teksY}" text-anchor="middle" font-size="11.5" font-weight="800" fill="#0f172a">${esc(s.judul)}</text>
                <text x="${cx}" y="${subY}" text-anchor="middle" font-size="9.5" font-weight="600" fill="#64748b">${esc(s.status)}</text>
            </g>`;
        }).join('');

        return `<svg viewBox="0 0 870 335" class="w-full h-auto max-h-[340px] bg-slate-50 rounded-xl border border-slate-200">
            <defs>
                <marker id="pndArrow" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#64748b"></path>
                </marker>
            </defs>
            ${panahHtml}
            ${simpulHtml}
        </svg>`;
    }

    function renderTabAlur(body) {
        const b = BAGAN_DATA[baganAktifId] || BAGAN_DATA.gu;
        if (!b.simpul.some(s => s.id === simpulBaganAktif)) simpulBaganAktif = b.simpul[0].id;
        const det = b.simpul.find(s => s.id === simpulBaganAktif) || b.simpul[0];

        const pills = Object.keys(BAGAN_DATA).map(k => {
            const on = k === baganAktifId;
            return `<button type="button" onclick="PANDUAN.pilihBagan('${k}')" class="px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${on ? 'bg-sipd-navy text-white border-sipd-navy' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}">${esc(BAGAN_DATA[k].judul)}</button>`;
        }).join('');

        body.innerHTML = `
            <div class="flex-1 p-4 sm:p-6 overflow-y-auto space-y-4">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex flex-wrap gap-1.5">${pills}</div>
                    <span class="text-[11px] text-slate-400"><i class="fa-solid fa-hand-pointer me-1"></i>Klik kotak atau belah ketupat untuk melihat detail langkah</span>
                </div>
                <div>
                    <h3 class="text-sm font-extrabold text-sipd-navy">${esc(b.judul)}</h3>
                    <p class="text-xs text-slate-500 mt-0.5">${esc(b.sub)}</p>
                </div>
                <div class="overflow-x-auto">${bangunSvgBagan(b)}</div>
                <div class="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div class="min-w-0">
                        <div class="flex flex-wrap items-center gap-2 mb-1">
                            <span class="text-xs font-extrabold text-sipd-navy">${esc(det.judul)}</span>
                            <span class="text-[10px] px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 font-bold">${esc(det.peran)}</span>
                            <span class="text-[10px] px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-mono font-bold">${esc(det.status)}</span>
                        </div>
                        <p class="text-xs text-slate-600 leading-relaxed">${esc(det.detail)}</p>
                    </div>
                    <button type="button" onclick="PANDUAN.bukaModulDariBagan('${det.modul}')" class="px-3 py-2 bg-sipd-emerald hover:bg-emerald-700 text-white rounded-lg text-xs font-bold whitespace-nowrap shrink-0">Lihat Panduan Lengkap &rarr;</button>
                </div>
            </div>`;
    }

    function renderTabAkses(body) {
        const cols = ['PPTK', 'STAFF_PPK', 'VERIFIKATOR', 'BENDAHARA', 'STAFF_KEUANGAN', 'PIMPINAN', 'SUPER_ADMIN'];
        const badge = (v) => {
            if (v === '-') return '<span class="text-slate-300">&mdash;</span>';
            if (v.includes('Penuh') || v.includes('Semua') || v === 'Aktif' || v === 'Edit') {
                return `<span class="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">${esc(v)}</span>`;
            }
            return `<span class="px-2 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200 text-[10px] font-semibold">${esc(v)}</span>`;
        };
        body.innerHTML = `
            <div class="flex-1 p-4 sm:p-6 overflow-y-auto">
                <h3 class="text-sm font-extrabold text-sipd-navy mb-1">Peta Hak Akses 7 Peran Sistem ERP</h3>
                <p class="text-xs text-slate-500 mb-4">Seluruh pembatasan hak akses diverifikasi ketat di sisi server database (Supabase RPC) dan Drive Bridge.</p>
                <div class="overflow-x-auto border border-slate-200 rounded-lg">
                    <table class="w-full text-left border-collapse text-xs">
                        <thead class="bg-slate-100 text-slate-600 uppercase text-[10px] font-bold">
                            <tr>
                                <th class="py-2.5 px-3 border-b border-slate-200">Fitur / Modul</th>
                                ${cols.map(c => `<th class="py-2.5 px-2 text-center border-b border-slate-200 whitespace-nowrap">${esc(c.replace('_', ' '))}</th>`).join('')}
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-slate-100">
                            ${PETA_AKSES.map(r => `<tr class="hover:bg-slate-50">
                                <td class="py-2.5 px-3 font-semibold text-slate-700">${esc(r.modul)}</td>
                                ${cols.map(c => `<td class="py-2.5 px-2 text-center whitespace-nowrap">${badge(r[c])}</td>`).join('')}
                            </tr>`).join('')}
                        </tbody>
                    </table>
                </div>
            </div>`;
    }

    function renderTabFaq(body) {
        const q = kataCari.trim().toLowerCase();
        const daftar = FAQ_DATA.filter(f => !q || f.q.toLowerCase().includes(q) || f.a.toLowerCase().includes(q));
        body.innerHTML = `
            <div class="flex-1 p-4 sm:p-6 overflow-y-auto space-y-3">
                <h3 class="text-sm font-extrabold text-sipd-navy">Tanya Jawab &amp; Pemecahan Masalah (FAQ)</h3>
                ${daftar.length ? daftar.map((f, i) => `
                    <details ${i < 3 || q ? 'open' : ''} class="border border-slate-200 rounded-lg bg-white overflow-hidden">
                        <summary class="px-4 py-3 text-xs font-bold text-sipd-navy cursor-pointer hover:bg-slate-50 flex items-center justify-between gap-2">
                            <span><i class="fa-solid fa-circle-question text-sipd-emerald me-2"></i>${esc(f.q)}</span>
                        </summary>
                        <div class="px-4 pb-3.5 pt-1 text-xs text-slate-600 leading-relaxed border-t border-slate-100 bg-slate-50/40">${esc(f.a)}</div>
                    </details>`).join('') : `<p class="text-xs text-slate-400 italic py-8 text-center">Tidak ada pertanyaan yang cocok dengan "${esc(kataCari)}".</p>`}
            </div>`;
    }

    function render() {
        renderHeaderTab();
        const body = document.getElementById('pndBody');
        if (!body) return;
        if (tabAktif === 'modul') renderTabModul(body);
        else if (tabAktif === 'alur') renderTabAlur(body);
        else if (tabAktif === 'akses') renderTabAkses(body);
        else if (tabAktif === 'faq') renderTabFaq(body);
    }

    function buka(tabAwal) {
        buatModalDom();
        if (tabAwal) tabAktif = tabAwal;
        const badge = document.getElementById('pndBadgeRoleLogin');
        const rl = (typeof sesiAktif !== 'undefined' && sesiAktif.role) ? sesiAktif.role : '';
        if (badge) {
            if (rl) { badge.textContent = 'Peran Anda: ' + rl; badge.classList.remove('hidden'); }
            else badge.classList.add('hidden');
        }
        if (rl && roleFilter === 'ALL' && !tabAwal) roleFilter = rl;
        const el = document.getElementById('modalPanduan');
        if (el) { el.classList.remove('hidden'); el.classList.add('flex'); }
        render();
    }

    function tutup() {
        const el = document.getElementById('modalPanduan');
        if (el) { el.classList.add('hidden'); el.classList.remove('flex'); }
    }

    function setTab(t) { tabAktif = t || 'modul'; render(); }
    function setRole(r) { roleFilter = r || 'ALL'; render(); }
    function pilihModul(id) { modulAktifId = id; render(); }
    function pilihBagan(id) { baganAktifId = id; simpulBaganAktif = ''; render(); }
    function pilihSimpul(id) { simpulBaganAktif = id; render(); }
    function bukaModulDariBagan(idMod) { tabAktif = 'modul'; roleFilter = 'ALL'; modulAktifId = idMod; render(); }
    function cari(val) {
        kataCari = String(val || '');
        const inp = document.getElementById('pndSearchInput');
        if (inp && inp.value !== kataCari) inp.value = kataCari;
        const clr = document.getElementById('pndClearSearch');
        if (clr) { clr.classList.toggle('hidden', !kataCari); clr.classList.toggle('flex', !!kataCari); }
        render();
    }
    function toggleCentang(id, checked) {
        const c = bacaCentang();
        if (checked) c[id] = true; else delete c[id];
        simpanCentang(c);
        render();
    }
    function resetCentang() {
        simpanCentang({});
        render();
        if (typeof showToast === 'function') showToast('Centang progres panduan berhasil direset.', 'info', 2500);
    }

    function cetak() {
        const win = window.open('', '_blank', 'width=960,height=800');
        if (!win) { if (typeof showToast === 'function') showToast('Pop-up diblokir browser. Izinkan pop-up untuk mencetak.', 'warning'); return; }
        const modHtml = MODUL_DATA.map(m => `
            <div class="blk">
                <h2>${esc(m.judul)}</h2>
                <div class="sub">${esc(m.ringkas)} &bull; <b>Peran:</b> ${esc(m.roles.join(', '))}</div>
                ${m.bagian.map(b => `<h3>${esc(b.judul)}</h3><ol>${b.langkah.map(l => `<li><b>${esc(l.judul)}:</b> ${esc(l.detail)}</li>`).join('')}</ol>`).join('')}
            </div>`).join('');
        const faqHtml = FAQ_DATA.map(f => `<div class="faq"><b>T: ${esc(f.q)}</b><br>J: ${esc(f.a)}</div>`).join('');
        win.document.write(`<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8"><title>Panduan Sistem ERP SPJ DISPERKIMTAN</title>
        <style>
            @page { size: A4 portrait; margin: 14mm; }
            body { font-family: Arial, Helvetica, sans-serif; font-size: 10pt; color: #111; line-height: 1.45; }
            h1 { margin: 0 0 4px; font-size: 15pt; color: #101D38; }
            .meta { font-size: 9pt; color: #555; border-bottom: 2px solid #101D38; padding-bottom: 8px; margin-bottom: 14px; }
            .blk { margin-bottom: 14px; page-break-inside: avoid; }
            h2 { font-size: 11.5pt; color: #059669; margin: 0 0 3px; }
            h3 { font-size: 10pt; margin: 8px 0 4px; color: #101D38; }
            .sub { font-size: 9pt; color: #444; margin-bottom: 6px; }
            ol { margin: 0 0 6px 18px; padding: 0; }
            li { margin-bottom: 4px; }
            .faq { margin-bottom: 8px; padding: 6px 8px; background: #f8fafc; border-left: 3px solid #059669; }
            .no-print { text-align: right; margin-bottom: 10px; }
            @media print { .no-print { display: none; } }
        </style></head><body>
            <div class="no-print"><button onclick="window.print()" style="padding:7px 14px;background:#101D38;color:#fff;border:none;border-radius:5px;font-weight:bold;cursor:pointer;">Cetak / Simpan PDF (A4)</button></div>
            <h1>PANDUAN PEMAKAIAN SISTEM ERP SPJ GU &amp; LS</h1>
            <div class="meta">DISPERKIMTAN Kabupaten Blitar &bull; ${VERSI_PANDUAN}</div>
            ${modHtml}
            <h2 style="margin-top:16px;">Tanya Jawab (FAQ)</h2>
            ${faqHtml}
        </body></html>`);
        win.document.close();
    }

    return { buka, tutup, setTab, setRole, pilihModul, pilihBagan, pilihSimpul, bukaModulDariBagan, cari, toggleCentang, resetCentang, cetak };
})();
