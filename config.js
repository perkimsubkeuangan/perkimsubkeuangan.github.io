// ==========================================
// PENGATURAN APLIKASI (v103 — Hybrid Supabase PostgreSQL + Google Drive Bridge)
// Aman untuk repositori publik:
//   - Database & Auth berjalan di Supabase (RLS + RPC SECURITY DEFINER)
//   - Publishable Key hanya dapat memanggil 1 pintu RPC (erp_api)
//   - Upload/Hapus/Sync Google Drive, Form > 10 MB & Email berjalan via DriveBridge Apps Script
// ==========================================

const CONFIG = {
    // Database utama: Supabase (PostgreSQL, Region Singapore)
    SUPABASE_URL: "https://axrjivwijnokaajdoigj.supabase.co",
    SUPABASE_KEY: "sb_publishable_jq42x-LRN_LPA7t5jLkxQQ_OB_lhj0k",

    // Jembatan Google Drive & Email (Apps Script akun keuanganperkim2027@gmail.com)
    APPS_SCRIPT_URL: "https://script.google.com/macros/s/AKfycbyp_6X5K5tp7IPiMAlKj3jCZREgIx4SNVRmnk6Sy7N6It0uyZRuLWWjX6UbPpTzEoj6ag/exec",

    // Tahun anggaran aktif default
    TAHUN_ANGGARAN: 2027,

    // Nilai pagu diisi dari server (menu "Atur Pagu"), bukan dari file ini
    PAGU_TAHUNAN: 0,
    PAGU_TW: [0, 0, 0, 0]
};

// ==========================================
// PARAMETER HITUNG BAP (identik dengan logika server PostgreSQL)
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
// GOOGLE FORM UNTUK FILE > 10 MB (TA 2027)
// ==========================================
const FORM_UPLOAD = {
    GU: "https://docs.google.com/forms/d/e/1FAIpQLSe3g6pBhcrPy9s28vCqHWD7rZxlJLqs6-bJTuJvZMu_bKcnDw/viewform",
    LS: "https://docs.google.com/forms/d/e/1FAIpQLSdsz2_odkw6p6A-l6DY32vpS39HCPL5HVuzC6kv1RPvj4yK6A/viewform",
    ENTRY_ID: "entry.1525941067"
};
function urlFormUpload(jenis, idSpj) {
    const dasar = FORM_UPLOAD[jenis];
    if (!dasar) return '#';
    return dasar + '?usp=pp_url&' + FORM_UPLOAD.ENTRY_ID + '=' + encodeURIComponent(String(idSpj));
}

// ==========================================
// PEMANGGIL API HYBRID (Supabase RPC untuk Data + Apps Script untuk Drive & Email)
// ==========================================
function paksaLogout(pesan) {
    sessionStorage.clear();
    try { sessionStorage.setItem('login_flash_msg', pesan || "Sesi berakhir. Silakan login ulang."); } catch (e) {}
    window.location.href = "index.html";
}

const _LABEL_AKSI_API = {
    login: 'Memverifikasi akun...',
    load: 'Memuat data dari Supabase...',
    load_transaksi: 'Menyinkronkan transaksi...',
    load_pb: 'Memuat data Pindahbuku & BKU...',
    create: 'Menyimpan pengajuan SPJ...',
    update_status: 'Memperbarui status SPJ...',
    update_data_teks: 'Menyimpan perubahan SPJ...',
    delete_pengajuan: 'Menghapus pengajuan SPJ...',
    upload_berkas: 'Mengunggah berkas ke Google Drive...',
    hapus_berkas: 'Menghapus lampiran berkas...',
    sync_drive_berkas: 'Memindai folder Google Drive...',
    resend_email: 'Mengirim notifikasi email...',
    lupa_password_minta: 'Mengirim kode OTP ke email...',
    lupa_password_reset: 'Memverifikasi OTP & reset password...',
    create_bap: 'Menyimpan BAP LS baru...',
    update_bap: 'Menyimpan perubahan BAP LS...',
    delete_bap: 'Menghapus data BAP LS...',
    master_bap_simpan: 'Menyimpan Master PPK/DPA/SPD...',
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
    export_backup_all: 'Menyiapkan backup Excel lengkap...',
    pb_simpan: 'Menyimpan draft Surat PB...',
    pb_hapus: 'Menghapus draft Surat PB...',
    pb_upload_final: 'Mengunggah bukti PB sah ke Drive...',
    download_bukti_pb: 'Mengunduh Bukti PB Sah...',
    pb_config_simpan: 'Menyimpan pengaturan PB...',
    pb_penerima_simpan: 'Menyimpan penerima PB...',
    pb_penerima_hapus: 'Menghapus penerima PB...',
    bku_simpan: 'Menyimpan transaksi BKU...',
    bku_hapus: 'Menghapus transaksi BKU...',
    kwt_simpan: 'Menyimpan kwitansi GU...',
    kwt_hapus: 'Menghapus kwitansi GU...',
    pajak_gu_simpan: 'Menyimpan rekap pajak GU...',
    pajak_gu_hapus: 'Menghapus data pajak GU...',
    load_dok_spm: 'Memuat Kelengkapan SPP/SPM...',
    dok_spm_simpan: 'Menyimpan Kelengkapan SPP/SPM...',
    dok_spm_hapus: 'Menghapus Kelengkapan SPP/SPM...',
    rekap_spm_simpan: 'Menyimpan Rekapitulasi SPM...',
    rekap_spm_hapus: 'Menghapus Rekapitulasi SPM...',
    referensi_toggle_aktif: 'Mengubah status Sub Kegiatan...',
    referensi_import_bulk: 'Mengimpor RKA SIPD ke database...',
    sisdur_config_simpan: 'Menyimpan Pagu & Aturan Sisdur...',
    sistem_kesehatan: 'Memeriksa kesehatan database...',
    bersihkan_sesi_lama: 'Membersihkan sesi kedaluwarsa...',
    profil_aktivitas_saya: 'Memuat aktivitas akun...',
    sesi_keluar_lain: 'Mengeluarkan sesi perangkat lain...',
    health_check: 'Menguji koneksi Google Drive & Email...'
};

