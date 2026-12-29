// ============================================================================
// MODUL KELENGKAPAN SPP/SPM LUAR SIPD (v10.0 — Tahap 3)
// Cetak A4 Instan: SPTJM SPP, SKPPD, Checklist Berkas (18 Varian Resmi) & Rekapitulasi SPM
// Hak Akses:
//   - STAFF_PPK & SUPER_ADMIN       : Kelola penuh semua jenis (UP, GU, LS, GD)
//   - VERIFIKATOR (Bendahara Gaji)  : Lihat & cetak semua; kelola khusus jenis GD (Gaji/TPP/THR)
//   - BENDAHARA, STAFF_KEUANGAN, PIMPINAN : Lihat, cetak A4 & ekspor Excel
// ============================================================================
const DOK_SPM = (function () {
    'use strict';

    const $ = (id) => document.getElementById(id);
    const v = (id) => ($(id) ? String($(id).value || '').trim() : '');
    const e = (s) => (typeof escapeHtml === 'function' ? escapeHtml(s) : String(s || ''));
    const rp = (n) => formatRupiah(Math.round(Number(n) || 0));
    const numId = (n) => new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(Math.round(Number(n) || 0));
    const hariIniIso = () => {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };

    let subTabAktif = 'daftar'; // daftar | rekap
    let sedangMuat = false;
    let sudahDimuat = false;
    let pilihanRekap = new Set();

    const listDok = () => Array.isArray(window.DATABASE_DOK_SPM) ? window.DATABASE_DOK_SPM : [];
    const listRekap = () => Array.isArray(window.DATABASE_REKAP_SPM) ? window.DATABASE_REKAP_SPM : [];
    const cfg = () => (window.DATABASE_PB_CONFIG && typeof window.DATABASE_PB_CONFIG === 'object') ? window.DATABASE_PB_CONFIG : {};

    const bolehLihat = () => typeof bisaLihatDokSpm === 'function' && bisaLihatDokSpm();
    const bolehKelolaSemua = () => ['STAFF_PPK', 'SUPER_ADMIN'].includes(sesiAktif.role);
    const bolehKelolaJenis = (jenis) => {
        if (bolehKelolaSemua()) return true;
        return sesiAktif.role === 'VERIFIKATOR' && String(jenis || '').toUpperCase() === 'GD';
    };
    const bolehTambah = () => bolehKelolaSemua() || sesiAktif.role === 'VERIFIKATOR';

    // ========================================================================
    // 18 TEMPLATE CHECKLIST RESMI KABUPATEN BLITAR / DISPERKIMTAN
    // ========================================================================
    const B1_LS_STD = [
        'SPM Rangkap 5',
        'Faktur Pajak Asli (kalau memiliki NPPKP)',
        'E-Billing Pajak Asli PPh dan PPN Rangkap 3',
        'Fotocopy Rekening Giro / Buku Bank',
        'Fotocopy NPWP',
        'Surat Keterangan Pencairan Dana Transfer (DAK, DBHCHT, BANPROV, DID, DD, ADD)',
        'Rekapitulasi Penyerapan Anggaran Dana Transfer (DAK, DBHCHT, BANPROV, DID, DD, ADD)'
    ];

    const CHECKLIST_TEMPLATES = {
        UP: {
            label: 'UP — Uang Persediaan',
            kodeHeader: 'U P',
            jenis: 'UP',
            b1: ['SPM Rangkap 5'],
            b2: [
                'Rekapitulasi SPM-UP',
                'SPP',
                'SK Penunjukan PA dan Bendahara Pengeluaran',
                'SK Keputusan Bupati tentang UP',
                'Surat Keterangan Pengajuan Pencairan Dana',
                'Surat Pernyataan Tanggung Jawab Mutlak SPP dan SPM',
                'Surat Pernyataan Verifikasi Kelengkapan dan Keabsahan Dokumen dan Lampiran SPP'
            ]
        },
        GU: {
            label: 'GU — Ganti Uang Persediaan',
            kodeHeader: 'G U',
            jenis: 'GU',
            b1: ['SPM Rangkap 5'],
            b2: [
                'Rekapitulasi SPM-GU Rangkap 2',
                'SPP 1, 2, 3',
                'SPD (Mengetahui PA / KPA)',
                'Surat Keterangan Pengajuan Pencairan Dana',
                'Surat Pernyataan Tanggung Jawab Mutlak (SPTJM) SPP dan SPM',
                'Surat Pernyataan Verifikasi Kelengkapan & Keabsahan Dokumen dan Lampiran SPP-GU',
                'Pengesahan SPJ per SPM',
                'Bukti upload pembelian/pembayaran (faktur/nota/invoice/struk), kwitansi, honorarium, perjalanan dinas pada aplikasi SPSE',
                'Lembar Kontrol (bila ada)'
            ]
        },
        GD: {
            label: 'GD — LS Gaji, P3K, Paruh Waktu, TPP & THR',
            kodeHeader: 'LS | GAJI & TUNJANGAN (GD)',
            jenis: 'GD',
            b1: [
                'SPM Rangkap 5',
                'E-Billing Pajak PPh Pasal 21 (bila ada potongan)',
                'Daftar Rekapitulasi Gaji / TPP / THR'
            ],
            b2: [
                'Rekapitulasi SPM Rangkap 2',
                'SPP 1, 2, 3',
                'SPD (Mengetahui PA / KPA)',
                'Surat Keterangan Pengajuan Pencairan Dana',
                'Surat Pernyataan Tanggung Jawab Mutlak (SPTJM) SPP dan SPM',
                'Surat Pernyataan Verifikasi Kelengkapan & Keabsahan Dokumen dan Lampiran SPP-LS (GD)',
                'Daftar Nominatif Penerima Gaji / TPP / THR beserta Nomor Rekening',
                'SK / Dasar Pembayaran Gaji / TPP / THR',
                'Lembar Kontrol (bila ada)'
            ]
        },
        LS_BANSOS: {
            label: 'LS — Bantuan Sosial / Hibah (RTLH / Bencana)',
            kodeHeader: 'LS | BANTUAN SOSIAL',
            jenis: 'LS',
            b1: ['SPM Rangkap 5'],
            b2: [
                'Rekapitulasi SPM Rangkap 2',
                'SPP 1, 2, 3',
                'SPD (Mengetahui PA / KPA)',
                'Surat Keterangan Pengajuan Pencairan Dana',
                'Surat Pernyataan Tanggung Jawab Mutlak SPP dan SPM',
                'Surat Pernyataan Verifikasi Kelengkapan & Keabsahan Dokumen dan Lampiran SPP-LS',
                'Nota Dinas / Proposal / Permohonan Pencairan Dana',
                'Keputusan Bupati Blitar / Pengguna Anggaran tentang Penerima Hibah / Bansos',
                'Naskah Perjanjian Hibah Daerah (NPHD) untuk Hibah',
                'Pakta Integritas untuk Hibah dan Bansos',
                'Fotocopy rekening Bank Umum aktif (disarankan Bank Jatim)',
                'Berita Acara Pembayaran',
                'Lembar Kontrol'
            ]
        },
        PBJ_SD_10: {
            label: 'LS — PBJ s/d 10 Juta (Barang & Jasa Lainnya)',
            kodeHeader: 'LS s/d 10 JT BARANG & JASA LAINNYA',
            jenis: 'LS',
            b1: B1_LS_STD,
            b2: [
                'Rekapitulasi SPM Rangkap 2', 'SPP', 'SPD (Mengetahui PA / KPA)',
                'Surat Keterangan Pengajuan Pencairan Dana',
                'Surat Pernyataan Tanggung Jawab Mutlak SPP dan SPM',
                'Surat Pernyataan Verifikasi Kelengkapan & Keabsahan Dokumen dan Lampiran SPP-LS',
                'Bukti Pembelian / Pembayaran',
                'Berita Acara Hasil Pemeriksaan Pekerjaan (untuk Belanja Modal)',
                'Surat Pernyataan Pencatatan Barang Milik Daerah (Belanja Modal)',
                'Foto Dokumentasi (Belanja Modal)',
                'Bukti Upload Kontrak (bukti pembelian/pembayaran, kuitansi) pada aplikasi SPSE',
                'Lembar Kontrol (bila ada)'
            ]
        },
        PBJ_10_50: {
            label: 'LS — PBJ 10 s/d 50 Juta (Barang & Jasa Lainnya)',
            kodeHeader: 'LS 10 JT s/d 50 JT BARANG & JASA LAINNYA',
            jenis: 'LS',
            b1: B1_LS_STD,
            b2: [
                'Rekapitulasi SPM Rangkap 2', 'SPP', 'SPD (Mengetahui PA / KPA)',
                'Surat Keterangan Pengajuan Pencairan Dana',
                'Surat Pernyataan Tanggung Jawab Mutlak SPP dan SPM',
                'Surat Pernyataan Verifikasi Kelengkapan & Keabsahan Dokumen dan Lampiran SPP-LS',
                'Kwitansi Asli Lembar Kedua',
                'Berita Acara Hasil Pemeriksaan Pekerjaan',
                'Surat Pernyataan Pencatatan Barang Milik Daerah (Belanja Modal)',
                'Foto Dokumentasi (Belanja Modal)',
                'Bukti Upload Kontrak (bukti pembelian/pembayaran, kuitansi) pada aplikasi SPSE',
                'Lembar Kontrol (bila ada)'
            ]
        },
        PBJ_50_200: {
            label: 'LS — PBJ >50 s/d 200 Juta (Barang & Jasa Lainnya)',
            kodeHeader: 'LS >50 JT s/d 200 JT BARANG & JASA LAINNYA',
            jenis: 'LS',
            b1: B1_LS_STD,
            b2: [
                'Rekapitulasi SPM Rangkap 2', 'SPP', 'SPD (Mengetahui PA / KPA)',
                'Surat Keterangan Pengajuan Pencairan Dana',
                'Surat Pernyataan Tanggung Jawab Mutlak SPP dan SPM',
                'Surat Pernyataan Verifikasi Kelengkapan & Keabsahan Dokumen dan Lampiran SPP-LS',
                'Permohonan Pembayaran', 'Kwitansi Asli Lembar Kedua', 'Surat Perintah Kerja (SPK)',
                'Berita Acara Pembayaran',
                'Berita Acara Penyerahan Hasil Pekerjaan (PPK ke PA) / BAST',
                'Jaminan Pemeliharaan (untuk jasa lainnya yang memerlukan)',
                'Surat Pernyataan Pencatatan Barang Milik Daerah (Belanja Modal)',
                'Foto Dokumentasi (Belanja Modal)',
                'Kuitansi Pembayaran BPJS Ketenagakerjaan (untuk jasa lainnya)',
                'Bukti Pembayaran Denda (bila terjadi keterlambatan)',
                'Bukti Upload Kontrak pada aplikasi SPSE (untuk 100%)',
                'Lembar Kontrol (bila ada)'
            ]
        },
        KONS_LT100_UM: {
            label: 'LS — Konsultansi <100 Jt (Uang Muka)',
            kodeHeader: 'LS <100 JT KONSULTANSI (UM)',
            jenis: 'LS',
            b1: B1_LS_STD,
            b2: [
                'Rekapitulasi SPM Rangkap 2', 'SPP', 'SPD (Mengetahui PA / KPA)',
                'Surat Keterangan Pengajuan Pencairan Dana',
                'Surat Pernyataan Tanggung Jawab Mutlak SPP dan SPM',
                'Surat Pernyataan Verifikasi Kelengkapan & Keabsahan Dokumen dan Lampiran SPP-LS',
                'Permohonan Pembayaran', 'Kwitansi Asli Lembar Kedua', 'Surat Perintah Kerja (SPK)',
                'Jaminan Uang Muka',
                'Surat Pernyataan Rencana Penggunaan Uang Muka & kesediaan laporan realisasi',
                'Berita Acara Pembayaran Uang Muka', 'Lembar Kontrol (bila ada)'
            ]
        },
        KONS_LT100_TERMIN: {
            label: 'LS — Konsultansi <100 Jt (Termin)',
            kodeHeader: 'LS <100 JT KONSULTANSI (TERMIN)',
            jenis: 'LS',
            b1: B1_LS_STD,
            b2: [
                'Rekapitulasi SPM Rangkap 2', 'SPP', 'SPD (Mengetahui PA / KPA)',
                'Surat Keterangan Pengajuan Pencairan Dana',
                'Surat Pernyataan Tanggung Jawab Mutlak SPP dan SPM',
                'Surat Pernyataan Verifikasi Kelengkapan & Keabsahan Dokumen dan Lampiran SPP-LS',
                'Permohonan Pembayaran Termin', 'Kwitansi Asli Lembar Kedua', 'Surat Perintah Kerja (SPK)',
                'Berita Acara Penyerahan Hasil Pekerjaan (PPK ke PA) / BAST',
                'Berita Acara Pembayaran Termin',
                'SPJ Rincian Penggunaan Dana (Biaya Langsung Personel & Non-Personel — Waktu Penugasan)',
                'Kwitansi Pembayaran BPJS Ketenagakerjaan',
                'Bukti Pembayaran Denda (bila terjadi keterlambatan)',
                'Bukti Upload Kontrak (SPK) pada aplikasi SPSE (Termin I)', 'Lembar Kontrol'
            ]
        },
        KONS_LT100_100: {
            label: 'LS — Konsultansi <100 Jt (100%)',
            kodeHeader: 'LS <100 JT KONSULTANSI (100%)',
            jenis: 'LS',
            b1: B1_LS_STD,
            b2: [
                'Rekapitulasi SPM Rangkap 2', 'SPP', 'SPD (Mengetahui PA / KPA)',
                'Surat Keterangan Pengajuan Pencairan Dana',
                'Surat Pernyataan Tanggung Jawab Mutlak SPP dan SPM',
                'Surat Pernyataan Verifikasi Kelengkapan & Keabsahan Dokumen dan Lampiran SPP-LS',
                'Permohonan Pembayaran', 'Kwitansi Asli Lembar Kedua', 'Surat Perintah Kerja (SPK)',
                'Berita Acara Penyerahan Hasil Pekerjaan (PPK ke PA) / BAST',
                'Berita Acara Pembayaran',
                'SPJ Rincian Penggunaan Dana (Biaya Langsung Personel & Non-Personel — Waktu Penugasan)',
                'Kwitansi Pembayaran BPJS Ketenagakerjaan',
                'Bukti Pembayaran Denda (bila terjadi keterlambatan)',
                'Bukti Upload Kontrak (SPK) pada aplikasi SPSE (100%)', 'Lembar Kontrol'
            ]
        },
        KONS_GT100_TERMIN: {
            label: 'LS — Konsultansi >100 Jt (Termin / 100%)',
            kodeHeader: 'LS >100 JT KONSULTANSI (TERMIN / 100%)',
            jenis: 'LS',
            b1: B1_LS_STD,
            b2: [
                'Rekapitulasi SPM Rangkap 2', 'SPP', 'SPD (Mengetahui PA / KPA)',
                'Surat Keterangan Pengajuan Pencairan Dana',
                'Surat Pernyataan Tanggung Jawab Mutlak SPP dan SPM',
                'Surat Pernyataan Verifikasi Kelengkapan & Keabsahan Dokumen dan Lampiran SPP-LS',
                'Permohonan Pembayaran Termin', 'Kwitansi Asli Lembar Kedua', 'Surat Perjanjian',
                'Berita Acara Pemeriksaan Termin / BAST (bila termin terakhir)',
                'Berita Acara Pembayaran Termin',
                'SPJ Rincian Penggunaan Dana (Biaya Langsung Personel & Non-Personel — Waktu Penugasan)',
                'Kwitansi Pembayaran BPJS Ketenagakerjaan',
                'Bukti Pembayaran Denda (bila terjadi keterlambatan)',
                'Bukti Upload Kontrak pada aplikasi SPSE', 'Lembar Kontrol'
            ]
        },
        KONST_LT200_UM: {
            label: 'LS — Konstruksi <200 Jt (Uang Muka)',
            kodeHeader: 'LS <200 JT KONSTRUKSI (UM)',
            jenis: 'LS',
            b1: B1_LS_STD,
            b2: [
                'Rekapitulasi SPM Rangkap 2', 'SPP', 'SPD (Mengetahui PA / KPA)',
                'Surat Keterangan Pengajuan Pencairan Dana',
                'Surat Pernyataan Tanggung Jawab Mutlak SPP dan SPM',
                'Surat Pernyataan Verifikasi Kelengkapan & Keabsahan Dokumen dan Lampiran SPP-LS',
                'Permohonan Pembayaran', 'Kwitansi Asli Lembar Kedua', 'Surat Perintah Kerja (SPK)',
                'Bank Garansi / Jaminan Uang Muka',
                'Surat Pernyataan Rencana Penggunaan Uang Muka & kesediaan laporan realisasi',
                'Berita Acara Pembayaran Uang Muka', 'Foto Eksisting', 'Lembar Kontrol (bila ada)'
            ]
        },
        KONST_LT200_TERMIN: {
            label: 'LS — Konstruksi <200 Jt (Termin)',
            kodeHeader: 'LS <200 JT KONSTRUKSI (TERMIN)',
            jenis: 'LS',
            b1: B1_LS_STD,
            b2: [
                'Rekapitulasi SPM Rangkap 2', 'SPP', 'SPD (Mengetahui PA / KPA)',
                'Surat Keterangan Pengajuan Pencairan Dana',
                'Surat Pernyataan Tanggung Jawab Mutlak SPP dan SPM',
                'Surat Pernyataan Verifikasi Kelengkapan & Keabsahan Dokumen dan Lampiran SPP-LS',
                'Permohonan Pembayaran Termin (I, II, dst)', 'Kwitansi Asli Lembar Kedua', 'Surat Perintah Kerja (SPK)',
                'Berita Acara Pemeriksaan Termin / BAST (bila termin akhir)',
                'Berita Acara Pembayaran Termin', 'Jaminan Pemeliharaan (Termin Akhir)',
                'MC 100% (untuk Termin Akhir)', 'Foto Dokumentasi',
                'Kuitansi Pembayaran BPJS Ketenagakerjaan',
                'Surat Pernyataan Pencatatan Barang Milik Daerah (Termin Akhir)',
                'Bukti Pembayaran Denda', 'Bukti Upload Kontrak (SPK) pada aplikasi SPSE', 'Lembar Kontrol (bila ada)'
            ]
        },
        KONST_LT200_100: {
            label: 'LS — Konstruksi <200 Jt (100%)',
            kodeHeader: 'LS <200 JT KONSTRUKSI (100%)',
            jenis: 'LS',
            b1: B1_LS_STD,
            b2: [
                'Rekapitulasi SPM Rangkap 2', 'SPP', 'SPD (Mengetahui PA / KPA)',
                'Surat Keterangan Pengajuan Pencairan Dana',
                'Surat Pernyataan Tanggung Jawab Mutlak SPP dan SPM',
                'Surat Pernyataan Verifikasi Kelengkapan & Keabsahan Dokumen dan Lampiran SPP-LS',
                'Permohonan Pembayaran', 'Kwitansi Asli Lembar Kedua', 'Surat Perintah Kerja (SPK)',
                'Berita Acara Penyerahan Hasil Pekerjaan (PPK ke PA) / BAST',
                'Berita Acara Pembayaran', 'Jaminan Pemeliharaan', 'MC 100%', 'Foto Dokumentasi',
                'Surat Pernyataan Pencatatan Barang Milik Daerah',
                'Kuitansi Pembayaran BPJS Ketenagakerjaan', 'Bukti Pembayaran Denda',
                'Bukti Upload Kontrak (SPK) pada aplikasi SPSE (100%)', 'Lembar Kontrol (bila ada)'
            ]
        },
        KONST_GT200_UM: {
            label: 'LS — Konstruksi >200 Jt (Uang Muka)',
            kodeHeader: 'LS >200 JT KONSTRUKSI (UM)',
            jenis: 'LS',
            b1: B1_LS_STD,
            b2: [
                'Rekapitulasi SPM Rangkap 2', 'SPP', 'SPD (Mengetahui PA / KPA)',
                'Surat Keterangan Pengajuan Pencairan Dana',
                'Surat Pernyataan Tanggung Jawab Mutlak SPP dan SPM',
                'Surat Pernyataan Verifikasi Kelengkapan & Keabsahan Dokumen dan Lampiran SPP-LS',
                'Permohonan Pembayaran', 'Kwitansi Asli Lembar Kedua', 'Surat Perjanjian / Kontrak',
                'Bank Garansi / Jaminan Uang Muka',
                'Surat Pernyataan Rencana Penggunaan Uang Muka & kesediaan laporan realisasi',
                'Berita Acara Pembayaran Uang Muka', 'Foto Eksisting', 'Lembar Kontrol (bila ada)'
            ]
        },
        KONST_GT200_TERMIN: {
            label: 'LS — Konstruksi >200 Jt (Termin)',
            kodeHeader: 'LS >200 JT KONSTRUKSI (TERMIN)',
            jenis: 'LS',
            b1: B1_LS_STD,
            b2: [
                'Rekapitulasi SPM Rangkap 2', 'SPP', 'SPD (Mengetahui PA / KPA)',
                'Surat Keterangan Pengajuan Pencairan Dana',
                'Surat Pernyataan Tanggung Jawab Mutlak SPP dan SPM',
                'Surat Pernyataan Verifikasi Kelengkapan & Keabsahan Dokumen dan Lampiran SPP-LS',
                'Permohonan Pembayaran Termin', 'Kwitansi Asli Lembar Kedua', 'Surat Perjanjian / Kontrak',
                'Berita Acara Pemeriksaan Termin / BAST (bila termin akhir)',
                'Berita Acara Pembayaran', 'Jaminan Pemeliharaan', 'MC 100%', 'Foto Dokumentasi',
                'Surat Pernyataan Pencatatan Barang Milik Daerah',
                'Kuitansi Pembayaran BPJS Ketenagakerjaan', 'Bukti Pembayaran Denda',
                'Bukti Upload Kontrak pada aplikasi SPSE', 'Lembar Kontrol (bila ada)'
            ]
        },
        KONST_GT200_100: {
            label: 'LS — Konstruksi >200 Jt (100%)',
            kodeHeader: 'LS >200 JT KONSTRUKSI (100%)',
            jenis: 'LS',
            b1: B1_LS_STD,
            b2: [
                'Rekapitulasi SPM Rangkap 2', 'SPP', 'SPD (Mengetahui PA / KPA)',
                'Surat Keterangan Pengajuan Pencairan Dana',
                'Surat Pernyataan Tanggung Jawab Mutlak SPP dan SPM',
                'Surat Pernyataan Verifikasi Kelengkapan & Keabsahan Dokumen dan Lampiran SPP-LS',
                'Permohonan Pembayaran', 'Kwitansi Asli Lembar Kedua', 'Surat Perjanjian / Kontrak',
                'Berita Acara Penyerahan Hasil Pekerjaan (PPK ke PA) / BAST',
                'Berita Acara Pembayaran', 'Jaminan Pemeliharaan', 'MC 100%', 'Foto Dokumentasi',
                'Surat Pernyataan Pencatatan Barang Milik Daerah',
                'Kuitansi Pembayaran BPJS Ketenagakerjaan', 'Bukti Pembayaran Denda',
                'Bukti Upload Kontrak pada aplikasi SPSE', 'Lembar Kontrol (bila ada)'
            ]
        },
        SWAKELOLA_TERMIN: {
            label: 'LS — Swakelola (Termin / 100%)',
            kodeHeader: 'SWAKELOLA (TERMIN / 100%)',
            jenis: 'LS',
            b1: B1_LS_STD,
            b2: [
                'Rekapitulasi SPM Rangkap 2', 'SPP', 'SPD (Mengetahui PA / KPA)',
                'Surat Keterangan Pengajuan Pencairan Dana',
                'Surat Pernyataan Tanggung Jawab Mutlak SPP dan SPM',
                'Surat Pernyataan Verifikasi Kelengkapan & Keabsahan Dokumen dan Lampiran SPP-LS',
                'Kwitansi Asli Lembar Kedua', 'Kontrak Swakelola', 'Permohonan Pembayaran',
                'Berita Acara Pemeriksaan Termin / BAST (bila termin akhir)',
                'Berita Acara Pembayaran Termin',
                'Surat Pernyataan Pencatatan Barang Milik Daerah (Termin Akhir / Modal)',
                'Foto Dokumentasi menurut ajuan',
                'Bukti Upload Kontrak Swakelola pada aplikasi SPSE (Termin I)', 'Lembar Kontrol'
            ]
        }
    };

    // ========================================================================
    // UTILITAS TERBILANG & PENURUNAN NOMOR OTOMATIS DARI NO. SPM SIPD BLITAR
    // ========================================================================
    function terbilang(n) {
        n = Math.floor(Math.abs(Number(n) || 0));
        if (n === 0) return 'nol';
        const s = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
        const f = (x) => {
            if (x < 12) return s[x];
            if (x < 20) return f(x - 10) + ' belas';
            if (x < 100) return f(Math.floor(x / 10)) + ' puluh' + (x % 10 ? ' ' + f(x % 10) : '');
            if (x < 200) return 'seratus' + (x - 100 ? ' ' + f(x - 100) : '');
            if (x < 1000) return f(Math.floor(x / 100)) + ' ratus' + (x % 100 ? ' ' + f(x % 100) : '');
            if (x < 2000) return 'seribu' + (x - 1000 ? ' ' + f(x - 1000) : '');
            if (x < 1000000) return f(Math.floor(x / 1000)) + ' ribu' + (x % 1000 ? ' ' + f(x % 1000) : '');
            if (x < 1000000000) return f(Math.floor(x / 1000000)) + ' juta' + (x % 1000000 ? ' ' + f(x % 1000000) : '');
            if (x < 1000000000000) return f(Math.floor(x / 1000000000)) + ' miliar' + (x % 1000000000 ? ' ' + f(x % 1000000000) : '');
            return f(Math.floor(x / 1000000000000)) + ' triliun' + (x % 1000000000000 ? ' ' + f(x % 1000000000000) : '');
        };
        return f(n).replace(/\s+/g, ' ').trim();
    }

    function tglPanjang(iso) {
        if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(String(iso))) return iso || '-';
        const [y, m, d] = String(iso).split('-').map(Number);
        const bln = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
        return `${String(d).padStart(2, '0')} ${bln[m - 1] || ''} ${y}`;
    }

    // Turunkan No. SPP, No. SPTJM SPP, dan No. SKPPD otomatis dari No. SPM SIPD Blitar
    // Contoh: 35.05/03.0/000234/GU/1.04.2.10.0.00.01.0000/PPR2/12/2027
    function turunkanNomorDariSpm(noSpm, jenis) {
        const spm = String(noSpm || '').trim();
        const jns = String(jenis || 'GU').toUpperCase();
        const jnsSptjm = (jns === 'GD') ? 'LS' : jns;
        const ta = String(CONFIG.TAHUN_ANGGARAN || '2027');
        if (!spm) return { noSpp: '', noSptjmSpp: '', noSkppd: '' };

        const noSpp = spm.includes('/03.0/') ? spm.replace('/03.0/', '/02.0/') : spm;
        let noSptjmSpp = noSpp;
        const parts = spm.split('/');
        let urut = '';
        let skpdKode = '1.04.2.10.0.00.01';
        if (parts.length >= 6) {
            urut = parts[2] || '';
            const pJenis = parts[3] || jnsSptjm;
            noSptjmSpp = `${parts[0]}/02.0/${urut}/SPTJM-SPP-${jnsSptjm}/${parts.slice(4).join('/')}`;
            const rawSkpd = parts[4] || '1.04.2.10.0.00.01.0000';
            skpdKode = rawSkpd.replace(/\.0000$/, '');
            const tahun = /^\d{4}$/.test(parts[parts.length - 1]) ? parts[parts.length - 1] : ta;
            const noSkppd = (jns === 'UP')
                ? `${urut}/SKPPD-UP/${rawSkpd}/${parts.slice(5).join('/')}`
                : `${urut}/SKPPD-${jns === 'GD' ? 'LS' : jns}/${skpdKode}/${tahun}`;
            return { noSpp, noSptjmSpp, noSkppd };
        }
        const mUrut = spm.match(/(\d{4,6})/);
        urut = mUrut ? mUrut[1] : '000001';
        return {
            noSpp,
            noSptjmSpp: `35.05/02.0/${urut}/SPTJM-SPP-${jnsSptjm}/1.04.2.10.0.00.01.0000/M/1/${ta}`,
            noSkppd: `${urut}/SKPPD-${jns === 'GD' ? 'LS' : jns}/${skpdKode}/${ta}`
        };
    }

    // ========================================================================
    // MUAT DATA LAZY DARI SUPABASE
    // ========================================================================
    async function muatData(force = false) {
        if (!bolehLihat()) return false;
        if (sedangMuat) return false;
        if (sudahDimuat && !force) { render(); return true; }
        sedangMuat = true;
        try {
            const res = await apiPost({ action: 'load_dok_spm' }, { label: 'Memuat Kelengkapan SPP/SPM...' });
            if (res.status !== 'success') {
                showToast('Gagal memuat Kelengkapan SPP/SPM: ' + (res.message || ''), 'error');
                return false;
            }
            window.DATABASE_DOK_SPM = res.dokSpmList || [];
            window.DATABASE_REKAP_SPM = res.rekapSpmList || [];
            if (res.pbConfig && Object.keys(res.pbConfig).length) {
                window.DATABASE_PB_CONFIG = res.pbConfig;
            }
            sudahDimuat = true;
            render();
            return true;
        } catch (err) {
            if (String(err.message) !== 'Sesi berakhir') showToast('Koneksi gagal: ' + err.message, 'error');
            return false;
        } finally {
            sedangMuat = false;
        }
    }

    function bukaHalaman() {
        if (!bolehLihat()) return;
        muatData(false);
        render();
    }

    function switchSubTab(tab) {
        subTabAktif = (tab === 'rekap') ? 'rekap' : 'daftar';
        document.querySelectorAll('.dspm-subtab-panel').forEach(p => p.classList.add('hidden'));
        document.querySelectorAll('.dspm-subtab-btn').forEach(b => {
            b.className = 'dspm-subtab-btn px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 flex items-center gap-1.5 whitespace-nowrap';
        });
        const pnl = $('dspm-panel-' + subTabAktif);
        const btn = $('dspm-tab-' + subTabAktif);
        if (pnl) pnl.classList.remove('hidden');
        if (btn) btn.className = 'dspm-subtab-btn px-3.5 py-2 rounded-lg text-xs font-bold bg-sipd-navy text-white shadow-sm flex items-center gap-1.5 whitespace-nowrap';
        render();
    }

    // ========================================================================
    // RENDER HALAMAN UTAMA
    // ========================================================================
    function render() {
        if (!bolehLihat()) return;
        const role = sesiAktif.role;
        const badgeRole = $('dspmBadgeRole');
        const descHdr = $('dspmDescHeader');
        if (badgeRole) {
            badgeRole.textContent = bolehKelolaSemua()
                ? (role === 'STAFF_PPK' ? 'Staf PPK · Pengelola Penuh' : 'Super Admin · Pengelola Penuh')
                : (role === 'VERIFIKATOR' ? 'Verifikator / Bendahara Gaji (Kelola GD · Lihat Lainnya)' : 'Mode Lihat & Cetak A4');
        }
        if (descHdr) {
            descHdr.innerHTML = role === 'VERIFIKATOR'
                ? 'Sebagai <b>Verifikator (merangkap Bendahara Gaji)</b>, Anda dapat membuat &amp; mencetak kelengkapan <b>GD (Gaji/TPP/THR)</b> serta melihat/mencetak seluruh berkas UP/GU/LS untuk penelitian PPK-SKPD.'
                : (bolehKelolaSemua()
                    ? 'Cukup input <b>No. &amp; Tgl SPM</b> sekali — sistem otomatis menurunkan No. SPP, No. SPTJM, No. SKPPD, dan mencetak 4 dokumen pengantar BKAD (A4) secara instan.'
                    : 'Mode <b>Lihat &amp; Cetak A4</b>. Anda dapat mencetak ulang SPTJM SPP, SKPPD, Checklist, dan Rekapitulasi SPM maupun mengekspor register ke Excel.');
        }

        const btnBaru = $('btnDokSpmBaru');
        if (btnBaru) {
            btnBaru.classList.toggle('hidden', !bolehTambah());
            if (role === 'VERIFIKATOR') btnBaru.innerHTML = '<i class="fa-solid fa-plus"></i> Buat Kelengkapan GD (Gaji/TPP)';
            else btnBaru.innerHTML = '<i class="fa-solid fa-plus"></i> Buat Kelengkapan SPP/SPM';
        }
        const btnRekapBaru = $('btnRekapSpmBaru');
        if (btnRekapBaru) btnRekapBaru.classList.toggle('hidden', !bolehTambah());

        // KPI
        const dList = listDok();
        const rList = listRekap();
        const setT = (id, t) => { const el = $(id); if (el) el.textContent = t; };
        setT('dspmKpiTotal', String(dList.length));
        setT('dspmKpiGu', String(dList.filter(x => x.jenis === 'GU').length));
        setT('dspmKpiLs', String(dList.filter(x => x.jenis === 'LS').length));
        setT('dspmKpiGdUp', String(dList.filter(x => x.jenis === 'GD' || x.jenis === 'UP').length));
        setT('dspmKpiRekap', String(rList.length));

        if (subTabAktif === 'daftar') renderTabelDaftar();
        else renderTabelRekap();
    }

    function updateTombolGabungRekap() {
        const btn = $('btnGabungPilihRekap');
        const cntEl = $('cntPilihRekap');
        const n = pilihanRekap.size;
        if (cntEl) cntEl.textContent = String(n);
        if (btn) btn.classList.toggle('hidden', !bolehTambah() || n === 0);
    }

    function togglePilihRekap(idDok, checked) {
        if (checked) pilihanRekap.add(idDok);
        else pilihanRekap.delete(idDok);
        updateTombolGabungRekap();
    }

    function renderTabelDaftar() {
        const tbody = $('tabelDokSpmBody');
        if (!tbody) return;
        const q = (v('cariDokSpm') || '').toLowerCase();
        const fJns = v('filterJenisDokSpm') || 'ALL';

        const rows = listDok().filter(d => {
            if (fJns !== 'ALL' && d.jenis !== fJns) return false;
            if (q) {
                const hay = `${d.noSpm} ${d.noSpp} ${d.noSkppd} ${d.penerima} ${d.uraian} ${d.kegiatan} ${d.subKegiatan}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        updateTombolGabungRekap();

        if (!rows.length) {
            tbody.innerHTML = '<tr><td colspan="7" class="text-center py-10 text-slate-400 font-medium">Belum ada data kelengkapan SPP/SPM luar SIPD. Klik tombol <b>+ Buat Kelengkapan SPP/SPM</b> untuk mulai membuat.</td></tr>';
            return;
        }

        const badgeJns = (j) => {
            const cls = {
                UP: 'bg-amber-50 text-amber-800 border-amber-200',
                GU: 'bg-indigo-50 text-indigo-700 border-indigo-200',
                LS: 'bg-purple-50 text-purple-700 border-purple-200',
                GD: 'bg-cyan-50 text-cyan-800 border-cyan-200'
            }[j] || 'bg-slate-100 text-slate-700 border-slate-200';
            return `<span class="px-1.5 py-0.5 rounded border text-[9px] font-bold ${cls}">${e(j)}</span>`;
        };

        tbody.innerHTML = rows.map(d => {
            const canEdit = bolehKelolaJenis(d.jenis);
            const tpl = CHECKLIST_TEMPLATES[d.varianChecklist] || CHECKLIST_TEMPLATES[d.jenis] || CHECKLIST_TEMPLATES.GU;
            const checked = pilihanRekap.has(d.idDok) ? 'checked' : '';
            return `<tr class="hover:bg-slate-50/70 transition-colors">
                <td class="py-3 px-2.5 text-center align-top">
                    ${canEdit ? `<input type="checkbox" ${checked} onchange="DOK_SPM.togglePilihRekap('${e(d.idDok)}', this.checked)" class="rounded cursor-pointer" title="Centang untuk gabung ke Rekapitulasi SPM">` : ''}
                </td>
                <td class="py-3 px-3 align-top whitespace-nowrap">
                    <div class="font-semibold text-slate-700">${formatTanggalIndo(d.tglSpm)}</div>
                    <div class="mt-1 flex items-center gap-1">${badgeJns(d.jenis)}<span class="text-[9px] text-slate-400 truncate max-w-[110px]" title="${e(tpl.label)}">${e(d.varianChecklist)}</span></div>
                </td>
                <td class="py-3 px-3 align-top max-w-[230px] whitespace-normal break-all">
                    <div class="font-mono font-bold text-slate-800 text-[10px]">${e(d.noSpm)}</div>
                    <div class="font-mono text-[9px] text-slate-400 mt-0.5">SKPPD: ${e(d.noSkppd || '-')}</div>
                </td>
                <td class="py-3 px-3 align-top max-w-[260px] whitespace-normal break-words">
                    <div class="font-bold text-purple-800 text-[11px]">${e(d.penerima || '-')}</div>
                    <div class="text-[10px] text-slate-600 line-clamp-2 mt-0.5" title="${e(d.uraian)}">${e(d.uraian)}</div>
                    ${d.subKegiatan ? `<div class="text-[9px] text-slate-400 mt-0.5 truncate">${e(d.subKegiatan)}</div>` : ''}
                </td>
                <td class="py-3 px-3 align-top text-right font-mono whitespace-nowrap">
                    <div class="font-bold text-slate-800">${rp(d.nilaiKotor)}</div>
                    ${d.nilaiPotongan > 0 ? `<div class="text-[9px] text-amber-700">Pot: ${rp(d.nilaiPotongan)}</div>` : ''}
                    <div class="text-[10px] text-emerald-700 font-bold">Bersih: ${rp(d.nilaiBersih)}</div>
                </td>
                <td class="py-3 px-3 align-top text-center">
                    <div class="flex flex-wrap justify-center gap-1">
                        <button type="button" onclick="DOK_SPM.cetakPaket('${e(d.idDok)}')" class="px-2 py-1 bg-sipd-navy hover:bg-slate-800 text-white rounded text-[10px] font-bold shadow-sm" title="Cetak 3 Dokumen Sekaligus (SPTJM + SKPPD + Checklist)"><i class="fa-solid fa-print me-1"></i>Paket 3-in-1</button>
                        <button type="button" onclick="DOK_SPM.cetakSptjm('${e(d.idDok)}')" class="px-2 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 rounded text-[10px] font-bold" title="Cetak SPTJM SPP (A4)">SPTJM</button>
                        <button type="button" onclick="DOK_SPM.cetakSkppd('${e(d.idDok)}')" class="px-2 py-1 bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 rounded text-[10px] font-bold" title="Cetak SKPPD (A4)">SKPPD</button>
                        <button type="button" onclick="DOK_SPM.cetakChecklist('${e(d.idDok)}')" class="px-2 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded text-[10px] font-bold" title="Cetak Tanda Terima / Checklist Berkas (A4)">Checklist</button>
                    </div>
                </td>
                <td class="py-3 px-2.5 align-top text-center whitespace-nowrap">
                    ${canEdit ? `<button type="button" onclick="DOK_SPM.bukaModalDok('${e(d.idDok)}')" class="px-2 py-1 bg-amber-500 hover:bg-amber-600 text-white rounded text-[10px] font-bold mr-1" title="Edit"><i class="fa-solid fa-pen"></i></button><button type="button" onclick="DOK_SPM.hapusDok('${e(d.idDok)}')" class="px-2 py-1 bg-red-600 hover:bg-red-700 text-white rounded text-[10px] font-bold" title="Hapus"><i class="fa-solid fa-trash"></i></button>` : '<span class="text-[10px] text-slate-400 italic">Lihat</span>'}
                </td>
            </tr>`;
        }).join('');
    }

    function renderTabelRekap() {
        const tbody = $('tabelRekapSpmBody');
        if (!tbody) return;
        const rows = listRekap();
        if (!rows.length) {
            tbody.innerHTML = '<tr><td colspan="7" class="text-center py-10 text-slate-400 font-medium">Belum ada surat Rekapitulasi SPM. Centang 1 atau lebih SPM di tab Daftar lalu klik <b>Buat Rekapitulasi SPM</b>.</td></tr>';
            return;
        }
        const dokMap = {};
        listDok().forEach(d => { dokMap[d.idDok] = d; });

        tbody.innerHTML = rows.map(r => {
            const canEdit = bolehKelolaJenis(r.jenis);
            const ids = Array.isArray(r.dokIds) ? r.dokIds : [];
            const ringkasSpm = ids.slice(0, 3).map(id => dokMap[id] ? dokMap[id].noSpm : id).join(', ') + (ids.length > 3 ? ` (+${ids.length - 3} lainnya)` : '');
            return `<tr class="hover:bg-slate-50/70 transition-colors">
                <td class="py-3 px-3 align-top whitespace-nowrap font-mono font-bold text-sipd-navy">${e(r.noRekapLengkap)}</td>
                <td class="py-3 px-3 align-top whitespace-nowrap">${formatTanggalIndo(r.tglRekap)}<div class="mt-1"><span class="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-[9px] font-bold text-slate-700">${e(r.jenis)}</span></div></td>
                <td class="py-3 px-3 align-top max-w-[280px] whitespace-normal break-all">
                    <div class="font-bold text-slate-700 text-[11px]">${ids.length} SPM tergabung</div>
                    <div class="font-mono text-[9px] text-slate-500 mt-0.5">${e(ringkasSpm || '-')}</div>
                </td>
                <td class="py-3 px-3 align-top text-right font-mono font-bold text-slate-800 whitespace-nowrap">${rp(r.totalKotor)}</td>
                <td class="py-3 px-3 align-top text-right font-mono text-amber-700 whitespace-nowrap">${rp(r.totalPotongan)}</td>
                <td class="py-3 px-3 align-top text-right font-mono font-bold text-emerald-700 whitespace-nowrap">${rp(r.totalBersih)}</td>
                <td class="py-3 px-3 align-top text-center whitespace-nowrap">
                    <button type="button" onclick="DOK_SPM.cetakRekapSpm('${e(r.idRekap)}')" class="px-2.5 py-1 bg-sipd-navy hover:bg-slate-800 text-white rounded text-[10px] font-bold mr-1"><i class="fa-solid fa-print me-1"></i>Cetak A4</button>
                    ${canEdit ? `<button type="button" onclick="DOK_SPM.bukaModalRekap('${e(r.idRekap)}')" class="px-2 py-1 bg-amber-500 hover:bg-amber-600 text-white rounded text-[10px] font-bold mr-1" title="Edit"><i class="fa-solid fa-pen"></i></button><button type="button" onclick="DOK_SPM.hapusRekap('${e(r.idRekap)}')" class="px-2 py-1 bg-red-600 hover:bg-red-700 text-white rounded text-[10px] font-bold" title="Hapus"><i class="fa-solid fa-trash"></i></button>` : ''}
                </td>
            </tr>`;
        }).join('');
    }

    // ========================================================================
    // FORM BUAT / EDIT KELENGKAPAN SPP/SPM
    // ========================================================================
    function isiDropdownVarian(jenis, terpilih) {
        const sel = $('dspmVarian');
        if (!sel) return;
        const keys = Object.keys(CHECKLIST_TEMPLATES).filter(k => {
            if (jenis === 'LS') return CHECKLIST_TEMPLATES[k].jenis === 'LS';
            return CHECKLIST_TEMPLATES[k].jenis === jenis;
        });
        sel.innerHTML = keys.map(k => `<option value="${e(k)}">${e(CHECKLIST_TEMPLATES[k].label)}</option>`).join('');
        if (terpilih && keys.includes(terpilih)) sel.value = terpilih;
        else if (keys.length) sel.value = keys[0];
    }

    function isiDropdownTarikSpj(jenis) {
        const box = $('boxDspmTarikSpj');
        const sel = $('dspmTarikSpj');
        if (!box || !sel) return;
        if (jenis !== 'LS') {
            box.classList.add('hidden');
            sel.innerHTML = '<option value="">-- Input Manual --</option>';
            return;
        }
        box.classList.remove('hidden');
        const lsList = (spjData || []).filter(x =>
            String(x.jenisSurat) === 'LS' &&
            ['DISETUJUI', 'PROSES_SPM', 'CAIR_SP2D', 'SUDAH DIPINDAHBUKUKAN'].includes(String(x.status || ''))
        );
        let h = '<option value="">-- Opsional: Tarik otomatis dari SPJ LS Disetujui / Input Manual (Bansos dll.) --</option>';
        lsList.forEach(x => {
            h += `<option value="${e(x.id)}">${e(x.npd)} (${e(x.tahap || 'LS')}) — ${e(x.namaCv || '-')} — ${rp(x.nominal)}</option>`;
        });
        sel.innerHTML = h;
    }

    function ubahJenisForm() {
        const jns = v('dspmJenis') || 'GU';
        const c = cfg();
        isiDropdownVarian(jns);
        isiDropdownTarikSpj(jns);
        if (!v('dspmId')) {
            if (jns === 'UP' || jns === 'GU' || jns === 'GD') {
                $('dspmPenerima').value = c.nama_rek_asal || 'BP DINAS PERKIM KAB BLITAR';
                $('dspmAlamatPenerima').value = c.alamat_dinas || 'Jl. S. Supriyadi No. 86 Gedog Sananwetan Blitar';
                if (jns === 'GD') $('dspmJenisBelanja').value = 'Pegawai';
                else $('dspmJenisBelanja').value = 'Operasional';
            } else {
                if ($('dspmPenerima').value === (c.nama_rek_asal || 'BP DINAS PERKIM KAB BLITAR')) {
                    $('dspmPenerima').value = '';
                    $('dspmAlamatPenerima').value = '';
                }
            }
        }
        sinkronNomorOtomatis();
    }

    function tarikDariSpjLs() {
        const idSpj = v('dspmTarikSpj');
        if (!idSpj) return;
        const s = (spjData || []).find(x => String(x.id) === idSpj);
        if (!s) return;
        const k = (window.DATABASE_KONTRAK || []).find(b => (s.kodeBap && String(b.kodeSpj) === String(s.kodeBap)));
        const cv = (window.DATABASE_PENYEDIA || []).find(p => String(p.pelaksana || '').trim().toUpperCase() === String(s.namaCv || '').trim().toUpperCase());

        $('dspmPenerima').value = (k && k.pelaksana) || s.namaCv || '';
        $('dspmAlamatPenerima').value = (cv && cv.alamat) || '';
        $('dspmKegiatan').value = (k && k.kegiatan) || s.kegiatan || '';
        $('dspmSubKegiatan').value = (k && k.subKegiatan) || s.subKegiatan || '';
        $('dspmUraian').value = (k && k.uraian) || s.uraian || '';
        const tahap = (k && k.tahapBayar) || s.tahap || '100%';
        $('dspmTermyn').value = (tahap === 'UM' || tahap === 'UM JASA') ? 'Uang Muka' : (tahap === 'I (100)' || tahap === '100' || tahap === '100 JASA' ? '(100%)/SEKALIGUS' : tahap);

        const kotor = Math.round(Number(k ? k.pembayaranBapIni : s.nominal) || 0);
        const pot = k ? Math.round(Number(k.totalPajak) || ((Number(k.ppn) || 0) + (Number(k.nilaiPph) || 0))) : 0;
        $('dspmKotor').value = kotor;
        $('dspmPotongan').value = pot;
        hitungBersihForm();

        if (s.noSpm) $('dspmNoSpm').value = s.noSpm;
        if (s.tglSpm) { $('dspmTglSpm').value = s.tglSpm; $('dspmTglSpp').value = s.tglSpm; }
        sinkronNomorOtomatis();

        // Sarankan varian checklist paling sesuai
        let sarankan = 'KONST_LT200_100';
        const nilaiKontrak = k ? (Number(k.nilaiKontrakAktif) || Number(k.nilaiKontrak) || kotor) : kotor;
        const isJasa = (tahap === 'UM JASA' || tahap === '100 JASA');
        const isUm = (tahap === 'UM' || tahap === 'UM JASA');
        if (!k && kotor <= 10000000) sarankan = 'PBJ_SD_10';
        else if (!k && kotor <= 50000000) sarankan = 'PBJ_10_50';
        else if (isJasa) sarankan = isUm ? 'KONS_LT100_UM' : (nilaiKontrak > 100000000 ? 'KONS_GT100_TERMIN' : 'KONS_LT100_100');
        else if (nilaiKontrak > 200000000) sarankan = isUm ? 'KONST_GT200_UM' : 'KONST_GT200_100';
        else sarankan = isUm ? 'KONST_LT200_UM' : 'KONST_LT200_100';
        isiDropdownVarian('LS', sarankan);
    }

    function sinkronNomorOtomatis() {
        const noSpm = v('dspmNoSpm');
        const jns = v('dspmJenis') || 'GU';
        const res = turunkanNomorDariSpm(noSpm, jns);
        if ($('dspmNoSpp')) $('dspmNoSpp').value = res.noSpp;
        if ($('dspmNoSptjm')) $('dspmNoSptjm').value = res.noSptjmSpp;
        if ($('dspmNoSkppd')) $('dspmNoSkppd').value = res.noSkppd;
        if ($('dspmTglSpp') && !$('dspmTglSpp').value && v('dspmTglSpm')) {
            $('dspmTglSpp').value = v('dspmTglSpm');
        }
    }

    function hitungBersihForm() {
        const k = Math.max(0, Math.round(Number(v('dspmKotor')) || 0));
        const p = Math.max(0, Math.round(Number(v('dspmPotongan')) || 0));
        const b = Math.max(0, k - p);
        if ($('dspmBersihPreview')) $('dspmBersihPreview').textContent = rp(b);
        if ($('dspmTerbilangPreview')) $('dspmTerbilangPreview').textContent = k > 0 ? (terbilang(k) + ' rupiah') : '-';
    }

    function bukaModalDok(idDok) {
        if (!bolehTambah()) { showToast('Peran Anda hanya dapat melihat & mencetak kelengkapan SPP/SPM.', 'warning'); return; }
        const d = idDok ? listDok().find(x => x.idDok === idDok) : null;
        if (d && !bolehKelolaJenis(d.jenis)) {
            showToast('Anda tidak memiliki hak mengedit dokumen jenis ' + d.jenis + '.', 'warning');
            return;
        }
        const onlyGd = sesiAktif.role === 'VERIFIKATOR';
        const selJenis = $('dspmJenis');
        if (selJenis) {
            if (onlyGd) {
                selJenis.innerHTML = '<option value="GD">GD — LS Gaji, P3K, Paruh Waktu, TPP &amp; THR</option>';
                selJenis.value = 'GD';
            } else {
                selJenis.innerHTML = '<option value="GU">GU — Ganti Uang Persediaan</option><option value="LS">LS — Langsung (Kontrak / Non-BAP / Bansos)</option><option value="GD">GD — LS Gaji, P3K, Paruh Waktu, TPP &amp; THR</option><option value="UP">UP — Uang Persediaan</option>';
                selJenis.value = d ? d.jenis : 'LS';
            }
        }

        $('dspmId').value = d ? d.idDok : '';
        $('dspmModalJudul').textContent = d ? 'Edit Kelengkapan SPP/SPM Luar SIPD' : 'Buat Kelengkapan SPP/SPM Luar SIPD';
        isiDropdownVarian(selJenis.value, d ? d.varianChecklist : '');
        isiDropdownTarikSpj(selJenis.value);

        $('dspmTarikSpj').value = d ? (d.idSpj || '') : '';
        $('dspmNoSpm').value = d ? d.noSpm : '';
        $('dspmTglSpm').value = d ? (d.tglSpm || hariIniIso()) : hariIniIso();
        $('dspmTglSpp').value = d ? (d.tglSpp || d.tglSpm || hariIniIso()) : hariIniIso();
        $('dspmNoSpp').value = d ? d.noSpp : '';
        $('dspmNoSptjm').value = d ? d.noSptjmSpp : '';
        $('dspmNoSkppd').value = d ? d.noSkppd : '';
        const c = cfg();
        $('dspmPenerima').value = d ? d.penerima : (selJenis.value === 'LS' ? '' : (c.nama_rek_asal || 'BP DINAS PERKIM KAB BLITAR'));
        $('dspmAlamatPenerima').value = d ? d.alamatPenerima : (selJenis.value === 'LS' ? '' : (c.alamat_dinas || 'Jl. S. Supriyadi No. 86 Gedog Sananwetan Blitar'));
        $('dspmKegiatan').value = d ? d.kegiatan : '';
        $('dspmSubKegiatan').value = d ? d.subKegiatan : '';
        $('dspmUraian').value = d ? d.uraian : '';
        $('dspmTermyn').value = d ? d.termyn : (selJenis.value === 'LS' ? '(100%)/SEKALIGUS' : '');
        $('dspmJenisBelanja').value = d ? (d.jenisBelanja || 'Operasional') : (selJenis.value === 'GD' ? 'Pegawai' : 'Operasional');
        $('dspmKotor').value = d ? d.nilaiKotor : '';
        $('dspmPotongan').value = d ? d.nilaiPotongan : '0';
        $('dspmCatatan').value = d ? (d.catatan || '') : '';

        if (!d && v('dspmNoSpm')) sinkronNomorOtomatis();
        hitungBersihForm();
        openModal('modalDokSpm');
    }

    function simpanDok(ev) {
        ev.preventDefault();
        const jns = v('dspmJenis');
        if (!bolehKelolaJenis(jns)) { showToast('Anda tidak memiliki hak menyimpan jenis ' + jns + '.', 'warning'); return; }
        const btn = $('btnSimpanDokSpm'), asli = btn.innerHTML;
        btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-1"></i>Menyimpan...';

        const payload = {
            action: 'dok_spm_simpan',
            idDok: v('dspmId'),
            jenis: jns,
            varianChecklist: v('dspmVarian'),
            idSpj: v('dspmTarikSpj'),
            noSpm: v('dspmNoSpm'),
            tglSpm: v('dspmTglSpm'),
            noSpp: v('dspmNoSpp'),
            tglSpp: v('dspmTglSpp') || v('dspmTglSpm'),
            noSptjmSpp: v('dspmNoSptjm'),
            noSkppd: v('dspmNoSkppd'),
            penerima: v('dspmPenerima'),
            alamatPenerima: v('dspmAlamatPenerima'),
            kegiatan: v('dspmKegiatan'),
            subKegiatan: v('dspmSubKegiatan'),
            uraian: v('dspmUraian'),
            termyn: v('dspmTermyn'),
            jenisBelanja: v('dspmJenisBelanja'),
            nilaiKotor: v('dspmKotor'),
            nilaiPotongan: v('dspmPotongan') || '0',
            catatan: v('dspmCatatan')
        };

        apiPost(payload)
            .then(res => {
                if (res.status !== 'success') { showToast('Gagal menyimpan: ' + res.message, 'error'); return; }
                closeModal('modalDokSpm');
                showToast('Kelengkapan SPP/SPM tersimpan. Siap cetak A4!');
                return muatData(true).then(() => { if (payload.idSpj) tarikDataDariServer(true); });
            })
            .catch(err => { if (String(err.message) !== 'Sesi berakhir') showToast('Koneksi gagal: ' + err.message, 'error'); })
            .finally(() => { btn.disabled = false; btn.innerHTML = asli; });
    }

    async function hapusDok(idDok) {
        const d = listDok().find(x => x.idDok === idDok);
        if (!d || !bolehKelolaJenis(d.jenis)) return;
        const ok = await tanyaKonfirmasi({
            judul: 'Hapus Kelengkapan SPP/SPM?',
            pesan: `Dokumen ${d.jenis} (${d.noSpm}) akan dihapus dari register kelengkapan luar SIPD.`,
            labelYa: 'Ya, Hapus',
            tipe: 'danger'
        });
        if (!ok) return;
        apiPost({ action: 'dok_spm_hapus', idDok })
            .then(res => {
                if (res.status !== 'success') { showToast('Gagal menghapus: ' + res.message, 'error'); return; }
                pilihanRekap.delete(idDok);
                showToast('Data kelengkapan SPP/SPM dihapus.');
                return muatData(true);
            })
            .catch(err => { if (String(err.message) !== 'Sesi berakhir') showToast('Koneksi gagal: ' + err.message, 'error'); });
    }

    // ========================================================================
    // FORM REKAPITULASI SPM (BUNDEL MULTI-SPM KE BKAD)
    // ========================================================================
    function bukaModalRekap(idRekap, preselectIds) {
        if (!bolehTambah()) return;
        const r = idRekap ? listRekap().find(x => x.idRekap === idRekap) : null;
        if (r && !bolehKelolaJenis(r.jenis)) { showToast('Anda tidak memiliki hak mengedit Rekap SPM ini.', 'warning'); return; }

        const onlyGd = sesiAktif.role === 'VERIFIKATOR';
        const selJns = $('rspmJenis');
        if (selJns) {
            if (onlyGd) {
                selJns.innerHTML = '<option value="GD">GD — Rekap SPM Gaji / TPP</option>';
                selJns.value = 'GD';
            } else {
                selJns.innerHTML = '<option value="GU">GU — Rekap SPM GU</option><option value="LS">LS — Rekap SPM LS</option><option value="GD">GD — Rekap SPM Gaji / TPP</option><option value="UP">UP — Rekap SPM UP</option>';
                let defJns = r ? r.jenis : 'LS';
                if (!r && Array.isArray(preselectIds) && preselectIds.length) {
                    const firstD = listDok().find(x => x.idDok === preselectIds[0]);
                    if (firstD) defJns = firstD.jenis;
                }
                selJns.value = defJns;
            }
        }
        $('rspmId').value = r ? r.idRekap : '';
        $('rspmModalJudul').textContent = r ? `Edit Rekapitulasi SPM (${r.noRekapLengkap})` : 'Buat Surat Rekapitulasi SPM (Kirim BKAD)';
        $('rspmNoLengkap').value = r ? r.noRekapLengkap : '';
        $('rspmTgl').value = r ? (r.tglRekap || hariIniIso()) : hariIniIso();
        $('rspmCatatan').value = r ? (r.catatan || '') : '';

        const chosen = new Set(r ? (r.dokIds || []) : (preselectIds || []));
        renderDaftarPilihRekap(chosen);
        openModal('modalRekapSpm');
    }

    function buatRekapDariPilihan() {
        const ids = Array.from(pilihanRekap);
        if (!ids.length) { showToast('Centang minimal 1 dokumen SPM terlebih dahulu.', 'warning'); return; }
        bukaModalRekap('', ids);
    }

    function renderDaftarPilihRekap(chosenSet) {
        const wadah = $('rspmDaftarCek');
        if (!wadah) return;
        const jns = v('rspmJenis') || 'GU';
        const kandidat = listDok().filter(d => d.jenis === jns);
        if (!kandidat.length) {
            wadah.innerHTML = `<div class="text-xs text-slate-400 italic py-4 text-center">Belum ada dokumen SPM berjenis ${e(jns)}. Buat dulu di tab Daftar Kelengkapan SPP/SPM.</div>`;
            return;
        }
        wadah.innerHTML = kandidat.map(d => {
            const chk = (chosenSet && chosenSet.has(d.idDok)) ? 'checked' : '';
            return `<label class="flex items-start gap-2.5 p-2 rounded border border-slate-200 hover:bg-slate-50 cursor-pointer text-xs">
                <input type="checkbox" name="rspmDokChk" value="${e(d.idDok)}" ${chk} class="mt-0.5 rounded">
                <div class="min-w-0 flex-1">
                    <div class="font-mono font-bold text-slate-800 text-[11px] break-all">${e(d.noSpm)}</div>
                    <div class="text-[10px] text-slate-500">${e(d.penerima)} &middot; <span class="font-mono font-bold text-emerald-700">${rp(d.nilaiKotor)}</span> (Bersih ${rp(d.nilaiBersih)})</div>
                </div>
            </label>`;
        }).join('');
    }

    function simpanRekap(ev) {
        ev.preventDefault();
        const jns = v('rspmJenis');
        if (!bolehKelolaJenis(jns)) return;
        const dokIds = Array.from(document.querySelectorAll('input[name="rspmDokChk"]:checked')).map(el => el.value);
        if (!dokIds.length) { showToast('Pilih minimal 1 dokumen SPM.', 'warning'); return; }

        const btn = $('btnSimpanRekapSpm'), asli = btn.innerHTML;
        btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-1"></i>Menyimpan...';
        apiPost({
            action: 'rekap_spm_simpan',
            idRekap: v('rspmId'),
            jenis: jns,
            noRekapLengkap: v('rspmNoLengkap'),
            tglRekap: v('rspmTgl'),
            dokIds,
            catatan: v('rspmCatatan')
        })
            .then(res => {
                if (res.status !== 'success') { showToast('Gagal menyimpan Rekap SPM: ' + res.message, 'error'); return; }
                pilihanRekap.clear();
                closeModal('modalRekapSpm');
                showToast('Rekapitulasi SPM tersimpan (' + (res.noRekapLengkap || '') + ').');
                return muatData(true).then(() => switchSubTab('rekap'));
            })
            .catch(err => { if (String(err.message) !== 'Sesi berakhir') showToast('Koneksi gagal: ' + err.message, 'error'); })
            .finally(() => { btn.disabled = false; btn.innerHTML = asli; });
    }

    async function hapusRekap(idRekap) {
        const r = listRekap().find(x => x.idRekap === idRekap);
        if (!r || !bolehKelolaJenis(r.jenis)) return;
        const ok = await tanyaKonfirmasi({
            judul: 'Hapus Surat Rekapitulasi SPM?',
            pesan: `Rekap SPM ${r.noRekapLengkap} akan dihapus (dokumen SPP/SPM di dalamnya tetap aman).`,
            labelYa: 'Ya, Hapus',
            tipe: 'danger'
        });
        if (!ok) return;
        apiPost({ action: 'rekap_spm_hapus', idRekap })
            .then(res => {
                if (res.status !== 'success') { showToast('Gagal menghapus: ' + res.message, 'error'); return; }
                showToast('Rekapitulasi SPM dihapus.');
                return muatData(true);
            })
            .catch(err => { if (String(err.message) !== 'Sesi berakhir') showToast('Koneksi gagal: ' + err.message, 'error'); });
    }

    // ========================================================================
    // GENERATOR CETAK A4 INSTAN (SPTJM SPP, SKPPD, CHECKLIST, PAKET 3-IN-1, REKAP SPM)
    // ========================================================================
    function kopSuratHtml() {
        const c = cfg();
        const namaDinas = c.nama_dinas || 'DINAS PERUMAHAN RAKYAT, KAWASAN PERMUKIMAN, DAN PERTANAHAN';
        const alamat = c.alamat_dinas || 'Jl. S. Supriyadi No. 86 Telp. (0342) 801317 Kode Pos 66132';
        return `<div class="kop">
            <img src="Logo_KabBlitar.png" alt="Logo" class="kop-logo" onerror="this.style.display='none'">
            <div class="kop-txt">
                <div class="k1">PEMERINTAH KABUPATEN BLITAR</div>
                <div class="k2">${e(namaDinas)}</div>
                <div class="k3">${e(alamat)}</div>
                <div class="k4">B L I T A R</div>
            </div>
        </div>`;
    }

    function htmlHalamanSptjm(d) {
        const c = cfg();
        const paNama = c.pa_nama || 'ANTONIUS NANANG ADI PUTRANTO, ST, MT';
        const paNip = c.pa_nip || '19780714 200212 1 006';
        const namaDinas = 'Dinas Perumahan Rakyat, Kawasan Permukiman dan Pertanahan';
        const labelJenisSpp = d.jenis === 'UP' ? 'Surat Permintaan Pembayaran Uang Persediaan (SPP-UP)'
            : (d.jenis === 'GU' ? 'Surat Permintaan Pembayaran Ganti Uang (SPP-GU)'
            : (d.jenis === 'GD' ? 'Surat Permintaan Pembayaran Langsung Gaji dan Tunjangan (SPP-LS(GD))'
            : 'Surat Permintaan Pembayaran Langsung (SPP-LS)'));

        return `<div class="sheet">
            ${kopSuratHtml()}
            <div class="judul-doc">SURAT PERNYATAAN TANGGUNG JAWAB MUTLAK SPP</div>
            <div class="sub-doc">Nomor : ${e(d.noSptjmSpp || d.noSpp)}</div>
            <p class="mt16">Yang bertanda tangan di bawah ini :</p>
            <table class="tbl-bio">
                <tr><td style="width:120px;">Nama</td><td style="width:14px;">:</td><td><b>${e(paNama)}</b></td></tr>
                <tr><td>NIP</td><td>:</td><td>${e(paNip)}</td></tr>
                <tr><td>Jabatan</td><td>:</td><td>Pengguna Anggaran</td></tr>
                <tr><td>SKPD</td><td>:</td><td>${e(namaDinas)} Kabupaten Blitar</td></tr>
            </table>
            <p class="paragraf">Dengan ini menyatakan bahwa ${labelJenisSpp} nomor <b>${e(d.noSpp)}</b> tanggal <b>${e(tglPanjang(d.tglSpp || d.tglSpm))}</b> sebesar <b>Rp ${numId(d.nilaiKotor)}</b> (<i>${e(terbilang(d.nilaiKotor))} rupiah</i>) untuk keperluan <b>${e(d.uraian)}</b> dan Penyerahan Dokumen berupa bukti-bukti pengeluaran yang sah dan lengkap sesuai dengan kelengkapan persyaratan yang ditetapkan dalam peraturan perundang-undangan adalah benar dan dapat saya pertanggungjawabkan.</p>
            <p class="paragraf">Demikian Surat Pernyataan Tanggung Jawab Mutlak ini saya buat untuk dipergunakan sebagaimana mestinya.</p>
            <table class="tbl-ttd">
                <tr>
                    <td style="width:52%;"></td>
                    <td style="width:48%; text-align:center;">
                        <div>${e(c.kota_surat || 'Blitar')}, ${e(tglPanjang(d.tglSpp || d.tglSpm))}</div>
                        <div>Mengetahui,</div>
                        <div><b>Pengguna Anggaran</b></div>
                        <div style="height:68px;"></div>
                        <div style="text-decoration:underline;font-weight:bold;">${e(paNama)}</div>
                        <div>NIP. ${e(paNip)}</div>
                    </td>
                </tr>
            </table>
        </div>`;
    }

    function htmlHalamanSkppd(d) {
        const c = cfg();
        const paNama = c.pa_nama || 'ANTONIUS NANANG ADI PUTRANTO, ST, MT';
        const paPangkat = c.pa_pangkat || 'Pembina Tk. I';
        const paNip = c.pa_nip || '19780714 200212 1 006';
        const ppkNama = c.ppk_nama || 'EDDY PURWANTO, ST.';
        const ppkPangkat = c.ppk_pangkat || 'Pembina';
        const ppkNip = c.ppk_nip || '19740206 200312 1 005';
        const jenisDana = d.jenis === 'UP' ? 'Uang Persediaan (UP)' : (d.jenis === 'GU' ? 'Ganti Uang Persediaan (GU)' : 'Langsung (LS)');

        return `<div class="sheet">
            ${kopSuratHtml()}
            <div class="judul-doc">SURAT KETERANGAN PENGAJUAN PENCAIRAN DANA</div>
            <div class="sub-doc">Nomor : ${e(d.noSkppd || '-')}</div>
            <p class="paragraf mt16">Yang bertanda tangan di bawah ini, Pejabat Penatausahaan Keuangan (PPK) Dinas Perumahan Rakyat, Kawasan Permukiman, dan Pertanahan Kabupaten Blitar menerangkan dengan sebenarnya bahwa :</p>
            <table class="tbl-bio">
                <tr><td style="width:24px;vertical-align:top;">1.</td><td style="width:120px;vertical-align:top;">Kegiatan / Uraian</td><td style="width:14px;vertical-align:top;">:</td><td>${e(d.uraian)}</td></tr>
                <tr><td style="vertical-align:top;">2.</td><td style="vertical-align:top;">Jumlah Dana</td><td style="vertical-align:top;">:</td><td><b>Rp ${numId(d.nilaiKotor)}</b><br><i style="font-size:10.5px;">(${e(terbilang(d.nilaiKotor))} rupiah)</i></td></tr>
                <tr><td style="vertical-align:top;">3.</td><td style="vertical-align:top;">No. SPP</td><td style="vertical-align:top;">:</td><td style="font-family:Consolas,monospace;font-size:10.5px;">${e(d.noSpp)}</td></tr>
                <tr><td style="vertical-align:top;">4.</td><td style="vertical-align:top;">No. SPM</td><td style="vertical-align:top;">:</td><td style="font-family:Consolas,monospace;font-size:10.5px;">${e(d.noSpm)}</td></tr>
            </table>
            <p class="paragraf">Berkas pengajuan pencairan dana ${jenisDana} sebagaimana tersebut di atas, telah diadakan penelitian tentang kelengkapan dan keabsahan data-data pada dokumen-dokumen pengajuan serta telah diverifikasi dengan baik dan benar, selanjutnya untuk dapat diproses pencairannya.</p>
            <p class="paragraf">Demikian Surat Keterangan ini dibuat untuk dapat dipergunakan sebagaimana mestinya.</p>
            <table class="tbl-ttd">
                <tr>
                    <td style="width:48%; text-align:center; vertical-align:top;">
                        <div>&nbsp;</div>
                        <div>Mengetahui,</div>
                        <div><b>Pengguna Anggaran</b></div>
                        <div style="height:64px;"></div>
                        <div style="text-decoration:underline;font-weight:bold;">${e(paNama)}</div>
                        <div>${e(paPangkat)}</div>
                        <div>NIP. ${e(paNip)}</div>
                    </td>
                    <td style="width:52%; text-align:center; vertical-align:top;">
                        <div>${e(c.kota_surat || 'Blitar')}, ${e(tglPanjang(d.tglSpm))}</div>
                        <div><b>PPK Dinas Perumahan Rakyat, Kawasan Permukiman,</b></div>
                        <div><b>dan Pertanahan Kabupaten Blitar</b></div>
                        <div style="height:64px;"></div>
                        <div style="text-decoration:underline;font-weight:bold;">${e(ppkNama)}</div>
                        <div>${e(ppkPangkat)}</div>
                        <div>NIP. ${e(ppkNip)}</div>
                    </td>
                </tr>
            </table>
        </div>`;
    }

    function htmlHalamanChecklist(d) {
        const c = cfg();
        const tpl = CHECKLIST_TEMPLATES[d.varianChecklist] || CHECKLIST_TEMPLATES[d.jenis] || CHECKLIST_TEMPLATES.GU;
        const ta = String(d.tahunAnggaran || CONFIG.TAHUN_ANGGARAN || '2027');
        const isLs = d.jenis === 'LS' || d.jenis === 'GD';
        const lblSpp = d.jenis === 'UP' ? 'SPP - UP' : (d.jenis === 'GU' ? 'SPP - GU' : 'SPP - LS');
        const lblSpm = d.jenis === 'UP' ? 'SPM - UP' : (d.jenis === 'GU' ? 'SPM - GU' : 'SPM - LS');

        const barisMeta = isLs ? `
            <tr><td style="width:140px;">Diterima Tanggal</td><td style="width:10px;">:</td><td>${e(tglPanjang(d.tglSpm))}</td><td style="width:75px;">Termyn</td><td style="width:10px;">:</td><td style="width:120px;">${e(d.termyn || '(100%)')}</td></tr>
            <tr><td>Pelaksana / Penerima</td><td>:</td><td><b>${e(d.penerima || '-')}</b></td><td>Belanja</td><td>:</td><td>${e(d.jenisBelanja || 'Operasional')}</td></tr>
            <tr><td style="vertical-align:top;">Paket Pekerjaan</td><td style="vertical-align:top;">:</td><td colspan="4">${e(d.uraian)}</td></tr>
        ` : `
            <tr><td style="width:140px;">Diterima Tanggal</td><td style="width:10px;">:</td><td colspan="4">${e(tglPanjang(d.tglSpm))}</td></tr>
            <tr><td>SKPD</td><td>:</td><td colspan="4">Dinas Perumahan Rakyat, Kawasan Permukiman, dan Pertanahan Kab. Blitar</td></tr>
            ${d.kegiatan ? `<tr><td>Kegiatan</td><td>:</td><td colspan="4">${e(d.kegiatan)}</td></tr>` : ''}
            ${d.subKegiatan ? `<tr><td>Sub Kegiatan</td><td>:</td><td colspan="4">${e(d.subKegiatan)}</td></tr>` : ''}
        `;

        const renderRows = (arr) => arr.map((txt, idx) => `<tr>
            <td style="text-align:center;width:28px;">${idx + 1}</td>
            <td>${e(txt)}</td>
            <td style="text-align:center;width:44px;">&#9744;</td>
            <td style="text-align:center;width:44px;">&#9744;</td>
            <td style="width:95px;"></td>
        </tr>`).join('');

        return `<div class="sheet sheet-compact">
            <div style="display:flex;justify-content:space-between;font-size:10px;font-weight:bold;border-bottom:1px solid #111;padding-bottom:3px;margin-bottom:6px;">
                <span>${e(tpl.kodeHeader)}</span>
                <span>TA ${e(ta)}</span>
            </div>
            <div style="text-align:center;font-weight:bold;font-size:12px;">TANDA TERIMA DAN PENELITIAN KELENGKAPAN BERKAS AJUAN</div>
            <div style="text-align:center;font-size:10.5px;margin-bottom:8px;">(SPP, SPM dan Dokumen Lainnya)</div>
            <table class="tbl-chk-meta">
                ${barisMeta}
                <tr><td>1. ${lblSpp} Nomor</td><td>:</td><td style="font-family:Consolas,monospace;font-size:9.5px;">${e(d.noSpp)}</td><td>Tanggal</td><td>:</td><td>${e(tglPanjang(d.tglSpp || d.tglSpm))}</td></tr>
                <tr><td>2. ${lblSpm} Nomor</td><td>:</td><td style="font-family:Consolas,monospace;font-size:9.5px;">${e(d.noSpm)}</td><td>Tanggal</td><td>:</td><td>${e(tglPanjang(d.tglSpm))}</td></tr>
                <tr><td>3. Dokumen Lainnya</td><td>:</td><td colspan="4">Nilai Pengajuan: <b>Rp ${numId(d.nilaiKotor)}</b></td></tr>
            </table>
            <table class="tbl-chk">
                <thead>
                    <tr>
                        <th rowspan="2" style="width:28px;">No</th>
                        <th rowspan="2">Jenis Dokumen</th>
                        <th colspan="2">Hasil Penelitian</th>
                        <th rowspan="2" style="width:95px;">Keterangan</th>
                    </tr>
                    <tr><th style="width:44px;">Ada</th><th style="width:44px;">Tidak</th></tr>
                </thead>
                <tbody>
                    <tr class="sub-hdr"><td></td><td colspan="4"><b>BENDEL PERTAMA</b></td></tr>
                    ${renderRows(tpl.b1)}
                    <tr class="sub-hdr"><td></td><td colspan="4"><b>BENDEL KEDUA</b></td></tr>
                    ${renderRows(tpl.b2)}
                </tbody>
            </table>
            <div style="font-size:9px;margin-top:4px;font-style:italic;">* Urutan berkas disusun sesuai checklist di atas.</div>
            <div style="margin-top:6px;font-size:9.5px;">
                <b>Kekurangan Berkas :</b>
                <div style="border-bottom:1px dotted #666;height:14px;">1.</div>
                <div style="border-bottom:1px dotted #666;height:14px;">2.</div>
                <div style="border-bottom:1px dotted #666;height:14px;">3.</div>
            </div>
            <table class="tbl-ttd" style="margin-top:10px;font-size:10px;">
                <tr>
                    <td style="width:50%;text-align:center;">
                        <div>&nbsp;</div>
                        <div>Yang Menyerahkan,</div>
                        <div style="height:42px;"></div>
                        <div>( ........................................ )</div>
                    </td>
                    <td style="width:50%;text-align:center;">
                        <div>${e(c.kota_surat || 'Blitar')}, ${e(tglPanjang(d.tglSpm))}</div>
                        <div>Petugas Penelitian / Penerima Berkas,</div>
                        <div style="height:42px;"></div>
                        <div>( ........................................ )</div>
                    </td>
                </tr>
            </table>
            <div style="margin-top:8px;font-size:8.5px;border-top:1px solid #cbd5e1;padding-top:4px;color:#334155;">
                <b>Catatan:</b> Kevalidan dan keabsahan data yang ada pada berkas pengajuan menjadi tanggung jawab Pengguna Anggaran / KPA, Pejabat Pembuat Komitmen, dan PPTK SKPD masing-masing.
            </div>
        </div>`;
    }

    function bukaJendelaCetak(judul, bodyHtml, landscape = false) {
        const w = window.open('', '_blank', 'width=960,height=800');
        if (!w) { showToast('Pop-up diblokir browser. Izinkan pop-up untuk mencetak dokumen.', 'warning'); return; }
        w.document.write(`<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8"><title>${e(judul)}</title>
        <style>
            @page { size: A4 ${landscape ? 'landscape' : 'portrait'}; margin: 12mm 14mm; }
            * { box-sizing: border-box; }
            body { font-family: Arial, Helvetica, sans-serif; color: #111; margin: 0; padding: 14px; background: #e2e8f0; font-size: 11.5px; line-height: 1.45; }
            .toolbar { max-width: ${landscape ? '297mm' : '210mm'}; margin: 0 auto 12px; display: flex; justify-content: space-between; align-items: center; background: #101d38; color: #fff; padding: 10px 14px; border-radius: 8px; }
            .toolbar button { background: #059669; color: #fff; border: none; padding: 7px 14px; border-radius: 6px; font-weight: bold; font-size: 12px; cursor: pointer; }
            .sheet { width: ${landscape ? '270mm' : '184mm'}; min-height: ${landscape ? '185mm' : '265mm'}; background: #fff; margin: 0 auto 16px; padding: 12mm 14mm; box-shadow: 0 4px 16px rgba(0,0,0,0.12); page-break-after: always; }
            .sheet:last-child { page-break-after: auto; }
            .sheet-compact { padding: 8mm 11mm; font-size: 10px; line-height: 1.3; }
            .kop { display: flex; align-items: center; border-bottom: 3px double #111; padding-bottom: 7px; margin-bottom: 14px; gap: 12px; }
            .kop-logo { width: 58px; height: auto; }
            .kop-txt { flex: 1; text-align: center; }
            .kop-txt .k1 { font-size: 13px; font-weight: bold; letter-spacing: 0.5px; }
            .kop-txt .k2 { font-size: 13.5px; font-weight: bold; }
            .kop-txt .k3 { font-size: 10px; }
            .kop-txt .k4 { font-size: 11px; font-weight: bold; letter-spacing: 3px; margin-top: 2px; }
            .judul-doc { text-align: center; font-weight: bold; font-size: 13px; text-decoration: underline; margin-top: 6px; }
            .sub-doc { text-align: center; font-size: 11px; margin-top: 2px; font-weight: bold; }
            .mt16 { margin-top: 16px; }
            .paragraf { text-align: justify; margin: 12px 0; text-indent: 28px; }
            .tbl-bio { width: 100%; border-collapse: collapse; margin: 8px 0 12px; }
            .tbl-bio td { padding: 3px 4px; vertical-align: top; }
            .tbl-ttd { width: 100%; border-collapse: collapse; margin-top: 24px; }
            .tbl-chk-meta { width: 100%; border-collapse: collapse; margin-bottom: 6px; font-size: 9.8px; }
            .tbl-chk-meta td { padding: 1.5px 3px; vertical-align: top; }
            .tbl-chk { width: 100%; border-collapse: collapse; font-size: 9.3px; }
            .tbl-chk th, .tbl-chk td { border: 1px solid #334155; padding: 2.5px 4px; vertical-align: top; }
            .tbl-chk th { background: #f1f5f9; text-align: center; }
            .tbl-chk .sub-hdr td { background: #e2e8f0; }
            .tbl-rekap { width: 100%; border-collapse: collapse; font-size: 10px; margin-top: 10px; }
            .tbl-rekap th, .tbl-rekap td { border: 1px solid #1e293b; padding: 5px 6px; vertical-align: top; }
            .tbl-rekap th { background: #f1f5f9; text-align: center; }
            @media print {
                body { background: #fff; padding: 0; }
                .toolbar { display: none !important; }
                .sheet { width: auto; min-height: auto; margin: 0; padding: 0; box-shadow: none; }
            }
        </style></head><body>
            <div class="toolbar">
                <span><b>${e(judul)}</b> &middot; Format Resmi A4</span>
                <button onclick="window.print()">Cetak / Simpan PDF</button>
            </div>
            ${bodyHtml}
        </body></html>`);
        w.document.close();
    }

    function cetakSptjm(idDok) {
        const d = listDok().find(x => x.idDok === idDok);
        if (!d) return;
        bukaJendelaCetak(`SPTJM SPP - ${d.noSpm}`, htmlHalamanSptjm(d), false);
    }

    function cetakSkppd(idDok) {
        const d = listDok().find(x => x.idDok === idDok);
        if (!d) return;
        bukaJendelaCetak(`SKPPD - ${d.noSpm}`, htmlHalamanSkppd(d), false);
    }

    function cetakChecklist(idDok) {
        const d = listDok().find(x => x.idDok === idDok);
        if (!d) return;
        bukaJendelaCetak(`Checklist Berkas - ${d.noSpm}`, htmlHalamanChecklist(d), false);
    }

    function cetakPaket(idDok) {
        const d = listDok().find(x => x.idDok === idDok);
        if (!d) return;
        bukaJendelaCetak(`Paket Kelengkapan SPP/SPM - ${d.noSpm}`, htmlHalamanSptjm(d) + htmlHalamanSkppd(d) + htmlHalamanChecklist(d), false);
    }

    function cetakRekapSpm(idRekap) {
        const r = listRekap().find(x => x.idRekap === idRekap);
        if (!r) return;
        const c = cfg();
        const paNama = c.pa_nama || 'ANTONIUS NANANG ADI PUTRANTO, ST, MT';
        const paPangkat = c.pa_pangkat || 'Pembina Tk. I';
        const paNip = c.pa_nip || '19780714 200212 1 006';

        const dokMap = {};
        listDok().forEach(d => { dokMap[d.idDok] = d; });
        const items = (r.dokIds || []).map(id => dokMap[id]).filter(Boolean);
        let totK = 0, totP = 0, totB = 0;

        const rowsHtml = items.map((d, i) => {
            totK += Number(d.nilaiKotor) || 0;
            totP += Number(d.nilaiPotongan) || 0;
            totB += Number(d.nilaiBersih) || 0;
            const cek = (j) => (d.jenis === j ? '&#10003;' : '');
            return `<tr>
                <td style="text-align:center;">${i + 1}</td>
                <td><b>${e(d.penerima || '-')}</b>${d.alamatPenerima ? `<br><span style="font-size:9px;color:#334155;">${e(d.alamatPenerima)}</span>` : ''}</td>
                <td style="font-family:Consolas,monospace;font-size:9.2px;word-break:break-all;">${e(d.noSpm)}</td>
                <td style="text-align:center;font-weight:bold;">${cek('UP')}</td>
                <td style="text-align:center;font-weight:bold;"></td>
                <td style="text-align:center;font-weight:bold;">${cek('GU')}</td>
                <td style="text-align:center;font-weight:bold;">${cek('LS')}</td>
                <td style="text-align:center;font-weight:bold;">${cek('GD')}</td>
                <td style="text-align:right;font-family:Consolas,monospace;">${numId(d.nilaiKotor)}</td>
                <td style="text-align:right;font-family:Consolas,monospace;">${numId(d.nilaiPotongan)}</td>
                <td style="text-align:right;font-family:Consolas,monospace;font-weight:bold;">${numId(d.nilaiBersih)}</td>
            </tr>`;
        }).join('');

        const body = `<div class="sheet">
            <div style="text-align:center;font-weight:bold;font-size:13px;">REKAPITULASI</div>
            <div style="text-align:center;font-weight:bold;font-size:13px;">SURAT PERINTAH MEMBAYAR (SPM)</div>
            <div style="text-align:center;font-size:10.5px;margin-top:2px;">TANGGAL : <b>${e(tglPanjang(r.tglRekap))}</b></div>
            <div style="font-size:10.5px;font-weight:bold;margin-top:10px;">NOMOR : ${e(r.noRekapLengkap)}</div>
            <table class="tbl-rekap">
                <thead>
                    <tr>
                        <th rowspan="2" style="width:32px;">No. Urut</th>
                        <th rowspan="2" style="width:200px;">Bendahara Pengeluaran SKPD / Pihak Ketiga</th>
                        <th rowspan="2">Nomor SPM</th>
                        <th colspan="5">Jenis SPM</th>
                        <th rowspan="2" style="width:92px;">Jumlah Kotor<br>(Rp.)</th>
                        <th rowspan="2" style="width:82px;">Jumlah Potongan<br>(Rp.)</th>
                        <th rowspan="2" style="width:92px;">Jumlah Bersih<br>(Rp.)</th>
                    </tr>
                    <tr>
                        <th style="width:24px;">UP</th><th style="width:24px;">TU</th><th style="width:24px;">GU</th><th style="width:24px;">LS</th><th style="width:24px;">GD</th>
                    </tr>
                    <tr style="font-size:8.5px;background:#f8fafc;">
                        <th>01</th><th>02</th><th colspan="6">03</th><th>04</th><th>05</th><th>06 = (4-5)</th>
                    </tr>
                </thead>
                <tbody>
                    ${rowsHtml}
                    <tr style="background:#f1f5f9;font-weight:bold;">
                        <td colspan="8" style="text-align:right;">TOTAL</td>
                        <td style="text-align:right;font-family:Consolas,monospace;">${numId(totK)}</td>
                        <td style="text-align:right;font-family:Consolas,monospace;">${numId(totP)}</td>
                        <td style="text-align:right;font-family:Consolas,monospace;">${numId(totB)}</td>
                    </tr>
                </tbody>
            </table>
            <table class="tbl-ttd" style="margin-top:22px;">
                <tr>
                    <td style="width:45%;text-align:center;vertical-align:top;">
                        <div>&nbsp;</div>
                        <div>Yang Menerima,</div>
                        <div style="height:60px;"></div>
                        <div>( ........................................ )</div>
                    </td>
                    <td style="width:55%;text-align:center;vertical-align:top;">
                        <div>${e(c.kota_surat || 'Blitar')}, ${e(tglPanjang(r.tglRekap))}</div>
                        <div><b>Pengguna Anggaran</b></div>
                        <div style="height:60px;"></div>
                        <div style="text-decoration:underline;font-weight:bold;">${e(paNama)}</div>
                        <div>${e(paPangkat)}</div>
                        <div>NIP. ${e(paNip)}</div>
                    </td>
                </tr>
            </table>
        </div>`;
        bukaJendelaCetak(`Rekapitulasi SPM - ${r.noRekapLengkap}`, body, true);
    }

    function exportExcel() {
        const ta = String(CONFIG.TAHUN_ANGGARAN || '2027');
        const rows = listDok().map((d, i) => [
            i + 1, d.jenis, d.varianChecklist, d.noSpp, formatTanggalIndo(d.tglSpp),
            d.noSpm, formatTanggalIndo(d.tglSpm), d.noSptjmSpp, d.noSkppd,
            d.penerima, d.uraian, d.nilaiKotor, terbilang(d.nilaiKotor) + ' rupiah',
            d.nilaiPotongan, d.nilaiBersih, d.catatan
        ]);
        if (!rows.length) { showToast('Belum ada data kelengkapan SPP/SPM untuk diekspor.', 'warning'); return; }
        const head = ['NO', 'JENIS', 'VARIAN CHECKLIST', 'NO SPP', 'TGL SPP', 'NO SPM', 'TGL SPM', 'NO SPTJM SPP', 'NO SKPPD', 'PENERIMA', 'URAIAN', 'JUMLAH KOTOR', 'TERBILANG', 'POTONGAN', 'BERSIH', 'CATATAN'];
        const fname = `REGISTER_SPP_SPM_SPTJM_${ta}`;
        if (typeof XLSX !== 'undefined') {
            const ws = XLSX.utils.aoa_to_sheet([head, ...rows]);
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, 'DATABASE_SPTJM');
            XLSX.writeFile(wb, fname + '.xlsx');
            showToast('File Excel ' + fname + '.xlsx berhasil diunduh.');
        } else {
            const csv = [head, ...rows].map(r => r.map(x => '"' + String(x == null ? '' : x).replace(/"/g, '""') + '"').join(',')).join('\n');
            const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
            const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fname + '.csv';
            document.body.appendChild(a); a.click(); a.remove();
        }
    }

    return {
        muatData, bukaHalaman, switchSubTab, render,
        togglePilihRekap, bukaModalDok, ubahJenisForm, tarikDariSpjLs, sinkronNomorOtomatis, hitungBersihForm, simpanDok, hapusDok,
        bukaModalRekap, buatRekapDariPilihan, renderDaftarPilihRekap, simpanRekap, hapusRekap,
        cetakSptjm, cetakSkppd, cetakChecklist, cetakPaket, cetakRekapSpm, exportExcel
    };
})();
