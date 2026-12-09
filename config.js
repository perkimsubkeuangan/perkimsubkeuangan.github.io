// ==========================================
// PENGATURAN APLIKASI (aman untuk repositori publik)
// Tidak ada lagi akun / password di file ini. Login diperiksa di server (Apps Script).
// ==========================================

const CONFIG = {
    // ⚠️ URL deploy Apps Script (berakhiran /exec). Ganti bila Anda membuat deployment baru.
    APPS_SCRIPT_URL: "https://script.google.com/macros/s/AKfycbxxiFIvTMaW2MulpE1RFLAVFuyyfaQ_ot5aBJr9cd29WvEx-9RqgvTSem-NSGDByvV3/exec",

    // Tahun anggaran yang dihitung pada kartu pagu
    TAHUN_ANGGARAN: 2026,

    // Nilai pagu diisi dari server (menu "Atur Pagu"), bukan dari file ini
    PAGU_TAHUNAN: 0,
    PAGU_TW: [0, 0, 0, 0]
};

// ==========================================
// PARAMETER HITUNG BAP (hanya untuk pratinjau angka di modal form BAP)
// Dokumen BAP TIDAK dibangun dari HTML: server (Code.gs, aksi "pdf_bap") mengisi tab template pada Google Spreadsheet lalu
// mengekspornya ke PDF A4. Kop surat, logo, redaksi, tata letak, serta Data PPK / Nomor & Tanggal DPA / SPD (tab MASTER_BAP)// hanya diubah di Spreadsheet template, TIDAK ada di file ini.
// Nilai di bawah HARUS sama dengan BAP_PPN, BAP_RETENSI, dan TAHAP_BAP di Code.gs (server yang menjadi acuan saat menyimpan).
// ==========================================
const BAP_CONFIG = {
    ppn: 0.11,             // PPN efektif (12% x 11/12): DPP = pembayaran / 1,11
    retensiPersen: 0.05,   // potongan retensi 5% (tahap I (100) & 100) bila tidak memakai Jaminan Pemeliharaan
    pph: {
        fisik: { label: "PPh Pasal 4(2)", tarif: 0.0175 },   // UM, I (100), 100
        jasa:  { label: "PPh Pasal 23",   tarif: 0.02 }      // UM JASA, 100 JASA
    }
};

// ==========================================
// GOOGLE FORM UNTUK FILE > 10 MB
// ID Pengajuan terisi otomatis lewat parameter entry (satu entry yang sama pada ketiga Form).
// ==========================================
const FORM_UPLOAD = {
    GU: "https://docs.google.com/forms/d/e/1FAIpQLSfsYK2c5ucvUX7SOXkXLR3_WPIwJZ5h2sNMnHNWQlZF67G1ag/viewform",
    LS: "https://docs.google.com/forms/d/e/1FAIpQLSfeB478TimX9oyEsyf3ibuVyrCBnw_hNs0A_XJ2LHbAwuuNSw/viewform",
    REVISI: "https://docs.google.com/forms/d/e/1FAIpQLSfFAommHUUMIQXhq16CtjtIspZqiYc0_eCAoqvNFN3f3vpShg/viewform",
    ENTRY_ID: "entry.1525941067"
};
function urlFormUpload(jenis, idSpj) {
    const dasar = FORM_UPLOAD[jenis];
    if (!dasar) return '#';
    return dasar + '?usp=pp_url&' + FORM_UPLOAD.ENTRY_ID + '=' + encodeURIComponent(String(idSpj));
}

// ==========================================
// PEMANGGIL API BERTOKEN (dipakai index.html)
// ==========================================
function paksaLogout(pesan) {
    sessionStorage.clear();
    try { sessionStorage.setItem('login_flash_msg', pesan || "Sesi berakhir. Silakan login ulang."); } catch (e) {}
    window.location.href = "index.html";
}