// Hanya aksi yang menyentuh Google Drive atau pengiriman Email/OTP yang lewat Apps Script Drive Bridge
const _AKSI_DRIVE_BRIDGE = [
    'upload_berkas',
    'hapus_berkas',
    'sync_drive_berkas',
    'pb_upload_final',
    'download_bukti_pb',
    'resend_email',
    'lupa_password_minta',
    'health_check'
];
const _AKSI_TIMEOUT_PANJANG = ['upload_berkas', 'pb_upload_final', 'download_bukti_pb', 'sync_drive_berkas'];
let _apiPendingCount = 0;

function supabaseHeaders_() {
    const key = String(CONFIG.SUPABASE_KEY || '').trim();
    const h = { 'Content-Type': 'application/json', 'apikey': key };
    if (key.indexOf('eyJ') === 0) h['Authorization'] = 'Bearer ' + key;
    return h;
}

// Jalankan tugas latar (kirim email notifikasi / sinkron nama folder Drive) tanpa menghambat kecepatan respons UI
function kirimBgTasksDrive_(tasks, token) {
    if (!Array.isArray(tasks) || !tasks.length || !CONFIG.APPS_SCRIPT_URL) return;
    tasks.forEach(t => {
        try {
            const body = Object.assign({}, t, { token: token || sessionStorage.getItem('sesi_token') || '' });
            fetch(CONFIG.APPS_SCRIPT_URL, {
                method: 'POST',
                keepalive: true,
                body: JSON.stringify(body)
            }).catch(() => {});
        } catch (e) {}
    });
}

function apiPost(payload, opts) {
    opts = opts || {};
    const tokenAktif = sessionStorage.getItem('sesi_token') || '';
    const bodyObj = Object.assign({}, payload, {
        token: tokenAktif,
        tahunAnggaran: Number(CONFIG.TAHUN_ANGGARAN) || 2027
    });
    const aksi = String(bodyObj.action || '');
    const keDrive = _AKSI_DRIVE_BRIDGE.includes(aksi);
    const timeoutMs = Number(opts.timeoutMs) || (_AKSI_TIMEOUT_PANJANG.includes(aksi) ? 90000 : 30000);
    const label = opts.label || _LABEL_AKSI_API[aksi] || 'Menghubungi server...';
    const tampilBar = !opts.silent;

    if (tampilBar) {
        _apiPendingCount++;
        if (typeof window._setTopLoading === 'function') window._setTopLoading(true, label);
    }

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

    let reqUrl, reqInit;
    if (keDrive) {
        reqUrl = CONFIG.APPS_SCRIPT_URL;
        reqInit = {
            method: 'POST',
            body: JSON.stringify(bodyObj),
            signal: controller ? controller.signal : undefined
        };
    } else {
        reqUrl = String(CONFIG.SUPABASE_URL || '').replace(/\/+$/, '') + '/rest/v1/rpc/erp_api';
        reqInit = {
            method: 'POST',
            headers: supabaseHeaders_(),
            body: JSON.stringify({ p_payload: bodyObj }),
            signal: controller ? controller.signal : undefined
        };
    }

    return fetch(reqUrl, reqInit)
        .then(async res => {
            const text = await res.text();
            let parsed;
            try { parsed = text ? JSON.parse(text) : {}; } catch (e) { parsed = { status: 'error', message: text.slice(0, 200) }; }
            if (!res.ok) {
                const msg = (parsed && (parsed.message || parsed.hint || parsed.error)) || ('Server merespons status HTTP ' + res.status);
                throw new Error(msg);
            }
            return parsed;
        })
        .then(res => {
            if (res && res.status === 'auth') { paksaLogout(res.message); throw new Error('Sesi berakhir'); }
            if (res && Array.isArray(res._bgTasks) && res._bgTasks.length) {
                kirimBgTasksDrive_(res._bgTasks, res.token || tokenAktif);
            }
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

// Konfigurasi Multi-Tahun (1 database Supabase, folder Drive & Form bisa dibedakan per tahun)
window.SERVER_TAHUN = {
    "2027": {
        label: "TA 2027 (Aktif)",
        appsScriptUrl: CONFIG.APPS_SCRIPT_URL,
        forms: {
            GU: "https://docs.google.com/forms/d/e/1FAIpQLSe3g6pBhcrPy9s28vCqHWD7rZxlJLqs6-bJTuJvZMu_bKcnDw/viewform?usp=pp_url&entry.1525941067={ID}",
            LS: "https://docs.google.com/forms/d/e/1FAIpQLSdsz2_odkw6p6A-l6DY32vpS39HCPL5HVuzC6kv1RPvj4yK6A/viewform?usp=pp_url&entry.1525941067={ID}"
        }
    }
};