const _LABEL_AKSI_API = {
    login: 'Memverifikasi akun...',
    load: 'Memuat data sistem...',
    load_transaksi: 'Menyinkronkan transaksi...',
    load_pb: 'Memuat data Pindahbuku & BKU...',
    create: 'Menyimpan pengajuan SPJ...',
    update_status: 'Memperbarui status SPJ...',
    update_data_teks: 'Menyimpan perubahan SPJ...',
    delete_pengajuan: 'Menghapus pengajuan SPJ...',
    upload_berkas: 'Mengunggah berkas ke Drive...',
    hapus_berkas: 'Menghapus lampiran berkas...',
    sync_drive_berkas: 'Memindai folder Google Drive...',
    resend_email: 'Mengirim notifikasi email...',
    create_bap: 'Menyimpan BAP LS baru...',
    update_bap: 'Menyimpan perubahan BAP LS...',
    delete_bap: 'Menghapus data BAP LS...',
    pdf_bap: 'Membuat PDF BAP A4...',
    rekap_ls_simpan: 'Menyimpan Rekap Pencairan LS...',
    arsip_spj_simpan: 'Menyimpan status arsip...',
    sync_pagu: 'Menyimpan pagu anggaran...',
    akun_simpan: 'Menyimpan data akun...',
    akun_hapus: 'Menghapus akun...',
    akun_toggle_status: 'Mengubah status akun...',
    akun_cabut_sesi: 'Mencabut sesi aktif...',
    akun_update_profil: 'Menyimpan profil akun...',
    akun_ganti_password: 'Memperbarui password...',
    penyedia_simpan: 'Menyimpan data penyedia...',
    penyedia_hapus: 'Menghapus data penyedia...',
    referensi_simpan: 'Menyimpan Master Program...',
    referensi_hapus: 'Menghapus Master Program...',
    log_baca: 'Memuat log aktivitas...',
    pb_simpan: 'Menyimpan draft Surat PB...',
    pb_hapus: 'Menghapus draft Surat PB...',
    pb_upload_final: 'Mengunggah bukti PB sah...',
    pb_config_simpan: 'Menyimpan pengaturan PB...',
    pb_penerima_simpan: 'Menyimpan penerima PB...',
    pb_penerima_hapus: 'Menghapus penerima PB...',
    bku_simpan: 'Menyimpan transaksi BKU...',
    bku_hapus: 'Menghapus transaksi BKU...',
    kwt_simpan: 'Menyimpan kwitansi GU...',
    kwt_hapus: 'Menghapus kwitansi GU...',
    pajak_gu_simpan: 'Menyimpan rekap pajak GU...',
    pajak_gu_hapus: 'Menghapus data pajak GU...'
};
const _AKSI_TIMEOUT_PANJANG = ['upload_berkas', 'pdf_bap', 'pb_upload_final', 'sync_drive_berkas'];
let _apiPendingCount = 0;

function apiPost(payload, opts) {
    opts = opts || {};
    const bodyObj = Object.assign({}, payload, { token: sessionStorage.getItem('sesi_token') || '' });
    const aksi = String(bodyObj.action || '');
    const timeoutMs = Number(opts.timeoutMs) || (_AKSI_TIMEOUT_PANJANG.includes(aksi) ? 90000 : 45000);
    const label = opts.label || _LABEL_AKSI_API[aksi] || 'Menghubungi server...';
    const tampilBar = !opts.silent;

    if (tampilBar) {
        _apiPendingCount++;
        if (typeof window._setTopLoading === 'function') window._setTopLoading(true, label);
    }

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

    return fetch(CONFIG.APPS_SCRIPT_URL, {
        method: 'POST',
        body: JSON.stringify(bodyObj),
        signal: controller ? controller.signal : undefined
    })
        .then(res => {
            if (!res.ok) throw new Error('Server merespons status HTTP ' + res.status);
            return res.json();
        })
        .then(res => {
            if (res && res.status === 'auth') { paksaLogout(res.message); throw new Error('Sesi berakhir'); }
            return res;
        })
        .catch(err => {
            if (err && err.name === 'AbortError') {
                throw new Error('Waktu tunggu server habis (' + Math.round(timeoutMs / 1000) + ' dtk). Periksa koneksi internet lalu coba lagi.');
            }
            if (err && String(err.message) === 'Failed to fetch') {
                throw new Error('Tidak dapat menjangkau server. Periksa koneksi internet Anda.');
            }
            throw err;
        })
        .finally(() => {
            if (timer) clearTimeout(timer);
            if (tampilBar) {
                _apiPendingCount = Math.max(0, _apiPendingCount - 1);
                if (_apiPendingCount === 0 && typeof window._setTopLoading === 'function') {
                    window._setTopLoading(false);
                }
            }
        });
}

window.SERVER_TAHUN = {
    "2026": {
        label: "TA 2026 (Aktif)",
        appsScriptUrl: CONFIG.APPS_SCRIPT_URL,
        forms: null
    },
    "2027": {
        label: "TA 2027 (Uji Coba)",
        appsScriptUrl: "https://script.google.com/macros/s/AKfycbx7aY0g06f8WC2RE2i0-IP14TpV9oqKLTkCexKTOaM95STTk10gcV-dVw3aBzpONf_cQA/exec",
        forms: null // isi 3 link Google Form akun 2027 jika nanti butuh upload file > 10 MB
    }
};
